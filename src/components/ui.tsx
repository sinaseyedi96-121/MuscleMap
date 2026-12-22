import { useState, type ReactNode } from 'react';
import { en } from '../i18n/en';
import type { EvidenceLevel, Role } from '../schema/constants';
import type { Exercise, Photo } from '../schema/exercise';
import type { Muscle } from '../schema/muscle';
import { getMuscle } from '../data/muscles';
import { getPain } from '../data/pains';
import { getTendon } from '../data/tendons';
import { muscleName } from '../lib/names';
import { getExercise } from '../data/exercises';
import { exerciseHref, goBack, href, parseHash, previousPath } from '../lib/router';
import { coverOf, PoseCover } from './Poses';

export type SwatchKind = Role | 'off' | 'hl';

/** A photo's title and author ("“Title” by Author"), the author linked when they ask for a link. */
export function PhotoCredit({ photo }: { photo: Pick<Photo, 'title' | 'credit' | 'creditUrl'> }) {
  const author = photo.creditUrl ? (
    <a href={photo.creditUrl} target="_blank" rel="noopener noreferrer">
      {photo.credit}
    </a>
  ) : (
    photo.credit
  );
  return (
    <>
      {photo.title && en.exercise.photoTitleBy(photo.title)}
      {author}
    </>
  );
}

/** A small square drawn with exactly the same fill, pattern and outline as the figures. */
export function RoleSwatch({ kind, deep = false, className }: { kind: SwatchKind; deep?: boolean; className?: string }) {
  return (
    <svg className={['swatch', 'anat', 'pat-s', className].filter(Boolean).join(' ')} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <g className={`m m-${kind}${deep ? ' m-deep' : ''}`}>
        <rect x="2.5" y="2.5" width="15" height="15" rx="3" />
      </g>
      {(kind !== 'off' || deep) && (
        <g className={`mo mo-${kind}${deep ? ' mo-deep' : ''}`}>
          <rect x="2.5" y="2.5" width="15" height="15" rx="3" />
        </g>
      )}
    </svg>
  );
}

/** "Common name (Anatomical name)", or the name once when both are the same. */
export function MuscleNameView({ muscle, deepTag = false, stacked = false }: { muscle: Muscle; deepTag?: boolean; stacked?: boolean }) {
  const n = muscleName(muscle);
  return (
    <span className={`mname${stacked ? ' mname-stacked' : ''}`}>
      <span className="mname-common">{n.common}</span>
      {n.anatomical && <span className="mname-anat"> ({n.anatomical})</span>}
      {deepTag && muscle.layer === 'deep' && <span className="mname-deep"> {en.common.deepTag}</span>}
    </span>
  );
}

/**
 * Joins muscle names with a middle dot: the names themselves often contain commas ("Biceps, long head").
 * Repeated names (two muscles can share a common name, e.g. "Inner hamstring") are shown once.
 */
export const joinNames = (names: readonly string[]) => [...new Set(names)].join(' · ');

export function Switch({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={['switch', className].filter(Boolean).join(' ')} onClick={() => onChange(!checked)}>
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span className="switch-label">{label}</span>
    </button>
  );
}

/** A collapsible extra-detail panel, closed by default. */
export function More({ summary, children, className }: { summary: string; children: ReactNode; className?: string }) {
  return (
    <details className={['more', className].filter(Boolean).join(' ')}>
      <summary>{summary}</summary>
      <div className="more-body">{children}</div>
    </details>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={['segmented', className].filter(Boolean).join(' ')}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const EVIDENCE_BARS: Record<EvidenceLevel, number> = { strong: 4, moderate: 3, limited: 2, anecdotal: 1 };

/** True for claims that rest on basic anatomy or mechanics, not on studies: rated strong, with no study to cite. */
export const isBasic = (v: { evidence: EvidenceLevel; sources?: readonly unknown[] }) => v.evidence === 'strong' && !v.sources?.length;

/** Evidence level as text plus a 4-step meter (never color alone). `basic`: not in doubt, but not a study result either. */
export function EvidenceBadge({ level, basic = false }: { level: EvidenceLevel; basic?: boolean }) {
  const n = EVIDENCE_BARS[level];
  return (
    <span className={`evidence ev-${level}`} title={basic ? en.evidenceBasicHelp : en.evidenceHelp[level]}>
      <span className="ev-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <i key={i} className={i <= n ? 'on' : undefined} />
        ))}
      </span>
      {basic ? en.evidenceBasic : en.evidence[level]}
    </span>
  );
}

export function DifficultyMeter({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span className="difficulty">
      <span className="diff-dots" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <i key={i} className={i <= level ? 'on' : undefined} />
        ))}
      </span>
      {en.difficulty[level]}
    </span>
  );
}

/**
 * A number input that lets you type freely and only then checks the value: it is saved on blur or Enter, limited to
 * min…max. Left empty, an optional field is cleared and a required one keeps its old value.
 */
