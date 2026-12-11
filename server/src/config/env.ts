import os from 'node:os';
import { z } from 'zod';

const DEV_JWT_SECRET = 'dev-only-insecure-jwt-secret-change-me-please';
const DEV_DATABASE_URL = 'postgresql://localhost:5432/leados_v2';

/**
 * Parses "true"/"false"/"1"/"0"/"yes"/"no" properly (z.coerce.boolean() treats "false" as true).
 * Undefined when unset so the default can depend on other values.
 */
const optionalBooleanFlag = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (v === undefined || v.trim() === '') return undefined;
    const s = v.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(s)) return true;
    if (['false', '0', 'no', 'off'].includes(s)) return false;
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected true or false' });
    return z.NEVER;
  });

const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalString = () => z.preprocess(emptyToUndefined, z.string().trim().optional());

const schema = z.object({
  // No default: an unset NODE_ENV is treated as production (see loadEnv), so a host that forgets
  // it gets the safe settings, not the development ones.
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).optional(),
  ),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must be a postgresql:// connection string')
      .default(DEV_DATABASE_URL),
  ),
  // Direct (non-pooled) connection for migrations, e.g. Neon's host without "-pooler".
  DATABASE_DIRECT_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^postgres(ql)?:\/\//, 'DATABASE_DIRECT_URL must be a postgresql:// connection string')
      .optional(),
  ),
  JWT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  APP_ORIGIN: z.string().url().default('http://localhost:5173'),
  // AI provider (lead scoring + Instagram replies). See modules/ai/ai.provider.ts.
  AI_PROVIDER: z.preprocess(
    (v) => (typeof v === 'string' ? emptyToUndefined(v.trim().toLowerCase()) : v),
    z.enum(['gemini', 'groq', 'openai']).optional(),
  ),
  AI_MODEL: optionalString(),
  GEMINI_API_KEY: optionalString(),
  GROQ_API_KEY: optionalString(),
  OPENAI_API_KEY: optionalString(),
  OPENAI_MODEL: optionalString(), // legacy alias for AI_MODEL when the provider is openai
  // Instagram
  INSTAGRAM_GRAPH_VERSION: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^v\d+\.\d+$/, 'Expected a version like v23.0')
      .default('v23.0'),
  ),
  INSTAGRAM_TEST_MODE: optionalBooleanFlag,
  META_APP_SECRET: optionalString(),
  META_WEBHOOK_VERIFY_TOKEN: optionalString(),
  // Names used by the previous LeadOS deployment; accepted so existing hosting settings keep working.
  INSTAGRAM_APP_SECRET: optionalString(),
  INSTAGRAM_WEBHOOK_VERIFY_TOKEN: optionalString(),
  // "Connect with Instagram" (Instagram API with Instagram login). The redirect URI defaults to
  // PUBLIC_URL/api/instagram/oauth/callback; set it to keep a URI already registered with Meta.
  INSTAGRAM_APP_ID: optionalString(),
  INSTAGRAM_OAUTH_REDIRECT_URI: z.preprocess(emptyToUndefined, z.string().url().optional()),
  // Long-lived Instagram token. When set, the account connects itself on start-up.
  INSTAGRAM_ACCESS_TOKEN: optionalString(),
  PUBLIC_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  ENCRYPTION_KEY: z.preprocess(
    emptyToUndefined,
    z.string().min(32, 'ENCRYPTION_KEY must be at least 32 characters').optional(),
  ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
  BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
  // true/false, or the number of proxy hops in front of the app (e.g. 2 when a CDN proxies to
  // a load balancer). Used so rate limiting sees the real client IP.
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v, ctx): boolean | number => {
      if (v === undefined || v.trim() === '') return false;
      const s = v.trim().toLowerCase();
      if (/^\d+$/.test(s)) return Number(s);
      if (['true', 'yes', 'on'].includes(s)) return true;
      if (['false', 'no', 'off'].includes(s)) return false;
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Expected true, false or a number' });
      return z.NEVER;
    }),
  WEB_DIST_DIR: z.preprocess(emptyToUndefined, z.string().optional()),
  SEED_ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  SEED_ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(8).optional()),
});

