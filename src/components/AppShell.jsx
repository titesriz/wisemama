import AvatarRenderer from './AvatarRenderer.jsx';
import AvatarEditor from './AvatarEditor.jsx';
import TrackBar from './TrackBar.jsx';
import { useEffect, useState } from 'react';
import { SCREEN } from '../lib/screens.js';
import { askToLeave, inProgressKind, setLeaveAsker } from '../lib/exitGuard.js';
import '../styles/app-shell.css';

const FOOTER_BUTTONS = [
  { key: 'lessons', label: 'Leçons' },
  { key: 'vocab', label: 'Fiche' },
  { key: 'writing', label: 'Écriture' },
  { key: 'test', label: 'Évaluation' },
];

const FOOTER_TARGETS = {
  global: {
    lessons: { screen: SCREEN.HUB_LESSONS },
    vocab: { screen: SCREEN.HUB_VOCAB },
    writing: { screen: SCREEN.HUB_WRITING },
    test: { screen: SCREEN.HUB_TEST },
  },
  lesson: {
    lessons: { screen: SCREEN.LESSON_TEXT },
    vocab: { screen: SCREEN.LESSON_VOCAB },
    writing: { screen: SCREEN.LESSON_WRITING_SETUP },
    test: { screen: SCREEN.LESSON_QUIZ },
  },
};

export function AvatarEditorModal({ onClose }) {
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Editeur avatar" onClick={onClose}>
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <strong>Editeur Avatar</strong>
          <button type="button" className="button secondary button-sm" onClick={onClose}>
            Fermer
          </button>
        </div>
        <AvatarEditor />
      </div>
    </div>
  );
}

export default function AppShell({
  crumbs = [],
  scope = { type: 'global' },
  activeHub = '',
  onNavigate,
  onGoHome,
  profile,
  onOpenAvatarEditor,
  avatarOpen = false,
  onCloseAvatarEditor,
  headerAction = null,
  // « ▶ Parcours »: back to the track of the lesson in progress, from
  // anywhere (Anna's review of 2026-12-11). { label, onClick } or null.
  trackAction = null,
  // Inside a lesson of a pack with a track, the footer is the track
  // (TrackBar.jsx, Anna's iPad review of 2026-12-12): { texts, cursor,
  // onOpen(level, step), onLeave } or null.
  trackBar = null,
  children,
}) {
  const footerTargets = FOOTER_TARGETS[scope.type === 'lesson' ? 'lesson' : 'global'];
  const lessonId = scope.type === 'lesson' ? scope.lessonId : '';
  const hasHiddenCrumbs = crumbs.length > 2;
  // An exercise in progress: leaving asks first (exitGuard.js).
  const [pendingLeave, setPendingLeave] = useState(null);
  const [leaveKind, setLeaveKind] = useState('exercise');
  useEffect(() => setLeaveAsker((action) => {
    setLeaveKind(inProgressKind() || 'exercise');
    setPendingLeave(() => action);
  }), []);
  const isGame = leaveKind === 'game';
  const leave = (action) => askToLeave(action);

  return (
    <div className="app-shell">
      <header className="app-shell-header">
        <button type="button" className="app-shell-logo ui-pressable" onClick={() => leave(() => onGoHome?.())} aria-label="Retour à l'accueil">
          文
        </button>

        <nav className="app-shell-crumbs" aria-label="Fil d'Ariane">
          {hasHiddenCrumbs ? <span className="app-shell-crumb-ellipsis" aria-hidden="true">…</span> : null}
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1;
            const isHiddenOnNarrow = hasHiddenCrumbs && index < crumbs.length - 2;
            const className = `app-shell-crumb ${isLast ? 'is-current' : ''} ${isHiddenOnNarrow ? 'is-hidden-narrow' : ''}`;
            return (
              <span key={`${crumb.label}-${index}`} className={className}>
                {index > 0 ? <span className="app-shell-sep" aria-hidden="true">›</span> : null}
                {isLast || !crumb.onClick ? (
                  <span aria-current={isLast ? 'page' : undefined}>{crumb.label}</span>
                ) : (
                  <button type="button" className="app-shell-crumb-link ui-pressable" onClick={() => leave(crumb.onClick)}>
                    {crumb.label}
                  </button>
                )}
                {crumb.icon ? (
                  <button
                    type="button"
                    className="app-shell-crumb-icon-btn ui-pressable"
                    onClick={crumb.onIconClick}
                    aria-label={crumb.iconLabel || 'Options'}
                  >
                    {crumb.icon}
                  </button>
                ) : null}
              </span>
            );
          })}
        </nav>

        {headerAction ? (
          <button
            type="button"
            className="app-shell-header-action ui-pressable"
            onClick={headerAction.onClick}
            aria-label={headerAction.label}
          >
            {headerAction.icon}
          </button>
        ) : null}

        {trackAction ? (
          <button
            type="button"
            className="app-shell-track-btn ui-pressable"
            onClick={() => leave(trackAction.onClick)}
            title={trackAction.label}
          >
            ▶ Parcours
          </button>
        ) : null}

        <button
          type="button"
          className="app-shell-avatar ui-pressable"
          onClick={() => onOpenAvatarEditor?.()}
          aria-label="Modifier l'avatar de l'enfant"
        >
          <AvatarRenderer config={profile?.avatar} size={40} alt={`Avatar ${profile?.name || 'Enfant'}`} loading="eager" />
        </button>
      </header>

      <main className="app-shell-main">{children}</main>

      {trackBar ? (
        <TrackBar {...trackBar} leave={leave} />
      ) : (
      <nav className="app-shell-footer" aria-label="Navigation principale">
        {FOOTER_BUTTONS.map((button) => {
          const isActive = activeHub === button.key;
          return (
            <button
              key={button.key}
              type="button"
              className={`app-shell-footer-btn app-shell-footer-${button.key} ui-pressable ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                const target = footerTargets[button.key];
                if (target) leave(() => onNavigate?.(target.screen, lessonId));
              }}
            >
              {button.label}
            </button>
          );
        })}
      </nav>
      )}

      {pendingLeave ? (
        <div className="app-shell-leave-overlay" role="dialog" aria-modal="true" aria-labelledby="app-shell-leave-title">
          <div className="app-shell-leave-card">
            <p id="app-shell-leave-title" className="app-shell-leave-title">{isGame ? 'Quitter le jeu ?' : 'Quitter l’exercice ?'}</p>
            <p className="app-shell-leave-text">{isGame ? 'La partie en cours sera perdue.' : 'Ton travail sera perdu.'}</p>
            <div className="app-shell-leave-actions">
              <button type="button" className="button ui-pressable" onClick={() => setPendingLeave(null)} autoFocus>
                {isGame ? 'Continuer à jouer' : 'Continuer l’exercice'}
              </button>
              <button
                type="button"
                className="button secondary ui-pressable"
                onClick={() => {
                  const action = pendingLeave;
                  setPendingLeave(null);
                  action?.();
                }}
              >
                Quitter
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {avatarOpen ? <AvatarEditorModal onClose={() => onCloseAvatarEditor?.()} /> : null}
    </div>
  );
}
