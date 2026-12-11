import { Component, type ErrorInfo, type ReactNode } from 'react';
import { en } from '../i18n/en';
import { useMode } from '../lib/mode';
import type { Route } from '../lib/router';
import { Segmented } from './ui';

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" className="logo-bg" />
      <path d="M14 46V18l18 16 18-16v28" className="logo-m" />
    </svg>
  );
}

export function ModeToggle() {
  const { mode, setMode } = useMode();
  return (
    <Segmented
      className="mode-toggle"
      label={en.mode.label}
      value={mode}
      onChange={setMode}
      options={[
        { value: 'beginner', label: en.mode.beginner },
        { value: 'advanced', label: en.mode.advanced },
      ]}
    />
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
        <nav className="main-nav" aria-label={en.a11y.mainNav}>
          <a href="#/" aria-current={top === '' || top === 'muscle' ? 'page' : undefined}>
            {en.nav.home}
          </a>
          <a href="#/exercises" aria-current={top === 'exercises' || top === 'exercise' ? 'page' : undefined}>
            {en.nav.exercises}
          </a>
          <a href="#/about" aria-current={current('about')}>
            {en.nav.about}
          </a>
        </nav>
        <ModeToggle />
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <p className="disclaimer">{en.footer.disclaimer}</p>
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
