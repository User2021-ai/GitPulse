/**
 * GitGraphVisualizer.js
 * High-performance SVG-based interactive Git Graph visualizer.
 * Features compact, crisp commit nodes, multi-lane branch rendering,
 * commit inspection drawer, parent edge tracking, and tag badges.
 */

export class GitGraphVisualizer {
  /**
   * @param {HTMLElement} containerElement 
   */
  constructor(containerElement) {
    this.container = containerElement;
    
    // Compact, crisp dimensions (avoiding oversized bulky nodes)
    this.nodeRadius = 7.5;
    this.rowHeight = 46;
    this.laneWidth = 32;
    this.startX = 38;
    this.startY = 32;

    this.selectedCommitHash = null;
    this.zoom = 1;
    this.suppressNextCommitClick = false;
    this.laneColors = [
      '#F2A65A', // Orange/Amber (Main)
      '#38BDF8', // Sky Blue
      '#A855F7', // Purple
      '#4FAE8A', // Emerald
      '#EC4899', // Pink
      '#06B6D4'  // Cyan
    ];

    this.inspectorEl = document.getElementById('commit-inspector');
    this.inspectorBodyEl = document.getElementById('inspector-body');
    this.closeInspectorBtn = document.getElementById('close-inspector-btn');

    if (this.closeInspectorBtn) {
      this.closeInspectorBtn.addEventListener('click', () => {
        this.deselectCommit();
      });
    }
  }

  deselectCommit() {
    this.selectedCommitHash = null;
    if (this.inspectorEl) {
      this.inspectorEl.style.display = 'none';
    }
    this.container.querySelectorAll('.commit-node-g').forEach(g => {
      g.classList.remove('selected');
    });
  }

  /**
   * Render graph based on GitRepository state
   * @param {import('../core/GitRepository.js').GitRepository} repo 
   */
  render(repo) {
    if (!repo.isInitialized) {
      this.container.innerHTML = `
        <div class="graph-empty-state">
          <div class="icon">⎇</div>
          <div>No Git Repository Initialized</div>
          <div style="font-size: 11px; margin-top: 6px; color: var(--text-dim);">Run <code>git init</code> in terminal to start visualizing</div>
        </div>
      `;
      if (this.inspectorEl) this.inspectorEl.style.display = 'none';
      return;
    }

    const allCommits = repo.objects.getAllCommits();
    if (allCommits.length === 0) {
      this.container.innerHTML = `
        <div class="graph-empty-state">
          <div class="icon">●</div>
          <div>Empty Repository (0 Commits)</div>
          <div style="font-size: 11px; margin-top: 6px; color: var(--signal);">On branch: <strong>${repo.refs.currentBranch || 'main'}</strong></div>
          <div style="font-size: 11px; margin-top: 4px; color: var(--text-dim);">Stage and commit files to generate commit nodes</div>
        </div>
      `;
      if (this.inspectorEl) this.inspectorEl.style.display = 'none';
      return;
    }

    // Topological ordering of commits
    const nodes = this.calculateLayout(repo, allCommits);
    const svgContent = this.generateSVG(repo, nodes);
    this.container.innerHTML = svgContent;

    this.attachViewportControls();

    // Attach click listeners to commit nodes & text labels
    this.container.querySelectorAll('.commit-group').forEach(el => {
      el.addEventListener('click', () => {
        if (this.suppressNextCommitClick) return;
        const hash = el.getAttribute('data-hash');
        this.selectCommit(hash, repo);
      });
    });

    // If a commit was selected, re-render inspector
    if (this.selectedCommitHash && repo.objects.getCommit(this.selectedCommitHash)) {
      this.inspectCommit(repo.objects.getCommit(this.selectedCommitHash), repo);
    }
  }

