/**
 * GitRepository.js
 * Façade orchestrator coordinating VirtualFS, GitIndex, GitObjectStore, and GitRefStore.
 */

import { VirtualFS } from './VirtualFS.js';
import { GitIndex } from './GitIndex.js';
import { GitObjectStore, GitRefStore, GitCommit } from './GitStore.js';

export class GitRepository {
  constructor() {
    this.fs = new VirtualFS();
    this.index = new GitIndex();
    this.objects = new GitObjectStore();
    this.refs = new GitRefStore();
    this.isInitialized = false;
    
    /** @type {Map<string, string>} remoteName -> url */
    this.remotes = new Map();
    /** @type {Array<{id: string, message: string, workingTree: Object, index: Object, branch: string}>} */
    this.stashStack = [];
    /** Active interactive bisect session, or null when no search is running. */
    this.bisectState = null;

    this.observers = new Set();

    // Propagate FS/Index changes
    this.fs.subscribe(() => this.notifyChange('fs'));
    this.index.subscribe(() => this.notifyChange('index'));
  }

  subscribe(observer) {
    this.observers.add(observer);
    return () => this.observers.delete(observer);
  }

  notifyChange(type = 'all') {
    for (const observer of this.observers) {
      observer(this, type);
    }
  }

  /**
   * Initialize repository (git init)
   */
  init(initialBranch = 'main') {
    this.isInitialized = true;
    this.refs.defaultBranch = initialBranch;
    this.refs.setHeadBranch(initialBranch);
    this.notifyChange('init');
    return {
      success: true,
      message: `Initialized empty Git repository in ~/repo/.git/`
    };
  }

  /**
   * Get current HEAD commit snapshot (file map)
   */
  getHeadSnapshot() {
    const headHash = this.refs.getHeadCommit();
    if (!headHash) return {};
    const commit = this.objects.getCommit(headHash);
    return commit ? commit.treeSnapshot : {};
  }

  /**
   * Compute comprehensive repository status
   */
  getStatus() {
    if (!this.isInitialized) {
      return { initialized: false };
    }
    const headSnapshot = this.getHeadSnapshot();
    const indexStatus = this.index.computeStatus(this.fs, headSnapshot);

    return {
      initialized: true,
      branch: this.refs.currentBranch,
      isDetached: this.refs.isDetached,
      headCommit: this.refs.getHeadCommit(),
      ...indexStatus
    };
  }

  /**
   * Stage a file (git add)
   */
  stageFile(path) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    
    if (path === '.' || path === '-A' || path === '--all') {
      const files = this.fs.listFiles();
      for (const file of files) {
        this.index.stage(file.path, file.content);
      }
      return files.length;
    }

