import { useId, useState } from 'react';
import { en } from '../i18n/en';
import { DAYS, planActions, SET_LIMITS, type Day } from '../lib/plan';
import { href } from '../lib/router';

/** Today's weekday as a plan day (Monday = 0). */
export const today = (): Day => (((new Date().getDay() + 6) % 7) as Day);

/** "Add to my week" on an exercise page: day and sets, then a link to the plan. */
export function AddToPlan({ exerciseId }: { exerciseId: string }) {
  const id = useId();
  const [day, setDay] = useState<Day>(today);
  const [sets, setSets] = useState(3);
  const [added, setAdded] = useState<Day | null>(null);
  return (
    <form
      className="add-plan"
      aria-label={en.plan.addFormLabel}
      onSubmit={(e) => {
        e.preventDefault();
        planActions.add({ exerciseId, day, sets });
        setAdded(day);
      }}
    >
      <label htmlFor={`${id}-day`}>{en.plan.day}</label>
      <select id={`${id}-day`} value={day} onChange={(e) => setDay(Number(e.currentTarget.value) as Day)}>
        {DAYS.map((d) => (
          <option key={d} value={d}>
            {en.plan.days[d]}
          </option>
        ))}
      </select>
      <label htmlFor={`${id}-sets`}>{en.plan.sets}</label>
      <input
        id={`${id}-sets`}
        type="number"
        inputMode="numeric"
        min={SET_LIMITS.min}
        max={SET_LIMITS.max}
        value={sets}
        onChange={(e) => setSets(Math.min(SET_LIMITS.max, Math.max(SET_LIMITS.min, Number(e.currentTarget.value) || SET_LIMITS.min)))}
      />
      <button type="submit" className="btn btn-small">
        {en.plan.addButton}
      </button>
      <p className="add-plan-status" role="status">
        {added !== null && (
          <>
            {en.plan.added(en.plan.days[added])} <a href={href('/plan')}>{en.plan.viewPlan}</a>
          </>
        )}
      </p>
    </form>
  );
}
