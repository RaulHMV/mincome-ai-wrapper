export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = Record<string, QueryValue | QueryValue[]>;

export interface BackendRequestOptions {
  method: HttpMethod;
  path: string;
  /** User's Cognito access token; the backend authorizes on the user's behalf. */
  accessToken: string;
  query?: QueryParams;
  body?: unknown;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
