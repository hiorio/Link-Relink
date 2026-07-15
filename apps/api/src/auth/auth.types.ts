export interface AuthenticatedUser {
  userId: string;
  deviceId: string;
}

export interface TokenPayload extends AuthenticatedUser {
  type: 'access' | 'refresh';
}
