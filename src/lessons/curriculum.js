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
  }
];
