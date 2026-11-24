import { useEffect, useState } from 'react';
import HanziWriter from 'hanzi-writer';

// Stroke data already loaded in this page, shared by every screen.
const cache = new Map();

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
    Promise.allSettled(missing.map((c) => HanziWriter.loadCharacterData(c).then((data) => {
      if (data?.strokes) cache.set(c, data);
      return data;
    }))).then(() => {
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
