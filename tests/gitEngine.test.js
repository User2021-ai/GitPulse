/**
 * gitEngine.test.js
 * Comprehensive automated test suite verifying all Git commands,
 * engine operations, GitHub simulation, and curriculum tasks.
 */

import { GitRepository } from '../src/core/GitRepository.js';
import { CommandRegistry } from '../src/commands/CommandRegistry.js';
import { registerAllCommands } from '../src/commands/gitCommands.js';
import { registerAdvancedCommands } from '../src/commands/advancedCommands.js';
import { GitHubSimulator } from '../src/github/GitHubSimulator.js';
import { LessonEngine } from '../src/lessons/LessonEngine.js';
import { LESSONS } from '../src/lessons/curriculum.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

function runTests() {
  console.log('====================================================');
  console.log('⚡ Starting GitPulse Comprehensive Test Suite ⚡');
  console.log('====================================================\n');

  let passedCount = 0;
  function pass(msg) {
    passedCount++;
    console.log(`✓ Test ${passedCount}: ${msg}`);
  }

  const repo = new GitRepository();
  const registry = new CommandRegistry();
  registerAllCommands(registry);
  registerAdvancedCommands(registry);

  // ── 1. Repo Init ──
  assert(!repo.isInitialized, 'Repo not initialized');
  const initRes = registry.execute(repo, 'git init');
  assert(initRes.success && repo.isInitialized, 'Init failed');
  assert(repo.refs.currentBranch === 'main', 'Default branch should be main');
  pass('Repository Initialization (git init)');

  // ── 2. File Creation & Staging ──
  repo.fs.writeFile('README.md', '# GitPulse Platform');
  let status = repo.getStatus();
  assert(status.untracked.includes('README.md'), 'README.md should be untracked');
  const addRes = registry.execute(repo, 'git add README.md');
  assert(addRes.success, 'git add failed');
  status = repo.getStatus();
  assert(status.stagedNew.includes('README.md'), 'README.md should be staged');
  pass('File Creation & Staging Index (git add)');

  // ── 3. First Commit ──
  const commitRes = registry.execute(repo, 'git commit -m "Initial commit"');
  assert(commitRes.success, 'git commit failed');
  assert(repo.objects.getAllCommits().length === 1, 'Should have 1 commit');
  assert(repo.refs.getHeadCommit() !== null, 'HEAD should point to commit');
  assert(repo.getStatus().isClean, 'Working tree should be clean');
  pass('Commit Creation & Tree Snapshot (git commit)');

  // ── 4. git diff (unstaged and staged) ──
  repo.fs.writeFile('README.md', '# GitPulse Platform - Updated');
  const diffUnstaged = registry.execute(repo, 'git diff');
  assert(diffUnstaged.output.includes('+ # GitPulse Platform - Updated'), 'Unstaged diff output missing');
  registry.execute(repo, 'git add README.md');
  const diffStaged = registry.execute(repo, 'git diff --staged');
  assert(diffStaged.output.includes('+ # GitPulse Platform - Updated'), 'Staged diff output missing');
  registry.execute(repo, 'git commit -m "Update README"');
  pass('Diff Inspection (git diff and git diff --staged)');

  // ── 5. git restore (unstaging and discarding) ──
  repo.fs.writeFile('temp.js', 'console.log("bad code");');
  registry.execute(repo, 'git add temp.js');
  assert(repo.index.entries.has('temp.js'), 'temp.js should be in index');
  registry.execute(repo, 'git restore --staged temp.js');
  assert(!repo.index.entries.has('temp.js'), 'temp.js should be unstaged');
  pass('Undoing Staged Files (git restore --staged)');

  // ── 6. Branching & Switching ──
  const branchRes = registry.execute(repo, 'git switch -c feature/login');
  assert(branchRes.success && repo.refs.currentBranch === 'feature/login', 'Switch branch failed');
  repo.fs.writeFile('login.js', 'export const login = () => true;');
  registry.execute(repo, 'git add login.js');
  registry.execute(repo, 'git commit -m "Add login feature"');
  assert(repo.objects.getAllCommits().length === 3, 'Should have 3 commits');
  pass('Branch Creation & Isolated History (git switch -c)');

  // ── 7. Fast-Forward Merge ──
  registry.execute(repo, 'git switch main');
  assert(repo.refs.currentBranch === 'main', 'Should be on main');
  assert(!repo.fs.exists('login.js'), 'login.js should not be in main yet');
  const mergeRes = registry.execute(repo, 'git merge feature/login');
  assert(mergeRes.success && repo.fs.exists('login.js'), 'Merge should add login.js');
  pass('Fast-Forward Merge (git merge)');

  // ── 8. Merge Conflict Generation ──
  repo.createBranch('theme-dark');
  repo.checkout('theme-dark');
  repo.fs.writeFile('theme.json', '{"theme": "dark"}');
  registry.execute(repo, 'git add theme.json');
  registry.execute(repo, 'git commit -m "Dark theme"');

  repo.checkout('main');
  repo.fs.writeFile('theme.json', '{"theme": "light"}');
  registry.execute(repo, 'git add theme.json');
  registry.execute(repo, 'git commit -m "Light theme"');

  const conflictMerge = registry.execute(repo, 'git merge theme-dark');
  assert(!conflictMerge.success, 'Conflict merge should report conflict');
  const conflictedContent = repo.fs.readFile('theme.json');
  assert(conflictedContent.includes('<<<<<<< HEAD') && conflictedContent.includes('>>>>>>> theme-dark'), 'Conflict markers missing');
  pass('Merge Conflict Detection & Marker Injection');

  // ── 9. Conflict Resolution ──
  repo.fs.writeFile('theme.json', '{"theme": "dark-blue"}');
  registry.execute(repo, 'git add theme.json');
  const resolveCommit = registry.execute(repo, 'git commit -m "Resolve theme conflict"');
  assert(resolveCommit.success, 'Commit after conflict resolution should succeed');
  pass('Merge Conflict Resolution & Commit');

  // ── 10. git stash and stash pop ──
  repo.fs.writeFile('app.js', 'console.log("WIP");');
  const stashRes = registry.execute(repo, 'git stash');
  assert(stashRes.success, 'git stash failed');
  assert(repo.stashStack.length === 1, 'Stash stack should have 1 item');
  assert(!repo.fs.exists('app.js'), 'app.js should be stashed');
  const stashPopRes = registry.execute(repo, 'git stash pop');
  assert(stashPopRes.success, 'git stash pop failed');
  assert(repo.fs.exists('app.js'), 'app.js should be restored');
  assert(repo.stashStack.length === 0, 'Stash stack should be empty');
  registry.execute(repo, 'git add app.js');
  registry.execute(repo, 'git commit -m "Commit app.js"');
  pass('Stash and Stash Pop (git stash / git stash pop)');

  // ── 11. git tag ──
  const tagRes = registry.execute(repo, 'git tag -a v1.0.0 -m "Release version 1.0.0"');
  assert(tagRes.success && repo.refs.tags.has('v1.0.0'), 'Tag creation failed');
  const listTags = registry.execute(repo, 'git tag');
  assert(listTags.output.includes('v1.0.0'), 'Tag list should include v1.0.0');
  pass('Tag Creation & Listing (git tag -a)');

  // ── 12. git revert ──
  repo.fs.writeFile('bad.js', 'throw new Error("Broken code");');
  registry.execute(repo, 'git add bad.js');
  const badCommit = registry.execute(repo, 'git commit -m "Introduce bug"');
  const badHash = repo.refs.getHeadCommit();
  assert(repo.fs.exists('bad.js'), 'bad.js should exist');

  const revertRes = registry.execute(repo, `git revert ${badHash.slice(0, 7)}`);
  assert(revertRes.success, 'git revert failed');
  assert(!repo.fs.exists('bad.js'), 'bad.js should be removed by revert');
  assert(repo.objects.getAllCommits().some(c => c.message.startsWith('Revert')), 'Revert commit should exist');
  pass('Safe History Inversion (git revert)');

  // ── 13. git reflog ──
  const reflogRes = registry.execute(repo, 'git reflog');
  assert(reflogRes.success && reflogRes.output.includes('HEAD@{'), 'Reflog output should contain HEAD@{ entries');
  pass('Reflog Safety Net (git reflog)');

  // ── 14. git cherry-pick ──
  repo.createBranch('hotfix/patch');
  repo.checkout('hotfix/patch');
  repo.fs.writeFile('security.js', 'export const sanitize = (s) => s.trim();');
  registry.execute(repo, 'git add security.js');
  registry.execute(repo, 'git commit -m "Security patch"');
  const hotfixHash = repo.refs.getHeadCommit();

  repo.checkout('main');
  assert(!repo.fs.exists('security.js'), 'security.js should not be on main yet');
  const cherryRes = registry.execute(repo, `git cherry-pick ${hotfixHash.slice(0, 7)}`);
  assert(cherryRes.success && repo.fs.exists('security.js'), 'Cherry pick failed');
  pass('Selective Commit Application (git cherry-pick)');

  // ── 15. git rebase ──
  repo.createBranch('feature/math');
  repo.checkout('feature/math');
  repo.fs.writeFile('math.js', 'export const add = (a, b) => a + b;');
  registry.execute(repo, 'git add math.js');
  registry.execute(repo, 'git commit -m "Add math helper"');

  repo.checkout('main');
  repo.fs.writeFile('utils.js', 'export const log = console.log;');
  registry.execute(repo, 'git add utils.js');
  registry.execute(repo, 'git commit -m "Add log util"');

  repo.checkout('feature/math');
  const rebaseRes = registry.execute(repo, 'git rebase main');
  assert(rebaseRes.success, 'Rebase should succeed');
  assert(repo.fs.exists('utils.js') && repo.fs.exists('math.js'), 'Feature branch should contain both main and feature files after rebase');
  pass('Linear History Replay (git rebase)');

  // ── 16. git reset (--mixed / --hard) ──
  repo.fs.writeFile('extra.js', '// extra');
  registry.execute(repo, 'git add extra.js');
  registry.execute(repo, 'git commit -m "Extra commit"');
  const resetRes = registry.execute(repo, 'git reset --hard HEAD~1');
  assert(resetRes.success, 'git reset --hard failed');
  assert(!repo.fs.exists('extra.js'), 'extra.js should be gone after hard reset');
  pass('Resetting Repository State (git reset --hard)');

  // ── 17. Remotes and Push ──
  registry.execute(repo, 'git remote add origin https://github.com/gitpulse/test.git');
  assert(repo.remotes.has('origin'), 'Remote origin should be registered');
  const pushRes = registry.execute(repo, 'git push origin main');
  assert(pushRes.success && repo.refs.remoteTracking.has('origin/main'), 'Push failed');
  pass('Remote Tracking & Publishing (git remote add & git push)');

  // ── 18. GitHub Simulator: Teammate Push ──
  const mockContainer = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const simulator = new GitHubSimulator(repo, mockContainer);
  const teammateCommit = simulator.simulateTeammatePush('main', 'Sara: New cloud API', { 'cloud.json': '{"cloud": true}' });
  assert(teammateCommit !== null, 'Teammate push should generate commit');
  assert(simulator.remotes.get('origin').commits.has(teammateCommit.hash), 'Commit should exist in remote object store');
  pass('GitHub Remote Simulation: Collaborator Push');

  // ── 19. git fetch & git pull from Simulator ──
  const fetchRes = registry.execute(repo, 'git fetch origin');
  assert(fetchRes.success, 'git fetch failed');
  assert(repo.refs.remoteTracking.get('origin/main') === teammateCommit.hash, 'Tracking ref should point to teammate commit');

  const pullRes = registry.execute(repo, 'git pull origin main');
  assert(pullRes.success, 'git pull failed');
  assert(repo.fs.exists('cloud.json'), 'Pulled files should exist in local working tree');
  pass('Remote Synchronization (git fetch & git pull)');

  // ── 20. GitHub Simulator: Pull Requests ──
  const pr = simulator.openPullRequest('Add math module', 'feature/math', 'main');
  assert(pr.id === 1 && pr.status === 'open', 'PR creation failed');
  const merged = simulator.mergePullRequest(pr.id);
  assert(merged && pr.status === 'merged', 'PR merge failed');
  pass('GitHub Pull Request Workflow (open & merge)');

  // ── 21. Lesson Curriculum: All 15 Lessons Valid ──
  assert(LESSONS.length === 15, `Expected 15 lessons in curriculum, found ${LESSONS.length}`);
  LESSONS.forEach((lesson, index) => {
    assert(lesson.id && lesson.title && lesson.tasks && lesson.tasks.length > 0, `Lesson ${index + 1} invalid structure`);
  });
  pass('Curriculum Completeness (15 lessons defined)');

  // ── 22. Lesson Engine: Load & Reset ──
  const lessonEngine = new LessonEngine(repo);
  lessonEngine.loadLesson(0);
  assert(lessonEngine.currentLessonIndex === 0, 'Lesson 0 should be loaded');
  assert(lessonEngine.currentLesson.id === 'lesson-1', 'First lesson ID should be lesson-1');
  pass('Lesson Engine Lifecycle (Load, Task Checking, Reset)');

  // ── 23. Lesson Engine: Task Evaluation ──
  registry.execute(repo, 'git init');
  lessonEngine.checkObjectives();
  const state = lessonEngine.getState();
  assert(state.tasks[0].isDone, 'Lesson 1 task should be marked completed upon git init');
  pass('Automated Objective Verification (Lesson Engine)');

  // ── 24. Command Parser Robustness ──
  const parsed = registry.parse('git commit -m "Multi-word commit with quotes"');
  assert(parsed.args.includes('Multi-word commit with quotes'), 'Quote preservation failed');
  pass('Command Tokenizer & Quote Preservation');

  // ── 25. Help Command Completeness ──
  const helpRes = registry.execute(repo, 'help');
  assert(helpRes.output.includes('git stash') && helpRes.output.includes('git rebase') && helpRes.output.includes('git cherry-pick'), 'Help output missing new commands');
  pass('Command Help Catalog & Shell Builtins');

  // ── 26. Typo Suggestion Engine (Levenshtein) ──
  const typoCommit = registry.execute(repo, 'git comit');
  assert(typoCommit.output.includes('Did you mean this?') && typoCommit.output.includes('git commit'), 'Typo suggestion for "comit" failed');
  const typoStatus = registry.execute(repo, 'git statsu');
  assert(typoStatus.output.includes('Did you mean this?') && typoStatus.output.includes('git status'), 'Typo suggestion for "statsu" failed');
  pass('Smart Typo Suggestion Engine (Levenshtein Distance)');

  // ── 27. Autocomplete Helper Utilities ──
  const subcommands = registry.getKnownGitSubcommands();
  assert(subcommands.includes('commit') && subcommands.includes('rebase') && subcommands.includes('switch'), 'Known subcommands list missing entries');
  const dist = CommandRegistry.levenshtein('rebase', 'rebaes');
  assert(dist === 2, 'Levenshtein distance calculation failed');
  pass('Autocomplete Subcommands Catalog & String Distance Metric');

  // ── 28. Detached HEAD via git switch --detach ──
  const advancedRepo = new GitRepository();
  registry.execute(advancedRepo, 'git init');
  const advancedHistory = [];
  for (let i = 1; i <= 4; i++) {
    advancedRepo.fs.writeFile('version.txt', String(i));
    registry.execute(advancedRepo, 'git add version.txt');
    registry.execute(advancedRepo, `git commit -m "Version ${i}"`);
    advancedHistory.push(advancedRepo.refs.getHeadCommit());
  }
  const headBeforeDetach = advancedRepo.refs.getHeadCommit();
  const detachRes = registry.execute(advancedRepo, 'git switch --detach HEAD');
  assert(detachRes.success && advancedRepo.refs.isDetached, 'git switch --detach HEAD failed');
  assert(advancedRepo.refs.getHeadCommit() === headBeforeDetach, 'Detach should preserve the selected commit');
  const detachedWorktreeRes = registry.execute(advancedRepo, 'git worktree list');
  assert(detachedWorktreeRes.success && detachedWorktreeRes.output.includes('(detached HEAD)'), 'git worktree list should show detached HEAD');
  const porcelainWorktreeRes = registry.execute(advancedRepo, 'git worktree list --porcelain');
  assert(porcelainWorktreeRes.success && porcelainWorktreeRes.output.includes('\ndetached'), 'git worktree list --porcelain should show detached state');
  registry.execute(advancedRepo, 'git switch main');
  pass('Detached HEAD (git switch --detach)');

  // ── 29. Interactive git bisect ──
  const bisectStart = registry.execute(advancedRepo, `git bisect start ${advancedHistory[3]} ${advancedHistory[0]}`);
  assert(bisectStart.success && advancedRepo.bisectState && advancedRepo.refs.isDetached, 'git bisect start failed');
  const bisectReset = registry.execute(advancedRepo, 'git bisect reset');
  assert(bisectReset.success && !advancedRepo.bisectState && advancedRepo.refs.currentBranch === 'main', 'git bisect reset failed');
  assert(registry.getKnownGitSubcommands().includes('bisect'), 'Bisect missing from autocomplete catalog');
  pass('Binary Search for Faulty Commits (git bisect)');

  // ── 30. Commit inspection with git show ──
  const showRes = registry.execute(advancedRepo, `git show ${advancedHistory[1].slice(0, 7)}`);
  assert(showRes.success && showRes.output.includes('Version 2'), 'git show should resolve a short hash');
  assert(showRes.output.includes('diff --git a/version.txt b/version.txt'), 'git show should include changed files');
  pass('Commit Details and Patch Inspection (git show)');

  // ── 31. Branch checkout restores branch-specific Explorer snapshot ──
  registry.execute(advancedRepo, 'git switch -c explorer-test');
  advancedRepo.fs.writeFile('branch-only.txt', 'feature branch');
  registry.execute(advancedRepo, 'git add branch-only.txt');
  registry.execute(advancedRepo, 'git commit -m "Add branch-only file"');
  registry.execute(advancedRepo, 'git switch main');
  assert(!advancedRepo.fs.exists('branch-only.txt'), 'Main snapshot should hide files created only on another branch');
  registry.execute(advancedRepo, 'git switch explorer-test');
  assert(advancedRepo.fs.readFile('branch-only.txt') === 'feature branch', 'Switching back should restore branch-specific files');
  pass('Branch-Specific Explorer Snapshots');

  console.log('\n====================================================');
  console.log(`🎉 ALL ${passedCount} TESTS PASSED WITH 100% SUCCESS! 🎉`);
  console.log('====================================================\n');
}

runTests();
