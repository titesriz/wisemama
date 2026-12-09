import { useMemo, useState } from 'react';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { levelTexts } from '../lib/lessonLevels.js';
import { segmentLessonText } from '../lib/lessonTextSegmentation.js';
import { getPreviousLessons } from '../utils/lessons/lessonOrder.js';
import { buildClozeSession, clozeCandidates } from '../lib/clozeEngine.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/cloze.css';

const EXCLUDED_KEY = 'wisemama-cloze-excluded';
const PINYIN_KEY = 'wisemama-cloze-pinyin';

// Pinyin over the sentence, kept per device.
function readPinyin() {
  try {
    return window.localStorage.getItem(PINYIN_KEY) === 'on';
  } catch {
    return false;
  }
}
const CJK_RE = /[㐀-鿿豈-﫿]/u;

// Sentences a parent reported as having two right answers, per lesson.
function readExcluded(lessonId) {
  try {
    const all = JSON.parse(localStorage.getItem(EXCLUDED_KEY) || '{}');
    return Array.isArray(all?.[lessonId]) ? all[lessonId] : [];
  } catch {
    return [];
  }
}

function addExcluded(lessonId, sentence) {
  try {
    const all = JSON.parse(localStorage.getItem(EXCLUDED_KEY) || '{}') || {};
    all[lessonId] = [...new Set([...(all[lessonId] || []), sentence])];
    localStorage.setItem(EXCLUDED_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

function sentencesOf(lesson) {
  return levelTexts(lesson).flatMap((text) => segmentLessonText(text));
}

/**
 * Sentences with a gap (module 15, clozeEngine.js): sentences of the lesson
 * texts (every level) with a character or a vocabulary word left out, to
 * pick back among 4. Wrong options come from the characters met in this
 * lesson and the earlier ones. Every answer goes to the results journal.
 */
export default function ClozeSession({ profile, lesson, lessons = [] }) {
  const sounds = useUiSounds();
  const { convert } = useScriptMode();
  // Radicals make the best wrong options; this loads them if not there yet.
  useCharacterStructure('');

  const data = useMemo(() => {
    const met = [...getPreviousLessons(lesson?.id, lessons), lesson].filter(Boolean);
    const pool = [];
    const pinyinOf = new Map();
    met.forEach((item) => {
      [...(item.cards || []), ...(item.vocabulary || [])].forEach((entry) => {
        if (!entry?.hanzi || pinyinOf.has(entry.hanzi)) return;
        pinyinOf.set(entry.hanzi, entry.pinyin || '');
        pool.push({ hanzi: entry.hanzi, pinyin: entry.pinyin || '', french: entry.french || entry.translation?.fr || '' });
      });
    });
    return {
      pool,
      pinyinOf,
      sentences: sentencesOf(lesson),
      existingSentences: new Set(lessons.flatMap((item) => sentencesOf(item))),
      words: (lesson?.vocabulary || []).map((word) => word.hanzi).filter((hanzi) => Array.from(hanzi || '').length > 1),
      characters: (lesson?.cards || []).map((card) => card.hanzi).filter((hanzi) => Array.from(hanzi || '').length === 1),
    };
  }, [lesson, lessons]);

  const newSession = () => ({
    id: createSessionId(),
    questions: buildClozeSession({
      // Each gap keeps its own text, where its wrong options come from first.
      candidates: levelTexts(lesson).flatMap((text) =>
        clozeCandidates({ ...data, sentences: segmentLessonText(text), excluded: readExcluded(lesson?.id) })
          .map((candidate) => ({ ...candidate, context: text }))),
      pool: data.pool,
      radicalOf: (hanzi) => findCharacterStructure(hanzi)?.radical || '',
      existingSentences: data.existingSentences,
    }),
  });

  const [session, setSession] = useState(newSession);
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(null); // the option picked
  const [hintShown, setHintShown] = useState(false);
  const [listened, setListened] = useState(false);
  const [score, setScore] = useState(0);
  const [notice, setNotice] = useState('');
  const [showPinyin, setShowPinyin] = useState(readPinyin);

  const togglePinyin = () => {
    sounds.playTap();
    setShowPinyin((prev) => {
      try {
        window.localStorage.setItem(PINYIN_KEY, prev ? 'off' : 'on');
      } catch {
        // kept for this visit only
      }
      return !prev;
    });
  };

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setAnswered(null);
    setHintShown(false);
    setListened(false);
    setScore(0);
    setNotice('');
  };

  useExerciseInProgress((index > 0 || answered != null) && index < session.questions.length);

  if (!session.questions.length) {
    return (
      <section className="cloze-screen">
        <p className="empty">
          Pas assez de phrases dans cette leçon pour cet exercice : il faut un texte avec des phrases d’au moins
          trois caractères.
        </p>
      </section>
    );
  }

  const question = session.questions[index];

  if (!question) {
    return (
      <section className="cloze-screen" aria-label="Résultat">
        <h2 className="cloze-title">Bravo !</h2>
        <p className="cloze-score">{score}/{session.questions.length}</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const answerPinyin = data.pinyinOf.get(question.answer)
    || Array.from(question.answer).map((char) => data.pinyinOf.get(char) || '').join(' ');
  // Read on the whole sentence (妈妈 mā ma, 不客气 bú kèqi).
  const sentencePinyin = pinyinFromText(question.sentence).replace(/ ([，。！？、,.!?])/g, '$1');

  // A piece of the sentence (from character `offset`), with the pinyin over
  // each character when shown: read on the whole sentence, so 妈妈 is
  // mā ma and 不客气 bú kèqi.
  const fullSentence = `${question.before}${question.answer}${question.after}`;
  const readings = showPinyin ? pinyinFromText(fullSentence, { type: 'array' }) : [];
  const withPinyin = (text, offset) => (showPinyin
    ? Array.from(text).map((char, at) => (CJK_RE.test(char)
      ? (
        <ruby key={at}>
          {convert(char)}
          <rt>{readings[offset + at] || formatPinyinDisplay(data.pinyinOf.get(char) || '')}</rt>
        </ruby>
      )
      : char))
    : convert(text));
  const answerOffset = Array.from(question.before).length;
  const afterOffset = answerOffset + Array.from(question.answer).length;

  const choose = (option) => {
    if (answered) return;
    const correct = option === question.answer;
    if (correct) sounds.playSuccess();
    else sounds.playError();
    speakHanzi(question.sentence);
    setAnswered(option);
    if (correct) setScore((prev) => prev + 1);
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: question.answer,
      hanzi: question.answer,
      questionType: question.isWord ? 'cloze-word' : 'cloze-char',
      correct,
      hintUsed: hintShown || listened,
    });
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setAnswered(null);
    setHintShown(false);
    setListened(false);
    setNotice('');
  };

  const reportAmbiguous = () => {
    if (!window.confirm(`Retirer « ${question.sentence} » de cet exercice pour cette leçon ? (À faire si deux réponses sont justes.)`)) return;
    setNotice(addExcluded(lesson?.id, question.sentence)
      ? 'Phrase retirée de l’exercice pour cette leçon.'
      : 'Le navigateur a refusé l’enregistrement.');
  };

  return (
    <section className="cloze-screen" aria-label={`Phrases à trous ${lesson?.title || ''}`}>
      <div className="cloze-progress">
        <span>Question {index + 1}/{session.questions.length}</span>
        <span>{score} juste{score > 1 ? 's' : ''}</span>
      </div>
      <p className="cloze-prompt">Complète la phrase</p>
      <p className={`cloze-sentence ${showPinyin ? 'with-pinyin' : ''}`}>
        {withPinyin(question.before, 0)}
        <span
          className={`cloze-gap ${answered ? (answered === question.answer ? 'right' : 'filled') : ''}`}
          style={{ minWidth: `${Array.from(question.answer).length * 1.2 + 0.4}em` }}
        >
          {answered ? withPinyin(question.answer, answerOffset) : '？'}
        </span>
        {withPinyin(question.after, afterOffset)}
      </p>
      <button type="button" className="cloze-help-btn ui-pressable" onClick={togglePinyin} aria-pressed={showPinyin}>
        {showPinyin ? 'Cacher le pinyin' : 'Montrer le pinyin'}
      </button>

      <div className="cloze-options">
        {question.options.map((option) => {
          const state = answered ? (option === question.answer ? 'correct' : option === answered ? 'wrong' : '') : '';
          return (
            <button
              key={option}
              type="button"
              className={`cloze-option ui-pressable ${state}`}
              disabled={Boolean(answered)}
              onClick={() => choose(option)}
            >
              {convert(option)}
            </button>
          );
        })}
      </div>

      {!answered ? (
        <div className="cloze-help">
          <button
            type="button"
            className="cloze-help-btn ui-pressable"
            disabled={hintShown}
            onClick={() => {
              sounds.playTap();
              setHintShown(true);
            }}
          >
            💡 {hintShown ? formatPinyinDisplay(answerPinyin) : 'Indice'}
          </button>
          <button
            type="button"
            className="cloze-help-btn ui-pressable"
            onClick={() => {
              setListened(true);
              speakHanzi(question.sentence);
            }}
          >
            🔊 Écouter la phrase
          </button>
        </div>
      ) : (
        <div className="cloze-feedback">
          <p className={answered === question.answer ? 'cloze-ok' : 'cloze-ko'}>
            {answered === question.answer ? 'Bravo !' : 'Pas tout à fait.'}
          </p>
          <p className="cloze-pinyin">{sentencePinyin}</p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.questions.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
          {notice ? (
            <p className="cloze-notice">{notice}</p>
          ) : (
            <button type="button" className="cloze-report" onClick={reportAmbiguous}>
              Parent : deux réponses sont justes ?
            </button>
          )}
        </div>
      )}
    </section>
  );
}
