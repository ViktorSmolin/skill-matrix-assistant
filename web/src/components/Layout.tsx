import AssignmentIcon from '@mui/icons-material/Assignment';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import { AppBar, Box, Button, Container, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { Route } from '../routing';
import type { ThemeMode } from '../theme';

interface LayoutProps {
  route: Route;
  mode: ThemeMode;
  onToggleMode: () => void;
  children: ReactNode;
}

/** Оболочка приложения: шапка, навигация и основная область. */
export function Layout({ route, mode, onToggleMode, children }: LayoutProps) {
  const progressActive = route.name === 'progress';
  const tasksActive =
    route.name === 'tasks' || route.name === 'task' || route.name === 'evidence';

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: 'absolute',
          left: 16,
          top: -64,
          zIndex: 2000,
          px: 2,
          py: 1,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          borderRadius: 2,
          textDecoration: 'none',
          '&:focus': { top: 12 },
        }}
      >
        Перейти к содержимому
      </Box>

      <AppBar position="sticky" color="inherit" elevation={0}>
        <Toolbar
          sx={{
            maxWidth: 'lg',
            width: '100%',
            mx: 'auto',
            px: { xs: 2, sm: 3 },
            gap: 2,
            flexWrap: 'wrap',
          }}
        >
          <Typography
            component="a"
            href="#/progress"
            variant="h6"
            sx={{
              color: 'text.primary',
              textDecoration: 'none',
              fontWeight: 800,
              mr: 'auto',
              whiteSpace: 'nowrap',
            }}
          >
            Skill Matrix Assistant
          </Typography>
          <Box
            component="nav"
            aria-label="Основная навигация"
            sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}
          >
            <Button
              component="a"
              href="#/progress"
              startIcon={<DashboardIcon />}
              variant={progressActive ? 'contained' : 'text'}
              color={progressActive ? 'primary' : 'inherit'}
              aria-current={progressActive ? 'page' : undefined}
            >
              Прогресс
            </Button>
            <Button
              component="a"
              href="#/tasks"
              startIcon={<AssignmentIcon />}
              variant={tasksActive ? 'contained' : 'text'}
              color={tasksActive ? 'primary' : 'inherit'}
              aria-current={tasksActive ? 'page' : undefined}
            >
              Задачи
            </Button>
          </Box>
          <Tooltip title={mode === 'dark' ? 'Светлая тема' : 'Тёмная тема'}>
            <IconButton
              color="inherit"
              onClick={onToggleMode}
              aria-label={mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
            >
              {mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Container
        component="main"
        id="main-content"
        maxWidth="lg"
        tabIndex={-1}
        sx={{ flex: 1, py: { xs: 2, sm: 3 }, width: '100%' }}
      >
        {children}
      </Container>
    </Box>
  );
}
