# GitPulse

**Live demo: [user2021-ai.github.io/GitPulse](https://user2021-ai.github.io/GitPulse/)**

**GitPulse** is an interactive, browser-based Git & GitHub learning platform. It runs a fully client-side virtual Git engine, a real-time SVG Git graph visualizer, an in-browser code editor, and a simulated GitHub remote, so you can learn Git by actually doing it, with zero risk to a real repository.

Live modes:
- **Academy**: 15 guided lessons (Git mental model, staging/commits, branching/merging, conflicts, undo/recovery, rebase/cherry-pick, GitHub remotes/PRs), each with objectives, hints, and XP.
- **Sandbox**: a free-form virtual repo to experiment in without any lesson constraints.
- **Git Reference**: a searchable, full command reference.
- **Glossary**: every command listed with a one-line plain-English meaning.
- **Cheatsheet**: every essential command grouped by task, with one-click "Run" into the terminal.

Because it's pure standard web technology (HTML5, vanilla CSS3, ES Modules, vanilla JavaScript), **no build step, bundler, or Node.js compilation is required** to run it.

---

## Quick Start

### Option A: Local HTTP server (recommended)

A local server avoids browser CORS restrictions on ES Modules loaded from `file://`.

```bash
# Python (built-in on most systems)
python -m http.server 8000

# or Node.js
npx serve .

# or PHP
php -S localhost:8000
```

Then open **http://localhost:8000**.

### Option B: VS Code Live Server

Install the **Live Server** extension, right-click `index.html`, and choose **"Open with Live Server"**.

### Option C: Open the file directly

In modern Chromium-based browsers you can open `index.html` directly. No server needed.

### Option D: Docker

```bash
docker build -t gitpulse .
docker run -p 8080:80 gitpulse
```

Then open **http://localhost:8080**.

---

## Running Tests

GitPulse ships with a 27-test suite covering the virtual Git engine, command parser, branching, merge conflicts, reflog, rebase, cherry-pick, and the GitHub simulator.

```bash
node tests/gitEngine.test.js
```

Expected: `ALL 27 TESTS PASSED WITH 100% SUCCESS!`

---

## Project Structure

```text
├── index.html                   # Main application UI layout
├── Dockerfile                   # nginx-based static container
├── nginx.conf                   # nginx config used by the container
├── styles/
│   ├── app.css                  # Core design tokens, layout & component styles
│   └── theme.css                # Typography & color themes
├── src/
│   ├── app.js                   # Application bootstrap orchestrator
│   ├── core/
│   │   ├── VirtualFS.js         # In-memory virtual file system
│   │   ├── GitIndex.js          # Staging area and status calculation
│   │   ├── GitStore.js          # Commit objects, refs & reflog store
│   │   └── GitRepository.js     # Orchestrating Git engine facade
│   ├── commands/
│   │   ├── CommandRegistry.js   # Command parser & typo suggestion engine
│   │   └── gitCommands.js       # Concrete Git command handlers
│   ├── visualizer/
│   │   └── GitGraphVisualizer.js# Interactive SVG Git graph with Commit Inspector
│   ├── terminal/
│   │   └── TerminalController.js# Virtual terminal with tab-completion & prompt
│   ├── ui/
│   │   ├── EditorView.js        # In-browser editor & conflict resolution banner
│   │   └── GitGuideModal.js     # Full Git command reference view
│   ├── lessons/
│   │   ├── curriculum.js        # 15 interactive lesson definitions & tasks
│   │   └── LessonEngine.js      # Lesson progression & evaluation engine
│   └── github/
│       └── GitHubSimulator.js   # Remote GitHub simulator with teammate pushes & PRs
└── tests/
    └── gitEngine.test.js        # Automated test suite (27 tests)
```

---

## Supported Git Commands (virtual engine)

| Command | Usage | Description |
|---|---|---|
| `git init` | `git init [-b branch]` | Initialize a repository |
| `git status` | `git status` | View working tree & staging status |
| `git add` | `git add <file>` or `git add .` | Stage modified/untracked files |
| `git commit` | `git commit -m "message"` | Commit staged snapshot into history |
| `git log` | `git log [--oneline] [branch]` | View commit history log |
| `git diff` | `git diff [--staged]` | Inspect unstaged or staged differences |
| `git branch` | `git branch [-a] [name] [-d]` | List, create, or delete branches |
| `git switch` | `git switch [-c] <name>` | Switch or create branches |
| `git checkout` | `git checkout [-b] <target>` | Switch branches or detached HEAD |
| `git merge` | `git merge <branch>` | Fast-forward or create merge commit |
| `git restore` | `git restore [--staged] <file>`| Discard working changes or unstage |
| `git reset` | `git reset [--hard/soft] <target>`| Reset HEAD / unstage files |
| `git revert` | `git revert <commit-hash>` | Create safe inverse commit |
| `git stash` | `git stash [pop/list/clear]` | Save & restore in-progress work |
| `git tag` | `git tag [-a <name> -m "msg"]` | Create and list release tags |
| `git reflog` | `git reflog` | Inspect all historic HEAD movements |
| `git rebase` | `git rebase <branch>` | Replay commits for linear history |
| `git cherry-pick` | `git cherry-pick <hash>` | Apply individual commit to current HEAD |
| `git remote` | `git remote add <n> <u> [-v]` | Manage remote tracking servers |
| `git fetch` | `git fetch [remote]` | Fetch changes from remote |
| `git push` | `git push [remote] [branch]` | Publish commits to remote repository |
| `git pull` | `git pull [remote] [branch]` | Fetch & fast-forward integrate |
| `ls`, `cat`, `touch`, `clear`, `help` | Terminal utilities | File inspection & shell tools |

`git clone`, `git config`, and `git show` are documented in the Cheatsheet/Glossary as real-Git reference material, but aren't simulated by the virtual engine yet.

---

## Tech Stack

Pure client-side: HTML5, vanilla CSS3 (custom-property design tokens), ES Modules, vanilla JavaScript. No frameworks, no bundler, no backend. The entire "Git server" and "GitHub" are simulated in memory in the browser.

---

## Contributing / Who Can Change the Code

This repo lives at [github.com/User2021-ai/GitPulse](https://github.com/User2021-ai/GitPulse). By default, **only accounts you explicitly add as collaborators** (or members of a team with write access, if this repo is moved into an organization) can push directly to it. Everyone else can only **fork** the repository and open a **Pull Request**, which changes nothing until you personally review and merge it. If you want extra safety, enable branch protection rules on `main` (Settings > Branches) to require PR review before merging, even for collaborators.

---

## Security Notes

- No secrets, passwords, API keys, or tokens are committed in this repository. The app is 100% client-side and simulated.
- `.gitignore` already excludes `.env` / `.env.local` files if you ever add local configuration.
- Before pushing, always double-check `git status` / `git diff --staged` for anything unexpected.
