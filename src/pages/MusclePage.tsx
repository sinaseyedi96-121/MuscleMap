import { en } from '../i18n/en';
import { ROLES } from '../schema/constants';
import { usageOf } from '../data/indexes';
import { getMuscle } from '../data/muscles';
import { useDocumentTitle } from '../lib/hooks';
import { useMode } from '../lib/mode';
import { fullName, muscleName } from '../lib/names';
import { MuscleLocator } from '../components/BodyMaps';
import { NotFoundPage } from '../components/Shell';
import { ExerciseCard, RoleSwatch } from '../components/ui';

export function MusclePage({ id }: { id: string }) {
  const muscle = getMuscle(id);
  const { advanced } = useMode();
  useDocumentTitle(muscle ? fullName(muscle) : en.muscle.notFoundTitle);
  if (!muscle) return <NotFoundPage title={en.muscle.notFoundTitle} text={en.muscle.notFoundText} />;

  const n = muscleName(muscle);
  const usage = usageOf(muscle.id);
  const total = ROLES.reduce((s, r) => s + usage[r].length, 0);

  return (
    <article className="page muscle-page">
      <a className="back-link" href="#/">
        <span aria-hidden="true">←</span> {en.muscle.backToMap}
      </a>
      <header className="page-head">
        <h1 tabIndex={-1}>
          {n.common}
          {n.anatomical && <span className="h1-anat"> ({n.anatomical})</span>}
        </h1>
        <p className="tags">
          <span className="tag">{muscle.parentGroup}</span>
          <span className="tag">{en.muscleRegions[muscle.region]}</span>
          <span className={`tag${muscle.layer === 'deep' ? ' tag-strong' : ''}`}>{muscle.layer === 'deep' ? en.muscle.layerDeep : en.muscle.layerSurface}</span>
        </p>
      </header>

      <div className="muscle-layout">
        <MuscleLocator muscle={muscle} />
        <section className="muscle-about" aria-labelledby="fn-title">
          <h2 id="fn-title" className="section-title">
            {en.muscle.whatItDoes}
          </h2>
          <p className="lead">{muscle.function}</p>
          {advanced && muscle.advancedNote && (
            <div className="adv-block">
              <h3>{en.muscle.moreDetail}</h3>
              <p>{muscle.advancedNote}</p>
            </div>
          )}
        </section>
      </div>

      <section className="trained-by" aria-labelledby="trained-title">
        <h2 id="trained-title" className="section-title">
          {en.muscle.trainedBy}
        </h2>
        {total === 0 && <p className="hint">{en.muscle.noExercises}</p>}
        {ROLES.map((role) =>
          usage[role].length ? (
            <div className="role-group" key={role}>
              <h3 className="role-group-title">
                <RoleSwatch kind={role} />
                {en.roleGroups[role]}
                <span className="role-group-help">{en.roleHelp[role]}</span>
              </h3>
              <ul className="ex-list">
                {usage[role].map((ex) => (
                  <li key={ex.id}>
                    <ExerciseCard exercise={ex} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
      </section>
    </article>
  );
}
