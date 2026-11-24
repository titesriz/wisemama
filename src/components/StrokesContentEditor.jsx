import { useState } from 'react';
import { useLessons } from '../context/LessonsContext.jsx';
import { getStrokesContent } from '../utils/database/publishedContent.js';

/**
 * Back office: the texts of the basic strokes and of the stroke order rules
 * (src/data/strokes-content.json), to check the drafts. Saving marks a text
 * as checked; "Publier (commit)" in the pack workshop commits the file.
 */
export default function StrokesContentEditor() {
  const { saveStrokeText, saveRuleText, repo } = useLessons();
  const { strokes, rules } = getStrokesContent();
  const [drafts, setDrafts] = useState({});
  const [status, setStatus] = useState('');

  const value = (key, fallback) => (drafts[key] ?? fallback);
  const setValue = (key, text) => setDrafts((prev) => ({ ...prev, [key]: text }));
  const forget = (...keys) => setDrafts((prev) => {
    const next = { ...prev };
    keys.forEach((key) => delete next[key]);
    return next;
  });
  const todo = strokes.filter((item) => !item.checked).length + rules.filter((item) => !item.checked).length;

  const saveStroke = (stroke) => {
    const name = String(value(`name:${stroke.id}`, stroke.name)).trim();
    const description = String(value(`desc:${stroke.id}`, stroke.description)).trim();
    if (!name || !description) {
      setStatus(`Le trait ${stroke.hanzi} doit avoir un nom et une description.`);
      return;
    }
    if (saveStrokeText(stroke.id, { name, description })) {
      forget(`name:${stroke.id}`, `desc:${stroke.id}`);
      setStatus(`${stroke.hanzi} enregistré et vérifié. « Publier (commit) » dans l’atelier de packs pour le valider.`);
    }
  };

  const saveRule = (rule) => {
    const text = String(value(`rule:${rule.id}`, rule.text)).trim();
    if (!text) {
      setStatus('Une règle doit avoir un texte.');
      return;
    }
    if (saveRuleText(rule.id, text)) {
      forget(`rule:${rule.id}`);
      setStatus(`Règle « ${text} » enregistrée et vérifiée.`);
    }
  };

  return (
    <section className="parent-panel strokes-content-editor" aria-label="Traits de base et ordre des traits">
      <div className="parent-panel-head">
        <h3>Traits de base et ordre des traits</h3>
        <span className={`vocab-editor-type-tag ${todo ? 'radical-meanings-todo' : ''}`}>
          {todo ? `${todo} à vérifier` : 'tout est vérifié'}
        </span>
      </div>
      <p className="parent-panel-subtitle">
        Les textes affichés dans Écriture → Traits de base et Ordre des traits. « Enregistrer » marque le texte comme vérifié.
      </p>
      {repo.error ? <p className="error-line">{repo.error}</p> : null}
      {status ? <p className="ok-line wm-ok-line">{status}</p> : null}

      <div className="radical-meanings-list">
        {strokes.map((stroke) => (
          <div key={stroke.id} className={`strokes-editor-row ${stroke.checked ? '' : 'todo'}`}>
            <span className="radical-meanings-radical">{stroke.hanzi}</span>
            <div className="strokes-editor-fields">
              <label>
                <span>{stroke.pinyin} · nom</span>
                <input
                  id={`stroke-name-${stroke.id}`}
                  value={value(`name:${stroke.id}`, stroke.name)}
                  onChange={(event) => setValue(`name:${stroke.id}`, event.target.value)}
                />
              </label>
              <label>
                <span>Comment l’écrire</span>
                <input
                  id={`stroke-desc-${stroke.id}`}
                  value={value(`desc:${stroke.id}`, stroke.description)}
                  onChange={(event) => setValue(`desc:${stroke.id}`, event.target.value)}
                />
              </label>
              <span className="radical-meanings-chars">Exemples : {stroke.examples.map(([char]) => char).join(' ')}</span>
            </div>
            <span className={`vocab-editor-type-tag ${stroke.checked ? '' : 'radical-meanings-todo'}`}>
              {stroke.checked ? 'vérifié' : 'à vérifier'}
            </span>
            <button type="button" className="vocab-select-btn ui-pressable" onClick={() => saveStroke(stroke)}>
              Enregistrer
            </button>
          </div>
        ))}
        {rules.map((rule) => (
          <div key={rule.id} className={`strokes-editor-row ${rule.checked ? '' : 'todo'}`}>
            <span className="radical-meanings-radical">{rule.example}</span>
            <div className="strokes-editor-fields">
              <label>
                <span>Règle</span>
                <input
                  id={`rule-text-${rule.id}`}
                  value={value(`rule:${rule.id}`, rule.text)}
                  onChange={(event) => setValue(`rule:${rule.id}`, event.target.value)}
                />
              </label>
            </div>
            <span className={`vocab-editor-type-tag ${rule.checked ? '' : 'radical-meanings-todo'}`}>
              {rule.checked ? 'vérifié' : 'à vérifier'}
            </span>
            <button type="button" className="vocab-select-btn ui-pressable" onClick={() => saveRule(rule)}>
              Enregistrer
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
