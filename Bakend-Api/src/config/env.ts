import 'dotenv/config';
import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');
const bool = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PUBLIC_URL: z.string().default('http://localhost:4000'),
  APP_PUBLIC_URL: z.string().default('researchbag://'),
  WEB_PUBLIC_URL: z.string().default('http://localhost:8081'),
  ADMIN_PUBLIC_URL: z.string().default('http://localhost:3001'),
  CORS_ORIGINS: z.string().default('http://localhost:8081,http://localhost:3001'),
  LOG_LEVEL: z.string().default('info'),
  TRUST_PROXY: bool,

  DATABASE_URL: z.string().default(''),
  DATABASE_SSL: bool,
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),

  SUPABASE_URL: z.string().default(''),
  SUPABASE_ANON_KEY: z.string().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().default(''),
  SUPABASE_JWT_SECRET: z.string().default(''),

  ACCESS_TOKEN_SECRET: secret,
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TOKEN_SECRET: secret,
  REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(2592000),
  EMAIL_VERIFICATION_SECRET: secret,
  EMAIL_VERIFICATION_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  PASSWORD_RESET_SECRET: secret,
  PASSWORD_RESET_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
  INVITATION_TOKEN_SECRET: secret,
  INVITATION_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  FILE_URL_SIGNING_SECRET: secret,
  FILE_URL_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  UPLOAD_URL_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  GOOGLE_STATE_SECRET: secret,
  INTERNAL_SERVICE_TOKEN_AUTH: secret,
  INTERNAL_SERVICE_TOKEN_RESEARCH: secret,
  INTERNAL_SERVICE_TOKEN_FILES: secret,
  INTERNAL_SERVICE_TOKEN_LABS: secret,
  INTERNAL_SERVICE_TOKEN_NOTIFICATIONS: secret,
  INTERNAL_SERVICE_TOKEN_MODERATION: secret,
  INTERNAL_SERVICE_TOKEN_ADMIN: secret,
  AUDIT_LOG_SECRET: secret,
  PRIVACY_HASH_SECRET: secret,
  DATA_ENCRYPTION_KEY: secret,

  GOOGLE_OAUTH_ENABLED: bool,
  GOOGLE_WEB_CLIENT_ID: z.string().default(''),
  GOOGLE_ANDROID_CLIENT_ID: z.string().default(''),
  GOOGLE_IOS_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),

  STORAGE_DRIVER: z.enum(['r2', 'local']).default('r2'),
  R2_ACCOUNT_ID: z.string().default(''),
  R2_ACCESS_KEY_ID: z.string().default(''),
  R2_SECRET_ACCESS_KEY: z.string().default(''),
  R2_ENDPOINT: z.string().default(''),
  R2_BUCKET_DRAFTS: z.string().default('bagbox-drafts'),
  R2_BUCKET_PUBLISHED: z.string().default('published'),
  R2_BUCKET_LABS: z.string().default('labs-documents'),
  LOCAL_STORAGE_DIR: z.string().default('./storage'),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(52428800),
  MAX_AVATAR_BYTES: z.coerce.number().int().positive().default(5242880),

  EMAIL_DRIVER: z.enum(['resend', 'log']).default('log'),
  RESEND_API_KEY: z.string().default(''),
  EMAIL_FROM: z.string().default('ResearchBag <no-reply@researchbag.example>'),

  EXPO_PUSH_ENABLED: bool,
  EXPO_ACCESS_TOKEN: z.string().default(''),

  REDIS_URL: z.string().default('redis://localhost:6379'),
  JOBS_DRIVER: z.enum(['inline', 'bullmq']).default('inline'),

  CLAMAV_ENABLED: bool,
  CLAMAV_HOST: z.string().default('localhost'),
  CLAMAV_PORT: z.coerce.number().int().positive().default(3310),

  LABS_OPENALEX_ENABLED: bool.default('true' as never),
  LABS_OPENALEX_MAILTO: z.string().default(''),
  LABS_WORLD_BANK_ENABLED: bool.default('true' as never),
  LABS_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  LABS_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(21600),

  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_WINDOW: z.string().default('1 minute'),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW: z.string().default('1 minute'),
  INVITATIONS_PER_USER_PER_DAY: z.coerce.number().int().positive().default(30),

  BOOTSTRAP_ADMIN_EMAIL: z.string().default(''),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().default(''),
});

export const SECRET_KEYS = [
  'ACCESS_TOKEN_SECRET',
  'REFRESH_TOKEN_SECRET',
  'EMAIL_VERIFICATION_SECRET',
  'PASSWORD_RESET_SECRET',
  'INVITATION_TOKEN_SECRET',
  'FILE_URL_SIGNING_SECRET',
  'GOOGLE_STATE_SECRET',
  'INTERNAL_SERVICE_TOKEN_AUTH',
  'INTERNAL_SERVICE_TOKEN_RESEARCH',
  'INTERNAL_SERVICE_TOKEN_FILES',
  'INTERNAL_SERVICE_TOKEN_LABS',
  'INTERNAL_SERVICE_TOKEN_NOTIFICATIONS',
  'INTERNAL_SERVICE_TOKEN_MODERATION',
  'INTERNAL_SERVICE_TOKEN_ADMIN',
  'AUDIT_LOG_SECRET',
  'PRIVACY_HASH_SECRET',
  'DATA_ENCRYPTION_KEY',
] as const;

export type Env = z.infer<typeof schema>;

function developmentSecret(name: string) {
  return `development-only-${name.toLowerCase().replaceAll('_', '-')}-secret-value`;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const input: NodeJS.ProcessEnv = { ...source };
  const nodeEnv = input.NODE_ENV ?? 'development';

  if (nodeEnv !== 'production') {
    for (const key of SECRET_KEYS) {
      if (!input[key]) input[key] = developmentSecret(key);
    }
  }

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Invalid environment configuration. Check Bakend-Api/.env.example.\n${issues}`);
  }

  const env = parsed.data;
  const seen = new Map<string, string>();
  for (const key of SECRET_KEYS) {
    const value = env[key];
    if (nodeEnv === 'production' && value.startsWith('replace-with-')) {
      throw new Error(`${key} still contains the placeholder from .env.example.`);
    }
    const previous = seen.get(value);
    if (previous) {
      throw new Error(`${key} must be different from ${previous}. Use a separate secret for each purpose.`);
    }
    seen.set(value, key);
  }

  if (nodeEnv === 'production') {
    if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required in production.');
    if (env.STORAGE_DRIVER === 'local') throw new Error('STORAGE_DRIVER=local is only allowed outside production.');
    if (env.EMAIL_DRIVER === 'log') throw new Error('EMAIL_DRIVER=log is only allowed outside production.');
    if (env.STORAGE_DRIVER === 'r2' && (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_ENDPOINT)) {
      throw new Error('R2 credentials and endpoint are required when STORAGE_DRIVER=r2.');
    }
  }

  return env;
}
