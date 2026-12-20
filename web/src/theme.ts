import { createTheme } from '@mui/material/styles';

export type ThemeMode = 'light' | 'dark';

function buildTheme(mode: ThemeMode) {
  const isDark = mode === 'dark';
  const borderColor = isDark ? '#2a3442' : '#d7dbe2';

  return createTheme({
    palette: isDark
      ? {
          mode,
          primary: { main: '#7aa7e0', dark: '#5b86bf', light: '#a8c7f0', contrastText: '#081521' },
          secondary: { main: '#9aa7b8' },
          background: { default: '#0f1419', paper: '#161d27' },
          divider: borderColor,
          success: { main: '#4caf7a' },
          warning: { main: '#e0a84c' },
          error: { main: '#ef6b6b' },
        }
      : {
          mode,
          primary: { main: '#1f4f8f', dark: '#173d70', light: '#5b7fb2' },
          secondary: { main: '#5d6878' },
          background: { default: '#f4f6f8', paper: '#ffffff' },
          divider: borderColor,
          success: { main: '#1e6b3a' },
          warning: { main: '#8a5a00' },
          error: { main: '#b3261e' },
        },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
      h1: { fontSize: '1.9rem', fontWeight: 700, lineHeight: 1.2 },
      h2: { fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.3 },
      h3: { fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.35 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: 10 } },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            border: `1px solid ${borderColor}`,
            boxShadow: isDark
              ? '0 1px 2px rgba(0, 0, 0, 0.35)'
              : '0 1px 2px rgba(16, 24, 40, 0.06)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          outlined: { borderColor },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            boxShadow: 'none',
            borderBottom: `1px solid ${borderColor}`,
          },
        },
      },
      MuiChip: {
        styleOverrides: { root: { fontWeight: 600 } },
      },
      MuiTextField: {
        defaultProps: { size: 'small' },
      },
    },
  });
}

export const lightTheme = buildTheme('light');
export const darkTheme = buildTheme('dark');
