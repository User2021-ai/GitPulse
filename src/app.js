/**
 * app.js
 * Main bootstrap script orchestrating all SOLID components:
 * GitRepository, CommandRegistry, TerminalController, EditorView, GitGraphVisualizer, LessonEngine.
 *
 * Brand: GitPulse — Interactive Git & GitHub Learning Platform
 */

import { GitRepository } from './core/GitRepository.js';
import { CommandRegistry } from './commands/CommandRegistry.js';
import { registerAllCommands } from './commands/gitCommands.js';
import { GitGraphVisualizer } from './visualizer/GitGraphVisualizer.js';
import { LessonEngine } from './lessons/LessonEngine.js';
import { TerminalController } from './terminal/TerminalController.js';
import { EditorView } from './ui/EditorView.js';

class App {
  constructor() {
    this.repo = new GitRepository();
    this.registry = new CommandRegistry();
    registerAllCommands(this.registry);

    this.initVisualizer();
    this.initTerminal();
    this.initEditor();
    this.initLessonEngine();
    this.initNavigation();
    this.initQuickChips();

    // Subscribe to repository changes to re-render UI & graph
    this.repo.subscribe((repo, changeType) => {
      this.handleRepoChange(changeType);
    });

    // Load initial lesson
    this.lessonEngine.loadLesson(0);
  }

  initVisualizer() {
    const container = document.getElementById('graph-container');
    this.visualizer = new GitGraphVisualizer(container);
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
    this.lessonEngine = new LessonEngine(this.repo);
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

    // Reset lesson button
    document.getElementById('reset-lesson-btn').addEventListener('click', () => {
      if (confirm('Reset current lesson to starting state?')) {
        this.lessonEngine.resetCurrentLesson();
        this.terminal.appendLine('\x1b[33m↺ Lesson state has been reset.\x1b[0m');
      }
    });

    // Modal next lesson button
    document.getElementById('modal-next-btn').addEventListener('click', () => {
      document.getElementById('success-modal').classList.remove('open');
      this.lessonEngine.nextLesson();
    });
  }

  initNavigation() {
    const academyBtn = document.getElementById('mode-academy-btn');
    const sandboxBtn = document.getElementById('mode-sandbox-btn');
    const lessonPane = document.getElementById('lesson-pane');

    academyBtn.addEventListener('click', () => {
      academyBtn.classList.add('active');
      sandboxBtn.classList.remove('active');
      lessonPane.style.display = 'flex';
      this.lessonEngine.loadLesson(this.lessonEngine.currentLessonIndex);
    });

    sandboxBtn.addEventListener('click', () => {
      sandboxBtn.classList.add('active');
      academyBtn.classList.remove('active');
      lessonPane.style.display = 'none';
      this.repo.resetAll();
      this.repo.init('main');
      this.repo.fs.writeFile('index.js', '// Welcome to the GitPulse Free Sandbox!\n// Experiment with any Git command below.\n\nconsole.log("Hello, Git!");');
      this.repo.fs.writeFile('README.md', '# My Project\n\nA sandbox repository to experiment with Git.\n');
      this.terminal.appendLine('\x1b[32m⚡ GitPulse Free Sandbox ready — experiment freely!\x1b[0m');
      this.terminal.appendLine('\x1b[36mTip: Start with `git init` then `git add .` and `git commit -m "Init"`\x1b[0m');
      this.handleRepoChange('sandbox');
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
    this.editorView.render();
    this.terminal.updatePrompt();
    this.updateFlowDiagram();

    if (this.lessonEngine) {
      const isComplete = this.lessonEngine.checkObjectives();
      if (isComplete && changeType !== 'init' && changeType !== 'reset') {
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
