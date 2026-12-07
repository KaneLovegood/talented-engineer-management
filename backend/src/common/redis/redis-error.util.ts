export function formatRedisError(err: unknown): string {
  if (!err) {
    return 'Unknown Redis error';
  }
  if (typeof err === 'object') {
    const anyErr = err as {
      code?: string;
      errors?: Array<{ code?: string; message?: string }>;
      message?: string;
      name?: string;
    };
    if (anyErr.message && anyErr.message.trim().length > 0) {
      return anyErr.message.trim();
    }
    if (Array.isArray(anyErr.errors) && anyErr.errors.length > 0) {
      const inner = anyErr.errors.map((e) => e?.message?.trim() || e?.code || '').filter(Boolean);
      if (inner.length > 0) {
        return `${anyErr.name || 'AggregateError'} (${Array.from(new Set(inner)).join(', ')})`;
      }
    }
    if (anyErr.code) {
      return `${anyErr.name || 'Error'} (${anyErr.code})`;
    }
  }
  return String(err);
}

/**
 * Capped retry strategy: in non-production environments, stops reconnecting after
 * `maxDevAttempts` consecutive failures so local development without Redis does not
 * spam hundreds of reconnect errors per minute while in-memory fallbacks are active.
 */
export function createRedisRetryStrategy(maxDevAttempts = 3): (times: number) => number | null {
  const isProd = process.env.NODE_ENV === 'production';
  return (times: number) => {
    if (!isProd && times > maxDevAttempts) {
      return null;
    }
    return Math.min(times * 1_000, 15_000);
  };
}
