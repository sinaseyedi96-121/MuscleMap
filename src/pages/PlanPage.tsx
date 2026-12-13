import { useMemo, useState } from 'react';
import { en } from '../i18n/en';
import { EXERCISES, getExercise } from '../data/exercises';
import { anatomy, bodyFile } from '../data/anatomy';
import { getMuscle, MUSCLES } from '../data/muscles';
import { useDocumentTitle } from '../lib/hooks';
import { fullName, muscleName } from '../lib/names';
import { exerciseHref, muscleHref, navigate } from '../lib/router';
import {
  coverageLevel,
  DAYS,
  LEVEL_BOUNDS,
  LOAD_LIMITS,
  planActions,
  REP_LIMITS,
  SET_LIMITS,
  usePlan,
  weeklyCoverage,
  type Day,
  type PlanEntry,
} from '../lib/plan';
import { prepareSvg } from '../lib/svg';
import { AnatomyFigure } from '../components/AnatomyFigure';
import { today } from '../components/AddToPlan';
import { More, Segmented } from '../components/ui';

const byName = [...EXERCISES].sort((a, b) => a.name.localeCompare(b.name));
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  optional,
  onChange,
}: {
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  step?: number;
  optional?: boolean;
  onChange: (v: number | undefined) => void;
}) {
  return (
    <label className="num-field">
      <span>{label}</span>
      <input
        type="number"
        inputMode={step < 1 ? 'decimal' : 'numeric'}
        min={min}
        max={max}
        step={step}
        value={value ?? ''}
        placeholder={optional ? en.plan.optional : undefined}
        onChange={(e) => {
          const raw = e.currentTarget.value;
          if (raw === '') return onChange(optional ? undefined : min);
          const n = Number(raw);
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
      />
    </label>
  );
}

function AddForm() {
  const [exerciseId, setExerciseId] = useState('');
  const [day, setDay] = useState<Day>(today);
  const [sets, setSets] = useState<number | undefined>(3);
  const [reps, setReps] = useState<number | undefined>(undefined);
  const [load, setLoad] = useState<number | undefined>(undefined);
  const { unit } = usePlan();
  return (
    <form
      className="plan-add"
      aria-label={en.plan.addFormLabel}
      onSubmit={(e) => {
        e.preventDefault();
        if (!getExercise(exerciseId)) return;
        planActions.add({ exerciseId, day, sets: Math.round(sets ?? 1), reps: reps === undefined ? undefined : Math.round(reps), load });
        setExerciseId('');
      }}
    >
      <label className="plan-add-ex">
        <span>{en.plan.exercise}</span>
        <select value={exerciseId} onChange={(e) => setExerciseId(e.currentTarget.value)} required>
          <option value="">{en.plan.chooseExercise}</option>
          {byName.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.name}
            </option>
          ))}
        </select>
      </label>
      <label className="num-field">
        <span>{en.plan.day}</span>
        <select value={day} onChange={(e) => setDay(Number(e.currentTarget.value) as Day)}>
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {en.plan.days[d]}
            </option>
          ))}
        </select>
      </label>
      <NumberField label={en.plan.sets} value={sets} min={SET_LIMITS.min} max={SET_LIMITS.max} onChange={setSets} />
      <NumberField label={en.plan.reps} value={reps} min={REP_LIMITS.min} max={REP_LIMITS.max} optional onChange={setReps} />
      <NumberField label={en.plan.loadIn(unit)} value={load} min={LOAD_LIMITS.min} max={LOAD_LIMITS.max} step={0.5} optional onChange={setLoad} />
      <button type="submit" className="btn btn-small" disabled={!exerciseId}>
        {en.plan.addButton}
      </button>
    </form>
  );
}

function EntryRow({ entry, unit }: { entry: PlanEntry; unit: string }) {
  const ex = getExercise(entry.exerciseId)!;
  return (
    <li className="plan-entry">
      <a className="plan-entry-name" href={exerciseHref(ex.id)}>
        {ex.name}
      </a>
      <div className="plan-entry-fields">
        <NumberField label={en.plan.sets} value={entry.sets} min={SET_LIMITS.min} max={SET_LIMITS.max} onChange={(v) => planActions.update(entry.id, { sets: Math.round(v ?? 1) })} />
        <NumberField label={en.plan.reps} value={entry.reps} min={REP_LIMITS.min} max={REP_LIMITS.max} optional onChange={(v) => planActions.update(entry.id, { reps: v === undefined ? undefined : Math.round(v) })} />
        <NumberField label={en.plan.loadIn(unit)} value={entry.load} min={LOAD_LIMITS.min} max={LOAD_LIMITS.max} step={0.5} optional onChange={(v) => planActions.update(entry.id, { load: v })} />
        <button type="button" className="icon-btn plan-remove" onClick={() => planActions.remove(entry.id)} aria-label={en.plan.remove(ex.name, en.plan.days[entry.day])}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </li>
  );
}

