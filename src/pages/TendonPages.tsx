import { en } from '../i18n/en';
import { TENDON_LOADS } from '../schema/tendon';
import { getExercise } from '../data/exercises';
import { getMuscle } from '../data/muscles';
import { getTendon, tendonsByRegion } from '../data/tendons';
import { useDocumentTitle } from '../lib/hooks';
import { fullName } from '../lib/names';
import { muscleHref, tendonHref } from '../lib/router';
import { TendonLocator } from '../components/BodyMaps';
import { NotFoundPage } from '../components/Shell';
import { BackLink, EvidenceBadge, ExerciseCard, More } from '../components/ui';

/** Studies behind the general rules (all read as abstracts on PubMed). */
const GUIDE_SOURCES = [
  { citation: 'Bohm S, Mersmann F, Arampatzis A (2015). Human tendon adaptation in response to mechanical loading: a systematic review and meta-analysis of exercise intervention studies on healthy adults. Sports Med Open 1(1):7.', url: 'https://pubmed.ncbi.nlm.nih.gov/27747846/' },
  { citation: 'Lazarczuk SL, Maniar N, Opar DA, Duhig SJ, et al. (2022). Mechanical, material and morphological adaptations of healthy lower limb tendons to mechanical loading: a systematic review and meta-analysis. Sports Med 52(10):2405-2429.', url: 'https://pubmed.ncbi.nlm.nih.gov/35657492/' },
  { citation: 'Mersmann F, Bohm S, Arampatzis A (2017). Imbalances in the development of muscle and tendon as risk factor for tendinopathies in youth athletes: a review of current evidence and concepts of prevention. Front Physiol 8:987.', url: 'https://pubmed.ncbi.nlm.nih.gov/29249987/' },
  { citation: 'Ramírez-delaCruz M, Bravo-Sánchez A, Esteban-García P, Jiménez F, et al. (2022). Effects of plyometric training on lower body muscle architecture, tendon structure, stiffness and physical performance: a systematic review and meta-analysis. Sports Med Open 8(1):40.', url: 'https://pubmed.ncbi.nlm.nih.gov/35312884/' },
  { citation: "Baxter JR, Corrigan P, Hullfish TJ, O'Rourke P, et al. (2021). Exercise progression to incrementally load the Achilles tendon. Med Sci Sports Exerc 53(1):124-130.", url: 'https://pubmed.ncbi.nlm.nih.gov/32658037/' },
  { citation: 'Oranchuk DJ, Storey AG, Nelson AR, Cronin JB (2019). Isometric training and long-term adaptations: effects of muscle length, intensity, and intent: a systematic review. Scand J Med Sci Sports 29(4):484-503.', url: 'https://pubmed.ncbi.nlm.nih.gov/30580468/' },
  { citation: 'Kubo K, Ohgo K, Takeishi R, Yoshinaga K, et al. (2006). Effects of isometric training at different knee angles on the muscle-tendon complex in vivo. Scand J Med Sci Sports 16(3):159-67.', url: 'https://pubmed.ncbi.nlm.nih.gov/16643193/' },
  { citation: 'Fredberg U, Bolvig L, Andersen NT (2008). Prophylactic training in asymptomatic soccer players with ultrasonographic abnormalities in Achilles and patellar tendons: the Danish Super League Study. Am J Sports Med 36(3):451-60.', url: 'https://pubmed.ncbi.nlm.nih.gov/18079558/' },
];

export function Sources({ list }: { list: readonly { citation: string; url?: string }[] }) {
  return (
    <ul className="tendon-sources">
      {list.map((s) => (
        <li key={s.citation}>
          {s.url ? (
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.citation}
            </a>
          ) : (
            s.citation
          )}
        </li>
      ))}
    </ul>
  );
}

