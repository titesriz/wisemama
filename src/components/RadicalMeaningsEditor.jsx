import { useMemo, useState } from 'react';
import { useLessons } from '../context/LessonsContext.jsx';
import { useCharacterStructure } from '../hooks/useCharacterStructure.js';
import { findCharacterStructure } from '../lib/characterStructure.js';
import { getRadicalMeanings } from '../utils/database/publishedContent.js';

/**
 * Back office: the French meaning of each radical (src/data/radical-meanings.json),
 * with the lesson characters that use it, to check the drafts one by one.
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

  const save = (radical) => {
    const french = String(drafts[radical] ?? meanings[radical]?.french ?? '').trim();
    if (!french) {
      setStatus(`Le radical ${radical} doit avoir un sens.`);
      return;
    }
    if (saveRadicalMeaning(radical, french)) {
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[radical];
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
