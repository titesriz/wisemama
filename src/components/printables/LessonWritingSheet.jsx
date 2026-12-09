import { useMemo, useState } from 'react';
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

export default function LessonWritingSheet({ lesson, onClose }) {
  const { convert } = useScriptMode();
  const [size, setSize] = useState('large');
  const rows = useMemo(() => buildWritingSheetRows(lesson), [lesson]);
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
              <div className="ws-row-boxes">
                {cells.map((mode, index) => (
                  <TianzigeBox key={index} char={char} mode={mode} sizeMm={boxMm} />
                ))}
              </div>
            </section>
          );
        })
      ) : (
        <p className="ws-empty">Cette leçon n'a pas encore de caractères.</p>
      )}
    </PrintSheet>
  );
}
