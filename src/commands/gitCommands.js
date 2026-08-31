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
          '  git show [commit]      Show commit details and changes',
          '  git branch [-a] [name] List or create branch',
          '  git worktree list       List linked working trees',
          '  git switch [-c] <name> Switch branch',
          '  git switch --detach <commit> Inspect a commit without a branch',
          '  git merge <branch>     Merge branch into current HEAD',
          '  git diff [--staged]    Show unstaged or staged differences',
          '  git restore <file>     Discard uncommitted changes or unstage',
          '  git reset [--hard/soft]Reset HEAD or unstage files',
          '  git revert <hash>      Safely undo a commit in history',
          '  git stash [pop/list]   Stash temporary work',
          '  git tag [-a name -m]   Create or list tags',
          '  git reflog             Show history of HEAD movements',
          '  git rebase <branch>    Rebase current branch onto target',
          '  git cherry-pick <hash> Apply commit onto current branch',
          '  git bisect <start/good/bad/reset> Find a faulty commit',
          '  git remote add <n> <u> Add remote tracking server',
          '  git fetch [remote]     Fetch changes from remote',
          '  git push origin main   Push to remote',
          '  git pull origin main   Pull and integrate remote changes',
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
        lines.push(`HEAD detached at ${status.headCommit ? status.headCommit.slice(0, 7) : 'unknown'}`);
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

  registry.register('git_worktree', {
    execute(repo, args) {
      if (!repo.isInitialized) {
        return { success: false, output: 'fatal: not a git repository (or any of the parent directories): .git' };
      }

      const subcommand = args.find(arg => !arg.startsWith('-')) || 'list';
      if (subcommand !== 'list') {
        return { success: false, output: `error: unknown subcommand: '${subcommand}'\nusage: git worktree list [--porcelain]` };
      }

      const headHash = repo.refs.getHeadCommit();
      const displayHash = headHash ? headHash.slice(0, 7) : '0000000';
      const branch = repo.refs.currentBranch;

      if (args.includes('--porcelain')) {
        const lines = ['worktree /home/dev/repo', `HEAD ${headHash || '0'.repeat(40)}`];
        lines.push(branch ? `branch refs/heads/${branch}` : 'detached');
        return { success: true, output: lines.join('\n') };
      }

      return {
        success: true,
        output: `/home/dev/repo  ${displayHash} ${branch ? `[${branch}]` : '(detached HEAD)'}`
      };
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

      const targetBranchOrCommit = args.find(a => !a.startsWith('-'));
      let headHash = null;

      if (targetBranchOrCommit) {
        headHash = repo.refs.getBranchCommit(targetBranchOrCommit) || repo.objects.getCommit(targetBranchOrCommit)?.hash;
        if (!headHash) {
          return { success: false, output: `fatal: ambiguous argument '${targetBranchOrCommit}': unknown revision or path` };
        }
      } else {
        headHash = repo.refs.getHeadCommit();
      }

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
          if (idx === 0 && !targetBranchOrCommit) {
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

      if (args[0] === '--detach' || args[0] === '-d') {
        const target = args[1] || 'HEAD';
        const resolvedTarget = target === 'HEAD'
          ? repo.refs.getHeadCommit()
          : (repo.refs.getBranchCommit(target) || target);
        if (!resolvedTarget) return { success: false, output: 'fatal: HEAD does not point to a commit' };
        try {
          const res = repo.checkout(resolvedTarget, false);
          return { success: true, output: `HEAD is now at ${res.hash.slice(0, 7)} (detached HEAD)` };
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
    execute(repo, args = []) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const isStaged = args.includes('--staged') || args.includes('--cached');
      const status = repo.getStatus();
      const lines = [];

      if (isStaged) {
        const headSnapshot = repo.getHeadSnapshot();
        for (const [path, entry] of repo.index.entries) {
          const headContent = headSnapshot[path] || '';
          lines.push(`diff --git a/${path} b/${path}`);
          lines.push(`--- a/${path}`);
          lines.push(`+++ b/${path}`);
          if (headContent) lines.push(`\x1b[31m- ${headContent.replace(/\n/g, '\n- ')}\x1b[0m`);
          lines.push(`\x1b[32m+ ${entry.content.replace(/\n/g, '\n+ ')}\x1b[0m`);
        }
      } else {
        for (const f of status.modifiedNotStaged) {
          lines.push(`diff --git a/${f} b/${f}`);
          lines.push(`--- a/${f}`);
          lines.push(`+++ b/${f}`);
          const stagedOrHead = repo.index.entries.get(f)?.content ?? repo.getHeadSnapshot()[f] ?? '';
          const working = repo.fs.readFile(f) || '';
          lines.push(`\x1b[31m- ${stagedOrHead.replace(/\n/g, '\n- ')}\x1b[0m`);
          lines.push(`\x1b[32m+ ${working.replace(/\n/g, '\n+ ')}\x1b[0m`);
        }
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

  registry.register('git_reset', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };

      let mode = 'mixed';
      if (args.includes('--hard')) mode = 'hard';
      else if (args.includes('--soft')) mode = 'soft';

      const target = args.find(a => !a.startsWith('--')) || 'HEAD';

      // Check if resetting individual file (unstage) e.g., git reset HEAD <file> or git reset <file>
      const fileArgs = args.filter(a => !a.startsWith('--') && a !== 'HEAD');
      if (fileArgs.length > 0 && repo.fs.exists(fileArgs[0])) {
        for (const f of fileArgs) {
          repo.index.unstage(f);
        }
        return { success: true, output: `Unstaged changes for ${fileArgs.join(', ')}` };
      }

      try {
        const res = repo.reset(target, mode);
        const short = res.targetHash ? res.targetHash.slice(0, 7) : 'HEAD';
        return {
          success: true,
          output: `HEAD is now at ${short} ${res.targetCommit ? res.targetCommit.message : ''}`
        };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_revert', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'usage: git revert <commit-hash>' };

      try {
        const revertCommit = repo.revert(args[0]);
        return {
          success: true,
          output: `[${repo.refs.currentBranch} ${revertCommit.shortHash}] ${revertCommit.message}\n 1 file changed`
        };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_stash', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };

      const sub = args[0] || 'push';

      if (sub === 'pop') {
        try {
          const entry = repo.stashPop();
          return {
            success: true,
            output: `On branch ${repo.refs.currentBranch}\nDropped refs/stash@{0} (${entry.message})`
          };
        } catch (err) {
          return { success: false, output: err.message };
        }
      }

      if (sub === 'list') {
        if (repo.stashStack.length === 0) return { success: true, output: '' };
        const lines = repo.stashStack.map((s, idx) => `stash@{${idx}}: ${s.message}`);
        return { success: true, output: lines.reverse().join('\n') };
      }

      if (sub === 'clear') {
        repo.stashStack = [];
        return { success: true, output: '' };
      }

      // Default stash or stash push
      try {
        const msg = repo.stash(args.slice(1).join(' '));
        return {
          success: true,
          output: `Saved working directory and index state "${msg}"`
        };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_tag', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };

      if (args.length === 0) {
        const tags = repo.refs.listTags();
        return { success: true, output: tags.join('\n') };
      }

      let name = '';
      let message = null;

      for (let i = 0; i < args.length; i++) {
        if (args[i] === '-a' || args[i] === '--annotate') {
          name = args[i + 1] || '';
          i++;
        } else if (args[i] === '-m' || args[i] === '--message') {
          message = args[i + 1] || '';
          i++;
        } else if (!name && !args[i].startsWith('-')) {
          name = args[i];
        }
      }

      if (!name) return { success: false, output: 'fatal: tag name required' };

      try {
        repo.tag(name, message);
        return { success: true, output: '' };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_reflog', {
    execute(repo) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const entries = repo.objects.getReflog();
      if (entries.length === 0) return { success: true, output: '' };

      const lines = entries.map((e, idx) => {
        return `\x1b[33m${e.shortHash}\x1b[0m HEAD@{${idx}}: ${e.action}: ${e.message}`;
      });
      return { success: true, output: lines.join('\n') };
    }
  });

  registry.register('git_rebase', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'fatal: target branch required for rebase' };

      try {
        const res = repo.rebase(args[0]);
        if (res.type === 'up-to-date') {
          return { success: true, output: `Current branch ${repo.refs.currentBranch} is up to date.` };
        }
        return {
          success: true,
          output: `Successfully rebased and updated refs/heads/${repo.refs.currentBranch}.`
        };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });

  registry.register('git_cherry-pick', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (args.length === 0) return { success: false, output: 'usage: git cherry-pick <commit-hash>' };

      try {
        const cherryCommit = repo.cherryPick(args[0]);
        return {
          success: true,
          output: `[${repo.refs.currentBranch} ${cherryCommit.shortHash}] ${cherryCommit.message}\n 1 file changed`
        };
      } catch (err) {
        return { success: false, output: err.message };
      }
    }
  });
  // Also register cherry_pick
  registry.register('git_cherry_pick', registry.commands.get('git_cherry-pick'));

  registry.register('git_bisect', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const sub = (args[0] || '').toLowerCase();

      const resolve = value => {
        if (!value || value === 'HEAD') return repo.refs.getHeadCommit();
        return repo.refs.getBranchCommit(value) || repo.objects.getCommit(value)?.hash || null;
      };
      const restoreOriginalHead = state => {
        if (state.originalBranch) repo.checkout(state.originalBranch, false);
        else if (state.originalHead) repo.checkout(state.originalHead, false);
      };
      const chooseNext = state => {
        const goodHash = state.good;
        const badHash = state.bad;
        if (!goodHash || !badHash) return { success: true, output: 'Bisect waiting for both a good and a bad commit.' };

        const path = [];
        let commit = repo.objects.getCommit(badHash);
        const visited = new Set();
        while (commit && !visited.has(commit.hash)) {
          visited.add(commit.hash);
          path.push(commit.hash);
          if (commit.hash === goodHash) break;
          commit = commit.parents[0] ? repo.objects.getCommit(commit.parents[0]) : null;
        }
        if (path[path.length - 1] !== goodHash) {
          return { success: false, output: 'fatal: the good commit must be an ancestor of the bad commit in this simulator' };
        }

        const candidates = path.slice(0, -1); // bad through the commit immediately after good
        if (candidates.length === 1) {
          const culprit = repo.objects.getCommit(candidates[0]);
          repo.checkout(culprit.hash, false);
          return { success: true, output: `${culprit.hash} is the first bad commit\n${culprit.shortHash} ${culprit.message}\nRun 'git bisect reset' when finished.` };
        }

        const nextHash = candidates[Math.floor(candidates.length / 2)];
        repo.checkout(nextHash, false);
        const remaining = candidates.length - 1;
        return { success: true, output: `Bisecting: ${remaining} revision${remaining === 1 ? '' : 's'} left to test after this\n${nextHash.slice(0, 7)} ${repo.objects.getCommit(nextHash).message}` };
      };

      if (sub === 'start') {
        if (repo.bisectState) return { success: false, output: 'Already bisecting. Run `git bisect reset` first.' };
        const bad = args[1] ? resolve(args[1]) : null;
        const good = args[2] ? resolve(args[2]) : null;
        repo.bisectState = {
          originalBranch: repo.refs.currentBranch,
          originalHead: repo.refs.getHeadCommit(),
          bad,
          good
        };
        if (!bad && args[1]) { repo.bisectState = null; return { success: false, output: `fatal: bad revision '${args[1]}'` }; }
        if (!good && args[2]) { repo.bisectState = null; return { success: false, output: `fatal: bad revision '${args[2]}'` }; }
        repo.notifyChange('bisect');
        return chooseNext(repo.bisectState);
      }

      if (sub === 'reset') {
        if (!repo.bisectState) return { success: true, output: 'We are not bisecting.' };
        const state = repo.bisectState;
        repo.bisectState = null;
        restoreOriginalHead(state);
        repo.notifyChange('bisect');
        return { success: true, output: `Previous HEAD position was restored to ${repo.refs.currentBranch || repo.refs.getHeadCommit().slice(0, 7)}.` };
      }

      if (sub === 'good' || sub === 'bad') {
        if (!repo.bisectState) return { success: false, output: 'You need to start by `git bisect start`.' };
        const hash = resolve(args[1]);
        if (!hash) return { success: false, output: `fatal: bad revision '${args[1] || 'HEAD'}'` };
        repo.bisectState[sub] = hash;
        repo.notifyChange('bisect');
        return chooseNext(repo.bisectState);
      }

      return { success: false, output: 'usage: git bisect <start [bad [good]] | good [commit] | bad [commit] | reset>' };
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

  registry.register('git_fetch', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const remote = args[0] || 'origin';
      if (!repo.remotes.has(remote) && repo.remotes.size === 0) {
        return { success: false, output: `fatal: '${remote}' does not appear to be a git repository` };
      }

      // If simulated simulator is attached on window or repo
      if (repo.simulator) {
        repo.simulator.syncToLocalTracking(remote);
      }

      repo.notifyChange('fetch');
      return {
        success: true,
        output: `From ${repo.remotes.get(remote) || 'origin'}\n * [new branch]      main       -> ${remote}/main`
      };
    }
  });

  registry.register('git_push', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      if (repo.remotes.size === 0) {
        return { success: false, output: 'fatal: No configured push destination.\nUse "git remote add <name> <url>" first.' };
      }
      const nonFlags = args.filter(a => !a.startsWith('-'));
      const remote = nonFlags[0] || 'origin';
      const targetBranch = nonFlags[1] || repo.refs.currentBranch || 'main';
      const branchCommitHash = repo.refs.getBranchCommit(targetBranch) || repo.refs.getHeadCommit();

      if (!branchCommitHash) return { success: false, output: `error: src refspec ${targetBranch} does not match any (no commits to push)` };

      repo.refs.remoteTracking.set(`${remote}/${targetBranch}`, branchCommitHash);
      if (repo.simulator) {
        repo.simulator.recordPush(remote, targetBranch, branchCommitHash);
      }
      repo.notifyChange('push');

      return {
        success: true,
        output: `Enumerating objects: 4, done.\nWriting objects: 100% (4/4), done.\nTo ${repo.remotes.get(remote) || 'origin'}\n * [new branch]      ${targetBranch} -> ${targetBranch}`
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
