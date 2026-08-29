# Interactive Git & GitHub Learning Platform

## Product Vision

Build a fast, practical learning website that teaches **Git and GitHub from beginner to advanced** through hands-on exercises.

The platform should feel more like:

**Duolingo + Coding Playground + Git Visualizer**

than a traditional documentation website.

The core learning loop is:

> **Learn → Try → Visualize → Break/Fix → Challenge → Progress**

Users should be able to type Git commands in a safe virtual environment, immediately see the repository state change, and solve realistic developer challenges.

---

## Main Product Goals

- Teach Git concepts visually and practically.
- Let users run Git commands online.
- Show immediate results after each command.
- Help beginners understand the Git mental model.
- Provide realistic team and GitHub workflows.
- Progress from basic commands to advanced Git operations.
- Avoid requiring users to install Git locally.
- Keep lessons short and interactive.

---

# Learning Path

| Level | Topics | Practical Challenge |
|---|---|---|
| 1. Git Basics | Repository, working directory, staging, commits | Create a repository and make the first 3 commits |
| 2. Everyday Git | `status`, `add`, `commit`, `log`, `diff` | Track changes to a small website |
| 3. Branching | `branch`, `switch`, `checkout`, `merge` | Build a feature branch and merge it |
| 4. GitHub Basics | Remotes, `clone`, `push`, `pull` | Publish a project to a simulated GitHub repository |
| 5. Collaboration | Pull requests, reviews, forks | Collaborate with a simulated teammate |
| 6. Merge Conflicts | Conflict causes and resolution | Fix a conflict between two branches |
| 7. Undo & Recovery | `restore`, `reset`, `revert`, `reflog` | Recover an accidentally deleted commit |
| 8. Advanced History | `rebase`, interactive rebase, squash, cherry-pick | Clean a messy feature branch |
| 9. Advanced Git | Tags, stash, bisect, hooks, worktrees | Find the commit that introduced a bug |
| 10. Real-World Git | Branching strategies, releases, CI/CD concepts | Simulate a team releasing version `v2.0` |

---

# Core Learning Experience

The main lesson screen should combine:

- Instructions
- Virtual terminal
- Repository visualization
- File browser
- File editor
- Progress
- Hints
- Challenge validation

Example layout:

```text
┌──────────────────────────────────────────────────────────────┐
│ Lesson: Creating your first commit                3 / 8     │
├─────────────────────────────┬────────────────────────────────┤
│                             │ Repository                     │
│ Instructions                │                                │
│                             │ main                           │
│ Create README.md            │  ● Initial commit             │
│ and commit it.              │  │                            │
│                             │  ● Add README                 │
│ Hint                        │                                │
│ Try: git status             │ Files                          │
│                             │ README.md                      │
├─────────────────────────────┴────────────────────────────────┤
│ Terminal                                                     │
│                                                              │
│ $ git status                                                 │
│ On branch main                                               │
│                                                              │
│ $                                                            │
└──────────────────────────────────────────────────────────────┘
```

---

# Virtual Git Playground

The platform should provide a safe Git simulator instead of immediately running arbitrary shell commands on a server.

The simulator should understand repository state such as:

- Working directory
- Staging area / index
- Commits
- Branches
- HEAD
- Remotes
- Tags
- Merge state
- Conflicts

Initial supported commands:

```bash
git init
git status
git add
git commit
git log
git diff
git branch
git switch
git checkout
git merge
git clone
git fetch
git pull
git push
git restore
git reset
git revert
git stash
git tag
git rebase
git cherry-pick
git reflog
git bisect
```

---

# Git Visualization

Every Git command should update the visual repository graph immediately.

Example:

```bash
git switch -c feature/login
```

Visualization:

```text
main
  │
  ●──●
      \
       ● feature/login
       ↑
      HEAD
```

After merging:

```text
main
  │
  ●──●────────●
      \       /
       ●──●──●
       feature/login
```

The visualizer should help users understand that Git is built around:

- Commits
- Snapshots
- Branch pointers
- HEAD
- Parent relationships
- Repository history

---

# Teaching the Git Mental Model

One of the first major lessons should teach the three important Git areas:

```text
WORKING DIRECTORY
        │
        │ git add
        ▼
STAGING AREA
        │
        │ git commit
        ▼
REPOSITORY
```

