import { useEffect, useMemo, useState } from 'react';
import { en } from '../i18n/en';
import { EXERCISES, getExercise } from '../data/exercises';
import { anatomy, bodyFile } from '../data/anatomy';
import { getMuscle, MUSCLES, musclesByRegion } from '../data/muscles';
import { EMPTY_FILTERS, searchExercises } from '../data/search';
import { useDocumentTitle } from '../lib/hooks';
import { fullName, muscleName } from '../lib/names';
import { findVariation } from '../lib/roles';
import { exerciseHref, muscleHref, navigate } from '../lib/router';
import {
  coverageLevel,
  DAYS,
  LEVEL_BOUNDS,
  LOAD_LIMITS,
  planActions,
  REP_LIMITS,
  SET_LIMITS,
  shownLoad,
  usePlan,
  usePlanUnsaved,
  weeklyCoverage,
  type Day,
  type LoadUnit,
  type PlanEntry,
} from '../lib/plan';
import { prepareSvg } from '../lib/svg';
import { AnatomyFigure } from '../components/AnatomyFigure';
import { DaySelect, SetupSelect, today } from '../components/AddToPlan';
import { More, NumberField, Segmented } from '../components/ui';

const byName = [...EXERCISES].sort((a, b) => a.name.localeCompare(b.name));
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Everyday order: what you type is searched like on the exercise list; the select keeps the result. */
function ExercisePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState('');
  const hits = useMemo(() => (q.trim() ? searchExercises({ ...EMPTY_FILTERS, q }).map((r) => r.exercise) : byName), [q]);
  return (
    <div className="plan-add-ex">
      <label htmlFor="plan-find">{en.plan.find}</label>
      <input
        id="plan-find"
        type="search"
        value={q}
        placeholder={en.exercises.searchPlaceholder}
        autoComplete="off"
        onChange={(e) => {
          const text = e.currentTarget.value;
          setQ(text);
          onChange(text.trim() ? (searchExercises({ ...EMPTY_FILTERS, q: text })[0]?.exercise.id ?? '') : '');
        }}
      />
      <label htmlFor="plan-exercise">{en.plan.exercise}</label>
      <select id="plan-exercise" value={value} onChange={(e) => onChange(e.currentTarget.value)} required>
        <option value="">{hits.length ? en.plan.chooseExercise : en.plan.noMatch}</option>
        {hits.map((ex) => (
          <option key={ex.id} value={ex.id}>
            {ex.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function AddForm() {
  const [exerciseId, setExerciseId] = useState('');
  const [variationId, setVariationId] = useState('');
  const [day, setDay] = useState<Day>(today);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState<number | undefined>(undefined);
  const [load, setLoad] = useState<number | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);
  const { unit } = usePlan();
  const exercise = getExercise(exerciseId);
  const pick = (id: string) => {
    setExerciseId(id);
    setVariationId('');
  };
  return (
    <form
      className="plan-add"
      aria-label={en.plan.addFormLabel}
      onSubmit={(e) => {
        e.preventDefault();
        if (!exercise) return;
        planActions.add({ exerciseId, day, sets, reps, ...(load === undefined ? {} : { load, loadUnit: unit }), ...(variationId ? { variationId } : {}) });
        pick('');
        setLoad(undefined);
        setFormKey((k) => k + 1);
      }}
    >
      <ExercisePicker key={formKey} value={exerciseId} onChange={pick} />
      {exercise && <SetupSelect id="plan-setup" exercise={exercise} value={variationId} onChange={setVariationId} />}
      <DaySelect id="plan-day" value={day} onChange={setDay} />
      <NumberField label={en.plan.sets} value={sets} min={SET_LIMITS.min} max={SET_LIMITS.max} steppers onChange={(v) => v !== undefined && setSets(v)} />
      <NumberField label={en.plan.reps} value={reps} min={REP_LIMITS.min} max={REP_LIMITS.max} optional onChange={setReps} />
      <NumberField label={en.plan.loadIn(unit)} value={load} min={LOAD_LIMITS[unit].min} max={LOAD_LIMITS[unit].max} decimal optional onChange={setLoad} />
      <button type="submit" className="btn btn-small" disabled={!exercise}>
        {en.plan.addSubmit}
      </button>
    </form>
  );
}

function EntryRow({ entry, unit, onRemove }: { entry: PlanEntry; unit: LoadUnit; onRemove: () => void }) {
  const ex = getExercise(entry.exerciseId)!;
  const variation = findVariation(ex, entry.variationId);
  return (
    <li className="plan-entry">
      <a className="plan-entry-name" href={exerciseHref(ex.id)}>
        {ex.name}
        {variation && <span className="plan-entry-setup"> · {variation.label}</span>}
      </a>
      <div className="plan-entry-fields">
        <NumberField label={en.plan.sets} value={entry.sets} min={SET_LIMITS.min} max={SET_LIMITS.max} steppers onChange={(v) => v !== undefined && planActions.update(entry.id, { sets: v })} />
        <NumberField label={en.plan.reps} value={entry.reps} min={REP_LIMITS.min} max={REP_LIMITS.max} optional onChange={(reps) => planActions.update(entry.id, { reps })} />
        <NumberField
          label={en.plan.loadIn(unit)}
          value={shownLoad(entry, unit)}
          min={LOAD_LIMITS[unit].min}
          max={LOAD_LIMITS[unit].max}
          decimal
          optional
          onChange={(load) => planActions.update(entry.id, { load, loadUnit: load === undefined ? undefined : unit })}
        />
        <button type="button" className="icon-btn plan-remove" onClick={onRemove} aria-label={en.plan.remove(ex.name, en.plan.days[entry.day])}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </li>
  );
}

/** Copy the plan out as text, or paste one back in: to move it to another browser or to the Home Screen app. */
function Backup() {
  const plan = usePlan();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [shown, setShown] = useState(false);
  const json = JSON.stringify(plan);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setStatus(en.plan.copied);
    } catch {
      setShown(true); // no clipboard access: show the text so it can be copied by hand
      setStatus(en.plan.copyByHand);
    }
  };
  return (
    <More summary={en.plan.backupTitle} className="plan-backup">
      <p>{en.plan.backupIntro}</p>
      <p>
        <button type="button" className="btn btn-small btn-ghost" onClick={copy} disabled={!plan.entries.length}>
          {en.plan.copy}
        </button>
      </p>
      {shown && <textarea readOnly rows={3} value={json} aria-label={en.plan.copy} onFocus={(e) => e.currentTarget.select()} />}
      <label htmlFor="plan-import">{en.plan.pasteLabel}</label>
      <textarea id="plan-import" rows={3} value={text} onChange={(e) => setText(e.currentTarget.value)} />
      <p>
        <button
          type="button"
          className="btn btn-small btn-ghost"
          disabled={!text.trim()}
          onClick={() => {
            const n = planActions.importText(text);
            setStatus(n === null ? en.plan.importBad : en.plan.imported(n));
            if (n !== null) setText('');
          }}
        >
          {en.plan.importButton}
        </button>
      </p>
      <p role="status">{status}</p>
    </More>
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
  const unsaved = usePlanUnsaved();
  const [confirmClear, setConfirmClear] = useState(false);
  const [removed, setRemoved] = useState<{ entry: PlanEntry; index: number } | null>(null);
  useEffect(() => {
    if (!removed) return;
    const t = window.setTimeout(() => setRemoved(null), 8000);
    return () => window.clearTimeout(t);
  }, [removed]);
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
        {unsaved && (
          <p className="note" role="alert">
            {en.plan.unsaved}
          </p>
        )}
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
                    <EntryRow
                      key={e.id}
                      entry={e}
                      unit={plan.unit}
                      onRemove={() => {
                        setRemoved({ entry: e, index: plan.entries.indexOf(e) });
                        planActions.remove(e.id);
                      }}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="plan-undo" role="status">
          {removed && (
            <>
              <span>{en.plan.removed(getExercise(removed.entry.exerciseId)?.name ?? '')}</span>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => {
                  planActions.restore(removed.entry, removed.index);
                  setRemoved(null);
                }}
              >
                {en.plan.undo}
              </button>
            </>
          )}
        </div>
        <Backup />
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
            {musclesByRegion(gaps).map(({ region, muscles }) => (
              <More key={region} summary={`${en.muscleRegions[region]} (${muscles.length})`}>
                <ul className="chip-row plan-gap-list">
                  {muscles.map((m) => (
                    <li key={m.id}>
                      <a className="chip chip-link" href={muscleHref(m.id)}>
                        {muscleName(m).common}
                      </a>
                    </li>
                  ))}
                </ul>
              </More>
            ))}
          </div>
        )}
      </section>
    </article>
  );
}
