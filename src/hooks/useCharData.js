import { useEffect, useState } from 'react';
import HanziWriter from 'hanzi-writer';

// Stroke data already loaded in this page, shared by every screen.
const cache = new Map();

const pending = new Map();

function loadOne(char) {
  if (cache.has(char)) return Promise.resolve(cache.get(char));
  if (!pending.has(char)) {
    pending.set(char, HanziWriter.loadCharacterData(char).then((data) => {
      if (data?.strokes) cache.set(char, data);
      return data;
    }).finally(() => pending.delete(char)));
  }
  return pending.get(char);
}

/** Starts loading characters ahead (a deck's next fiches), without waiting. */
export function prefetchCharData(chars = []) {
  [...new Set(chars)].forEach((char) => { loadOne(char).catch(() => {}); });
}

/**
 * Loads the hanzi-writer stroke data of some characters (downloaded, as for
 * the writing screens). Returns { data: { [hanzi]: charData }, failed: [hanzi],
 * done } and re-renders as they arrive.
 */
export function useCharData(chars = []) {
  const key = chars.join('');
  const [state, setState] = useState(() => ({
    data: Object.fromEntries(chars.filter((c) => cache.has(c)).map((c) => [c, cache.get(c)])),
    failed: [],
  }));

  useEffect(() => {
    let alive = true;
    const missing = chars.filter((c) => !cache.has(c));
    if (!missing.length) {
      setState({ data: Object.fromEntries(chars.map((c) => [c, cache.get(c)])), failed: [] });
      return undefined;
    }
    Promise.allSettled(missing.map(loadOne)).then(() => {
      if (!alive) return;
      setState({
        data: Object.fromEntries(chars.filter((c) => cache.has(c)).map((c) => [c, cache.get(c)])),
        failed: chars.filter((c) => !cache.has(c)),
      });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const done = chars.every((c) => state.data[c] || state.failed.includes(c));
  return { ...state, done };
}
