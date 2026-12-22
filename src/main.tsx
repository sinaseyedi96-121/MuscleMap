import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { getExercise } from './data/exercises';
import { setKnownExercises } from './lib/plan';
import { startTheme } from './lib/theme';
import './styles/tokens.css';
import './styles/app.css';

// The Beginner/Advanced switch is gone: forget the choice it saved.
try {
  window.localStorage.removeItem('musclemap.mode');
} catch {
  /* storage blocked */
}

startTheme();

// Ignore saved plan entries for exercises the app no longer has.
setKnownExercises((id) => Boolean(getExercise(id)));

// Works offline and from the Home Screen (public/sw.js). Development always loads fresh files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      /* offline support is a bonus: the app works without it */
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
