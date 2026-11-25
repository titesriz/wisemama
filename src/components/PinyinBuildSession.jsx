import { useEffect, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { buildPinyinSession, spokenForm, writtenForm, writtenWord } from '../lib/pinyinBuilder.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/pinyin-build.css';

const TONES = [
  { tone: 1, mark: 'ā', label: '1er ton', path: 'M4 6 H28' },
  { tone: 2, mark: 'á', label: '2e ton', path: 'M4 26 L28 6' },
  { tone: 3, mark: 'ǎ', label: '3e ton', path: 'M4 14 Q12 30 18 26 T28 8' },
  { tone: 4, mark: 'à', label: '4e ton', path: 'M4 6 L28 26' },
  { tone: 5, mark: 'a', label: 'ton léger', path: '' },
];

const EMPTY = { initial: null, final: null, tone: null };

function ToneContour({ path }) {
  return (
    <svg className="pinyin-build-contour" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      {path ? <path d={path} /> : <circle cx="16" cy="16" r="3" />}
    </svg>
  );
}

/**
 * "Écrire le pinyin" (module 35, pinyinBuilder.js): a word of the lesson,
 * built syllable by syllable from tiles (initial, final, tone). The pinyin
 * grows as the tiles are chosen; ü keeps its dots on the tile and the
 * written form is shown at the end (jú). Per syllable the sound (initial +
 * final) and the tone go to the results journal apart.
 */
export default function PinyinBuildSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(0);
  const [choice, setChoice] = useState(EMPTY);
  const [results, setResults] = useState([]); // per syllable { sound, tone, chosen }
  const [score, setScore] = useState({ right: 0, total: 0 });

  const newSession = () => ({
    id: createSessionId(),
    words: buildPinyinSession({ cards: lesson?.cards || [], vocabulary: lesson?.vocabulary || [] }),
  });

  useEffect(() => {
    setSession(newSession());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const word = session?.words[index];
  const syllable = word?.syllables[position];

  // The r of 儿 is given: it fills itself in.
  useEffect(() => {
    if (syllable?.erhua) {
      setResults((prev) => [...prev, { sound: true, tone: true, given: true }]);
      setPosition((prev) => prev + 1);
    }
  }, [syllable]);

  if (!session) return null;
  if (!session.words.length) return <p className="empty">Pas de mot avec son pinyin dans cette leçon.</p>;

  const restart = () => {
    sounds.playTap();
    setSession(newSession());
    setIndex(0);
    setPosition(0);
    setChoice(EMPTY);
    setResults([]);
    setScore({ right: 0, total: 0 });
  };

  if (!word) {
    return (
      <section className="pinyin-build" aria-label="Résultat">
        <h2 className="pinyin-build-title">Bravo !</h2>
        <p className="pinyin-build-score">{score.right}/{score.total}</p>
        <p className="pinyin-build-label">mots écrits sans erreur</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const chars = Array.from(word.hanzi);
  const wordDone = position >= word.syllables.length;
  const checked = results.length > position; // the current syllable is answered
  const current = checked ? results[position] : null;

  const choose = (field, value) => {
    if (checked || wordDone) return;
    sounds.playTap();
    const next = { ...choice, [field]: value };
    setChoice(next);
    if (next.initial === null || next.final === null || next.tone === null) return;
    const sound = next.initial === syllable.initial && next.final === syllable.final;
    const tone = next.tone === syllable.tone;
    if (sound && tone) sounds.playSuccess();
    else sounds.playError();
    const log = (questionType, correct) => logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: chars[position],
      hanzi: chars[position],
      questionType,
      correct,
    });
    log('pinyin-sound', sound);
    log('pinyin-tone', tone);
    const nextResults = [...results, { sound, tone, chosen: next }];
    setResults(nextResults);
    if (position + 1 >= word.syllables.length || word.syllables.slice(position + 1).every((item) => item.erhua)) {
      const perfect = nextResults.every((item) => item.sound && item.tone);
      setScore((prev) => ({ right: prev.right + (perfect ? 1 : 0), total: prev.total + 1 }));
    }
  };

  const nextSyllable = () => {
    sounds.playTap();
    setPosition((prev) => prev + 1);
    setChoice(EMPTY);
  };

  const nextWord = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setPosition(0);
    setChoice(EMPTY);
    setResults([]);
  };

  const shown = (at) => {
    if (at < position || (at === position && checked)) return spokenForm(word.syllables[at]);
    if (at !== position) return '';
    const initial = choice.initial ?? '_';
    const final = choice.final ?? '_';
    return choice.final !== null && choice.tone !== null
      ? spokenForm({ initial: choice.initial ?? '', final: choice.final, tone: choice.tone })
      : `${initial}${final}`;
  };

  const tileState = (field, value) => {
    if (!checked) return choice[field] === value ? 'chosen' : '';
    if (value === syllable[field]) return 'correct';
    return current.chosen[field] === value ? 'wrong' : '';
  };

  // ü written without its dots after j, q, x, y.
  const umlautNote = word.syllables.some((item) => ['j', 'q', 'x', 'y'].includes(item.initial) && item.final.startsWith('ü'));
  const allRight = results.every((item) => item.sound && item.tone);

  return (
    <section className="pinyin-build" aria-label={`Écrire le pinyin ${lesson?.title || ''}`}>
      <div className="pinyin-build-progress">
        <span>Mot {index + 1}/{session.words.length}</span>
        <span>{score.right} sans erreur</span>
      </div>
      <button type="button" className="pinyin-build-word ui-pressable" onClick={() => speakHanzi(word.hanzi)} aria-label={`${word.hanzi}, écouter`}>
        {chars.map((char, at) => (
          <span key={at} className={`pinyin-build-cell ${at === position && !wordDone ? 'current' : ''}`}>
            <span className="pinyin-build-syllable">{shown(at) || ' '}</span>
            <span className="pinyin-build-hanzi">{char}</span>
          </span>
        ))}
      </button>

      {!wordDone ? (
        <>
          <div className="pinyin-build-row" role="group" aria-label="Le début">
            <span className="pinyin-build-row-label">Début</span>
            {syllable.initials.map((value) => (
              <button
                key={`i-${value}`}
                type="button"
                className={`pinyin-build-tile ui-pressable ${tileState('initial', value)}`}
                aria-label={value || 'pas de début'}
                disabled={checked}
                onClick={() => choose('initial', value)}
              >
                {value || '—'}
              </button>
            ))}
          </div>
          <div className="pinyin-build-row" role="group" aria-label="La fin">
            <span className="pinyin-build-row-label">Fin</span>
            {syllable.finals.map((value) => (
              <button
                key={`f-${value}`}
                type="button"
                className={`pinyin-build-tile ui-pressable ${tileState('final', value)}`}
                disabled={checked}
                onClick={() => choose('final', value)}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="pinyin-build-row" role="group" aria-label="Le ton">
            <span className="pinyin-build-row-label">Ton</span>
            {TONES.map((item) => (
              <button
                key={`t-${item.tone}`}
                type="button"
                className={`pinyin-build-tile pinyin-build-tone ui-pressable ${tileState('tone', item.tone)}`}
                aria-label={item.label}
                disabled={checked}
                onClick={() => choose('tone', item.tone)}
              >
                <ToneContour path={item.path} />
                <span>{item.tone === 5 ? 'léger' : item.mark}</span>
              </button>
            ))}
          </div>
          {checked ? (
            <div className="pinyin-build-feedback">
              <p className={current.sound && current.tone ? 'pinyin-build-ok' : 'pinyin-build-ko'}>
                {current.sound && current.tone
                  ? `Oui : ${spokenForm(syllable)}`
                  : `${!current.sound ? 'Le son' : 'Le ton'}${!current.sound && !current.tone ? ' et le ton' : ''} : c’est ${spokenForm(syllable)}.`}
              </p>
              <button type="button" className="button ui-pressable" onClick={nextSyllable}>
                {position + 1 < word.syllables.length ? 'Syllabe suivante ►' : 'Voir le mot ►'}
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="pinyin-build-feedback">
          <p className={allRight ? 'pinyin-build-ok' : 'pinyin-build-ko'}>{allRight ? 'Bravo !' : 'Voici le mot :'}</p>
          <p className="pinyin-build-written">{writtenWord(word.syllables)}</p>
          {word.french ? <p className="pinyin-build-label">{word.french}</p> : null}
          {umlautNote ? (
            <p className="pinyin-build-note">
              On écrit {word.syllables.filter((item) => ['j', 'q', 'x', 'y'].includes(item.initial) && item.final.startsWith('ü')).map(writtenForm).join(', ')} :
              après j, q, x et y, le ü perd ses deux points.
            </p>
          ) : null}
          <button type="button" className="button ui-pressable" onClick={nextWord}>
            {index + 1 >= session.words.length ? 'Voir mon score' : 'Mot suivant ►'}
          </button>
        </div>
      )}
    </section>
  );
}
