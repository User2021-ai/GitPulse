/**
 * GitStore.js
 * Single Responsibility: Manages Git Objects (Commits) and References (Branches, HEAD, Tags, Remotes).
 */

export class GitCommit {
  /**
   * @param {Object} params
   * @param {string} params.hash
   * @param {string[]} params.parents
   * @param {string} params.message
   * @param {string} params.author
   * @param {number} params.timestamp
   * @param {Object.<string, string>} params.treeSnapshot - Map of path -> content
   */
  constructor({ hash, parents = [], message, author = 'Developer <dev@gitpulse.dev>', timestamp = Date.now(), treeSnapshot = {} }) {
    this.hash = hash;
    this.parents = parents;
    this.message = message;
    this.author = author;
    this.timestamp = timestamp;
    this.treeSnapshot = { ...treeSnapshot };
  }

  get shortHash() {
    return this.hash.slice(0, 7);
  }
}

export class GitObjectStore {
  constructor() {
    /** @type {Map<string, GitCommit>} */
    this.commits = new Map();
    /** @type {Array<{hash: string, shortHash: string, message: string, action: string, timestamp: number}>} */
    this.reflog = [];
  }

  /**
   * Generate pseudo SHA-1 hash for commit
   */
  static generateHash(message, parents, treeSnapshot) {
    const raw = `${Date.now()}_${message}_${parents.join('_')}_${JSON.stringify(treeSnapshot)}`;
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash << 5) - hash) + raw.charCodeAt(i);
      hash |= 0;
    }
    const hex1 = Math.abs(hash).toString(16).padStart(8, '0');
    const hex2 = Math.abs((hash ^ 0x55555555)).toString(16).padStart(8, '0');
    const hex3 = Math.abs((hash ^ 0xAAAAAAAA)).toString(16).padStart(8, '0');
    const hex4 = Math.abs((hash ^ 0x33333333)).toString(16).padStart(8, '0');
    const hex5 = Math.abs((hash ^ 0x77777777)).toString(16).padStart(8, '0');
    return (hex1 + hex2 + hex3 + hex4 + hex5).slice(0, 40);
  }

  /**
   * Put commit object into store
   * @param {GitCommit} commit 
   */
  putCommit(commit, action = 'commit') {
    this.commits.set(commit.hash, commit);
    this.reflog.unshift({
      hash: commit.hash,
      shortHash: commit.shortHash,
      message: commit.message,
      action,
      timestamp: commit.timestamp
    });
    return commit;
  }

  /**
   * Get the reflog entries (most recent first)
   * @returns {Array<{hash: string, shortHash: string, message: string, action: string, timestamp: number}>}
   */
  getReflog() {
    return this.reflog;
  }

  /**
   * Retrieve commit object
   * @param {string} hashOrShort 
   * @returns {GitCommit|null}
   */
  getCommit(hashOrShort) {
    if (!hashOrShort) return null;
    if (this.commits.has(hashOrShort)) {
      return this.commits.get(hashOrShort);
    }
    for (const [fullHash, commit] of this.commits.entries()) {
      if (fullHash.startsWith(hashOrShort)) {
        return commit;
      }
    }
    return null;
  }

  getAllCommits() {
    return Array.from(this.commits.values());
  }

  clear() {
    this.commits.clear();
    this.reflog = [];
  }
}

export class GitRefStore {
  constructor() {
    /** @type {Map<string, string>} branchName -> commitHash */
    this.branches = new Map();
    /** @type {Map<string, string>} tagName -> commitHash */
    this.tags = new Map();
    /** @type {Map<string, string>} remoteName -> commitHash */
    this.remoteTracking = new Map();
    
    // HEAD: either "ref: refs/heads/<branch>" or a detached commit SHA
    this.head = 'ref: refs/heads/main';
    this.defaultBranch = 'main';
  }

  get isDetached() {
    return !this.head.startsWith('ref:');
  }

  get currentBranch() {
    if (this.isDetached) return null;
    return this.head.replace('ref: refs/heads/', '');
  }

  setHeadBranch(branchName) {
    this.head = `ref: refs/heads/${branchName}`;
  }

  setHeadDetached(commitHash) {
    this.head = commitHash;
  }

  getBranchCommit(branchName) {
    return this.branches.get(branchName) || null;
  }

  setBranchCommit(branchName, commitHash) {
    this.branches.set(branchName, commitHash);
  }

  deleteBranch(branchName) {
    return this.branches.delete(branchName);
  }

  getHeadCommit() {
    if (this.isDetached) {
      return this.head;
    }
    const branch = this.currentBranch;
    return this.branches.get(branch) || null;
  }

  listBranches() {
    return Array.from(this.branches.keys());
  }

  listTags() {
    return Array.from(this.tags.keys());
  }

  clear() {
    this.branches.clear();
    this.tags.clear();
    this.remoteTracking.clear();
    this.head = `ref: refs/heads/${this.defaultBranch}`;
  }
}
