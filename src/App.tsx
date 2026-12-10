import { en } from './i18n/en';

/** Phase 0 placeholder; the UI replaces this. */
export function App() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif', color: 'var(--text)', background: 'var(--bg)', minHeight: '100vh' }}>
      <h1>{en.appName}</h1>
      <p>{en.tagline}</p>
      <footer>{en.footer.disclaimer}</footer>
    </main>
  );
}
