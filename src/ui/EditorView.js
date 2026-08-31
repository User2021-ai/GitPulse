/**
 * EditorView.js
 * Single Responsibility: Manages file list rendering, file selection,
 * in-browser code editor editing, and status tags (Untracked, Modified, Staged).
 */

export class EditorView {
  /**
   * @param {Object} elements
   * @param {HTMLElement} elements.fileListEl
   * @param {HTMLElement} elements.tabsContainerEl
   * @param {HTMLTextAreaElement} elements.editorTextarea
   * @param {HTMLElement} elements.saveBtn
   * @param {HTMLElement} elements.newFileBtn
   * @param {HTMLElement} elements.editorStatusEl
   * @param {HTMLElement} [elements.conflictBannerEl]
   * @param {import('../core/GitRepository.js').GitRepository} repo
   */
  constructor({ fileListEl, tabsContainerEl, editorTextarea, saveBtn, newFileBtn, editorStatusEl, conflictBannerEl }, repo) {
    this.fileListEl = fileListEl;
    this.tabsContainerEl = tabsContainerEl;
    this.editorTextarea = editorTextarea;
    this.saveBtn = saveBtn;
    this.newFileBtn = newFileBtn;
    this.editorStatusEl = editorStatusEl;
    this.conflictBannerEl = conflictBannerEl || document.getElementById('conflict-alert-banner');
    this.repo = repo;

    this.activeFile = null;

    this.initEvents();
  }

  initEvents() {
    this.saveBtn.addEventListener('click', () => this.saveCurrentFile());
    
    this.newFileBtn.addEventListener('click', () => {
      const fileName = prompt('Enter new file name (e.g., app.js, index.html):');
      if (fileName && fileName.trim()) {
        const cleanName = fileName.trim();
        this.repo.fs.writeFile(cleanName, '');
        this.openFile(cleanName);
      }
    });

    this.editorTextarea.addEventListener('keydown', (e) => {
      // Support Tab key in editor
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = this.editorTextarea.selectionStart;
        const end = this.editorTextarea.selectionEnd;
        this.editorTextarea.value = this.editorTextarea.value.substring(0, start) + '  ' + this.editorTextarea.value.substring(end);
        this.editorTextarea.selectionStart = this.editorTextarea.selectionEnd = start + 2;
      }
      // Ctrl+S or Cmd+S to save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        this.saveCurrentFile();
      }
    });

    this.editorTextarea.addEventListener('input', () => {
      this.checkConflictState();
    });
  }

  checkConflictState() {
    if (!this.conflictBannerEl) return;
    const content = this.editorTextarea.value || '';
    const hasConflict = content.includes('<<<<<<<') && content.includes('=======') && content.includes('>>>>>>>');

    if (hasConflict) {
      this.conflictBannerEl.style.display = 'flex';
      this.conflictBannerEl.innerHTML = `
        <div class="conflict-banner-text">
          <span class="conflict-icon">⚠️</span>
          <strong>Merge Conflict Detected:</strong> Edit file to remove conflict markers, then save and run <code>git add ${this.activeFile}</code>.
        </div>
        <div class="conflict-banner-actions">
          <button id="resolve-head-btn" class="conflict-solve-btn">Accept HEAD</button>
          <button id="resolve-incoming-btn" class="conflict-solve-btn">Accept Incoming</button>
        </div>
      `;

      const headBtn = this.conflictBannerEl.querySelector('#resolve-head-btn');
      if (headBtn) {
        headBtn.addEventListener('click', () => this.resolveConflictChoice('head'));
      }
      const incomingBtn = this.conflictBannerEl.querySelector('#resolve-incoming-btn');
      if (incomingBtn) {
        incomingBtn.addEventListener('click', () => this.resolveConflictChoice('incoming'));
      }
    } else {
      this.conflictBannerEl.style.display = 'none';
    }
  }

  resolveConflictChoice(choice) {
    let content = this.editorTextarea.value || '';
    // Match standard conflict marker block
    const conflictRegex = /<<<<<<<[^\n]*\n([\s\S]*?)=======\n([\s\S]*?)>>>>>>>[^\n]*/g;
    content = content.replace(conflictRegex, (match, headPart, incomingPart) => {
      return choice === 'head' ? headPart.trimEnd() : incomingPart.trimEnd();
    });
    this.editorTextarea.value = content;
    this.saveCurrentFile();
    this.checkConflictState();
  }

  saveCurrentFile() {
    if (!this.activeFile) return;
    const content = this.editorTextarea.value;
    this.repo.fs.writeFile(this.activeFile, content);
    this.editorStatusEl.textContent = `Saved ${this.activeFile}`;
    this.checkConflictState();
    setTimeout(() => {
      if (this.editorStatusEl) this.editorStatusEl.textContent = `UTF-8 · ${this.activeFile || 'No file selected'}`;
    }, 1500);
  }

  openFile(fileName) {
    this.activeFile = fileName;
    const content = this.repo.fs.readFile(fileName) || '';
    this.editorTextarea.value = content;
    this.editorTextarea.disabled = false;
    this.render();
    this.checkConflictState();
  }

  render({ syncContent = false } = {}) {
    const files = this.repo.fs.listFiles();
    const status = this.repo.getStatus();

    // Auto-select first file if none active
    if ((!this.activeFile || !this.repo.fs.exists(this.activeFile)) && files.length > 0) {
      this.activeFile = files[0].path;
      this.editorTextarea.value = files[0].content;
      this.editorTextarea.disabled = false;
    } else if (files.length === 0) {
      this.activeFile = null;
      this.editorTextarea.value = '// Workspace is empty. Click "+ File" or use terminal command "touch <name>" to create a file.';
      this.editorTextarea.disabled = true;
    } else if (syncContent && this.activeFile) {
      // Branches may contain the same path with different committed content.
      this.editorTextarea.value = this.repo.fs.readFile(this.activeFile) || '';
      this.editorTextarea.disabled = false;
    }

    if (this.editorStatusEl) {
      this.editorStatusEl.textContent = `UTF-8 · ${this.activeFile || 'No file selected'}`;
    }

    // Render File List
    this.fileListEl.innerHTML = '';
    for (const file of files) {
      const li = document.createElement('li');
      li.className = `file-tree-item ${file.path === this.activeFile ? 'active' : ''}`;

      let badge = '';
      if (status.initialized) {
        if (status.untracked.includes(file.path)) {
          badge = '<span class="file-status-indicator status-untracked">U</span>';
        } else if (status.stagedNew.includes(file.path) || status.stagedModified.includes(file.path)) {
          badge = '<span class="file-status-indicator status-staged">S</span>';
        } else if (status.modifiedNotStaged.includes(file.path)) {
          badge = '<span class="file-status-indicator status-modified">M</span>';
        }
      }

      li.innerHTML = `
        <span>📄 ${file.path}</span>
        ${badge}
      `;

      li.addEventListener('click', () => this.openFile(file.path));
      this.fileListEl.appendChild(li);
    }

    // Render Tabs
    this.tabsContainerEl.innerHTML = '';
    if (this.activeFile) {
      const tab = document.createElement('div');
      tab.className = 'editor-tab active';
      tab.innerHTML = `<span>📄 ${this.activeFile}</span>`;
      this.tabsContainerEl.appendChild(tab);
    }

    this.checkConflictState();
  }
}
