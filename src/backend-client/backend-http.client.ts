import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BackendRequestError } from '../common/errors/backend-request.error';
import type { AppConfigService } from '../config/app-config.type';
import type {
  BackendRequestOptions,
  QueryParams,
} from './backend-client.types';
import { buildUrl } from './url.utils';

/**
 * Thin HTTP client for mincome-backend. It never talks to the database:
 * every call is made with the end user's JWT (RNF2, RNF3).
 */
@Injectable()
export class BackendHttpClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(@Inject(ConfigService) config: AppConfigService) {
    this.baseUrl = config.get('BACKEND_API_URL', { infer: true });
    this.timeoutMs = config.get('BACKEND_TIMEOUT_MS', { infer: true });
  }

  get<T>(path: string, accessToken: string, query?: QueryParams): Promise<T> {
    return this.request<T>({ method: 'GET', path, accessToken, query });
  }

  post<T>(path: string, accessToken: string, body?: unknown): Promise<T> {
    return this.request<T>({ method: 'POST', path, accessToken, body });
  }

  private async request<T>({
    method,
    path,
    accessToken,
    query,
    body,
  }: BackendRequestOptions): Promise<T> {
    const response = await fetch(buildUrl(this.baseUrl, path, query), {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      throw new BackendRequestError(
        response.status,
        path,
        await readBodySafely(response),
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }
}

async function readBodySafely(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}
