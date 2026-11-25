/**
 * The square diagram of a structure kind (structureKinds.js): one line for
 * côte à côte / haut-bas, two for mixte, an inner zone for englobant (open
 * on the side given by the operator, ⿴ by default), nothing for seul.
 */
const INNER_ZONES = {
  '⿴': [26, 26, 48, 48],
  '⿵': [26, 26, 48, 74],
  '⿶': [26, 0, 48, 74],
  '⿷': [26, 26, 74, 48],
  '⿸': [26, 26, 74, 74],
  '⿹': [0, 26, 74, 74],
  '⿺': [26, 0, 74, 74],
};

export default function StructureDiagram({ kind, operator = '', size = 56, label = '' }) {
  const zone = INNER_ZONES[operator] || INNER_ZONES['⿴'];
  return (
    <svg
      className="structure-diagram"
      width={size}
      height={size}
      viewBox="-3 -3 106 106"
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
    >
      <rect className="structure-diagram-frame" x="0" y="0" width="100" height="100" rx="6" />
      {kind === 'side' && operator === '⿲' ? (
        <>
          <line className="structure-diagram-line" x1="33" y1="0" x2="33" y2="100" />
          <line className="structure-diagram-line" x1="67" y1="0" x2="67" y2="100" />
        </>
      ) : null}
      {kind === 'side' && operator !== '⿲' ? <line className="structure-diagram-line" x1="50" y1="0" x2="50" y2="100" /> : null}
      {kind === 'stack' && operator === '⿳' ? (
        <>
          <line className="structure-diagram-line" x1="0" y1="33" x2="100" y2="33" />
          <line className="structure-diagram-line" x1="0" y1="67" x2="100" y2="67" />
        </>
      ) : null}
      {kind === 'stack' && operator !== '⿳' ? <line className="structure-diagram-line" x1="0" y1="50" x2="100" y2="50" /> : null}
      {kind === 'mixed' ? (
        <>
          <line className="structure-diagram-line" x1="0" y1="50" x2="100" y2="50" />
          <line className="structure-diagram-line" x1="50" y1="0" x2="50" y2="50" />
        </>
      ) : null}
      {kind === 'enclose' ? (
        <rect className="structure-diagram-zone" x={zone[0]} y={zone[1]} width={zone[2]} height={zone[3]} />
      ) : null}
    </svg>
  );
}
