import { createTheme } from '@mui/material/styles';

/** Единая светлая тема приложения на Material UI. */
export const appTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#1f4f8f', dark: '#173d70', light: '#5b7fb2' },
    secondary: { main: '#5d6878' },
    background: { default: '#f4f6f8', paper: '#ffffff' },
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
          border: '1px solid #d7dbe2',
          boxShadow: '0 1px 2px rgba(16, 24, 40, 0.06)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        outlined: { borderColor: '#d7dbe2' },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: 'none',
          borderBottom: '1px solid #d7dbe2',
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
