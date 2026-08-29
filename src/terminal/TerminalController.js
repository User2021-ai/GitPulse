/**
 * TerminalController.js
 * Advanced Terminal emulator featuring:
 * - Dynamic context-aware Tab Autocompletion (commands, subcommands, branches, files, hashes)
 * - Multi-match suggestion display with common prefix autocompletion
 * - Command history navigation (Up / Down)
 * - Real-time prompt updates with active branch
 * - ANSI color rendering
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

    this.lastTabContext = null;
    this.tabCycleIndex = -1;

    this.initEvents();
    this.printWelcome();
    this.updatePrompt();
  }

  initEvents() {
    this.inputEl.addEventListener('keydown', (e) => this.handleKeyDown(e));

    // Reset tab cycling on normal user typing
    this.inputEl.addEventListener('input', () => {
      this.lastTabContext = null;
      this.tabCycleIndex = -1;
    });

    // Focus input when clicking anywhere on terminal pane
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
    const branch = this.repo.refs.currentBranch || (this.repo.refs.isDetached ? 'detached HEAD' : 'main');
    this.promptBranchEl.textContent = ` (${branch})`;
  }

  printWelcome() {
    this.appendLine(`\x1b[36m█ GitPulse Virtual Terminal — Interactive Git Engine v1.0\x1b[0m`);
    this.appendLine(`Type \x1b[36mgit init\x1b[0m to start, \x1b[33mhelp\x1b[0m for commands, or press \x1b[32m[Tab]\x1b[0m for smart autocomplete.`);
    this.appendLine('');
  }

  handleKeyDown(e) {
    if (e.key === 'Enter') {
      const line = this.inputEl.value;
      this.inputEl.value = '';
      this.lastTabContext = null;
      this.tabCycleIndex = -1;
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

  /**
   * Find longest common prefix across an array of strings
   */
  getLongestCommonPrefix(strings) {
    if (!strings || strings.length === 0) return '';
    let prefix = strings[0];
    for (let i = 1; i < strings.length; i++) {
      while (strings[i].indexOf(prefix) !== 0) {
        prefix = prefix.substring(0, prefix.length - 1);
        if (prefix === '') return '';
      }
    }
    return prefix;
  }

  /**
   * Smart Context-Aware Tab Completion Engine
   */
  handleTabComplete() {
    const rawVal = this.inputEl.value;
    const trimmedLeft = rawVal.replace(/^\s+/, '');
    const tokens = trimmedLeft.split(/\s+/);
    const endsWithSpace = rawVal.endsWith(' ');

    const knownGitCommands = [
      'init', 'status', 'add', 'commit', 'log', 'branch',
      'switch', 'checkout', 'merge', 'diff', 'restore', 'reset',
      'revert', 'stash', 'tag', 'reflog', 'rebase', 'cherry-pick',
      'remote', 'fetch', 'push', 'pull'
    ];
    const topLevelCommands = ['git', 'help', 'clear', 'ls', 'cat', 'touch'];

    const branches = this.repo.isInitialized ? this.repo.refs.listBranches() : [];
    const files = this.repo.fs.listFiles().map(f => f.path);
    const commits = this.repo.objects.getAllCommits().map(c => c.shortHash);

    // Case 1: Empty input -> show top commands
    if (!trimmedLeft) {
      this.showSuggestionsList(['git status', 'git add .', 'git commit -m "', 'git log --oneline', 'git branch', 'git switch ']);
      return;
    }

    // Case 2: Typing top level command (e.g. "gi" or "cl")
    if (tokens.length === 1 && !endsWithSpace) {
      const match = topLevelCommands.filter(c => c.startsWith(tokens[0]));
      if (match.length === 1) {
        this.inputEl.value = match[0] + ' ';
      } else if (match.length > 1) {
        this.showSuggestionsList(match);
        const lcp = this.getLongestCommonPrefix(match);
        if (lcp.length > tokens[0].length) {
          this.inputEl.value = lcp;
        }
      }
      return;
    }

    // Case 3: "git <subcommand>" (e.g. "git st" or "git ")
    if (tokens[0] === 'git') {
      if ((tokens.length === 1 && endsWithSpace) || (tokens.length === 2 && !endsWithSpace)) {
        const query = tokens[1] || '';
        const matches = knownGitCommands.filter(cmd => cmd.startsWith(query));

        if (matches.length === 1) {
          let suffix = ' ';
          if (matches[0] === 'commit') suffix = ' -m "';
          if (matches[0] === 'log') suffix = ' --oneline';
          if (matches[0] === 'status' || matches[0] === 'diff') suffix = '';
          this.inputEl.value = `git ${matches[0]}${suffix}`;
        } else if (matches.length > 1) {
          this.showSuggestionsList(matches.map(m => `git ${m}`));
          const lcp = this.getLongestCommonPrefix(matches);
          if (lcp.length > query.length) {
            this.inputEl.value = `git ${lcp}`;
          }
        }
        return;
      }

      const sub = tokens[1];
      const argQuery = endsWithSpace ? '' : tokens[tokens.length - 1];

      // Case 4: Branch completions for switch, checkout, merge, rebase, branch -d
      if (['switch', 'checkout', 'merge', 'rebase'].includes(sub) || (sub === 'branch' && tokens.includes('-d'))) {
        const matches = branches.filter(b => b.startsWith(argQuery));
        if (matches.length === 1) {
          const prefix = tokens.slice(0, endsWithSpace ? tokens.length : tokens.length - 1).join(' ');
          this.inputEl.value = `${prefix} ${matches[0]}`.trim() + ' ';
        } else if (matches.length > 1) {
          this.showSuggestionsList(matches);
          const lcp = this.getLongestCommonPrefix(matches);
          if (lcp.length > argQuery.length) {
            const prefix = tokens.slice(0, endsWithSpace ? tokens.length : tokens.length - 1).join(' ');
            this.inputEl.value = `${prefix} ${lcp}`.trim();
          }
        }
        return;
      }

      // Case 5: File completions for add, restore, diff
      if (['add', 'restore', 'diff'].includes(sub)) {
        const candidateFiles = files.length > 0 ? files : ['README.md', 'index.html', 'app.js'];
        const matches = candidateFiles.filter(f => f.startsWith(argQuery));
        if (matches.length === 1) {
          const prefix = tokens.slice(0, endsWithSpace ? tokens.length : tokens.length - 1).join(' ');
          this.inputEl.value = `${prefix} ${matches[0]}`.trim();
        } else if (matches.length > 1) {
          this.showSuggestionsList(matches);
          const lcp = this.getLongestCommonPrefix(matches);
          if (lcp.length > argQuery.length) {
            const prefix = tokens.slice(0, endsWithSpace ? tokens.length : tokens.length - 1).join(' ');
            this.inputEl.value = `${prefix} ${lcp}`.trim();
          }
        }
        return;
      }

      // Case 6: Commit hash completions for revert, cherry-pick, reset
      if (['revert', 'cherry-pick', 'reset'].includes(sub)) {
        const matches = commits.filter(h => h.startsWith(argQuery));
        if (matches.length === 1) {
          const prefix = tokens.slice(0, endsWithSpace ? tokens.length : tokens.length - 1).join(' ');
          this.inputEl.value = `${prefix} ${matches[0]}`.trim();
        } else if (matches.length > 1) {
          this.showSuggestionsList(matches);
        }
        return;
      }

      // Case 7: Push & pull remotes
      if (['push', 'pull', 'fetch'].includes(sub)) {
        const remotes = Array.from(this.repo.remotes.keys());
        const candidates = remotes.length > 0 ? remotes : ['origin'];
        const matches = candidates.filter(r => r.startsWith(argQuery));
        if (matches.length === 1) {
          const prefix = tokens.slice(0, endsWithSpace ? tokens.length : tokens.length - 1).join(' ');
          this.inputEl.value = `${prefix} ${matches[0]} main`.trim();
        }
        return;
      }
    }

    // Case 8: Non-git file utilities (cat, touch)
    if (['cat', 'touch'].includes(tokens[0])) {
      const argQuery = endsWithSpace ? '' : tokens[tokens.length - 1];
      const matches = files.filter(f => f.startsWith(argQuery));
      if (matches.length === 1) {
        this.inputEl.value = `${tokens[0]} ${matches[0]}`;
      } else if (matches.length > 1) {
        this.showSuggestionsList(matches);
      }
    }
  }

  showSuggestionsList(suggestions) {
    if (!suggestions || suggestions.length === 0) return;
    const formatted = suggestions.map(s => `\x1b[36m${s}\x1b[0m`).join('    ');
    this.appendPromptLine(this.inputEl.value);
    this.appendLine(formatted);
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
    lineEl.innerHTML = `<span class="terminal-prompt-user">dev@gitpulse</span>:<span class="terminal-prompt-path">~/repo</span><span class="terminal-prompt-branch">${branch}</span>$ <span style="color:#FFF;">${this.escapeHtml(commandText)}</span>`;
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
                         .replace(/\x1b\[35m/g, '<span style="color:#C084FC;">')
                         .replace(/\x1b\[36m/g, '<span style="color:#38BDF8;">')
                         .replace(/\x1b\[1m/g, '<span style="font-weight:bold;">')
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
