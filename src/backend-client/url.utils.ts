import type { QueryParams } from './backend-client.types';

export function buildUrl(
  baseUrl: string,
  path: string,
  query?: QueryParams,
): URL {
  const url = new URL(path.replace(/^\//, ''), ensureTrailingSlash(baseUrl));

  for (const [key, rawValue] of Object.entries(query ?? {})) {
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];

    for (const value of values) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.append(key, String(value));
      }
    }
  }

  return url;
}

function ensureTrailingSlash(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}
