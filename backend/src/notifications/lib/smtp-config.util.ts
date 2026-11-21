import type { SystemConfigDocument } from '../../system-config/schemas/system-config.schema';

export interface ParsedSmtpUrl {
  host: string;
  pass: string;
  port: number;
  secure: boolean;
  user: string;
}

export interface EffectiveSmtpConfig {
  from: string;
  fromEmail: string;
  fromName: string;
  healedPasswordFromEnv: boolean;
  host: string;
  pass: string;
  port: number;
  secure: boolean;
  source: 'db' | 'env';
  user: string;
}

const DEFAULT_FROM_EMAIL = 'kstn.fit@iuh.edu.vn';
const DEFAULT_FROM_NAME = 'KSTN IUH';

export function parseSmtpUrl(smtpUrl?: string | null): ParsedSmtpUrl | null {
  const raw = smtpUrl?.trim();
  if (!raw) {
    return null;
  }
  try {
    const parsed = new URL(raw);
    if (!parsed.hostname) {
      return null;
    }
    const port = parsed.port
      ? Number.parseInt(parsed.port, 10)
      : parsed.protocol === 'smtps:'
        ? 465
        : 587;
    const secure = parsed.protocol === 'smtps:' || port === 465;
    return {
      host: parsed.hostname,
      pass: decodeURIComponent(parsed.password || ''),
      port,
      secure,
      user: decodeURIComponent(parsed.username || ''),
    };
  } catch {
    return null;
  }
}

export function normalizeSmtpSecure(port: number, secure?: boolean): boolean {
  if (port === 465) {
    return true;
  }
  if (port === 587) {
    return false;
  }
  return Boolean(secure);
}

function formatFromAddress(fromEmail: string, fromName?: string): string {
  const cleanEmail = fromEmail.trim();
  const cleanName = fromName?.trim();
  return cleanName ? `"${cleanName}" <${cleanEmail}>` : cleanEmail;
}

export function isEchoedEnvSmtpHost(
  incomingHost: string | undefined,
  incomingUser: string | undefined,
  envSmtpUrl?: string | null,
): boolean {
  const host = incomingHost?.trim();
  if (!host) {
    return false;
  }
  const envSmtp = parseSmtpUrl(envSmtpUrl);
  if (!envSmtp) {
    return false;
  }
  if (envSmtp.host.toLowerCase() !== host.toLowerCase()) {
    return false;
  }
  const user = incomingUser?.trim() || '';
  return !user || !envSmtp.user || envSmtp.user.toLowerCase() === user.toLowerCase();
}

export function resolveEffectiveSmtpConfig(options: {
  envSmtpFrom?: string;
  envSmtpUrl?: string;
  systemConfig?: Partial<SystemConfigDocument> | null;
}): EffectiveSmtpConfig | null {
  const { envSmtpFrom, envSmtpUrl, systemConfig } = options;
  const envSmtp = parseSmtpUrl(envSmtpUrl);
  const defaultFrom = envSmtpFrom?.trim() || `${DEFAULT_FROM_NAME} <${DEFAULT_FROM_EMAIL}>`;

  const dbHost = systemConfig?.smtpHost?.trim() || '';
  if (dbHost) {
    const port = systemConfig?.smtpPort || 587;
    const secure = normalizeSmtpSecure(port, systemConfig?.smtpSecure);
    const user = systemConfig?.smtpUser?.trim() || '';
    let pass = systemConfig?.smtpPassword || '';
    let healedPasswordFromEnv = false;

    if (user && !pass) {
      const sameHostAsEnv = envSmtp && envSmtp.host.toLowerCase() === dbHost.toLowerCase();
      const sameUserAsEnv =
        envSmtp && (!envSmtp.user || envSmtp.user.toLowerCase() === user.toLowerCase());
      if (sameHostAsEnv && sameUserAsEnv && envSmtp.pass) {
        pass = envSmtp.pass;
        healedPasswordFromEnv = true;
      } else if (envSmtp) {
        const fallbackFromEmail = envSmtp.user || DEFAULT_FROM_EMAIL;
        return {
          from: defaultFrom,
          fromEmail: fallbackFromEmail,
          fromName: DEFAULT_FROM_NAME,
          healedPasswordFromEnv: true,
          host: envSmtp.host,
          pass: envSmtp.pass,
          port: envSmtp.port,
          secure: envSmtp.secure,
          source: 'env',
          user: envSmtp.user,
        };
      }
    }

    const fromEmail = systemConfig?.smtpFromEmail?.trim() || user || '';
    const fromName = systemConfig?.smtpFromName?.trim() || '';
    const from = fromEmail ? formatFromAddress(fromEmail, fromName) : defaultFrom;

    return {
      from,
      fromEmail: fromEmail || DEFAULT_FROM_EMAIL,
      fromName: fromName || systemConfig?.shortName?.trim() || DEFAULT_FROM_NAME,
      healedPasswordFromEnv,
      host: dbHost,
      pass,
      port,
      secure,
      source: 'db',
      user,
    };
  }

  if (!envSmtp) {
    return null;
  }

  const fromEmail = envSmtp.user || DEFAULT_FROM_EMAIL;
  return {
    from: defaultFrom,
    fromEmail,
    fromName: DEFAULT_FROM_NAME,
    healedPasswordFromEnv: false,
    host: envSmtp.host,
    pass: envSmtp.pass,
    port: envSmtp.port,
    secure: envSmtp.secure,
    source: 'env',
    user: envSmtp.user,
  };
}
