/**
 * GitHubSimulator.js
 * Simulates a GitHub remote repository (origin) with remote branches,
 * commits, pull requests, and automated teammate actions.
 */

import { GitCommit, GitObjectStore } from '../core/GitStore.js';

export class GitHubSimulator {
  /**
   * @param {import('../core/GitRepository.js').GitRepository} repo
   * @param {HTMLElement} containerEl
   */
  constructor(repo, containerEl) {
    this.repo = repo;
    this.containerEl = containerEl;

    // Attach simulator to repository instance for command interception (fetch/push)
    this.repo.simulator = this;

    /** @type {Map<string, { url: string, branches: Map<string, string>, commits: Map<string, GitCommit> }>} */
    this.remotes = new Map();
    /** @type {Array<{ id: number, title: string, fromBranch: string, toBranch: string, author: string, status: 'open'|'merged'|'closed', createdAt: number }>} */
    this.pullRequests = [];
    this.prIdCounter = 1;

    this.initDefaultRemote();
  }

  initDefaultRemote() {
    this.remotes.set('origin', {
      url: 'https://github.com/gitpulse/demo-project.git',
      branches: new Map([['main', null]]),
      commits: new Map()
    });
  }

  /**
   * Record when user executes git push to a remote
   */
  recordPush(remoteName, branch, commitHash) {
    const remote = this.remotes.get(remoteName);
    if (!remote) return;
    remote.branches.set(branch, commitHash);

    // Copy commit objects over to remote object store
    let curr = this.repo.objects.getCommit(commitHash);
    while (curr && !remote.commits.has(curr.hash)) {
      remote.commits.set(curr.hash, curr);
      if (curr.parents && curr.parents[0]) {
        curr = this.repo.objects.getCommit(curr.parents[0]);
      } else {
        break;
      }
    }

    this.render();
  }

  /**
   * Sync remote state into local repo tracking branches (called on git fetch)
   */
  syncToLocalTracking(remoteName) {
    const remote = this.remotes.get(remoteName);
    if (!remote) return;

    for (const [branch, commitHash] of remote.branches.entries()) {
      if (commitHash) {
        this.repo.refs.remoteTracking.set(`${remoteName}/${branch}`, commitHash);
        // Also ensure commit exists in local store
        const commit = remote.commits.get(commitHash);
        if (commit && !this.repo.objects.getCommit(commitHash)) {
          this.repo.objects.putCommit(commit, 'fetch');
        }
      }
    }

    this.render();
  }

  /**
   * Simulate a teammate pushing a new commit directly to GitHub remote
   */
  simulateTeammatePush(branchName = 'main', message = 'Sara: Update API config', files = { 'api.config.json': '{\n  "version": "2.0.0",\n  "env": "production"\n}' }, author = 'Sara Dev <sara@github.mock>') {
    const remote = this.remotes.get('origin');
    if (!remote) return null;

    const parentHash = remote.branches.get(branchName) || this.repo.refs.getHeadCommit() || null;
    const parentCommit = parentHash ? (remote.commits.get(parentHash) || this.repo.objects.getCommit(parentHash)) : null;
    const baseSnapshot = parentCommit ? { ...parentCommit.treeSnapshot } : {};
    const newSnapshot = { ...baseSnapshot, ...files };

    const newHash = GitObjectStore.generateHash(message, parentHash ? [parentHash] : [], newSnapshot);
    const commit = new GitCommit({
      hash: newHash,
      parents: parentHash ? [parentHash] : [],
      message,
      author,
      timestamp: Date.now(),
      treeSnapshot: newSnapshot
    });

    remote.commits.set(newHash, commit);
    remote.branches.set(branchName, newHash);
    this.repo.objects.putCommit(commit, 'remote-push');

    this.render();
    return commit;
  }

  /**
   * Open a new Pull Request on the simulated GitHub
   */
  openPullRequest(title, fromBranch, toBranch = 'main', author = 'You') {
    const pr = {
      id: this.prIdCounter++,
      title,
      fromBranch,
      toBranch,
      author,
      status: 'open',
      createdAt: Date.now()
    };
    this.pullRequests.unshift(pr);
    this.render();
    return pr;
  }

  /**
   * Merge a Pull Request
   */
  mergePullRequest(prId) {
    const pr = this.pullRequests.find(p => p.id === prId);
    if (!pr || pr.status !== 'open') return false;

    const remote = this.remotes.get('origin');
    if (!remote) return false;

    const fromHash = remote.branches.get(pr.fromBranch) || this.repo.refs.getBranchCommit(pr.fromBranch);
    const toHash = remote.branches.get(pr.toBranch) || this.repo.refs.getBranchCommit(pr.toBranch);

    if (fromHash) {
      // Fast forward or merge on remote
      remote.branches.set(pr.toBranch, fromHash);
      pr.status = 'merged';
      this.render();
      return true;
    }
    return false;
  }

