import '../styles/lesson-track.css';

// The track of a lesson, text by text (lessonTrack.js, trackProgress.js):
// each text with what it brings, its five steps (done, next, to do, skipped)
// and, for the text in progress, each new item with its status
// (acquisition.js). The steps are free; « Continuer » opens the next one,
// and another lesson is always one tap away (Anna's review of 2026-12-11).

const STEP_INFO = {
  lire: { icon: '📖', label: 'Lire' },
  fiches: { icon: '🃏', label: 'Flashcards' },
  reconnaitre: { icon: '🔍', label: 'Reconnaître' },
  ecriture: { icon: '✏️', label: 'Écriture' },
  evaluation: { icon: '⭐', label: 'Évaluation' },
  dictee: { icon: '🎧', label: 'Dictée' },
  relire: { icon: '✅', label: 'Relire' },
};
const STEP_ORDER = Object.keys(STEP_INFO);
const PINYIN_LABELS = { all: 'tous les pinyin', new: 'pinyin « Nouveaux »', none: 'sans pinyin' };

const plural = (count, one, many) => `${count} ${count > 1 ? many : one}`;

// The characters to write: a word « à écrire » counts its characters.
const writeCount = (text) => new Set(Array.from(text.toWrite.join(''))).size;

// The small line under a step: why it is skipped, or what it holds.
function stepNote(text, step, skipped, index) {
  const somethingNew = text.newCharacters.length + text.newWords.length > 0;
  if (skipped) return somethingNew ? 'que des mots' : 'rien de nouveau';
  if (step === 'fiches' && text.review?.length) return `à revoir : ${text.review.join(' ')}`;
  if (step === 'fiches' || step === 'reconnaitre') return plural(text.newCharacters.length + text.newWords.length, 'carte', 'cartes');
  if (step === 'ecriture' || step === 'dictee') return plural(writeCount(text), 'caractère', 'caractères');
  if (step === 'evaluation') {
    const progress = text.covered ? `${text.covered} / ${text.evaluation.length} réussis` : '';
    const scope = index === 0 ? '' : index === 1 ? 'textes 1 + 2' : 'toute la leçon';
    return progress || scope;
  }
  if (step === 'relire') return 'sans pinyin';
  return '';
}

function nextLabel(text, step) {
  if (!text) return '';
  if (step === 'fiches' && text.review?.length) return `Texte ${text.level} · revoir ${text.review.join(' ')} (évaluation ratée)`;
  if (step === 'fiches') return `Texte ${text.level} · ${plural(text.newCharacters.length + text.newWords.length, 'carte', 'cartes')}, son et sens`;
  if (step === 'reconnaitre') return `Texte ${text.level} · ${plural(text.newCharacters.length + text.newWords.length, 'carte cachée', 'cartes cachées')}`;
  if (step === 'ecriture') return `Texte ${text.level} · ${plural(writeCount(text), 'caractère', 'caractères')}`;
  if (step === 'dictee') return `Texte ${text.level} · dictée de ${plural(writeCount(text), 'caractère', 'caractères')}`;
  if (step === 'lire') return `Texte ${text.level} · ${PINYIN_LABELS[text.pinyinMode]}`;
  return `Texte ${text.level}`;
}

