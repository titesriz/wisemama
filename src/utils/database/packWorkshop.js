/**
 * Pack workshop: pure logic for the family's own packs and for the place of
 * a lesson inside a pack. No storage here (see personalPackDB.js).
 *
 * A personal pack is { id, name, description }; the packs are kept in display
 * order. A lesson belongs to the pack named by its packId ('' = outside any
 * pack) and is sorted inside it by its `order` number.
 */

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// Tolerant read of what is in storage: drops entries without id or name and
// ids already taken (by a published pack or an earlier entry).
export function normalizePacks(stored, reservedIds = []) {
  if (!Array.isArray(stored)) return [];
  const taken = new Set(reservedIds);
  const packs = [];
  stored.forEach((entry) => {
    const id = cleanText(entry?.id);
    const name = cleanText(entry?.name);
    if (!id || !name || taken.has(id)) return;
    taken.add(id);
    packs.push({ id, name, description: cleanText(entry?.description) });
  });
  return packs;
}

// Returns { packs, pack }, or null when the name is empty.
export function addPack(packs, { name, description } = {}, makeId) {
  const cleanName = cleanText(name);
  if (!cleanName) return null;
  const pack = { id: makeId(), name: cleanName, description: cleanText(description) };
  return { packs: [...packs, pack], pack };
}

// An empty name is ignored: a pack always keeps a name.
export function editPack(packs, packId, { name, description } = {}) {
  return packs.map((pack) => {
    if (pack.id !== packId) return pack;
    return {
      ...pack,
      name: cleanText(name) || pack.name,
      description: description === undefined ? pack.description : cleanText(description),
    };
  });
}

export function removePack(packs, packId) {
  return packs.filter((pack) => pack.id !== packId);
}

export function movePack(packs, packId, direction) {
  const index = packs.findIndex((pack) => pack.id === packId);
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= packs.length) return packs;
  const next = [...packs];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function orderOf(lesson) {
  const order = Number(lesson?.order);
  return Number.isFinite(order) && order > 0 ? Math.floor(order) : Number.MAX_SAFE_INTEGER;
}

export function lessonsOfPack(lessons, packId) {
  return lessons
    .filter((lesson) => (lesson?.packId || '') === (packId || ''))
    .map((lesson, index) => ({ lesson, index }))
    .sort((a, b) => orderOf(a.lesson) - orderOf(b.lesson) || a.index - b.index)
    .map((entry) => entry.lesson);
}

/**
 * Moves a lesson one step up or down inside its pack. Returns the order
 * changes to save, as [{ id, order }]: the pack keeps the order numbers it
 * already uses (made strictly increasing if two lessons shared one), handed
 * out again in the new sequence.
 */
export function moveLessonInPack(lessons, lessonId, direction) {
  const lesson = lessons.find((item) => item.id === lessonId);
  if (!lesson) return [];
  const sequence = lessonsOfPack(lessons, lesson.packId);
  const index = sequence.findIndex((item) => item.id === lessonId);
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= sequence.length) return [];

  const slots = [];
  sequence.forEach((item, position) => {
    const wanted = orderOf(item) === Number.MAX_SAFE_INTEGER ? position + 1 : orderOf(item);
    slots.push(position === 0 ? wanted : Math.max(wanted, slots[position - 1] + 1));
  });
  const moved = [...sequence];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved
    .map((item, position) => ({ id: item.id, order: slots[position], previous: item.order }))
    .filter((change) => change.order !== change.previous)
    .map(({ id, order }) => ({ id, order }));
}

// Order number that puts a lesson at the end of a pack.
export function orderAtEndOfPack(lessons, packId, exceptLessonId = '') {
  const orders = lessonsOfPack(lessons, packId)
    .filter((lesson) => lesson.id !== exceptLessonId)
    .map(orderOf)
    .filter((order) => order !== Number.MAX_SAFE_INTEGER);
  return orders.length ? Math.max(...orders) + 1 : 1;
}
