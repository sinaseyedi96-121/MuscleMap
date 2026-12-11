import { useCallback } from 'react';
import { en } from '../i18n/en';
import type { Exercise } from '../schema/exercise';
import { familyOf, getExercise } from '../data/exercises';
import { getMuscle } from '../data/muscles';
import { photosFor, type ShownPhoto } from '../data/photos';
import { useDocumentTitle, useReducedMotion } from '../lib/hooks';
import { useMode } from '../lib/mode';
import { exerciseHref, navigate } from '../lib/router';
import { ExerciseMuscleMap, RoleLegend } from '../components/BodyMaps';
import { DetailDialog } from '../components/DetailView';
import { coverOf, MistakeList, PoseAnimation, PoseCover } from '../components/Poses';
import { NotFoundPage } from '../components/Shell';
import { Variations } from '../components/Variations';
import { BackLink, DifficultyMeter, PhotoCredit, Section } from '../components/ui';

const CUE_KEYS = ['back', 'shoulders', 'knees', 'other'] as const;

function PhotoFigure({ photo }: { photo: ShownPhoto }) {
  const phase = en.exercise.photoPhase[photo.phase];
  return (
    <figure className="photo">
      <img src={photo.url} alt={photo.alt} loading="lazy" decoding="async" />
      <figcaption>
        {phase && <strong className="photo-phase">{phase}. </strong>}
        {en.exercise.photo}: <PhotoCredit photo={photo} />.{' '}
        {en.exercise.license}:{' '}
        <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license">
          {en.licenses[photo.license] ?? photo.license}
        </a>
        .{' '}
        <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">
          {en.exercise.source}
        </a>
        {photo.changes && (
          <>
            . {en.exercise.changes}: {photo.changes}
          </>
        )}
      </figcaption>
    </figure>
  );
}

function SectionNav() {
  const reduced = useReducedMotion();
  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };
  const items: [string, string][] = [
    ['howto', en.exercise.howTo],
    ['muscles', en.exercise.musclesTitle],
    ['variations', en.exercise.variationsTitle],
    ['injury', en.exercise.injuryTitle],
  ];
  return (
    <nav className="section-nav" aria-label={en.exercise.sectionsNav}>
      {items.map(([id, label]) => (
        <button key={id} type="button" className="chip" onClick={() => go(id)}>
          {label}
        </button>
      ))}
    </nav>
  );
}

function FamilyLinks({ exercise }: { exercise: Exercise }) {
  const siblings = familyOf(exercise);
  if (!siblings.length) return null;
  return (
    <nav className="family" aria-labelledby="family-title">
      <h2 id="family-title" className="family-title">
        {en.exercise.familyTitle}
      </h2>
      <ul className="chip-row">
        {siblings.map((s) => (
          <li key={s.id}>
            <a className="chip chip-link" href={exerciseHref(s.id)}>
              {s.name}
              <span className="family-equip">{s.equipment.map((e) => en.equipment[e]).join(', ')}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ExerciseContent({ exercise, zoom }: { exercise: Exercise; zoom: string | null }) {
  const { advanced } = useMode();
  const photos = photosFor(exercise);
  const path = `/exercise/${exercise.id}`;

  const openDetail = useCallback(
    (muscle?: string) => navigate(`${path}?zoom=${muscle && getMuscle(muscle) ? encodeURIComponent(muscle) : '1'}`, { state: { mmZoom: true } }),
    [path],
  );
  const closeDetail = useCallback(() => {
    const st = window.history.state as { mmZoom?: boolean } | null;
    if (st?.mmZoom) window.history.back();
    else navigate(path, { replace: true });
  }, [path]);

  const cues = CUE_KEYS.filter((k) => exercise.cues[k].length > 0);

  return (
    <article className="page exercise-page">
      <BackLink fallback="/exercises" />
      <header className="page-head ex-head">
        {coverOf(exercise) && <PoseCover exercise={exercise} className="ex-head-cover" />}
        <h1 tabIndex={-1}>{exercise.name}</h1>
        {exercise.aliases.length > 0 && (
          <p className="aliases">
            {en.exercise.alsoCalled}: {exercise.aliases.join(', ')}
          </p>
        )}
        <dl className="facts">
          <div>
            <dt>{en.exercise.equipment}</dt>
            <dd>{exercise.equipment.map((e) => en.equipment[e]).join(', ')}</dd>
          </div>
          <div>
            <dt>{en.exercise.difficulty}</dt>
            <dd>
              <DifficultyMeter level={exercise.difficulty} />
            </dd>
          </div>
          <div>
            <dt>{en.exercise.region}</dt>
            <dd>{en.exerciseRegions[exercise.region]}</dd>
          </div>
        </dl>
        <p className="lead summary">{exercise.summary}</p>
        <FamilyLinks exercise={exercise} />
      </header>

      <SectionNav />

      <div className="ex-top">
        <Section id="howto" title={en.exercise.howTo} className="howto">
          <div className="media">
            <PoseAnimation exercise={exercise} />
            {photos.length > 0 && (
              <div className={`photos n${photos.length}`}>
                {photos.map((p) => (
                  <PhotoFigure key={p.src} photo={p} />
                ))}
              </div>
            )}
          </div>
          <div className="steps-block">
            <h3 className="sub-title">{en.exercise.steps}</h3>
            <ol className="steps">
              {exercise.steps.beginner.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {advanced && exercise.steps.advanced.length > 0 && (
              <div className="adv-block">
                <h3 className="sub-title">{en.exercise.advancedSteps}</h3>
                <ul className="adv-steps">
                  {exercise.steps.advanced.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>

        <Section id="muscles" title={en.exercise.musclesTitle} intro={en.exercise.musclesIntro} className="muscles">
          <ExerciseMuscleMap exercise={exercise} onOpen={openDetail} />
          <p className="zoom-row">
            <button type="button" className="btn zoom-btn" onClick={() => openDetail()}>
              <span aria-hidden="true" className="icon">⤢</span>
              {en.exercise.zoom}: {en.detailRegions[exercise.detailRegion]}
            </button>
          </p>
          <RoleLegend exercise={exercise} />
        </Section>
      </div>

      <Section id="variations" title={en.exercise.variationsTitle} intro={exercise.variations.length ? en.exercise.variationsIntro : undefined}>
        <Variations exercise={exercise} />
      </Section>

      <Section id="injury" title={en.exercise.injuryTitle} intro={en.exercise.injuryIntro}>
        <MistakeList exercise={exercise} />
        {cues.length > 0 && (
          <div className="cues">
            <h3 className="sub-title">{en.exercise.cuesTitle}</h3>
            <div className="cue-groups">
              {cues.map((k) => (
                <div className="cue-group" key={k}>
                  <h4>{en.cueGroups[k]}</h4>
                  <ul>
                    {exercise.cues[k].map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </Section>

      <DetailDialog exercise={exercise} open={zoom !== null} initialMuscle={zoom && zoom !== '1' ? zoom : null} onClose={closeDetail} />
    </article>
  );
}

export function ExercisePage({ id, query }: { id: string; query: URLSearchParams }) {
  const exercise = getExercise(id);
  useDocumentTitle(exercise ? exercise.name : en.exercise.notFoundTitle);
  if (!exercise) return <NotFoundPage title={en.exercise.notFoundTitle} text={en.exercise.notFoundText} />;
  return <ExerciseContent exercise={exercise} zoom={query.get('zoom')} />;
}
