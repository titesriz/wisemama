import { useEffect, useRef, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { numberPinyin } from '../lib/chineseNumbers.js';
import { rollDie } from '../lib/numbersLadder.js';
import {
  HANGAR, HOME, PLAYER_START, SIDE, TRACK, capturedBy, cellOf, colorOf, hasWon, movablePlanes, pandaChoice, planMove, squareOf,
} from '../lib/planeGame.js';
import '../styles/plane-game.css';

const DIE_FACES = ['', '一', '二', '三', '四', '五', '六'];
const OTHER = { red: 'blue', blue: 'red' };
const PLAYERS = {
  solo: { red: { name: 'Toi', mark: '✈️' }, blue: { name: 'Panda', mark: '🐼' } },
  duo: { red: { name: 'Joueur 1', mark: '✈️' }, blue: { name: 'Joueur 2', mark: '✈️' } },
};
const FRESH = () => ({ red: [HANGAR, HANGAR], blue: [HANGAR, HANGAR] });
const STEP_MS = 320;

// Ring squares by board cell, to draw the 8 x 8 board.
const SQUARE_AT = new Map(Array.from({ length: TRACK }, (_, square) => {
  const { row, col } = cellOf(square);
  return [`${row},${col}`, square];
}));

/**
 * « Le jeu de l'avion » (飞行棋, Jeux, Anna 2026-12-12): the die says its
 * number in Chinese, the squares are 红 黄 蓝 绿 and each landing says its
 * colour. Rules in planeGame.js. Against Panda (who plays by itself) or
 * two players on the same iPad. Nothing is recorded: it is a game.
 */
export default function PlaneGamePage() {
  const sounds = useUiSounds();
  const [mode, setMode] = useState('solo');
  const [planes, setPlanes] = useState(FRESH);
  const [turn, setTurn] = useState('red');
  const [phase, setPhase] = useState('roll'); // roll | choose | moving | won
  const [roll, setRoll] = useState(0);
  const [message, setMessage] = useState('Lance le dé ! Il faut un 六 pour décoller.');
  const players = PLAYERS[mode];
  const human = (who) => who === 'red' || mode === 'duo';
  useExerciseInProgress(phase !== 'won', 'game');

  const timers = useRef([]);
  const planesRef = useRef(planes);
  useEffect(() => { planesRef.current = planes; }, [planes]);
  const later = (fn, ms) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const who = (player) => (mode === 'duo' || player === 'blue' ? players[player].name : 'Tu');
  const rollPrompt = (player) => (human(player)
    ? `${mode === 'duo' ? `${players[player].name} : ` : 'À toi : '}lance le dé !`
    : 'Au tour de Panda…');

  const endTurn = (player, again) => {
    const next = again ? player : OTHER[player];
    setTurn(next);
    setRoll(0);
    setPhase('roll');
    setMessage(again ? `${DIE_FACES[6]} : ${who(player) === 'Tu' ? 'tu relances' : `${who(player)} relance`} !` : rollPrompt(next));
    if (!human(next)) later(() => pandaTurn(), 1100);
  };

  // Flies plane `index` of `player` along its path, then colour, jump, capture.
  const runMove = (player, index, value) => {
    const plan = planMove(player, planesRef.current[player][index], value);
    if (!plan) return;
    setPhase('moving');
    plan.path.forEach((steps, i) => {
      later(() => {
        setPlanes((prev) => ({ ...prev, [player]: prev[player].map((s, k) => (k === index ? steps : s)) }));
        sounds.playTap();
      }, (i + 1) * STEP_MS);
    });
    later(() => {
      const other = OTHER[player];
      const square = squareOf(player, plan.steps);
      const mine = planesRef.current[player].map((s, k) => (k === index ? plan.steps : s));
      if (plan.steps >= HOME) {
        sounds.playSuccess();
        setMessage(`${who(player) === 'Tu' ? 'Ton avion est arrivé' : `L'avion de ${who(player)} est arrivé`} ! 🏁`);
      } else {
        const color = colorOf(square);
        speakHanzi(color.word);
        setMessage(plan.jumped
          ? `${color.word} ${color.pinyin}sè, sa couleur : il saute ! 🛫`
          : `${color.word} ${color.pinyin}sè (${color.french})`);
        const caught = capturedBy(square, other, planesRef.current[other]);
        if (caught.length) {
          sounds.playError();
          setPlanes((prev) => ({ ...prev, [other]: prev[other].map((s, k) => (caught.includes(k) ? HANGAR : s)) }));
          setMessage(`${color.word} : ${mode === 'solo' && other === 'red' ? 'ton avion' : `l'avion de ${players[other].name}`} retourne au hangar ! 💥`);
        }
      }
      if (hasWon(mine)) {
        later(() => {
          sounds.playSuccess();
          setPhase('won');
          setMessage(mode === 'duo' || player === 'red'
            ? `Bravo${mode === 'duo' ? ` ${players[player].name}` : ''}, tu as gagné ! 🎉`
            : 'Panda a gagné ! On rejoue ?');
        }, 900);
        return;
      }
      later(() => endTurn(player, value === 6), 1500);
    }, (plan.path.length + 1) * STEP_MS);
  };

  const pandaTurn = () => {
    const value = rollDie();
    setRoll(value);
    speakHanzi(DIE_FACES[value]);
    const current = planesRef.current;
    const choice = pandaChoice('blue', current.blue, value, 'red', current.red);
    if (choice === null) {
      setMessage(`Panda fait ${DIE_FACES[value]} : il ne peut pas bouger.`);
      later(() => endTurn('blue', false), 1600);
      return;
    }
    setMessage(`Panda fait ${DIE_FACES[value]}`);
    later(() => runMove('blue', choice, value), 1200);
  };

  const throwDie = () => {
    if (!human(turn) || phase !== 'roll') return;
    const value = rollDie();
    sounds.playTap();
    setRoll(value);
    speakHanzi(DIE_FACES[value]);
    const options = movablePlanes(turn, planes[turn], value);
    if (!options.length) {
      setPhase('moving');
      setMessage(`${DIE_FACES[value]} : il faut un 六 pour décoller.`);
      later(() => endTurn(turn, false), 1800);
      return;
    }
    setPhase('choose');
    setMessage(`${DIE_FACES[value]} ! Touche l'avion qui avance.`);
  };

  const tapPlane = (player, index) => {
    if (phase !== 'choose' || player !== turn || !human(player)) return;
    if (!movablePlanes(player, planes[player], roll).includes(index)) return;
    runMove(player, index, roll);
  };

  const restart = (nextMode = mode) => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    sounds.playTap();
    setMode(nextMode);
    setPlanes(FRESH());
    setTurn('red');
    setPhase('roll');
    setRoll(0);
    setMessage(`${nextMode === 'duo' ? 'Joueur 1 : l' : 'L'}ance le dé ! Il faut un 六 pour décoller.`);
  };

  const movable = phase === 'choose' ? movablePlanes(turn, planes[turn], roll) : [];
  const planeButton = (player, index) => {
    const can = movable.includes(index) && player === turn;
    return (
      <button
        key={`${player}-${index}`}
        type="button"
        className={`pg-plane is-${player}${can ? ' is-movable' : ''}`}
        onClick={() => tapPlane(player, index)}
        disabled={!can}
        aria-label={`Avion ${index + 1} de ${players[player].name}`}
      >
        {players[player].mark}
      </button>
    );
  };

  const cells = [];
  for (let row = 0; row < SIDE; row += 1) {
    for (let col = 0; col < SIDE; col += 1) {
      const square = SQUARE_AT.get(`${row},${col}`);
      if (square === undefined) continue;
      const color = colorOf(square);
      const start = Object.entries(PLAYER_START).find(([, at]) => at === square)?.[0];
      cells.push(
        <div
          key={square}
          className={`pg-cell is-${color.id}${start ? ` is-start-${start}` : ''}`}
          style={{ gridRow: row + 1, gridColumn: col + 1 }}
        >
          <span className="pg-cell-zh" lang="zh">{color.hanzi}</span>
          {start ? <span className="pg-cell-start">départ</span> : null}
          <span className="pg-cell-planes">
            {['red', 'blue'].flatMap((player) => planes[player]
              .map((steps, index) => (squareOf(player, steps) === square ? planeButton(player, index) : null))
              .filter(Boolean))}
          </span>
        </div>,
      );
    }
  }

  return (
    <section className="pg-page">
      <header className="pg-head">
        <h1>Le jeu de l'avion</h1>
        <div className="pg-modes" role="group" aria-label="Joueurs">
          <button type="button" className={`pg-mode ui-pressable${mode === 'solo' ? ' is-on' : ''}`} aria-pressed={mode === 'solo'} onClick={() => mode !== 'solo' && restart('solo')}>
            🐼 Contre Panda
          </button>
          <button type="button" className={`pg-mode ui-pressable${mode === 'duo' ? ' is-on' : ''}`} aria-pressed={mode === 'duo'} onClick={() => mode !== 'duo' && restart('duo')}>
            👫 2 joueurs
          </button>
        </div>
      </header>

      <div className="pg-bar">
        <button
          type="button"
          className={`pg-die ui-pressable${phase === 'roll' && human(turn) ? ' is-ready' : ''}`}
          onClick={throwDie}
          disabled={!human(turn) || phase !== 'roll'}
          aria-label={roll ? `Dé : ${DIE_FACES[roll]}` : 'Lancer le dé'}
        >
          {roll ? <span lang="zh">{DIE_FACES[roll]}</span> : '🎲'}
          {roll ? <small>{numberPinyin(DIE_FACES[roll])}</small> : <small>Lancer</small>}
        </button>
        <p className="pg-message" aria-live="polite">{message}</p>
        <div className="pg-players">
          {['red', 'blue'].map((player) => (
            <span key={player} className={`pg-player is-${player}${turn === player ? ' is-turn' : ''}`}>
              {players[player].name} · 🏁 {planes[player].filter((s) => s >= HOME).length} / 2
            </span>
          ))}
        </div>
      </div>

      <div className="pg-board" style={{ gridTemplateColumns: `repeat(${SIDE}, 1fr)`, gridTemplateRows: `repeat(${SIDE}, 1fr)` }}>
        {cells}
        <div className="pg-center" style={{ gridRow: `2 / ${SIDE}`, gridColumn: `2 / ${SIDE}` }}>
          {['red', 'blue'].map((player) => (
            <div key={player} className={`pg-hangar is-${player}`}>
              <span className="pg-hangar-label">Hangar de {players[player].name}</span>
              <span className="pg-hangar-planes">
                {planes[player].map((steps, index) => (steps === HANGAR ? planeButton(player, index) : null))}
              </span>
            </div>
          ))}
          <p className="pg-rules">六 pour décoller et rejouer · ta couleur : tu sautes · sur l'autre avion : il retourne au hangar</p>
        </div>
      </div>

      {phase === 'won' ? (
        <button type="button" className="pg-again ui-pressable" onClick={() => restart()}>Rejouer 🎲</button>
      ) : null}
    </section>
  );
}
