export function parseRetryAfterSeconds(value: string | undefined, now = Date.now()): number | null {
  if (!value) {
    return null;
  }

  const delaySeconds = Number(value);

  if (Number.isFinite(delaySeconds) && delaySeconds >= 0) {
    return Math.ceil(delaySeconds);
  }

  const retryAt = Date.parse(value);

  if (Number.isNaN(retryAt)) {
    return null;
  }

  return Math.max(0, Math.ceil((retryAt - now) / 1_000));
}
