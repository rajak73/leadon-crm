// Zod 4 changed the wording of its built-in error messages ("Required" became "Invalid input:
// expected string, received undefined", and so on). Those messages reach users through the API's
// 422 `details` and the web forms, so this error map keeps the zod 3 wording. Messages set in the
// schemas themselves still take precedence; this only fills in the defaults.

import { z } from 'zod';

type RawIssue = z.core.$ZodRawIssue;

/** zod 3's names for the types it received (e.g. "nan", "null", "array"). */
function receivedType(input: unknown): string {
  switch (typeof input) {
    case 'number':
      return Number.isNaN(input) ? 'nan' : 'number';
    case 'object':
      if (input === null) return 'null';
      if (Array.isArray(input)) return 'array';
      if (input instanceof Date) return 'date';
      if (input instanceof Map) return 'map';
      if (input instanceof Set) return 'set';
      if (typeof (input as { then?: unknown }).then === 'function') return 'promise';
      return 'object';
    default:
      return typeof input;
  }
}

/** zod 3's joinValues: strings quoted with single quotes. */
const joinValues = (values: readonly unknown[], separator = ' | ') =>
  values.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(separator);

/** zod 4 expected-type names that zod 3 spelled differently. */
const EXPECTED: Record<string, string> = { int: 'integer', record: 'object', tuple: 'array' };

/** zod 4 string formats that zod 3 reported under another name. */
const FORMAT: Record<string, string> = {
  guid: 'uuid',
  uuidv4: 'uuid',
  uuidv6: 'uuid',
  uuidv7: 'uuid',
  ipv4: 'ip',
  ipv6: 'ip',
  cidrv4: 'cidr',
  cidrv6: 'cidr',
};

const schemaType = (issue: RawIssue): string | undefined =>
  (issue.inst as { _zod?: { def?: { type?: string } } } | undefined)?._zod?.def?.type;

function tooSmall(issue: Extract<RawIssue, { code: 'too_small' }>): string {
  const { origin, minimum, inclusive, exact } = issue;
  switch (origin) {
    case 'array':
      return `Array must contain ${exact ? 'exactly' : inclusive ? 'at least' : 'more than'} ${minimum} element(s)`;
    case 'string':
      return `String must contain ${exact ? 'exactly' : inclusive ? 'at least' : 'over'} ${minimum} character(s)`;
    case 'number':
    case 'int':
    case 'bigint':
      return `Number must be ${exact ? 'exactly equal to ' : inclusive ? 'greater than or equal to ' : 'greater than '}${minimum}`;
    case 'date':
      return `Date must be ${exact ? 'exactly equal to ' : inclusive ? 'greater than or equal to ' : 'greater than '}${new Date(Number(minimum))}`;
    default:
      return 'Invalid input';
  }
}

function tooBig(issue: Extract<RawIssue, { code: 'too_big' }>): string {
  const { origin, maximum, inclusive, exact } = issue;
  switch (origin) {
    case 'array':
      return `Array must contain ${exact ? 'exactly' : inclusive ? 'at most' : 'less than'} ${maximum} element(s)`;
    case 'string':
      return `String must contain ${exact ? 'exactly' : inclusive ? 'at most' : 'under'} ${maximum} character(s)`;
    case 'number':
    case 'int':
    case 'bigint':
      return `Number must be ${exact ? 'exactly' : inclusive ? 'less than or equal to' : 'less than'} ${maximum}`;
    case 'date':
      return `Date must be ${exact ? 'exactly' : inclusive ? 'smaller than or equal to' : 'smaller than'} ${new Date(Number(maximum))}`;
    default:
      return 'Invalid input';
  }
}

/** Error map that reproduces zod 3's default English messages. */
export const zodV3Messages: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type': {
      if (issue.expected === 'date' && issue.input instanceof Date) return 'Invalid date';
      if (issue.input === undefined) return 'Required';
      const received =
        issue.expected === 'int' && typeof issue.input === 'number'
          ? 'float'
          : receivedType(issue.input);
      return `Expected ${EXPECTED[issue.expected] ?? issue.expected}, received ${received}`;
    }
    case 'invalid_value':
      if (schemaType(issue) === 'literal')
        return `Invalid literal value, expected ${JSON.stringify(issue.values[0])}`;
      if (typeof issue.input !== 'string' && schemaType(issue) === 'enum')
        return `Expected ${joinValues(issue.values)}, received ${receivedType(issue.input)}`;
      return `Invalid enum value. Expected ${joinValues(issue.values)}, received '${String(issue.input)}'`;
    case 'too_small':
      return tooSmall(issue);
    case 'too_big':
      return tooBig(issue);
    case 'invalid_format':
      switch (issue.format) {
        case 'regex':
          return 'Invalid';
        case 'starts_with':
          return `Invalid input: must start with "${(issue as { prefix?: string }).prefix}"`;
        case 'ends_with':
          return `Invalid input: must end with "${(issue as { suffix?: string }).suffix}"`;
        case 'includes':
          return `Invalid input: must include "${(issue as { includes?: string }).includes}"`;
        default:
          return `Invalid ${FORMAT[issue.format] ?? issue.format}`;
      }
    case 'not_multiple_of':
      return `Number must be a multiple of ${issue.divisor}`;
    case 'unrecognized_keys':
      return `Unrecognized key(s) in object: ${joinValues(issue.keys, ', ')}`;
    case 'invalid_union':
      if ('options' in issue && Array.isArray(issue.options) && issue.options.length > 0)
        return `Invalid discriminator value. Expected ${joinValues(issue.options)}`;
      return 'Invalid input';
    default:
      return 'Invalid input';
  }
};

z.config({ customError: zodV3Messages });
