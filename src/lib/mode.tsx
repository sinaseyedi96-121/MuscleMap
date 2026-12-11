/** Global Beginner / Advanced toggle, saved in localStorage (`musclemap.mode`, default beginner). */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Mode = 'beginner' | 'advanced';
export const MODE_KEY = 'musclemap.mode';

function readMode(): Mode {
  try {
    return window.localStorage.getItem(MODE_KEY) === 'advanced' ? 'advanced' : 'beginner';
  } catch {
    return 'beginner';
  }
}

interface ModeState {
  mode: Mode;
  advanced: boolean;
  setMode: (m: Mode) => void;
}

const ModeContext = createContext<ModeState>({ mode: 'beginner', advanced: false, setMode: () => {} });

export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(readMode);

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    try {
      window.localStorage.setItem(MODE_KEY, m);
    } catch {
      /* storage blocked: the choice lasts for this visit only */
    }
  }, []);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === MODE_KEY) setModeState(readMode());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);

  const value = useMemo(() => ({ mode, advanced: mode === 'advanced', setMode }), [mode, setMode]);
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}

export const useMode = () => useContext(ModeContext);
