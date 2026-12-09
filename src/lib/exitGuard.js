// « Quitter l'exercice ? » (Anna's test with Eli, 2026-12-09): an exercise
// that has started and is not finished says so here; the app frame
// (AppShell) then asks before the footer, the breadcrumb or the logo take
// the child away and her work is lost. A count, not a flag, so two
// exercises on screen at once cannot clear each other.

let inProgress = 0;

export function markExerciseInProgress() {
  inProgress += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    inProgress = Math.max(0, inProgress - 1);
  };
}

export function isExerciseInProgress() {
  return inProgress > 0;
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
