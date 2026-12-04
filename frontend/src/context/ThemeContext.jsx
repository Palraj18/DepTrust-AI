import { useEffect, useMemo, useState } from 'react';
import { ThemeContext } from '@/context/contextStore';

const PREF_KEY = 'deptrust.ui.preferences';

const DEFAULT_PREFS = {
  theme: 'dark',
  density: 'comfortable',
  reducedMotion: 'system',
};

function readStoredPrefs() {
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      theme: ['dark', 'light', 'system'].includes(parsed.theme) ? parsed.theme : 'dark',
      density: ['comfortable', 'compact'].includes(parsed.density) ? parsed.density : 'comfortable',
      reducedMotion: ['system', 'always'].includes(parsed.reducedMotion) ? parsed.reducedMotion : 'system',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function ThemeProvider({ children }) {
  const [prefs, setPrefs] = useState(readStoredPrefs);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemDark(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.dataset.density = prefs.density;
    try {
      window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota/privacy mode failures
    }
  }, [prefs, resolvedTheme]);

  const value = useMemo(
    () => ({
      theme: prefs.theme,
      resolvedTheme,
      density: prefs.density,
      reducedMotion: prefs.reducedMotion,
      setTheme: (theme) => setPrefs((prev) => ({ ...prev, theme })),
      toggleTheme: () =>
        setPrefs((prev) => ({
          ...prev,
          theme: (prev.theme === 'system' ? (systemDark ? 'dark' : 'light') : prev.theme) === 'dark' ? 'light' : 'dark',
        })),
      setDensity: (density) => setPrefs((prev) => ({ ...prev, density })),
      setReducedMotion: (reducedMotion) => setPrefs((prev) => ({ ...prev, reducedMotion })),
    }),
    [prefs, resolvedTheme, systemDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
