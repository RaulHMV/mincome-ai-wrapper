import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager';

type SecretReader = (secretId: string) => Promise<string | undefined>;

const readFromSecretsManager: SecretReader = async (secretId) => {
  const client = new SecretsManagerClient({});
  const { SecretString } = await client.send(
    new GetSecretValueCommand({ SecretId: secretId }),
  );
  return SecretString;
};

/**
 * In Lambda the OpenAI key is not in the function configuration: it is read
 * from Secrets Manager (`OPENAI_SECRET_ARN`, JSON with `OPENAI_API_KEY`) on
 * cold start, so rotating the key only needs new instances, not a redeploy.
 * The secret may also set `OPENAI_BASE_URL` and `OPENAI_MODEL` to use another
 * OpenAI-compatible provider such as Gemini.
 * An explicit `OPENAI_API_KEY` (local development) wins.
 */
export async function loadOpenAiKey(
  env: NodeJS.ProcessEnv = process.env,
  readSecret: SecretReader = readFromSecretsManager,
): Promise<void> {
  const secretId = env.OPENAI_SECRET_ARN;
  if (env.OPENAI_API_KEY || !secretId) {
    return;
  }
  const secret = await readSecret(secretId);
  const values = (secret ? JSON.parse(secret) : {}) as Record<string, unknown>;
  const key = values.OPENAI_API_KEY;
  if (typeof key !== 'string' || key.length === 0) {
    throw new Error(`Secret ${secretId} has no OPENAI_API_KEY`);
  }
  env.OPENAI_API_KEY = key;
  // Optional: switch provider (any OpenAI-compatible API) without a redeploy.
  for (const name of ['OPENAI_BASE_URL', 'OPENAI_MODEL'] as const) {
    const value = values[name];
    if (typeof value === 'string' && value.length > 0) {
      env[name] = value;
    }
  }
}