// embedded: inside its lesson on the pack's page (PackLessonsPage.jsx),
// without its title nor the other lessons' buttons.
export default function LessonTrackPage({ lesson, packName = '', progress, statuses = {}, onOpenStep, nextLesson = null, onOpenLesson, onChangeLesson, embedded = false }) {
  const { texts = [], current = -1, next = null } = progress || {};
  const nextText = next ? texts.find((text) => text.level === next.level) : null;
  return (
    <div className={`lesson-track${embedded ? ' is-embedded' : ''}`}>
      {embedded ? null : (
      <header className="lesson-track-head">
        {packName ? <p className="lesson-track-pack">{packName}</p> : null}
        <h1>{lesson?.title || 'Leçon'}</h1>
        <p className="lesson-track-sub">
          {texts.length > 1 ? `${texts.length} textes, l'un après l'autre.` : 'Un texte.'}
        </p>
      </header>
      )}

      {texts.map((text, index) => {
        const isCurrent = index === current;
        const doneCount = text.steps.filter((step) => text.done[step]).length;
        let tag = 'Ensuite';
        if (text.complete) tag = 'Terminé';
        else if (isCurrent) tag = `En cours · ${doneCount} / ${text.steps.length}`;
        const fresh = [...text.newCharacters, ...text.newWords];
        return (
          <section
            key={text.level}
            className={`lesson-track-text${isCurrent ? ' is-current' : ''}${!isCurrent && !text.complete ? ' is-later' : ''}`}
            aria-label={`Texte ${text.level}`}
          >
            <div className="lesson-track-text-head">
              <h2>Texte {text.level}</h2>
              <span className={`lesson-track-tag${isCurrent ? ' is-now' : ''}${text.complete ? ' is-done' : ''}`}>
                {tag}{!isCurrent && !text.complete ? ` · ${PINYIN_LABELS[text.pinyinMode]}` : ''}
              </span>
            </div>
            <p className="lesson-track-novel">
              {fresh.length ? <>Nouveau : <b lang="zh">{fresh.join(' ')}</b></> : 'Rien de nouveau à apprendre'}
              {text.oral.length ? <> · ⭐ Bonus : <b lang="zh" className="is-oral">{text.oral.join(' ')}</b></> : null}
            </p>
            <div className="lesson-track-steps">
              {STEP_ORDER.map((step) => {
                const skipped = !text.steps.includes(step);
                const done = !skipped && text.done[step];
                const isNext = next && next.level === text.level && next.step === step;
                const note = done ? 'fait' : stepNote(text, step, skipped, index);
                const state = skipped ? 'is-skipped' : done ? 'is-done' : isNext ? 'is-next' : '';
                return (
                  <button
                    key={step}
                    type="button"
                    className={`lesson-track-step ui-pressable ${state}`}
                    disabled={skipped}
                    onClick={() => onOpenStep?.(text.level, step)}
                  >
                    <span className="lesson-track-step-icon" aria-hidden="true">{STEP_INFO[step].icon}</span>
                    {STEP_INFO[step].label}
                    {note ? <small>{note}</small> : null}
                  </button>
                );
              })}
            </div>
            {isCurrent && fresh.length ? (
              <>
                <div className="lesson-track-chips" lang="zh">
                  {fresh.map((hanzi) => {
                    const status = statuses[hanzi] || 'nouveau';
                    return (
                      <span key={hanzi} className={`lesson-track-chip is-${status}`} title={status.replace('-', ' ')}>
                        {hanzi}
                      </span>
                    );
                  })}
                </div>
                <p className="lesson-track-legend">✓ acquis · ! à revoir · gris : nouveau</p>
              </>
            ) : null}
          </section>
        );
      })}

      {embedded ? null : (
      <div className="lesson-track-lessons">
        {onChangeLesson ? (
          <button type="button" className="lesson-track-lesson-btn ui-pressable" onClick={onChangeLesson}>
            🗂️ Changer de leçon
          </button>
        ) : null}
        {nextLesson && onOpenLesson ? (
          <button type="button" className="lesson-track-lesson-btn ui-pressable" onClick={() => onOpenLesson(nextLesson.id)}>
            Leçon suivante : {nextLesson.title || 'Leçon'} →
          </button>
        ) : null}
      </div>
      )}

      {next ? (
        <button type="button" className="lesson-track-continue ui-pressable" onClick={() => onOpenStep?.(next.level, next.step)}>
          Continuer : {STEP_INFO[next.step].label}
          <small>{nextLabel(nextText, next.step)}</small>
        </button>
      ) : (
        <p className="lesson-track-finished">Bravo, la leçon est terminée ! 🎉</p>
      )}
    </div>
  );
}
