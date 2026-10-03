'use client';

import { useEffect, useState } from 'react';

// لیست تم‌ها همراه با رنگ دکمه‌ها
const THEMES = [
  { id: 'emerald', name: 'سبز زمردی', dotColor: '#063b2e', accentColor: '#c6a15b' },
  { id: 'violet', name: 'سایبر ویولت', dotColor: '#6366f1', accentColor: '#a855f7' },
  { id: 'stealth', name: 'مشکی کربن', dotColor: '#090d16', accentColor: '#38bdf8' },
  { id: 'volt', name: 'ولت الکتریک', dotColor: '#16a34a', accentColor: '#84cc16' },
];

export default function ThemeSwitcher() {
  const [activeTheme, setActiveTheme] = useState(() => {
    if (typeof window === 'undefined') return 'emerald';

    const saved = localStorage.getItem('gym-theme');

    return saved && ['emerald', 'violet', 'berry', 'stealth', 'volt'].includes(saved)
      ? saved
      : 'emerald';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', activeTheme);
  }, [activeTheme]);

  // ۲. تغییر تم و ذخیره در LocalStorage با یک کلیک
  const handleSelectTheme = (themeId) => {
    setActiveTheme(themeId);
    document.documentElement.setAttribute('data-theme', themeId);
    localStorage.setItem('gym-theme', themeId);
  };



  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] shadow-xs">
      <span className="text-xs font-semibold text-[var(--text-muted)] select-none">
        تم پنل:
      </span>
      <div className="flex items-center gap-1.5" role="group" aria-label="انتخاب تم پنل">
        {THEMES.map((theme) => {
          const isSelected = activeTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => handleSelectTheme(theme.id)}
              aria-label={`تغییر به تم ${theme.name}`}
              title={theme.name}
              className={`relative group w-6 h-6 rounded-full transition-all duration-200 flex items-center justify-center cursor-pointer ${
                isSelected
                  ? 'ring-2 ring-[var(--primary)] ring-offset-2 ring-offset-[var(--surface)] scale-110'
                  : 'hover:scale-105 opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: theme.dotColor }}
            >
              {/* نقطه رنگ دوم تم در وسط دکمه */}
              <span
                className="w-2 h-2 rounded-full pointer-events-none"
                style={{ backgroundColor: theme.accentColor }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
