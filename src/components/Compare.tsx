import { useMemo, useState } from 'react';
import { en } from '../i18n/en';
import type { Exercise, Variation } from '../schema/exercise';
import type { Role } from '../schema/constants';
import { getMuscle } from '../data/muscles';
import { poses } from '../data/poses';
import { VIEW_CAMERAS, type Keyframes, type NormalizedPose } from '../lib/pose';
import { compareSetups, findVariation, otherSetups, rolesOf } from '../lib/roles';
import { useVariationCamera, VariationAnimation, VariationTurntable } from './Poses';
import { EvidenceBadge, isBasic, joinNames, RoleSwatch } from './ui';

/** Heads that together make up what people call one muscle, largest set first. */
const GROUPS: [string, string[]][] = [
  [en.groups.quads, ['rectus-femoris', 'vastus-lateralis', 'vastus-medialis', 'vastus-intermedius']],
  [en.groups.vasti, ['vastus-lateralis', 'vastus-medialis', 'vastus-intermedius']],
  [en.groups.hamstrings, ['biceps-femoris-long-head', 'biceps-femoris-short-head', 'semitendinosus', 'semimembranosus']],
  [en.groups.hamstrings, ['biceps-femoris-long-head', 'semitendinosus', 'semimembranosus']],
  [en.groups.triceps, ['triceps-long-head', 'triceps-lateral-head', 'triceps-medial-head']],
  [en.groups.biceps, ['biceps-long-head', 'biceps-short-head']],
  [en.groups.chest, ['pectoralis-major-sternocostal', 'pectoralis-major-clavicular']],
  [en.groups.obliques, ['external-oblique', 'internal-oblique']],
  [en.groups.calves, ['gastrocnemius-medial', 'gastrocnemius-lateral']],
];

/** Everyday names, with complete sets of heads named once: "Triceps" instead of its three heads. */
export function namesOf(ids: readonly string[]): string {
  const left = new Set(ids);
  const names: string[] = [];
  for (const id of ids) {
    if (!left.has(id)) continue;
    const group = GROUPS.find(([, heads]) => heads.includes(id) && heads.every((h) => left.has(h)));
    for (const h of group?.[1] ?? [id]) left.delete(h);
    const name = group?.[0] ?? getMuscle(id)?.commonName;
    if (name) names.push(name);
  }
  return joinNames(names);
}

/** The setup to offer first: one that really changes something. */
function firstOther(ex: Exercise): string {
  const real = otherSetups(ex);
  const changes = (v: Variation) => {
    const d = compareSetups(ex, undefined, v);
    return d.roles.length + d.more.length + d.less.length > 0;
  };
  return (real.find(changes) ?? real[0])?.id ?? '';
}

function SetupPicker({ exercise, value, onChange, label }: { exercise: Exercise; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <label className="cmp-pick">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        <option value="">{en.compare.standard}</option>
        {otherSetups(exercise).map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Change({ kind, ids, label }: { kind?: Role; ids: string[]; label: string }) {
  if (!ids.length) return null;
  return (
    <li>
      {kind ? <RoleSwatch kind={kind} /> : null}
      <span>
        <strong>{label}</strong> {namesOf(ids)}
      </span>
    </li>
  );
}

/** Exactly two setups side by side, moving in step from the same side, and in words: what changes, what stays, why, how sure. */
export function CompareSetups({ exercise, initial }: { exercise: Exercise; initial?: string | null }) {
  const [a, setA] = useState('');
  const [b, setB] = useState(() => (initial && findVariation(exercise, initial) ? initial : firstOther(exercise)));
  const va = findVariation(exercise, a);
  const vb = findVariation(exercise, b);
  const anims = [va ? va.animation : exercise.media.animation, vb ? vb.animation : exercise.media.animation];
  const all = poses.use(anims.flatMap((x) => [x?.start, x?.end, x?.mid]));
  // The compared setup's own camera shows its change best (a grip from the front, a lean from the side).
  const cams = useMemo(
    () =>
      [vb, va].map((v, i): NormalizedPose | null | undefined => {
        const p = all[i === 0 ? 4 : 1];
        const own = v?.camera ?? (v?.view ? VIEW_CAMERAS[v.view] : undefined);
        return p && own ? { ...p, camera: own } : p;
      }),
    [va, vb, ...all], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const frames = useMemo(
    () =>
      [0, 1].map((i): Keyframes | null => {
        const [start, end, mid] = all.slice(i * 3, i * 3 + 3);
        return start && end ? { start, end, mid: mid ?? undefined } : null;
      }),
    all, // eslint-disable-line react-hooks/exhaustive-deps
  );
  const cam = useVariationCamera(cams, all, exercise.media.handsFirst);
  const roles = useMemo(() => [rolesOf(exercise, va), rolesOf(exercise, vb)], [exercise, va, vb]);
  const diff = useMemo(() => compareSetups(exercise, va, vb), [exercise, va, vb]);
  if (!otherSetups(exercise).length) return null;

  const nameA = va?.label ?? en.compare.standard;
  const nameB = vb?.label ?? en.compare.standard;
  const to = (role: Role | undefined) => diff.roles.filter((r) => r.to === role).map((r) => r.id);
  const nothing = !diff.roles.length && !diff.more.length && !diff.less.length;
  const explained = [vb, va].filter((v): v is Variation => Boolean(v));

  return (
    <div className="compare">
      <h3 className="sub-title" id="compare-title">
        {en.compare.title}
      </h3>
      <VariationTurntable state={cam} label={en.compare.title}>
        <div className="cmp-cols">
          {(
            [
              [a, setA, en.compare.first, nameA],
              [b, setB, en.compare.second, nameB],
            ] as const
          ).map(([value, set, label, name], i) => (
            <div className="cmp-col" key={i}>
              <SetupPicker exercise={exercise} value={value} onChange={set} label={label} />
              {frames[i] ? (
                <VariationAnimation keyframes={frames[i]!} camera={cam.camera} hands={Boolean(cam.hands?.on)} muscles={roles[i]} title={en.variations.animationLabel(name)} />
              ) : (
                <div className="pose var-pose cmp-empty" />
              )}
            </div>
          ))}
        </div>
      </VariationTurntable>
      <dl className="cmp-text" aria-live="polite">
        <dt>{en.compare.changes(nameA, nameB)}</dt>
        <dd>
          {a === b ? (
            en.compare.same
          ) : nothing ? (
            en.compare.nothing
          ) : (
            <ul className="cmp-list">
              <Change kind="primary" ids={to('primary')} label={en.compare.nowPrimary} />
              <Change kind="secondary" ids={to('secondary')} label={en.compare.nowSecondary} />
              <Change kind="stabilizer" ids={to('stabilizer')} label={en.compare.nowStabilizer} />
              <Change ids={to(undefined)} label={en.compare.nowNone} />
              <Change ids={diff.more} label={en.compare.more} />
              <Change ids={diff.less} label={en.compare.less} />
            </ul>
          )}
        </dd>
        {diff.samePrimary.length > 0 && a !== b && (
          <>
            <dt>{en.compare.stays}</dt>
            <dd>{en.compare.stillPrimary(namesOf(diff.samePrimary))}</dd>
          </>
        )}
        {a !== b &&
          explained.map((v) => (
            <div key={v.id} className="cmp-why">
              <dt>{explained.length > 1 ? en.compare.whyFor(v.label) : en.compare.why}</dt>
              <dd>
                {v.explanation}
                <EvidenceBadge level={v.evidence} basic={isBasic(v)} />
                <span className="hint">{isBasic(v) ? en.evidenceBasicHelp : en.evidenceHelp[v.evidence]}</span>
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
