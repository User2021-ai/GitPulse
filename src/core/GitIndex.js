/**
 * GitIndex.js
 * Single Responsibility: Manages the Git Staging Area (Index) and file status calculation.
 */

export class StagedEntry {
  constructor(path, content, hash, stageTime = Date.now()) {
    this.path = path;
    this.content = content;
    this.hash = hash;
    this.stageTime = stageTime;
  }
}

export class GitIndex {
  constructor() {
    /** @type {Map<string, StagedEntry>} */
    this.entries = new Map();
    this.listeners = new Set();
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const listener of this.listeners) {
      listener(this.getStagedFiles());
    }
  }

  /**
   * Stage a file with its current content
   */
  stage(path, content) {
    const hash = GitIndex.hashContent(content);
    this.entries.set(path, new StagedEntry(path, content, hash));
    this.notify();
  }

  /**
   * Unstage a file
   */
  unstage(path) {
    const res = this.entries.delete(path);
    if (res) this.notify();
    return res;
  }

  /**
   * Clear all staged entries
   */
  clear() {
    this.entries.clear();
    this.notify();
  }

  /**
   * Get all staged entries
   * @returns {StagedEntry[]}
   */
  getStagedFiles() {
    return Array.from(this.entries.values());
  }

  /**
   * Simple deterministic hash for file content
   */
  static hashContent(content) {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * Compute file statuses: untracked, modified, staged, committed/clean
   * @param {import('./VirtualFS.js').VirtualFS} fs 
   * @param {Object.<string, string>} headSnapshot 
   */
  computeStatus(fs, headSnapshot = {}) {
    const workingFiles = fs.listFiles();
    const workingMap = new Map(workingFiles.map(f => [f.path, f.content]));
    
    const untracked = [];
    const modifiedNotStaged = [];
    const stagedNew = [];
    const stagedModified = [];
    const stagedDeleted = [];
    const deletedNotStaged = [];
    const clean = [];

    // All known paths across Working Tree, Staging, and HEAD
    const allPaths = new Set([
      ...workingMap.keys(),
      ...this.entries.keys(),
      ...Object.keys(headSnapshot)
    ]);

    for (const path of allPaths) {
      const inWorking = workingMap.has(path);
      const inStaged = this.entries.has(path);
      const inHead = Object.prototype.hasOwnProperty.call(headSnapshot, path);

      const workContent = inWorking ? workingMap.get(path) : null;
      const stagedContent = inStaged ? this.entries.get(path).content : null;
      const headContent = inHead ? headSnapshot[path] : null;

      // Case 1: Staged files
      if (inStaged) {
        if (!inHead) {
          stagedNew.push(path);
        } else if (stagedContent !== headContent) {
          stagedModified.push(path);
        }

        // Also check if working tree modified after staging
        if (inWorking && workContent !== stagedContent) {
          modifiedNotStaged.push(path);
        } else if (!inWorking) {
          deletedNotStaged.push(path);
        }
      } 
      // Case 2: In HEAD but not staged
      else if (inHead) {
        if (!inWorking) {
          deletedNotStaged.push(path);
        } else if (workContent !== headContent) {
          modifiedNotStaged.push(path);
        } else {
          clean.push(path);
        }
      } 
      // Case 3: Only in working tree (Untracked)
      else if (inWorking) {
        untracked.push(path);
      }
    }

    return {
      untracked,
      modifiedNotStaged,
      stagedNew,
      stagedModified,
      stagedDeleted,
      deletedNotStaged,
      clean,
      isClean: untracked.length === 0 && modifiedNotStaged.length === 0 &&
               stagedNew.length === 0 && stagedModified.length === 0 && stagedDeleted.length === 0
    };
  }
}
