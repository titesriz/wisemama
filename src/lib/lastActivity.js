// "Reprendre" on the landing page: the last activity, kept across reloads.
//
// The in-memory activity carries a `resume` function, which cannot be
// stored. So each activity also carries `replay`, a plain description of
// how to reopen it, and that is what goes to localStorage:
//   { kind: 'lesson-text', lessonId }    the lesson page
//   { kind: 'pick', intent, lessonId }   a lesson picked for an exercise
//   { kind: 'match', source }            the "Associer" deck of a theme
//   { kind: 'fn', name }                 a named screen opener (decks)
// On load, App turns the description back into a `resume` function.
export const LAST_ACTIVITY_KEY = 'wisemama-last-activity';

const isText = (value) => typeof value === 'string' && value.trim() !== '';

export function isValidReplay(replay) {
  if (!replay || typeof replay !== 'object') return false;
  switch (replay.kind) {
    case 'lesson-text':
      return isText(replay.lessonId);
    case 'pick':
      return isText(replay.intent) && isText(replay.lessonId);
    case 'match':
      return isText(replay.source);
    case 'fn':
      return isText(replay.name);
    default:
      return false;
  }
}

// What is written to storage, or null when the activity cannot be replayed.
export function serializeLastActivity(activity) {
  if (!activity || !isValidReplay(activity.replay)) return null;
  return {
    contentLabel: isText(activity.contentLabel) ? activity.contentLabel : '',
    modeLabel: isText(activity.modeLabel) ? activity.modeLabel : '',
    replay: activity.replay,
  };
}

// Reads back what serializeLastActivity wrote. `lessonExists` drops an
// activity whose lesson has since been removed.
export function parseLastActivity(raw, { lessonExists = () => true } = {}) {
  let data = raw;
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!data || !isValidReplay(data.replay)) return null;
  const { lessonId } = data.replay;
  if (lessonId && !lessonExists(lessonId)) return null;
  return {
    contentLabel: isText(data.contentLabel) ? data.contentLabel : '',
    modeLabel: isText(data.modeLabel) ? data.modeLabel : '',
    replay: data.replay,
  };
}

export function saveLastActivity(activity, storage = globalThis.localStorage) {
  const data = serializeLastActivity(activity);
  if (!data || !storage) return false;
  try {
    storage.setItem(LAST_ACTIVITY_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadLastActivity(options, storage = globalThis.localStorage) {
  if (!storage) return null;
  try {
    return parseLastActivity(storage.getItem(LAST_ACTIVITY_KEY), options);
  } catch {
    return null;
  }
}