function CoverageMaps({ levels }: { levels: Record<string, number> }) {
  const raws = anatomy.use([bodyFile('front'), bodyFile('back')]);
  const htmls = useMemo(
    () =>
      raws.map((raw, i) =>
        raw
          ? prepareSvg(raw, {
              levels,
              deep: 'used',
              interactive: (m) => Boolean(levels[m.id]),
              label: (m) => fullName(getMuscle(m.id)!),
              title: en.plan.mapLabel(i === 0 ? en.common.front : en.common.back),
              className: 'fig-body fig-plan pat-m',
            })
          : '',
      ),
    [raws[0], raws[1], levels], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <div className="plan-maps">
      {htmls.map((h, i) => (
        <figure key={i} className="plan-map">
          {h ? <AnatomyFigure html={h} className="bodymap-host" onMuscle={(id) => navigate(`/muscle/${id}`)} /> : <div className="fig-placeholder" />}
          <figcaption>{i === 0 ? en.common.front : en.common.back}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function PlanPage() {
  useDocumentTitle(en.plan.title);
  const plan = usePlan();
  const [confirmClear, setConfirmClear] = useState(false);
  const coverage = useMemo(() => weeklyCoverage(plan.entries, getExercise), [plan.entries]);
  const levels = useMemo(() => Object.fromEntries([...coverage].map(([id, c]) => [id, coverageLevel(c.sets)])), [coverage]);
  const rows = useMemo(() => [...coverage].sort((a, b) => b[1].sets - a[1].sets), [coverage]);
  const gaps = useMemo(() => MUSCLES.filter((m) => m.layer !== 'deep' && !coverage.has(m.id)), [coverage]);
  const hasEntries = plan.entries.length > 0;

  return (
    <article className="page plan-page">
      <header className="page-head">
        <h1 tabIndex={-1}>{en.plan.title}</h1>
        <p className="lead">{en.plan.intro}</p>
        <p className="hint">{en.plan.privacy}</p>
      </header>

      <section className="section" aria-labelledby="plan-add-title">
        <h2 id="plan-add-title" className="section-title">
          {en.plan.addTitle}
        </h2>
        <AddForm />
        <Segmented
          className="plan-unit"
          label={en.plan.unit}
          value={plan.unit}
          onChange={planActions.setUnit}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
        />
      </section>

      <section className="section" aria-labelledby="plan-week-title">
        <h2 id="plan-week-title" className="section-title">
          {en.plan.weekTitle}
        </h2>
        {!hasEntries && <p className="hint">{en.plan.empty}</p>}
        <div className="plan-days">
          {DAYS.map((d) => {
            const list = plan.entries.filter((e) => e.day === d);
            if (!list.length) return null;
            return (
              <div className="plan-day" key={d}>
                <h3>{en.plan.days[d]}</h3>
                <ul>
                  {list.map((e) => (
                    <EntryRow key={e.id} entry={e} unit={plan.unit} />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        {hasEntries && (
          <button
            type="button"
            className="btn btn-small btn-ghost plan-clear"
            onClick={() => {
              if (!confirmClear) return setConfirmClear(true);
              planActions.clear();
              setConfirmClear(false);
            }}
            onBlur={() => setConfirmClear(false)}
          >
            {confirmClear ? en.plan.clearConfirm : en.plan.clear}
          </button>
        )}
      </section>

      <section className="section" aria-labelledby="plan-cov-title">
        <h2 id="plan-cov-title" className="section-title">
          {en.plan.coverageTitle}
        </h2>
        <p className="section-intro">{en.plan.coverageIntro}</p>
        <CoverageMaps levels={levels} />
        <ul className="legend legend-inline plan-legend" aria-label={en.plan.legendLabel}>
          {[0, 1, 2, 3].map((l) => (
            <li key={l} className="legend-key">
              <span className={`cov-swatch cov-${l}`} aria-hidden="true" />
              {en.plan.levels[l](LEVEL_BOUNDS[0], LEVEL_BOUNDS[1])}
            </li>
          ))}
        </ul>
        <More summary={en.plan.howCounted}>
          <p>{en.plan.heuristic}</p>
        </More>
        {rows.length > 0 && (
          <table className="plan-table">
            <caption>{en.plan.tableCaption}</caption>
            <thead>
              <tr>
                <th scope="col">{en.plan.muscle}</th>
                <th scope="col">{en.plan.weightedSets}</th>
                <th scope="col">{en.plan.asPrimary}</th>
                <th scope="col">{en.plan.asSecondary}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([id, c]) => {
                const m = getMuscle(id);
                if (!m) return null;
                return (
                  <tr key={id}>
                    <th scope="row">
                      <a href={muscleHref(id)}>{muscleName(m).common}</a>
                    </th>
                    <td>
                      <span className={`cov-swatch cov-${coverageLevel(c.sets)}`} aria-hidden="true" /> {fmt(c.sets)}
                    </td>
                    <td>{c.primarySets || '–'}</td>
                    <td>{c.secondarySets || '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {hasEntries && gaps.length > 0 && (
          <div className="plan-gaps">
            <h3>{en.plan.gapsTitle}</h3>
            <p className="hint">{en.plan.gapsIntro}</p>
            <ul className="chip-row plan-gap-list">
              {gaps.map((m) => (
                <li key={m.id}>
                  <a className="chip" href={muscleHref(m.id)}>
                    {muscleName(m).common}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </article>
  );
}
