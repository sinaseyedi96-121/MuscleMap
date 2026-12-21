import { useMemo } from 'react';
import { en } from '../i18n/en';
import { EQUIPMENT, type Equipment } from '../schema/constants';
import type { Exercise } from '../schema/exercise';
import { EXERCISES } from '../data/exercises';
import { useSessionState } from '../lib/hooks';
import { substitutesFor, type Substitute } from '../lib/roles';
import { exerciseHref } from '../lib/router';
import { namesOf } from './Compare';
import { RoleSwatch } from './ui';

/** The short answer at the top of an exercise page: what it trains. */
export function QuickAnswer({ exercise }: { exercise: Exercise }) {
  return (
    <dl className="quick">
      {(['primary', 'secondary'] as const).map((role) =>
        exercise.muscles[role].length ? (
          <div key={role}>
            <dt>
              <RoleSwatch kind={role} /> {role === 'primary' ? en.quick.primary : en.quick.secondary}
            </dt>
            <dd>{namesOf(exercise.muscles[role])}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

function tradeOff(s: Substitute): string {
  const parts = [];
  if (s.misses.length) parts.push(en.quick.misses(namesOf(s.misses)));
  if (s.adds.length) parts.push(en.quick.adds(namesOf(s.adds)));
  return parts.join(' ') || en.quick.sameMain;
}

/** What to do instead with the equipment at hand, and what you give up or gain. */
export function Substitutes({ exercise }: { exercise: Exercise }) {
  const [equipment, setEquipment] = useSessionState<Equipment | ''>('substitute.equipment', '');
  const all = useMemo(() => substitutesFor(exercise, EXERCISES), [exercise]);
  if (!all.length) return null;
  const offered = EQUIPMENT.filter((e) => all.some((s) => s.exercise.equipment.includes(e)));
  const chosen = equipment && offered.includes(equipment) ? equipment : '';
  const list = all.filter((s) => !chosen || s.exercise.equipment.includes(chosen)).slice(0, 3);
  return (
    <section className="subs" aria-labelledby="subs-title">
      <div className="subs-head">
        <h2 id="subs-title" className="family-title">
          {en.quick.instead}
        </h2>
        <select aria-label={en.quick.equipment} value={chosen} onChange={(e) => setEquipment(e.currentTarget.value as Equipment | '')}>
          <option value="">{en.quick.anyEquipment}</option>
          {offered.map((e) => (
            <option key={e} value={e}>
              {en.equipment[e]}
            </option>
          ))}
        </select>
      </div>
      <ul className="subs-list">
        {list.map((s) => (
          <li key={s.exercise.id}>
            <a href={exerciseHref(s.exercise.id)}>
              <strong>{s.exercise.name}</strong>
              <span>
                {s.exercise.equipment.map((e) => en.equipment[e]).join(', ')}. {tradeOff(s)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
