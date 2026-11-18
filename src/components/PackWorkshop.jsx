import { useState } from 'react';
import { useLessons } from '../context/LessonsContext.jsx';
import { lessonsOfPack } from '../utils/database/packWorkshop.js';
import { isBackOffice } from '../config.js';

// Lessons outside any pack are shown as one more group, under this id.
const NO_PACK = '';

const FILE_STATUS = { M: 'modifié', '??': 'nouveau', A: 'ajouté', D: 'supprimé', R: 'renommé' };

// Back office: what is written in the repo and not committed yet, and the
// button that commits it (on the current branch, never pushed).
function RepoBar({ repo, onPublish }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const count = repo.changes.length;
  const branch = repo.branch || '…';

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const done = await onPublish(message);
    setBusy(false);
    if (done) setMessage('');
  };

  return (
    <div className="pack-workshop-repo" aria-label="Dépôt">
      <p>
        <strong>Dépôt</strong> · branche <code>{branch}</code> ·{' '}
        {repo.saving
          ? 'écriture des fichiers…'
          : count
            ? `${count} fichier${count > 1 ? 's' : ''} modifié${count > 1 ? 's' : ''}, pas encore publié${count > 1 ? 's' : ''}`
            : 'rien à publier'}
      </p>
      {count ? (
        <ul>
          {repo.changes.map((change) => (
            <li key={change.path}>
              <code>{change.path}</code> · {FILE_STATUS[change.status] || change.status}
            </li>
          ))}
        </ul>
      ) : null}
      <form className="pack-workshop-form" onSubmit={submit}>
        <label>
          Message du commit
          <input
            id="backoffice-commit-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Contenu : mise à jour des packs"
          />
        </label>
        <div className="parent-list-actions">
          <button type="submit" className="vocab-select-btn ui-pressable" disabled={!count || busy || repo.saving > 0}>
            {busy ? 'Publication…' : 'Publier (commit)'}
          </button>
        </div>
      </form>
      <small>Le commit est créé sur la branche {branch}, sans push : tu pousses et fusionnes vers main toi-même.</small>
    </div>
  );
}

