/**
 * Commands kept in a separate module so deployments cannot reuse an older
 * cached command catalog when advanced commands are introduced.
 */
export function registerAdvancedCommands(registry) {
  registry.register('git_show', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const target = args.find(arg => !arg.startsWith('-')) || 'HEAD';
      const hash = target === 'HEAD' ? repo.refs.getHeadCommit() : (repo.refs.getBranchCommit(target) || repo.objects.getCommit(target)?.hash);
      const commit = hash ? repo.objects.getCommit(hash) : null;
      if (!commit) return { success: false, output: `fatal: bad object ${target}` };
      const parent = commit.parents[0] ? repo.objects.getCommit(commit.parents[0]) : null;
      const before = parent?.treeSnapshot || {};
      const after = commit.treeSnapshot || {};
      const changes = [];
      for (const path of [...new Set([...Object.keys(before), ...Object.keys(after)])].sort()) {
        if (before[path] === after[path]) continue;
        changes.push(`diff --git a/${path} b/${path}`);
        changes.push(`--- ${before[path] === undefined ? '/dev/null' : `a/${path}`}`);
        changes.push(`+++ ${after[path] === undefined ? '/dev/null' : `b/${path}`}`);
        if (before[path] !== undefined) changes.push(`\x1b[31m- ${before[path].replace(/\n/g, '\n- ')}\x1b[0m`);
        if (after[path] !== undefined) changes.push(`\x1b[32m+ ${after[path].replace(/\n/g, '\n+ ')}\x1b[0m`);
      }
      const header = [`\x1b[33mcommit ${commit.hash}\x1b[0m`, `Author: ${commit.author}`, `Date:   ${new Date(commit.timestamp).toUTCString()}`, '', `    ${commit.message}`];
      return { success: true, output: [...header, ...(changes.length ? ['', ...changes] : [])].join('\n') };
    }
  });

  const switchCommand = registry.commands.get('git_switch');
  registry.register('git_switch', {
    execute(repo, args) {
      if (args[0] !== '--detach' && args[0] !== '-d') {
        return switchCommand.execute(repo, args);
      }
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const target = args[1] || 'HEAD';
      const resolved = target === 'HEAD'
        ? repo.refs.getHeadCommit()
        : (repo.refs.getBranchCommit(target) || repo.objects.getCommit(target)?.hash);
      if (!resolved) return { success: false, output: `fatal: invalid reference: ${target}` };
      try {
        const result = repo.checkout(resolved, false);
        return { success: true, output: `HEAD is now at ${result.hash.slice(0, 7)} (detached HEAD)` };
      } catch (error) {
        return { success: false, output: error.message };
      }
    }
  });

  registry.register('git_bisect', {
    execute(repo, args) {
      if (!repo.isInitialized) return { success: false, output: 'fatal: not a git repository' };
      const subcommand = (args[0] || '').toLowerCase();
      const resolve = value => {
        if (!value || value === 'HEAD') return repo.refs.getHeadCommit();
        return repo.refs.getBranchCommit(value) || repo.objects.getCommit(value)?.hash || null;
      };

      const selectRevision = state => {
        if (!state.good || !state.bad) {
          return { success: true, output: 'Bisect started. Mark commits with `git bisect good [commit]` and `git bisect bad [commit]`.' };
        }
        const path = [];
        const visited = new Set();
        let commit = repo.objects.getCommit(state.bad);
        while (commit && !visited.has(commit.hash)) {
          visited.add(commit.hash);
          path.push(commit.hash);
          if (commit.hash === state.good) break;
          commit = commit.parents[0] ? repo.objects.getCommit(commit.parents[0]) : null;
        }
        if (path[path.length - 1] !== state.good) {
          return { success: false, output: 'fatal: the good commit must be an ancestor of the bad commit in this simulator' };
        }
        const candidates = path.slice(0, -1);
        if (candidates.length === 1) {
          const culprit = repo.objects.getCommit(candidates[0]);
          repo.checkout(culprit.hash, false);
          return { success: true, output: `${culprit.hash} is the first bad commit\n${culprit.shortHash} ${culprit.message}\nRun 'git bisect reset' when finished.` };
        }
        const next = candidates[Math.floor(candidates.length / 2)];
        repo.checkout(next, false);
        return { success: true, output: `Bisecting: ${candidates.length - 1} revision(s) left to test after this\n${next.slice(0, 7)} ${repo.objects.getCommit(next).message}` };
      };

      if (subcommand === 'start') {
        if (repo.bisectState) return { success: false, output: 'Already bisecting. Run `git bisect reset` first.' };
        const bad = args[1] ? resolve(args[1]) : null;
        const good = args[2] ? resolve(args[2]) : null;
        if (args[1] && !bad) return { success: false, output: `fatal: bad revision '${args[1]}'` };
        if (args[2] && !good) return { success: false, output: `fatal: bad revision '${args[2]}'` };
        repo.bisectState = {
          originalBranch: repo.refs.currentBranch,
          originalHead: repo.refs.getHeadCommit(),
          bad,
          good
        };
        repo.notifyChange('bisect');
        return selectRevision(repo.bisectState);
      }

      if (subcommand === 'good' || subcommand === 'bad') {
        if (!repo.bisectState) return { success: false, output: 'You need to start by `git bisect start`.' };
        const revision = resolve(args[1]);
        if (!revision) return { success: false, output: `fatal: bad revision '${args[1] || 'HEAD'}'` };
        repo.bisectState[subcommand] = revision;
        repo.notifyChange('bisect');
        return selectRevision(repo.bisectState);
      }

      if (subcommand === 'reset') {
        if (!repo.bisectState) return { success: true, output: 'We are not bisecting.' };
        const state = repo.bisectState;
        repo.bisectState = null;
        if (state.originalBranch) repo.checkout(state.originalBranch, false);
        else if (state.originalHead) repo.checkout(state.originalHead, false);
        repo.notifyChange('bisect');
        return { success: true, output: `Previous HEAD position was restored to ${repo.refs.currentBranch || repo.refs.getHeadCommit().slice(0, 7)}.` };
      }

      return { success: false, output: 'usage: git bisect <start [bad [good]] | good [commit] | bad [commit] | reset>' };
    }
  });
}
