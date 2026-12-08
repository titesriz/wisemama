import { useMemo, useState } from 'react';
import { useLessons } from '../context/LessonsContext.jsx';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { getRadicalMeanings } from '../utils/database/publishedContent.js';
import { RADICAL_SIDES, radicalSide } from '../lib/radicalSense.js';

/**
 * Back office: the French meaning of each radical (src/data/radical-meanings.json),
 * with the lesson characters that use it, to check the drafts one by one.
 * A radical with a meaning per side (阝) also shows its left and right
 * meanings, with the lesson characters of each side.
 * Saving marks the meaning as checked; "Publier" in the pack workshop commits it.
 */
export default function RadicalMeaningsEditor({ lessons = [] }) {
  const { saveRadicalMeaning, repo } = useLessons();
  // The characters of each radical come from the structure data: null until it has arrived.
  const structureReady = useCharacterStructure('口');
  const [filter, setFilter] = useState('todo');
  const [drafts, setDrafts] = useState({});
  const [status, setStatus] = useState('');

  const meanings = getRadicalMeanings();
  const charsByRadical = useMemo(() => {
    const map = new Map();
    lessons.forEach((lesson) => {
      (lesson.cards || []).forEach((card) => {
        Array.from(card?.hanzi || '').forEach((char) => {
          const radical = findCharacterStructure(char)?.radical;
          if (!radical) return;
          if (!map.has(radical)) map.set(radical, new Set());
          map.get(radical).add(char);
        });
      });
    });
    return map;
  }, [lessons, structureReady]);

  const rows = Object.entries(meanings).filter(([, entry]) => filter === 'all' || !entry.checked);
  const todoCount = Object.values(meanings).filter((entry) => !entry.checked).length;

  const sideDraft = (radical, side) => drafts[`${radical}|${side}`] ?? meanings[radical]?.bySide?.[side] ?? '';

  const save = (radical) => {
    const french = String(drafts[radical] ?? meanings[radical]?.french ?? '').trim();
    if (!french) {
      setStatus(`Le radical ${radical} doit avoir un sens.`);
      return;
    }
    const bySide = meanings[radical]?.bySide
      ? Object.fromEntries(Object.keys(RADICAL_SIDES).map((side) => [side, String(sideDraft(radical, side)).trim()]))
      : undefined;
    if (saveRadicalMeaning(radical, french, bySide)) {
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[radical];
        Object.keys(RADICAL_SIDES).forEach((side) => delete next[`${radical}|${side}`]);
        return next;
      });
      setStatus(`${radical} : « ${french} » enregistré et vérifié. « Publier (commit) » dans l’atelier de packs pour le valider.`);
    }
  };

  return (
    <section className="parent-panel radical-meanings" aria-label="Sens des radicaux">
      <div className="parent-panel-head">
        <h3>Sens des radicaux</h3>
        <div className="lesson-editor-tabs" role="tablist" aria-label="Filtrer les radicaux">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'todo'}
            className={`lesson-editor-tab ui-pressable ${filter === 'todo' ? 'active' : ''}`}
            onClick={() => setFilter('todo')}
          >
            À vérifier ({todoCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            className={`lesson-editor-tab ui-pressable ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Tous ({Object.keys(meanings).length})
          </button>
        </div>
      </div>
      <p className="parent-panel-subtitle">
        Le sens affiché aux enfants dans les familles de radicaux et l’exercice des radicaux. Les brouillons « à vérifier »
        sont déjà utilisés ; « Enregistrer » marque le sens comme vérifié.
      </p>
      {repo.error ? <p className="error-line">{repo.error}</p> : null}
      {status ? <p className="ok-line wm-ok-line">{status}</p> : null}
      {rows.length ? (
        <div className="radical-meanings-list">
          {rows.map(([radical, entry]) => {
            const chars = [...(charsByRadical.get(radical) || [])];
            const value = drafts[radical] ?? entry.french;
            return (
              <div key={radical} className={`radical-meanings-row ${entry.checked ? '' : 'todo'}`}>
                <span className="radical-meanings-radical">{radical}</span>
                <label className="radical-meanings-field">
                  <span className="sr-only">Sens de {radical}</span>
                  <input
                    id={`radical-meaning-${radical}`}
                    value={value}
                    onChange={(event) => setDrafts((prev) => ({ ...prev, [radical]: event.target.value }))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') save(radical);
                    }}
                  />
                </label>
                <span className="radical-meanings-chars" title="Caractères des leçons avec ce radical">
                  {chars.length ? chars.slice(0, 12).join(' ') : '—'}
                </span>
                <span className={`vocab-editor-type-tag ${entry.checked ? '' : 'radical-meanings-todo'}`}>
                  {entry.checked ? 'vérifié' : 'à vérifier'}
                </span>
                <button type="button" className="vocab-select-btn ui-pressable" onClick={() => save(radical)}>
                  Enregistrer
                </button>
                {entry.bySide ? (
                  <div className="radical-meanings-sides">
                    {Object.entries(RADICAL_SIDES).map(([side, label]) => {
                      const sideChars = chars.filter(
                        (char) => radicalSide(radical, findCharacterStructure(char)?.decomposition) === side,
                      );
                      return (
                        <label key={side} className="radical-meanings-field radical-meanings-side">
                          <span>
                            {label}
                            {sideChars.length ? ` (${sideChars.slice(0, 8).join(' ')})` : ''}
                          </span>
                          <input
                            id={`radical-meaning-${radical}-${side}`}
                            value={sideDraft(radical, side)}
                            onChange={(event) => setDrafts((prev) => ({ ...prev, [`${radical}|${side}`]: event.target.value }))}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') save(radical);
                            }}
                          />
                        </label>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="parent-empty">Tous les sens sont vérifiés.</p>
      )}
    </section>
  );
}
