import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import '../styles/print-sheet.css';

// The one way WenGarden prints: a full-screen preview of A4 paper with a
// toolbar (options, « Imprimer », « Fermer »). While it is open, printing
// shows only the paper: print-sheet.css hides the app and the toolbar.
// A printable (the 田字格 writing sheet, later the word cards…) only draws
// its content inside.
export default function PrintSheet({ title, subtitle = '', options = null, onClose, children }) {
  // The kaishu fonts (about 20 MB) load only once a screen uses them:
  // printing waits for them, or the paper gets a fallback font.
  const [preparing, setPreparing] = useState(false);
  const handlePrint = async () => {
    setPreparing(true);
    try {
      await document.fonts?.ready;
    } catch {
      // Print anyway.
    }
    setPreparing(false);
    window.print();
  };

  useEffect(() => {
    document.body.classList.add('print-sheet-open');
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('print-sheet-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="print-sheet-root" role="dialog" aria-modal="true" aria-label={title}>
      <div className="print-sheet-toolbar">
        <div className="print-sheet-toolbar-title">
          <strong>{title}</strong>
          {subtitle ? <span>{subtitle}</span> : null}
        </div>
        {options ? <div className="print-sheet-toolbar-options">{options}</div> : null}
        <div className="print-sheet-toolbar-actions">
          <button
            type="button"
            className="print-sheet-btn print-sheet-btn-primary ui-pressable"
            onClick={handlePrint}
            disabled={preparing}
          >
            {preparing ? 'Préparation…' : '🖨️ Imprimer'}
          </button>
          <button type="button" className="print-sheet-btn ui-pressable" onClick={onClose}>
            Fermer
          </button>
        </div>
      </div>
      <div className="print-sheet-scroll">
        <div className="print-sheet-paper">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
