/**
 * curriculum.js
 * Comprehensive syllabus covering Git mental model, everyday commands,
 * branching, merging, conflicts, GitHub remotes, and recovery missions.
 */

export const LESSONS = [
  {
    id: 'lesson-1',
    category: 'Git Basics',
    title: '1. The Git Mental Model & Initializing',
    description: 'Git tracks project snapshots across three areas: the Working Directory, the Staging Index, and the Repository Commit History. Start by initializing your repository.',
    concept: {
      title: 'Three Key Git Zones',
      text: 'Working Tree (raw files) → git add → Staging Index (prepared snapshot) → git commit → Repository (immutable history).'
    },
    initialFiles: {
      'README.md': '# My Awesome Project\nWelcome to my first Git repository.'
    },
    tasks: [
      {
        id: 'init_repo',
        label: 'Initialize a new Git repository using `git init`',
        check: (repo) => repo.isInitialized === true
      }
    ],
    hints: [
      'Type `git init` in the terminal below and press Enter.',
      'Git initialization creates the underlying metadata tracking structures.'
    ],
    xpReward: 50
  },
  {
    id: 'lesson-2',
    category: 'Git Basics',
    title: '2. Staging & Creating Your First Commit',
    description: 'Now that the repository is initialized, stage `README.md` and commit it into permanent history.',
    concept: {
      title: 'Staging & Committing',
      text: '`git add <file>` tells Git to prepare the file snapshot in the staging area. `git commit -m "<msg>"` seals the snapshot.'
    },
    initialFiles: {
      'README.md': '# My Awesome Project\nWelcome to my first Git repository.'
    },
    tasks: [
      {
        id: 'stage_file',
        label: 'Stage `README.md` using `git add README.md` (or `git add .`)',
        check: (repo) => repo.index.entries.has('README.md')
      },
      {
        id: 'commit_file',
        label: 'Create a commit with a message using `git commit -m "Initial commit"`',
        check: (repo) => repo.objects.getAllCommits().length >= 1
      }
    ],
    hints: [
      'First run: `git add README.md`',
      'Then run: `git commit -m "Initial commit"`',
      'Look at the Git Graph on the right to see your new commit node appear!'
    ],
    xpReward: 75
  },
  {
    id: 'lesson-3',
    category: 'Everyday Git',
    title: '3. Inspecting Status, Modifying Files & Log',
    description: 'Create a new file `app.js`, inspect the repository status, and check your commit history.',
    concept: {
      title: 'Status & Log Inspection',
      text: '`git status` shows uncommitted or untracked changes. `git log --oneline` shows a concise timeline of your commits.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('README.md', '# My Awesome Project');
      repo.stageFile('README.md');
      repo.commit('Initial commit');
    },
    tasks: [
      {
        id: 'create_file',
        label: 'Create `app.js` using the terminal or editor (e.g. `touch app.js`)',
        check: (repo) => repo.fs.exists('app.js')
      },
      {
        id: 'stage_and_commit',
        label: 'Stage and commit `app.js` with message "Add app entrypoint"',
        check: (repo) => {
          const commits = repo.objects.getAllCommits();
          return commits.length >= 2 && commits.some(c => Object.prototype.hasOwnProperty.call(c.treeSnapshot, 'app.js'));
        }
      }
    ],
    hints: [
      'Type `touch app.js` or write some code in the editor, then run `git add app.js` and `git commit -m "Add app entrypoint"`.'
    ],
    xpReward: 100
  },
  {
    id: 'lesson-4',
    category: 'Branching',
    title: '4. Creating and Switching Branches',
    description: 'Branches allow you to develop features or fix bugs in an isolated workspace without affecting the stable `main` branch.',
    concept: {
      title: 'Branch Pointers & HEAD',
      text: 'In Git, a branch is simply a lightweight movable pointer to a commit. HEAD points to the current active branch.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('index.html', '<!DOCTYPE html><h1>Hello</h1>');
      repo.stageFile('index.html');
      repo.commit('Initial site structure');
    },
    tasks: [
      {
        id: 'create_switch_branch',
        label: 'Create and switch to a new branch named `feature/navbar` using `git switch -c feature/navbar`',
        check: (repo) => repo.refs.currentBranch === 'feature/navbar'
      },
      {
        id: 'commit_on_branch',
        label: 'Add a new file `navbar.html` and commit it on your feature branch',
        check: (repo) => {
          const headCommitHash = repo.refs.getHeadCommit();
          const headCommit = repo.objects.getCommit(headCommitHash);
          return repo.refs.currentBranch === 'feature/navbar' && headCommit && Object.prototype.hasOwnProperty.call(headCommit.treeSnapshot, 'navbar.html');
        }
      }
    ],
    hints: [
      'Run `git switch -c feature/navbar` (or `git checkout -b feature/navbar`).',
      'Create `navbar.html` via `touch navbar.html`, then stage and commit: `git add . && git commit -m "Add navbar component"`.'
    ],
    xpReward: 125
  },
  {
    id: 'lesson-5',
    category: 'Branching & Merging',
    title: '5. Merging Features into Main',
    description: 'After completing work on a feature branch, merge it back into `main` to combine the histories.',
    concept: {
      title: 'Fast-Forward vs Merge Commits',
      text: 'If `main` has not moved since you branched, Git performs a fast-forward merge. If both diverged, Git generates a merge commit.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('index.html', '<h1>Main Site</h1>');
      repo.stageFile('index.html');
      repo.commit('Initial commit');
      repo.createBranch('feature/login');
      repo.checkout('feature/login');
      repo.fs.writeFile('login.js', 'console.log("login ready");');
      repo.stageFile('login.js');
      repo.commit('Add login logic');
    },
    tasks: [
      {
        id: 'switch_to_main',
        label: 'Switch back to the `main` branch with `git switch main`',
        check: (repo) => repo.refs.currentBranch === 'main'
      },
      {
        id: 'merge_feature',
        label: 'Merge `feature/login` into `main` with `git merge feature/login`',
        check: (repo) => {
          const headCommitHash = repo.refs.getBranchCommit('main');
          const commit = repo.objects.getCommit(headCommitHash);
          return repo.refs.currentBranch === 'main' && commit && Object.prototype.hasOwnProperty.call(commit.treeSnapshot, 'login.js');
        }
      }
    ],
    hints: [
      'Switch first: `git switch main`',
      'Merge the branch: `git merge feature/login`',
      'Watch how the `main` branch pointer moves forward on the visualizer!'
    ],
    xpReward: 150
  },
  {
    id: 'lesson-6',
    category: 'Merge Conflicts',
    title: '6. Resolving Your First Merge Conflict',
    description: 'Merge conflicts happen when the same line of a file is modified on two different branches. Learn how to inspect conflict markers, resolve them, and commit.',
    concept: {
      title: 'Conflict Markers',
      text: '`<<<<<<< HEAD` shows your current branch version. `>>>>>>> target` shows the incoming branch version.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('config.json', '{\n  "theme": "dark",\n  "version": "1.0.0"\n}');
      repo.stageFile('config.json');
      repo.commit('Base config');

      // Create branch A
      repo.createBranch('theme-update');
      repo.checkout('theme-update');
      repo.fs.writeFile('config.json', '{\n  "theme": "rasid-signal",\n  "version": "1.0.0"\n}');
      repo.stageFile('config.json');
      repo.commit('Update theme to rasid-signal');

      // Diverge main branch
      repo.checkout('main');
      repo.fs.writeFile('config.json', '{\n  "theme": "midnight-blue",\n  "version": "1.0.0"\n}');
      repo.stageFile('config.json');
      repo.commit('Change theme on main to midnight-blue');
    },
    tasks: [
      {
        id: 'attempt_merge',
        label: 'Attempt to merge `theme-update` into `main` using `git merge theme-update` to trigger conflict',
        check: (repo) => {
          const content = repo.fs.readFile('config.json') || '';
          return content.includes('<<<<<<< HEAD') || repo.objects.getAllCommits().length >= 4;
        }
      },
      {
        id: 'resolve_and_commit',
        label: 'Edit `config.json` in the editor to remove conflict markers, then stage and `git commit -m "Resolve merge conflict"`',
        check: (repo) => {
          const content = repo.fs.readFile('config.json') || '';
          const hasNoMarkers = !content.includes('<<<<<<<') && !content.includes('=======') && !content.includes('>>>>>>>');
          const commits = repo.objects.getAllCommits();
          const headCommit = repo.objects.getCommit(repo.refs.getHeadCommit());
          return hasNoMarkers && headCommit && headCommit.parents.length >= 2;
        }
      }
    ],
    hints: [
      'Run `git merge theme-update` to see the conflict message.',
      'Click on `config.json` in the File Explorer on the left to edit it.',
      'Delete the `<<<<<<<`, `=======`, and `>>>>>>>` lines and save a clean config.',
      'Run `git add config.json` and `git commit -m "Resolve theme conflict"`.'
    ],
    xpReward: 200
  },
  {
    id: 'lesson-7',
    category: 'GitHub Basics',
    title: '7. Connecting Remotes & Pushing to GitHub',
    description: 'Publish your local repository to a remote GitHub repository using `git remote add` and `git push`.',
    concept: {
      title: 'Local vs Remote Repositories',
      text: 'A remote is a shared central version of your project hosted on GitHub or GitLab. `origin` is the conventional default name.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('README.md', '# Cloud Project');
      repo.stageFile('README.md');
      repo.commit('Initial release');
    },
    tasks: [
      {
        id: 'add_remote',
        label: 'Add a remote origin: `git remote add origin https://github.com/rasid/project.git`',
        check: (repo) => repo.remotes.has('origin')
      },
      {
        id: 'push_main',
        label: 'Push your `main` branch: `git push origin main`',
        check: (repo) => repo.refs.remoteTracking.has('origin/main')
      }
    ],
    hints: [
      'Run: `git remote add origin https://github.com/rasid/project.git`',
      'Then run: `git push origin main`',
      'Notice the blue `origin/main` badge appear in your Git Graph!'
    ],
    xpReward: 175
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 8 — git diff
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-8',
    category: 'Everyday Git',
    title: '8. Inspecting Changes with git diff',
    description: 'Before staging and committing, use `git diff` to review exactly what changed in your working tree. Understanding diffs prevents accidental commits.',
    concept: {
      title: 'What git diff Shows',
      text: '`git diff` compares your working tree against the staging index. Lines starting with `-` were removed; lines starting with `+` were added. `git diff --staged` compares the index against the last commit.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('app.js', 'const port = 3000;\nconsole.log("Server running on port", port);');
      repo.stageFile('app.js');
      repo.commit('Initial app.js');
      // Modify the file so there's something to diff
      repo.fs.writeFile('app.js', 'const port = 8080;\nconsole.log("Server running on port", port);');
    },
    tasks: [
      {
        id: 'run_diff',
        label: 'Run `git diff` to see what changed in `app.js`',
        check: () => true // Validated by running the command — always mark done on execution
      },
      {
        id: 'stage_and_diff_staged',
        label: 'Stage `app.js` with `git add app.js`, then run `git diff --staged` to see staged diff',
        check: (repo) => repo.index.entries.has('app.js')
      }
    ],
    hints: [
      'Run `git diff` — you should see `-const port = 3000;` and `+const port = 8080;`.',
      'After staging with `git add app.js`, run `git diff --staged` to compare staged changes vs last commit.',
      'Once staged, `git diff` (without --staged) shows nothing — the working tree matches the index.'
    ],
    xpReward: 100
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 9 — git restore (unstaging & discarding)
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-9',
    category: 'Undoing Changes',
    title: '9. Undoing Changes with git restore',
    description: 'Accidentally staged a file you did not mean to? Modified a file and want to throw away the changes? `git restore` is the safe undo tool.',
    concept: {
      title: 'Two Modes of git restore',
      text: '`git restore --staged <file>` moves a file back out of the staging area (keeps working tree changes). `git restore <file>` discards working tree changes and restores from the index or HEAD. WARNING: working tree changes are lost permanently.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('config.js', 'module.exports = { debug: false };');
      repo.stageFile('config.js');
      repo.commit('Add config');
      // Accidentally stage a wrong change
      repo.fs.writeFile('config.js', 'module.exports = { debug: true, secret: "oops" };');
      repo.stageFile('config.js');
    },
    tasks: [
      {
        id: 'unstage_file',
        label: 'Unstage `config.js` using `git restore --staged config.js`',
        check: (repo) => !repo.index.entries.has('config.js')
      },
      {
        id: 'discard_changes',
        label: 'Discard all working tree changes with `git restore config.js` to recover the committed version',
        check: (repo) => {
          const content = repo.fs.readFile('config.js') || '';
          return content.includes('debug: false') && !content.includes('secret');
        }
      }
    ],
    hints: [
      'Run `git restore --staged config.js` to remove it from the staging area.',
      'Run `git restore config.js` to throw away the working tree changes — this restores the last committed version.',
      'Check `git status` after each command to see the file move between states.'
    ],
    xpReward: 125
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 10 — git revert
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-10',
    category: 'Undoing Changes',
    title: '10. Safely Undoing History with git revert',
    description: 'A bug shipped to production. You need to undo a bad commit without rewriting shared history. `git revert` creates a new commit that is the inverse of the bad one — safe for shared branches.',
    concept: {
      title: 'Revert vs Reset',
      text: '`git revert <hash>` creates a NEW commit that undoes the changes from a specific commit. It does NOT rewrite history, making it safe to use on shared/remote branches. `git reset` rewrites history and is dangerous on shared branches.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('api.js', 'export const baseUrl = "https://api.example.com";');
      repo.stageFile('api.js');
      repo.commit('Add API base URL');

      // The "bad" commit
      repo.fs.writeFile('api.js', 'export const baseUrl = "https://WRONG-api.example.com";');
      repo.stageFile('api.js');
      repo.commit('Oops: wrong API URL — this is the bad commit');
    },
    tasks: [
      {
        id: 'check_log',
        label: 'Run `git log --oneline` to find the hash of the bad commit',
        check: () => true
      },
      {
        id: 'revert_commit',
        label: 'Revert the bad commit: copy the short hash from git log and run `git revert <hash>`',
        check: (repo) => {
          const commits = repo.objects.getAllCommits();
          return commits.length >= 3 && commits.some(c => c.message.startsWith('Revert'));
        }
      }
    ],
    hints: [
      'Run `git log --oneline` — copy the 7-character hash of the "Oops: wrong API URL" commit.',
      'Run `git revert <hash>` — replace `<hash>` with the actual commit hash from the log.',
      'A new "Revert ..." commit will appear at the top of the log. The bad commit still exists in history but its effect is now cancelled.'
    ],
    xpReward: 150
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 11 — git stash
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-11',
    category: 'Everyday Git',
    title: '11. Shelving Work with git stash',
    description: 'You\'re mid-feature when an urgent bug arrives. `git stash` saves your unfinished work on a stack so you can switch contexts, then `git stash pop` restores it.',
    concept: {
      title: 'The Stash Stack',
      text: '`git stash` saves all tracked modified files and staged changes into a stack entry, reverting your working tree to HEAD. `git stash pop` restores the most recent stash and removes it from the stack. `git stash list` shows all saved stashes.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('app.js', 'console.log("v1.0");');
      repo.stageFile('app.js');
      repo.commit('Stable v1.0');
      // Simulate in-progress work
      repo.fs.writeFile('app.js', 'console.log("v2.0 WIP — not ready!");');
      repo.fs.writeFile('feature.js', '// new feature in progress');
    },
    tasks: [
      {
        id: 'stash_work',
        label: 'Stash your in-progress work using `git stash`',
        check: (repo) => {
          const content = repo.fs.readFile('app.js') || '';
          return !content.includes('WIP') && repo.stashStack.length > 0;
        }
      },
      {
        id: 'pop_stash',
        label: 'Restore your work with `git stash pop`',
        check: (repo) => {
          const content = repo.fs.readFile('app.js') || '';
          return content.includes('WIP') && repo.stashStack.length === 0;
        }
      }
    ],
    hints: [
      'Run `git stash` — your working tree will reset to the last commit and your WIP is saved.',
      'Run `git stash list` to see what\'s in the stack.',
      'Run `git stash pop` to restore your in-progress changes back to the working tree.'
    ],
    xpReward: 150
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 12 — git tag
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-12',
    category: 'GitHub Basics',
    title: '12. Marking Releases with git tag',
    description: 'Tags permanently mark specific commits — typically releases. Unlike branches, tags don\'t move as you make new commits. They\'re used for `v1.0.0`, `v2.3.1` etc.',
    concept: {
      title: 'Lightweight vs Annotated Tags',
      text: '`git tag v1.0` creates a lightweight tag (just a pointer). `git tag -a v1.0 -m "Release v1.0"` creates an annotated tag with metadata (author, date, message). Annotated tags are recommended for releases.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('app.js', 'console.log("Production ready!");');
      repo.stageFile('app.js');
      repo.commit('Release: production ready build');
    },
    tasks: [
      {
        id: 'create_tag',
        label: 'Create an annotated tag `v1.0.0` with `git tag -a v1.0.0 -m "First stable release"`',
        check: (repo) => repo.refs.tags.has('v1.0.0')
      },
      {
        id: 'list_tags',
        label: 'List all tags using `git tag` to confirm it was created',
        check: () => true
      }
    ],
    hints: [
      'Run: `git tag -a v1.0.0 -m "First stable release"`',
      'Run: `git tag` to list all tags — you should see `v1.0.0`.',
      'Tags appear on the Git Graph as orange badges on their associated commit.'
    ],
    xpReward: 100
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 13 — git rebase
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-13',
    category: 'Advanced Git',
    title: '13. Rewriting History with git rebase',
    description: 'Rebase moves or replays your branch\'s commits on top of another branch, producing a cleaner linear history compared to merge commits.',
    concept: {
      title: 'Rebase vs Merge',
      text: '`git merge` creates a merge commit preserving parallel history. `git rebase main` replays your branch commits on top of the latest `main`, producing a straight line of commits. Never rebase commits that have been pushed to a shared remote.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('index.js', 'console.log("v1");');
      repo.stageFile('index.js');
      repo.commit('Initial commit on main');

      // Advance main with a new commit
      repo.fs.writeFile('server.js', 'const http = require("http");');
      repo.stageFile('server.js');
      repo.commit('Add server.js to main');

      // Create feature branch from the first commit
      repo.createBranch('feature/ui');
      repo.checkout('feature/ui');
      repo.fs.writeFile('ui.js', 'console.log("UI module");');
      repo.stageFile('ui.js');
      repo.commit('Add UI module on feature branch');
    },
    tasks: [
      {
        id: 'rebase_onto_main',
        label: 'Rebase `feature/ui` onto `main` using `git rebase main`',
        check: (repo) => {
          if (repo.refs.currentBranch !== 'feature/ui') return false;
          const headHash = repo.refs.getHeadCommit();
          const headCommit = repo.objects.getCommit(headHash);
          if (!headCommit) return false;
          // After rebase, the feature commit should have server.js in its snapshot
          return Object.prototype.hasOwnProperty.call(headCommit.treeSnapshot, 'server.js') &&
                 Object.prototype.hasOwnProperty.call(headCommit.treeSnapshot, 'ui.js');
        }
      }
    ],
    hints: [
      'Make sure you are on the feature branch: run `git switch feature/ui` if needed.',
      'Run `git rebase main` — Git will replay your feature commits on top of main\'s latest commit.',
      'After rebasing, run `git log --oneline` — the history should be a clean straight line.'
    ],
    xpReward: 200
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 14 — git cherry-pick
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-14',
    category: 'Advanced Git',
    title: '14. Applying Specific Commits with git cherry-pick',
    description: 'Cherry-pick lets you apply the changes from a specific commit onto your current branch — useful for backporting hotfixes or selectively picking features.',
    concept: {
      title: 'When to Cherry-Pick',
      text: '`git cherry-pick <hash>` takes a specific commit from anywhere in the history and applies its diff as a new commit on the current branch. The original commit is not moved — a new commit is created.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('app.js', 'console.log("App");');
      repo.stageFile('app.js');
      repo.commit('Initial commit');

      // Create a hotfix on a separate branch
      repo.createBranch('hotfix/security-patch');
      repo.checkout('hotfix/security-patch');
      repo.fs.writeFile('auth.js', 'export const validateToken = (t) => t.length > 32;');
      repo.stageFile('auth.js');
      repo.commit('Security patch: validate token length');

      // Switch back to main (without the hotfix)
      repo.checkout('main');
    },
    tasks: [
      {
        id: 'find_commit',
        label: 'Run `git log --oneline hotfix/security-patch` to find the hotfix commit hash',
        check: () => true
      },
      {
        id: 'cherry_pick',
        label: 'Cherry-pick the security patch commit onto `main` using `git cherry-pick <hash>`',
        check: (repo) => {
          const headHash = repo.refs.getBranchCommit('main');
          const commit = repo.objects.getCommit(headHash);
          return commit && Object.prototype.hasOwnProperty.call(commit.treeSnapshot, 'auth.js');
        }
      }
    ],
    hints: [
      'Run `git log --oneline hotfix/security-patch` — copy the short hash of the "Security patch" commit.',
      'Run `git cherry-pick <hash>` with the copied hash — this applies the commit to your current `main` branch.',
      'Run `git log --oneline` on main — you should see the security patch commit at the top.'
    ],
    xpReward: 200
  },

  // ─────────────────────────────────────────────────────────────────────────
  // LESSON 15 — git reflog & recovery
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'lesson-15',
    category: 'Advanced Git',
    title: '15. Recovering Lost Commits with git reflog',
    description: 'The reflog is Git\'s safety net — it records every time HEAD moves. Even after a hard reset or accidental branch deletion, you can use the reflog to find and restore lost commits.',
    concept: {
      title: 'Git\'s Safety Net',
      text: '`git reflog` shows a timestamped log of all recent HEAD movements: commits, checkouts, resets, merges. Because commits stay in the object store for ~30 days, you can use `git checkout <reflog-hash>` or `git reset --hard <reflog-hash>` to recover them.'
    },
    setup: (repo) => {
      repo.init('main');
      repo.fs.writeFile('important.js', 'export const criticalFn = () => "critical!";');
      repo.stageFile('important.js');
      repo.commit('Add important feature');

      // More commits
      repo.fs.writeFile('other.js', 'console.log("other");');
      repo.stageFile('other.js');
      repo.commit('Add other file');

      // Simulate accidental hard reset (remove the important commit from branch tip)
      const firstCommitHash = repo.objects.getAllCommits()
        .sort((a, b) => a.timestamp - b.timestamp)[0]?.hash;
      if (firstCommitHash) {
        repo.refs.setBranchCommit('main', firstCommitHash);
        const commit = repo.objects.getCommit(firstCommitHash);
        if (commit) repo.fs.loadSnapshot(commit.treeSnapshot);
      }
    },
    tasks: [
      {
        id: 'view_reflog',
        label: 'Run `git reflog` to see all past HEAD positions and find the "lost" commit',
        check: () => true
      },
      {
        id: 'recover_commit',
        label: 'Recover the lost commit: find its hash in the reflog and run `git reset --hard <hash>`',
        check: (repo) => {
          const headHash = repo.refs.getHeadCommit();
          const commit = repo.objects.getCommit(headHash);
          return commit && Object.prototype.hasOwnProperty.call(commit.treeSnapshot, 'other.js');
        }
      }
    ],
    hints: [
      'Run `git reflog` — you\'ll see a list of recent HEAD positions with hashes and actions.',
      'Find the hash of the commit that added `other.js` (look for "Add other file" in the reflog).',
      'Run `git reset --hard <hash>` with that hash to restore your branch to that state.'
    ],
    xpReward: 250
  }
];
