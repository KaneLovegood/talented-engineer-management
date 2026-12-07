interface Environment {
  [key: string]: string | undefined;
}

const REQUIRED_SECRET_LENGTH = 32;

function isTestRunner(environment: Environment): boolean {
  return (
    environment.NODE_ENV === 'test' ||
    process.env.NODE_ENV === 'test' ||
    process.env.JEST_WORKER_ID !== undefined ||
    process.env.VITEST !== undefined
  );
}

function parsePositiveInteger(environment: Environment, key: string, defaultValue: number): number {
  const rawValue = environment[key]?.trim();

  if (!rawValue) {
    return defaultValue;
  }

  const parsed = Number(rawValue);

  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive integer for ${key}, received "${rawValue}".`);
  }

  return parsed;
}

function parseNonNegativeInteger(
  environment: Environment,
  key: string,
  defaultValue: number,
): number {
  const rawValue = environment[key]?.trim();

  if (!rawValue) {
    return defaultValue;
  }

  const parsed = Number(rawValue);

  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new Error(`Expected a non-negative integer for ${key}, received "${rawValue}".`);
  }

  return parsed;
}

function parseRequiredString(environment: Environment, key: string, testDefault: string): string {
  const value = environment[key]?.trim();

  if (value && value.length > 0) {
    return value;
  }

  if (isTestRunner(environment)) {
    return testDefault;
  }

  throw new Error(
    `Config validation error: "${key}" is required (Rule 8.1). Check your .env file.`,
  );
}

function parseJwtSecret(
  environment: Environment,
  key: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET',
): string {
  const testSecret =
    key === 'JWT_ACCESS_SECRET'
      ? 'test-access-secret-with-at-least-32-characters'
      : 'test-refresh-secret-with-at-least-32-characters';

  const secret = parseRequiredString(environment, key, testSecret);

  if (secret.length < REQUIRED_SECRET_LENGTH) {
    throw new Error(`${key} must contain at least ${REQUIRED_SECRET_LENGTH} characters.`);
  }

  return secret;
}

export type TrustProxyMode = false | 'loopback' | 'uniquelocal';
export type ExpressTrustProxySetting = false | 'loopback' | 'loopback, linklocal, uniquelocal';

export function resolveExpressTrustProxy(mode: TrustProxyMode): ExpressTrustProxySetting {
  if (mode === 'uniquelocal') {
    return 'loopback, linklocal, uniquelocal';
  }
  return mode;
}

function parseTrustProxy(value: string | undefined, nodeEnvironment: string): TrustProxyMode {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) {
    return nodeEnvironment === 'development' ? 'loopback' : false;
  }

  if (normalized === 'false') {
    return false;
  }

  if (normalized === 'loopback' || normalized === 'uniquelocal') {
    return normalized;
  }

  throw new Error('TRUST_PROXY must be "false", "loopback", or "uniquelocal".');
}

const ALLOWED_AI_PROVIDERS = new Set([
  'auto',
  'gemini',
  'groq',
  'openrouter',
  'ollama',
  'openai-compatible',
  'local-fallback',
]);

function parseAiProvider(value: string | undefined): string {
  const normalized = value?.trim().toLowerCase() || 'auto';
  if (!ALLOWED_AI_PROVIDERS.has(normalized)) {
    throw new Error(`AI_PROVIDER must be one of: ${Array.from(ALLOWED_AI_PROVIDERS).join(', ')}.`);
  }
  return normalized;
}

export function validateEnvironment(environment: Environment): Record<string, unknown> {
  const nodeEnvironment = environment.NODE_ENV?.trim() || 'development';

  const port = parsePositiveInteger(environment, 'PORT', 3000);
  const frontendUrl = parseRequiredString(environment, 'FRONTEND_URL', 'http://localhost:4000');
  const jwtAccessSecret = parseJwtSecret(environment, 'JWT_ACCESS_SECRET');
  const jwtRefreshSecret = parseJwtSecret(environment, 'JWT_REFRESH_SECRET');
  const jwtIssuer = environment.JWT_ISSUER?.trim() || 'kstn-api';
  const jwtAudience = environment.JWT_AUDIENCE?.trim() || 'kstn-web';
  const jwtAccessTtlSeconds = parsePositiveInteger(environment, 'JWT_ACCESS_TTL_SECONDS', 900);
  const jwtRefreshTtlSeconds = parsePositiveInteger(environment, 'JWT_REFRESH_TTL_SECONDS', 604800);
  const storageProvider = environment.STORAGE_PROVIDER?.trim() || 'local';
  const isMinio = storageProvider.toLowerCase() === 'minio';
  const minioRootUser = isMinio
    ? parseRequiredString(environment, 'MINIO_ROOT_USER', 'test-minio-user')
    : environment.MINIO_ROOT_USER?.trim() || undefined;
  const minioRootPassword = isMinio
    ? parseRequiredString(environment, 'MINIO_ROOT_PASSWORD', 'test-minio-password')
    : environment.MINIO_ROOT_PASSWORD?.trim() || undefined;
  const aiProvider = parseAiProvider(environment.AI_PROVIDER);
  const aiRequestTimeoutMs = parsePositiveInteger(environment, 'AI_REQUEST_TIMEOUT_MS', 45_000);
  const ollamaNumThread = parseNonNegativeInteger(environment, 'OLLAMA_NUM_THREAD', 0);
  const ollamaNumCtx = parsePositiveInteger(environment, 'OLLAMA_NUM_CTX', 2048);
  const ollamaMaxTokens = parsePositiveInteger(environment, 'OLLAMA_MAX_TOKENS', 512);
  const ollamaKeepAlive = environment.OLLAMA_KEEP_ALIVE?.trim() || '120m';

  return {
    ...environment,
    NODE_ENV: nodeEnvironment,
    PORT: port,
    FRONTEND_URL: frontendUrl,
    COOKIE_SECURE: environment.COOKIE_SECURE?.trim(),
    TRUST_PROXY: parseTrustProxy(environment.TRUST_PROXY, nodeEnvironment),
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_ISSUER: jwtIssuer,
    JWT_AUDIENCE: jwtAudience,
    JWT_ACCESS_TTL_SECONDS: jwtAccessTtlSeconds,
    JWT_REFRESH_TTL_SECONDS: jwtRefreshTtlSeconds,
    REDIS_URL: environment.REDIS_URL?.trim() || undefined,
    SMTP_URL: environment.SMTP_URL?.trim() || undefined,
    SMTP_FROM: environment.SMTP_FROM?.trim() || 'KSTN IUH <kstn.fit@iuh.edu.vn>',
    ACHIEVEMENT_UPLOAD_DIR: environment.ACHIEVEMENT_UPLOAD_DIR?.trim() || undefined,
    STORAGE_PROVIDER: storageProvider,
    MINIO_ENDPOINT: environment.MINIO_ENDPOINT?.trim() || undefined,
    MINIO_ROOT_USER: minioRootUser,
    MINIO_ROOT_PASSWORD: minioRootPassword,
    MINIO_BUCKET: environment.MINIO_BUCKET?.trim() || undefined,
    MINIO_USE_SSL: environment.MINIO_USE_SSL?.trim() || 'false',
    RABBITMQ_URL: environment.RABBITMQ_URL?.trim() || undefined,
    AI_PROVIDER: aiProvider,
    AI_MODEL: environment.AI_MODEL?.trim() || undefined,
    AI_BASE_URL: environment.AI_BASE_URL?.trim() || undefined,
    AI_API_KEY: environment.AI_API_KEY?.trim() || undefined,
    GEMINI_API_KEY: environment.GEMINI_API_KEY?.trim() || undefined,
    GROQ_API_KEY: environment.GROQ_API_KEY?.trim() || undefined,
    OPENROUTER_API_KEY: environment.OPENROUTER_API_KEY?.trim() || undefined,
    OLLAMA_BASE_URL: environment.OLLAMA_BASE_URL?.trim() || undefined,
    OLLAMA_MODEL: environment.OLLAMA_MODEL?.trim() || 'qwen2.5:7b',
    OLLAMA_NUM_THREAD: ollamaNumThread,
    OLLAMA_NUM_CTX: ollamaNumCtx,
    OLLAMA_MAX_TOKENS: ollamaMaxTokens,
    OLLAMA_KEEP_ALIVE: ollamaKeepAlive,
    AI_KNOWLEDGE_DIR: environment.AI_KNOWLEDGE_DIR?.trim() || undefined,
    AI_REQUEST_TIMEOUT_MS: aiRequestTimeoutMs,
    AI_WARMUP_ENABLED: environment.AI_WARMUP_ENABLED?.trim() || 'true',
  };
}
