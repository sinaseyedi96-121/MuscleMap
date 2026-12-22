import { AddToPlan } from '../components/AddToPlan';
import { useCallback, useEffect, useRef } from 'react';
import { en } from '../i18n/en';
import type { Exercise } from '../schema/exercise';
import { getExercise } from '../data/exercises';
import { getMuscle } from '../data/muscles';
import { photosFor, type ShownPhoto } from '../data/photos';
import { useDocumentTitle, useReducedMotion } from '../lib/hooks';
import { navigate, painHref } from '../lib/router';
import { painsWithSwapFor } from '../data/pains';
import { scrollToSection } from '../lib/scrollTo';
import { ExerciseMuscleMap, RoleLegend } from '../components/BodyMaps';
import { DetailDialog } from '../components/DetailView';
import { coverOf, MistakeList, PoseAnimation, PoseCover } from '../components/Poses';
import { NotFoundPage } from '../components/Shell';
import { CompareSetups } from '../components/Compare';
import { otherSetups } from '../lib/roles';
import { QuickAnswer, Substitutes } from '../components/QuickAnswer';
import { Variations } from '../components/Variations';
import { BackLink, DifficultyMeter, More, PhotoCredit, Section } from '../components/ui';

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

function useJump() {
  const reduced = useReducedMotion();
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  return (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    stop.current?.();
    stop.current = scrollToSection(el, !reduced);
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };
}

function SectionNav({ hasVariations }: { hasVariations: boolean }) {
  const go = useJump();
  const items: [string, string][] = [
    ['howto', en.exercise.howToNav],
    ['muscles', en.exercise.musclesNav],
    ...(hasVariations ? ([['variations', en.exercise.variationsNav]] as [string, string][]) : []),
    ['injury', en.exercise.injuryNav],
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

function ExerciseContent({ exercise, zoom, compare }: { exercise: Exercise; zoom: string | null; compare: string | null }) {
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

  const jump = useJump();
  // Opened from "this variation trains it": go straight to the comparison.
  useEffect(() => {
    if (!compare) return;
    let stop: (() => void) | undefined;
    const t = window.setTimeout(() => {
      const el = document.getElementById('variations');
      if (el) stop = scrollToSection(el, false);
    }, 350);
    return () => {
      window.clearTimeout(t);
      stop?.();
    };
  }, [compare]);

  const cues = CUE_KEYS.filter((k) => exercise.cues[k].length > 0);

  return (
    <article className="page exercise-page">
      <BackLink fallback="/exercises" />
      <header className="page-head ex-head">
        {coverOf(exercise) && <PoseCover exercise={exercise} className="ex-head-cover" />}
        <h1 tabIndex={-1}>{exercise.name}</h1>
        <QuickAnswer exercise={exercise} />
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
        <p className="summary">{exercise.summary}</p>
        {otherSetups(exercise).length > 0 && (
          <p className="ex-actions">
            <button type="button" className="btn" onClick={() => jump('variations')}>
              {en.compare.button}
            </button>
          </p>
        )}
        <Substitutes exercise={exercise} />
        <AddToPlan exercise={exercise} />
      </header>

      <SectionNav hasVariations={exercise.variations.length > 0} />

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
            {exercise.steps.advanced.length > 0 && (
              <More summary={en.exercise.advancedSteps} className="biomech">
                <ul className="adv-steps">
                  {exercise.steps.advanced.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </More>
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
        <CompareSetups exercise={exercise} initial={compare} />
        <Variations exercise={exercise} />
      </Section>

      <Section id="injury" title={en.exercise.injuryTitle} intro={en.exercise.injuryIntro}>
        <MistakeList exercise={exercise} />
        <p className="pain-link">
          {en.pain.hurts}{' '}
          {painsWithSwapFor(exercise.id).map((p) => (
            <a key={p.id} className="chip chip-link" href={painHref(p.id)}>
              {p.name}
            </a>
          ))}
          <a className="chip chip-link" href="#/pain">
            {en.pain.guide}
          </a>
        </p>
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
  return <ExerciseContent key={`${exercise.id}/${query.get('compare') ?? ''}`} exercise={exercise} zoom={query.get('zoom')} compare={query.get('compare')} />;
}
