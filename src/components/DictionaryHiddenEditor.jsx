import { useState } from 'react';
import { useLessons } from '../context/LessonsContext.jsx';
import { getDictionaryHidden } from '../utils/database/publishedContent.js';

/**
 * Back office: the words hidden from the dictionary (dictionary-hidden.json),
 * on top of the filter applied when the file is built
 * (scripts/dictionary-filter-report.txt). A word is hidden from its page in
 * Fiche -> Dictionnaire -> Chercher, or typed here; "Publier (commit)" in the
 * pack workshop commits the list.
 */
export default function DictionaryHiddenEditor() {
  const { hideDictionaryWord, showDictionaryWord, repo } = useLessons();
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('');
  const hidden = getDictionaryHidden();

  const hide = () => {
    const word = draft.trim();
    if (!/^\p{Script=Han}+$/u.test(word)) {
      setStatus('Tape un mot en caractères chinois.');
      return;
    }
    if (hideDictionaryWord(word)) {
      setDraft('');
      setStatus(`« ${word} » est caché du dictionnaire.`);
    }
  };

  return (
    <section className="parent-panel dictionary-hidden-editor" aria-label="Dictionnaire : mots cachés">
      <div className="parent-panel-head">
        <h3>Dictionnaire : mots cachés</h3>
        <span className="vocab-editor-type-tag">{hidden.length} mot{hidden.length > 1 ? 's' : ''}</span>
      </div>
      <p className="parent-panel-subtitle">
        Ces mots n’apparaissent pas dans Fiche → Dictionnaire → Chercher. Les sens pour adultes sont déjà retirés à la
        préparation du fichier (liste dans scripts/dictionary-filter-report.txt).
      </p>
      {repo.error ? <p className="error-line">{repo.error}</p> : null}
      {status ? <p className="ok-line wm-ok-line">{status}</p> : null}
      <div className="dictionary-hidden-add">
        <input
          id="dictionary-hidden-word"
          value={draft}
          placeholder="Mot à cacher, ex. 笨蛋"
          lang="zh"
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="button" className="vocab-select-btn ui-pressable" onClick={hide}>Cacher</button>
      </div>
      {hidden.length ? (
        <ul className="dictionary-hidden-list">
          {hidden.map((word) => (
            <li key={word}>
              <span lang="zh">{word}</span>
              <button
                type="button"
                className="vocab-select-btn ui-pressable"
                onClick={() => {
                  if (showDictionaryWord(word)) setStatus(`« ${word} » est de nouveau visible.`);
                }}
              >
                Montrer
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
