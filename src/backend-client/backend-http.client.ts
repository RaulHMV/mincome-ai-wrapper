import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BackendRequestError } from '../common/errors/backend-request.error';
import type { AppConfigService } from '../config/app-config.type';
import type { QueryParams } from './backend-client.types';
import { BACKEND_API_PREFIX } from './backend-routes';
import { buildUrl } from './url.utils';

/**
 * HTTP client for mincome-backend's public API. Every call carries the end
 * user's JWT, so the backend authorizes it as that user (RNF2, RNF3).
 */
@Injectable()
export class BackendHttpClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(@Inject(ConfigService) config: AppConfigService) {
    this.baseUrl = joinUrl(
      config.get('BACKEND_API_URL', { infer: true }),
      BACKEND_API_PREFIX,
    );
    this.timeoutMs = config.get('BACKEND_TIMEOUT_MS', { infer: true });
  }

  async get<T>(
    path: string,
    accessToken: string,
    query?: QueryParams,
  ): Promise<T> {
    const response = await fetch(buildUrl(this.baseUrl, path, query), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    return this.readJson<T>(response, path);
  }

  /**
   * Writes need an `Idempotency-Key`: the backend refuses a POST that moves
   * money without one. Never retried here.
   */
  async post<T>(
    path: string,
    accessToken: string,
    body: unknown,
    idempotencyKey: string,
  ): Promise<T> {
    const response = await fetch(buildUrl(this.baseUrl, path), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    return this.readJson<T>(response, path);
  }

  private async readJson<T>(response: Response, path: string): Promise<T> {
    if (!response.ok) {
      throw new BackendRequestError(
        response.status,
        path,
        await readBodySafely(response),
      );
    }

    return (await response.json()) as T;
  }
}

function joinUrl(baseUrl: string, prefix: string): string {
  return `${baseUrl.replace(/\/+$/, '')}${prefix}`;
}

async function readBodySafely(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}
