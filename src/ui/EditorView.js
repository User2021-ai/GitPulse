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
   * @param {import('../core/GitRepository.js').GitRepository} repo
   */
  constructor({ fileListEl, tabsContainerEl, editorTextarea, saveBtn, newFileBtn, editorStatusEl }, repo) {
    this.fileListEl = fileListEl;
    this.tabsContainerEl = tabsContainerEl;
    this.editorTextarea = editorTextarea;
    this.saveBtn = saveBtn;
    this.newFileBtn = newFileBtn;
    this.editorStatusEl = editorStatusEl;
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
  }

  saveCurrentFile() {
    if (!this.activeFile) return;
    const content = this.editorTextarea.value;
    this.repo.fs.writeFile(this.activeFile, content);
    this.editorStatusEl.textContent = `Saved ${this.activeFile}`;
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
  }

  render() {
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
  }
}