export function NumberField({
  label,
  value,
  min,
  max,
  decimal = false,
  optional = false,
  steppers = false,
  onChange,
}: {
  label: string;
  value: number | undefined;
  min: number;
  max: number;
  decimal?: boolean;
  optional?: boolean;
  /** Minus and plus buttons, so a phone keyboard is not needed. */
  steppers?: boolean;
  onChange: (v: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const fit = (n: number) => Math.min(max, Math.max(min, decimal ? Math.round(n * 10) / 10 : Math.round(n)));
  const parse = (raw: string): number | undefined => {
    const n = Number(raw.replace(',', '.'));
    return raw.trim() === '' || !Number.isFinite(n) ? undefined : fit(n);
  };
  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const n = parse(draft);
    if (n !== undefined ? n !== value : optional && draft.trim() === '' && value !== undefined) onChange(n);
  };
  const nudge = (by: number) => {
    const from = (draft === null ? undefined : parse(draft)) ?? value ?? min;
    setDraft(null);
    onChange(fit(from + by));
  };
  const input = (
    <input
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      aria-label={label}
      value={draft ?? value ?? ''}
      placeholder={optional ? en.plan.optional : undefined}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
      }}
    />
  );
  return (
    <div className="num-field">
      <span aria-hidden="true">{label}</span>
      {steppers ? (
        <span className="stepper">
          <button type="button" onClick={() => nudge(-1)} disabled={value !== undefined && value <= min} aria-label={en.plan.less(label)}>
            −
          </button>
          {input}
          <button type="button" onClick={() => nudge(1)} disabled={value !== undefined && value >= max} aria-label={en.plan.more(label)}>
            +
          </button>
        </span>
      ) : (
        input
      )}
    </div>
  );
}

/** Link card for an exercise in lists (search results, muscle pages, detail cards). */
export function ExerciseCard({ exercise, role, roleMuscle, via, note, compact = false }: { exercise: Exercise; /** One line on why it is in this list. */ note?: string; role?: Role; roleMuscle?: string; via?: string; compact?: boolean }) {
  const works = joinNames(
    exercise.muscles.primary.map((id) => getMuscle(id)?.commonName).filter((n): n is string => Boolean(n)),
  );
  const rm = roleMuscle ? getMuscle(roleMuscle) : undefined;
  const showCover = !compact && coverOf(exercise) !== null;
  return (
    <a className={`ex-card${compact ? ' ex-card-compact' : ''}${showCover ? ' has-cover' : ''}`} href={exerciseHref(exercise.id)}>
      {showCover && <PoseCover exercise={exercise} />}
      <span className="ex-card-name">{exercise.name}</span>
      {!compact && (
        <span className="ex-card-meta">
          {en.exerciseRegions[exercise.region]} · {exercise.equipment.map((e) => en.equipment[e]).join(', ')} · {en.difficulty[exercise.difficulty]}
        </span>
      )}
      {!compact && works && (
        <span className="ex-card-works">
          {en.exercises.primaryMuscles}: {works}
        </span>
      )}
      {note && <span className="ex-card-note">{note}</span>}
      {role && rm && (
        <span className="ex-card-role">
          <RoleSwatch kind={role} />
          {en.exercises.roleFor(en.roles[role], rm.commonName)}
          {via && ` (${via})`}
        </span>
      )}
    </a>
  );
}

export function Section({ id, title, intro, children, className }: { id: string; title: string; intro?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={['section', className].filter(Boolean).join(' ')} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="section-title" tabIndex={-1}>
        {title}
      </h2>
      {intro && <p className="section-intro">{intro}</p>}
      {children}
    </section>
  );
}

/** Name of an in-app page, for the back link ("Back to …"). */
function pageName(path: string): string {
  const r = parseHash(path);
  const [section, id] = r.segments;
  if (!section) return en.nav.home;
  if (section === 'exercises') return [...r.query.keys()].length ? en.nav.searchResults : en.nav.exercises;
  if (section === 'exercise' && id) return getExercise(id)?.name ?? en.nav.exercises;
  if (section === 'muscle' && id) {
    const m = getMuscle(id);
    return m ? muscleName(m).common : en.nav.home;
  }
  if (section === 'tendon' && id) return getTendon(id)?.name ?? en.tendon.all;
  if (section === 'tendons') return en.tendon.all;
  if (section === 'pain') return (id && getPain(id)?.name) || en.pain.all;
  if (section === 'about') return en.nav.about;
  if (section === 'plan') return en.nav.plan;
  return en.nav.home;
}

/**
 * Back link: returns to the page the user came from (with its filters, selection and scroll position),
 * or opens `fallback` when the page was opened directly.
 */
export function BackLink({ fallback }: { fallback: string }) {
  const prev = previousPath();
  const target = prev ?? fallback;
  return (
    <a
      className="back-link"
      href={href(target)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        goBack(fallback);
      }}
    >
      <span aria-hidden="true">←</span> {en.nav.backTo(pageName(target))}
    </a>
  );
}
