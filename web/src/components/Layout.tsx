import AssignmentIcon from '@mui/icons-material/Assignment';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import SyncIcon from '@mui/icons-material/Sync';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { AppBar, Box, Button, Container, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import type { ChangeEvent, ReactNode } from 'react';
import type { KeycloakAuthState } from '../hooks/useKeycloakAuth';
import type { Route } from '../routing';
import type { ThemeMode } from '../theme';

interface LayoutProps {
  route: Route;
  mode: ThemeMode;
  onToggleMode: () => void;
  auth: KeycloakAuthState;
  syncing: boolean;
  onSync: () => void;
  matrixUploading: boolean;
  onMatrixFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  notices: ReactNode;
  children: ReactNode;
}

/** Оболочка приложения: шапка, навигация, авторизация, управление матрицей и основная область. */
export function Layout({
  route,
  mode,
  onToggleMode,
  auth,
  syncing,
  onSync,
  matrixUploading,
  onMatrixFileChange,
  notices,
  children,
}: LayoutProps) {
  const progressActive = route.name === 'progress' || route.name === 'competence';
  const matrixActive = route.name === 'matrix';
  const confirmedActive = route.name === 'confirmed';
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
              href="#/matrix"
              startIcon={<MenuBookIcon />}
              variant={matrixActive ? 'contained' : 'text'}
              color={matrixActive ? 'primary' : 'inherit'}
              aria-current={matrixActive ? 'page' : undefined}
            >
              Матрица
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
            <Button
              component="a"
              href="#/confirmed"
              startIcon={<CheckCircleOutlineIcon />}
              variant={confirmedActive ? 'contained' : 'text'}
              color={confirmedActive ? 'primary' : 'inherit'}
              aria-current={confirmedActive ? 'page' : undefined}
            >
              Защищённые
            </Button>
          </Box>

          {auth.status === 'authenticated' ? (
            <Button variant="text" color="inherit" startIcon={<LogoutIcon />} onClick={auth.logout}>
              Выйти{auth.username ? ` (${auth.username})` : ''}
            </Button>
          ) : auth.status === 'loading' ? (
            <Button variant="outlined" color="inherit" disabled>
              Проверяем вход…
            </Button>
          ) : (
            <Button variant="outlined" startIcon={<LoginIcon />} onClick={auth.login}>
              Войти через Keycloak
            </Button>
          )}

          <Box
            sx={{
              ml: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            {auth.status === 'authenticated' && (
              <Button
                variant="outlined"
                startIcon={<SyncIcon />}
                onClick={onSync}
                disabled={syncing}
              >
                {syncing ? 'Синхронизируем…' : 'Обновить из матрицы'}
              </Button>
            )}
            <Button
              variant="outlined"
              component="label"
              startIcon={<UploadFileIcon />}
              disabled={matrixUploading}
            >
              {matrixUploading ? 'Загружаем матрицу…' : 'Загрузить матрицу (.xlsx)'}
              <input
                hidden
                type="file"
                accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                aria-label="Файл Excel с матрицей компетенций"
                onChange={onMatrixFileChange}
              />
            </Button>
            <Tooltip title={mode === 'dark' ? 'Светлая тема' : 'Тёмная тема'}>
              <IconButton
                color="inherit"
                onClick={onToggleMode}
                aria-label={mode === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
              >
                {mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
              </IconButton>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>

      <Container
        component="main"
        id="main-content"
        maxWidth="lg"
        tabIndex={-1}
        sx={{ flex: 1, py: { xs: 2, sm: 3 }, width: '100%' }}
      >
        {notices}
        {children}
      </Container>
    </Box>
  );
}
