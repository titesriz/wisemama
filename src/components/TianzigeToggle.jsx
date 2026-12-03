// The button that shows or hides the 田字格 grid on a writing screen.
// `variant="action"` matches the square action buttons of the main writing
// screen (Animer / Effacer); the default is a small pill for the other boxes.
export default function TianzigeToggle({ visible, onToggle, variant = 'pill' }) {
  const label = visible ? 'Masquer la grille' : 'Afficher la grille';
  if (variant === 'action') {
    return (
      <button
        type="button"
        className={`writing-action-btn ui-pressable tianzige-toggle-action${visible ? ' active' : ''}`}
        onClick={onToggle}
        aria-pressed={visible}
        title={label}
      >
        <span aria-hidden="true">田</span>
        <small>Grille</small>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`tianzige-toggle ui-pressable${visible ? ' active' : ''}`}
      onClick={onToggle}
      aria-pressed={visible}
      title={label}
    >
      <span aria-hidden="true">田</span> {visible ? 'Grille' : 'Grille masquée'}
    </button>
  );
}
