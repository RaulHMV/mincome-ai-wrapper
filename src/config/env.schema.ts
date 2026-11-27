import { z } from 'zod';

const positiveInt = (defaultValue: number) =>
  z.coerce.number().int().positive().default(defaultValue);

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: positiveInt(3001),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  BACKEND_API_URL: z.url(),
  BACKEND_TIMEOUT_MS: positiveInt(10_000),

  COGNITO_USER_POOL_ID: z.string().min(1),
  COGNITO_CLIENT_ID: z.string().min(1),
  COGNITO_PREMIUM_GROUP: z.string().min(1).default('premium'),

  OPENAI_API_KEY: z.string().min(1),
  OPENAI_MODEL: z.string().min(1).default('gpt-4.1-mini'),
  OPENAI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
  OPENAI_MAX_OUTPUT_TOKENS: positiveInt(800),
  OPENAI_TIMEOUT_MS: positiveInt(30_000),

  MCP_SERVER_URL: z.url().default('http://localhost:3001/mcp'),

  CHAT_HISTORY_LIMIT: z.coerce.number().int().min(0).default(10),
  CHAT_MAX_TOOL_CALLS: positiveInt(3),
  CHAT_MAX_TOOL_OUTPUT_CHARS: positiveInt(12_000),
  APP_TIME_ZONE: z.string().min(1).default('America/Mexico_City'),

  THROTTLE_TTL_MS: positiveInt(60_000),
  THROTTLE_LIMIT: positiveInt(20),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, unknown>): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }

  return result.data;
}
