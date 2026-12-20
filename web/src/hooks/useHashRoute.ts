import { useEffect, useState } from 'react';
import { DEFAULT_HASH, parseHashRoute, type Route } from '../routing';

/** Подписывается на hashchange и возвращает текущий разобранный маршрут. */
export function useHashRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash || DEFAULT_HASH);

  useEffect(() => {
    const handleChange = (): void => {
      setHash(window.location.hash || DEFAULT_HASH);
    };
    window.addEventListener('hashchange', handleChange);
    return () => window.removeEventListener('hashchange', handleChange);
  }, []);

  return parseHashRoute(hash);
}
