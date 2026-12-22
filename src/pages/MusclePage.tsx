import { en } from '../i18n/en';
import { ROLES } from '../schema/constants';
import { usageOf, variationUsesOf } from '../data/indexes';
import { getMuscle } from '../data/muscles';
import { useDocumentTitle } from '../lib/hooks';
import { tendonsOfMuscle } from '../data/tendons';
import { compareHref, tendonHref } from '../lib/router';
import { fullName, muscleName } from '../lib/names';
import { MuscleLocator, TendonSwatch } from '../components/BodyMaps';
import { NotFoundPage } from '../components/Shell';
import { BackLink, ExerciseCard, More, RoleSwatch } from '../components/ui';

export function MusclePage({ id }: { id: string }) {
  const muscle = getMuscle(id);
  useDocumentTitle(muscle ? fullName(muscle) : en.muscle.notFoundTitle);
  if (!muscle) return <NotFoundPage title={en.muscle.notFoundTitle} text={en.muscle.notFoundText} />;

  const n = muscleName(muscle);
  const tendons = tendonsOfMuscle(muscle.id);
  const usage = usageOf(muscle.id);
  const viaVariation = variationUsesOf(muscle.id);
  const total = ROLES.reduce((s, r) => s + usage[r].length, 0);

  return (
    <article className="page muscle-page">
      <BackLink fallback="/" />
      <header className="page-head">
        <h1 tabIndex={-1}>
          {n.common}
          {n.anatomical && <span className="h1-anat"> ({n.anatomical})</span>}
        </h1>
        <p className="tags">
          <span className="tag">{muscle.parentGroup}</span>
          {en.muscleRegions[muscle.region] !== muscle.parentGroup && <span className="tag">{en.muscleRegions[muscle.region]}</span>}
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
          {tendons.length > 0 && (
            <>
              <h3 className="sub-title">{en.tendon.ofMuscle}</h3>
              <ul className="chip-row">
                {tendons.map((t) => (
                  <li key={t.id}>
                    <a className="chip chip-link" href={tendonHref(t.id)}>
                      <TendonSwatch />
                      {t.name}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          {muscle.advancedNote && (
            <More summary={en.muscle.moreDetail}>
              <p>{muscle.advancedNote}</p>
            </More>
          )}
        </section>
      </div>

      <section className="trained-by" aria-labelledby="trained-title">
        <h2 id="trained-title" className="section-title">
          {en.muscle.trainedBy}
        </h2>
        {total === 0 && viaVariation.length === 0 && <p className="hint">{en.muscle.noExercises}</p>}
        {viaVariation.length > 0 && (
          <div className="role-group via-variation">
            <h3 className="role-group-title">
              {en.muscle.viaVariation}
              <span className="role-group-help">{en.muscle.viaVariationHelp}</span>
            </h3>
            <ul className="chip-row">
              {viaVariation.map(({ exercise, variation, role }) => (
                <li key={`${exercise.id}/${variation.id}`}>
                  <a className="chip chip-link" href={compareHref(exercise.id, variation.id)}>
                    <RoleSwatch kind={role} />
                    {exercise.name}: {variation.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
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
