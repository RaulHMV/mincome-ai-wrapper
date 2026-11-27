import type { Request } from 'express';

export interface AuthenticatedUser {
  /** Cognito `sub`, maps to `usuarios.cognito_sub`. */
  sub: string;
  username?: string;
  groups: string[];
  /** Raw access token, forwarded to mincome-backend and the MCP server. */
  accessToken: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
