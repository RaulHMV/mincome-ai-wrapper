import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UnauthenticatedError } from '../../common/errors/api-error';
import type { AppConfigService } from '../../config/app-config.type';
import { CallerGuard, resolveCallerAuthMode } from './caller.guard';

const KEY = 'k'.repeat(32);

function guardWith(env: Record<string, string | undefined>): CallerGuard {
  const values: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    ...env,
  };
  const config = { get: (key: string) => values[key] };
  const reflector = { getAllAndOverride: () => false };
  return new CallerGuard(
    reflector as unknown as Reflector,
    config as unknown as AppConfigService,
  );
}

function contextWith(headers: Record<string, string> = {}): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('CallerGuard', () => {
  it.each([
    [{ internalApiKey: KEY, lambdaFunctionName: 'fn' }, 'api-key'],
    [{ lambdaFunctionName: 'fn' }, 'lambda-iam'],
    [{ nodeEnv: 'development' }, 'development'],
    [{}, 'closed'],
  ] as const)('resolves %j to %s', (settings, mode) => {
    expect(
      resolveCallerAuthMode({ nodeEnv: 'production', ...settings }),
    ).toBe(mode);
  });

  it('requires the internal API key when it is configured', () => {
    const guard = guardWith({ INTERNAL_API_KEY: KEY });

    expect(
      guard.canActivate(contextWith({ 'x-internal-api-key': KEY })),
    ).toBe(true);
    expect(() =>
      guard.canActivate(contextWith({ 'x-internal-api-key': 'wrong' })),
    ).toThrow(UnauthenticatedError);
    expect(() => guard.canActivate(contextWith())).toThrow(
      UnauthenticatedError,
    );
  });

  it('trusts the IAM invoke permission inside Lambda', () => {
    const guard = guardWith({ AWS_LAMBDA_FUNCTION_NAME: 'mincome-ai-wrapper' });

    expect(guard.canActivate(contextWith())).toBe(true);
  });

  it('fails closed outside Lambda without a key, except in development', () => {
    expect(() => guardWith({}).canActivate(contextWith())).toThrow(
      UnauthenticatedError,
    );
    expect(
      guardWith({ NODE_ENV: 'development' }).canActivate(contextWith()),
    ).toBe(true);
  });
});