export function TendonPage({ id }: { id: string }) {
  const tendon = getTendon(id);
  useDocumentTitle(tendon ? tendon.name : en.tendon.notFoundTitle);
  if (!tendon) return <NotFoundPage title={en.tendon.notFoundTitle} text={en.tendon.notFoundText} />;
  return (
    <article className="page muscle-page tendon-page">
      <BackLink fallback="/tendons" />
      <header className="page-head">
        <h1 tabIndex={-1}>
          {tendon.name}
          {tendon.anatomicalName !== tendon.name && <span className="h1-anat"> ({tendon.anatomicalName})</span>}
        </h1>
        <p className="tags">
          <span className="tag tag-strong">{en.tendon.tag}</span>
          <span className="tag">{en.muscleRegions[tendon.region]}</span>
        </p>
      </header>
      <div className="muscle-layout">
        <TendonLocator tendon={tendon} />
        <section className="muscle-about">
          <h2 className="section-title">{en.tendon.does}</h2>
          <p className="lead">{tendon.function}</p>
          <h3 className="sub-title">{en.tendon.connects}</h3>
          <p>{tendon.connects}</p>
          <h3 className="sub-title">{en.tendon.muscles}</h3>
          <ul className="chip-row">
            {tendon.muscles.map((m) => (
              <li key={m}>
                <a className="chip chip-link" href={muscleHref(m)}>
                  {fullName(getMuscle(m)!)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="trained-by">
        <h2 className="section-title">{en.tendon.train}</h2>
        <p className="lead">{tendon.training}</p>
        <p>
          <EvidenceBadge level={tendon.evidence} /> <a href="#/tendons">{en.tendon.howTo}</a>
        </p>
        <More summary={en.tendon.sure}>
          <p>{tendon.evidenceNote}</p>
          {tendon.sources && <Sources list={tendon.sources} />}
        </More>
        <p className="tendon-pain">{en.tendon.pain} <a href="#/pain">{en.pain.guide}</a></p>
        <h2 className="section-title">{en.tendon.exercises}</h2>
        {TENDON_LOADS.map((kind) => {
          const list = tendon.exercises.filter((e) => e.kind === kind && getExercise(e.id));
          return list.length ? (
            <div className="role-group" key={kind}>
              <h3 className="role-group-title">
                {en.tendon.kinds[kind].title}
                <span className="role-group-help">{en.tendon.kinds[kind].help}</span>
              </h3>
              <ul className="ex-list">
                {list.map((e) => (
                  <li key={e.id}>
                    <ExerciseCard exercise={getExercise(e.id)!} note={e.note} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        })}
      </section>
    </article>
  );
}

export function TendonsPage() {
  useDocumentTitle(en.tendon.guideTitle);
  return (
    <article className="page tendon-guide">
      <BackLink fallback="/" />
      <header className="page-head">
        <h1 tabIndex={-1}>{en.tendon.guideTitle}</h1>
        <p className="lead">{en.tendon.guideIntro}</p>
      </header>
      <ol className="tendon-rules">
        {en.tendon.rules.map((r) => (
          <li key={r.title}>
            <h2>{r.title}</h2>
            <p>{r.text}</p>
          </li>
        ))}
      </ol>
      <p className="hint">{en.tendon.guideNote}</p>
      <p className="tendon-pain">{en.tendon.pain} <a href="#/pain">{en.pain.guide}</a></p>
      <section aria-labelledby="pick-title">
        <h2 id="pick-title" className="section-title">
          {en.tendon.pick}
        </h2>
        {tendonsByRegion().map((g) => (
          <div key={g.region} className="role-group">
            <h3 className="role-group-title">{en.muscleRegions[g.region]}</h3>
            <ul className="chip-row">
              {g.tendons.map((t) => (
                <li key={t.id}>
                  <a className="chip chip-link" href={tendonHref(t.id)}>
                    {t.name}
                    <span className="count">{t.exercises.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <More summary={en.tendon.sources}>
        <Sources list={GUIDE_SOURCES} />
      </More>
    </article>
  );
}
