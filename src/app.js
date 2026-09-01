/**
 * app.js
 * Main bootstrap script orchestrating all SOLID components:
 * GitRepository, CommandRegistry, TerminalController, EditorView, GitGraphVisualizer, LessonEngine.
 *
 * Brand: GitPulse — Interactive Git & GitHub Learning Platform
 */import { GitRepository } from './core/GitRepository.js';
import { CommandRegistry } from './commands/CommandRegistry.js';
// Keep the command catalog versioned so browsers do not reuse an older engine
// after a static deployment adds or changes terminal commands.
import { registerAllCommands } from './commands/gitCommands.js?v=worktree-1';
import { registerAdvancedCommands } from './commands/advancedCommands.js';
// Version the graph module so static hosts cannot leave browsers on a stale
// visualizer after interaction controls are deployed.
import { GitGraphVisualizer } from './visualizer/GitGraphVisualizer.js?v=graph-nav-5';
import { LessonEngine } from './lessons/LessonEngine.js';
import { TerminalController } from './terminal/TerminalController.js';
import { EditorView } from './ui/EditorView.js';
import { GitHubSimulator } from './github/GitHubSimulator.js';
import { GitGuideModal } from './ui/GitGuideModal.js';

class App {
  constructor() {
    // Academy and Sandbox each get their OWN GitRepository instance so
    // navigating between them (directly, or via any reference page in
    // between) never resets or loses the other one's commits/graph.
    // this.repo always points at whichever instance is currently active;
    // it gets swapped (along with terminal/editorView/githubSimulator's
    // own .repo references) whenever the mode changes.
    this.academyRepo = new GitRepository();
    this.sandboxRepo = new GitRepository();
    this.repo = this.academyRepo;
    this.registry = new CommandRegistry();
    this.currentMode = 'academy';
    this.sandboxSeeded = false;
    registerAllCommands(this.registry);
    registerAdvancedCommands(this.registry);

    this.initVisualizer();
    this.initGitHubSimulator();
    this.initTerminal();
    this.initEditor();
    this.initLessonEngine();
    this.initGuideModal();
    this.initNavigation();
    this.initResizablePanes();
    this.initResetModal();
    this.initQuickChips();
    this.initRightPaneTabs();
    this.initGraphExamples();

    // Subscribe to repository changes to re-render UI & graph. Each repo
    // notifies independently, but we only re-render when the repo that
    // changed is the one currently on screen.
    this.academyRepo.subscribe((repo, changeType) => {
      if (this.repo === this.academyRepo) this.handleRepoChange(changeType);
    });
    this.sandboxRepo.subscribe((repo, changeType) => {
      if (this.repo === this.sandboxRepo) this.handleRepoChange(changeType);
    });

    // Load initial lesson (always operates on academyRepo)
    this.lessonEngine.loadLesson(0);
  }

  initVisualizer() {
    const container = document.getElementById('graph-container');
    this.visualizer = new GitGraphVisualizer(container);
  }

  initGitHubSimulator() {
    const container = document.getElementById('github-container');
    // One simulator per repo (it attaches itself to repo.simulator for
    // push/fetch interception), sharing the same DOM container — only the
    // active one's render() is ever called.
    this.academyGithubSim = new GitHubSimulator(this.academyRepo, container);
    this.sandboxGithubSim = new GitHubSimulator(this.sandboxRepo, container);
    this.githubSimulator = this.academyGithubSim;
  }

  initGuideModal() {
    this.guideModal = new GitGuideModal();
  }

  initRightPaneTabs() {
    const graphTabBtn = document.getElementById('tab-graph-btn');
    const ghTabBtn = document.getElementById('tab-github-btn');
    const graphView = document.getElementById('graph-view-wrapper');
    const ghView = document.getElementById('github-view-wrapper');

    if (!graphTabBtn || !ghTabBtn) return;

    graphTabBtn.addEventListener('click', () => {
      graphTabBtn.classList.add('active');
      ghTabBtn.classList.remove('active');
      graphView.style.display = 'block';
      ghView.style.display = 'none';
    });

    ghTabBtn.addEventListener('click', () => {
      ghTabBtn.classList.add('active');
      graphTabBtn.classList.remove('active');
      graphView.style.display = 'none';
      ghView.style.display = 'block';
      this.githubSimulator.render();
    });
  }

