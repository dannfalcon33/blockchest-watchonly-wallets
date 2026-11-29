export interface AuthenticatedMasterSession {
  sessionId: string;
  userId: string;
  username: string;
  email: string;
  sessionVersion: number;
  expiresAt: Date;
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  retryAfterSeconds?: number;
}
