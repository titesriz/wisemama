import { useEffect, useRef, useState } from 'react';
import { useUiSounds } from '../hooks/useUiSounds.js';
import { useExerciseInProgress } from '../hooks/useExerciseInProgress.js';
import { speakHanzi } from '../lib/ttsFallback.js';
import { numberPinyin, toChinese } from '../lib/chineseNumbers.js';
import { BOARD_SIZE, COLUMNS, LADDERS, SNAKES, afterJump, boardRows, bounces, landing, nextArrow, rollDie } from '../lib/numbersLadder.js';
import '../styles/numbers-ladder.css';

const ROWS = boardRows();
const ROW_COUNT = ROWS.length;
const DIE_FACES = ['', '一', '二', '三', '四', '五', '六'];
const ARROWS = { right: '→', left: '←', up: '↑' };
// Two tokens: the child and Panda (who plays by itself), or two children
// taking turns on the same iPad (« 2 joueurs », Anna 2026-12-12).
const PLAYERS = {
  solo: {
    child: { token: '🐰', name: 'Toi' },
    panda: { token: '🐼', name: 'Panda' },
  },
  duo: {
    child: { token: '🐰', name: 'Joueur 1' },
    panda: { token: '🐱', name: 'Joueur 2' },
  },
};

// A square's center on the board drawing (viewBox 600 x 500).
function centerOf(square) {
  const row = ROWS.findIndex((cells) => cells.includes(square));
  const col = ROWS[row].indexOf(square);
  return { x: (col + 0.5) * (600 / COLUMNS), y: (row + 0.5) * (500 / ROW_COUNT) };
}

function Ladder({ from, to }) {
  const a = centerOf(from);
  const b = centerOf(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const nx = (-dy / length) * 12;
  const ny = (dx / length) * 12;
  const rungs = Math.max(3, Math.round(length / 34));
  return (
    <g className="nl-ladder">
      <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} />
      <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} />
      {Array.from({ length: rungs }, (_, i) => {
        const t = (i + 1) / (rungs + 1);
        return <line key={i} x1={a.x + dx * t + nx} y1={a.y + dy * t + ny} x2={a.x + dx * t - nx} y2={a.y + dy * t - ny} />;
      })}
    </g>
  );
}

function Snake({ from, to }) {
  const a = centerOf(from);
  const b = centerOf(to);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const path = `M${a.x},${a.y} Q${mx + 70},${(a.y + my) / 2} ${mx},${my} T${b.x},${b.y}`;
  return (
    <g className="nl-snake">
      <path d={path} />
      <circle cx={a.x} cy={a.y} r="11" />
    </g>
  );
}

/**
 * « Serpents et échelles des chiffres » (Jeux, Anna 2026-12-12): the
 * squares are written in Chinese. The die says its number; the child taps
 * the square she lands on (after two misses it lights up). Panda plays
 * the other token by itself, or a second child plays it (« 2 joueurs »).
 * A roll past 三十 comes back the steps left. Nothing is recorded: it is a game.
 */