  initGraphExamples() {
    const select = document.getElementById('graph-example-select');
    const loadBtn = document.getElementById('load-graph-example-btn');
    const description = document.getElementById('graph-example-description');
    if (!select || !loadBtn) return;

    const examples = {
      linear: {
        description: 'Three commits on main. Click each node to inspect its snapshot and parents.',
        instruction: 'Try: git log --oneline --graph, then add and commit one more file.',
        build: (repo, commit) => {
          commit('README.md', '# Pulse Notes', 'Start project');
          commit('src/app.js', 'console.log("GitPulse");', 'Add app entrypoint');
          commit('styles.css', 'body { color: #eef; }', 'Polish interface');
        }
      },
      branch: {
        description: 'An unfinished feature branch diverges from main. Branch badges reveal both tips.',
        instruction: 'Try: git switch feature/search, make a commit, then git switch main.',
        build: (repo, commit) => {
          commit('README.md', '# Search App', 'Initial project');
          repo.createBranch('feature/search');
          commit('app.js', 'export const boot = true;', 'Prepare application shell');
          repo.checkout('feature/search');
          commit('search.js', 'export const search = query => query;', 'Build search feature');
        }
      },
      merge: {
        description: 'Two lines of work join in a real two-parent merge commit—the classic graph diamond.',
        instruction: 'Click the merge node and use its parent buttons to explore both histories.',
        build: (repo, commit) => {
          commit('README.md', '# Storefront', 'Create storefront');
          repo.createBranch('feature/cart');
          commit('analytics.js', 'export const track = () => {};', 'Add analytics on main');
          repo.checkout('feature/cart');
          commit('cart.js', 'export const cart = [];', 'Add shopping cart');
          repo.checkout('main');
          repo.merge('feature/cart');
        }
      },
      release: {
        description: 'A release tag and origin/main badge show how local history relates to published work.',
        instruction: 'Try: git tag, git branch -a, or create a release branch from this point.',
        build: (repo, commit) => {
          commit('README.md', '# Launch Kit', 'Initial import');
          commit('api.js', 'export const version = "1.0";', 'Ship public API');
          repo.tag('v1.0.0', 'First stable release');
          commit('CHANGELOG.md', '# Next\n- Work in progress', 'Open next development cycle');
          repo.remotes.set('origin', 'https://github.com/example/launch-kit.git');
          repo.refs.remoteTracking.set('origin/main', repo.refs.getHeadCommit());
        }
      },
      team: {
        description: 'Parallel UI and API branches model a busy team repository before integration.',
        instruction: 'Choose a branch with git switch, inspect its files, then merge it into main.',
        build: (repo, commit) => {
          commit('README.md', '# Team Dashboard', 'Bootstrap dashboard');
          repo.createBranch('feature/ui');
          repo.createBranch('feature/api');
          commit('docs.md', '# Architecture', 'Document architecture');
          repo.checkout('feature/ui');
          commit('ui.js', 'export const theme = "pulse";', 'Design dashboard UI');
          repo.checkout('feature/api');
          commit('api.js', 'export const endpoint = "/metrics";', 'Connect metrics API');
          repo.checkout('main');
        }
      }
    };

    select.addEventListener('change', () => {
      description.textContent = examples[select.value]?.description || 'Load a ready-made history, then inspect and change it.';
    });

    loadBtn.addEventListener('click', () => {
      const example = examples[select.value];
      if (!example) {
        description.textContent = 'Choose one of the five examples first.';
        select.focus();
        return;
      }

      // Examples intentionally replace only the dedicated Sandbox repository.
      this.sandboxRepo.resetAll();
      this.sandboxRepo.init('main');
      const commit = (path, content, message) => {
        this.sandboxRepo.fs.writeFile(path, content);
        this.sandboxRepo.stageFile(path);
        this.sandboxRepo.commit(message);
      };
      example.build(this.sandboxRepo, commit);
      this.sandboxSeeded = true;
      this.visualizer.deselectCommit();
      this.terminal.appendLine(`\x1b[32mLoaded graph example: ${select.options[select.selectedIndex].text}\x1b[0m`);
      this.terminal.appendLine(`\x1b[36m${example.instruction}\x1b[0m`);
      this.handleRepoChange('example');
    });
  }

