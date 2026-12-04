import type { Request } from 'express';

/** The end user on whose behalf the backend called us. */
export interface AuthenticatedUser {
  /** Cognito `sub`. */
  sub: string;
  username?: string;
  /** Raw access token, forwarded to mincome-backend by the MCP tools. */
  accessToken: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
