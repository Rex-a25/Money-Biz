export interface JwtPayload {
  sub: string; // User ID (UUID)
  sid: string; // Session Family ID (UUID)
  iat?: number;
  exp?: number;
}