Example exercise:

1. User edits `README.md`.
2. User runs:

```bash
git status
```

3. User stages the file:

```bash
git add README.md
```

4. User commits it:

```bash
git commit -m "Update README"
```

The UI should visually show the file moving through each Git state.

---

# Short Practical Lessons

Lessons should usually take around **5–10 minutes**.

Each lesson should contain:

1. Small explanation
2. Visual example
3. Command experiment
4. Guided exercise
5. Challenge
6. Completion feedback

Avoid long documentation pages.

---

# Missions Instead of Traditional Quizzes

Do not rely mainly on multiple-choice questions.

Instead of asking:

> What does `git revert` do?

Give the learner a real situation:

```text
● Add navbar
│
● Add authentication   ← BUG
│
● Update homepage
```

Challenge:

> Authentication broke production. Undo that change without rewriting shared history.

The learner should discover and run something like:

```bash
git revert <commit>
```

This teaches Git through decision-making.

---

# Simulated Team Members

Later lessons should introduce simulated collaborators.

Example:

```text
Sara pushed 2 commits to origin/main.

Your branch is now behind.
```

The learner must decide whether to use:

```bash
git fetch
git pull
git merge
git rebase
```

Simulated collaboration scenarios can include:

- Teammate commits
- Rejected pushes
- Pull requests
- Code reviews
- Merge conflicts
- Diverged branches
- Protected branches
- Release branches

---

# GitHub Learning

The platform should also simulate GitHub concepts.

Topics:

- Repositories
- Remotes
- Push and pull
- Pull requests
- Reviews
- Forks
- Issues
- Branch protection
- Tags
- Releases
- GitHub Actions concepts

The GitHub environment can initially be simulated rather than connected to the real GitHub API.

---

# Hint System

Hints should gradually reveal more information.

Example challenge:

> Commit only `app.js`.

### Hint 1

Check which files Git currently sees.

### Hint 2

Use:

```bash
git status
```

### Hint 3

Stage one file instead of all files.

### Hint 4

```bash
git add app.js
```

The system should encourage thinking before giving the exact command.

---

# Progression System

The learning experience can use levels and achievements.

Example:

```text
Beginner
Git Basics
██████████ 100%

Developer
Branching
██████░░░░ 60%

Collaborator
GitHub & Pull Requests
██░░░░░░░░ 20%

Git Surgeon
Rebase / Reflog / Bisect
Locked
```

Possible progression features:

- XP
- Lesson completion
- Streaks
- Badges
- Skill levels
- Challenge scores
- Advanced achievements

---

# Free Git Playground

Outside the structured course, provide a free sandbox.

Users should be able to:

- Create repositories
- Add files
- Edit files
- Make commits
- Create branches
- Merge branches
- Generate conflicts
- Reset repository state
- Experiment with rebase
- Experiment with reset
- Experiment with reflog
- Experiment with cherry-pick

This can become useful even for experienced developers.

---

# Suggested Technical Architecture

```text
Frontend
Next.js / React
       │
       ├── Lesson Engine
       ├── Code Editor
       ├── Terminal UI
       ├── Git Command Parser
       ├── Git Graph Visualizer
       └── Challenge Validator
       │
       ▼
Virtual Git Engine
       │
       ├── Working Tree
       ├── Staging / Index
       ├── Commits
       ├── Branches
       ├── HEAD
       ├── Tags
       ├── Remotes
       └── Merge / Conflict Engine
       │
       ▼
Backend
       │
       ├── Authentication
       ├── Course Content
       ├── User Progress
       ├── XP / Achievements
       └── Challenge Progress
```

---

# Recommended Frontend Stack

Possible stack:

- **Next.js**
- **React**
- **TypeScript**
- **Tailwind CSS**
- **Monaco Editor** for editing project files
- **xterm.js** for the terminal interface
- **SVG / D3 / React Flow** for Git graph visualization

---

# Git Simulation Engine

For the first version, build a client-side Git state engine.

Possible state model:

```ts
type Repository = {
  files: FileState[];
  stagingArea: StagedFile[];
  commits: Commit[];
  branches: Branch[];
  currentBranch: string;
  head: string;
  tags: Tag[];
  remotes: Remote[];
};
```

