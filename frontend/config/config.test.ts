import { afterEach, describe, expect, it, vi } from 'vitest';
import Config from './config';

describe('Config.apiServer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('defaults to the local Laravel API', () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', '');
    expect(Config.apiServer).toBe('http://localhost:8000/api/v1');
  });

  it('uses NEXT_PUBLIC_API_URL without trailing slash', () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://telisik.example.com/api/v1/');
    expect(Config.apiServer).toBe('https://telisik.example.com/api/v1');
  });
});
