/** Raised when mincome-backend answers with a non-2xx status. */
export class BackendRequestError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    readonly responseBody?: unknown,
  ) {
    super(`Backend request to ${path} failed with status ${status}`);
    this.name = 'BackendRequestError';
  }
}
