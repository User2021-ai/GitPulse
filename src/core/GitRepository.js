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
      message: `Initialized empty Git repository in /virtual-repo/.git/`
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
}
