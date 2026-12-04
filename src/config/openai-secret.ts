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
  const key = secret
    ? (JSON.parse(secret) as { OPENAI_API_KEY?: unknown }).OPENAI_API_KEY
    : undefined;
  if (typeof key !== 'string' || key.length === 0) {
    throw new Error(`Secret ${secretId} has no OPENAI_API_KEY`);
  }
  env.OPENAI_API_KEY = key;
}
