export const RATE_LIMIT_POLICY = {
  global: {
    limit: 300,
    ttl: 60_000,
  },
  loginIp: {
    limit: 20,
    ttl: 60_000,
  },
  loginIdentifierFailures: {
    limit: 5,
    ttl: 15 * 60_000,
  },
  refreshToken: {
    limit: 30,
    ttl: 60_000,
  },
} as const;
