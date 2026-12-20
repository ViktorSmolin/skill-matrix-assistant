import Keycloak from 'keycloak-js';
import { DEFAULT_HASH } from '../routing';

const DEFAULT_KEYCLOAK_URL = 'https://keycloak-keycloak.apps.ocpp.sib.evraz.com/auth';
const DEFAULT_KEYCLOAK_REALM = 'saml';
const DEFAULT_KEYCLOAK_CLIENT_ID = 'evraz-11641-prod';
const RETURN_HASH_KEY = 'sma:return-hash';

let keycloakInstance: Keycloak | null = null;
let initPromise: Promise<boolean> | null = null;

function getKeycloakConfig(): { url: string; realm: string; clientId: string } {
  return {
    url: import.meta.env.VITE_KEYCLOAK_URL?.trim() || DEFAULT_KEYCLOAK_URL,
    realm: import.meta.env.VITE_KEYCLOAK_REALM?.trim() || DEFAULT_KEYCLOAK_REALM,
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID?.trim() || DEFAULT_KEYCLOAK_CLIENT_ID,
  };
}

function resolveRedirectUri(): string {
  return import.meta.env.VITE_KEYCLOAK_REDIRECT_URI?.trim() || `${window.location.origin}${window.location.pathname}`;
}

/** Возвращает единственный экземпляр Keycloak для вкладки. */
export function getKeycloak(): Keycloak {
  if (!keycloakInstance) {
    keycloakInstance = new Keycloak(getKeycloakConfig());
  }
  return keycloakInstance;
}

/** Инициализирует Keycloak и обрабатывает возврат с code/state, не форсируя вход. */
export function initKeycloak(): Promise<boolean> {
  if (!initPromise) {
    const keycloak = getKeycloak();
    initPromise = keycloak
      .init({
        pkceMethod: 'S256',
        responseMode: 'query',
        checkLoginIframe: false,
      })
      .then((authenticated) => {
        if (authenticated) {
          const returnHash = sessionStorage.getItem(RETURN_HASH_KEY);
          const currentHash = window.location.hash;
          if (returnHash) {
            sessionStorage.removeItem(RETURN_HASH_KEY);
            window.location.hash = returnHash;
          } else if (
            !currentHash ||
            /(?:^|[?&#])(?:code|state|error|session_state)=/.test(currentHash)
          ) {
            window.location.hash = DEFAULT_HASH;
          }
        }
        return authenticated;
      });
  }
  return initPromise;
}

/** Запускает вход через Keycloak (Authorization Code + PKCE) с возвратом на текущий экран. */
export function loginWithKeycloak(): Promise<void> {
  if (window.location.hash) {
    sessionStorage.setItem(RETURN_HASH_KEY, window.location.hash);
  }
  return getKeycloak().login({ redirectUri: resolveRedirectUri() });
}

/** Выходит из Keycloak и возвращает на приложение. */
export function logoutKeycloak(): Promise<void> {
  return getKeycloak().logout({ redirectUri: resolveRedirectUri() });
}

/** Возвращает логин пользователя из токена Keycloak. */
export function getKeycloakUsername(keycloak: Keycloak): string | null {
  const parsed = keycloak.tokenParsed as Record<string, unknown> | undefined;
  for (const field of ['preferred_username', 'name', 'email']) {
    const value = parsed?.[field];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

/** Обновляет токен при необходимости и возвращает актуальный access token. */
export async function getKeycloakToken(): Promise<string> {
  const keycloak = getKeycloak();
  if (!keycloak.authenticated) {
    throw new Error('Требуется вход через Keycloak.');
  }
  try {
    await keycloak.updateToken(30);
  } catch {
    throw new Error('Сессия Keycloak истекла. Войдите снова.');
  }
  if (!keycloak.token) {
    throw new Error('Keycloak не вернул токен. Войдите снова.');
  }
  return keycloak.token;
}
