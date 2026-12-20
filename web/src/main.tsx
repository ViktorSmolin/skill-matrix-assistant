import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { App } from './App';
import { darkTheme, lightTheme, type ThemeMode } from './theme';
import './styles.css';

const THEME_STORAGE_KEY = 'skill-matrix-theme';

function readInitialThemeMode(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // localStorage может быть недоступен — используем тёмную тему по умолчанию.
  }
  return 'dark';
}

function Root() {
  const [mode, setMode] = useState<ThemeMode>(readInitialThemeMode);

  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', mode === 'dark' ? '#0f1419' : '#f4f6f8');
  }, [mode]);

  function toggleMode(): void {
    setMode((previous) => {
      const next: ThemeMode = previous === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Выбор темы просто не сохранится между перезагрузками.
      }
      return next;
    });
  }

  return (
    <ThemeProvider theme={mode === 'dark' ? darkTheme : lightTheme}>
      <CssBaseline />
      <App mode={mode} onToggleMode={toggleMode} />
    </ThemeProvider>
  );
}

const container = document.getElementById('root');
if (!container) {
  throw new Error('Не найден корневой элемент #root');
}

createRoot(container).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
