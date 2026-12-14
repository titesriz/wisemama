// "Évaluation en série": the child answers every question of a list, can
// reread and change answers, and the correction only comes at the end.
// Pure helpers; the screen is SeriesQuizSession.jsx.

export const SERIES_LENGTH = 5;

export function createSeriesAnswers() {
  return { chosen: {}, changes: {} };
}

// Records the option chosen for question `index`. Choosing another option
// for an already answered question counts as one change; tapping the same
// option again changes nothing.
export function chooseSeriesAnswer(state, index, optionId) {
  const previous = state.chosen[index];
  if (previous === optionId) return state;
  const changed = previous !== undefined;
  return {
    chosen: { ...state.chosen, [index]: optionId },
    changes: changed ? { ...state.changes, [index]: (state.changes[index] || 0) + 1 } : state.changes,
  };
}

export function countAnswered(state, total) {
  let answered = 0;
  for (let i = 0; i < total; i += 1) if (state.chosen[i] !== undefined) answered += 1;
  return answered;
}

// The question to go to after answering `index` (Anna, 2026-12-13: the
// questions follow one another without « Suivante »): the next one without
// an answer, after it then from the start; null when all are answered.
export function nextUnanswered(state, total, index) {
  for (let step = 1; step < total; step += 1) {
    const candidate = (index + step) % total;
    if (state.chosen[candidate] === undefined) return candidate;
  }
  return null;
}

// The correction: one item per question, in order. An unanswered question
// counts as wrong.
export function gradeSeries(rounds, state) {
  const items = rounds.map((round, index) => {
    const chosenId = state.chosen[index] ?? null;
    return {
      index,
      round,
      chosenId,
      correct: chosenId !== null && chosenId === round.correctWord.id,
      changes: state.changes[index] || 0,
    };
  });
  return { items, correct: items.filter((item) => item.correct).length, total: items.length };
}

// One short record per evaluation, kept small for the browser storage:
// q = [hanzi, questionType, chosen hanzi (null: no answer), 1|0, changes]
// per question.
// level: the text of the lesson's track the Évaluation was started from
// (trackProgress.js), absent otherwise.
export function seriesRecord({ sessionId, grade, startedAt, endedAt, level }) {
  return {
    sessionId,
    ...(level ? { level } : {}),
    at: endedAt,
    ms: Math.max(0, endedAt - startedAt),
    ok: grade.correct,
    n: grade.total,
    q: grade.items.map((item) => [
      item.round.correctWord.hanzi,
      item.round.questionType,
      item.round.options.find((option) => option.id === item.chosenId)?.hanzi ?? null,
      item.correct ? 1 : 0,
      item.changes,
    ]),
  };
}

// Two questions show at once on a tablet (Anna, 2026-12-14): never two
// sound questions in a row, so only one of them plays. Keeps the order
// otherwise; when there are too many sound questions to keep them apart,
// as few side by side as possible.
export function spreadSoundRounds(rounds = [], isSound = () => false) {
  const rest = [...rounds];
  const out = [];
  while (rest.length) {
    const sounds = rest.filter(isSound).length;
    const others = rest.length - sounds;
    const lastIsSound = out.length > 0 && isSound(out[out.length - 1]);
    let pick = 0;
    if (lastIsSound && others > 0) pick = rest.findIndex((round) => !isSound(round));
    else if (!lastIsSound && sounds > others) pick = rest.findIndex(isSound);
    out.push(rest.splice(pick, 1)[0]);
  }
  return out;
}
