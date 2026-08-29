/**
 * GitGuideModal.js
 * Single Responsibility: Manages the comprehensive Git Commands Guide UI,
 * categorizing all Git commands from Beginner to Advanced with explanations,
 * syntax, scenarios, mental models, and one-click terminal insertion.
 */

export const GIT_COMMANDS_DATA = [
  // ── LEVEL 1: BEGINNER (FUNDAMENTALS) ──
  {
    name: 'git init',
    level: 'beginner',
    levelLabel: 'Level 1: Beginner',
    category: 'Fundamentals',
    syntax: 'git init [-b <initial-branch>]',
    summary: 'Initializes a new empty Git repository inside the current project directory.',
    mentalModel: 'Creates the hidden `.git/` metadata directory containing the object store, index, and ref pointers.',
    explanation: 'Transforms any regular folder into a version-controlled Git repository. It initializes the `main` branch and sets up empty staging and object stores.',
    examples: [
      { cmd: 'git init', desc: 'Initialize with default branch name (main)' },
      { cmd: 'git init -b main', desc: 'Explicitly initialize with initial branch named main' }
    ],
    whenToUse: 'When starting a brand new project or putting an existing unversioned codebase under Git tracking.',
    avoidWhen: 'Do not run inside a folder that is already inside an existing Git repository.'
  },
  {
    name: 'git status',
    level: 'beginner',
    levelLabel: 'Level 1: Beginner',
    category: 'Everyday',
    syntax: 'git status [-s]',
    summary: 'Displays the state of the working tree, staging index, and active branch.',
    mentalModel: 'Compares the three Git zones: Working Directory ➔ Staging Index ➔ HEAD Commit.',
    explanation: 'Shows untracked files (red), modified but unstaged files (red), and staged files ready for commit (green). Always your primary diagnostic tool.',
    examples: [
      { cmd: 'git status', desc: 'Detailed status of all three areas' },
      { cmd: 'git status -s', desc: 'Short format (M = Modified, A = Added, ?? = Untracked)' }
    ],
    whenToUse: 'Run frequently before `git add` and before `git commit` to verify what changes Git sees.',
    avoidWhen: 'Safe to run anytime — it never modifies repository state.'
  },
  {
    name: 'git add',
    level: 'beginner',
    levelLabel: 'Level 1: Beginner',
    category: 'Everyday',
    syntax: 'git add <file> | git add . | git add -A',
    summary: 'Adds modified or untracked file contents to the staging index.',
    mentalModel: 'Snaps a photo of the specified files and places them into the "prepared snapshot box" (Staging Index).',
    explanation: 'Tells Git which changes should be included in the next commit. Unstaged changes remain in the working tree and won\'t be committed.',
    examples: [
      { cmd: 'git add README.md', desc: 'Stage a specific file' },
      { cmd: 'git add .', desc: 'Stage all modified and new files in the current directory' }
    ],
    whenToUse: 'When you have made logical changes to one or more files and want to prepare them for commit.',
    avoidWhen: 'Avoid `git add .` without checking `git status` first, to prevent accidentally staging secret files or temporary artifacts.'
  },
  {
    name: 'git commit',
    level: 'beginner',
    levelLabel: 'Level 1: Beginner',
    category: 'Everyday',
    syntax: 'git commit -m "<message>"',
    summary: 'Records the staged snapshot permanently into the repository\'s immutable history.',
    mentalModel: 'Seals the staging index into an immutable SHA-1 hashed commit node with author, timestamp, and parent pointer.',
    explanation: 'Creates a permanent checkpoint in your project\'s timeline. The active branch pointer automatically moves forward to this new commit.',
    examples: [
      { cmd: 'git commit -m "Add user authentication module"', desc: 'Commit with a clear descriptive message' },
      { cmd: 'git commit -am "Fix typo in login validation"', desc: 'Stage tracked modified files and commit in one step' }
    ],
    whenToUse: 'Whenever you finish a single logical unit of work (e.g. fixed a bug, created a component).',
    avoidWhen: 'Avoid bundling unrelated features into a single giant commit.'
  },
  {
    name: 'git log',
    level: 'beginner',
    levelLabel: 'Level 1: Beginner',
    category: 'Inspection',
    syntax: 'git log [--oneline] [--graph] [-n <count>]',
    summary: 'Shows the chronological commit history reachable from the current HEAD.',
    mentalModel: 'Walks backwards along parent commit pointers starting from HEAD.',
    explanation: 'Inspects past commits, authors, dates, and commit hashes. With `--oneline`, displays a compact view of history.',
    examples: [
      { cmd: 'git log --oneline', desc: 'Compact one-line per commit list with short hashes' },
      { cmd: 'git log -n 5', desc: 'Show only the last 5 commits' }
    ],
    whenToUse: 'To find a previous commit hash, review what teammates recently changed, or prepare for revert/reset.',
    avoidWhen: 'Safe to run anytime — read-only operation.'
  },
  {
    name: 'git diff',
    level: 'beginner',
    levelLabel: 'Level 1: Beginner',
    category: 'Inspection',
    syntax: 'git diff [<file>] | git diff --staged',
    summary: 'Shows line-by-line differences between working tree, staging index, and commits.',
    mentalModel: 'Compares file contents line-by-line: removed lines marked with `-`, added lines with `+`.',
    explanation: 'Without flags, compares Working Tree vs Staging Index. With `--staged` (or `--cached`), compares Staging Index vs last commit.',
    examples: [
      { cmd: 'git diff', desc: 'Inspect unstaged changes in working tree' },
      { cmd: 'git diff --staged', desc: 'Inspect changes that are staged and ready to commit' }
    ],
    whenToUse: 'Before staging files to review what you changed, and before committing to do a final sanity check.',
    avoidWhen: 'Safe to run anytime — read-only inspection.'
  },

  // ── LEVEL 2: INTERMEDIATE (BRANCHING & MERGING) ──
  {
    name: 'git branch',
    level: 'intermediate',
    levelLabel: 'Level 2: Branching',
    category: 'Branching',
    syntax: 'git branch [-a] [<branch-name>] [-d <branch-name>]',
    summary: 'Lists, creates, or deletes branch pointers.',
    mentalModel: 'A Git branch is simply a 40-character movable pointer to a specific commit.',
    explanation: 'Running without arguments lists all local branches. Providing a name creates a new pointer at current HEAD without switching to it.',
    examples: [
      { cmd: 'git branch', desc: 'List all local branches (* marks active branch)' },
      { cmd: 'git branch feature/navbar', desc: 'Create a new branch pointer named feature/navbar' },
      { cmd: 'git branch -d feature/navbar', desc: 'Safely delete a branch after it has been merged' }
    ],
    whenToUse: 'To see active branches, create new lines of development, or clean up merged branches.',
    avoidWhen: 'Do not use `git branch -D` (force delete) unless you are certain you don\'t need unmerged commits.'
  },
  {
    name: 'git switch',
    level: 'intermediate',
    levelLabel: 'Level 2: Branching',
    category: 'Branching',
    syntax: 'git switch <branch-name> | git switch -c <new-branch>',
    summary: 'Switches the active working branch context (modern replacement for `git checkout`).',
    mentalModel: 'Points the HEAD reference to the target branch and loads that branch\'s latest commit into the working tree.',
    explanation: 'Safely changes which branch you are actively developing on. Using `-c` (create) creates the branch and switches to it simultaneously.',
    examples: [
      { cmd: 'git switch main', desc: 'Switch back to the main branch' },
      { cmd: 'git switch -c feature/login', desc: 'Create and immediately switch to feature/login' }
    ],
    whenToUse: 'Whenever you want to start a new feature or return to `main` to pull updates.',
    avoidWhen: 'If you have uncommitted changes that conflict with files on the target branch, commit or stash first.'
  },
  {
    name: 'git checkout',
    level: 'intermediate',
    levelLabel: 'Level 2: Branching',
    category: 'Branching',
    syntax: 'git checkout <branch> | git checkout -b <new-branch> | git checkout <commit-hash>',
    summary: 'Traditional multi-purpose tool to switch branches or enter detached HEAD state.',
    mentalModel: 'Updates HEAD pointer to a branch ref or direct commit SHA.',
    explanation: 'Older Git command that handles branch switching, creating branches (`-b`), or inspecting historic commits in detached HEAD mode.',
    examples: [
      { cmd: 'git checkout -b feature/auth', desc: 'Create and switch to feature/auth' },
      { cmd: 'git checkout a1b2c3d', desc: 'Checkout a specific commit in detached HEAD mode' }
    ],
    whenToUse: 'To switch branches in legacy workflows or explore past commits without creating a branch.',
    avoidWhen: 'Prefer `git switch` for branches and `git restore` for files for clearer separation of intent.'
  },
  {
    name: 'git merge',
    level: 'intermediate',
    levelLabel: 'Level 2: Branching',
    category: 'Branching',
    syntax: 'git merge <target-branch>',
    summary: 'Combines independent lines of development into the current active branch.',
    mentalModel: 'Fast-forward: moves branch pointer ahead. 3-way Merge: creates a new merge commit with two parents.',
    explanation: 'Integrates changes from `<target-branch>` into your currently checked out branch. If histories have diverged without conflicts, generates a merge commit.',
    examples: [
      { cmd: 'git merge feature/login', desc: 'Merge feature/login into the currently active branch' }
    ],
    whenToUse: 'When a feature branch is tested, approved, and ready to be integrated into `main`.',
    avoidWhen: 'Do not merge into `main` if the feature is still work-in-progress or has failing tests.'
  },

  // ── LEVEL 3: INTERMEDIATE/PRO (REMOTE & GITHUB) ──
  {
    name: 'git remote',
    level: 'remote',
    levelLabel: 'Level 3: Remote & GitHub',
    category: 'Remote Collaboration',
    syntax: 'git remote add <name> <url> | git remote -v',
    summary: 'Manages tracked remote repository servers (like GitHub, GitLab, Bitbucket).',
    mentalModel: 'Bookmarks named URLs (conventionally `origin`) mapping to shared cloud repositories.',
    explanation: 'Connects your local repository to a remote server so you can push and pull commits with teammates.',
    examples: [
      { cmd: 'git remote add origin https://github.com/user/project.git', desc: 'Add remote origin URL' },
      { cmd: 'git remote -v', desc: 'List configured remote names and their fetch/push URLs' }
    ],
    whenToUse: 'When connecting a freshly initialized local repo to a new GitHub repository.',
    avoidWhen: 'No need to run if you originally created the repo via `git clone`.'
  },
  {
    name: 'git push',
    level: 'remote',
    levelLabel: 'Level 3: Remote & GitHub',
    category: 'Remote Collaboration',
    syntax: 'git push <remote> <branch>',
    summary: 'Uploads local commits to a remote repository and updates remote tracking branches.',
    mentalModel: 'Transfers missing commit objects and advances the remote branch pointer (e.g. `origin/main`).',
    explanation: 'Publishes your commits to GitHub so teammates or CI/CD pipelines can access them.',
    examples: [
      { cmd: 'git push origin main', desc: 'Push local main branch commits to origin' },
      { cmd: 'git push -u origin feature/login', desc: 'Push and set upstream tracking reference' }
    ],
    whenToUse: 'After making local commits that you are ready to share or backup to GitHub.',
    avoidWhen: 'If remote has commits you don\'t have locally, `push` will be rejected — run `git pull` first.'
  },
  {
    name: 'git fetch',
    level: 'remote',
    levelLabel: 'Level 3: Remote & GitHub',
    category: 'Remote Collaboration',
    syntax: 'git fetch [<remote>]',
    summary: 'Downloads new commits and refs from the remote repository without modifying your working files.',
    mentalModel: 'Updates `origin/main` without touching your local `main` or working tree.',
    explanation: 'Safest way to check what teammates have pushed. Lets you review remote changes before deciding to merge or rebase.',
    examples: [
      { cmd: 'git fetch origin', desc: 'Fetch all updated branches from origin' }
    ],
    whenToUse: 'To check if your local branch is behind the remote without risking unexpected merge conflicts.',
    avoidWhen: 'Safe to run anytime — does not alter working tree files.'
  },
  {
    name: 'git pull',
    level: 'remote',
    levelLabel: 'Level 3: Remote & GitHub',
    category: 'Remote Collaboration',
    syntax: 'git pull <remote> <branch>',
    summary: 'Fetches new commits from the remote repository and immediately merges them into the current branch.',
    mentalModel: 'Equivalent to `git fetch` followed immediately by `git merge`.',
    explanation: 'Synchronizes your local branch with the latest changes on GitHub in a single command.',
    examples: [
      { cmd: 'git pull origin main', desc: 'Pull and integrate latest main commits from origin' }
    ],
    whenToUse: 'At the start of your workday or before starting a new feature branch from `main`.',
    avoidWhen: 'If you have dirty unstaged changes that might conflict with incoming remote commits.'
  },

  // ── LEVEL 4: ADVANCED (UNDOING & RECOVERY) ──
  {
    name: 'git restore',
    level: 'advanced',
    levelLabel: 'Level 4: Undoing',
    category: 'Undoing Changes',
    syntax: 'git restore <file> | git restore --staged <file>',
    summary: 'Discards uncommitted working tree changes or unstages files from the index.',
    mentalModel: 'Overwrites working tree file with staged version, or un-stages file back to working tree.',
    explanation: 'Modern dedicated tool to undo mistakes. `git restore <file>` discards edits; `git restore --staged <file>` removes from staging.',
    examples: [
      { cmd: 'git restore --staged config.js', desc: 'Unstage config.js while keeping your local edits' },
      { cmd: 'git restore app.js', desc: 'Discard all working edits in app.js and revert to last commit' }
    ],
    whenToUse: 'When you accidentally staged the wrong file or want to throw away experimental changes in a file.',
    avoidWhen: '`git restore <file>` permanently discards unstaged changes — make sure you don\'t need that code.'
  },
  {
    name: 'git reset',
    level: 'advanced',
    levelLabel: 'Level 4: Undoing',
    category: 'Undoing Changes',
    syntax: 'git reset [--soft | --mixed | --hard] <target-commit>',
    summary: 'Rewinds HEAD and branch pointer backward to a previous commit.',
    mentalModel: 'Moves active branch pointer back in time. `--soft` preserves staged; `--mixed` preserves working tree; `--hard` wipes everything.',
    explanation: 'Powerful undo tool for local private branches. `--soft` keeps changes in index; `--hard` resets working tree and index to match target.',
    examples: [
      { cmd: 'git reset --soft HEAD~1', desc: 'Undo last commit but keep changes staged' },
      { cmd: 'git reset --hard HEAD~1', desc: 'Completely destroy last commit and all its changes' }
    ],
    whenToUse: 'To undo local commits made by mistake before pushing to a remote.',
    avoidWhen: 'NEVER use `git reset` on commits that have already been pushed to a shared remote branch.'
  },
  {
    name: 'git revert',
    level: 'advanced',
    levelLabel: 'Level 4: Undoing',
    category: 'Undoing Changes',
    syntax: 'git revert <commit-hash>',
    summary: 'Creates a new commit that records the exact inverse of a targeted past commit.',
    mentalModel: 'Applies an anti-patch: deletions become additions, additions become deletions. History moves forward.',
    explanation: 'The only safe way to undo a commit on a public shared branch because it preserves linear history without rewriting past commit hashes.',
    examples: [
      { cmd: 'git revert a1b2c3d', desc: 'Create a revert commit that undoes commit a1b2c3d' }
    ],
    whenToUse: 'When a bug was merged and pushed to production/main and you need to safely cancel its effect.',
    avoidWhen: 'Avoid if you haven\'t pushed yet and simply want to amend your private local commit.'
  },
  {
    name: 'git stash',
    level: 'advanced',
    levelLabel: 'Level 4: Context Switching',
    category: 'Work in Progress',
    syntax: 'git stash [push] | git stash pop | git stash list',
    summary: 'Temporarily shelves (stashes) uncommitted changes so you have a clean working tree.',
    mentalModel: 'Pushes current working tree and index changes onto a LIFO stack, restoring HEAD.',
    explanation: 'Allows you to quickly switch branches or pull emergency hotfixes without having to make a messy "WIP" commit.',
    examples: [
      { cmd: 'git stash', desc: 'Save all modified tracked files onto the stash stack' },
      { cmd: 'git stash list', desc: 'Inspect all saved stash entries' },
      { cmd: 'git stash pop', desc: 'Restore the most recent stash and remove it from the stack' }
    ],
    whenToUse: 'When you are in the middle of a feature and urgently need to switch branches to fix a bug.',
    avoidWhen: 'Don\'t leave stashes sitting on the stack for months — pop and commit promptly.'
  },
  {
    name: 'git tag',
    level: 'advanced',
    levelLabel: 'Level 4: Releases',
    category: 'Releases',
    syntax: 'git tag [-a <name> -m "<msg>"]',
    summary: 'Creates permanent named checkpoints representing releases or milestone versions.',
    mentalModel: 'Unlike a branch, a tag is an immutable pointer that never moves as new commits are created.',
    explanation: 'Used to mark semantic version releases such as `v1.0.0`, `v2.4.1`. Annotated tags (`-a`) store author, date, and message.',
    examples: [
      { cmd: 'git tag -a v1.0.0 -m "Release v1.0.0 stable"', desc: 'Create an annotated release tag' },
      { cmd: 'git tag', desc: 'List all tags in the repository' }
    ],
    whenToUse: 'When deploying a production build or creating a milestone release on GitHub.',
    avoidWhen: 'Do not use tags for temporary bookmarks — use branches for active development.'
  },

  // ── LEVEL 5: MASTER (GIT SURGERY & POWER TOOLS) ──
  {
    name: 'git rebase',
    level: 'master',
    levelLabel: 'Level 5: Master / Surgery',
    category: 'Advanced History',
    syntax: 'git rebase <base-branch> | git rebase -i HEAD~N',
    summary: 'Replays your current branch commits on top of another branch for a clean linear history.',
    mentalModel: 'Detaches your feature branch commits, fast-forwards to target branch tip, and reapplies your commits one by one.',
    explanation: 'Eliminates unnecessary merge commits, creating a straight timeline. Interactive rebase (`-i`) allows squashing, editing, or reordering commits.',
    examples: [
      { cmd: 'git rebase main', desc: 'Rebase feature branch on top of latest main' },
      { cmd: 'git rebase -i HEAD~3', desc: 'Interactively squash or edit the last 3 commits' }
    ],
    whenToUse: 'To update your feature branch with the latest changes from `main` before submitting a PR.',
    avoidWhen: 'CRITICAL RULE: Never rebase commits that have already been pushed and shared with other developers.'
  },
  {
    name: 'git cherry-pick',
    level: 'master',
    levelLabel: 'Level 5: Master / Surgery',
    category: 'Advanced History',
    syntax: 'git cherry-pick <commit-hash>',
    summary: 'Selectively applies the exact changes from a specific commit onto the current HEAD.',
    mentalModel: 'Calculates the diff of the chosen commit and applies it as a brand new commit on the active branch.',
    explanation: 'Allows surgical backporting of bugfixes or features without merging an entire branch.',
    examples: [
      { cmd: 'git cherry-pick e4f5a6b', desc: 'Apply commit e4f5a6b to your active branch' }
    ],
    whenToUse: 'When a critical security fix was made on a dev branch and you need it immediately on the release branch.',
    avoidWhen: 'Avoid cherry-picking dozens of commits manually — merge or rebase the branch instead.'
  },
  {
    name: 'git reflog',
    level: 'master',
    levelLabel: 'Level 5: Master / Surgery',
    category: 'Recovery Safety Net',
    syntax: 'git reflog [show]',
    summary: 'Displays a chronological log of every time HEAD moved in the local repository.',
    mentalModel: 'Git\'s ultimate safety net — keeps a record of all commits, resets, checkouts, and merges.',
    explanation: 'Even if you accidentally delete a branch or perform a `git reset --hard`, the commits still exist in the reflog for ~30 days. You can use `git reset --hard <reflog-hash>` to resurrect lost work.',
    examples: [
      { cmd: 'git reflog', desc: 'View all recent HEAD movements and their SHA hashes' },
      { cmd: 'git reset --hard HEAD@{2}', desc: 'Restore repository state to 2 HEAD actions ago' }
    ],
    whenToUse: 'When you accidentally deleted an unmerged branch, did a bad hard reset, or lost a commit.',
    avoidWhen: 'Reflog is local-only — it is not pushed or shared with remote repositories.'
  }
];

