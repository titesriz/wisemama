// Which recorded audio URLs the browser can actually play.
//
// A parent recording is stored in IndexedDB and listed on its character as
// `indexeddb://parent-model/<lessonId>:<cardId>`: a label for where the
// blob lives, not an address. Handed to <audio src> or new Audio(), the
// browser refuses it with ERR_UNKNOWN_URL_SCHEME (the console error seen
// at every session). The players that know about parent recordings fetch
// the blob themselves (getParentModel), so everywhere else such a label
// must read as "no audio URL".
const PLAYABLE = /^(https?:|blob:|data:|\/|\.{1,2}\/)/i;

export function isPlayableAudioUrl(url) {
  return typeof url === 'string' && PLAYABLE.test(url.trim());
}

// The URL to play for a character's recordings: the primary one first,
// then the first other one, skipping anything the browser cannot play.
export function primaryAudioUrl(recordings) {
  if (!Array.isArray(recordings) || !recordings.length) return null;
  const playable = recordings.filter((item) => isPlayableAudioUrl(item?.url));
  const primary = playable.find((item) => item.isPrimary);
  return (primary || playable[0])?.url || null;
}
