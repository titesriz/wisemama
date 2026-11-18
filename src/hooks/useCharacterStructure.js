import { useEffect, useState } from 'react';
import { findCharacterStructure, isCharacterStructureLoaded, loadCharacterStructure } from '../lib/characterStructure.js';

// Structure of a character (see characterStructure.js): null until the data
// has arrived, then the record (or null for an unknown character).
export function useCharacterStructure(hanzi) {
  const [loaded, setLoaded] = useState(isCharacterStructureLoaded);

  useEffect(() => {
    if (loaded) return undefined;
    let alive = true;
    loadCharacterStructure().then(
      () => {
        if (alive) setLoaded(true);
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [loaded]);

  return loaded ? findCharacterStructure(hanzi) : null;
}