export class GitGuideModal {
  constructor() {
    this.fullpageViewEl = document.getElementById('guide-fullpage-view');
    this.workspaceGridEl = document.getElementById('workspace-grid');
    this.listContainerEl = document.getElementById('guide-commands-list');
    this.searchInputEl = document.getElementById('guide-search-input');
    this.filterChipsContainer = document.getElementById('guide-filter-chips');
    this.navBtn = document.getElementById('nav-guide-btn');

    this.activeFilter = 'all';
    this.searchQuery = '';

    this.initEvents();
  }

  initEvents() {
    if (this.searchInputEl) {
      this.searchInputEl.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.render();
      });
    }

    if (this.filterChipsContainer) {
      this.filterChipsContainer.querySelectorAll('.guide-nav-link').forEach(link => {
        link.addEventListener('click', () => {
          this.filterChipsContainer.querySelectorAll('.guide-nav-link').forEach(c => c.classList.remove('active'));
          link.classList.add('active');
          this.activeFilter = link.getAttribute('data-filter') || 'all';
          this.render();
        });
      });
    }
  }

  openFullPage() {
    if (this.fullpageViewEl && this.workspaceGridEl) {
      this.workspaceGridEl.style.display = 'none';
      this.fullpageViewEl.style.display = 'flex';
      this.render();
    }
  }

  closeFullPage() {
    if (this.fullpageViewEl && this.workspaceGridEl) {
      this.fullpageViewEl.style.display = 'none';
      this.workspaceGridEl.style.display = 'grid';
    }
  }

  getFilteredCommands() {
    return GIT_COMMANDS_DATA.filter(item => {
      const matchesFilter = this.activeFilter === 'all' || item.level === this.activeFilter;
      const matchesSearch = !this.searchQuery ||
        item.name.toLowerCase().includes(this.searchQuery) ||
        item.summary.toLowerCase().includes(this.searchQuery) ||
        item.category.toLowerCase().includes(this.searchQuery) ||
        item.syntax.toLowerCase().includes(this.searchQuery);
      return matchesFilter && matchesSearch;
    });
  }

  render() {
    if (!this.listContainerEl) return;

    const filtered = this.getFilteredCommands();

    if (filtered.length === 0) {
      this.listContainerEl.innerHTML = `
        <div class="guide-empty-state">
          <div class="guide-empty-icon">🔍</div>
          <div class="guide-empty-title">No matching Git commands found</div>
          <div class="guide-empty-desc">Try searching for keywords like <code>commit</code>, <code>branch</code>, <code>undo</code>, or <code>rebase</code>.</div>
        </div>
      `;
      return;
    }

    const cardsHtml = filtered.map(item => {
      let levelClass = 'level-beginner';
      let levelTag = 'Level 1: Beginner';

      if (item.level === 'intermediate') {
        levelClass = 'level-intermediate';
        levelTag = 'Level 2: Branching';
      } else if (item.level === 'remote') {
        levelClass = 'level-remote';
        levelTag = 'Level 3: Remote';
      } else if (item.level === 'advanced') {
        levelClass = 'level-advanced';
        levelTag = 'Level 4: Undoing';
      } else if (item.level === 'master') {
        levelClass = 'level-master';
        levelTag = 'Level 5: Master';
      }

      const examplesHtml = item.examples.map(ex => `
        <div class="guide-example-row">
          <code class="guide-example-cmd">${ex.cmd}</code>
          <span class="guide-example-desc">${ex.desc}</span>
          <button class="guide-try-btn" data-cmd="${ex.cmd}" title="Try this command in terminal">⚡ Run in Terminal</button>
        </div>
      `).join('');

      return `
        <div class="guide-cmd-card ${levelClass}">
          <div class="guide-card-top">
            <div class="guide-cmd-header">
              <span class="guide-cmd-name">${item.name}</span>
              <span class="guide-level-tag ${levelClass}">${levelTag}</span>
              <span class="guide-category-tag">${item.category}</span>
            </div>
            <div class="guide-cmd-syntax"><code>${item.syntax}</code></div>
          </div>

          <p class="guide-cmd-summary">${item.summary}</p>

          <div class="guide-detail-box">
            <div class="guide-detail-item">
              <span class="guide-detail-label">🧠 Mental Model:</span>
              <span class="guide-detail-text">${item.mentalModel}</span>
            </div>
            <div class="guide-detail-item">
              <span class="guide-detail-label">📖 Under the Hood:</span>
              <span class="guide-detail-text">${item.explanation}</span>
            </div>
          </div>

          <div class="guide-examples-section">
            <div class="guide-examples-title">Common Usage &amp; Flags:</div>
            ${examplesHtml}
          </div>

          <div class="guide-guidance-grid">
            <div class="guide-when-box">
              <span class="guide-when-icon">✓</span>
              <div><strong>Best Used For:</strong> ${item.whenToUse}</div>
            </div>
            <div class="guide-avoid-box">
              <span class="guide-avoid-icon">⚠</span>
              <div><strong>Caution / When to Avoid:</strong> ${item.avoidWhen}</div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    this.listContainerEl.innerHTML = cardsHtml;

    // Attach "Run in Terminal" buttons: switch to workspace and paste into terminal
    this.listContainerEl.querySelectorAll('.guide-try-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const cmd = e.currentTarget.getAttribute('data-cmd');
        const academyBtn = document.getElementById('mode-academy-btn');
        const termInput = document.getElementById('terminal-input');
        
        // Trigger academy mode
        if (academyBtn) academyBtn.click();
        
        if (termInput) {
          termInput.value = cmd;
          termInput.focus();
        }
      });
    });
  }
}
