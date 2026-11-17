import { useState } from 'react';
import { useLessons } from '../context/LessonsContext.jsx';
import { lessonsOfPack } from '../utils/database/packWorkshop.js';

// Lessons outside any pack are shown as one more group, under this id.
const NO_PACK = '';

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
    moveLessonToPack(lesson.id, targetId);
    const target = personalPacks.find((pack) => pack.id === targetId);
    setOpenGroupIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    say(`« ${lesson.title} » déplacée vers ${target ? `« ${target.name} »` : '« Mes leçons (hors pack) »'}.`);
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
        Crée tes packs, range-y tes leçons et choisis leur ordre. Les packs publiés sont en lecture seule :
        pour adapter une de leurs leçons, ouvre-la et duplique-la.
      </p>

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
          const isEditing = editingPackId === group.id && group.personal;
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
                            <span className="vocab-editor-type-tag"> {group.personal ? 'perso' : 'publié · lecture seule'}</span>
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
                          </>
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
                          {lesson.published ? null : (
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
                                {group.loose ? null : <option value={NO_PACK}>Mes leçons (hors pack)</option>}
                                {personalPacks
                                  .filter((pack) => pack.id !== group.id)
                                  .map((pack) => (
                                    <option key={pack.id} value={pack.id}>{pack.name}</option>
                                  ))}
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