export type Env = Omit<
  z.infer<typeof schema>,
  'INSTAGRAM_TEST_MODE' | 'NODE_ENV' | 'JWT_SECRET'
> & {
  NODE_ENV: 'development' | 'test' | 'production';
  JWT_SECRET: string;
  LOG_LEVEL: string;
  DATABASE_URL: string;
  /** Always set: falls back to DATABASE_URL. */
  DATABASE_DIRECT_URL: string;
  /** Sandbox Instagram adapter + simulate endpoint. Default: on in development only. */
  INSTAGRAM_TEST_MODE: boolean;
};

/**
 * Prisma (unlike psql/libpq) doesn't default the user name, so `postgresql://localhost/db`
 * fails. Fill in $PGUSER or the OS user when the URL has none, as psql would.
 */
export function withDefaultUser(url: string): string {
  try {
    const u = new URL(url);
    if (u.username) return url;
    u.username = encodeURIComponent(process.env.PGUSER || os.userInfo().username);
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * The development conveniences (a built-in JWT secret, unsigned Instagram webhooks, the Instagram
 * sandbox) are only ever enabled when NODE_ENV is explicitly `development` or `test`. A host that
 * forgets NODE_ENV runs with production rules: it must provide JWT_SECRET and DATABASE_URL, cookies
 * are Secure, and webhooks must be signed. Failing closed here is what stops a misconfigured
 * deployment from signing sessions with a secret that is published in this repository.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const fail = (message: string): never => {
    console.error(message);
    process.exit(1);
  };
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    return fail(`Invalid environment configuration:\n${problems}`);
  }
  const raw = parsed.data;
  const nodeEnvSet = raw.NODE_ENV !== undefined;
  const nodeEnv = raw.NODE_ENV ?? 'production';
  const relaxed = nodeEnv === 'development' || nodeEnv === 'test';
  const unsetHint = nodeEnvSet
    ? ''
    : ' NODE_ENV is not set, so production rules apply; set NODE_ENV=development for local development.';

  let jwtSecret = raw.JWT_SECRET;
  if (!jwtSecret && relaxed) jwtSecret = DEV_JWT_SECRET;
  if (!relaxed && (!jwtSecret || jwtSecret === DEV_JWT_SECRET || jwtSecret.length < 32)) {
    return fail(
      `JWT_SECRET must be set to a random value of at least 32 characters in production.${unsetHint}`,
    );
  }
  if (!relaxed && !source.DATABASE_URL?.trim()) {
    return fail(
      `DATABASE_URL must be set in production (a postgresql:// connection string).${unsetHint}`,
    );
  }
  if (!nodeEnvSet) {
    console.warn('NODE_ENV is not set; running with production settings.');
  }
  // prisma/schema.prisma references DATABASE_DIRECT_URL, so it must exist for the Prisma CLI.
  const databaseUrl = withDefaultUser(raw.DATABASE_URL);
  const directUrl = withDefaultUser(raw.DATABASE_DIRECT_URL ?? raw.DATABASE_URL);
  if (source === process.env) process.env.DATABASE_DIRECT_URL = directUrl;
  return {
    ...raw,
    NODE_ENV: nodeEnv,
    JWT_SECRET: jwtSecret as string,
    DATABASE_URL: databaseUrl,
    DATABASE_DIRECT_URL: directUrl,
    LOG_LEVEL: raw.LOG_LEVEL ?? (nodeEnv === 'test' ? 'silent' : 'info'),
    INSTAGRAM_TEST_MODE: raw.INSTAGRAM_TEST_MODE ?? nodeEnv === 'development',
    PUBLIC_URL: raw.PUBLIC_URL?.replace(/\/+$/, ''),
    META_APP_SECRET: raw.META_APP_SECRET ?? raw.INSTAGRAM_APP_SECRET,
    META_WEBHOOK_VERIFY_TOKEN: raw.META_WEBHOOK_VERIFY_TOKEN ?? raw.INSTAGRAM_WEBHOOK_VERIFY_TOKEN,
  };
}

export const env: Env = loadEnv();
export const isProduction = env.NODE_ENV === 'production';
/** True only when NODE_ENV is explicitly development or test. */
export const isRelaxedEnv = env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
