import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  ADMIN_WEB_URL: z.string().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ADMIN_SECRET: z.string().min(16, 'JWT_ADMIN_SECRET must be at least 16 characters'),
  JWT_CLIENT_SECRET: z.string().min(16, 'JWT_CLIENT_SECRET must be at least 16 characters'),
  JWT_ADMIN_EXPIRES_IN: z.string().default('12h'),
  JWT_CLIENT_EXPIRES_IN: z.string().default('30d'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_IMAGE_SIZE_MB: z.coerce.number().positive().default(10),
  MAX_AUDIO_SIZE_MB: z.coerce.number().positive().default(30),
});

function loadEnv() {
  if (process.env.NODE_ENV === 'test') {
    process.env.DATABASE_URL ||= 'postgresql://test:test@localhost:5432/huu_nhan_panel_test';
    process.env.JWT_ADMIN_SECRET ||= 'test_admin_secret_key_for_vitest_only_123456';
    process.env.JWT_CLIENT_SECRET ||= 'test_client_secret_key_for_vitest_only_123456';
  }
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('[ENV ERROR] Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  return parsed.data;
}

export const env = loadEnv();

export const corsOriginList = env.CORS_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const uploadDirAbsolute = path.resolve(process.cwd(), env.UPLOAD_DIR);
