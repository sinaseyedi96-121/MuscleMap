import { PlanPage } from './pages/PlanPage';
import { useEffect, useRef, type MouseEvent } from 'react';
import { en } from './i18n/en';
import { preloadBodyMaps } from './data/anatomy';
import { takeRestoreScroll, useRoute, type Route } from './lib/router';
import { ErrorBoundary, Footer, Header, NotFoundPage } from './components/Shell';
import { SvgPatterns } from './components/SvgPatterns';
import { AboutPage } from './pages/AboutPage';
import { ExercisePage } from './pages/ExercisePage';
import { ExercisesPage } from './pages/ExercisesPage';
import { HomePage } from './pages/HomePage';
import { MusclePage } from './pages/MusclePage';
import { PainPage, PainsPage } from './pages/PainPages';
import { TendonPage, TendonsPage } from './pages/TendonPages';

function renderRoute(route: Route) {
  const [section, id, extra] = route.segments;
  if (!section) return <HomePage />;
  if (section === 'exercises' && !id) return <ExercisesPage query={route.query} />;
  if (section === 'exercise' && id && !extra) return <ExercisePage id={id} query={route.query} />;
  if (section === 'muscle' && id && !extra) return <MusclePage id={id} />;
  if (section === 'tendon' && id && !extra) return <TendonPage id={id} />;
  if (section === 'tendons' && !id) return <TendonsPage />;
  if (section === 'pain') return id ? extra ? <NotFoundPage /> : <PainPage id={id} /> : <PainsPage />;
  if (section === 'about' && !id) return <AboutPage />;
  if (section === 'plan' && !id) return <PlanPage />;
  return <NotFoundPage />;
}

export function App() {
  const route = useRoute();
  const first = useRef(true);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    preloadBodyMaps();
  }, []);

  // New page: start at the top and move focus to its heading (not on the first load).
  // Back / forward: return to where the user was on that page. Figures load lazily, so keep trying
  // for a moment until the page is tall enough.
  useEffect(() => {
    const restore = takeRestoreScroll();
    if (first.current) {
      first.current = false;
      if (restore === null) return;
    }
    let id = 0;
    if (restore !== null) {
      const until = performance.now() + 1500;
      const step = () => {
        window.scrollTo(0, restore);
        if (Math.abs(window.scrollY - restore) > 2 && performance.now() < until) id = requestAnimationFrame(step);
      };
      id = requestAnimationFrame(step);
      return () => cancelAnimationFrame(id);
    }
    window.scrollTo(0, 0);
    id = requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [route.path]);

  const skip = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const main = document.getElementById('main');
    main?.focus();
    main?.scrollIntoView();
  };

  return (
    <>
      <SvgPatterns />
      <a className="skip-link" href="#main" onClick={skip}>
        {en.a11y.skipToContent}
      </a>
      <Header route={route} />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary key={route.path}>{renderRoute(route)}</ErrorBoundary>
      </main>
      <Footer />
    </>
  );
}
