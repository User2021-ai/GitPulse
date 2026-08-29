/**
 * CommandRegistry.js
 * Open-Closed Principle: Allows registering and executing Git commands without modifying caller code.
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
      return {
        success: false,
        output: `command not found: ${parsed.base}. Type 'help' or 'git --help' for available commands.`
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
          '  branch     List, create, or delete branches (-d, -a)',
          '  switch     Switch branches (-c to create)',
          '  checkout   Switch branches or restore working tree files',
          '  merge      Join two development histories together',
          '  diff       Show changes between commits or working tree',
          '  restore    Restore working tree or staged files',
          '  reset      Reset current HEAD to the specified state',
          '  revert     Revert existing commit by making a new commit',
          '  stash      Stash modified tracked files (push, pop, list)',
          '  remote     Manage set of tracked repositories (add, -v)',
          '  push       Simulate pushing commits to a remote',
          '  pull       Simulate fetching and integrating with remote'
        ].join('\n')
      };
    }

    const subCommand = parsed.args[0].toLowerCase();
    const subArgs = parsed.args.slice(1);
    const handler = this.commands.get(`git_${subCommand}`);

    if (!handler) {
      return {
        success: false,
        output: `git: '${subCommand}' is not a git command. See 'git --help'.`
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
