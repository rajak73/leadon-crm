import { describe, expect, it } from 'vitest';
import { ERROR_STATUS, ErrorCode } from './errors.js';

describe('error codes', () => {
  it('maps every code to an HTTP error status', () => {
    expect(Object.keys(ERROR_STATUS).sort()).toEqual(Object.values(ErrorCode).sort());
    for (const status of Object.values(ERROR_STATUS)) {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(600);
    }
  });

  it('uses the statuses clients rely on', () => {
    expect(ERROR_STATUS.VALIDATION_ERROR).toBe(422);
    expect(ERROR_STATUS.UNAUTHORIZED).toBe(401);
    expect(ERROR_STATUS.INVALID_TRANSITION).toBe(409);
    expect(ERROR_STATUS.RATE_LIMITED).toBe(429);
  });
});