  render() {
    if (!this.containerEl) return;

    const remote = this.remotes.get('origin') || { url: 'Not configured', branches: new Map() };
    const remoteBranches = Array.from(remote.branches.entries());
    const trackingBranches = Array.from(this.repo.refs.remoteTracking.entries());

    let branchesHtml = '';
    if (remoteBranches.length === 0) {
      branchesHtml = '<div class="gh-empty-note">No remote branches yet. Run <code>git push</code> to publish.</div>';
    } else {
      branchesHtml = remoteBranches.map(([b, hash]) => {
        const short = hash ? hash.slice(0, 7) : '(empty)';
        return `
          <div class="gh-branch-item">
            <span class="gh-branch-name"><span class="gh-icon">🌱</span> origin/${b}</span>
            <span class="gh-commit-badge">${short}</span>
          </div>
        `;
      }).join('');
    }

    let prsHtml = '';
    if (this.pullRequests.length === 0) {
      prsHtml = '<div class="gh-empty-note">No active Pull Requests.</div>';
    } else {
      prsHtml = this.pullRequests.map(pr => {
        const badgeClass = pr.status === 'open' ? 'gh-pr-open' : 'gh-pr-merged';
        const actionBtn = pr.status === 'open'
          ? `<button class="gh-merge-btn" data-pr-id="${pr.id}">Merge PR</button>`
          : `<span class="gh-merged-tag">Merged ✓</span>`;

        return `
          <div class="gh-pr-item ${pr.status}">
            <div class="gh-pr-header">
              <span class="gh-pr-badge ${badgeClass}">${pr.status.toUpperCase()} #${pr.id}</span>
              <span class="gh-pr-title">${pr.title}</span>
            </div>
            <div class="gh-pr-meta">
              <span>${pr.fromBranch} → ${pr.toBranch}</span> · <span>by ${pr.author}</span>
            </div>
            <div class="gh-pr-actions">
              ${actionBtn}
            </div>
          </div>
        `;
      }).join('');
    }

    this.containerEl.innerHTML = `
      <div class="gh-panel-inner">
        <!-- Remote repo card -->
        <div class="gh-card">
          <div class="gh-card-header">
            <span class="gh-icon">🐙</span>
            <strong>GitHub Remote: origin</strong>
          </div>
          <div class="gh-url-bar">${this.repo.remotes.get('origin') || remote.url}</div>

          <div class="gh-section-title">Remote Branches</div>
          <div class="gh-branches-list">
            ${branchesHtml}
          </div>

          <div class="gh-teammate-box">
            <div class="gh-teammate-header">
              <span>Collaborator Simulation</span>
            </div>
            <p class="gh-teammate-desc">Simulate a teammate pushing commits to origin to practice <code>git fetch</code> and <code>git pull</code>.</p>
            <button id="gh-simulate-push-btn" class="gh-action-btn">
              ⚡ Teammate Push to origin/main
            </button>
          </div>
        </div>

        <!-- Pull Requests Section -->
        <div class="gh-card" style="margin-top: 14px;">
          <div class="gh-card-header">
            <span class="gh-icon">🔀</span>
            <strong>Pull Requests</strong>
            <button id="gh-create-pr-btn" class="gh-sub-btn">+ New PR</button>
          </div>
          <div class="gh-pr-list">
            ${prsHtml}
          </div>
        </div>
      </div>
    `;

    // Attach event listeners
    const simBtn = this.containerEl.querySelector('#gh-simulate-push-btn');
    if (simBtn) {
      simBtn.addEventListener('click', () => {
        const commit = this.simulateTeammatePush(
          'main',
          'Sara: Update dependencies and server config',
          { 'server.config.json': '{\n  "port": 9000,\n  "auth": "jwt"\n}' }
        );
        if (commit) {
          window.rasidApp?.terminal?.appendLine(`\x1b[35m[GitHub Remote] Teammate Sara pushed commit ${commit.shortHash} to origin/main.\x1b[0m`);
          window.rasidApp?.terminal?.appendLine(`\x1b[36mTip: Run \`git fetch origin\` or \`git pull origin main\` to synchronize!\x1b[0m`);
          window.rasidApp?.handleRepoChange('remote-sim');
        }
      });
    }

    const createPrBtn = this.containerEl.querySelector('#gh-create-pr-btn');
    if (createPrBtn) {
      createPrBtn.addEventListener('click', () => {
        const branches = this.repo.refs.listBranches().filter(b => b !== 'main');
        const fromBranch = branches[0] || this.repo.refs.currentBranch || 'feature';
        this.openPullRequest(`Feature: integrate changes from ${fromBranch}`, fromBranch, 'main');
      });
    }

    this.containerEl.querySelectorAll('.gh-merge-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const prId = parseInt(e.currentTarget.getAttribute('data-pr-id'), 10);
        this.mergePullRequest(prId);
        window.rasidApp?.terminal?.appendLine(`\x1b[32m[GitHub Remote] PR #${prId} merged successfully on origin!\x1b[0m`);
        window.rasidApp?.handleRepoChange('remote-merge');
      });
    });
  }
}