    const norm = this.fs.normalizePath(path);
    if (!this.fs.exists(norm)) {
      throw new Error(`pathspec '${path}' did not match any files`);
    }
    const content = this.fs.readFile(norm);
    this.index.stage(norm, content);
    return 1;
  }

  /**
   * Create a commit (git commit)
   */
  commit(message, author = 'Developer <dev@rasid.org>') {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    if (!message || !message.trim()) {
      throw new Error('Aborting commit due to empty commit message.');
    }

    const staged = this.index.getStagedFiles();
    const headSnapshot = this.getHeadSnapshot();

    if (staged.length === 0) {
      throw new Error('nothing to commit, working tree clean (no changes added to commit)');
    }

    // Build new tree snapshot = head snapshot updated with staged entries
    const newSnapshot = { ...headSnapshot };
    for (const entry of staged) {
      newSnapshot[entry.path] = entry.content;
    }

    const headHash = this.refs.getHeadCommit();
    const parents = headHash ? [headHash] : [];
    const hash = GitObjectStore.generateHash(message, parents, newSnapshot);

    const commitObj = new GitCommit({
      hash,
      parents,
      message: message.trim(),
      author,
      timestamp: Date.now(),
      treeSnapshot: newSnapshot
    });

    this.objects.putCommit(commitObj);

    if (this.refs.isDetached) {
      this.refs.setHeadDetached(hash);
    } else {
      const curBranch = this.refs.currentBranch;
      this.refs.setBranchCommit(curBranch, hash);
    }

    this.index.clear();
    this.notifyChange('commit');

    return commitObj;
  }

  /**
   * Create or switch branch
   */
  createBranch(branchName) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    const headHash = this.refs.getHeadCommit();
    if (!headHash) {
      throw new Error(`fatal: not a valid object name: 'master' or 'main' (no commits yet)`);
    }
    if (this.refs.branches.has(branchName)) {
      throw new Error(`fatal: a branch named '${branchName}' already exists.`);
    }
    this.refs.setBranchCommit(branchName, headHash);
    this.notifyChange('branch');
    return true;
  }

  /**
   * Switch / Checkout branch or commit
   */
  checkout(target, createNew = false) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');

    if (createNew) {
      this.createBranch(target);
      this.refs.setHeadBranch(target);
      this.notifyChange('checkout');
      return { type: 'branch', name: target, created: true };
    }

    // Target is existing branch
    if (this.refs.branches.has(target)) {
      this.refs.setHeadBranch(target);
      const commitHash = this.refs.getBranchCommit(target);
      if (commitHash) {
        const commit = this.objects.getCommit(commitHash);
        if (commit) {
          this.fs.loadSnapshot(commit.treeSnapshot);
        }
      }
      this.index.clear();
      this.notifyChange('checkout');
      return { type: 'branch', name: target, created: false };
    }

    // Target is commit hash (detached HEAD)
    const commit = this.objects.getCommit(target);
    if (commit) {
      this.refs.setHeadDetached(commit.hash);
      this.fs.loadSnapshot(commit.treeSnapshot);
      this.index.clear();
      this.notifyChange('checkout');
      return { type: 'detached', hash: commit.hash };
    }

    throw new Error(`error: pathspec '${target}' did not match any file(s) known to git`);
  }

  /**
   * Merge branch into current branch
   */
  merge(targetBranch) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    if (this.refs.isDetached) throw new Error('fatal: You are in detached HEAD state. Cannot merge.');

    const currentBranch = this.refs.currentBranch;
    if (currentBranch === targetBranch) {
      throw new Error(`Already on '${currentBranch}'`);
    }

    const targetHash = this.refs.getBranchCommit(targetBranch);
    if (!targetHash) {
      throw new Error(`merge: ${targetBranch} - not something we can merge`);
    }

    const currentHash = this.refs.getBranchCommit(currentBranch);
    if (!currentHash) {
      // Fast-forward on empty branch
      this.refs.setBranchCommit(currentBranch, targetHash);
      const targetCommit = this.objects.getCommit(targetHash);
      this.fs.loadSnapshot(targetCommit.treeSnapshot);
      this.notifyChange('merge');
      return { type: 'fast-forward', commit: targetCommit };
    }

    if (currentHash === targetHash) {
      return { type: 'already-up-to-date' };
    }

    const currentCommit = this.objects.getCommit(currentHash);
    const targetCommit = this.objects.getCommit(targetHash);

    // Merge snapshots
    const mergedSnapshot = { ...currentCommit.treeSnapshot };
    let hasConflict = false;
    const conflictFiles = [];

    for (const [path, targetContent] of Object.entries(targetCommit.treeSnapshot)) {
      const curContent = mergedSnapshot[path];
      if (curContent === undefined) {
        mergedSnapshot[path] = targetContent;
      } else if (curContent !== targetContent) {
        // Simple conflict marker injection
        hasConflict = true;
        conflictFiles.push(path);
        mergedSnapshot[path] = `<<<<<<< HEAD (${currentBranch})\n${curContent}\n=======\n${targetContent}\n>>>>>>> ${targetBranch}`;
      }
    }

    if (hasConflict) {
      this.fs.loadSnapshot(mergedSnapshot);
      this.notifyChange('conflict');
      return {
        type: 'conflict',
        conflictFiles
      };
    }

    // Auto merge commit
    const mergeMessage = `Merge branch '${targetBranch}' into ${currentBranch}`;
    const mergeHash = GitObjectStore.generateHash(mergeMessage, [currentHash, targetHash], mergedSnapshot);
    const mergeCommit = new GitCommit({
      hash: mergeHash,
      parents: [currentHash, targetHash],
      message: mergeMessage,
      treeSnapshot: mergedSnapshot
    });

    this.objects.putCommit(mergeCommit);
    this.refs.setBranchCommit(currentBranch, mergeHash);
    this.fs.loadSnapshot(mergedSnapshot);
    this.index.clear();
    this.notifyChange('merge');

    return { type: 'merge-commit', commit: mergeCommit };
  }

  /**
   * Reset repository to clean initial state or predefined playground
   */
  resetAll() {
    this.fs.clear();
    this.index.clear();
    this.objects.clear();
    this.refs.clear();
    this.remotes.clear();
    this.stashStack = [];
    this.isInitialized = false;
    this.notifyChange('reset');
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STASH
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Save current working tree changes and staged files to stash stack (git stash)
   */
  stash(message) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    const status = this.getStatus();
    const hasChanges = (status.modifiedNotStaged.length + status.stagedNew.length +
      status.stagedModified.length + status.untracked.length) > 0;
    if (!hasChanges) {
      throw new Error('No local changes to save');
    }

    // Capture current working tree and index
    const workingSnapshot = {};
    for (const f of this.fs.listFiles()) {
      workingSnapshot[f.path] = f.content;
    }
    const indexSnapshot = {};
    for (const [path, entry] of this.index.entries) {
      indexSnapshot[path] = entry.content;
    }

    const headSnapshot = this.getHeadSnapshot();
    const stashMsg = message || `WIP on ${this.refs.currentBranch}: stash@{${this.stashStack.length}}`;
    this.stashStack.push({
      id: this.stashStack.length,
      message: stashMsg,
      workingSnapshot,
      indexSnapshot,
      branch: this.refs.currentBranch,
      timestamp: Date.now()
    });

    // Reset working tree to HEAD
    this.fs.loadSnapshot(headSnapshot);
    this.index.clear();
    this.notifyChange('stash');
    return stashMsg;
  }

  /**
   * Restore most recent stash (git stash pop)
   */
  stashPop() {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    if (this.stashStack.length === 0) {
      throw new Error('No stash entries found.');
    }
    const entry = this.stashStack.pop();
    this.fs.loadSnapshot(entry.workingSnapshot);
    this.notifyChange('stash-pop');
    return entry;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // REVERT
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Create a revert commit that inverts the changes of a target commit (git revert)
   * @param {string} commitHashOrShort
   */
  revert(commitHashOrShort) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    const target = this.objects.getCommit(commitHashOrShort);
    if (!target) {
      throw new Error(`fatal: bad revision '${commitHashOrShort}'`);
    }

    // Compute parent snapshot of the target commit (what it changed FROM)
    const parentHash = target.parents[0] || null;
    const parentSnapshot = parentHash
      ? (this.objects.getCommit(parentHash)?.treeSnapshot || {})
      : {};

    // Build revert snapshot: apply inverse of target's changes onto current HEAD
    const currentSnapshot = { ...this.getHeadSnapshot() };
    for (const [path, targetContent] of Object.entries(target.treeSnapshot)) {
      const beforeContent = parentSnapshot[path];
      if (beforeContent === undefined) {
        // Target added this file — revert removes it
        delete currentSnapshot[path];
      } else {
        // Target changed this file — revert restores to before-state
        currentSnapshot[path] = beforeContent;
      }
    }

    const revertMsg = `Revert "${target.message}"`;
    const headHash = this.refs.getHeadCommit();
    const hash = GitObjectStore.generateHash(revertMsg, headHash ? [headHash] : [], currentSnapshot);
    const revertCommit = new GitCommit({
      hash,
      parents: headHash ? [headHash] : [],
      message: revertMsg,
      treeSnapshot: currentSnapshot
    });

    this.objects.putCommit(revertCommit, 'revert');
    if (!this.refs.isDetached) {
      this.refs.setBranchCommit(this.refs.currentBranch, hash);
    } else {
      this.refs.setHeadDetached(hash);
    }
    this.fs.loadSnapshot(currentSnapshot);
    this.index.clear();
    this.notifyChange('revert');
    return revertCommit;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RESET
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Reset HEAD (and optionally working tree/index) to a target commit (git reset)
   * @param {string} target - commit hash or 'HEAD~N'
   * @param {'soft'|'mixed'|'hard'} mode
   */
  reset(target, mode = 'mixed') {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');

    let targetHash;
    if (target === 'HEAD' || !target) {
      targetHash = this.refs.getHeadCommit();
    } else if (/^HEAD~(\d+)$/.test(target)) {
      const steps = parseInt(target.match(/^HEAD~(\d+)$/)[1]);
      let curr = this.objects.getCommit(this.refs.getHeadCommit());
      for (let i = 0; i < steps && curr; i++) {
        curr = this.objects.getCommit(curr.parents[0]);
      }
      targetHash = curr?.hash || null;
    } else {
      const commit = this.objects.getCommit(target);
      targetHash = commit?.hash || null;
    }

    if (!targetHash) throw new Error(`fatal: ambiguous argument '${target}'`);

    const targetCommit = this.objects.getCommit(targetHash);

    if (!this.refs.isDetached) {
      this.refs.setBranchCommit(this.refs.currentBranch, targetHash);
    } else {
      this.refs.setHeadDetached(targetHash);
    }

    if (mode === 'mixed' || mode === 'hard') {
      this.index.clear();
    }
    if (mode === 'hard' && targetCommit) {
      this.fs.loadSnapshot(targetCommit.treeSnapshot);
    }

    this.notifyChange('reset');
    return { mode, targetHash, targetCommit };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // REBASE
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Rebase current branch commits on top of a target branch (git rebase)
   * Handles linear case only (no conflict detection in this implementation).
   * @param {string} targetBranch
   */
  rebase(targetBranch) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    if (this.refs.isDetached) throw new Error('fatal: Cannot rebase in detached HEAD state.');

    const currentBranch = this.refs.currentBranch;
    if (currentBranch === targetBranch) {
      throw new Error(`Already on '${currentBranch}'`);
    }

    const targetHash = this.refs.getBranchCommit(targetBranch);
    if (!targetHash) throw new Error(`fatal: invalid upstream '${targetBranch}'`);

    const currentHash = this.refs.getBranchCommit(currentBranch);
    if (!currentHash) throw new Error('fatal: current branch has no commits to rebase');

    const targetCommit = this.objects.getCommit(targetHash);

    // Find commits on current branch not in target (simplified: all commits on current branch)
    const currentChain = [];
    let c = this.objects.getCommit(currentHash);
    const visited = new Set();
    while (c && !visited.has(c.hash)) {
      visited.add(c.hash);
      currentChain.unshift(c); // oldest first
      c = this.objects.getCommit(c.parents[0]);
    }

    // Find commits that diverge from target (not in target's ancestry)
    const targetAncestors = new Set();
    let t = targetCommit;
    const tv = new Set();
    while (t && !tv.has(t.hash)) {
      tv.add(t.hash);
      targetAncestors.add(t.hash);
      t = this.objects.getCommit(t.parents[0]);
    }

    const toReplay = currentChain.filter(commit => !targetAncestors.has(commit.hash));

    if (toReplay.length === 0) {
      // Already up to date
      return { type: 'up-to-date' };
    }

    // Replay commits on top of target
    let baseSnapshot = { ...targetCommit.treeSnapshot };
    let baseHash = targetHash;
    const newCommits = [];

    for (const origCommit of toReplay) {
      // Apply this commit's changes to the base snapshot
      const newSnapshot = { ...baseSnapshot, ...origCommit.treeSnapshot };
      const newHash = GitObjectStore.generateHash(
        origCommit.message, [baseHash], newSnapshot
      );
      const newCommit = new GitCommit({
        hash: newHash,
        parents: [baseHash],
        message: origCommit.message,
        author: origCommit.author,
        timestamp: Date.now(),
        treeSnapshot: newSnapshot
      });
      this.objects.putCommit(newCommit, 'rebase');
      newCommits.push(newCommit);
      baseSnapshot = newSnapshot;
      baseHash = newHash;
    }

    this.refs.setBranchCommit(currentBranch, baseHash);
    this.fs.loadSnapshot(baseSnapshot);
    this.index.clear();
    this.notifyChange('rebase');
    return { type: 'success', replayed: newCommits.length };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CHERRY-PICK
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Apply changes from a specific commit onto the current branch (git cherry-pick)
   * @param {string} commitHashOrShort
   */
  cherryPick(commitHashOrShort) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    const source = this.objects.getCommit(commitHashOrShort);
    if (!source) {
      throw new Error(`fatal: bad revision '${commitHashOrShort}'`);
    }

    const headHash = this.refs.getHeadCommit();
    const headSnapshot = this.getHeadSnapshot();

    // Compute diff: what the source commit changed vs its parent
    const sourceParentHash = source.parents[0];
    const sourceParentSnapshot = sourceParentHash
      ? (this.objects.getCommit(sourceParentHash)?.treeSnapshot || {})
      : {};

    // Apply source commit's changes on top of current HEAD
    const newSnapshot = { ...headSnapshot };
    for (const [path, content] of Object.entries(source.treeSnapshot)) {
      if (content !== sourceParentSnapshot[path]) {
        newSnapshot[path] = content;
      }
    }

    const newHash = GitObjectStore.generateHash(source.message, headHash ? [headHash] : [], newSnapshot);
    const cherryCommit = new GitCommit({
      hash: newHash,
      parents: headHash ? [headHash] : [],
      message: source.message,
      author: source.author,
      timestamp: Date.now(),
      treeSnapshot: newSnapshot
    });

    this.objects.putCommit(cherryCommit, 'cherry-pick');
    if (!this.refs.isDetached) {
      this.refs.setBranchCommit(this.refs.currentBranch, newHash);
    } else {
      this.refs.setHeadDetached(newHash);
    }
    this.fs.loadSnapshot(newSnapshot);
    this.index.clear();
    this.notifyChange('cherry-pick');
    return cherryCommit;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TAG
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Create a tag on the current HEAD commit (git tag)
   * @param {string} name
   * @param {string|null} message - if provided, creates annotated tag
   */
  tag(name, message = null) {
    if (!this.isInitialized) throw new Error('fatal: not a git repository');
    if (this.refs.tags.has(name)) {
      throw new Error(`fatal: tag '${name}' already exists`);
    }
    const headHash = this.refs.getHeadCommit();
    if (!headHash) throw new Error('fatal: Failed to resolve HEAD as a valid ref');
    this.refs.tags.set(name, { hash: headHash, message, annotated: !!message, timestamp: Date.now() });
    this.notifyChange('tag');
    return { name, hash: headHash, annotated: !!message };
  }
}