  attachViewportControls() {
    const svg = this.container.querySelector('.graph-svg');
    if (!svg) return;

    const applyZoom = (nextZoom) => {
      this.zoom = Math.max(0.25, Math.min(2, nextZoom));
      const baseWidth = Number(svg.dataset.baseWidth);
      const baseHeight = Number(svg.dataset.baseHeight);
      svg.style.width = `${baseWidth * this.zoom}px`;
      svg.style.height = `${baseHeight * this.zoom}px`;
      svg.style.minWidth = `${baseWidth * this.zoom}px`;
      svg.style.minHeight = `${baseHeight * this.zoom}px`;
      const label = this.container.querySelector('.graph-zoom-label');
      if (label) label.textContent = `${Math.round(this.zoom * 100)}%`;
    };

    this.container.querySelector('[data-graph-action="zoom-in"]')?.addEventListener('click', () => applyZoom(this.zoom + 0.15));
    this.container.querySelector('[data-graph-action="zoom-out"]')?.addEventListener('click', () => applyZoom(this.zoom - 0.15));
    this.container.querySelector('[data-graph-action="reset"]')?.addEventListener('click', () => {
      applyZoom(1);
      this.container.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
    });
    this.container.querySelector('[data-graph-action="fit"]')?.addEventListener('click', () => {
      const baseWidth = Number(svg.dataset.baseWidth);
      const baseHeight = Number(svg.dataset.baseHeight);
      const fit = Math.min(
        (this.container.clientWidth - 16) / baseWidth,
        (this.container.clientHeight - 16) / baseHeight
      );
      applyZoom(fit);
      this.container.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
    });

    applyZoom(this.zoom);

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    let moved = false;

    const pointerDown = (event) => {
      if (event.button !== 0 || event.target.closest('.graph-viewport-controls')) return;
      dragging = true;
      moved = false;
      startX = event.clientX;
      startY = event.clientY;
      startLeft = this.container.scrollLeft;
      startTop = this.container.scrollTop;
      this.container.classList.add('is-panning');
      this.container.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    };
    const pointerMove = (event) => {
      if (!dragging) return;
      if (Math.abs(event.clientX - startX) > 4 || Math.abs(event.clientY - startY) > 4) {
        moved = true;
      }
      this.container.scrollLeft = startLeft - (event.clientX - startX);
      this.container.scrollTop = startTop - (event.clientY - startY);
    };
    const pointerUp = (event) => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        // The browser dispatches click after pointerup. Keep the guard active
        // through that click, then restore normal commit inspection.
        this.suppressNextCommitClick = true;
        setTimeout(() => { this.suppressNextCommitClick = false; }, 0);
      }
      this.container.classList.remove('is-panning');
      this.container.releasePointerCapture?.(event.pointerId);
    };

    this.container.addEventListener('pointerdown', pointerDown);
    this.container.addEventListener('pointermove', pointerMove);
    this.container.addEventListener('pointerup', pointerUp);
    this.container.addEventListener('pointercancel', pointerUp);
  }

  selectCommit(hash, repo) {
    this.selectedCommitHash = hash;
    const commit = repo.objects.getCommit(hash);
    if (!commit) return;

    this.container.querySelectorAll('.commit-group').forEach(g => {
      if (g.getAttribute('data-hash') === hash) {
        g.classList.add('selected');
      } else {
        g.classList.remove('selected');
      }
    });

    this.inspectCommit(commit, repo);
  }

  /**
   * Display commit inspector details
   */
  inspectCommit(commit, repo) {
    if (!this.inspectorEl || !this.inspectorBodyEl) return;

    const headCommit = repo.refs.getHeadCommit();
    const isHead = commit.hash === headCommit;
    const branchRefs = Array.from(repo.refs.branches.entries()).filter(([, h]) => h === commit.hash).map(([n]) => n);
    const tagRefs = Array.from(repo.refs.tags.entries()).filter(([, t]) => (typeof t === 'string' ? t : t.hash) === commit.hash).map(([n]) => n);
    const remoteRefs = Array.from(repo.refs.remoteTracking.entries()).filter(([, h]) => h === commit.hash).map(([n]) => n);

    const trackedFiles = Object.keys(commit.treeSnapshot);
    const dateStr = new Date(commit.timestamp).toLocaleString();

    let badgesHtml = '';
    if (isHead) badgesHtml += `<span class="inspector-badge badge-head">HEAD</span>`;
    branchRefs.forEach(b => badgesHtml += `<span class="inspector-badge badge-branch">${b}</span>`);
    remoteRefs.forEach(r => badgesHtml += `<span class="inspector-badge badge-remote">${r}</span>`);
    tagRefs.forEach(t => badgesHtml += `<span class="inspector-badge badge-tag">🏷️ ${t}</span>`);

    let parentsHtml = 'None (Root Commit)';
    if (commit.parents && commit.parents.length > 0) {
      parentsHtml = commit.parents.map(p => {
        const short = p.slice(0, 7);
        return `<button class="inspector-parent-link" data-parent-hash="${p}"><code>${short}</code></button>`;
      }).join(', ');
    }

    let filesListHtml = '';
    if (trackedFiles.length === 0) {
      filesListHtml = '<div class="inspector-empty-files">(No files in snapshot)</div>';
    } else {
      filesListHtml = trackedFiles.map(file => {
        const fileContent = commit.treeSnapshot[file] || '';
        const lineCount = fileContent ? fileContent.split('\n').length : 0;
        return `
          <div class="inspector-file-item">
            <span class="file-name">📄 ${file}</span>
            <span class="file-meta">${lineCount} lines · ${fileContent.length} bytes</span>
          </div>
        `;
      }).join('');
    }

    this.inspectorBodyEl.innerHTML = `
      <div class="inspector-commit-card">
        <div class="inspector-hash-row">
          <span class="inspector-short-hash">${commit.shortHash}</span>
          <span class="inspector-full-hash" title="${commit.hash}">${commit.hash.slice(0, 20)}…</span>
          <button id="inspector-copy-hash-btn" class="inspector-chip-btn" title="Copy full commit SHA">📋 Copy</button>
        </div>

        <div class="inspector-msg">${this.escapeXml(commit.message)}</div>

        <div class="inspector-badges-row">
          ${badgesHtml}
        </div>

        <div class="inspector-meta-grid">
          <div class="meta-label">Author:</div>
          <div class="meta-val">${this.escapeXml(commit.author)}</div>
          
          <div class="meta-label">Date:</div>
          <div class="meta-val">${dateStr}</div>

          <div class="meta-label">Parents:</div>
          <div class="meta-val">${parentsHtml}</div>
        </div>

        <!-- Action Buttons -->
        <div class="inspector-actions-bar">
          <button class="inspector-act-btn" data-cmd="git switch --detach ${commit.shortHash}">
            ⎇ Switch
          </button>
          <button class="inspector-act-btn" data-cmd="git revert ${commit.shortHash}">
            ↺ Revert
          </button>
          <button class="inspector-act-btn" data-cmd="git cherry-pick ${commit.shortHash}">
            🍒 Cherry-pick
          </button>
        </div>

        <div class="inspector-section-heading">
          <span>Snapshot Files (${trackedFiles.length})</span>
        </div>
        <div class="inspector-files-list">
          ${filesListHtml}
        </div>
      </div>
    `;

    this.inspectorEl.style.display = 'block';

    // Copy Hash Button
    const copyBtn = this.inspectorBodyEl.querySelector('#inspector-copy-hash-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(commit.hash);
        copyBtn.textContent = '✓ Copied!';
        setTimeout(() => { if (copyBtn) copyBtn.textContent = '📋 Copy'; }, 1500);
      });
    }

    // Parent Link clicks
    this.inspectorBodyEl.querySelectorAll('.inspector-parent-link').forEach(btn => {
      btn.addEventListener('click', () => {
        const pHash = btn.getAttribute('data-parent-hash');
        this.selectCommit(pHash, repo);
      });
    });

    // Quick action buttons (populate terminal input and execute or focus)
    this.inspectorBodyEl.querySelectorAll('.inspector-act-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-cmd');
        const termInput = document.getElementById('terminal-input');
        if (termInput) {
          termInput.value = cmd;
          termInput.focus();
        }
      });
    });
  }

  /**
   * Compute (x, y) coordinates and swimlanes for each commit node
   */
  calculateLayout(repo, commits) {
    const sorted = [...commits].sort((a, b) => a.timestamp - b.timestamp);
    const nodes = [];
    const hashToNode = new Map();
    const branchLanes = new Map();
    let currentMaxLane = 0;

    branchLanes.set('main', 0);
    branchLanes.set('master', 0);

    sorted.forEach((commit, idx) => {
      let lane = 0;
      if (commit.parents.length > 0) {
        const parentNode = hashToNode.get(commit.parents[0]);
        if (parentNode) {
          lane = parentNode.lane;
        }
      }

      // Check if another branch is pointing here
      for (const [branch, headHash] of repo.refs.branches.entries()) {
        if (headHash === commit.hash && branch !== 'main' && branch !== 'master') {
          if (!branchLanes.has(branch)) {
            currentMaxLane++;
            branchLanes.set(branch, currentMaxLane);
          }
          lane = branchLanes.get(branch);
        }
      }

      const x = this.startX + lane * this.laneWidth;
      const y = this.startY + idx * this.rowHeight;

      const node = {
        commit,
        x,
        y,
        lane,
        parents: commit.parents
      };

      hashToNode.set(commit.hash, node);
      nodes.push(node);
    });

    return nodes;
  }

  /**
   * Generate complete SVG markup with compact crisp nodes
   */
  generateSVG(repo, nodes) {
    const height = Math.max(320, nodes.length * this.rowHeight + 60);
    const maxLane = Math.max(...nodes.map(n => n.lane), 0);
    const width = Math.max(340, (maxLane + 1) * this.laneWidth + 260);

    const hashToNode = new Map(nodes.map(n => [n.commit.hash, n]));
    const headCommit = repo.refs.getHeadCommit();
    const branchRefs = Array.from(repo.refs.branches.entries());
    const remoteRefs = Array.from(repo.refs.remoteTracking.entries());
    const tagRefs = Array.from(repo.refs.tags.entries());

    // Render connecting edges
    let edgesSvg = '';
    for (const node of nodes) {
      for (const parentHash of node.parents) {
        const parentNode = hashToNode.get(parentHash);
        if (parentNode) {
          const isCurve = node.x !== parentNode.x;
          let pathD = '';
          if (isCurve) {
            const midY = (node.y + parentNode.y) / 2;
            pathD = `M ${parentNode.x} ${parentNode.y} C ${parentNode.x} ${midY}, ${node.x} ${midY}, ${node.x} ${node.y}`;
          } else {
            pathD = `M ${parentNode.x} ${parentNode.y} L ${node.x} ${node.y}`;
          }
          const edgeColor = this.laneColors[node.lane % this.laneColors.length] || '#253046';
          edgesSvg += `<path d="${pathD}" fill="none" stroke="${edgeColor}" stroke-opacity="0.65" stroke-width="2.5" stroke-linecap="round" class="graph-edge" />`;
        }
      }
    }

    // Render Nodes & Badges
    let nodesSvg = '';
    for (const node of nodes) {
      const isHead = node.commit.hash === headCommit;
      const isSelected = node.commit.hash === this.selectedCommitHash;
      const matchingBranches = branchRefs.filter(([, h]) => h === node.commit.hash).map(([name]) => name);
      const matchingRemotes = remoteRefs.filter(([, h]) => h === node.commit.hash).map(([name]) => name);
      const matchingTags = tagRefs.filter(([, t]) => (typeof t === 'string' ? t : t.hash) === node.commit.hash).map(([name]) => name);

      const color = this.laneColors[node.lane % this.laneColors.length];

      // Commit Node Circle (Clean, crisp, not oversized)
      let nodeCircle = `
        <g class="commit-node-g ${isSelected ? 'selected' : ''}" data-hash="${node.commit.hash}" style="cursor: pointer;">
          ${isSelected ? `<circle cx="${node.x}" cy="${node.y}" r="${this.nodeRadius + 6}" fill="none" stroke="${color}" stroke-width="2" class="halo-selected" />` : ''}
          ${isHead ? `<circle cx="${node.x}" cy="${node.y}" r="${this.nodeRadius + 4}" fill="none" stroke="#4FAE8A" stroke-width="1.8" stroke-dasharray="3,2.5" />` : ''}
          <circle cx="${node.x}" cy="${node.y}" r="${this.nodeRadius}" fill="#131A29" stroke="${color}" stroke-width="2.5" class="node-circle" />
          <circle cx="${node.x}" cy="${node.y}" r="2.8" fill="${color}" />
        </g>
      `;

      // Labels & Text
      let labelOffset = node.x + 18;
      let badgeElements = '';

      // Commit Hash & message
      const hashText = `<text x="${labelOffset}" y="${node.y - 3}" fill="#E9E7E0" font-family="'JetBrains Mono', monospace" font-size="11" font-weight="600" class="commit-label-text">${node.commit.shortHash} <tspan fill="#8A93AC" font-weight="400">· ${this.escapeXml(node.commit.message)}</tspan></text>`;

      // Badges row
      let badgesY = node.y + 11;
      let currentBadgeX = labelOffset;

      if (isHead) {
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 8}" width="38" height="14" rx="3" fill="rgba(79, 174, 138, 0.22)" stroke="#4FAE8A" stroke-width="1" />
          <text x="${currentBadgeX + 19}" y="${badgesY + 3}" fill="#4FAE8A" font-family="'JetBrains Mono', monospace" font-size="8.5" font-weight="bold" text-anchor="middle">HEAD</text>
        `;
        currentBadgeX += 44;
      }

      for (const branch of matchingBranches) {
        const bWidth = Math.max(42, branch.length * 6 + 12);
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 8}" width="${bWidth}" height="14" rx="3" fill="rgba(242, 166, 90, 0.18)" stroke="#F2A65A" stroke-width="1" />
          <text x="${currentBadgeX + bWidth / 2}" y="${badgesY + 3}" fill="#F2A65A" font-family="'JetBrains Mono', monospace" font-size="8.5" font-weight="600" text-anchor="middle">${branch}</text>
        `;
        currentBadgeX += bWidth + 5;
      }

      for (const remote of matchingRemotes) {
        const rWidth = Math.max(48, remote.length * 6 + 12);
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 8}" width="${rWidth}" height="14" rx="3" fill="rgba(56, 189, 248, 0.18)" stroke="#38BDF8" stroke-width="1" />
          <text x="${currentBadgeX + rWidth / 2}" y="${badgesY + 3}" fill="#38BDF8" font-family="'JetBrains Mono', monospace" font-size="8.5" font-weight="600" text-anchor="middle">${remote}</text>
        `;
        currentBadgeX += rWidth + 5;
      }

      for (const tag of matchingTags) {
        const tWidth = Math.max(44, tag.length * 6 + 14);
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 8}" width="${tWidth}" height="14" rx="3" fill="rgba(234, 179, 8, 0.22)" stroke="#EAB308" stroke-width="1" />
          <text x="${currentBadgeX + tWidth / 2}" y="${badgesY + 3}" fill="#EAB308" font-family="'JetBrains Mono', monospace" font-size="8.5" font-weight="bold" text-anchor="middle">🏷️ ${tag}</text>
        `;
        currentBadgeX += tWidth + 5;
      }

      nodesSvg += `
        <g class="commit-group ${isSelected ? 'selected' : ''}" data-hash="${node.commit.hash}" style="cursor: pointer;">
          ${nodeCircle}
          ${hashText}
          ${badgeElements}
        </g>
      `;
    }

    return `
      <div class="graph-viewport-controls" aria-label="Graph view controls">
        <button type="button" data-graph-action="zoom-out" title="Zoom out">−</button>
        <span class="graph-zoom-label">${Math.round(this.zoom * 100)}%</span>
        <button type="button" data-graph-action="zoom-in" title="Zoom in">+</button>
        <button type="button" data-graph-action="fit" title="Fit the whole graph in the frame">Fit</button>
        <button type="button" data-graph-action="reset" title="Reset zoom and position">Reset</button>
      </div>
      <svg class="graph-svg" data-base-width="${width}" data-base-height="${height}" viewBox="0 0 ${width} ${height}" style="width:${width}px; height:${height}px; min-width:${width}px; min-height:${height}px;">
        <defs>
          <filter id="nodeGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        ${edgesSvg}
        ${nodesSvg}
      </svg>
    `;
  }

  escapeXml(unsafe) {
    return (unsafe || '').replace(/[<>&'"]/g, c => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
      }
    });
  }
}
