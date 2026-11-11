import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';
import { normalizeAppearanceTheme } from './appearance-theme';

export async function getServerSystemConfig(): Promise<SystemConfig> {
  const backendUrl = (
    process.env.BACKEND_URL ??
    (process.env.NODE_ENV === 'production' ? 'http://backend:3000' : 'http://localhost:3000')
  ).replace(/\/$/, '');

  try {
    const res = await fetch(`${backendUrl}/api/system-config`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = (await res.json()) as Partial<SystemConfig>;
      return {
        ...DEFAULT_SYSTEM_CONFIG,
        ...data,
        appearance: normalizeAppearanceTheme(data.appearance),
      };
    }
  } catch {
    // Fall back to defaults during build or when backend is momentarily offline
  }

  return DEFAULT_SYSTEM_CONFIG;
}

export function toAbsoluteUrl(
  pathOrUrl: string | undefined,
  defaultSiteUrl: string,
  fallbackPath = '/login/logo.webp',
): string {
  const target = (pathOrUrl?.trim() || fallbackPath).trim();
  if (target.startsWith('http://') || target.startsWith('https://')) {
    return target;
  }
  const cleanBase = defaultSiteUrl.replace(/\/$/, '');
  const cleanPath = target.startsWith('/') ? target : `/${target}`;
  return `${cleanBase}${cleanPath}`;
}
