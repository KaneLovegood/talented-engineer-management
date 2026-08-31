export const RATE_LIMIT_POLICY = {
  global: {
    limit: 100,
    ttl: 60_000,
  },
  loginIp: {
    limit: 20,
    ttl: 60_000,
  },
  loginIdentifierFailures: {
    limit: 5,
    ttl: 5 * 60_000,
  },
  refreshToken: {
    limit: 10,
    ttl: 60_000,
  },
  changePassword: {
    limit: 5,
    ttl: 60_000,
  },
} as const;
