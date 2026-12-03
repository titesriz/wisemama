import { useCallback, useEffect, useState } from 'react';
import { TIANZIGE_EVENT, readTianzigePref, writeTianzigePref } from '../lib/tianzigePref.js';

// The 田字格 grid setting, shared by every writing screen: toggling it on one
// screen updates the others that are mounted (window event) and is kept for
// the next visit (lib/tianzigePref.js).
export function useTianzigeGrid() {
  const [visible, setVisible] = useState(readTianzigePref);

  useEffect(() => {
    const sync = () => setVisible(readTianzigePref());
    window.addEventListener(TIANZIGE_EVENT, sync);
    return () => window.removeEventListener(TIANZIGE_EVENT, sync);
  }, []);

  const toggle = useCallback(() => {
    const next = !readTianzigePref();
    writeTianzigePref(next);
    setVisible(next);
    window.dispatchEvent(new Event(TIANZIGE_EVENT));
  }, []);

  return [visible, toggle];
}
