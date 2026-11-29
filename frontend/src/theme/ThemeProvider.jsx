import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_STORAGE_KEY,
} from './themes';

const ThemeContext = createContext(null);

function getInitialThemeId() {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;

  try {
    const savedThemeId = window.localStorage.getItem(THEME_STORAGE_KEY);
    return savedThemeId === 'light' || savedThemeId === 'dark'
      ? savedThemeId
      : DEFAULT_THEME_ID;
  } catch (error) {
    console.warn('Theme preference could not be read from local storage.', error);
    return DEFAULT_THEME_ID;
  }
}

function hexToRgb(hex) {
  const normalized = hex.replace('#', '');
  const fullHex = normalized.length === 3
    ? normalized.split('').map(channel => channel + channel).join('')
    : normalized;
  const value = Number.parseInt(fullHex, 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme.id;

  const colorEntries = [
    ...Object.entries(theme.tokens)
      .filter(([, value]) => typeof value === 'string')
      .map(([name, value]) => [`--theme-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`, value]),
    ...Object.entries(theme.chart)
      .filter(([, value]) => typeof value === 'string')
      .map(([name, value]) => [`--theme-chart-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`, value]),
    ...Object.entries(theme.welcome)
      .filter(([, value]) => typeof value === 'string')
      .map(([name, value]) => [`--theme-welcome-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`, value]),
  ];

  colorEntries.forEach(([property, value]) => {
    root.style.setProperty(property, value);
    if (/^#[0-9a-f]{6}$/i.test(value)) {
      root.style.setProperty(`${property}-rgb`, hexToRgb(value));
    }
  });
}

export function ThemeProvider({ children }) {
  const [themeId, setThemeId] = useState(getInitialThemeId);
  const theme = THEMES[themeId] || THEMES[DEFAULT_THEME_ID];

  useLayoutEffect(() => {
    applyTheme(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme.id);
    } catch (error) {
      console.warn('Theme preference could not be saved to local storage.', error);
    }
  }, [theme]);

  const setTheme = useCallback((nextThemeId) => {
    if (Object.prototype.hasOwnProperty.call(THEMES, nextThemeId)) setThemeId(nextThemeId);
  }, []);

  const value = useMemo(
    () => ({ themeId, theme, setTheme }),
    [themeId, theme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within a ThemeProvider.');
  return context;
}
