import { useCallback, useEffect, useState } from 'react';
import {
  getKeycloak,
  getKeycloakToken,
  getKeycloakUsername,
  initKeycloak,
  loginWithKeycloak,
  logoutKeycloak,
} from '../auth/keycloak';

export interface KeycloakAuthState {
  status: 'loading' | 'anonymous' | 'authenticated' | 'error';
  username: string | null;
  error: string | null;
  login: () => void;
  logout: () => void;
  getToken: () => Promise<string>;
}

/** Инициализирует Keycloak, отдаёт состояние входа и методы login/logout/getToken. */
export function useKeycloakAuth(): KeycloakAuthState {
  const [status, setStatus] = useState<KeycloakAuthState['status']>('loading');
  const [username, setUsername] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    initKeycloak()
      .then((authenticated) => {
        if (!active) return;
        setStatus(authenticated ? 'authenticated' : 'anonymous');
        setUsername(authenticated ? getKeycloakUsername(getKeycloak()) : null);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setStatus('error');
        setError(
          reason instanceof Error
            ? reason.message
            : 'Не удалось подключиться к Keycloak. Проверьте корпоративную сеть.',
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(() => {
    void loginWithKeycloak();
  }, []);
  const logout = useCallback(() => {
    void logoutKeycloak();
  }, []);
  const getToken = useCallback(() => getKeycloakToken(), []);

  return { status, username, error, login, logout, getToken };
}