  initTerminal() {
    const outputEl = document.getElementById('terminal-output');
    const inputEl = document.getElementById('terminal-input');
    this.terminal = new TerminalController({ outputEl, inputEl }, this.registry, this.repo);

    document.getElementById('clear-term-btn').addEventListener('click', () => {
      outputEl.innerHTML = '';
    });
  }

  initEditor() {
    this.editorView = new EditorView({
      fileListEl: document.getElementById('file-tree-list'),
      tabsContainerEl: document.getElementById('editor-tabs'),
      editorTextarea: document.getElementById('code-textarea'),
      saveBtn: document.getElementById('save-file-btn'),
      newFileBtn: document.getElementById('new-file-btn'),
      editorStatusEl: document.getElementById('editor-status')
    }, this.repo);
  }

  initLessonEngine() {
    // Always bound to academyRepo specifically (not the this.repo pointer,
    // which moves between Academy/Sandbox) — lessons only ever act on the
    // Academy repo, regardless of which mode is currently on screen.
    this.lessonEngine = new LessonEngine(this.academyRepo);
    this.lessonSelectEl = document.getElementById('lesson-select');

    // Populate lesson dropdown
    this.lessonSelectEl.innerHTML = '';
    this.lessonEngine.lessons.forEach((l, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = `${idx + 1}. ${l.title.replace(/^\d+\.\s*/, '')}`;
      this.lessonSelectEl.appendChild(opt);
    });

    this.lessonSelectEl.addEventListener('change', (e) => {
      const idx = parseInt(e.target.value, 10);
      this.lessonEngine.loadLesson(idx);
    });

    // Subscribe to lesson progress
    this.lessonEngine.subscribe((state) => {
      this.renderLesson(state);
    });

    // Hint button
    document.getElementById('hint-btn').addEventListener('click', () => {
      this.lessonEngine.revealNextHint();
    });

    // Modal next lesson button
    document.getElementById('modal-next-btn').addEventListener('click', () => {
      document.getElementById('success-modal').classList.remove('open');
      this.lessonEngine.nextLesson();
    });
  }

  initResetModal() {
    const resetBtn = document.getElementById('reset-lesson-btn');
    const resetModal = document.getElementById('reset-confirm-modal');
    const cancelBtn = document.getElementById('cancel-reset-btn');
    const confirmBtn = document.getElementById('confirm-reset-btn');

    if (!resetBtn || !resetModal) return;

    resetBtn.addEventListener('click', () => {
      resetModal.classList.add('open');
    });

    cancelBtn?.addEventListener('click', () => {
      resetModal.classList.remove('open');
    });

    resetModal.addEventListener('click', (e) => {
      if (e.target === resetModal) resetModal.classList.remove('open');
    });

    confirmBtn?.addEventListener('click', () => {
      resetModal.classList.remove('open');

      if (this.currentMode === 'sandbox') {
        // Reset the sandbox repo/graph back to its own blank starting point —
        // NOT to whatever Academy lesson happens to be loaded underneath.
        this.repo.resetAll();
        this.repo.init('main');
        this.repo.fs.writeFile('index.js', '// Welcome to the GitPulse Free Sandbox!\n// Experiment with any Git command below.\n\nconsole.log("Hello, Git!");');
        this.repo.fs.writeFile('README.md', '# My Project\n\nA sandbox repository to experiment with Git.\n');
        const outputEl = document.getElementById('terminal-output');
        if (outputEl) outputEl.innerHTML = '';
        this.terminal.appendLine('\x1b[33m↺ Sandbox has been reset.\x1b[0m');
        this.terminal.appendLine('\x1b[32m⚡ GitPulse Free Sandbox ready — experiment freely!\x1b[0m');
        this.handleRepoChange('sandbox');
      } else {
        this.lessonEngine.resetProgressAndXP();
        this.terminal.appendLine('\x1b[33m↺ Lesson state and XP have been reset to 0 XP.\x1b[0m');
        this.handleRepoChange('reset');
      }
    });
  }

