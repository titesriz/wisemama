import { useMemo, useState } from 'react';
import { HANZI_FONT_OPTIONS, getHanziFontPreference, applyHanziFontPreference } from '../lib/hanziFont.js';
import { useScriptMode } from '../context/ScriptModeContext.jsx';
import { isDevMode } from '../config.js';
import PackWorkshop from './PackWorkshop.jsx';
import FamilyBackupPanel from './FamilyBackupPanel.jsx';
import ActiveTimePanel from './ActiveTimePanel.jsx';
import AcquisitionPanel from './AcquisitionPanel.jsx';
import { describeBuild } from '../lib/buildInfo.js';
import '../styles/choice-hub.css';
import '../styles/parent-mode.css';

function getCardKey(lessonId, cardId) {
  return `${lessonId}:${cardId}`;
}

export default function ParentSpacePage({
  profiles = [],
  lessons = [],
  progressMap = {},
  onClose,
  onOpenLessonEditor,
  onOpenLesson,
  onOpenVocabularyEditor,
  packs = [],
  onSetPackEnabled,
  onExportPack,
  onExportAllData,
}) {
  const [fontChoice, setFontChoice] = useState(getHanziFontPreference());
  const { mode: scriptMode, setMode: setScriptModeValue } = useScriptMode();
  const childProfile = profiles.find((profile) => profile.role === 'child') || profiles[0] || null;

  const lessonProgress = useMemo(
    () =>
      lessons.map((lesson) => {
        const total = lesson.cards?.length || 0;
        const mastered = (lesson.cards || []).filter(
          (card) => (progressMap[getCardKey(lesson.id, card.id)] ?? 0) > 0,
        ).length;
        const percent = total ? Math.round((mastered / total) * 100) : 0;
        return { id: lesson.id, title: lesson.title || 'Leçon', mastered, total, percent };
      }),
    [lessons, progressMap],
  );

  const handleFontChange = (event) => {
    const value = event.target.value;
    setFontChoice(value);
    applyHanziFontPreference(value);
  };

  return (
    <section className="hub-page">
      <header className="hub-header">
        <div className="hub-header-top-row">
          <button type="button" className="hub-logo-btn ui-pressable" onClick={onClose} aria-label="Retour">
            文
          </button>
          <button type="button" className="hub-back-btn ui-pressable" onClick={onClose}>
            ← Retour
          </button>
        </div>
        <div className="hub-header-text">
          <h1>Espace parent</h1>
          <p>Progrès de {childProfile?.name || 'l’enfant'} et réglages simples.</p>
        </div>
      </header>

      <section className="parent-panel" aria-label="Editeur de lecons">
        <div className="parent-panel-head">
          <h3>Éditeur de leçons</h3>
        </div>
        <p className="parent-panel-subtitle">
          Créer, modifier, dupliquer ou supprimer des leçons (leçons de pack comme leçons perso).
        </p>
        <button type="button" className="manage-button ui-pressable" onClick={onOpenLessonEditor}>
          Ouvrir l'éditeur de leçons
        </button>
      </section>

      <section className="parent-panel" aria-label="Editeur de vocabulaire">
        <div className="parent-panel-head">
          <h3>Vocabulaire</h3>
        </div>
        <p className="parent-panel-subtitle">
          Parcourir et éditer tous les caractères et mots de vocabulaire (indépendamment des leçons).
        </p>
        <button type="button" className="manage-button ui-pressable" onClick={onOpenVocabularyEditor}>
          Ouvrir l'éditeur de vocabulaire
        </button>
      </section>

      <FamilyBackupPanel />

      <section className="parent-panel" aria-label="Export des donnees">
        <div className="parent-panel-head">
          <h3>Export des données</h3>
        </div>
        <p className="parent-panel-subtitle">
          Tout ce qui a été édité ici (leçons, caractères, vocabulaire, liens) ne vit que dans ce
          navigateur - pas de serveur. Exporte un fichier unique pour le faire suivre et l'intégrer au dépôt.
        </p>
        <button type="button" className="manage-button ui-pressable" onClick={onExportAllData}>
          Exporter toutes mes données
        </button>
      </section>

      {/* The pack workshop is Anna's tool for now; families get it at the end
          of phase 1 and keep the simple on/off list until then. */}
      {isDevMode ? (
        <PackWorkshop onOpenLesson={onOpenLesson} onExportPack={onExportPack} />
      ) : (
      <section className="parent-panel" aria-label="Packs de lecons">
        <div className="parent-panel-head">
          <h3>Packs de leçons</h3>
        </div>
        <p className="parent-panel-subtitle">
          Active ou désactive un pack pour le cacher partout dans l'app, ou exporte-le à part.
        </p>
        {packs.length ? (
          <div className="parent-list">
            {packs.map((pack) => (
              <article key={pack.id} className="parent-list-item">
                <div>
                  <strong>{pack.name}</strong>
                  <p>
                    {pack.lessonCount} leçon{pack.lessonCount !== 1 ? 's' : ''}
                    {pack.description ? ` · ${pack.description}` : ''}
                  </p>
                </div>
                <div className="parent-list-actions">
                  <button
                    type="button"
                    className="vocab-select-btn ui-pressable"
                    onClick={() => onExportPack?.(pack.id)}
                  >
                    Exporter
                  </button>
                  <label className="pack-toggle">
                    <input
                      type="checkbox"
                      checked={pack.enabled}
                      onChange={(event) => onSetPackEnabled?.(pack.id, event.target.checked)}
                    />
                    <span>{pack.enabled ? 'Actif' : 'Désactivé'}</span>
                  </label>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="parent-empty">Aucun pack disponible.</p>
        )}
      </section>
      )}

      <ActiveTimePanel profile={childProfile} />

      <AcquisitionPanel profile={childProfile} lessons={lessons} />

      <section className="parent-panel" aria-label="Progres par lecon">
        <div className="parent-panel-head">
          <h3>Progrès par leçon</h3>
        </div>
        {lessonProgress.length ? (
          <div className="parent-grid">
            {lessonProgress.map((item) => (
              <article key={item.id} className="parent-stat-card">
                <strong>{item.title}</strong>
                <p>{item.mastered}/{item.total} cartes</p>
                <div className="parent-progress-track" aria-hidden="true">
                  <span style={{ width: `${item.percent}%` }} />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="parent-empty">Aucune leçon disponible.</p>
        )}
      </section>

      <section className="parent-panel" aria-label="Reglages">
        <div className="parent-panel-head">
          <h3>Réglages</h3>
        </div>
        <section className="parent-settings-font">
          <h4>Police chinoise</h4>
          <div className="parent-font-select">
            <label htmlFor="parent-space-hanzi-font">Police Hanzi</label>
            <select id="parent-space-hanzi-font" value={fontChoice} onChange={handleFontChange}>
              {HANZI_FONT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <p className="parent-font-preview">我们一起学中文。欢迎！</p>
        </section>

        <section className="parent-settings-font">
          <h4>Caractères simplifiés / traditionnels</h4>
          <div className="script-mode-switch">
            <button
              type="button"
              className={`script-mode-btn ui-pressable ${scriptMode === 'simplified' ? 'active' : ''}`}
              onClick={() => setScriptModeValue('simplified')}
            >
              简体 Simplifié
            </button>
            <button
              type="button"
              className={`script-mode-btn ui-pressable ${scriptMode === 'traditional' ? 'active' : ''}`}
              onClick={() => setScriptModeValue('traditional')}
            >
              繁體 Traditionnel
            </button>
          </div>
          <p className="parent-font-preview">
            {scriptMode === 'traditional' ? '我們一起學中文。歡迎！' : '我们一起学中文。欢迎！'}
          </p>
        </section>
      </section>

      {/* Credits the licenses ask for (details in public/licenses/THIRD_PARTY_NOTICES.txt). */}
      <section className="parent-panel parent-credits" aria-label="Crédits et licences">
        <details>
          <summary>Crédits et licences</summary>
          <ul>
            <li>
              Avatars : style « Toon Head » de DiceBear, remix de « ToonHead » de Johan Melin, sous licence{' '}
              <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY 4.0</a>.
            </li>
            <li>
              Structure des caractères (radicaux, décomposition, étymologie) : projet Make Me a Hanzi, d’après Unihan
              et CJKlib, sous licence <a href="/licenses/LGPL-3.0.txt" target="_blank" rel="noreferrer">LGPL 3.0</a>.
              Tracés de l’écriture : Make Me a Hanzi et Arphic Technology, sous licence publique Arphic.
            </li>
            <li>
              Dictionnaire chinois-français : CFDICT de Chine Informations (
              <a href="https://chine.in" target="_blank" rel="noreferrer">chine.in</a>), sous licence{' '}
              <a href="https://creativecommons.org/licenses/by-sa/3.0/deed.fr" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>,
              adapté pour les enfants.
            </li>
            <li>Liste HSK 1 : complete-hsk-vocabulary de Yanis Zafirópulos, sous licence MIT.</li>
            <li>Polices : LXGW WenKai GB (SIL Open Font License) et AR PL UKai (licence publique Arphic).</li>
          </ul>
          <a href="/licenses/THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer">
            Toutes les mentions et licences
          </a>
        </details>
      </section>

      {/* Which version is running (see src/lib/buildInfo.js). */}
      <p className="parent-build-info" data-testid="build-info">
        Version : {describeBuild(import.meta.env)}
      </p>
    </section>
  );
}
