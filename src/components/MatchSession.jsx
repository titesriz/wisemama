import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { speakHanzi } from '../lib/ttsFallback.js';
import { formatPinyinDisplay } from '../lib/pinyinDisplay.js';
import { PAIR_KINDS, availableKinds, buildMatchSession, gradeScreen, isRightPair } from '../lib/matchEngine.js';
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
// How the pairs are corrected, remembered on this device. « Valider à la
// fin » by default: Eli prefers it, and corrected at once she taps until it
// turns green (Anna's test, 2026-12-09).
const CHECK_KEY = 'wisemama-match-check-v1';
const CHECK = { NOW: 'now', END: 'end' };

function readCheckMode() {
  try {
    return window.localStorage.getItem(CHECK_KEY) === CHECK.NOW ? CHECK.NOW : CHECK.END;
  } catch {
    return CHECK.END;
  }
}

/**
 * Association exercise (module 22, matchEngine.js): pick a kind of pairs
 * (or a mix), then link the two columns screen after screen. Two ways to
 * play, chosen on the first screen:
 * - corrected at once: a wrong pair only counts as a mistake; the child
 *   tries again straight away;
 * - « Valider » at the end of each screen: the child links every pair,
 *   can undo one by tapping a linked item, then validates; right pairs turn
 *   green, wrong ones red with the right answer dotted.
 * Every pair goes to the results journal (quizLog.js) as match-<kind>.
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
  const [checkMode, setCheckMode] = useState(readCheckMode);
  const [proposed, setProposed] = useState({}); // « Valider » mode: left id -> right id
  const [graded, setGraded] = useState(null); // « Valider » mode: gradeScreen() once validated
  const checkAtEnd = checkMode === CHECK.END;
  const sessionIdRef = useRef('');
  const timerRef = useRef(null);
  const boardRef = useRef(null);
  const [links, setLinks] = useState([]); // { id, d, wrong }: a curve per matched pair (and the wrong one)
  // Dragging from an item: { side, id, from: [x, y], to: [x, y], over }
  // in board coordinates; the line follows the finger.
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);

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
      let pairs;
      if (graded) {
        // Validated: the child's lines, green or red, and the right answer
        // dotted where they were wrong.
        pairs = graded.flatMap(({ id, chosen, right }) => [
          ...(chosen ? [{ id: `c-${id}`, leftId: id, rightId: chosen, tone: right ? '' : 'wrong' }] : []),
          ...(right ? [] : [{ id: `a-${id}`, leftId: id, rightId: id, tone: 'answer' }]),
        ]);
      } else if (checkAtEnd) {
        pairs = Object.entries(proposed).map(([leftId, rightId]) => ({ id: `p-${leftId}`, leftId, rightId, tone: 'proposed' }));
      } else {
        pairs = [...matched].map((id) => ({ id, leftId: id, rightId: id, tone: '' }));
        if (wrong) pairs.push({ id: 'wrong', leftId: wrong.left, rightId: wrong.right, tone: 'wrong' });
      }
      setLinks(pairs.map(({ id, leftId, rightId, tone }) => {
        const left = itemOf('left', leftId);
        const right = itemOf('right', rightId);
        if (!left || !right) return null;
        const a = left.getBoundingClientRect();
        const b = right.getBoundingClientRect();
        const x1 = a.right - box.left;
        const y1 = a.top + a.height / 2 - box.top;
        const x2 = b.left - box.left;
        const y2 = b.top + b.height / 2 - box.top;
        const mid = (x1 + x2) / 2;
        return { id, d: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`, tone };
      }).filter(Boolean));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [matched, wrong, screenIndex, choice, proposed, graded, checkAtEnd]);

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
    setProposed({});
    setGraded(null);
  };

  const chooseCheckMode = (mode) => {
    sounds.playTap();
    setCheckMode(mode);
    try {
      window.localStorage.setItem(CHECK_KEY, mode);
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  };

  useExerciseInProgress(
    Boolean(choice) && screenIndex < screens.length && (results.length > 0 || matched.size > 0 || Object.keys(proposed).length > 0),
  );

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
        <div className="match-check" role="radiogroup" aria-label="Correction">
          <span className="match-check-label">Correction</span>
          {[
            [CHECK.END, 'Valider à la fin'],
            [CHECK.NOW, 'Tout de suite'],
          ].map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={checkMode === mode}
              className={`match-check-option ui-pressable${checkMode === mode ? ' active' : ''}`}
              onClick={() => chooseCheckMode(mode)}
            >
              {label}
            </button>
          ))}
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
          {checkAtEnd ? 'paires justes' : 'paires trouvées du premier coup'}
          {checkAtEnd ? '' : totalMistakes ? ` · ${totalMistakes} erreur${totalMistakes > 1 ? 's' : ''} en tout` : ' · aucune erreur'}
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
  const busy = Boolean(wrong) || Boolean(graded);
  // « Valider » mode: the left id an item is linked to ('' if none).
  const linkedLeft = (side, id) => (side === 'left'
    ? (proposed[id] ? id : '')
    : Object.keys(proposed).find((leftId) => proposed[leftId] === id) || '');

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
    if (checkAtEnd && linkedLeft(side, id) && (!selected || selected.side === side)) {
      // Tapping a linked item (nothing picked in the other column) undoes
      // its line and picks it again.
      const leftId = linkedLeft(side, id);
      setProposed((prev) => {
        const next = { ...prev };
        delete next[leftId];
        return next;
      });
      if (sides[side] !== 'sound') sounds.playTap();
      setSelected({ side, id });
      return;
    }
    if (!selected || selected.side === side) {
      if (sides[side] !== 'sound') sounds.playTap();
      setSelected(selected?.side === side && selected.id === id ? null : { side, id });
      return;
    }
    const leftId = side === 'left' ? id : selected.id;
    const rightId = side === 'right' ? id : selected.id;
    setSelected(null);
    pairUp(leftId, rightId);
  };

  // « Valider » mode: a line is drawn, nothing is judged yet; an item
  // already linked elsewhere loses its old line.
  const propose = (leftId, rightId) => {
    sounds.playTap();
    setProposed((prev) => {
      const next = {};
      Object.entries(prev).forEach(([l, r]) => {
        if (l !== leftId && r !== rightId) next[l] = r;
      });
      next[leftId] = rightId;
      return next;
    });
  };
  const pairUp = (leftId, rightId) => (checkAtEnd ? propose(leftId, rightId) : judge(leftId, rightId));

  const validate = () => {
    const grades = gradeScreen(screen, proposed);
    grades.forEach(({ id, right }) => {
      const word = wordById.get(id);
      logQuizEvent({
        profileId: profile?.id,
        deckId,
        sessionId: sessionIdRef.current,
        charId: word.id,
        hanzi: word.hanzi,
        questionType: `match-${screen.kind}`,
        correct: right,
        mistakes: right ? 0 : 1,
      });
    });
    setResults((prev) => [...prev, ...grades.map(({ id, right }) => ({ id, kind: screen.kind, mistakes: right ? 0 : 1 }))]);
    setSelected(null);
    setGraded(grades);
    if (grades.every((grade) => grade.right)) sounds.playSuccess();
    else sounds.playError();
  };

  const nextScreen = () => {
    sounds.playTap();
    setGraded(null);
    setProposed({});
    setSelected(null);
    setScreenIndex((prev) => prev + 1);
  };

  // A pair proposed by a tap or a drag: right, it stays joined (green
  // line); wrong, a red line shows and goes.
  const judge = (leftId, rightId) => {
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

  // Dragging: press an item (it lights up), the line follows the finger,
  // the item under it lights up; released on an item of the other column,
  // the pair is judged. Barely moved, it is a tap.
  const boardPoint = (event) => {
    const box = boardRef.current.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const itemUnder = (event) => {
    const element = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-side]');
    return element && boardRef.current?.contains(element) ? { side: element.dataset.side, id: element.dataset.id } : null;
  };
  const onItemPointerDown = (event, side, id) => {
    if (busy || matched.has(id) || event.button > 0) return;
    const box = boardRef.current.getBoundingClientRect();
    const item = event.currentTarget.getBoundingClientRect();
    const from = [(side === 'left' ? item.right : item.left) - box.left, item.top + item.height / 2 - box.top];
    const start = { side, id, from, to: boardPoint(event), over: null, moved: false, x: event.clientX, y: event.clientY };
    dragRef.current = start;
    setDrag(start);
    const move = (moveEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const moved = current.moved || Math.hypot(moveEvent.clientX - current.x, moveEvent.clientY - current.y) > 10;
      const under = itemUnder(moveEvent);
      const over = under && under.side !== current.side && !matched.has(under.id) ? under.id : null;
      dragRef.current = { ...current, to: boardPoint(moveEvent), over, moved };
      setDrag(dragRef.current);
    };
    const up = (upEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      const current = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!current) return;
      if (!current.moved) {
        tap(current.side, current.id);
        return;
      }
      const under = itemUnder(upEvent);
      if (!under || under.side === current.side || matched.has(under.id)) return;
      setSelected(null);
      const leftId = current.side === 'left' ? current.id : under.id;
      const rightId = current.side === 'right' ? current.id : under.id;
      if (sides[under.side] === 'sound') speakHanzi(wordById.get(under.id).hanzi);
      pairUp(leftId, rightId);
    };
    const cancel = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      dragRef.current = null;
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };
  const dragLine = drag?.moved ? (() => {
    const [x1, y1] = drag.from;
    const [x2, y2] = drag.to;
    const mid = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
  })() : '';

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
        const grade = graded ? graded.find((item) => (side === 'left' ? item.id === id : item.chosen === id)) : null;
        const state = graded
          ? (grade ? (grade.right ? 'matched' : 'wrong') : '')
          : checkAtEnd && linkedLeft(side, id) && !(selected?.side === side && selected.id === id)
            ? 'linked'
            : matched.has(id)
          ? 'matched'
          : wrong?.[side] === id
            ? 'wrong'
            : (selected?.side === side && selected.id === id) || (drag?.side === side && drag.id === id)
              ? 'selected'
              : drag?.over === id && drag.side !== side
                ? 'target'
                : '';
        return (
          <button
            key={id}
            type="button"
            className={`match-item match-item-${sides[side]} ui-pressable ${state}`}
            data-side={side}
            data-id={id}
            onPointerDown={(event) => onItemPointerDown(event, side, id)}
            // Taps and drags come from the pointer; the keyboard still clicks.
            onClick={(event) => {
              if (event.detail === 0) tap(side, id);
            }}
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
            <path key={link.id} className={`match-link${link.tone ? ` ${link.tone}` : ''}`} d={link.d} pathLength={link.tone === 'answer' ? undefined : '1'} />
          ))}
          {dragLine ? <path className="match-link-live" d={dragLine} /> : null}
        </svg>
      </div>
      {checkAtEnd ? (
        <div className="match-validate">
          {graded ? (
            <>
              <p className="match-validate-score">
                {graded.filter((grade) => grade.right).length}/{graded.length} justes
              </p>
              <button type="button" className="button ui-pressable" onClick={nextScreen}>
                {screenIndex + 1 < screens.length ? 'Continuer' : 'Voir mon score'}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="button ui-pressable"
              onClick={validate}
              disabled={Object.keys(proposed).length < screen.pairs.length}
            >
              Valider
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
