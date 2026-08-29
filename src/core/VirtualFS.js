/**
 * VirtualFS.js
 * Single Responsibility: Manages in-memory files and directory structures
 * for the virtual Git playground.
 */

export class VirtualFile {
  constructor(path, content = '', modified = Date.now()) {
    this.path = path;
    this.content = content;
    this.modified = modified;
  }

  clone() {
    return new VirtualFile(this.path, this.content, this.modified);
  }
}

export class VirtualFS {
  constructor() {
    /** @type {Map<string, VirtualFile>} */
    this.files = new Map();
    this.listeners = new Set();
  }

  /**
   * Subscribe to file system changes
   * @param {Function} callback 
   */
  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const listener of this.listeners) {
      listener(this.listFiles());
    }
  }

  /**
   * Normalize path (strip leading slashes/dots)
   */
  normalizePath(path) {
    return path.replace(/^\.?\/+/, '').trim();
  }

  /**
   * Write or update a file
   */
  writeFile(path, content = '') {
    const norm = this.normalizePath(path);
    if (!norm) return false;
    const file = new VirtualFile(norm, content, Date.now());
    this.files.set(norm, file);
    this.notify();
    return true;
  }

  /**
   * Read file content
   */
  readFile(path) {
    const norm = this.normalizePath(path);
    const file = this.files.get(norm);
    return file ? file.content : null;
  }

  /**
   * Check if file exists
   */
  exists(path) {
    const norm = this.normalizePath(path);
    return this.files.has(norm);
  }

  /**
   * Delete a file
   */
  deleteFile(path) {
    const norm = this.normalizePath(path);
    const deleted = this.files.delete(norm);
    if (deleted) this.notify();
    return deleted;
  }

  /**
   * List all files in working directory
   * @returns {VirtualFile[]}
   */
  listFiles() {
    return Array.from(this.files.values()).map(f => f.clone());
  }

  /**
   * Clear all files
   */
  clear() {
    this.files.clear();
    this.notify();
  }

  /**
   * Load a snapshot of files
   * @param {Object.<string, string>} fileMap 
   */
  loadSnapshot(fileMap = {}) {
    this.files.clear();
    for (const [path, content] of Object.entries(fileMap)) {
      this.writeFile(path, content);
    }
  }
}