export default function NumbersLadderPage() {
  const sounds = useUiSounds();
  const [positions, setPositions] = useState({ child: 0, panda: 0 });
  const [turn, setTurn] = useState('child');
  const [phase, setPhase] = useState('roll'); // roll | find | moving | won
  const [roll, setRoll] = useState(0);
  const [misses, setMisses] = useState(0);
  const [message, setMessage] = useState('Lance le dé !');
  const [showDigits, setShowDigits] = useState(false);
  const [missFlash, setMissFlash] = useState(0);
  const [mode, setMode] = useState('solo'); // solo (with Panda) | duo
  const players = PLAYERS[mode];
  // Leaving the board asks first (« Quitter le jeu ? »), until someone wins.
  useExerciseInProgress(phase !== 'won', 'game');
  const human = (who) => who === 'child' || mode === 'duo';
  const yourTurn = (who) => (mode === 'duo' ? `${players[who].token} ${players[who].name} : lance le dé !` : 'À toi : lance le dé !');
  const timers = useRef([]);
  // Panda's turn runs from a timer: it reads the positions here, fresh.
  const positionsRef = useRef(positions);
  useEffect(() => { positionsRef.current = positions; }, [positions]);
  const later = (fn, ms) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const sayNumber = (n) => speakHanzi(toChinese(n));
  const target = landing(positions[turn], roll);

  // Lands on `square`, then a ladder or a snake, then the next turn.
  const moveTo = (who, square) => {
    setPhase('moving');
    setPositions((prev) => ({ ...prev, [who]: square }));
    sayNumber(square);
    const jumped = afterJump(square);
    const finish = (finalSquare) => {
      if (finalSquare >= BOARD_SIZE) {
        sounds.playSuccess();
        setPhase('won');
        if (mode === 'duo') setMessage(`Bravo ${players[who].token} ${players[who].name}, tu as gagné ! 🎉`);
        else setMessage(who === 'child' ? 'Bravo, tu as gagné ! 🎉' : 'Panda a gagné ! On rejoue ?');
        return;
      }
      const next = who === 'child' ? 'panda' : 'child';
      setTurn(next);
      setRoll(0);
      setMisses(0);
      setPhase('roll');
      setMessage(human(next) ? yourTurn(next) : 'Au tour de Panda…');
      if (!human(next)) later(() => pandaTurn(), 900);
    };
    if (jumped !== square) {
      later(() => {
        if (jumped > square) {
          sounds.playSuccess();
          setMessage(`Une échelle ! ${toChinese(square)} → ${toChinese(jumped)} 🪜`);
        } else {
          sounds.playError();
          setMessage(`Un serpent ! ${toChinese(square)} → ${toChinese(jumped)} 🐍`);
        }
        setPositions((prev) => ({ ...prev, [who]: jumped }));
        sayNumber(jumped);
        later(() => finish(jumped), 1400);
      }, 1000);
      return;
    }
    later(() => finish(square), 900);
  };

  const pandaTurn = () => {
    const value = rollDie();
    setRoll(value);
    speakHanzi(DIE_FACES[value]);
    const from = positionsRef.current.panda;
    setMessage(bounces(from, value) ? `Panda fait ${DIE_FACES[value]}, va jusqu'à 三十 et recule` : `Panda fait ${DIE_FACES[value]}`);
    later(() => moveTo('panda', landing(from, value)), 1300);
  };

  const throwDie = () => {
    if (!human(turn) || phase !== 'roll') return;
    const value = rollDie();
    sounds.playTap();
    setRoll(value);
    setMisses(0);
    speakHanzi(DIE_FACES[value]);
    setPhase('find');
    setMessage(bounces(positions[turn], value)
      ? `${DIE_FACES[value]} ! Va jusqu'à 三十 puis recule : touche la case où tu arrives.`
      : `${DIE_FACES[value]} ! Touche la case où tu arrives.`);
  };

  const tapSquare = (square) => {
    if (phase === 'roll' || phase === 'find') sayNumber(square);
    if (!human(turn) || phase !== 'find') return;
    if (square === target) {
      sounds.playSuccess();
      moveTo(turn, square);
      return;
    }
    sounds.playError();
    setMisses((count) => count + 1);
    setMissFlash((count) => count + 1);
    setMessage(misses + 1 >= 2 ? 'Regarde la case qui brille ✨' : `Pas là : compte ${DIE_FACES[roll]} cases depuis ton ${players[turn].token}${bounces(positions[turn], roll) ? ', et recule après 三十' : ''}.`);
  };

  const restart = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    sounds.playTap();
    setPositions({ child: 0, panda: 0 });
    setTurn('child');
    setPhase('roll');
    setRoll(0);
    setMisses(0);
    setMessage('Lance le dé !');
  };

  // Changing the players starts a new game.
  const chooseMode = (next) => {
    if (next === mode) return;
    restart();
    setMode(next);
    setMessage(next === 'duo' ? `${PLAYERS.duo.child.token} ${PLAYERS.duo.child.name} : lance le dé !` : 'Lance le dé !');
  };

  return (
    <section className="nl-page">
      <header className="nl-head">
        <h1>Serpents et échelles</h1>
        <div className="nl-modes" role="group" aria-label="Joueurs">
          <button type="button" className={`nl-mode ui-pressable${mode === 'solo' ? ' is-on' : ''}`} aria-pressed={mode === 'solo'} onClick={() => chooseMode('solo')}>
            🐼 Contre Panda
          </button>
          <button type="button" className={`nl-mode ui-pressable${mode === 'duo' ? ' is-on' : ''}`} aria-pressed={mode === 'duo'} onClick={() => chooseMode('duo')}>
            👫 2 joueurs
          </button>
        </div>
        <label className="nl-digits-toggle">
          <input id="nl-show-digits" type="checkbox" checked={showDigits} onChange={(event) => setShowDigits(event.target.checked)} />
          Aide : 1, 2, 3
        </label>
      </header>

      <div className="nl-bar">
        <button
          type="button"
          className={`nl-die ui-pressable${phase === 'roll' && human(turn) ? ' is-ready' : ''}`}
          onClick={throwDie}
          disabled={!human(turn) || phase !== 'roll'}
          aria-label={roll ? `Dé : ${DIE_FACES[roll]}` : 'Lancer le dé'}
        >
          {roll ? <span lang="zh">{DIE_FACES[roll]}</span> : '🎲'}
          {roll ? <small>{numberPinyin(DIE_FACES[roll])}</small> : <small>Lancer</small>}
        </button>
        <p key={missFlash} className={`nl-message${missFlash && phase === 'find' ? ' is-miss' : ''}`} aria-live="polite">{message}</p>
        <div className="nl-starts" aria-label="Départ">
          {Object.entries(players).map(([who, player]) => (
            <span key={who} className={`nl-start${turn === who ? ' is-turn' : ''}`}>
              {player.token} {player.name}{positions[who] === 0 ? ' · départ' : ''}
            </span>
          ))}
        </div>
      </div>

      <div className="nl-board">
        <div className="nl-grid" style={{ gridTemplateColumns: `repeat(${COLUMNS}, 1fr)` }}>
          {ROWS.flat().map((square) => {
            const hint = phase === 'find' && misses >= 2 && square === target;
            const jump = LADDERS[square] ? 'is-ladder' : SNAKES[square] ? 'is-snake' : '';
            return (
              <button
                key={square}
                type="button"
                className={`nl-square ui-pressable ${jump}${hint ? ' is-hint' : ''}${square === BOARD_SIZE ? ' is-goal' : ''}`}
                onClick={() => tapSquare(square)}
                aria-label={`Case ${toChinese(square)}`}
              >
                <span className="nl-square-zh" lang="zh">{toChinese(square)}</span>
                {showDigits ? <span className="nl-square-digit">{square}</span> : null}
                {nextArrow(square, ROWS) ? (
                  <span className={`nl-square-arrow is-${nextArrow(square, ROWS)}`} aria-hidden="true">{ARROWS[nextArrow(square, ROWS)]}</span>
                ) : null}
                <span className="nl-tokens">
                  {Object.entries(players).map(([who, player]) => (positions[who] === square ? <span key={who}>{player.token}</span> : null))}
                </span>
              </button>
            );
          })}
        </div>
        <svg className="nl-drawing" viewBox="0 0 600 500" preserveAspectRatio="none" aria-hidden="true">
          {Object.entries(LADDERS).map(([from, to]) => <Ladder key={from} from={Number(from)} to={to} />)}
          {Object.entries(SNAKES).map(([from, to]) => <Snake key={from} from={Number(from)} to={to} />)}
        </svg>
      </div>

      {phase === 'won' ? (
        <button type="button" className="nl-again ui-pressable" onClick={restart}>Rejouer 🎲</button>
      ) : null}
    </section>
  );
}
