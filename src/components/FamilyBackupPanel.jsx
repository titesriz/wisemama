import { useRef, useState } from 'react';
import { buildWiseMamaLocalExportPayload, downloadJsonFile } from '../lib/localDataExport.js';
import {
  LAST_BACKUP_KEY,
  backupIsDue,
  daysSinceBackup,
  inspectBackup,
  restoreBackup,
} from '../lib/localDataImport.js';

const today = () => new Date().toISOString().slice(0, 10);

function readLastBackup() {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY) || '';
  } catch {
    return '';
  }
}

function formatDate(iso) {
  const time = Date.parse(iso || '');
  if (Number.isNaN(time)) return '';
  return new Date(time).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// The family's own backup, in the parent space: everything this browser holds
// for the app (lessons, progress, profiles, settings, the parent's and the
// child's recordings) in one file, and the way back from that file - to
// change device, or to move data between the shared site and the preview.
export default function FamilyBackupPanel() {
  const [lastBackup, setLastBackup] = useState(readLastBackup);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const days = daysSinceBackup(lastBackup);
  const due = backupIsDue(lastBackup);

  const saveBackup = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const payload = await buildWiseMamaLocalExportPayload();
      downloadJsonFile(payload, `wengarden-sauvegarde-${today()}.json`);
      const now = new Date().toISOString();
      try {
        localStorage.setItem(LAST_BACKUP_KEY, now);
      } catch {
        // the file is downloaded anyway
      }
      setLastBackup(now);
      setStatus({ tone: 'ok', text: 'Sauvegarde téléchargée. Range le fichier en lieu sûr (Drive, ordinateur).' });
    } catch {
      setStatus({ tone: 'error', text: "La sauvegarde n'a pas pu être créée. Réessaie, ou vérifie l'espace libre de l'appareil." });
    } finally {
      setBusy(false);
    }
  };

  const restoreFromFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setStatus(null);
    let payload;
    try {
      payload = JSON.parse(await file.text());
    } catch {
      setStatus({ tone: 'error', text: "Ce fichier n'est pas lisible : choisis un fichier de sauvegarde WenGarden (.json)." });
      return;
    }
    const info = inspectBackup(payload);
    if (!info.ok) {
      setStatus({ tone: 'error', text: info.error });
      return;
    }
    const when = formatDate(info.exportedAt) || 'date inconnue';
    const question = [
      `Restaurer la sauvegarde du ${when} ?`,
      `Elle contient ${info.keyCount} réglages et données, ${info.parentRecordings} enregistrement(s) du parent et ${info.childRecordings} de l'enfant.`,
      'Elle remplace tout ce que ce navigateur contient pour WenGarden. Une copie des données actuelles est téléchargée avant.',
    ].join('\n\n');
    if (!window.confirm(question)) return;
    setBusy(true);
    try {
      const current = await buildWiseMamaLocalExportPayload();
      downloadJsonFile(current, `wengarden-avant-restauration-${today()}.json`);
      await restoreBackup(payload);
      setStatus({ tone: 'ok', text: "Sauvegarde restaurée. L'application redémarre…" });
      window.setTimeout(() => window.location.reload(), 1200);
    } catch {
      setBusy(false);
      setStatus({
        tone: 'error',
        text: "La restauration n'a pas pu aller au bout. La copie téléchargée juste avant permet de revenir en arrière.",
      });
    }
  };

  return (
    <section className="parent-panel" aria-label="Sauvegarde de la famille">
      <div className="parent-panel-head">
        <h3>Sauvegarde de la famille</h3>
      </div>
      <p className="parent-panel-subtitle">
        Tout ce que l&apos;app garde sur cet appareil (leçons, progrès, profils, réglages, enregistrements) tient dans
        un fichier. Il sert à changer d&apos;appareil ou à ne rien perdre si le navigateur est vidé.
      </p>
      <p className={`family-backup-last${due ? ' due' : ''}`}>
        {days === null
          ? 'Aucune sauvegarde pour le moment.'
          : `Dernière sauvegarde : ${formatDate(lastBackup)}${days === 0 ? " (aujourd'hui)" : ` (il y a ${days} jour${days > 1 ? 's' : ''})`}.`}
        {due ? ' Pense à en faire une.' : ''}
      </p>
      <div className="parent-list-actions">
        <button type="button" className="manage-button ui-pressable" onClick={saveBackup} disabled={busy}>
          Sauvegarder
        </button>
        <button type="button" className="manage-button ui-pressable" onClick={() => fileRef.current?.click()} disabled={busy}>
          Restaurer une sauvegarde
        </button>
        <input
          ref={fileRef}
          id="family-backup-file"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={restoreFromFile}
        />
      </div>
      {status ? (
        <p className={`family-backup-status ${status.tone}`} role="status">
          {status.text}
        </p>
      ) : null}
    </section>
  );
}
