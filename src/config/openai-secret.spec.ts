import { loadOpenAiKey } from './openai-secret';

describe('loadOpenAiKey', () => {
  const ARN = 'arn:aws:secretsmanager:us-east-2:1:secret:openai';

  it('sets OPENAI_API_KEY from the secret', async () => {
    const env: NodeJS.ProcessEnv = { OPENAI_SECRET_ARN: ARN };
    const read = jest.fn().mockResolvedValue('{"OPENAI_API_KEY":"sk-real"}');

    await loadOpenAiKey(env, read);

    expect(read).toHaveBeenCalledWith(ARN);
    expect(env.OPENAI_API_KEY).toBe('sk-real');
  });

  it('takes the provider URL and model from the secret', async () => {
    const env: NodeJS.ProcessEnv = {
      OPENAI_SECRET_ARN: ARN,
      OPENAI_MODEL: 'gpt-4o-mini',
    };
    const read = jest.fn().mockResolvedValue(
      JSON.stringify({
        OPENAI_API_KEY: 'AIza-key',
        OPENAI_BASE_URL: 'https://example.com/openai/',
        OPENAI_MODEL: 'gemini-2.5-flash',
      }),
    );

    await loadOpenAiKey(env, read);

    expect(env.OPENAI_BASE_URL).toBe('https://example.com/openai/');
    expect(env.OPENAI_MODEL).toBe('gemini-2.5-flash');
  });

  it('keeps an explicit key and skips Secrets Manager', async () => {
    const env: NodeJS.ProcessEnv = {
      OPENAI_SECRET_ARN: ARN,
      OPENAI_API_KEY: 'sk-local',
    };
    const read = jest.fn();

    await loadOpenAiKey(env, read);

    expect(read).not.toHaveBeenCalled();
    expect(env.OPENAI_API_KEY).toBe('sk-local');
  });

  it('fails when the secret has no key', async () => {
    const env: NodeJS.ProcessEnv = { OPENAI_SECRET_ARN: ARN };

    await expect(
      loadOpenAiKey(env, jest.fn().mockResolvedValue('{}')),
    ).rejects.toThrow('has no OPENAI_API_KEY');
  });
});
