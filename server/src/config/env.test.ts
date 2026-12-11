import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from './env.js';

const STRONG = 'a-very-long-random-secret-for-signing-access-tokens-1234';
const DB = 'postgresql://app:pw@db.example.com:5432/leados';

/** loadEnv() exits the process on bad config; turn that into a throw we can assert on. */
function exitsWith(source: NodeJS.ProcessEnv): string {
  const errors: string[] = [];
  vi.spyOn(console, 'error').mockImplementation((msg: string) => void errors.push(msg));
  vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    throw new Error(`exit ${code}`);
  }) as never);
  expect(() => loadEnv(source)).toThrow('exit 1');
  return errors.join('\n');
}

afterEach(() => vi.restoreAllMocks());

describe('loadEnv fails closed', () => {
  it('treats an unset NODE_ENV as production and refuses the built-in JWT secret', () => {
    expect(exitsWith({ DATABASE_URL: DB })).toMatch(/JWT_SECRET.*NODE_ENV is not set/s);
  });

  it('refuses a short JWT secret when NODE_ENV is unset', () => {
    expect(exitsWith({ DATABASE_URL: DB, JWT_SECRET: 'short' })).toMatch(/JWT_SECRET/);
  });

  it('requires DATABASE_URL when NODE_ENV is unset', () => {
    expect(exitsWith({ JWT_SECRET: STRONG })).toMatch(/DATABASE_URL/);
  });

  it('runs with production settings when NODE_ENV is unset but secrets are provided', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const env = loadEnv({ DATABASE_URL: DB, JWT_SECRET: STRONG });
    expect(env.NODE_ENV).toBe('production');
    expect(env.INSTAGRAM_TEST_MODE).toBe(false);
  });

  it('still refuses the built-in secret in explicit production', () => {
    expect(
      exitsWith({
        NODE_ENV: 'production',
        DATABASE_URL: DB,
        JWT_SECRET: 'dev-only-insecure-jwt-secret-change-me-please',
      }),
    ).toMatch(/JWT_SECRET/);
  });

  it('keeps the development conveniences only when NODE_ENV=development is explicit', () => {
    const env = loadEnv({ NODE_ENV: 'development' });
    expect(env.JWT_SECRET.length).toBeGreaterThan(0);
    expect(env.INSTAGRAM_TEST_MODE).toBe(true);
  });
});
