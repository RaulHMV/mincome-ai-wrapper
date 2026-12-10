import type { AppConfigService } from '../config/app-config.type';
import { validateEnv } from '../config/env.schema';
import { createChatModel } from './chat-model.provider';

function paramsWith(overrides: Record<string, string> = {}) {
  const env: Record<string, unknown> = validateEnv({
    BACKEND_API_URL: 'https://backend.invalid',
    COGNITO_USER_POOL_ID: 'us-east-1_TestPool1',
    COGNITO_CLIENT_IDS: 'client',
    OPENAI_API_KEY: 'sk-test',
    ...overrides,
  });
  const config = { get: (key: string) => env[key] };
  const model = createChatModel(config as unknown as AppConfigService);
  // As it travels: undefined fields are not sent.
  return JSON.parse(JSON.stringify(model.invocationParams({}))) as Record<
    string,
    unknown
  >;
}

describe('createChatModel', () => {
  it('calls gpt-6-luna with reasoning off, which tool calling needs', () => {
    expect(paramsWith()).toEqual({
      model: 'gpt-6-luna',
      reasoning_effort: 'none',
      max_completion_tokens: 800,
      stream: false,
    });
  });

  it('does not send OpenAI reasoning parameters to other providers', () => {
    expect(
      paramsWith({
        OPENAI_MODEL: 'gemini-3.5-flash-lite',
        OPENAI_BASE_URL: 'https://example.com/openai/',
        OPENAI_TEMPERATURE: '0.2',
      }),
    ).toEqual({
      model: 'gemini-3.5-flash-lite',
      temperature: 0.2,
      max_tokens: 800,
      stream: false,
    });
  });

  it('treats an empty temperature as not set', () => {
    expect(paramsWith({ OPENAI_TEMPERATURE: '' })).not.toHaveProperty(
      'temperature',
    );
  });
});