  initResizablePanes() {
    const grid = document.getElementById('workspace-grid');
    const resizerLeft = document.getElementById('resizer-left');
    const resizerRight = document.getElementById('resizer-right');

    let isDraggingLeft = false;
    let isDraggingRight = false;

    if (resizerLeft) {
      resizerLeft.addEventListener('mousedown', (e) => {
        isDraggingLeft = true;
        resizerLeft.classList.add('dragging');
        document.body.classList.add('is-resizing');
        e.preventDefault();
      });
    }

    if (resizerRight) {
      resizerRight.addEventListener('mousedown', (e) => {
        isDraggingRight = true;
        resizerRight.classList.add('dragging');
        document.body.classList.add('is-resizing');
        e.preventDefault();
      });
    }

    document.addEventListener('mousemove', (e) => {
      if (!grid) return;
      if (isDraggingLeft) {
        const gridRect = grid.getBoundingClientRect();
        const newWidth = Math.max(220, Math.min(500, e.clientX - gridRect.left));
        grid.style.setProperty('--lesson-pane-w', `${newWidth}px`);
        try { localStorage.setItem('gitpulse_lesson_w', `${newWidth}px`); } catch (err) {}
      } else if (isDraggingRight) {
        const gridRect = grid.getBoundingClientRect();
        const maxWidth = Math.max(260, gridRect.width - 360);
        const newWidth = Math.max(260, Math.min(maxWidth, gridRect.right - e.clientX));
        grid.style.setProperty('--graph-pane-w', `${newWidth}px`);
        try { localStorage.setItem('gitpulse_graph_w', `${newWidth}px`); } catch (err) {}
      }
    });

    document.addEventListener('mouseup', () => {
      if (isDraggingLeft || isDraggingRight) {
        isDraggingLeft = false;
        isDraggingRight = false;
        resizerLeft?.classList.remove('dragging');
        resizerRight?.classList.remove('dragging');
        document.body.classList.remove('is-resizing');
      }
    });

    // Restore saved widths
    try {
      const savedLessonW = localStorage.getItem('gitpulse_lesson_w');
      const savedGraphW = localStorage.getItem('gitpulse_graph_w');
      if (savedLessonW) grid.style.setProperty('--lesson-pane-w', savedLessonW);
      if (savedGraphW) grid.style.setProperty('--graph-pane-w', savedGraphW);
    } catch (e) {}
  }

