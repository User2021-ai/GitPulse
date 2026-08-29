/**
 * gitCommands.js
 * Implementation of all concrete Git and terminal command handlers implementing IGitCommand.
 */

export function registerAllCommands(registry) {
  // Utility commands
  registry.register('help', {
    execute(repo) {
      return {
        success: true,
        output: [
          'Available Shell & Git Commands:',
          '  git init               Initialize a Git repository',
          '  git status             Show working directory status',
          '  git add <file>         Stage file (or `git add .`)',
          '  git commit -m "msg"    Commit staged changes',
          '  git log [--oneline]    View commit history',
          '  git branch [-a] [name] List or create branch',
          '  git switch [-c] <name> Switch branch',
          '  git merge <branch>     Merge branch into current HEAD',
          '  git diff               Show unstaged differences',
          '  git restore <file>     Discard uncommitted changes',
          '  git stash [pop/list]   Stash temporary work',
          '  git remote add <n> <u> Add remote tracking server',
          '  git push origin main   Push to remote',
          '  ls                     List files in working directory',
          '  cat <file>             Print file contents',
          '  touch <file>           Create empty file',
          '  clear                  Clear the terminal display'
        ].join('\n')
      };
    }
  });

  registry.register('clear', {
    execute() {
      return { success: true, isClear: true, output: '' };
    }
  });

  registry.register('ls', {
    execute(repo) {
      const files = repo.fs.listFiles();
      if (files.length === 0) return { success: true, output: '(working directory is empty)' };
      return {
        success: true,
        output: files.map(f => `${f.path}`).join('    ')
      };
    }
  });

  registry.register('cat', {
    execute(repo, args) {
      if (args.length === 0) return { success: false, output: 'usage: cat <filename>' };
      const file = repo.fs.readFile(args[0]);
      if (file === null) return { success: false, output: `cat: ${args[0]}: No such file or directory` };
      return { success: true, output: file };
    }
  });

  registry.register('touch', {
    execute(repo, args) {
      if (args.length === 0) return { success: false, output: 'usage: touch <filename>' };
      for (const name of args) {
        if (!repo.fs.exists(name)) {
          repo.fs.writeFile(name, '');
        }
      }
      return { success: true, output: '' };
    }
  });

  // Git Commands
  registry.register('git_init', {
    execute(repo, args) {
      const branch = (args.length >= 2 && (args[0] === '-b' || args[0] === '--initial-branch')) ? args[1] : 'main';
      const result = repo.init(branch);
      return {
        success: true,
        output: result.message
      };
    }
  });

  registry.register('git_status', {
    execute(repo) {
      if (!repo.isInitialized) {
        return { success: false, output: 'fatal: not a git repository (or any of the parent directories): .git' };
      }

      const status = repo.getStatus();
      const lines = [];

      if (status.isDetached) {
        lines.push(`HEAD detached at ${status.headCommit.slice(0, 7)}`);
      } else {
        lines.push(`On branch ${status.branch}`);
      }

      const hasStaged = status.stagedNew.length > 0 || status.stagedModified.length > 0 || status.stagedDeleted.length > 0;
      const hasUnstaged = status.modifiedNotStaged.length > 0 || status.deletedNotStaged.length > 0;
      const hasUntracked = status.untracked.length > 0;

      if (!status.headCommit) {
        lines.push('No commits yet\n');
      }

      if (hasStaged) {
        lines.push('Changes to be committed:');
        lines.push('  (use "git restore --staged <file>..." to unstage)');
        status.stagedNew.forEach(f => lines.push(`\x1b[32m\tnew file:   ${f}\x1b[0m`));
        status.stagedModified.forEach(f => lines.push(`\x1b[32m\tmodified:   ${f}\x1b[0m`));
        status.stagedDeleted.forEach(f => lines.push(`\x1b[32m\tdeleted:    ${f}\x1b[0m`));
        lines.push('');
      }

      if (hasUnstaged) {
        lines.push('Changes not staged for commit:');
        lines.push('  (use "git add <file>..." to update what will be committed)');
        lines.push('  (use "git restore <file>..." to discard changes in working directory)');
        status.modifiedNotStaged.forEach(f => lines.push(`\x1b[31m\tmodified:   ${f}\x1b[0m`));
        status.deletedNotStaged.forEach(f => lines.push(`\x1b[31m\tdeleted:    ${f}\x1b[0m`));
        lines.push('');
      }

      if (hasUntracked) {
        lines.push('Untracked files:');
        lines.push('  (use "git add <file>..." to include in what will be committed)');
        status.untracked.forEach(f => lines.push(`\x1b[31m\t${f}\x1b[0m`));
        lines.push('');
      }

      if (!hasStaged && !hasUnstaged && !hasUntracked) {
        lines.push('nothing to commit, working tree clean');
      }

      return { success: true, output: lines.join('\n') };
    }
  });

  registry.register('git_add', {
    execute(repo, args) {
      if (!repo.isInitialized) {
        return { success: false, output: 'fatal: not a git repository' };
      }
      if (args.length === 0) {
        return { success: false, output: 'Nothing specified, nothing added.\nMaybe you wanted to say "git add ."?' };
      }

      try {
        for (const target of args) {
          repo.stageFile(target);
        }
        return { success: true, output: '' };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_commit', {
    execute(repo, args) {
      if (!repo.isInitialized) {
        return { success: false, output: 'fatal: not a git repository' };
      }

      let message = '';
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '-m' || args[i] === '--message') {
          message = args[i + 1] || '';
          i++;
        }
      }

      if (!message) {
        return { success: false, output: 'error: switch `m` requires a value (commit message required)' };
      }

      try {
        const commit = repo.commit(message);
        const branch = repo.refs.currentBranch || 'detached HEAD';
        const fileCount = Object.keys(commit.treeSnapshot).length;
        return {
          success: true,
          output: `[${branch} ${commit.shortHash}] ${commit.message}\n ${fileCount} file(s) tracked`
        };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_log', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const headHash = repo.refs.getHeadCommit();
      if (!headHash) return { success: false, output: 'fatal: your current branch does not have any commits yet' };

      const oneline = args.includes('--oneline');
      const commits = [];
      let curr = repo.objects.getCommit(headHash);
      const visited = new Set();

      while (curr && !visited.has(curr.hash)) {
        visited.add(curr.hash);
        commits.push(curr);
        if (curr.parents && curr.parents.length > 0) {
          curr = repo.objects.getCommit(curr.parents[0]);
        } else {
          break;
        }
      }

      if (oneline) {
        const lines = commits.map((c, idx) => {
          let branchIndicator = '';
          if (idx === 0) {
            const b = repo.refs.currentBranch;
            branchIndicator = b ? ` \x1b[36m(HEAD -> ${b})\x1b[0m` : ` \x1b[36m(HEAD)\x1b[0m`;
          }
          return `\x1b[33m${c.shortHash}\x1b[0m${branchIndicator} ${c.message}`;
        });
        return { success: true, output: lines.join('\n') };
      }

      const fullOutput = commits.map(c => {
        const dateStr = new Date(c.timestamp).toUTCString();
        return [
          `\x1b[33mcommit ${c.hash}\x1b[0m`,
          `Author: ${c.author}`,
          `Date:   ${dateStr}`,
          '',
          `    ${c.message}`,
          ''
        ].join('\n');
      }).join('\n');

      return { success: true, output: fullOutput };
    }
  });

  registry.register('git_branch', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };

      if (args.length === 0 || args[0] === '-a') {
        const branches = repo.refs.listBranches();
        const current = repo.refs.currentBranch;
        const lines = branches.map(b => {
          if (b === current) {
            return `\x1b[32m* ${b}\x1b[0m`;
          }
          return `  ${b}`;
        });
        return { success: true, output: lines.join('\n') };
      }

      if (args[0] === '-d' || args[0] === '-D') {
        const target = args[1];
        if (!target) return { success: false, output: 'error: branch name required' };
        if (target === repo.refs.currentBranch) {
          return { success: false, output: `error: Cannot delete branch '${target}' checked out` };
        }
        const deleted = repo.refs.deleteBranch(target);
        if (!deleted) return { success: false, output: `error: branch '${target}' not found.` };
        repo.notifyChange('branch');
        return { success: true, output: `Deleted branch ${target}.` };
      }

      const branchName = args[0];
      try {
        repo.createBranch(branchName);
        return { success: true, output: '' };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_switch', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'fatal: missing branch name' };

      if (args[0] === '-c' || args[0] === '-C') {
        const newBranch = args[1];
        if (!newBranch) return { success: false, output: 'fatal: missing branch name for -c' };
        try {
          repo.checkout(newBranch, true);
          return { success: true, output: `Switched to a new branch '${newBranch}'` };
        } catch (err) {
          return { success: false, output: err.message };
        }
      }

      try {
        const res = repo.checkout(args[0], false);
        return { success: true, output: `Switched to branch '${res.name}'` };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_checkout', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'fatal: missing target' };

      if (args[0] === '-b') {
        const newBranch = args[1];
        try {
          repo.checkout(newBranch, true);
          return { success: true, output: `Switched to a new branch '${newBranch}'` };
        } catch (err) {
          return { success: false, output: err.message };
        }
      }

      try {
        const res = repo.checkout(args[0], false);
        return { success: true, output: res.type === 'detached' ? `Note: switching to '${res.hash.slice(0, 7)}' (detached HEAD)` : `Switched to branch '${res.name}'` };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_merge', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'fatal: No commit specified and merge.default unspecified.' };

      try {
        const res = repo.merge(args[0]);
        if (res.type === 'already-up-to-date') {
          return { success: true, output: 'Already up to date.' };
        }
        if (res.type === 'fast-forward') {
          return { success: true, output: `Updating ${repo.refs.currentBranch}...\nFast-forward\n ${res.commit.shortHash} ${res.commit.message}` };
        }
        if (res.type === 'conflict') {
          return {
            success: false,
            output: `Auto-merging ${res.conflictFiles.join(', ')}\nCONFLICT (content): Merge conflict in ${res.conflictFiles.join(', ')}\nAutomatic merge failed; fix conflicts and then commit the result.`
          };
        }
        return { success: true, output: `Merge made by the 'ort' strategy.\n ${res.commit.shortHash} ${res.commit.message}` };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_diff', {
    execute(repo) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const status = repo.getStatus();
      const lines = [];

      for (const f of status.modifiedNotStaged) {
        lines.push(`diff --git a/${f} b/${f}`);
        lines.push(`--- a/${f}`);
        lines.push(`+++ b/${f}`);
        const stagedOrHead = repo.index.entries.get(f)?.content ?? repo.getHeadSnapshot()[f] ?? '';
        const working = repo.fs.readFile(f) || '';
        lines.push(`\x1b[31m- ${stagedOrHead.replace(/\n/g, '\n- ')}\x1b[0m`);
        lines.push(`\x1b[32m+ ${working.replace(/\n/g, '\n+ ')}\x1b[0m`);
      }

      if (lines.length === 0) return { success: true, output: '' };
      return { success: true, output: lines.join('\n') };
    }
  });

  registry.register('git_restore', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'fatal: you must specify path(s) to restore' };

      const isStaged = args.includes('--staged');
      const files = args.filter(a => a !== '--staged');

      if (isStaged) {
        for (const file of files) {
          repo.index.unstage(file);
        }
        return { success: true, output: '' };
      }

      // Restore working tree file from index or HEAD
      const head = repo.getHeadSnapshot();
      for (const file of files) {
        const original = repo.index.entries.get(file)?.content ?? head[file];
        if (original !== undefined) {
          repo.fs.writeFile(file, original);
        }
      }
      return { success: true, output: '' };
    }
  });

  registry.register('git_remote', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) {
        return { success: true, output: Array.from(repo.remotes.keys()).join('\n') };
      }
      if (args[0] === '-v') {
        const lines = [];
        for (const [name, url] of repo.remotes.entries()) {
          lines.push(`${name}\t${url} (fetch)\n${name}\t${url} (push)`);
        }
        return { success: true, output: lines.join('\n') };
      }
      if (args[0] === 'add') {
        const name = args[1];
        const url = args[2];
        if (!name || !url) return { success: false, output: 'usage: git remote add <name> <url>' };
        repo.remotes.set(name, url);
        repo.notifyChange('remote');
        return { success: true, output: '' };
      }
      return { success: false, output: `error: unknown subcommand '${args[0]}'` };
    }
  });

  registry.register('git_push', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (repo.remotes.size === 0) {
        return { success: false, output: 'fatal: No configured push destination.\nUse "git remote add <name> <url>" first.' };
      }
      const remote = args.find(a => !a.startsWith('-')) || 'origin';
      const branch = repo.refs.currentBranch || 'main';
      const headHash = repo.refs.getHeadCommit();

      if (!headHash) return { success: false, output: 'error: src refspec main does not match any (no commits to push)' };

      repo.refs.remoteTracking.set(`${remote}/${branch}`, headHash);
      repo.notifyChange('push');

      return {
        success: true,
        output: `Enumerating objects: 4, done.\nWriting objects: 100% (4/4), done.\nTo ${repo.remotes.get(remote) || 'origin'}\n * [new branch]      ${branch} -> ${branch}`
      };
    }
  });

  registry.register('git_pull', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const remote = args[0] || 'origin';
      const branch = args[1] || repo.refs.currentBranch || 'main';
      const remoteHash = repo.refs.remoteTracking.get(`${remote}/${branch}`);

      if (!remoteHash) {
        return { success: true, output: 'Already up to date.' };
      }

      // Fast forward
      repo.refs.setBranchCommit(branch, remoteHash);
      const commit = repo.objects.getCommit(remoteHash);
      if (commit) repo.fs.loadSnapshot(commit.treeSnapshot);
      repo.notifyChange('pull');

      return {
        success: true,
        output: `Updating branch '${branch}'\nFast-forward\n 1 file changed, +1 insertion(+)`
      };
    }
  });
}
