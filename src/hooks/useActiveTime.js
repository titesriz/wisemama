import { useEffect } from 'react';
import { recordActivity } from '../lib/activeTime.js';

export const ACTIVE_TIME_KEY = 'wisemama-active-time-v1';
const SAVE_EVERY_MS = 15 * 1000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

function readStore() {
  try {
    const raw = localStorage.getItem(ACTIVE_TIME_KEY);
    const store = raw ? JSON.parse(raw) : {};
    return store && typeof store === 'object' ? store : {};
  } catch {
    return {};
  }
}

// The sessions of a profile ({ s, l, a }, see lib/activeTime.js).
export function getActiveSessions(profileId) {
  if (!profileId) return [];
  const sessions = readStore()[profileId];
  return Array.isArray(sessions) ? sessions : [];
}

function saveSessions(profileId, sessions) {
  try {
    const store = readStore();
    store[profileId] = sessions;
    localStorage.setItem(ACTIVE_TIME_KEY, JSON.stringify(store));
  } catch {
    // Best effort only - never break the app over the time journal.
  }
}

/**
 * Measures the active time of profileId while enabled (lib/activeTime.js):
 * every touch, key, wheel or scroll is an activity; the app going to the
 * background, or enabled turning false (parent space, lesson editor),
 * pauses the clock. Saved every 15 s and when the app is hidden or closed.
 */
export function useActiveTime(profileId, enabled = true) {
  useEffect(() => {
    if (!profileId || !enabled || typeof window === 'undefined') return undefined;
    let sessions = getActiveSessions(profileId);
    // The time before this start (app closed, parent space...) never counts.
    let paused = true;
    let dirty = false;

    const activity = () => {
      sessions = recordActivity(sessions, Date.now(), { paused });
      paused = false;
      dirty = true;
    };
    const save = () => {
      if (!dirty) return;
      saveSessions(profileId, sessions);
      dirty = false;
    };
    const pause = () => {
      if (!paused) activity();
      paused = true;
      save();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pause();
    };

    if (document.visibilityState !== 'hidden') activity();
    ACTIVITY_EVENTS.forEach((type) => window.addEventListener(type, activity, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    const timer = window.setInterval(save, SAVE_EVERY_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((type) => window.removeEventListener(type, activity, { capture: true }));
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
      window.clearInterval(timer);
      pause();
    };
  }, [profileId, enabled]);
}
