import { en } from '../i18n/en';
import { EVIDENCE_LEVELS, ROLES } from '../schema/constants';
import { allPhotos } from '../data/photos';
import { useDocumentTitle } from '../lib/hooks';
import { exerciseHref } from '../lib/router';
import { EvidenceBadge, PhotoCredit, RoleSwatch } from '../components/ui';

export function AboutPage() {
  useDocumentTitle(en.nav.about);
  const photos = allPhotos();
  return (
    <article className="page about-page prose">
      <header className="page-head">
        <h1 tabIndex={-1}>{en.about.title}</h1>
        <p className="lead">{en.about.intro}</p>
      </header>

      <section aria-labelledby="about-how">
        <h2 id="about-how">{en.about.howTitle}</h2>
        <ul>
          {en.about.how.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-roles">
        <h2 id="about-roles">{en.about.rolesTitle}</h2>
        <p>{en.about.roles}</p>
        <ul className="plain-list">
          {ROLES.map((r) => (
            <li key={r} className="legend-key">
              <RoleSwatch kind={r} />
              <strong>{en.roles[r]}</strong>: {en.roleHelp[r]}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-evidence">
        <h2 id="about-evidence">{en.about.evidenceTitle}</h2>
        <p>{en.about.evidenceIntro}</p>
        <ul className="plain-list evidence-list">
          {EVIDENCE_LEVELS.map((l) => (
            <li key={l}>
              <EvidenceBadge level={l} />
              <span>{en.evidenceHelp[l]}</span>
            </li>
          ))}
          <li>
            <EvidenceBadge level="strong" basic />
            <span>{en.evidenceBasicHelp}</span>
          </li>
        </ul>
      </section>

      <section aria-labelledby="about-privacy">
        <h2 id="about-privacy">{en.about.privacyTitle}</h2>
        <p>{en.about.privacy}</p>
      </section>

      <section aria-labelledby="about-source">
        <h2 id="about-source">{en.about.sourceTitle}</h2>
        <p>
          {en.about.source}{' '}
          <a href={en.about.repoUrl} target="_blank" rel="noopener noreferrer">
            {en.about.repoLabel}
          </a>
        </p>
      </section>

      <section aria-labelledby="about-licenses">
        <h2 id="about-licenses">{en.about.licensesTitle}</h2>
        <ul>
          <li>
            <a href={en.about.mitUrl} target="_blank" rel="noopener noreferrer license">
              {en.about.licenseCode}
            </a>
          </li>
          <li>
            <a href={en.about.ccByUrl} target="_blank" rel="noopener noreferrer license">
              {en.about.licenseContent}
            </a>
          </li>
          <li>{en.about.licensePhotos}</li>
        </ul>
      </section>

      <section aria-labelledby="about-credits">
        <h2 id="about-credits">{en.about.creditsTitle}</h2>
        {photos.length === 0 ? (
          <p>{en.about.noPhotos}</p>
        ) : (
          <ul className="credits">
            {photos.map(({ exercise, photo }) => (
              <li key={photo.src}>
                <img src={photo.url} alt="" loading="lazy" decoding="async" />
                <div>
                  <p>
                    <strong>
                      <PhotoCredit photo={photo} />
                    </strong>
                    .{' '}
                    <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license">
                      {en.licenses[photo.license] ?? photo.license}
                    </a>
                    .{' '}
                    <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {en.exercise.source}
                    </a>
                    {photo.changes ? `. ${en.exercise.changes}: ${photo.changes}` : ''}
                  </p>
                  <p className="hint">
                    <a href={exerciseHref(exercise.id)}>{en.about.creditFor(exercise.name)}</a>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="about-disclaimer">
        <h2 id="about-disclaimer">{en.about.disclaimerTitle}</h2>
        <p>{en.about.disclaimer}</p>
      </section>
    </article>
  );
}
