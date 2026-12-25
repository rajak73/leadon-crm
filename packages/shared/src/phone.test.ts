import { describe, expect, it } from 'vitest';
import { phoneDigits, phoneKey } from './phone.js';

describe('phone helpers', () => {
  it('adds +91 to numbers written without a country code', () => {
    expect(phoneDigits('98450 12345')).toBe('919845012345');
    expect(phoneDigits('098450-12345')).toBe('919845012345');
    expect(phoneDigits('+91 98450 12345')).toBe('919845012345');
    expect(phoneDigits('+1 (415) 555-0100')).toBe('14155550100');
    expect(phoneDigits('0044 20 7946 0958')).toBe('442079460958');
    expect(phoneDigits('123')).toBeNull();
  });

  it('matches numbers on their last 10 digits', () => {
    expect(phoneKey('+91 98450 12345')).toBe(phoneKey('098450 12345'));
    expect(phoneKey('12')).toBeNull();
  });
});
