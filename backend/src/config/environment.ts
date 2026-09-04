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
    COOKIE_SECURE: environment.COOKIE_SECURE?.trim(),
    TRUST_PROXY: trustProxy(environment.TRUST_PROXY, nodeEnvironment),
    JWT_ACCESS_SECRET: jwtSecret(environment, 'JWT_ACCESS_SECRET'),
    JWT_REFRESH_SECRET: jwtSecret(environment, 'JWT_REFRESH_SECRET'),
    JWT_ISSUER: environment.JWT_ISSUER?.trim() || 'kstn-api',
    JWT_AUDIENCE: environment.JWT_AUDIENCE?.trim() || 'kstn-web',
    JWT_ACCESS_TTL_SECONDS: positiveInteger(environment.JWT_ACCESS_TTL_SECONDS, 15 * 60),
    JWT_REFRESH_TTL_SECONDS: positiveInteger(environment.JWT_REFRESH_TTL_SECONDS, 7 * 24 * 60 * 60),
    REDIS_URL: environment.REDIS_URL?.trim() || undefined,
    SMTP_URL: environment.SMTP_URL?.trim() || undefined,
    SMTP_FROM: environment.SMTP_FROM?.trim() || 'KSTN IUH <no-reply@student.iuh.edu.vn>',
    ACHIEVEMENT_UPLOAD_DIR: environment.ACHIEVEMENT_UPLOAD_DIR?.trim() || undefined,
    STORAGE_PROVIDER: environment.STORAGE_PROVIDER?.trim() || 'local',
    MINIO_ENDPOINT: environment.MINIO_ENDPOINT?.trim() || 'http://127.0.0.1:9000',
    MINIO_ROOT_USER: environment.MINIO_ROOT_USER?.trim() || 'minioadmin',
    MINIO_ROOT_PASSWORD: environment.MINIO_ROOT_PASSWORD?.trim() || 'KstnMinioSecret2026!',
    MINIO_BUCKET: environment.MINIO_BUCKET?.trim() || 'kstn-achievements',
    MINIO_USE_SSL: environment.MINIO_USE_SSL?.trim() || 'false',
    RABBITMQ_URL: environment.RABBITMQ_URL?.trim() || undefined,
    EXTRACTION_WORKER_SECRET: environment.EXTRACTION_WORKER_SECRET?.trim() || undefined,
    EXTRACTION_MAX_ATTEMPTS: positiveInteger(environment.EXTRACTION_MAX_ATTEMPTS, 5),
    EXTRACTION_LEASE_SECONDS: positiveInteger(environment.EXTRACTION_LEASE_SECONDS, 300),
    EXTRACTION_HEARTBEAT_EXTENSION_SECONDS: positiveInteger(
      environment.EXTRACTION_HEARTBEAT_EXTENSION_SECONDS,
      180,
    ),
    EXTRACTION_JOB_RETENTION_DAYS: positiveInteger(environment.EXTRACTION_JOB_RETENTION_DAYS, 30),
  };
}
