import { z } from 'zod';

const positiveInt = (defaultValue: number) =>
  z.coerce.number().int().positive().default(defaultValue);

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const commaSeparatedList = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: positiveInt(3001),
    /** Set by the Lambda runtime: the IAM invoke permission authorizes the caller. */
    AWS_LAMBDA_FUNCTION_NAME: optionalString,
    /** Shared secret the backend sends in `x-internal-api-key` (required outside Lambda). */
    INTERNAL_API_KEY: optionalString.pipe(z.string().min(32).optional()),

    /** mincome-backend base URL, without `/api/v1`. */
    BACKEND_API_URL: z.url(),
    BACKEND_TIMEOUT_MS: positiveInt(8_000),

    COGNITO_USER_POOL_ID: z.string().min(1),
    /** App client ids accepted as the access token's `client_id`, comma separated. */
    COGNITO_CLIENT_IDS: commaSeparatedList,
    /** Deprecated single client id, still accepted. */
    COGNITO_CLIENT_ID: optionalString,

    OPENAI_API_KEY: z.string().min(1),
    OPENAI_MODEL: z.string().min(1).default('gpt-6-luna'),
    /** Any OpenAI-compatible API (e.g. Gemini); empty uses OpenAI. */
    OPENAI_BASE_URL: optionalString.pipe(z.url().optional()),
    /** Only sent when set: OpenAI does not document it for gpt-6-luna. */
    OPENAI_TEMPERATURE: optionalString.pipe(
      z.coerce.number<string>().min(0).max(2).optional(),
    ),
    OPENAI_MAX_OUTPUT_TOKENS: positiveInt(800),
    OPENAI_TIMEOUT_MS: positiveInt(10_000),

    /** Whole `/v1/chat` budget; the backend gives up at 25 s. */
    CHAT_TIMEOUT_MS: positiveInt(22_000),
    /** Trims the tool output sent to the second model call (risk R6). */
    CHAT_MAX_TOOL_OUTPUT_CHARS: positiveInt(12_000),
    /** Time zone used when the request does not send `timeZone`/`today`. */
    APP_TIME_ZONE: z.string().min(1).default('America/Mexico_City'),
  })
  .transform(({ COGNITO_CLIENT_ID, COGNITO_CLIENT_IDS, ...env }) => ({
    ...env,
    COGNITO_CLIENT_IDS: [
      ...new Set([
        ...COGNITO_CLIENT_IDS,
        ...(COGNITO_CLIENT_ID ? [COGNITO_CLIENT_ID] : []),
      ]),
    ],
  }))
  .refine((env) => env.COGNITO_CLIENT_IDS.length > 0, {
    path: ['COGNITO_CLIENT_IDS'],
    message: 'Set COGNITO_CLIENT_IDS (or COGNITO_CLIENT_ID)',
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
