/**
 * TerminalController.js
 * Single Responsibility: Terminal emulator I/O, prompt handling, history buffer,
 * autocomplete, and ANSI color formatting.
 */

export class TerminalController {
  /**
   * @param {Object} elements
   * @param {HTMLElement} elements.outputEl
   * @param {HTMLInputElement} elements.inputEl
   * @param {HTMLElement} elements.promptBranchEl
   * @param {import('../commands/CommandRegistry.js').CommandRegistry} registry
   * @param {import('../core/GitRepository.js').GitRepository} repo
   */
  constructor({ outputEl, inputEl, promptBranchEl }, registry, repo) {
    this.outputEl = outputEl;
    this.inputEl = inputEl;
    this.promptBranchEl = promptBranchEl;
    this.registry = registry;
    this.repo = repo;

    this.history = [];
    this.historyIndex = -1;

    this.initEvents();
    this.printWelcome();
    this.updatePrompt();
  }

  initEvents() {
    this.inputEl.addEventListener('keydown', (e) => this.handleKeyDown(e));

    // Focus input when clicking anywhere on output
    this.outputEl.parentElement.addEventListener('click', (e) => {
      if (e.target.tagName !== 'BUTTON' && !e.target.classList.contains('quick-cmd-chip')) {
        this.inputEl.focus();
      }
    });
  }

  updatePrompt() {
    if (!this.promptBranchEl) return;
    if (!this.repo.isInitialized) {
      this.promptBranchEl.textContent = '';
      return;
    }
    const branch = this.repo.refs.currentBranch || 'detached';
    this.promptBranchEl.textContent = ` (${branch})`;
  }

  printWelcome() {
    this.appendLine(`\x1b[38;2;242;166;90m●\x1b[0m Welcome to \x1b[1mRasid Git Virtual Terminal\x1b[0m`);
    this.appendLine(`Type \x1b[36mgit status\x1b[0m, \x1b[36mgit init\x1b[0m, or \x1b[33mhelp\x1b[0m for guidance.`);
    this.appendLine('');
  }

  handleKeyDown(e) {
    if (e.key === 'Enter') {
      const line = this.inputEl.value;
      this.inputEl.value = '';
      this.executeLine(line);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.history.length > 0) {
        if (this.historyIndex === -1) {
          this.historyIndex = this.history.length - 1;
        } else if (this.historyIndex > 0) {
          this.historyIndex--;
        }
        this.inputEl.value = this.history[this.historyIndex] || '';
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.historyIndex !== -1) {
        if (this.historyIndex < this.history.length - 1) {
          this.historyIndex++;
          this.inputEl.value = this.history[this.historyIndex];
        } else {
          this.historyIndex = -1;
          this.inputEl.value = '';
        }
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      this.handleTabComplete();
    }
  }

  handleTabComplete() {
    const val = this.inputEl.value;
    const suggestions = [
      'git init', 'git status', 'git add .', 'git add ', 'git commit -m "',
      'git branch', 'git switch ', 'git switch -c ', 'git checkout ', 'git merge ',
      'git log --oneline', 'git diff', 'git restore ', 'git remote add origin ', 'git push origin main'
    ];

    const match = suggestions.find(s => s.startsWith(val));
    if (match) {
      this.inputEl.value = match;
    }
  }

  executeLine(inputLine) {
    const trimmed = inputLine.trim();
    if (!trimmed) {
      this.appendPromptLine('');
      return;
    }

    this.history.push(trimmed);
    this.historyIndex = -1;

    this.appendPromptLine(trimmed);

    const result = this.registry.execute(this.repo, trimmed);

    if (result.isClear) {
      this.outputEl.innerHTML = '';
      return;
    }

    if (result.output) {
      this.appendLine(result.output, result.success ? 'normal' : 'error');
    }

    this.updatePrompt();
    this.scrollToBottom();
  }

  appendPromptLine(commandText) {
    const branch = this.repo.isInitialized ? ` (${this.repo.refs.currentBranch || 'detached'})` : '';
    const lineEl = document.createElement('div');
    lineEl.className = 'terminal-line terminal-prompt-line';
    lineEl.innerHTML = `<span class="terminal-prompt-user">dev@rasid</span>:<span class="terminal-prompt-path">~/repo</span><span class="terminal-prompt-branch">${branch}</span>$ <span style="color:#FFF;">${this.escapeHtml(commandText)}</span>`;
    this.outputEl.appendChild(lineEl);
  }

  appendLine(text, style = 'normal') {
    const lineEl = document.createElement('div');
    lineEl.className = `terminal-line ${style === 'error' ? 'terminal-text-error' : ''}`;
    lineEl.innerHTML = this.ansiToHtml(text);
    this.outputEl.appendChild(lineEl);
    this.scrollToBottom();
  }

  scrollToBottom() {
    this.outputEl.scrollTop = this.outputEl.scrollHeight;
  }

  ansiToHtml(ansiStr) {
    let formatted = this.escapeHtml(ansiStr);
    formatted = formatted.replace(/\x1b\[31m/g, '<span style="color:#E5484D;">')
                         .replace(/\x1b\[32m/g, '<span style="color:#4FAE8A;">')
                         .replace(/\x1b\[33m/g, '<span style="color:#F2A65A;">')
                         .replace(/\x1b\[36m/g, '<span style="color:#38BDF8;">')
                         .replace(/\x1b\[1m/g, '<span style="font-weight:bold;">')
                         .replace(/\x1b\[38;2;242;166;90m/g, '<span style="color:#F2A65A;">')
                         .replace(/\x1b\[0m/g, '</span>');
    return formatted;
  }

  escapeHtml(unsafe) {
    return (unsafe || '').replace(/[<>&"]/g, c => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '"': return '&quot;';
      }
    });
  }
}
