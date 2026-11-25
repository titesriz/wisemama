/**
 * "Tracer les séparateurs" (module 14, step 3): where the lines between
 * the parts of a side-by-side or top-bottom character are, and whether a
 * line drawn by the child is one of them. Pure functions only, tested with
 * `node --test`. The screen is StructureTraceSession.jsx.
 *
 * Coordinates are hanzi-writer's: a 1024 box, x to the right, y UP (top of
 * the box at 900, bottom at -124). Stroke positions come from the medians.
 */

export const TRACE_KINDS = ['side', 'stack'];

/**
 * The group of each stroke, in reading order (left to right / top to
 * bottom): the top-level part, or the sub-part when the classification
 * shows that part split again (classifyStructure's subParts). The sub-part
 * comes from the match path ([1, 0]) or, for a part that is a character of
 * its own (谢's 射), from that character's matches, stroke for stroke.
 * Returns [groupIndex] (-1 unknown) and the number of groups.
 */
export function strokeGroups(structure, classified, structureOf) {
  const matches = structure?.matches || [];
  const keys = [];
  const ownIndex = {};
  const perStroke = matches.map((match) => {
    const part = Array.isArray(match) && Number.isInteger(match[0]) ? match[0] : -1;
    if (part < 0) return '';
    let sub = -1;
    if (classified?.subParts?.[part]) {
      if (Number.isInteger(match[1])) sub = match[1];
      else {
        const own = structureOf(classified.parts[part])?.matches || [];
        const position = ownIndex[part] || 0;
        ownIndex[part] = position + 1;
        const ownMatch = own[position];
        sub = Array.isArray(ownMatch) && Number.isInteger(ownMatch[0]) ? ownMatch[0] : -1;
      }
      if (sub < 0) return '';
    }
    return `${part}.${sub}`;
  });
  perStroke.forEach((key) => {
    if (key && !keys.includes(key)) keys.push(key);
  });
  keys.sort((a, b) => {
    const [pa, sa] = a.split('.').map(Number);
    const [pb, sb] = b.split('.').map(Number);
    return pa - pb || sa - sb;
  });
  return { groups: perStroke.map((key) => (key ? keys.indexOf(key) : -1)), count: keys.length };
}

function bounds(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/**
 * The lines to trace: { axis: 'x' (vertical lines, side by side) | 'y'
 * (horizontal lines, top-bottom), lines: [{ at, tolerance }] } in reading
 * order, or null when the strokes do not give every group, or when two
 * parts interlock so much that no straight line separates them (我, 看,
 * 里, 老: more than MAX_OVERLAP). A line sits halfway between two
 * neighbour groups; the tolerance grows with the gap.
 */
export const MAX_OVERLAP = 200;

export function separatorLines(charData, groups, count, kind) {
  if (!TRACE_KINDS.includes(kind) || count < 2) return null;
  const medians = charData?.medians || [];
  if (medians.length !== groups.length) return null;
  const points = Array.from({ length: count }, () => []);
  groups.forEach((group, stroke) => {
    if (group >= 0) points[group].push(...(medians[stroke] || []));
  });
  if (points.some((list) => !list.length)) return null;
  const boxes = points.map(bounds);
  const lines = [];
  for (let i = 0; i + 1 < count; i += 1) {
    const before = boxes[i];
    const after = boxes[i + 1];
    // Side by side: after is to the right. Top-bottom: after is lower (y up).
    const edgeBefore = kind === 'side' ? before.maxX : before.minY;
    const edgeAfter = kind === 'side' ? after.minX : after.maxY;
    const overlap = kind === 'side' ? edgeBefore - edgeAfter : edgeAfter - edgeBefore;
    if (overlap > MAX_OVERLAP) return null;
    const gap = Math.abs(edgeAfter - edgeBefore);
    lines.push({ at: Math.round((edgeBefore + edgeAfter) / 2), tolerance: Math.round(Math.max(90, gap / 2 + 50)) });
  }
  return { axis: kind === 'side' ? 'x' : 'y', lines };
}

/**
 * Judges a line drawn by the child (points in hanzi-writer coordinates):
 * { ok, index, reason } with index the line it matches among those not yet
 * placed. reason: 'short' (too short or a tap), 'direction' (not
 * vertical / horizontal enough), 'place' (no line there).
 */
export function judgeLine(points, trace, placed = []) {
  if (!trace || !points || points.length < 2) return { ok: false, index: -1, reason: 'short' };
  const box = bounds(points);
  const along = trace.axis === 'x' ? box.maxY - box.minY : box.maxX - box.minX;
  const across = trace.axis === 'x' ? box.maxX - box.minX : box.maxY - box.minY;
  if (Math.max(along, across) < 300) return { ok: false, index: -1, reason: 'short' };
  if (across > along / 2.5) return { ok: false, index: -1, reason: 'direction' };
  const position = points.reduce((sum, [x, y]) => sum + (trace.axis === 'x' ? x : y), 0) / points.length;
  let best = -1;
  trace.lines.forEach((line, index) => {
    if (placed.includes(index)) return;
    const distance = Math.abs(position - line.at);
    if (distance <= line.tolerance && (best < 0 || distance < Math.abs(position - trace.lines[best].at))) best = index;
  });
  return best >= 0 ? { ok: true, index: best, reason: '' } : { ok: false, index: -1, reason: 'place' };
}

/**
 * hanzi-writer's scaling ({ x, y, scale } from getScalingTransform for a
 * square box of side size, which draws at translate(x, size - y)
 * scale(scale, -scale)) turned around: a point on the screen box ->
 * hanzi-writer coordinates, and back.
 */
export function toCharCoords([sx, sy], { x, y, scale }, size) {
  return [(sx - x) / scale, (size - y - sy) / scale];
}

export function toBoxCoords([px, py], { x, y, scale }, size) {
  return [x + px * scale, size - y - py * scale];
}
