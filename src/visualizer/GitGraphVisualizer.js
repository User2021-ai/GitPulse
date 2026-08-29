/**
 * GitGraphVisualizer.js
 * Single Responsibility: Pure SVG-based Git Graph renderer with interactive nodes,
 * branch lanes, HEAD indicators, and animated transitions.
 */

export class GitGraphVisualizer {
  /**
   * @param {HTMLElement} containerElement 
   */
  constructor(containerElement) {
    this.container = containerElement;
    this.nodeRadius = 14;
    this.rowHeight = 64;
    this.laneWidth = 48;
    this.startX = 50;
    this.startY = 40;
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
      return;
    }

    // Topological ordering of commits
    const nodes = this.calculateLayout(repo, allCommits);
    const svgContent = this.generateSVG(repo, nodes);
    this.container.innerHTML = svgContent;

    // Attach click listeners to commit nodes
    this.container.querySelectorAll('.commit-node-g').forEach(el => {
      el.addEventListener('click', () => {
        const hash = el.getAttribute('data-hash');
        const commit = repo.objects.getCommit(hash);
        if (commit) {
          alert(`Commit: ${commit.shortHash}\nAuthor: ${commit.author}\nMessage: "${commit.message}"\nTracked files: ${Object.keys(commit.treeSnapshot).join(', ')}`);
        }
      });
    });
  }

  /**
   * Compute (x, y) coordinates and swimlanes for each commit node
   */
  calculateLayout(repo, commits) {
    // Sort oldest first (top to bottom)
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
   * Generate complete SVG markup
   */
  generateSVG(repo, nodes) {
    const height = Math.max(380, nodes.length * this.rowHeight + 80);
    const width = Math.max(340, (Math.max(...nodes.map(n => n.lane), 0) + 1) * this.laneWidth + 240);

    const hashToNode = new Map(nodes.map(n => [n.commit.hash, n]));
    const headCommit = repo.refs.getHeadCommit();
    const branchRefs = Array.from(repo.refs.branches.entries()); // [branchName, hash]
    const remoteRefs = Array.from(repo.refs.remoteTracking.entries()); // [remoteBranch, hash]

    // Render edges first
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
          edgesSvg += `<path d="${pathD}" fill="none" stroke="#253046" stroke-width="3" stroke-linecap="round" />`;
        }
      }
    }

    // Render Nodes & Badges
    let nodesSvg = '';
    for (const node of nodes) {
      const isHead = node.commit.hash === headCommit;
      const matchingBranches = branchRefs.filter(([, h]) => h === node.commit.hash).map(([name]) => name);
      const matchingRemotes = remoteRefs.filter(([, h]) => h === node.commit.hash).map(([name]) => name);

      const color = node.lane === 0 ? '#F2A65A' : '#38BDF8';

      // Commit Node Circle
      let nodeCircle = `
        <g class="commit-node-g" data-hash="${node.commit.hash}" style="cursor: pointer;">
          ${isHead ? `<circle cx="${node.x}" cy="${node.y}" r="${this.nodeRadius + 6}" fill="none" stroke="#4FAE8A" stroke-width="2" stroke-dasharray="3,3" opacity="0.8" />` : ''}
          <circle cx="${node.x}" cy="${node.y}" r="${this.nodeRadius}" fill="#131A29" stroke="${color}" stroke-width="3" />
          <circle cx="${node.x}" cy="${node.y}" r="4" fill="${color}" />
        </g>
      `;

      // Labels & Text
      let labelOffset = node.x + 24;
      let badgeElements = '';

      // Commit Hash & message
      const hashText = `<text x="${labelOffset}" y="${node.y - 4}" fill="#E9E7E0" font-family="'JetBrains Mono', monospace" font-size="12" font-weight="600">${node.commit.shortHash} <tspan fill="#8A93AC" font-weight="400">· ${this.escapeXml(node.commit.message)}</tspan></text>`;

      // Badges row
      let badgesY = node.y + 12;
      let currentBadgeX = labelOffset;

      if (isHead) {
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 9}" width="46" height="16" rx="4" fill="rgba(79, 174, 138, 0.2)" stroke="#4FAE8A" stroke-width="1" />
          <text x="${currentBadgeX + 23}" y="${badgesY + 3}" fill="#4FAE8A" font-family="'JetBrains Mono', monospace" font-size="9.5" font-weight="bold" text-anchor="middle">HEAD</text>
        `;
        currentBadgeX += 52;
      }

      for (const branch of matchingBranches) {
        const bWidth = Math.max(48, branch.length * 7 + 14);
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 9}" width="${bWidth}" height="16" rx="4" fill="rgba(242, 166, 90, 0.18)" stroke="#F2A65A" stroke-width="1" />
          <text x="${currentBadgeX + bWidth / 2}" y="${badgesY + 3}" fill="#F2A65A" font-family="'JetBrains Mono', monospace" font-size="9.5" font-weight="600" text-anchor="middle">${branch}</text>
        `;
        currentBadgeX += bWidth + 6;
      }

      for (const remote of matchingRemotes) {
        const rWidth = Math.max(56, remote.length * 7 + 14);
        badgeElements += `
          <rect x="${currentBadgeX}" y="${badgesY - 9}" width="${rWidth}" height="16" rx="4" fill="rgba(56, 189, 248, 0.18)" stroke="#38BDF8" stroke-width="1" />
          <text x="${currentBadgeX + rWidth / 2}" y="${badgesY + 3}" fill="#38BDF8" font-family="'JetBrains Mono', monospace" font-size="9.5" font-weight="600" text-anchor="middle">${remote}</text>
        `;
        currentBadgeX += rWidth + 6;
      }

      nodesSvg += `
        <g class="commit-group">
          ${nodeCircle}
          ${hashText}
          ${badgeElements}
        </g>
      `;
    }

    return `
      <svg class="graph-svg" viewBox="0 0 ${width} ${height}" style="min-width:${width}px; min-height:${height}px;">
        <defs>
          <filter id="nodeGlow" x="-20%" y="-20%" width="140%" height="140%">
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
