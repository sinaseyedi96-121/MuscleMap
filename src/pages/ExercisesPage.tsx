import { useEffect, useMemo, useState } from 'react';
import { en } from '../i18n/en';
import { EQUIPMENT, EXERCISE_REGIONS } from '../schema/constants';
import { musclesByRegion } from '../data/muscles';
import { activeFilterCount, filtersToQuery, parseFilters, searchExercises, searchMuscles, searchPains, searchTendons, type Filters, type Level } from '../data/search';
import { useDocumentTitle } from '../lib/hooks';
import { fullNameWithLayer, muscleName } from '../lib/names';
import { muscleHref, navigate, painHref, tendonHref } from '../lib/router';
import { ExerciseCard } from '../components/ui';

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <fieldset className="filter-group">
      <legend>{label}</legend>
      <div className="chip-row">
        {options.map((o) => (
          <button key={String(o.value)} type="button" className="chip" aria-pressed={value.includes(o.value)} onClick={() => onChange(toggle(value, o.value))}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function ExercisesPage({ query }: { query: URLSearchParams }) {
  useDocumentTitle(en.exercises.title);
  const filters = useMemo(() => parseFilters(query), [query]);
  const [q, setQ] = useState(filters.q);
  const [panelOpen, setPanelOpen] = useState(false);
  useEffect(() => setQ(filters.q), [filters.q]);

  const update = (patch: Partial<Filters>) => navigate(`/exercises${filtersToQuery({ ...filters, ...patch })}`, { replace: true });
  const results = useMemo(() => searchExercises(filters), [filters]);
  const muscleHits = useMemo(() => searchMuscles(filters.q), [filters.q]);
  const painHits = useMemo(() => searchPains(filters.q), [filters.q]);
  const tendonHits = useMemo(() => searchTendons(filters.q), [filters.q]);
  const active = activeFilterCount(filters);

  return (
    <div className="page exercises-page">
      <header className="page-head">
        <h1 tabIndex={-1}>{en.exercises.title}</h1>
        <p className="lead">{en.exercises.intro}</p>
      </header>

      <div className="search-row" role="search">
        <label className="sr-only" htmlFor="ex-search">
          {en.exercises.searchLabel}
        </label>
        <input
          id="ex-search"
          type="search"
          value={q}
          placeholder={en.exercises.searchPlaceholder}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => {
            setQ(e.target.value);
            update({ q: e.target.value });
          }}
        />
        <button type="button" className="btn btn-ghost filters-toggle" aria-expanded={panelOpen} aria-controls="filters-panel" onClick={() => setPanelOpen(!panelOpen)}>
          {en.exercises.filters}
          {active > 0 && <span className="count">{active}</span>}
        </button>
      </div>

      <div className="exercises-layout">
        <div id="filters-panel" className={`filters-panel${panelOpen ? ' is-open' : ''}`}>
          <div className="filter-group">
            <label className="filter-label" htmlFor="muscle-filter">
              {en.exercises.muscle}
            </label>
            <select id="muscle-filter" value={filters.muscle} onChange={(e) => update({ muscle: e.target.value })}>
              <option value="">{en.exercises.anyMuscle}</option>
              {musclesByRegion().map((g) => (
                <optgroup key={g.region} label={en.muscleRegions[g.region]}>
                  {g.muscles.map((m) => (
                    <option key={m.id} value={m.id}>
                      {fullNameWithLayer(m)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <ChipGroup
            label={en.exercises.equipment}
            options={EQUIPMENT.map((e) => ({ value: e, label: e === 'other' ? en.exercises.equipmentOther : en.equipment[e] }))}
            value={filters.equipment}
            onChange={(equipment) => update({ equipment })}
          />
          <ChipGroup
            label={en.exercises.region}
            options={EXERCISE_REGIONS.map((r) => ({ value: r, label: en.exerciseRegions[r] }))}
            value={filters.region}
            onChange={(region) => update({ region })}
          />
          <ChipGroup<Level>
            label={en.exercises.difficulty}
            options={([1, 2, 3] as const).map((l) => ({ value: l, label: en.difficulty[l] }))}
            value={filters.level}
            onChange={(level) => update({ level })}
          />
          <button type="button" className="btn btn-small filters-done" onClick={() => setPanelOpen(false)}>
            {en.exercises.showResults(results.length)}
          </button>
          {active > 0 && (
            <button type="button" className="btn btn-small btn-ghost" onClick={() => update({ muscle: '', equipment: [], region: [], level: [] })}>
              {en.exercises.clear}
            </button>
          )}
        </div>

        <div className="results">
          <p className="results-count" aria-live="polite">
            {en.exercises.results(results.length)}
          </p>
          {painHits.length > 0 && (
            <div className="muscle-hits">
              <h2 className="hits-title">{en.pain.matching}</h2>
              <ul className="chip-row">
                {painHits.map((p) => (
                  <li key={p.id}>
                    <a className="chip chip-link" href={painHref(p.id)}>
                      {p.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {tendonHits.length > 0 && (
            <div className="muscle-hits">
              <h2 className="hits-title">{en.exercises.matchingTendons}</h2>
              <ul className="chip-row">
                {tendonHits.map((t) => (
                  <li key={t.id}>
                    <a className="chip chip-link" href={tendonHref(t.id)}>
                      {t.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {muscleHits.length > 0 && (
            <div className="muscle-hits">
              <h2 className="hits-title">{en.exercises.matchingMuscles}</h2>
              <ul className="chip-row">
                {muscleHits.map((m) => (
                  <li key={m.id}>
                    <a className="chip chip-link" href={muscleHref(m.id)}>
                      {muscleName(m).full}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {results.length === 0 ? (
            <p className="empty">{en.exercises.noResults}</p>
          ) : (
            <ul className="ex-list">
              {results.map((r) => (
                <li key={r.exercise.id}>
                  <ExerciseCard exercise={r.exercise} role={r.role} roleMuscle={filters.muscle || undefined} via={r.via} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
