/**
 * CommandRegistry.js
 * Open-Closed Principle: Allows registering and executing Git commands without modifying caller code.
 * Includes intelligent Levenshtein-distance typo suggestion helper.
 */

export class CommandRegistry {
  constructor() {
    /** @type {Map<string, IGitCommand>} */
    this.commands = new Map();
  }

  /**
   * Register a new command implementation
   * @param {string} name 
   * @param {IGitCommand} commandInstance 
   */
  register(name, commandInstance) {
    this.commands.set(name.toLowerCase(), commandInstance);
  }

  /**
   * Get list of all registered Git subcommands
   * @returns {string[]}
   */
  getKnownGitSubcommands() {
    const list = [];
    for (const key of this.commands.keys()) {
      if (key.startsWith('git_')) {
        list.push(key.replace('git_', ''));
      }
    }
    return list;
  }

  /**
   * Get list of top-level shell commands
   * @returns {string[]}
   */
  getKnownShellCommands() {
    const list = ['git'];
    for (const key of this.commands.keys()) {
      if (!key.startsWith('git_')) {
        list.push(key);
      }
    }
    return list;
  }

  /**
   * Compute Levenshtein distance between two strings
   */
  static levenshtein(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }
    return matrix[b.length][a.length];
  }

  /**
   * Find closest matching candidate string
   */
  findClosestMatch(input, candidates, maxDistance = 3) {
    let closest = null;
    let minDistance = Infinity;

    for (const cand of candidates) {
      // Direct prefix or substring boost
      if (cand.startsWith(input) || input.startsWith(cand)) {
        return cand;
      }
      const dist = CommandRegistry.levenshtein(input.toLowerCase(), cand.toLowerCase());
      if (dist < minDistance && dist <= maxDistance) {
        minDistance = dist;
        closest = cand;
      }
    }
    return closest;
  }

  /**
   * Parse input line into command, subcommand, and argument flags
   * @param {string} inputLine 
   */
  parse(inputLine) {
    const raw = inputLine.trim();
    if (!raw) return null;

    // Tokenize preserving quotes
    const tokens = [];
    let current = '';
    let inQuotes = false;
    let quoteChar = '';

    for (let i = 0; i < raw.length; i++) {
      const char = raw[i];
      if ((char === '"' || char === "'") && !inQuotes) {
        inQuotes = true;
        quoteChar = char;
      } else if (char === quoteChar && inQuotes) {
        inQuotes = false;
        quoteChar = '';
      } else if (char === ' ' && !inQuotes) {
        if (current.length > 0) {
          tokens.push(current);
          current = '';
        }
      } else {
        current += char;
      }
    }
    if (current.length > 0) {
      tokens.push(current);
    }

    if (tokens.length === 0) return null;

    const base = tokens[0].toLowerCase();
    const args = tokens.slice(1);

    return { raw, base, args, tokens };
  }

  /**
   * Execute parsed command against repository
   * @param {import('../core/GitRepository.js').GitRepository} repo 
   * @param {string} inputLine 
   */
  execute(repo, inputLine) {
    const parsed = this.parse(inputLine);
    if (!parsed) return { success: true, output: '' };

    if (parsed.base !== 'git') {
      // Non-git utility commands (clear, help, ls, cat, touch, echo)
      const utilCmd = this.commands.get(parsed.base);
      if (utilCmd) {
        return utilCmd.execute(repo, parsed.args);
      }

      const suggestion = this.findClosestMatch(parsed.base, this.getKnownShellCommands());
      const suggestionText = suggestion ? `\n\x1b[33mDid you mean this?\x1b[0m\n  \x1b[36m${suggestion}\x1b[0m` : '';

      return {
        success: false,
        output: `command not found: ${parsed.base}. Type 'help' for available commands.${suggestionText}`
      };
    }

    if (parsed.args.length === 0 || parsed.args[0] === '--help' || parsed.args[0] === '-h') {
      return {
        success: true,
        output: [
          'GitPulse Virtual Git Engine v1.0.0',
          'Supported Git commands:',
          '  init       Initialize a virtual repository',
          '  status     Show the working tree and staging status',
          '  add        Add file contents to the staging index',
          '  commit     Record changes to the repository (-m "msg")',
          '  log        Show commit history logs (--oneline, --graph)',
          '  show       Show a commit and its file changes',
          '  branch     List, create, or delete branches (-d, -a)',
          '  worktree   List linked working trees',
          '  switch     Switch branches (-c to create)',
          '             Use --detach <commit> to inspect a commit',
          '  checkout   Switch branches or restore working tree files',
          '  merge      Join two development histories together',
          '  diff       Show changes between commits or working tree',
          '  restore    Restore working tree or staged files',
          '  reset      Reset current HEAD to the specified state',
          '  revert     Revert existing commit by making a new commit',
          '  stash      Stash modified tracked files (push, pop, list)',
          '  tag        Create or list release tags (-a <name> -m)',
          '  reflog     Show history of all HEAD movements',
          '  rebase     Replay commits from current branch on target',
          '  cherry-pick Apply changes from a specific commit',
          '  bisect     Use binary search to find a faulty commit',
          '  remote     Manage set of tracked repositories (add, -v)',
          '  fetch      Download objects and refs from remote',
          '  push       Simulate pushing commits to a remote',
          '  pull       Simulate fetching and integrating with remote'
        ].join('\n')
      };
    }

    const subCommand = parsed.args[0].toLowerCase();
    const subArgs = parsed.args.slice(1);
    const handler = this.commands.get(`git_${subCommand}`);

    if (!handler) {
      const known = this.getKnownGitSubcommands();
      const suggestion = this.findClosestMatch(subCommand, known);
      const suggestionText = suggestion ? `\n\n\x1b[33mDid you mean this?\x1b[0m\n  \x1b[36mgit ${suggestion}\x1b[0m` : '';

      return {
        success: false,
        output: `git: '${subCommand}' is not a git command. See 'git --help'.${suggestionText}`
      };
    }

    try {
      return handler.execute(repo, subArgs);
    } catch (err) {
      return {
        success: false,
        output: err.message || 'Execution error'
      };
    }
  }
}
