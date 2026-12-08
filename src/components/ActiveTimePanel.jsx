import { useEffect, useMemo, useState } from 'react';
import { formatMinutes, summarizeByDay } from '../lib/activeTime.js';
import { getActiveSessions } from '../hooks/useActiveTime.js';

const DAYS = 7;

const dayLabel = (time) => new Date(time).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const hourLabel = (time) => new Date(time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const sessionsLabel = (count) => (count === 1 ? '1 séance' : `${count} séances`);

/**
 * Espace parent: the child's active time (lib/activeTime.js) - today with
 * its sessions, then the last 7 days, one line a day.
 */
export default function ActiveTimePanel({ profile }) {
  // Read in an effect: opening the parent space pauses the clock, which
  // saves the session in progress first (effects clean up before they run).
  const [sessions, setSessions] = useState([]);
  useEffect(() => {
    setSessions(getActiveSessions(profile?.id));
  }, [profile?.id]);
  const days = useMemo(() => summarizeByDay(sessions, { now: Date.now(), days: DAYS }), [sessions]);
  const [today, ...before] = days;
  const name = profile?.name || "l'enfant";

  return (
    <section className="parent-panel" aria-label="Temps de séance">
      <div className="parent-panel-head">
        <h3>Temps de séance</h3>
      </div>
      <p className="parent-panel-subtitle">
        Temps actif de {name} : sans toucher l'app pendant une minute, ou quand elle passe en arrière-plan, le temps
        s'arrête. Plus de 15 minutes sans activité : nouvelle séance.
      </p>

      <div className="parent-active-today">
        <p className="parent-active-total">
          Aujourd'hui : <strong>{formatMinutes(today.activeMs)}</strong> actives
          {today.sessions.length ? ` sur ${sessionsLabel(today.sessions.length)}` : ''}
        </p>
        {today.sessions.length ? (
          <ul className="parent-active-sessions">
            {today.sessions.map((session) => (
              <li key={session.s}>
                {hourLabel(session.s)} – {hourLabel(session.l)} · {formatMinutes(session.a)} actives sur{' '}
                {formatMinutes(session.l - session.s)} ouvertes
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <ul className="parent-active-days" aria-label={`${DAYS - 1} jours précédents`}>
        {before.map((day) => (
          <li key={day.key} className={day.sessions.length ? '' : 'parent-active-day-empty'}>
            <span>{dayLabel(day.date)}</span>
            <span>
              {day.sessions.length ? `${formatMinutes(day.activeMs)} · ${sessionsLabel(day.sessions.length)}` : '—'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