  initNavigation() {
    const academyBtn = document.getElementById('mode-academy-btn');
    const sandboxBtn = document.getElementById('mode-sandbox-btn');
    const examplesBtn = document.getElementById('mode-examples-btn');
    const guideBtn = document.getElementById('nav-guide-btn');
    const lessonPane = document.getElementById('lesson-pane');
    const grid = document.getElementById('workspace-grid');
    const guideView = document.getElementById('guide-fullpage-view');
    const cheatViewEl = document.getElementById('cheatsheet-fullpage-view');
    const glossaryViewEl = document.getElementById('glossary-fullpage-view');

    academyBtn.addEventListener('click', () => {
      this.currentMode = 'academy';
      academyBtn.classList.add('active');
      sandboxBtn.classList.remove('active');
      examplesBtn?.classList.remove('active');
      guideBtn?.classList.remove('active');
      document.getElementById('nav-cheatsheet-btn')?.classList.remove('active');
      document.getElementById('nav-glossary-btn')?.classList.remove('active');

      if (guideView) guideView.style.display = 'none';
      if (cheatViewEl) cheatViewEl.style.display = 'none';
      if (glossaryViewEl) glossaryViewEl.style.display = 'none';
      const graphExamples = document.getElementById('graph-examples');
      if (graphExamples) graphExamples.style.display = 'none';
      if (grid) {
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = ''; // restore CSS variable-based template
        grid.classList.remove('sandbox-mode');
      }
      if (lessonPane) {
        lessonPane.style.display = 'flex';
        lessonPane.style.visibility = '';
        lessonPane.style.width = '';
        lessonPane.style.overflow = '';
      }
      const rLeft = document.getElementById('resizer-left');
      if (rLeft) { rLeft.style.display = ''; rLeft.style.visibility = ''; }

      // academyRepo is a dedicated instance that only Academy ever writes
      // to, so it always still holds whatever state the lesson was left
      // in — just point the shared UI components back at it and re-render.
      this.repo = this.academyRepo;
      this.terminal.repo = this.academyRepo;
      this.editorView.repo = this.academyRepo;
      this.githubSimulator = this.academyGithubSim;
      this.handleRepoChange('nav');
    });

    sandboxBtn.addEventListener('click', () => {
      this.currentMode = 'sandbox';
      sandboxBtn.classList.add('active');
      academyBtn.classList.remove('active');
      examplesBtn?.classList.remove('active');
      guideBtn?.classList.remove('active');
      document.getElementById('nav-cheatsheet-btn')?.classList.remove('active');
      document.getElementById('nav-glossary-btn')?.classList.remove('active');

      if (guideView) guideView.style.display = 'none';
      if (cheatViewEl) cheatViewEl.style.display = 'none';
      if (glossaryViewEl) glossaryViewEl.style.display = 'none';
      const graphExamples = document.getElementById('graph-examples');
      if (graphExamples) graphExamples.style.display = 'grid';
      if (grid) {
        grid.style.display = 'grid';
        // Switch to 2-column balanced layout for sandbox (no lesson pane)
        grid.style.gridTemplateColumns = `0px 0px minmax(400px, 1.1fr) 5px minmax(360px, 1fr)`;
        grid.classList.add('sandbox-mode');
      }
      if (lessonPane) {
        // visibility (not display:none) so it stays a zero-width grid item —
        // display:none would remove it from grid auto-placement and shift
        // every later column left, collapsing the editor/terminal pane.
        lessonPane.style.visibility = 'hidden';
        lessonPane.style.width = '0';
        lessonPane.style.overflow = 'hidden';
      }
      // Resizer-left hidden in sandbox (visibility, same reason as above)
      const rLeft = document.getElementById('resizer-left');
      if (rLeft) rLeft.style.visibility = 'hidden';

      this.repo = this.sandboxRepo;
      this.terminal.repo = this.sandboxRepo;
      this.editorView.repo = this.sandboxRepo;
      this.githubSimulator = this.sandboxGithubSim;

      // sandboxRepo is its own dedicated instance, so it keeps whatever
      // you left it in — only seed it with starter files the very first
      // time Sandbox is ever entered this session.
      if (!this.sandboxSeeded) {
        this.repo.resetAll();
        this.repo.init('main');
        this.repo.fs.writeFile('index.js', '// Welcome to the GitPulse Free Sandbox!\n// Experiment with any Git command below.\n\nconsole.log("Hello, Git!");');
        this.repo.fs.writeFile('README.md', '# My Project\n\nA sandbox repository to experiment with Git.\n');
        this.terminal.appendLine('\x1b[32m⚡ GitPulse Free Sandbox ready — experiment freely!\x1b[0m');
        this.terminal.appendLine('\x1b[36mTip: Start with `git init` then `git add .` and `git commit -m "Init"`\x1b[0m');
        this.sandboxSeeded = true;
      }
      this.handleRepoChange('sandbox');
    });

    examplesBtn?.addEventListener('click', () => {
      sandboxBtn.click();
      sandboxBtn.classList.remove('active');
      examplesBtn.classList.add('active');

      const graphExamples = document.getElementById('graph-examples');
      grid?.classList.remove('graph-collapsed');
      document.getElementById('toggle-graph-btn')?.classList.add('active');
      document.getElementById('tab-graph-btn')?.click();
      graphExamples?.classList.remove('examples-attention');
      requestAnimationFrame(() => {
        graphExamples?.classList.add('examples-attention');
        graphExamples?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        document.getElementById('graph-example-select')?.focus();
      });
    });

    const glossaryBtn = document.getElementById('nav-glossary-btn');
    const glossaryView = document.getElementById('glossary-fullpage-view');
    const cheatsheetBtn = document.getElementById('nav-cheatsheet-btn');
    const cheatView = document.getElementById('cheatsheet-fullpage-view');

    guideBtn?.addEventListener('click', () => {
      this.currentMode = 'reference';
      guideBtn.classList.add('active');
      academyBtn.classList.remove('active');
      sandboxBtn.classList.remove('active');
      examplesBtn?.classList.remove('active');
      cheatsheetBtn?.classList.remove('active');
      glossaryBtn?.classList.remove('active');

      if (grid) grid.style.display = 'none';
      if (cheatView) cheatView.style.display = 'none';
      if (glossaryView) glossaryView.style.display = 'none';
      if (guideView) {
        guideView.style.display = 'flex';
        this.guideModal.render();
      }
    });

    cheatsheetBtn?.addEventListener('click', () => {
      this.currentMode = 'reference';
      cheatsheetBtn.classList.add('active');
      academyBtn.classList.remove('active');
      sandboxBtn.classList.remove('active');
      examplesBtn?.classList.remove('active');
      guideBtn?.classList.remove('active');
      glossaryBtn?.classList.remove('active');

      if (grid) grid.style.display = 'none';
      if (guideView) guideView.style.display = 'none';
      if (glossaryView) glossaryView.style.display = 'none';
      if (cheatView) cheatView.style.display = 'flex';
    });

    glossaryBtn?.addEventListener('click', () => {
      this.currentMode = 'reference';
      glossaryBtn.classList.add('active');
      academyBtn.classList.remove('active');
      sandboxBtn.classList.remove('active');
      examplesBtn?.classList.remove('active');
      guideBtn?.classList.remove('active');
      cheatsheetBtn?.classList.remove('active');

      if (grid) grid.style.display = 'none';
      if (guideView) guideView.style.display = 'none';
      if (cheatView) cheatView.style.display = 'none';
      if (glossaryView) glossaryView.style.display = 'flex';
    });

    // Glossary "← Back" button
    document.getElementById('glossary-back-btn')?.addEventListener('click', () => {
      academyBtn.click();
    });

    // Cheatsheet "Run" buttons — switch to sandbox and paste command
    document.querySelectorAll('.cs-run-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-cmd');
        // Switch to Academy view first (keeps repo context)
        academyBtn.click();
        const termInput = document.getElementById('terminal-input');
        if (termInput) {
          termInput.value = cmd;
          termInput.focus();
        }
      });
    });

    // Cheatsheet "← Back" button
    const cheatBackBtn = document.getElementById('cheatsheet-back-btn');
    cheatBackBtn?.addEventListener('click', () => {
      academyBtn.click();
    });
  }

  initQuickChips() {
    document.querySelectorAll('.quick-cmd-chip[data-cmd]').forEach(chip => {
      chip.addEventListener('click', () => {
        const cmd = chip.getAttribute('data-cmd');
        const inputEl = document.getElementById('terminal-input');
        inputEl.value = cmd;
        inputEl.focus();
      });
    });
  }

  handleRepoChange(changeType) {
    this.visualizer.render(this.repo);
    const headChanged = ['checkout', 'reset', 'merge', 'rebase', 'cherry-pick', 'revert', 'pull', 'bisect'].includes(changeType);
    this.editorView.render({ syncContent: headChanged });
    if (this.githubSimulator) this.githubSimulator.render();
    this.terminal.updatePrompt();
    this.updateFlowDiagram();

    if (this.lessonEngine && this.currentMode !== 'sandbox') {
      // lessonNewlyCompleted (not allDone) so the modal only pops the one
      // time completion actually happens — otherwise it re-fires on every
      // later re-render of an already-finished lesson (e.g. just tabbing
      // back into Academy from a reference page).
      const { lessonNewlyCompleted } = this.lessonEngine.checkObjectives();
      if (lessonNewlyCompleted && changeType !== 'init' && changeType !== 'reset') {
        const modal = document.getElementById('success-modal');
        const modalDesc = document.getElementById('modal-desc');
        const lesson = this.lessonEngine.currentLesson;
        modalDesc.innerHTML = `Great job! You completed <strong>"${lesson.title}"</strong> and earned <strong>+${lesson.xpReward} XP</strong>!`;
        modal.classList.add('open');
      }
    }
  }

  updateFlowDiagram() {
    const status = this.repo.getStatus();
    const stageWork = document.getElementById('flow-stage-work');
    const stageIndex = document.getElementById('flow-stage-index');
    const stageRepo = document.getElementById('flow-stage-repo');

    if (!stageWork || !stageIndex || !stageRepo) return;

    stageWork.classList.remove('active');
    stageIndex.classList.remove('active');
    stageRepo.classList.remove('active');

    if (status.initialized) {
      const hasUnstaged = (status.modifiedNotStaged && status.modifiedNotStaged.length > 0) || (status.untracked && status.untracked.length > 0);
      const hasStaged = (status.stagedNew && status.stagedNew.length > 0) || (status.stagedModified && status.stagedModified.length > 0);

      if (hasUnstaged) stageWork.classList.add('active');
      if (hasStaged) stageIndex.classList.add('active');
      if (!hasUnstaged && !hasStaged) stageRepo.classList.add('active');
    }
  }

  renderLesson(state) {
    const { lesson, tasks, currentLessonIndex, totalXP, revealedHintIndex } = state;

    this.lessonSelectEl.value = currentLessonIndex;
    document.getElementById('lesson-category').textContent = lesson.category;
    document.getElementById('lesson-title').textContent = lesson.title;
    document.getElementById('lesson-desc').textContent = lesson.description;
    document.getElementById('lesson-xp-tag').textContent = `+${lesson.xpReward} XP`;

    // Concept
    if (lesson.concept) {
      document.getElementById('concept-title').innerHTML = `<span>💡</span> ${lesson.concept.title}`;
      document.getElementById('concept-text').textContent = lesson.concept.text;
    }

    // Tasks list
    const taskListEl = document.getElementById('task-list');
    taskListEl.innerHTML = '';
    let doneCount = 0;

    tasks.forEach(t => {
      if (t.isDone) doneCount++;
      const li = document.createElement('li');
      li.className = `task-item ${t.isDone ? 'completed' : ''}`;
      li.innerHTML = `
        <div class="task-status-icon">${t.isDone ? '✓' : ''}</div>
        <span>${t.label}</span>
      `;
      taskListEl.appendChild(li);
    });

    // Progress Bar
    const percent = tasks.length > 0 ? (doneCount / tasks.length) * 100 : 0;
    document.getElementById('lesson-progress-bar').style.width = `${percent}%`;
    document.getElementById('lesson-progress-text').textContent = `${doneCount} / ${tasks.length} Completed`;

    // XP & Rank
    document.getElementById('nav-xp-text').textContent = `${totalXP} XP`;
    let rank = 'Novice';
    if (totalXP >= 500) rank = 'Git Master';
    else if (totalXP >= 300) rank = 'Practitioner';
    else if (totalXP >= 150) rank = 'Apprentice';
    document.getElementById('nav-rank-text').textContent = rank;

    // Hints
    const hints = lesson.hints || [];
    document.getElementById('hint-counter').textContent = `${revealedHintIndex + 1} / ${hints.length}`;
    const hintContainer = document.getElementById('hint-container');
    hintContainer.innerHTML = '';

    for (let i = 0; i <= revealedHintIndex && i < hints.length; i++) {
      const hintDiv = document.createElement('div');
      hintDiv.className = 'hint-body open';
      hintDiv.innerHTML = `<strong>Hint ${i + 1}:</strong> ${hints[i]}`;
      hintContainer.appendChild(hintDiv);
    }
  }
}

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.rasidApp = new App();
});
