import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

export const VALID_THEMES = ['light', 'dark', 'sunset', 'purple'];

export const THEME_OPTIONS = [
  { id: 'light', label: 'Light', swatch: '#087B50', accent: '#13A875' },
  { id: 'dark', label: 'Dark', swatch: '#0D1F18', accent: '#13A875' },
  { id: 'sunset', label: 'Sunset Orange', swatch: '#EA580C', accent: '#F59E0B' },
  { id: 'purple', label: 'Royal Purple', swatch: '#6D28D9', accent: '#8B5CF6' }
];

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem('mcm-theme');
    return VALID_THEMES.includes(saved) ? saved : 'light';
  });

  const setTheme = (next) => {
    setThemeState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      return VALID_THEMES.includes(resolved) ? resolved : 'light';
    });
  };

  useEffect(() => {
    const root = document.documentElement;
    // Keep html.dark strictly for Dark Mode so Dashboard & Login never get unintended global styles
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('mcm-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, themeOptions: THEME_OPTIONS }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
