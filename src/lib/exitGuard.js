// « Quitter l'exercice ? » (Anna's test with Eli, 2026-12-09): an exercise
// that has started and is not finished says so here; the app frame
// (AppShell) then asks before the footer, the breadcrumb or the logo take
// the child away and her work is lost. A count, not a flag, so two
// exercises on screen at once cannot clear each other.

// What is in progress, latest last: 'exercise' or 'game' (a game asks
// « Quitter le jeu ? », Anna 2026-12-12).
const inProgress = [];

export function markExerciseInProgress(kind = 'exercise') {
  const mark = { kind };
  inProgress.push(mark);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const index = inProgress.indexOf(mark);
    if (index >= 0) inProgress.splice(index, 1);
  };
}

export function isExerciseInProgress() {
  return inProgress.length > 0;
}

// The kind the question is about: the latest one still in progress.
export function inProgressKind() {
  return inProgress.length ? inProgress[inProgress.length - 1].kind : null;
}

// Who asks « Quitter l'exercice ? »: the app frame (AppShell) registers
// itself; the browser's Back (App.jsx, popstate) asks through it too.
// Without one, leaving goes ahead.
let asker = null;

export function setLeaveAsker(ask) {
  asker = ask;
  return () => {
    if (asker === ask) asker = null;
  };
}

// Runs leave() now when no exercise is in progress, else once confirmed.
export function askToLeave(leave) {
  if (!isExerciseInProgress() || !asker) {
    leave();
    return;
  }
  asker(leave);
}
