import HanziWriter from 'hanzi-writer';

/**
 * A character drawn from its hanzi-writer stroke data, each stroke styled
 * by `styleOf(index)`: 'hl' (highlighted), 'on' (drawn), 'faint' (light
 * outline) or null (hidden). Static SVG, for the stroke exercises.
 */
export default function StrokeFigure({ data, size = 96, padding = 6, styleOf = () => 'on', label = '' }) {
  if (!data?.strokes) return <span className="stroke-figure stroke-figure-empty" style={{ width: size, height: size }} />;
  const { transform } = HanziWriter.getScalingTransform(size, size, padding);
  return (
    <svg
      className="stroke-figure"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : 'true'}
    >
      <g transform={transform}>
        {data.strokes.map((path, index) => {
          const style = styleOf(index);
          return style ? <path key={index} d={path} className={`stroke-figure-${style}`} /> : null;
        })}
      </g>
    </svg>
  );
}
