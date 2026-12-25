export interface SessionStatus {
  expired: boolean;
  /** When the server first detected that the session expired */
  expired_at?: number;
}
