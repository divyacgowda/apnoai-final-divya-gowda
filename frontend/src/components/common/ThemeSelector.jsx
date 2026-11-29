import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../theme/ThemeProvider';

export default function ThemeSelector() {
  const { themeId, setTheme } = useTheme();

  const buttonClass = (active) => `inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 sm:h-8 sm:px-2.5 ${
    active
      ? 'bg-navy-800 text-navy-50 shadow-sm'
      : 'text-navy-400 hover:bg-navy-800/70 hover:text-navy-200'
  }`;

  return (
    <div
      role="group"
      aria-label="Color mode"
      className="inline-flex items-center gap-0.5 rounded-lg border border-navy-700 bg-navy-900 p-1"
    >
      <button
        type="button"
        aria-label="Light mode"
        aria-pressed={themeId === 'light'}
        title="Light mode"
        onClick={() => setTheme('light')}
        className={buttonClass(themeId === 'light')}
      >
        <Sun className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Light</span>
      </button>
      <button
        type="button"
        aria-label="Dark mode"
        aria-pressed={themeId === 'dark'}
        title="Dark mode"
        onClick={() => setTheme('dark')}
        className={buttonClass(themeId === 'dark')}
      >
        <Moon className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Dark</span>
      </button>
    </div>
  );
}