export default function PackWorkshop({ onOpenLesson, onExportPack }) {
  const {
    getPacks,
    getPackLessons,
    setPackEnabled,
    createPack,
    updatePack,
    deletePack,
    movePack,
    moveLessonInPack,
    moveLessonToPack,
    publishPack,
    publishContent,
    repo,
  } = useLessons();

  const [openGroupIds, setOpenGroupIds] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [editingPackId, setEditingPackId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [status, setStatus] = useState(null);

  const packs = getPacks();
  const personalPacks = packs.filter((pack) => pack.personal);
  const publishedPacks = packs.filter((pack) => !pack.personal);
  const looseLessons = lessonsOfPack(getPackLessons(NO_PACK), NO_PACK);
  const groups = [
    ...packs.map((pack) => ({ ...pack, lessons: lessonsOfPack(getPackLessons(pack.id), pack.id) })),
    {
      id: NO_PACK,
      name: 'Mes leçons (hors pack)',
      description: 'Leçons créées ou dupliquées, pas encore rangées dans un pack.',
      loose: true,
      lessons: looseLessons,
    },
  ];

  const say = (text, type = 'ok') => setStatus({ text, type });
  const storageRefused = () =>
    say('Enregistrement refusé par le navigateur (stockage plein ?). Rien n’a été modifié.', 'error');

  const toggleGroup = (groupId) => {
    setOpenGroupIds((prev) => (prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]));
  };

  const submitCreate = (event) => {
    event.preventDefault();
    if (!newName.trim()) {
      say('Donne un nom au pack.', 'error');
      return;
    }
    const pack = createPack({ name: newName, description: newDescription });
    if (!pack) {
      storageRefused();
      return;
    }
    setNewName('');
    setNewDescription('');
    setShowCreate(false);
    setOpenGroupIds((prev) => [...prev, pack.id]);
    say(`Pack « ${pack.name} » créé. Range-y des leçons avec « Déplacer vers ».`);
  };

  const startEdit = (pack) => {
    setEditingPackId(pack.id);
    setEditName(pack.name);
    setEditDescription(pack.description || '');
  };

  const submitEdit = (event) => {
    event.preventDefault();
    if (!editName.trim()) {
      say('Un pack doit garder un nom.', 'error');
      return;
    }
    if (!updatePack(editingPackId, { name: editName, description: editDescription })) {
      storageRefused();
      return;
    }
    setEditingPackId(null);
    say('Pack mis à jour.');
  };

  const handleDelete = (pack) => {
    const count = pack.lessons.length;
    const detail = count
      ? `Ses ${count} leçon${count > 1 ? 's' : ''} ne ${count > 1 ? 'sont' : 'est'} pas supprimée${count > 1 ? 's' : ''} : ${count > 1 ? 'elles retournent' : 'elle retourne'} dans « Mes leçons (hors pack) ».`
      : 'Il est vide.';
    if (!window.confirm(`Supprimer le pack « ${pack.name} » ? ${detail}`)) return;
    if (!deletePack(pack.id)) {
      storageRefused();
      return;
    }
    say(`Pack « ${pack.name} » supprimé.`);
  };

  const handleMoveToPack = (lesson, targetId) => {
    const target = packs.find((pack) => pack.id === targetId);
    if (target && !target.personal && !lesson.published) {
      const question = `Publier « ${lesson.title} » dans le pack « ${target.name} » ? Elle quitte « Mes leçons » de ce navigateur et va dans le fichier du pack, dans le dépôt.`;
      if (!window.confirm(question)) return;
    }
    moveLessonToPack(lesson.id, targetId);
    setOpenGroupIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    say(`« ${lesson.title} » déplacée vers ${target ? `« ${target.name} »` : '« Mes leçons (hors pack) »'}.`);
  };

  const handlePublishPack = (pack) => {
    const count = pack.lessons.length;
    const question = `Publier le pack « ${pack.name} »${count ? ` et ses ${count} leçon${count > 1 ? 's' : ''}` : ''} dans le dépôt ? Il devient un pack publié et quitte les packs de ce navigateur.`;
    if (!window.confirm(question)) return;
    const published = publishPack(pack.id);
    if (!published) {
      say('Publication impossible.', 'error');
      return;
    }
    setOpenGroupIds((prev) => [...prev, published.id]);
    say(`Pack « ${pack.name} » écrit dans le dépôt (src/data/packs/${published.id}.json). « Publier (commit) » ci-dessus pour le valider.`);
  };

  const handlePublishRepo = async (message) => {
    try {
      const result = await publishContent(message);
      if (!result.committed) {
        say('Rien à publier : les fichiers du dépôt sont déjà à jour.');
        return true;
      }
      const files = result.files?.length || 0;
      say(`Publié : commit ${result.commit} sur ${result.branch} (${files} fichier${files > 1 ? 's' : ''}). Pas de push.`);
      return true;
    } catch (error) {
      say(error.message, 'error');
      return false;
    }
  };

  return (
    <section className="parent-panel pack-workshop" aria-label="Atelier de packs">
      <div className="parent-panel-head">
        <h3>Atelier de packs</h3>
        <button type="button" className="vocab-select-btn ui-pressable" onClick={() => setShowCreate((prev) => !prev)}>
          + Nouveau pack
        </button>
      </div>
      <p className="parent-panel-subtitle">
        {isBackOffice
          ? 'Back office : les packs publiés se modifient ici et dans l’éditeur de leçons, chaque changement est écrit dans les fichiers du dépôt. Publie ton pack perso ou range une leçon dans un pack publié pour la publier.'
          : 'Crée tes packs, range-y tes leçons et choisis leur ordre. Les packs publiés sont en lecture seule : pour adapter une de leurs leçons, ouvre-la et duplique-la.'}
      </p>

      {isBackOffice ? <RepoBar repo={repo} onPublish={handlePublishRepo} /> : null}
      {isBackOffice && repo.error ? <p className="error-line">{repo.error}</p> : null}
      {status ? <p className={status.type === 'error' ? 'error-line' : 'ok-line wm-ok-line'}>{status.text}</p> : null}

      {showCreate ? (
        <form className="pack-workshop-form" onSubmit={submitCreate}>
          <label>
            Nom du pack
            <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Les animaux" autoFocus />
          </label>
          <label>
            Description (facultatif)
            <input
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
              placeholder="Ce que l’enfant y apprend"
            />
          </label>
          <div className="parent-list-actions">
            <button type="submit" className="vocab-select-btn ui-pressable">Créer le pack</button>
            <button type="button" className="vocab-select-btn ui-pressable" onClick={() => setShowCreate(false)}>
              Annuler
            </button>
          </div>
        </form>
      ) : null}

      <div className="parent-list">
        {groups.map((group) => {
          const isOpen = openGroupIds.includes(group.id);
          const isEditing = editingPackId === group.id && (group.personal || (isBackOffice && !group.loose));
          const personalIndex = personalPacks.findIndex((pack) => pack.id === group.id);
          const count = group.lessons.length;
          return (
            <div key={group.id || 'no-pack'} className="pack-workshop-group">
              <article className="parent-list-item">
                {isEditing ? (
                  <form className="pack-workshop-form" onSubmit={submitEdit}>
                    <label>
                      Nom du pack
                      <input value={editName} onChange={(event) => setEditName(event.target.value)} autoFocus />
                    </label>
                    <label>
                      Description
                      <input value={editDescription} onChange={(event) => setEditDescription(event.target.value)} />
                    </label>
                    <div className="parent-list-actions">
                      <button type="submit" className="vocab-select-btn ui-pressable">Enregistrer</button>
                      <button type="button" className="vocab-select-btn ui-pressable" onClick={() => setEditingPackId(null)}>
                        Annuler
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      className="pack-workshop-title ui-pressable"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={isOpen}
                    >
                      <span className="pack-workshop-chevron" aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                      <span>
                        <strong>
                          {group.name}
                          {group.loose ? null : (
                            <span className="vocab-editor-type-tag">
                              {' '}
                              {group.personal ? 'perso' : isBackOffice ? 'publié · dépôt' : 'publié · lecture seule'}
                            </span>
                          )}
                        </strong>
                        <p>
                          {count} leçon{count !== 1 ? 's' : ''}
                          {group.description ? ` · ${group.description}` : ''}
                        </p>
                      </span>
                    </button>
                    {group.loose ? null : (
                      <div className="parent-list-actions">
                        {group.personal ? (
                          <>
                            <button
                              type="button"
                              className="vocab-select-btn ui-pressable"
                              onClick={() => movePack(group.id, 'up')}
                              disabled={personalIndex <= 0}
                              aria-label={`Monter le pack ${group.name}`}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="vocab-select-btn ui-pressable"
                              onClick={() => movePack(group.id, 'down')}
                              disabled={personalIndex === personalPacks.length - 1}
                              aria-label={`Descendre le pack ${group.name}`}
                            >
                              ↓
                            </button>
                            <button type="button" className="vocab-select-btn ui-pressable" onClick={() => startEdit(group)}>
                              Renommer
                            </button>
                            <button type="button" className="vocab-select-btn ui-pressable" onClick={() => handleDelete(group)}>
                              Supprimer
                            </button>
                            {isBackOffice ? (
                              <button type="button" className="vocab-select-btn ui-pressable" onClick={() => handlePublishPack(group)}>
                                Publier dans le dépôt
                              </button>
                            ) : null}
                          </>
                        ) : isBackOffice ? (
                          <button type="button" className="vocab-select-btn ui-pressable" onClick={() => startEdit(group)}>
                            Renommer
                          </button>
                        ) : null}
                        <button type="button" className="vocab-select-btn ui-pressable" onClick={() => onExportPack?.(group.id)}>
                          Exporter
                        </button>
                        <label className="pack-toggle">
                          <input
                            type="checkbox"
                            checked={group.enabled}
                            onChange={(event) => setPackEnabled(group.id, event.target.checked)}
                          />
                          <span>{group.enabled ? 'Actif' : 'Désactivé'}</span>
                        </label>
                      </div>
                    )}
                  </>
                )}
              </article>

              {isOpen ? (
                <div className="pack-workshop-lessons">
                  {count ? (
                    group.lessons.map((lesson, index) => (
                      <div key={lesson.id} className="pack-workshop-lesson">
                        <span className="pack-workshop-lesson-title">
                          {index + 1}. {lesson.title}
                          <small> · {lesson.cards?.length || 0} fiches</small>
                        </span>
                        <div className="parent-list-actions">
                          {lesson.published && !isBackOffice ? null : (
                            <>
                              <button
                                type="button"
                                className="vocab-select-btn ui-pressable"
                                onClick={() => moveLessonInPack(lesson.id, 'up')}
                                disabled={index === 0}
                                aria-label={`Monter ${lesson.title}`}
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                className="vocab-select-btn ui-pressable"
                                onClick={() => moveLessonInPack(lesson.id, 'down')}
                                disabled={index === count - 1}
                                aria-label={`Descendre ${lesson.title}`}
                              >
                                ↓
                              </button>
                              <select
                                className="pack-workshop-move"
                                value="__none"
                                onChange={(event) => handleMoveToPack(lesson, event.target.value)}
                                aria-label={`Déplacer ${lesson.title} vers un autre pack`}
                              >
                                <option value="__none" disabled>Déplacer vers…</option>
                                {group.loose || lesson.published ? null : <option value={NO_PACK}>Mes leçons (hors pack)</option>}
                                {lesson.published
                                  ? null
                                  : personalPacks
                                    .filter((pack) => pack.id !== group.id)
                                    .map((pack) => (
                                      <option key={pack.id} value={pack.id}>{pack.name}</option>
                                    ))}
                                {isBackOffice ? (
                                  <optgroup label={lesson.published ? 'Autre pack publié' : 'Publier dans un pack publié'}>
                                    {publishedPacks
                                      .filter((pack) => pack.id !== group.id)
                                      .map((pack) => (
                                        <option key={pack.id} value={pack.id}>{pack.name}</option>
                                      ))}
                                  </optgroup>
                                ) : null}
                              </select>
                            </>
                          )}
                          <button type="button" className="vocab-select-btn ui-pressable" onClick={() => onOpenLesson?.(lesson.id)}>
                            Ouvrir
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="parent-empty">
                      {group.loose
                        ? 'Aucune leçon hors pack. Crée ou duplique une leçon dans l’éditeur de leçons.'
                        : 'Pack vide. Range-y une leçon avec « Déplacer vers ».'}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
