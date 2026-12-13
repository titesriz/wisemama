import { orderPacks, packDisplay } from '../lib/packChoice.js';
import '../styles/pack-pages.css';

/**
 * Leçon -> « Choisis ton pack » (Anna's iPad review, 2026-12-12): one big
 * button per pack switched on in Espace parent, with its picture (an emoji
 * until the pictures come), its number of lessons, its difficulty and, for
 * a pack with a track, how many lessons are done.
 */
export default function PackChoicePage({ packs = [], allPacks = [], lessonsOf, doneCountOf, activePackId = '', onChoosePack }) {
  const { packs: ordered, nextId } = orderPacks(packs, activePackId, allPacks);
  return (
    <section className="pack-choice">
      <h1 className="pack-choice-title">Choisis ton pack</h1>
      <div className="pack-choice-grid">
        {ordered.map((pack) => {
          const { emoji, difficulty, requires } = packDisplay(pack, allPacks);
          const count = lessonsOf(pack.id).length;
          const done = doneCountOf ? doneCountOf(pack.id) : null;
          return (
            <button
              key={pack.id}
              type="button"
              className={`pack-choice-card ui-pressable${pack.id === activePackId ? ' is-current' : ''}`}
              onClick={() => onChoosePack?.(pack.id)}
            >
              {pack.id === activePackId ? <span className="pack-choice-current">▶ En cours</span> : null}
              {pack.id === nextId ? <span className="pack-choice-current pack-choice-next">⭐ Conseillé ensuite</span> : null}
              <span className="pack-choice-emoji" aria-hidden="true">{emoji}</span>
              <strong className="pack-choice-name">{pack.name || pack.id}</strong>
              <span className="pack-choice-facts">
                <span>{count} leçon{count > 1 ? 's' : ''}</span>
                <span className={`pack-choice-level is-${Math.min(difficulty, 3)}`}>Difficulté {difficulty}</span>
                {done !== null ? <span>✓ {done} / {count} finies</span> : null}
              </span>
              {requires ? <span className="pack-choice-requires">Après « {requires} »</span> : null}
              {pack.description ? <span className="pack-choice-desc">{pack.description}</span> : null}
            </button>
          );
        })}
      </div>
      {!packs.length ? <p className="parent-empty">Aucun pack activé : demande à un parent (Espace parent).</p> : null}
    </section>
  );
}
