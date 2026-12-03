// Whether the 田字格 grid is shown behind the characters the child writes.
// On by default; the child or parent hides it with a button on any writing
// screen, and the choice holds on every writing screen and across reloads.
export const TIANZIGE_KEY = 'wisemama-tianzige-grid';
export const TIANZIGE_EVENT = 'wisemama:tianzige';

export function readTianzigePref(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(TIANZIGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeTianzigePref(visible, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TIANZIGE_KEY, visible ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
}
