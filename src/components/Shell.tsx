import { Component, type ErrorInfo, type ReactNode } from 'react';
import { en } from '../i18n/en';
import type { Route } from '../lib/router';
import { setThemeChoice, THEME_CHOICES, useTheme, useThemeChoice } from '../lib/theme';
import { Segmented } from './ui';

/** One tap between light and dark (the footer also offers "Auto"). */
function ThemeButton() {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className="theme-btn" onClick={() => setThemeChoice(next)} aria-label={en.theme.switchTo[next]} title={en.theme.switchTo[next]}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {next === 'light' ? (
          <>
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
          </>
        ) : (
          <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z" />
        )}
      </svg>
    </button>
  );
}

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" className="logo-bg" />
      <path d="M14 46V18l18 16 18-16v28" className="logo-m" />
    </svg>
  );
}

export function Header({ route }: { route: Route }) {
  const top = route.segments[0] ?? '';
  const current = (section: string) => (top === section ? 'page' : undefined);
  return (
    <header className="site-header">
      <div className="header-bar">
        <a className="brand" href="#/" aria-label={en.a11y.homeLink}>
          <Logo />
          <span className="brand-name" aria-hidden="true">
            {en.appName}
          </span>
        </a>
        <ThemeButton />
        <nav className="main-nav" aria-label={en.a11y.mainNav}>
          <a href="#/" aria-current={top === '' || ['muscle', 'tendon', 'tendons'].includes(top) ? 'page' : undefined}>
            {en.nav.home}
          </a>
          <a href="#/exercises" aria-current={top === 'exercises' || top === 'exercise' ? 'page' : undefined}>
            {en.nav.exercises}
          </a>
          <a href="#/plan" aria-current={current('plan')}>
            {en.nav.plan}
          </a>
          <a href="#/about" aria-current={current('about')}>
            {en.nav.about}
          </a>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const choice = useThemeChoice();
  return (
    <footer className="site-footer">
      <p className="disclaimer">{en.footer.disclaimer}</p>
      <div className="appearance">
        <span aria-hidden="true">{en.theme.label}</span>
        <Segmented label={en.theme.label} value={choice} onChange={setThemeChoice} options={THEME_CHOICES.map((c) => ({ value: c, label: en.theme[c] }))} />
      </div>
      <a href="#/about">{en.footer.about}</a>
    </footer>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[MuscleMap] page error', error, info.componentStack);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page notice-page">
        <h1 tabIndex={-1}>{en.error.title}</h1>
        <p>{en.error.text}</p>
        <p className="actions">
          <a className="btn" href="#/">
            {en.notFound.home}
          </a>
          <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
            {en.error.reload}
          </button>
        </p>
      </div>
    );
  }
}

export function NotFoundPage({ title = en.notFound.title, text = en.notFound.text }: { title?: string; text?: string }) {
  return (
    <div className="page notice-page">
      <h1 tabIndex={-1}>{title}</h1>
      <p>{text}</p>
      <p className="actions">
        <a className="btn" href="#/">
          {en.notFound.home}
        </a>
        <a className="btn btn-ghost" href="#/exercises">
          {en.nav.exercises}
        </a>
      </p>
    </div>
  );
}