Each command should transform repository state.

Example:

```text
User command
    ↓
Command parser
    ↓
Command validator
    ↓
Git state engine
    ↓
Repository state changes
    ↓
Terminal output
    ↓
Git graph updates
    ↓
Challenge validation
```

---

# Real Git Sandbox — Later Phase

After the simulator is stable, an advanced mode could run actual Git.

Possible environments:

- Disposable containers
- Sandboxed Linux environments
- WebAssembly
- Browser-based file systems

This should be introduced later because server-side arbitrary command execution adds significant security and infrastructure complexity.

---

# MVP Scope

The first release should remain small.

## MVP Lessons

Create approximately **15–20 lessons** covering:

### Git Basics

```bash
git init
git status
git add
git commit
git log
git diff
```

### Branches

```bash
git branch
git switch
git merge
```

### Conflicts

- Create a conflict
- Understand conflict markers
- Resolve the conflict
- Complete the merge

### GitHub Concepts

```bash
git clone
git push
git pull
git fetch
```

### Undoing Changes

```bash
git restore
git reset
git revert
```

---

# MVP Features

The first version should include:

- Interactive lessons
- Virtual terminal
- Git command parser
- Virtual repository engine
- File browser
- File editor
- Git graph
- Challenge validation
- Hints
- Progress tracking
- Reset lesson button
- Free Git playground

---

# Features to Avoid in Version 1

Do not initially build:

- Full Linux shell
- Real cloud development environments
- Full GitHub integration
- Multiplayer collaboration
- AI tutor
- Complex gamification
- Hundreds of lessons
- CI/CD execution
- Real production repositories

Focus first on making the Git interaction and visualization excellent.

---

# Possible Development Phases

## Phase 1 — Git Engine

Build:

- Repository state model
- Command parser
- `git init`
- `git status`
- `git add`
- `git commit`
- `git log`

Goal:

A user can create a repository and make commits completely in the browser.

---

## Phase 2 — Visual Git Graph

Build:

- Commit nodes
- Branch labels
- HEAD indicator
- Parent relationships
- Branch creation
- Branch switching

Goal:

Every command is visually understandable.

---

## Phase 3 — Lesson System

Build:

- Lesson definitions
- Objectives
- Commands
- Validation
- Hints
- Completion state

Example lesson structure:

```json
{
  "title": "Your First Commit",
  "goal": "Create your first Git commit",
  "steps": [
    "Initialize the repository",
    "Stage README.md",
    "Create a commit"
  ]
}
```

---

## Phase 4 — Branches and Merge

Add:

```bash
git branch
git switch
git checkout
git merge
```

Then teach:

- Parallel history
- Fast-forward merges
- Merge commits

---

## Phase 5 — Merge Conflicts

Create realistic conflict scenarios.

Teach users to:

- Recognize conflicts
- Read conflict markers
- Edit files
- Stage resolved files
- Complete the merge

---

## Phase 6 — GitHub Simulation

Create a virtual remote repository.

Support:

```bash
git clone
git fetch
git pull
git push
```

Add simulated teammates and pull requests.

---

## Phase 7 — Advanced Git

Add:

```bash
git stash
git reset
git revert
git reflog
git rebase
git cherry-pick
git bisect
```

Create advanced troubleshooting missions.

---

# Example Advanced Mission

Scenario:

A developer accidentally removed an important commit.

Current history:

```text
● Fix navigation
│
● Update API
│
● Refactor authentication
```

The important commit no longer appears in the normal log.

Objective:

> Recover the lost commit.

Learner may need:

```bash
git reflog
```

followed by recovery commands.

---

# Key Product Principle

The strongest differentiator should be:

> **Every Git command produces an immediate visual explanation.**

Users should not only learn which command to type.

They should understand:

- What changed
- Why it changed
- Where HEAD moved
- Which commit belongs to which branch
- What is staged
- What is uncommitted
- What exists locally
- What exists remotely

That understanding is what turns Git commands into real Git knowledge.

---

# Product Positioning

The product should not position itself as another Git tutorial.

Instead:

> **An interactive Git laboratory where developers learn Git by actually using it.**

The experience should make complicated Git ideas safe to experiment with, easy to visualize, and quick to understand.
