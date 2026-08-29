/**
 * LessonEngine.js
 * Single Responsibility: Manages current lesson state, task evaluation,
 * progression persistence, and hint revelation.
 */

import { LESSONS } from './curriculum.js';

export class LessonEngine {
  /**
   * @param {import('../core/GitRepository.js').GitRepository} repo 
   */
  constructor(repo) {
    this.repo = repo;
    this.lessons = LESSONS;
    this.currentLessonIndex = 0;
    this.completedTasks = new Set();
    this.completedLessons = new Set();
    this.totalXP = 0;
    this.revealedHintIndex = -1;

    this.listeners = new Set();

    this.loadPersistedProgress();
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const listener of this.listeners) {
      listener(this.getState());
    }
  }

  get currentLesson() {
    return this.lessons[this.currentLessonIndex] || this.lessons[0];
  }

  getState() {
    const lesson = this.currentLesson;
    const taskStates = lesson.tasks.map(t => ({
      id: t.id,
      label: t.label,
      isDone: this.completedTasks.has(`${lesson.id}_${t.id}`)
    }));

    const isLessonComplete = taskStates.every(t => t.isDone);

    return {
      currentLessonIndex: this.currentLessonIndex,
      totalLessons: this.lessons.length,
      lesson,
      tasks: taskStates,
      isLessonComplete,
      revealedHintIndex: this.revealedHintIndex,
      totalXP: this.totalXP,
      completedLessons: Array.from(this.completedLessons)
    };
  }

  /**
   * Load lesson and initialize repository state according to lesson specification
   * @param {number} index 
   */
  loadLesson(index) {
    if (index < 0 || index >= this.lessons.length) return;
    this.currentLessonIndex = index;
    this.revealedHintIndex = -1;

    const lesson = this.lessons[index];
    this.repo.resetAll();

    if (lesson.setup) {
      lesson.setup(this.repo);
    } else if (lesson.initialFiles) {
      this.repo.fs.loadSnapshot(lesson.initialFiles);
    }

    this.checkObjectives();
    this.notify();
  }

  /**
   * Reset current lesson to starting point
   */
  resetCurrentLesson() {
    this.loadLesson(this.currentLessonIndex);
  }

  /**
   * Complete reset of all progress, completed tasks, and XP back to 0
   */
  resetProgressAndXP() {
    this.completedTasks.clear();
    this.completedLessons.clear();
    this.totalXP = 0;
    this.revealedHintIndex = -1;
    this.persistProgress();
    this.resetCurrentLesson();
  }

  /**
   * Next lesson
   */
  nextLesson() {
    if (this.currentLessonIndex < this.lessons.length - 1) {
      this.loadLesson(this.currentLessonIndex + 1);
    }
  }

  /**
   * Reveal next hint in ladder
   */
  revealNextHint() {
    const hints = this.currentLesson.hints || [];
    if (this.revealedHintIndex < hints.length - 1) {
      this.revealedHintIndex++;
      this.notify();
    }
  }

  /**
   * Evaluate all objectives in current lesson against repository state
   */
  checkObjectives() {
    const lesson = this.currentLesson;
    let anyNewlyCompleted = false;

    for (const task of lesson.tasks) {
      const taskKey = `${lesson.id}_${task.id}`;
      if (!this.completedTasks.has(taskKey)) {
        try {
          if (task.check(this.repo)) {
            this.completedTasks.add(taskKey);
            anyNewlyCompleted = true;
          }
        } catch (e) {
          // Condition not yet met
        }
      }
    }

    // Check if entire lesson completed
    const allDone = lesson.tasks.every(t => this.completedTasks.has(`${lesson.id}_${t.id}`));
    let lessonNewlyCompleted = false;
    if (allDone && !this.completedLessons.has(lesson.id)) {
      this.completedLessons.add(lesson.id);
      this.totalXP += (lesson.xpReward || 50);
      anyNewlyCompleted = true;
      lessonNewlyCompleted = true;
      this.persistProgress();
    }

    if (anyNewlyCompleted) {
      this.notify();
    }

    // allDone: kept for backward compatibility (truthy whenever the lesson
    // is complete, even on repeat calls). lessonNewlyCompleted: true only
    // on the single call where completion actually just happened — use
    // this to decide whether to show a one-time "lesson complete" modal,
    // since allDone stays true on every later re-check of a finished lesson.
    return { allDone, lessonNewlyCompleted };
  }

  persistProgress() {
    try {
      const data = {
        completedTasks: Array.from(this.completedTasks),
        completedLessons: Array.from(this.completedLessons),
        totalXP: this.totalXP,
        currentLessonIndex: this.currentLessonIndex
      };
      localStorage.setItem('rasid_git_progress', JSON.stringify(data));
    } catch (e) {
      // Storage unavailable or quota exceeded
    }
  }

  loadPersistedProgress() {
    try {
      const raw = localStorage.getItem('rasid_git_progress');
      if (raw) {
        const data = JSON.parse(raw);
        if (data.completedTasks) this.completedTasks = new Set(data.completedTasks);
        if (data.completedLessons) this.completedLessons = new Set(data.completedLessons);
        if (data.totalXP) this.totalXP = data.totalXP;
      }
    } catch (e) {
      // Ignore
    }
  }
}
