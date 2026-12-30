import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import './zod-messages.js';

/** The message of the first issue `schema` reports for `input`. */
function messageOf(schema: z.ZodType, input: unknown): string | undefined {
  const result = schema.safeParse(input);
  if (result.success) throw new Error('expected a validation error');
  return result.error.issues[0]?.message;
}

describe('plain-English zod messages', () => {
  it('asks for missing values, numbers and whole numbers', () => {
    expect(messageOf(z.object({ name: z.string() }), {})).toBe('This field is required');
    expect(messageOf(z.string(), null)).toBe('This field is required');
    expect(messageOf(z.coerce.number(), 'abc')).toBe('Enter a number');
    expect(messageOf(z.number().int(), 1.5)).toBe('Use a whole number');
    expect(messageOf(z.number().multipleOf(1), 1.5)).toBe('Use a whole number');
  });

  it("keeps zod's wording for other type mismatches", () => {
    expect(messageOf(z.string(), 42)).toMatch(/expected string/);
  });

  it('words length and size limits', () => {
    expect(messageOf(z.string().min(1), '')).toBe('This field is required');
    expect(messageOf(z.string().min(3), 'ab')).toBe('Must be at least 3 characters');
    expect(messageOf(z.string().max(5), 'too long')).toBe('Must be 5 characters or fewer');
    expect(messageOf(z.array(z.string()).min(2), ['a'])).toBe('Add at least 2');
    expect(messageOf(z.array(z.string()).max(1), ['a', 'b'])).toBe('Add no more than 1');
    expect(messageOf(z.number().min(18), 4)).toBe('Must be 18 or more');
    expect(messageOf(z.number().max(100), 101)).toBe('Must be 100 or less');
  });

  it('asks to choose one of the allowed values', () => {
    expect(messageOf(z.enum(['DM', 'COMMENT']), 'POST')).toBe('Choose an option');
  });

  it('leaves other checks to zod and never overrides a schema message', () => {
    expect(messageOf(z.string().regex(/^\d+$/), 'abc')).toMatch(/pattern/);
    expect(messageOf(z.string().min(3, 'Too short'), 'a')).toBe('Too short');
  });
});
