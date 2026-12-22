import { useState, type FormEvent } from 'react';
import { en } from '../i18n/en';
import { EXERCISE_REGIONS } from '../schema/constants';
import { EXERCISES } from '../data/exercises';
import { countByRegion, usageCount } from '../data/indexes';
import { musclesByRegion } from '../data/muscles';
import { PAINS } from '../data/pains';
import { TENDONS } from '../data/tendons';
import { useDocumentTitle, useSessionState } from '../lib/hooks';
import { muscleHref, navigate } from '../lib/router';
import { BodyMapExplorer } from '../components/BodyMaps';
import { MuscleNameView } from '../components/ui';

export function SearchForm({ initial = '', autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const s = q.trim();
    navigate(`/exercises${s ? `?q=${encodeURIComponent(s)}` : ''}`);
  };
  return (
    <form className="search-form" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor="home-search">
        {en.home.searchLabel}
      </label>
      <input
        id="home-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={en.home.searchPlaceholder}
        autoComplete="off"
        enterKeyHint="search"
        autoFocus={autoFocus}
      />
      <button type="submit" className="btn">
        {en.home.searchButton}
      </button>
    </form>
  );
}

function MuscleDirectory() {
  const [open, setOpen] = useSessionState<string[]>('home.directory', []);
  return (
    <section className="directory" aria-labelledby="directory-title">
      <h2 id="directory-title" className="section-title">
        {en.home.allMuscles}
      </h2>
      <p className="section-intro">{en.home.allMusclesHint}</p>
      {musclesByRegion().map(({ region, muscles }) => (
        <details
          key={region}
          className="dir-group"
          open={open.includes(region)}
          onToggle={(e) => {
            const isOpen = e.currentTarget.open;
            if (isOpen !== open.includes(region)) setOpen(isOpen ? [...open, region] : open.filter((r) => r !== region));
          }}
        >
          <summary>
            <span>{en.muscleRegions[region]}</span>
            <span className="count">{muscles.length}</span>
          </summary>
          <ul className="dir-list">
            {muscles.map((m) => (
              <li key={m.id}>
                <a href={muscleHref(m.id)}>
                  <MuscleNameView muscle={m} deepTag />
                  <span className="dir-count">{en.home.exerciseCount(usageCount(m.id))}</span>
                </a>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}

function RegionShortcuts() {
  const counts = countByRegion();
  return (
    <section className="shortcuts" aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title" className="section-title">
        {en.home.browseTitle}
      </h2>
      <ul className="chip-row">
        {EXERCISE_REGIONS.filter((r) => (counts[r] ?? 0) > 0).map((r) => (
          <li key={r}>
            <a className="chip chip-link" href={`#/exercises?region=${r}`}>
              {en.exerciseRegions[r]}
              <span className="count">{counts[r] ?? 0}</span>
            </a>
          </li>
        ))}
        <li>
          <a className="chip chip-link" href="#/tendons">
            {en.tendon.all}
            <span className="count">{TENDONS.length}</span>
          </a>
        </li>
        <li>
          <a className="chip chip-link" href="#/pain">
            {en.pain.all}
            <span className="count">{PAINS.length}</span>
          </a>
        </li>
        <li>
          <a className="chip chip-link chip-strong" href="#/exercises">
            {en.home.browseAll}
            <span className="count">{EXERCISES.length}</span>
          </a>
        </li>
      </ul>
    </section>
  );
}

export function HomePage() {
  useDocumentTitle(null);
  return (
    <div className="page home">
      <section className="hero">
        <h1 tabIndex={-1}>{en.home.title}</h1>
        <p className="lead">{en.home.intro}</p>
        <SearchForm />
      </section>
      <div className="home-grid">
        <BodyMapExplorer />
        <div className="home-side">
          <RegionShortcuts />
          <MuscleDirectory />
        </div>
      </div>
    </div>
  );
}
