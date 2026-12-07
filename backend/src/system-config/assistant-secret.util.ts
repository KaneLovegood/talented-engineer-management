import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

import type { AssistantConfigData, AssistantProviderConfig } from './assistant-config.defaults';

const ENC_PREFIX = 'enc:v1:';
const CLEAR_SENTINEL = '__CLEAR__';

function deriveAesKey(secretSeed?: string): Buffer {
  const material =
    secretSeed?.trim() ||
    process.env.AI_SECRET_ENCRYPTION_KEY?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    'kstn-iuh-ai-assistant-local-secret-v1';
  return createHash('sha256').update(material).digest();
}

export function encryptAssistantSecret(plaintext: string, secretSeed?: string): string {
  const clean = plaintext.trim();
  if (!clean) {
    return '';
  }
  if (clean.startsWith(ENC_PREFIX)) {
    return clean;
  }
  const key = deriveAesKey(secretSeed);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptAssistantSecret(stored: string | undefined, secretSeed?: string): string {
  if (!stored?.trim()) {
    return '';
  }
  if (!stored.startsWith(ENC_PREFIX)) {
    return stored.trim();
  }
  try {
    const rest = stored.slice(ENC_PREFIX.length);
    const [ivHex, tagHex, cipherHex] = rest.split(':');
    if (!ivHex || !tagHex || !cipherHex) {
      return '';
    }
    const key = deriveAesKey(secretSeed);
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([decipher.update(Buffer.from(cipherHex, 'hex')), decipher.final()]);
    return plain.toString('utf8').trim();
  } catch {
    return '';
  }
}

export function maskAssistantApiKey(plaintext: string): string {
  const clean = plaintext.trim();
  if (!clean) {
    return '';
  }
  if (clean.length <= 8) {
    return '••••';
  }
  const prefix = clean.slice(0, Math.min(6, clean.length - 4));
  const suffix = clean.slice(-4);
  return `${prefix}••••${suffix}`;
}

export function isValidProviderBaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Block cloud instance metadata SSRF targets
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === '100.100.100.200'
    ) {
      return false;
    }
    return Boolean(host);
  } catch {
    return false;
  }
}

export function sanitizeAssistantConfigForAdmin(
  raw: unknown,
  secretSeed?: string,
): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const conf = raw as Record<string, unknown>;
  const rawProviders = Array.isArray(conf.providers)
    ? (conf.providers as AssistantProviderConfig[])
    : [];

  const safeProviders = rawProviders.map((item) => {
    const decrypted = decryptAssistantSecret(item.apiKey, secretSeed);
    const { apiKey: _stripped, ...rest } = item;
    return {
      ...rest,
      apiKeyConfigured: Boolean(decrypted),
      apiKeyMask: decrypted ? maskAssistantApiKey(decrypted) : '',
    };
  });

  return {
    ...conf,
    providers: safeProviders,
  };
}

export function mergeAssistantConfigSecrets(
  incomingRaw: unknown,
  existingRaw: AssistantConfigData | undefined,
  secretSeed?: string,
): unknown {
  if (!incomingRaw || typeof incomingRaw !== 'object' || Array.isArray(incomingRaw)) {
    return incomingRaw;
  }
  const base =
    existingRaw && typeof existingRaw === 'object' && !Array.isArray(existingRaw)
      ? (existingRaw as unknown as Record<string, unknown>)
      : {};
  const incoming = incomingRaw as Record<string, unknown>;
  if (!Array.isArray(incoming.providers)) {
    return {
      ...base,
      ...incoming,
    };
  }

  const existingById = new Map<string, AssistantProviderConfig>();
  for (const prev of existingRaw?.providers ?? []) {
    existingById.set(prev.id, prev);
  }

  const mergedProviders = (incoming.providers as AssistantProviderConfig[]).map((item) => {
    const prev = existingById.get(item.id);
    const {
      apiKey: incomingKey,
      apiKeyConfigured: _dropFlag,
      apiKeyMask: _dropMask,
      ...rest
    } = item;

    let finalApiKey = '';
    if (typeof incomingKey === 'string' && incomingKey.trim() === CLEAR_SENTINEL) {
      finalApiKey = '';
    } else if (typeof incomingKey === 'string' && incomingKey.trim().length > 0) {
      finalApiKey = encryptAssistantSecret(incomingKey, secretSeed);
    } else if (prev?.apiKey) {
      finalApiKey = prev.apiKey;
    }

    return {
      ...rest,
      apiKey: finalApiKey,
    };
  });

  return {
    ...base,
    ...incoming,
    providers: mergedProviders,
  };
}
