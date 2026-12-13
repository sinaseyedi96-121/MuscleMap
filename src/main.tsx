import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { getExercise } from './data/exercises';
import { setKnownExercises } from './lib/plan';
import './styles/tokens.css';
import './styles/app.css';

// The Beginner/Advanced switch is gone: forget the choice it saved.
try {
  window.localStorage.removeItem('musclemap.mode');
} catch {
  /* storage blocked */
}

// Ignore saved plan entries for exercises the app no longer has.
setKnownExercises((id) => Boolean(getExercise(id)));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
