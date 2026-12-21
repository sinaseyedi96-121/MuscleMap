import { useId, useState } from 'react';
import { en } from '../i18n/en';
import type { Exercise } from '../schema/exercise';
import { DAYS, planActions, SET_LIMITS, usePlanUnsaved, type Day } from '../lib/plan';
import { otherSetups } from '../lib/roles';
import { href } from '../lib/router';
import { NumberField } from './ui';

/** Today's weekday as a plan day (Monday = 0). */
export const today = (): Day => (((new Date().getDay() + 6) % 7) as Day);

/** Which setup of the exercise is planned: the exercise as shown, or one of its variations. */
export function SetupSelect({ exercise, value, onChange, id }: { exercise: Exercise; value: string; onChange: (id: string) => void; id: string }) {
  const setups = otherSetups(exercise);
  if (!setups.length) return null;
  return (
    <div className="num-field setup-field">
      <label htmlFor={id}>{en.plan.setup}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        <option value="">{en.compare.standard}</option>
        {setups.map((v) => (
          <option key={v.id} value={v.id}>
            {v.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DaySelect({ value, onChange, id }: { value: Day; onChange: (d: Day) => void; id: string }) {
  return (
    <div className="num-field">
      <label htmlFor={id}>{en.plan.day}</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.currentTarget.value) as Day)}>
        {DAYS.map((d) => (
          <option key={d} value={d}>
            {en.plan.days[d]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** "Add to my week" on an exercise page: day, sets and setup, then a link to the plan. Closed until asked for. */
export function AddToPlan({ exercise }: { exercise: Exercise }) {
  const id = useId();
  const [day, setDay] = useState<Day>(today);
  const [sets, setSets] = useState(3);
  const [variationId, setVariationId] = useState('');
  const [added, setAdded] = useState<Day | null>(null);
  const unsaved = usePlanUnsaved();
  return (
    <details className="more add-plan-box">
      <summary>{en.plan.addButton}</summary>
      <form
        className="plan-add more-body"
        aria-label={en.plan.addFormLabel}
        onSubmit={(e) => {
          e.preventDefault();
          planActions.add({ exerciseId: exercise.id, day, sets, ...(variationId ? { variationId } : {}) });
          setAdded(day);
        }}
      >
        <DaySelect id={`${id}-day`} value={day} onChange={setDay} />
        <NumberField label={en.plan.sets} value={sets} min={SET_LIMITS.min} max={SET_LIMITS.max} steppers onChange={(v) => v !== undefined && setSets(v)} />
        <SetupSelect id={`${id}-setup`} exercise={exercise} value={variationId} onChange={setVariationId} />
        <button type="submit" className="btn btn-small">
          {en.plan.addSubmit}
        </button>
        <p className="add-plan-status" role="status">
          {added !== null && (
            <>
              {en.plan.added(en.plan.days[added])} {unsaved && `${en.plan.unsaved} `}
              <a href={href('/plan')}>{en.plan.viewPlan}</a>
            </>
          )}
        </p>
      </form>
    </details>
  );
}
