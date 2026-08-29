/**
 * gitEngine.test.js
 * Automated unit test suite verifying SOLID Git Engine correctness.
 */

import { GitRepository } from '../src/core/GitRepository.js';
import { CommandRegistry } from '../src/commands/CommandRegistry.js';
import { registerAllCommands } from '../src/commands/gitCommands.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

function runTests() {
  console.log('--- Starting Git Engine Test Suite ---');

  // Test 1: Initialize Repository
  const repo = new GitRepository();
  const registry = new CommandRegistry();
  registerAllCommands(registry);

  assert(!repo.isInitialized, 'Repo should not be initialized initially');
  const initRes = registry.execute(repo, 'git init');
  assert(initRes.success, 'git init should succeed');
  assert(repo.isInitialized, 'Repo should now be initialized');
  assert(repo.refs.currentBranch === 'main', 'Default branch should be main');
  console.log('✓ Test 1 Passed: Repository Initialization');

  // Test 2: File Creation & Staging
  repo.fs.writeFile('README.md', '# Test Project');
  assert(repo.fs.exists('README.md'), 'File should exist in VirtualFS');
  
  let status = repo.getStatus();
  assert(status.untracked.includes('README.md'), 'README.md should be untracked');

  const addRes = registry.execute(repo, 'git add README.md');
  assert(addRes.success, 'git add should succeed');
  
  status = repo.getStatus();
  assert(status.stagedNew.includes('README.md'), 'README.md should be staged as new');
  console.log('✓ Test 2 Passed: VirtualFS and Staging Index');

  // Test 3: Commit
  const commitRes = registry.execute(repo, 'git commit -m "Initial commit"');
  assert(commitRes.success, 'git commit should succeed');
  assert(repo.objects.getAllCommits().length === 1, 'Should have 1 commit');
  assert(repo.refs.getHeadCommit() !== null, 'HEAD should point to commit');
  
  status = repo.getStatus();
  assert(status.isClean, 'Repository should be clean after commit');
  console.log('✓ Test 3 Passed: Commit and Tree Snapshot');

  // Test 4: Branching and Switching
  const branchRes = registry.execute(repo, 'git switch -c feature/auth');
  assert(branchRes.success, 'git switch -c should succeed');
  assert(repo.refs.currentBranch === 'feature/auth', 'Current branch should be feature/auth');
  
  repo.fs.writeFile('auth.js', 'export const login = () => true;');
  registry.execute(repo, 'git add .');
  registry.execute(repo, 'git commit -m "Add auth module"');
  assert(repo.objects.getAllCommits().length === 2, 'Should have 2 commits now');
  console.log('✓ Test 4 Passed: Branch Creation and Isolated History');

  // Test 5: Switching back & Fast-Forward Merge
  registry.execute(repo, 'git switch main');
  assert(repo.refs.currentBranch === 'main', 'Should be back on main');
  assert(!repo.fs.exists('auth.js'), 'auth.js should not be in main working tree yet');

  const mergeRes = registry.execute(repo, 'git merge feature/auth');
  assert(mergeRes.success, 'git merge should succeed');
  assert(repo.fs.exists('auth.js'), 'auth.js should now exist in main after merge');
  console.log('✓ Test 5 Passed: Branch Switching and Fast-Forward Merge');

  // Test 6: Remotes and Push
  registry.execute(repo, 'git remote add origin https://github.com/rasid/test.git');
  assert(repo.remotes.has('origin'), 'Remote origin should be registered');
  const pushRes = registry.execute(repo, 'git push origin main');
  assert(pushRes.success, 'git push should succeed');
  assert(repo.refs.remoteTracking.has('origin/main'), 'Remote tracking branch should be updated');
  console.log('✓ Test 6 Passed: Remotes and Simulated Push');

  console.log('--- All 6 Tests Passed Successfully! ---');
}

runTests();
