import { useEffect, useState } from 'react';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { speakHanzi, speakText } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { contextReadings, readingsIn, wordPinyinInContext } from '../lib/contextPinyin.js';
import { getAllWords } from '../utils/database/vocabularyDB.js';
import { getCharacter } from '../utils/database/characterDB.js';
import PracticeWritingModal from './PracticeWritingModal.jsx';
import '../styles/word-card-popover.css';

/**
 * The card of a word in a small window over the lesson page (the
 * magnifier of a vocabulary line): the word, its pinyin and meanings
 * (tap to hear), and its linked cards - the characters of a word (你好 ->
 * 你, 好), or the lesson words using a character - to open in turn, with a
 * way back. Closes on ×, Escape or a tap outside.
 *   lessonWords: the lesson's words and characters [{ hanzi, pinyin, french, english }]
 *   lessonTitles: optional Map { hanzi: [lesson titles] }, to say where it is learnt
 */
export default function WordCardPopover({ hanzi, lessonWords = [], lessonTitles = null, onClose }) {
  const sounds = useUiSounds();
  const { convert } = useScriptMode();
  const [trail, setTrail] = useState([hanzi]);
  const [practicing, setPracticing] = useState(false);
  const current = trail[trail.length - 1];

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !practicing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, practicing]);

  const entryOf = (text) => {
    const fromLesson = lessonWords.find((word) => word.hanzi === text);
    if (fromLesson) return fromLesson;
    const record = getCharacter(text);
    return record ? { hanzi: text, pinyin: record.pinyin || '', french: record.french || '', english: record.english || '' } : { hanzi: text };
  };
  const entry = entryOf(current);
  const chars = Array.from(current);
  // A word: its pinyin as said (不客气 bú kè qi). A character: its readings,
  // and when opened from a word, the one used there.
  const shownPinyin = chars.length > 1 ? wordPinyinInContext(current, entry.pinyin) : formatPinyinDisplay(entry.pinyin || '');
  const readings = chars.length === 1 ? readingsIn(current, [...lessonWords, ...getAllWords()]) : [];
  const fromWord = trail.length > 1 ? trail[trail.length - 2] : '';
  const fromWordEntry = fromWord && Array.from(fromWord).length > 1 ? entryOf(fromWord) : null;
  const readingInWord = fromWordEntry
    ? contextReadings(fromWord, wordPinyinInContext(fromWord, fromWordEntry.pinyin).split(' '))[Array.from(fromWord).indexOf(current)]
    : '';
  const linked = chars.length > 1
    ? [...new Set(chars)]
    : [...new Set(lessonWords.filter((word) => word.hanzi !== current && Array.from(word.hanzi).length > 1 && word.hanzi.includes(current)).map((word) => word.hanzi))];

  const open = (text) => {
    sounds.playTap();
    setTrail((prev) => [...prev, text]);
  };

  return (
    <div className="word-card-backdrop" role="presentation" onClick={onClose}>
      <div className="word-card" role="dialog" aria-modal="true" aria-label={`Fiche de ${current}`} onClick={(event) => event.stopPropagation()}>
        <div className="word-card-bar">
          {trail.length > 1 ? (
            <button type="button" className="word-card-icon ui-pressable" onClick={() => setTrail((prev) => prev.slice(0, -1))} aria-label="Fiche précédente">
              ←
            </button>
          ) : <span />}
          <button type="button" className="word-card-icon ui-pressable" onClick={onClose} aria-label="Fermer la fiche">
            ×
          </button>
        </div>
        <button type="button" className="word-card-pinyin" onClick={() => speakHanzi(current)}>
          {shownPinyin}
        </button>
        {readings.length > 1 ? (
          <p className="word-card-readings">
            Se lit :{' '}
            {readings.map((reading, index) => (
              <span key={reading} className={reading === readingInWord ? 'word-card-reading-used' : ''}>
                {index ? ' · ' : ''}{reading}
              </span>
            ))}
          </p>
        ) : null}
        {readingInWord && fromWord ? (
          <p className="word-card-readings">Dans {convert(fromWord)} : <strong>{readingInWord}</strong></p>
        ) : null}
        <button type="button" className="word-card-hanzi" onClick={() => speakHanzi(current)} aria-label={`${current}, écouter`}>
          {convert(current)}
        </button>
        <div className="word-card-meanings">
          {entry.french ? (
            <button type="button" className="word-card-meaning" onClick={() => speakText(entry.french, 'fr')}>
              <span aria-hidden="true">🇫🇷</span> {entry.french}
            </button>
          ) : null}
          {entry.english ? (
            <button type="button" className="word-card-meaning" onClick={() => speakText(entry.english, 'en')}>
              <span aria-hidden="true">🇬🇧</span> {entry.english}
            </button>
          ) : null}
        </div>
        {lessonTitles?.get(current)?.length ? (
          <p className="word-card-lessons">Dans {lessonTitles.get(current).length > 1 ? 'les leçons' : 'la leçon'} : {lessonTitles.get(current).join(' · ')}</p>
        ) : null}
        <button
          type="button"
          className="word-card-practice ui-pressable"
          onClick={() => {
            sounds.playTap();
            setPracticing(true);
          }}
        >
          ✏️ M’exercer
        </button>
        {linked.length ? (
          <div className="word-card-linked">
            <span>{chars.length > 1 ? 'Les caractères' : 'Les mots avec ce caractère'}</span>
            <div className="word-card-chips">
              {linked.map((text) => (
                <button key={text} type="button" className="word-card-chip ui-pressable" onClick={() => open(text)}>
                  <span className="word-card-chip-hanzi">{convert(text)}</span>
                  <span>{entryOf(text).french || ''}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
      {practicing ? (
        <div onClick={(event) => event.stopPropagation()} role="presentation">
          <PracticeWritingModal hanzi={current} onClose={() => setPracticing(false)} />
        </div>
      ) : null}
    </div>
  );
}
