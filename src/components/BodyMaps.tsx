import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { en } from '../i18n/en';
import { ROLES } from '../schema/constants';
import type { Exercise } from '../schema/exercise';
import type { Muscle } from '../schema/muscle';
import { anatomy, bodyFile, type BodyView } from '../data/anatomy';
import { musclesWithRole, roleMap } from '../data/exercises';
import { getMuscle, viewsOf } from '../data/muscles';
import { useSessionState } from '../lib/hooks';
import { fullName } from '../lib/names';
import { muscleHref, navigate } from '../lib/router';
import { frameBox, measureSvg, prepareSvg, svgViewBox, type Box, type MuscleInfo } from '../lib/svg';
import { AnatomyFigure } from './AnatomyFigure';
import { MuscleNameView, RoleSwatch, Segmented, Switch } from './ui';

const VIEW_LABEL: Record<BodyView, string> = { front: en.exercise.frontView, back: en.exercise.backView };

/** Placeholder with the body-map shape while the SVG loads (avoids layout shift). */
function FigurePlaceholder({ missing }: { missing: boolean }) {
  return <div className="fig-placeholder">{missing ? en.common.figureMissing : ''}</div>;
}

// ------------------------------------------------------------------------------------ home

export function BodyMapExplorer() {
  const raws = anatomy.use([bodyFile('front'), bodyFile('back')]);
  const [view, setView] = useSessionState<BodyView>('home.view', 'front');
  const [deep, setDeep] = useSessionState('home.deep', false);
  const [hover, setHover] = useState<string | null>(null);

  const htmls = useMemo(
    () =>
      raws.map((raw, i) =>
        raw
          ? prepareSvg(raw, {
              deep: 'all',
              interactive: (m) => m.deep === deep,
              label: (m) => {
                const mu = getMuscle(m.id)!;
                return m.deep ? `${fullName(mu)}, ${en.a11y.deepSuffix}` : fullName(mu);
              },
              title: en.home.figureLabel(VIEW_LABEL[i === 0 ? 'front' : 'back']),
              className: `fig-home ${deep ? 'show-deep' : 'hide-deep'}`,
            })
          : '',
      ),
    [raws[0], raws[1], deep], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const hovered = hover ? getMuscle(hover) : undefined;
  const open = useCallback((id: string) => navigate(`/muscle/${id}`), []);

  return (
    <section className="explorer" aria-label={en.home.title}>
      <div className="explorer-controls">
        <Segmented
          className="explorer-view"
          label={en.home.viewLabel}
          value={view}
          onChange={setView}
          options={[
            { value: 'front', label: en.common.front },
            { value: 'back', label: en.common.back },
          ]}
        />
        <Switch checked={deep} onChange={setDeep} label={en.home.deepSwitch} />
      </div>
      {deep && <p className="hint explorer-deep-hint">{en.home.deepHint}</p>}
      <div className="explorer-figs" data-view={view}>
        {(['front', 'back'] as const).map((v, i) => (
          <figure key={v} className="bodyfig" data-side={v}>
            {htmls[i] ? (
              <AnatomyFigure html={htmls[i]} className="bodymap-host" onMuscle={open} onHover={setHover} />
            ) : (
              <FigurePlaceholder missing={raws[i] === null} />
            )}
            <figcaption>{v === 'front' ? en.common.front : en.common.back}</figcaption>
          </figure>
        ))}
      </div>
      <p className="explorer-status" aria-hidden="true">
        {hovered ? fullName(hovered) : en.home.hoverHint}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------------------------ muscle page

/** Crop around the muscle with enough of the body to see where it is (e.g. neck to hips for the biceps). */
const LOCATOR_FRAME = { pad: 0.3, minW: 260, minH: 300, minAspect: 0.62, maxAspect: 1.05 };

export function MuscleLocator({ muscle }: { muscle: Muscle }) {
  const views = viewsOf(muscle);
  const raws = anatomy.use(views.map(bodyFile));
  const title = en.muscle.figureLabel(fullName(muscle));
  const [crops, setCrops] = useState<(Box | null)[]>([]);
  const [r0, r1] = raws;
  useLayoutEffect(() => {
    setCrops(
      [r0, r1].map((raw) => {
        const vb = raw ? svgViewBox(raw) : null;
        const box = raw ? measureSvg(raw).muscles.get(muscle.id) : undefined;
        return vb && box ? frameBox(box, vb, LOCATOR_FRAME) : null;
      }),
    );
  }, [r0, r1, muscle.id]);
  const htmls = useMemo(
    () =>
      views.map((v, i) => {
        const raw = raws[i];
        return raw
          ? prepareSvg(raw, {
              highlight: [muscle.id],
              deep: 'used',
              viewBox: crops[i] ?? undefined,
              title: `${VIEW_LABEL[v]}. ${title}`,
              className: 'fig-body pat-m',
            })
          : '';
      }),
    [r0, r1, crops, muscle.id], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <figure className="locator">
      <div className="locator-figs">
        {views.map((v, i) => {
          const raw = raws[i];
          return (
            <div key={v} className="locator-fig">
              {raw ? (
                <AnatomyFigure html={htmls[i]} />
              ) : (
                <FigurePlaceholder missing={raw === null} />
              )}
              <span className="locator-cap">{v === 'front' ? en.common.front : en.common.back}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="legend legend-inline">
        <span className="legend-key">
          <RoleSwatch kind="hl" deep={muscle.layer === 'deep'} />
          {muscle.layer === 'deep' ? en.muscle.deepHighlighted : en.muscle.highlighted}
        </span>
      </figcaption>
    </figure>
  );
}

// ------------------------------------------------------------------------------------ exercise page (Image 1)

export function RoleLegend({ exercise }: { exercise: Exercise }) {
  const anyDeep = ROLES.some((r) => musclesWithRole(exercise, r).some((id) => getMuscle(id)?.layer === 'deep'));
  return (
    <div className="legend" role="group" aria-label={en.legend.title}>
      {ROLES.map((role) => {
        const ids = musclesWithRole(exercise, role);
        if (!ids.length) return null;
        return (
          <div className="legend-row" key={role}>
            <div className="legend-key">
              <RoleSwatch kind={role} />
              <strong>{en.roles[role]}</strong>
              <span className="legend-help">{en.roleHelp[role]}</span>
            </div>
            <ul className="legend-muscles">
              {ids.map((id) => {
                const m = getMuscle(id)!;
                return (
                  <li key={id}>
                    <a href={muscleHref(id)}>
                      <MuscleNameView muscle={m} deepTag />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {anyDeep && (
        <div className="legend-row legend-note">
          <div className="legend-key">
            <RoleSwatch kind="off" deep />
            <span>{en.legend.deep}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExerciseMuscleMap({ exercise, onOpen }: { exercise: Exercise; onOpen: (muscle?: string) => void }) {
  const roles = useMemo(() => roleMap(exercise), [exercise]);
  const raws = anatomy.use([bodyFile('front'), bodyFile('back')]);
  const label = useCallback(
    (m: MuscleInfo) => {
      const mu = getMuscle(m.id)!;
      const role = m.role ? en.roles[m.role] : '';
      return `${en.a11y.muscleWithRole(fullName(mu), role)}${m.deep ? `, ${en.a11y.deepSuffix}` : ''}. ${en.a11y.opensDetail}`;
    },
    [],
  );
  const htmls = useMemo(
    () =>
      raws.map((raw, i) =>
        raw
          ? prepareSvg(raw, {
              roles,
              deep: 'used',
              interactive: (m) => !!m.role,
              label,
              title: en.exercise.figureLabel(VIEW_LABEL[i === 0 ? 'front' : 'back'], exercise.name),
              className: 'fig-body pat-l',
            })
          : '',
      ),
    [raws[0], raws[1], roles, label, exercise.name], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <div className="musclemap">
      <div className="map-pair">
        {(['front', 'back'] as const).map((v, i) => (
          <figure key={v} className="bodyfig clickable">
            {htmls[i] ? (
              <AnatomyFigure html={htmls[i]} className="bodymap-host" onMuscle={(id) => onOpen(id)} onBackground={() => onOpen()} />
            ) : (
              <FigurePlaceholder missing={raws[i] === null} />
            )}
            <figcaption>{v === 'front' ? en.common.front : en.common.back}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
