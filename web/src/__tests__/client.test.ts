import { describe, expect, it } from 'vitest';
import {
  ApiError,
  parseApiErrorPayload,
  resolveApiBaseUrl,
} from '../api/client';

describe('api client helpers', () => {
  it('resolveApiBaseUrl принимает пустое значение и относительный путь', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('');
    expect(resolveApiBaseUrl('')).toBe('');
    expect(resolveApiBaseUrl('  /prefix/  ')).toBe('/prefix');
    expect(resolveApiBaseUrl('/api')).toBe('/api');
  });

  it('resolveApiBaseUrl отклоняет абсолютные и протокол-относительные URL', () => {
    expect(() => resolveApiBaseUrl('https://api.example.com')).toThrow(ApiError);
    expect(() => resolveApiBaseUrl('//api.example.com')).toThrow(/относительным/);
    try {
      resolveApiBaseUrl('http://127.0.0.1:3000');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('CONFIG_ERROR');
    }
  });

  it('parseApiErrorPayload разбирает конверт сервера и даёт fallback', () => {
    const serverError = parseApiErrorPayload(
      404,
      JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Задача не найдена' } }),
    );
    expect(serverError).toBeInstanceOf(ApiError);
    expect(serverError.status).toBe(404);
    expect(serverError.code).toBe('NOT_FOUND');
    expect(serverError.message).toBe('Задача не найдена');

    const fallback = parseApiErrorPayload(502, '<html>bad gateway</html>');
    expect(fallback.code).toBe('HTTP_ERROR');
    expect(fallback.message).toContain('Попробуйте ещё раз');
  });
});
