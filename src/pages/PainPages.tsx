import { en } from '../i18n/en';
import { getExercise } from '../data/exercises';
import { PAIN_GUIDE_SOURCES } from '../data/painSources';
import { getPain, PAINS } from '../data/pains';
import { getTendon } from '../data/tendons';
import { useDocumentTitle } from '../lib/hooks';
import { exerciseHref, painHref, tendonHref } from '../lib/router';
import { NotFoundPage } from '../components/Shell';
import { BackLink, EvidenceBadge, ExerciseCard, More } from '../components/ui';
import { Sources } from './TendonPages';

function Lines({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <ul className="pain-lines">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}

function Warning({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <section className="pain-warning">
      <h2>{title}</h2>
      <ul>
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}

export function PainPage({ id }: { id: string }) {
  const pain = getPain(id);
  useDocumentTitle(pain ? pain.name : en.pain.notFoundTitle);
  if (!pain) return <NotFoundPage title={en.pain.notFoundTitle} text={en.pain.notFoundText} />;
  return (
    <article className="page pain-page">
      <BackLink fallback="/pain" />
      <header className="page-head">
        <h1 tabIndex={-1}>{pain.name}</h1>
        <p className="tags">
          <span className="tag tag-strong">{en.pain.tag}</span>
        </p>
        <p className="lead">{pain.feels}</p>
      </header>
      <Warning title={en.pain.checkFirst} items={pain.checkFirst} />
      <div className="pain-cols">
        <Lines title={en.pain.causes} items={pain.causes} />
        <Lines title={en.pain.prevent} items={pain.prevent} />
        <Lines title={en.pain.now} items={pain.now} />
      </div>
      <section>
        <h2 className="section-title">{en.pain.train}</h2>
        <p className="lead">{pain.plan}</p>
        <p>
          <EvidenceBadge level={pain.evidence} /> <a href="#/pain">{en.pain.light}</a>
        </p>
        <More summary={en.tendon.sure}>
          <p>{pain.evidenceNote}</p>
          <Sources list={pain.sources} />
        </More>
        <p className="hint">{en.pain.order}</p>
        <ul className="ex-list">
          {pain.exercises.map((e) => (
            <li key={e.id}>
              <ExerciseCard exercise={getExercise(e.id)!} note={e.note} />
            </li>
          ))}
        </ul>
      </section>
      {pain.swaps.length > 0 && (
        <section>
          <h2 className="section-title">{en.pain.swaps}</h2>
          <ul className="pain-swaps">
            {pain.swaps.map((s) => (
              <li key={s.from}>
                <p>
                  {en.pain.swapFor} <a href={exerciseHref(s.from)}>{getExercise(s.from)!.name}</a>, {en.pain.swapTry} <a href={exerciseHref(s.to)}>{getExercise(s.to)!.name}</a>.
                </p>
                <p className="hint">{s.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pain.tendons && (
        <section>
          <h2 className="section-title">{en.pain.tendons}</h2>
          <ul className="chip-row">
            {pain.tendons.map((t) => (
              <li key={t}>
                <a className="chip chip-link" href={tendonHref(t)}>
                  {getTendon(t)!.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="tendon-pain">{en.pain.noCure}</p>
    </article>
  );
}

export function PainsPage() {
  useDocumentTitle(en.pain.title);
  return (
    <article className="page pain-page">
      <BackLink fallback="/" />
      <header className="page-head">
        <h1 tabIndex={-1}>{en.pain.title}</h1>
        <p className="lead">{en.pain.intro}</p>
      </header>
      <Warning title={en.pain.urgentTitle} items={en.pain.urgent} />
      <section aria-labelledby="pain-pick">
        <h2 id="pain-pick" className="section-title">
          {en.pain.pick}
        </h2>
        <ul className="chip-row">
          {PAINS.map((p) => (
            <li key={p.id}>
              <a className="chip chip-link" href={painHref(p.id)}>
                {p.name}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="section-title">{en.pain.light}</h2>
        <ul className="pain-lights">
          {en.pain.lights.map((l) => (
            <li key={l.level} className={`is-${l.level}`}>
              <strong>{l.title}</strong> {l.text}
            </li>
          ))}
        </ul>
        <p className="hint">{en.pain.lightNote}</p>
      </section>
      <section>
        <h2 className="section-title">{en.pain.prevent}</h2>
        <ol className="tendon-rules">
          {en.pain.rules.map((r) => (
            <li key={r.title}>
              <h3>{r.title}</h3>
              <p>{r.text}</p>
            </li>
          ))}
        </ol>
      </section>
      <p className="tendon-pain">{en.pain.noCure}</p>
      <More summary={en.pain.sources}>
        <Sources list={PAIN_GUIDE_SOURCES} />
      </More>
    </article>
  );
}
