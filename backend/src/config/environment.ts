interface Environment {
  [key: string]: string | undefined;
}

const REQUIRED_SECRET_LENGTH = 32;

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value ?? fallback);

  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer, received "${value}".`);
  }

  return parsed;
}

function boolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') {
    return fallback;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw new Error(`Expected a boolean, received "${value}".`);
}

function requiredString(environment: Environment, key: string, testFallback?: string): string {
  const value =
    environment[key]?.trim() || (environment.NODE_ENV === 'test' ? testFallback : undefined);

  if (!value) {
    throw new Error(`${key} must be configured.`);
  }

  return value;
}

function jwtSecret(
  environment: Environment,
  key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET',
): string {
  const fallback =
    key === 'JWT_ACCESS_SECRET'
      ? 'test-access-secret-with-at-least-32-characters'
      : 'test-refresh-secret-with-at-least-32-characters';
  const secret = requiredString(environment, key, fallback);

  if (secret.length < REQUIRED_SECRET_LENGTH) {
    throw new Error(`${key} must contain at least 32 characters.`);
  }

  return secret;
}

function trustProxy(value: string | undefined, nodeEnvironment: string): false | 'loopback' {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) {
    return nodeEnvironment === 'development' ? 'loopback' : false;
  }

  if (normalized === 'false') {
    return false;
  }

  if (normalized === 'loopback') {
    return 'loopback';
  }

  throw new Error('TRUST_PROXY must be either "false" or "loopback".');
}

export function validateEnvironment(environment: Environment): Record<string, unknown> {
  const nodeEnvironment = environment.NODE_ENV?.trim() || 'development';
  return {
    ...environment,
    NODE_ENV: nodeEnvironment,
    PORT: positiveInteger(environment.PORT, 3000),
    FRONTEND_URL: environment.FRONTEND_URL?.trim() || 'http://localhost:4000',
    TRUST_PROXY: trustProxy(environment.TRUST_PROXY, nodeEnvironment),
    AUTH_SEED_DEMO_USERS: boolean(environment.AUTH_SEED_DEMO_USERS, nodeEnvironment !== 'production'),
    JWT_ACCESS_SECRET: jwtSecret(environment, 'JWT_ACCESS_SECRET'),
    JWT_REFRESH_SECRET: jwtSecret(environment, 'JWT_REFRESH_SECRET'),
    JWT_ISSUER: environment.JWT_ISSUER?.trim() || 'kstn-api',
    JWT_AUDIENCE: environment.JWT_AUDIENCE?.trim() || 'kstn-web',
    JWT_ACCESS_TTL_SECONDS: positiveInteger(environment.JWT_ACCESS_TTL_SECONDS, 15 * 60),
    JWT_REFRESH_TTL_SECONDS: positiveInteger(environment.JWT_REFRESH_TTL_SECONDS, 7 * 24 * 60 * 60),
    ACHIEVEMENT_UPLOAD_DIR: environment.ACHIEVEMENT_UPLOAD_DIR?.trim() || undefined,
  };
}
