import { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { pinyin as pinyinFromText } from 'pinyin-pro';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { strokeCountCharacters, strokeCountOptions } from '../lib/strokeCount.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/stroke-count.css';

/**
 * Counting strokes (module 9, strokeCount.js): the characters of a lesson
 * one by one, "how many strokes?", 4 numbers to choose from, then the
 * character drawn stroke by stroke. Its pinyin is shown, and tapping it
 * plays its sound. The count comes from the hanzi-writer
 * stroke data (downloaded, as for the writing screens). The character is
 * shown as stored (simplified): its strokes are the ones counted.
 */
export default function StrokeCountSession({ profile, lesson }) {
  const sounds = useUiSounds();
  const [session, setSession] = useState(() => ({ id: createSessionId(), chars: strokeCountCharacters(lesson?.cards || []) }));
  const [index, setIndex] = useState(0);
  const [charData, setCharData] = useState(null); // null loading, 'error', or the data
  const [answered, setAnswered] = useState(null);
  const [score, setScore] = useState(0);
  const animationRef = useRef(null);

  const char = session.chars[index];
  const count = charData && charData !== 'error' ? charData.strokes.length : 0;
  const [options, setOptions] = useState([]);

  useEffect(() => {
    if (!char) return undefined;
    let alive = true;
    setCharData(null);
    HanziWriter.loadCharacterData(char)
      .then((data) => {
        if (!alive) return;
        if (data?.strokes?.length) {
          setCharData(data);
          setOptions(strokeCountOptions(data.strokes.length));
        } else {
          setCharData('error');
        }
      })
      .catch(() => {
        if (alive) setCharData('error');
      });
    return () => {
      alive = false;
    };
  }, [char]);

  // After the answer, the character is drawn stroke by stroke.
  useEffect(() => {
    const element = animationRef.current;
    if (!answered || !element || !charData || charData === 'error') return undefined;
    element.innerHTML = '';
    const writer = HanziWriter.create(element, char, {
      width: 200,
      height: 200,
      padding: 10,
      showOutline: true,
      showCharacter: false,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 300,
      charDataLoader: (_char, onLoad) => onLoad(charData),
    });
    writer.animateCharacter();
    return () => {
      element.innerHTML = '';
    };
  }, [answered, char, charData]);

  const restart = () => {
    sounds.playTap();
    setSession({ id: createSessionId(), chars: strokeCountCharacters(lesson?.cards || []) });
    setIndex(0);
    setAnswered(null);
    setScore(0);
  };

  const next = () => {
    sounds.playTap();
    setIndex((prev) => prev + 1);
    setAnswered(null);
  };

  if (!session.chars.length) {
    return (
      <section className="strokes-screen">
        <p className="empty">Cette leçon n’a pas de caractère seul à compter.</p>
      </section>
    );
  }

  if (!char) {
    return (
      <section className="strokes-screen" aria-label="Résultat">
        <h2 className="strokes-title">Bravo !</h2>
        <p className="strokes-score">{score}/{session.chars.length}</p>
        <button type="button" className="button ui-pressable" onClick={restart}>Recommencer</button>
      </section>
    );
  }

  const choose = (value) => {
    if (answered || !count) return;
    const correct = value === count;
    if (correct) sounds.playSuccess();
    else sounds.playError();
    setAnswered(value);
    if (correct) setScore((prev) => prev + 1);
    logQuizEvent({
      profileId: profile?.id,
      deckId: lesson?.id,
      sessionId: session.id,
      charId: char,
      hanzi: char,
      questionType: 'stroke-count',
      correct,
      mistakes: Math.abs(value - count),
    });
  };

  return (
    <section className="strokes-screen" aria-label={`Compter les traits ${lesson?.title || ''}`}>
      <div className="strokes-progress">
        <span>Caractère {index + 1}/{session.chars.length}</span>
        <span>{score} juste{score > 1 ? 's' : ''}</span>
      </div>
      <p className="strokes-prompt">Combien de traits ?</p>

      {answered ? (
        // Keyed apart: hanzi-writer fills this box itself, React must not reuse it for the character.
        <div key="animation" className="strokes-animation" ref={animationRef} aria-label={`${char} tracé trait par trait`} />
      ) : (
        <button key="char" type="button" className="strokes-char ui-pressable" onClick={() => speakHanzi(char)} aria-label={`${char}, écouter`}>
          {char}
        </button>
      )}
      <button type="button" className="strokes-pinyin ui-pressable" onClick={() => speakHanzi(char)}>
        {formatPinyinDisplay((lesson?.cards || []).find((card) => card.hanzi === char)?.pinyin || '') || pinyinFromText(char)}
      </button>

      {charData === 'error' ? (
        <div className="strokes-feedback">
          <p>Les traits de {char} n’ont pas pu être chargés (connexion ?).</p>
          <button type="button" className="button secondary ui-pressable" onClick={next}>Passer</button>
        </div>
      ) : (
        <div className="strokes-options">
          {(charData ? options : [1, 2, 3, 4]).map((value) => {
            const state = answered ? (value === count ? 'correct' : value === answered ? 'wrong' : '') : '';
            return (
              <button
                key={value}
                type="button"
                className={`strokes-option ui-pressable ${state}`}
                disabled={!charData || Boolean(answered)}
                onClick={() => choose(value)}
              >
                {charData ? value : '…'}
              </button>
            );
          })}
        </div>
      )}

      {answered ? (
        <div className="strokes-feedback">
          <p className={answered === count ? 'strokes-ok' : 'strokes-ko'}>
            {answered === count ? 'Bravo !' : 'Pas tout à fait.'} <span className="strokes-feedback-char">{char}</span> a {count} trait{count > 1 ? 's' : ''}.
          </p>
          <button type="button" className="button ui-pressable" onClick={next}>
            {index + 1 >= session.chars.length ? 'Voir mon score' : 'Suivant ►'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
