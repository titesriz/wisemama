import { Fragment, useMemo } from 'react';
import { proofsFromEvents } from '../lib/acquisition.js';
import { isTrackPack, lessonAcquisition, trackOptions } from '../lib/acquisitionReport.js';
import { useLessons } from '../context/LessonsContext.jsx';
import { getProfileEvents } from '../lib/quizLog.js';
import { getSeriesRecords } from '../lib/seriesLog.js';
import '../styles/lesson-track.css';

// Espace parent: where each item of the track lessons stands (« acquis »,
// acquisitionReport.js) - per lesson, each character or word with its
// facets: Lire, Sens, Écrire, each « n/3 » or ✓.

const FACET_LABELS = [['lire', 'Lire'], ['signification', 'Sens'], ['ecrire', 'Écrire']];
// The level of each item (lessonTrack.entryLevel).
const LEVEL_SIGNS = { ecrire: ['✏️', 'à écrire'], lire: ['📖', 'à lire'], reconnaitre: ['👁️', 'à reconnaître'], bonus: ['⭐', 'bonus'] };
const STATUS_LABELS = { acquis: 'acquis', 'a-revoir': 'à revoir', nouveau: 'nouveau', oral: '⭐ bonus' };

function facetCell(facet) {
  if (!facet) return <td className="acq-cell is-none">—</td>;
  if (facet.status === 'acquis') return <td className="acq-cell is-acquis">✓</td>;
  return <td className={`acq-cell is-${facet.status}`}>{facet.count}/3</td>;
}

export default function AcquisitionPanel({ profile, lessons = [] }) {
  const { getPacks } = useLessons();
  const packs = getPacks();
  const packOf = (lesson) => packs.find((pack) => pack.id === lesson.packId);
  const trackLessons = lessons.filter((lesson) => isTrackPack(packOf(lesson)));
  const reports = useMemo(() => {
    if (!profile?.id || !trackLessons.length) return [];
    const idToHanzi = Object.fromEntries(trackLessons.flatMap((lesson) => (lesson.cards || []).map((card) => [card.id, card.hanzi])));
    const evaluationSessionIds = trackLessons.flatMap((lesson) => getSeriesRecords(profile.id, lesson.id).map((record) => record.sessionId));
    const proofs = proofsFromEvents(getProfileEvents(profile.id), { idToHanzi, evaluationSessionIds });
    return trackLessons.map((lesson) => ({ lesson, ...lessonAcquisition(lesson, proofs, trackOptions(lesson, packOf(lesson))) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, lessons]);

  if (!trackLessons.length) return null;
  return (
    <section className="parent-panel" aria-label="Caracteres acquis">
      <div className="parent-panel-head">
        <h3>Caractères acquis</h3>
      </div>
      <p className="acq-help">
        Acquis = 3 réussites dans 3 exercices différents (Lire : dont l&apos;Évaluation, la fiche et « Je sais lire sans pinyin » ; Sens : dont l&apos;Évaluation et la fiche), et pour Écrire 3 réussites sans modèle (Difficile ou Dictée). Les mots ne s&apos;écrivent pas.
      </p>
      {reports.map(({ lesson, items, acquired, total }) => (
        <details key={lesson.id} className="acq-lesson">
          <summary>
            <strong>{lesson.title || 'Leçon'}</strong>
            <span className="acq-count">{acquired} / {total} acquis</span>
          </summary>
          <div className="acq-table-wrap">
            <table className="acq-table">
              <thead>
                <tr>
                  <th scope="col">Texte</th>
                  <th scope="col">Caractère / mot</th>
                  {FACET_LABELS.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
                  <th scope="col">État</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={`${item.level}-${item.hanzi}`} className={`is-${item.status}`}>
                    <td className="acq-level">{item.level}</td>
                    <td className="acq-hanzi"><span lang="zh">{item.hanzi}</span>{LEVEL_SIGNS[item.kind?.level] ? <span className="acq-level-sign" title={LEVEL_SIGNS[item.kind.level][1]} aria-label={LEVEL_SIGNS[item.kind.level][1]}> {LEVEL_SIGNS[item.kind.level][0]}</span> : null}</td>
                    {FACET_LABELS.map(([key]) => <Fragment key={key}>{facetCell(item.facets[key])}</Fragment>)}
                    <td className={`acq-status is-${item.status}`}>{STATUS_LABELS[item.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </section>
  );
}
