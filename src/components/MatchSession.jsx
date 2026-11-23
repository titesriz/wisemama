import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { PAIR_KINDS, availableKinds, buildMatchSession, isRightPair } from '../lib/matchEngine.js';
import { createSessionId, logQuizEvent } from '../lib/quizLog.js';
import '../styles/match.css';

const PROMPTS = {
  'pinyin-char': 'Relie chaque pinyin à son caractère',
  'char-meaning': 'Relie chaque caractère à son sens',
  'sound-char': 'Écoute, puis relie chaque son à son caractère',
  'color-char': 'Relie chaque couleur à son caractère',
  'image-char': 'Relie chaque dessin à son caractère',
};

const MIX = 'mix';
const FEEDBACK_MS = 700;

/**
 * Association exercise (module 22, matchEngine.js): pick a kind of pairs
 * (or a mix), then link the two columns screen after screen. A wrong pair
 * only counts as a mistake; the child tries again straight away. Every
 * pair goes to the results journal (quizLog.js) as match-<kind>.
 *
 * kinds: the kinds offered for this deck (those the words support are kept).
 */
export default function MatchSession({
  profile,
  deckId,
  title = '',
  words = [],
  kinds = Object.keys(PAIR_KINDS),
  maxPairs = Infinity,
  emptyMessage = 'Pas assez de mots pour associer.',
}) {
  const sounds = useUiSounds();
  const { convert } = useScriptMode();
  const offered = useMemo(() => availableKinds(words, kinds), [words, kinds]);

  const [choice, setChoice] = useState(null); // a kind, or MIX
  const [screens, setScreens] = useState([]);
  const [screenIndex, setScreenIndex] = useState(0);
  const [selected, setSelected] = useState(null); // { side: 'left' | 'right', id }
  const [matched, setMatched] = useState(() => new Set());
  const [wrong, setWrong] = useState(null); // { left, right }
  const [mistakes, setMistakes] = useState({});
  const [results, setResults] = useState([]); // { id, kind, mistakes }
  const sessionIdRef = useRef('');
  const timerRef = useRef(null);
  const boardRef = useRef(null);
  const [links, setLinks] = useState([]); // { id, d }: a curve per matched pair

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  // Each matched pair is joined by a curve, from the right edge of its left
  // item to the left edge of its right item, measured on screen (again when
  // the window is resized).
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) {
      setLinks([]);
      return undefined;
    }
    const measure = () => {
      const box = board.getBoundingClientRect();
      const itemOf = (side, id) => [...board.querySelectorAll(`[data-side="${side}"]`)].find((el) => el.dataset.id === id);
      setLinks([...matched].map((id) => {
        const left = itemOf('left', id);
        const right = itemOf('right', id);
        if (!left || !right) return null;
        const a = left.getBoundingClientRect();
        const b = right.getBoundingClientRect();
        const x1 = a.right - box.left;
        const y1 = a.top + a.height / 2 - box.top;
        const x2 = b.left - box.left;
        const y2 = b.top + b.height / 2 - box.top;
        const mid = (x1 + x2) / 2;
        return { id, d: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}` };
      }).filter(Boolean));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [matched, screenIndex, choice]);

  const start = (nextChoice) => {
    sounds.playTap();
    const kindList = nextChoice === MIX ? offered : [nextChoice];
    sessionIdRef.current = createSessionId();
    setChoice(nextChoice);
    setScreens(buildMatchSession(words, kindList, { maxPairs }));
    setScreenIndex(0);
    setSelected(null);
    setMatched(new Set());
    setWrong(null);
    setMistakes({});
    setResults([]);
  };

  if (offered.length === 0) {
    return <p className="empty">{emptyMessage}</p>;
  }

  if (!choice) {
    return (
      <section className="match-screen" aria-label={`Associer ${title}`}>
        <h2 className="match-title">Associer{title ? ` · ${title}` : ''}</h2>
        <p className="match-prompt">Que veux-tu relier ?</p>
        <div className="match-choices">
          {offered.map((kind) => (
            <button key={kind} type="button" className="match-choice ui-pressable" onClick={() => start(kind)}>
              {PAIR_KINDS[kind].label}
            </button>
          ))}
          {offered.length > 1 ? (
            <button type="button" className="match-choice match-choice-mix ui-pressable" onClick={() => start(MIX)}>
              Mélange
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  const screen = screens[screenIndex];

  if (!screen) {
    const firstTry = results.filter((result) => result.mistakes === 0).length;
    const totalMistakes = results.reduce((sum, result) => sum + result.mistakes, 0);
    return (
      <section className="match-screen" aria-label="Résultat de l’association">
        <h2 className="match-title">Bravo !</h2>
        <p className="match-score">{firstTry}/{results.length}</p>
        <p className="match-prompt">
          paires trouvées du premier coup
          {totalMistakes ? ` · ${totalMistakes} erreur${totalMistakes > 1 ? 's' : ''} en tout` : ' · aucune erreur'}
        </p>
        <div className="match-choices">
          <button type="button" className="button ui-pressable" onClick={() => start(choice)}>
            Recommencer
          </button>
          <button
            type="button"
            className="button secondary ui-pressable"
            onClick={() => {
              sounds.playTap();
              setChoice(null);
            }}
          >
            Changer de type
          </button>
        </div>
      </section>
    );
  }

  const sides = PAIR_KINDS[screen.kind];
  const wordById = new Map(screen.pairs.map((word) => [word.id, word]));
  const busy = Boolean(wrong);

  const finishPair = (word) => {
    const pairMistakes = mistakes[word.id] || 0;
    logQuizEvent({
      profileId: profile?.id,
      deckId,
      sessionId: sessionIdRef.current,
      charId: word.id,
      hanzi: word.hanzi,
      questionType: `match-${screen.kind}`,
      correct: pairMistakes === 0,
      mistakes: pairMistakes,
    });
    setResults((prev) => [...prev, { id: word.id, kind: screen.kind, mistakes: pairMistakes }]);
    const nextMatched = new Set(matched);
    nextMatched.add(word.id);
    setMatched(nextMatched);
    if (nextMatched.size === screen.pairs.length) {
      timerRef.current = window.setTimeout(() => {
        setScreenIndex((prev) => prev + 1);
        setMatched(new Set());
        setSelected(null);
      }, FEEDBACK_MS);
    }
  };

  const tap = (side, id) => {
    if (busy || matched.has(id)) return;
    const word = wordById.get(id);
    if (sides[side] === 'sound') speakHanzi(word.hanzi);
    if (!selected || selected.side === side) {
      if (sides[side] !== 'sound') sounds.playTap();
      setSelected(selected?.side === side && selected.id === id ? null : { side, id });
      return;
    }
    const leftId = side === 'left' ? id : selected.id;
    const rightId = side === 'right' ? id : selected.id;
    setSelected(null);
    if (isRightPair(screen, leftId, rightId)) {
      sounds.playSuccess();
      speakHanzi(wordById.get(leftId).hanzi);
      finishPair(wordById.get(leftId));
      return;
    }
    sounds.playError();
    setMistakes((prev) => ({ ...prev, [leftId]: (prev[leftId] || 0) + 1 }));
    setWrong({ left: leftId, right: rightId });
    timerRef.current = window.setTimeout(() => setWrong(null), FEEDBACK_MS);
  };

  const renderContent = (sideKind, word) => {
    switch (sideKind) {
      case 'pinyin':
        return <span className="match-pinyin">{formatPinyinDisplay(word.pinyin)}</span>;
      case 'hanzi':
        return <span className="match-hanzi">{convert(word.hanzi)}</span>;
      case 'meaning':
        return <span className="match-meaning">{word.french}</span>;
      case 'sound':
        return <span className="match-sound" aria-hidden="true">🔊</span>;
      case 'swatch':
        return <span className="match-swatch" style={{ background: word.colorHex }} aria-hidden="true" />;
      case 'image':
        return <img className="match-image" src={word.iconUrl} alt="" />;
      default:
        return null;
    }
  };

  const labelOf = (sideKind, word) => {
    if (sideKind === 'sound') return 'Écouter';
    if (sideKind === 'swatch' || sideKind === 'image') return word.french || 'image';
    return undefined;
  };

  const renderColumn = (side) => (
    <div className={`match-column match-column-${side}`}>
      {screen[side].map((id) => {
        const word = wordById.get(id);
        const state = matched.has(id)
          ? 'matched'
          : wrong?.[side] === id
            ? 'wrong'
            : selected?.side === side && selected.id === id
              ? 'selected'
              : '';
        return (
          <button
            key={id}
            type="button"
            className={`match-item match-item-${sides[side]} ui-pressable ${state}`}
            data-side={side}
            data-id={id}
            onClick={() => tap(side, id)}
            disabled={matched.has(id)}
            aria-pressed={state === 'selected'}
            aria-label={labelOf(sides[side], word)}
          >
            {renderContent(sides[side], word)}
          </button>
        );
      })}
    </div>
  );

  const pairsDone = results.length;
  const pairsTotal = screens.reduce((sum, item) => sum + item.pairs.length, 0);

  return (
    <section className="match-screen" aria-label={`Associer ${title}`}>
      <div className="match-progress">
        <span>Écran {screenIndex + 1}/{screens.length}</span>
        <span>{pairsDone}/{pairsTotal} paires</span>
      </div>
      <p className="match-prompt">{PROMPTS[screen.kind]}</p>
      <div className="match-board" ref={boardRef}>
        {renderColumn('left')}
        {renderColumn('right')}
        <svg className="match-links" aria-hidden="true">
          {links.map((link) => (
            <path key={link.id} className="match-link" d={link.d} pathLength="1" />
          ))}
        </svg>
      </div>
    </section>
  );
}
