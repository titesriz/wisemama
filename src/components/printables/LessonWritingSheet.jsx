import { useEffect, useMemo, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import PrintSheet from '../PrintSheet.jsx';
import { useScriptMode } from '../../context/ScriptModeContext.jsx';
import { formatPinyinDisplay } from '../../lib/pinyinDisplay.js';
import { buildWritingSheetRows, writingSheetCells, WRITING_SHEET_SIZES } from '../../lib/printables/writingSheet.js';
import '../../styles/printables.css';

// One 田字格 box: a frame and a dashed cross, drawn in SVG so that it
// prints even when the browser leaves out background colours.
function TianzigeBox({ char, mode, sizeMm }) {
  return (
    <div className={`ws-box ws-box-${mode}`} style={{ width: `${sizeMm}mm`, height: `${sizeMm}mm` }}>
      <svg className="ws-box-grid" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0.75" y="0.75" width="98.5" height="98.5" fill="none" stroke="#9a9a9a" strokeWidth="1.5" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="#b5b5b5" strokeWidth="0.8" strokeDasharray="4 3" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="#b5b5b5" strokeWidth="0.8" strokeDasharray="4 3" />
      </svg>
      {mode !== 'blank' ? (
        <span className="ws-box-char" style={{ fontSize: `${sizeMm * 0.78}mm` }}>{char}</span>
      ) : null}
    </div>
  );
}

// The stroke order above a row (Anna, 2026-12-16): one small box per
// stroke, the strokes so far in grey and the new one in black, numbered.
// The strokes come from hanzi-writer's data (loaded from its CDN, like on
// the writing screen); nothing is drawn while they load or if they fail.
function StrokeGuide({ char }) {
  const [strokes, setStrokes] = useState(null);
  useEffect(() => {
    let alive = true;
    setStrokes(null);
    HanziWriter.loadCharacterData(char)
      .then((data) => { if (alive) setStrokes(data?.strokes || []); })
      .catch(() => { if (alive) setStrokes([]); });
    return () => { alive = false; };
  }, [char]);
  if (!strokes?.length) return null;
  return (
    <div className="ws-guide" aria-label={`Ordre des traits : ${strokes.length} traits`}>
      {strokes.map((_, step) => (
        <div key={step} className="ws-guide-box">
          <svg viewBox="0 0 1024 1024" aria-hidden="true">
            <rect x="8" y="8" width="1008" height="1008" fill="none" stroke="#b5b5b5" strokeWidth="16" />
            <line x1="512" y1="0" x2="512" y2="1024" stroke="#d0d0d0" strokeWidth="8" strokeDasharray="40 30" />
            <line x1="0" y1="512" x2="1024" y2="512" stroke="#d0d0d0" strokeWidth="8" strokeDasharray="40 30" />
            <g transform="translate(0, 900) scale(1, -1)">
              {strokes.slice(0, step + 1).map((path, index) => (
                <path key={index} d={path} fill={index === step ? '#000000' : '#c4c4c4'} />
              ))}
            </g>
          </svg>
          <span className="ws-guide-number">{step + 1}</span>
        </div>
      ))}
    </div>
  );
}

// onlyHanzi: the characters chosen on the Écriture screen (else the
// whole lesson).
export default function LessonWritingSheet({ lesson, onlyHanzi = null, onClose }) {
  const { convert } = useScriptMode();
  const [size, setSize] = useState('large');
  const onlyKey = onlyHanzi ? onlyHanzi.join('|') : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => buildWritingSheetRows(lesson, onlyHanzi), [lesson, onlyKey]);
  const cells = writingSheetCells(size);
  const { boxMm } = WRITING_SHEET_SIZES[size];
  const title = lesson?.title || 'Leçon';

  const options = Object.entries(WRITING_SHEET_SIZES).map(([id, { label }]) => (
    <button
      key={id}
      type="button"
      className={`print-sheet-btn ui-pressable${size === id ? ' active' : ''}`}
      aria-pressed={size === id}
      onClick={() => setSize(id)}
    >
      {label}
    </button>
  ));

  return (
    <PrintSheet
      title="Feuille d'écriture 田字格"
      subtitle={`${title} · ${rows.length} caractère${rows.length > 1 ? 's' : ''}`}
      options={options}
      onClose={onClose}
      fileName={`Feuille d'écriture - ${title}`}
    >
      <header className="ws-header">
        <h1>{title}</h1>
        <p className="ws-header-fill">
          <span>Prénom : ______________________</span>
          <span>Date : ______________</span>
        </p>
      </header>
      {rows.length ? (
        rows.map((row) => {
          const char = convert ? convert(row.hanzi) : row.hanzi;
          return (
            <section key={row.hanzi} className="ws-row">
              <p className="ws-row-head">
                <span className="ws-row-hanzi">{char}</span>
                <span className="ws-row-pinyin">{formatPinyinDisplay(row.pinyin)}</span>
                {row.meaning ? <span className="ws-row-meaning">{row.meaning}</span> : null}
              </p>
              <StrokeGuide char={char} />
              <div className="ws-row-boxes">
                {cells.map((mode, index) => (
                  <TianzigeBox key={index} char={char} mode={mode} sizeMm={boxMm} />
                ))}
              </div>
            </section>
          );
        })
      ) : (
        <p className="ws-empty">{onlyHanzi ? 'Aucun caractère choisi.' : "Cette leçon n'a pas encore de caractères."}</p>
      )}
    </PrintSheet>
  );
}
