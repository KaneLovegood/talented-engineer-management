import { getServerSystemConfig } from '@/features/system-config/lib/server-system-config';

import { IUH_OFFICIAL_FANPAGE_URL } from '../data/iuh-profile';
import type {
  LandingActiveCycle,
  LandingCyclePhase,
  LandingCycleType,
  LandingSystemInfo,
} from '../types/landing.types';

interface RawPublicCycle {
  academicYear?: unknown;
  applicationEndAt?: unknown;
  applicationStartAt?: unknown;
  description?: unknown;
  entryCohortCode?: unknown;
  id?: unknown;
  intakePaused?: unknown;
  majorName?: unknown;
  name?: unknown;
  phase?: unknown;
  programName?: unknown;
  roundNumber?: unknown;
  type?: unknown;
}

interface RawPublicCyclesPayload {
  items?: unknown;
  totalActive?: unknown;
}

const VALID_PHASES = new Set<LandingCyclePhase>(['ACCEPTING', 'PAUSED', 'REVIEWING', 'UPCOMING']);
const VALID_TYPES = new Set<LandingCycleType>([
  'ADMISSION',
  'COMPLETION',
  'PROMOTION',
  'SUPPLEMENTARY_RECRUITMENT',
]);

const LEGACY_FANPAGE_URL_PATTERN = /^https?:\/\/(?:www\.)?facebook\.com\/fit\.iuh\/?(?:\?.*)?$/i;

function resolveLandingFanpageUrl(configuredUrl?: string): string {
  const trimmed = configuredUrl?.trim();
  if (!trimmed || LEGACY_FANPAGE_URL_PATTERN.test(trimmed)) {
    return IUH_OFFICIAL_FANPAGE_URL;
  }
  return trimmed;
}

function resolveBackendUrl(): string {
  return (
    process.env.BACKEND_URL ??
    (process.env.NODE_ENV === 'production' ? 'http://backend:3000' : 'http://localhost:3000')
  ).replace(/\/$/, '');
}

async function getPublicActiveCycles(): Promise<{
  items: LandingActiveCycle[];
  totalActive: number;
}> {
  try {
    const response = await fetch(`${resolveBackendUrl()}/api/program-cycles/public/active`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });

    if (!response.ok) {
      return { items: [], totalActive: 0 };
    }

    const payload = (await response.json()) as RawPublicCyclesPayload;
    if (!payload || !Array.isArray(payload.items)) {
      return { items: [], totalActive: 0 };
    }

    const items = payload.items
      .filter((raw): raw is RawPublicCycle => typeof raw === 'object' && raw !== null)
      .map((raw): LandingActiveCycle | null => {
        const id = typeof raw.id === 'string' ? raw.id.trim() : '';
        const name = typeof raw.name === 'string' ? raw.name.trim() : '';
        const applicationStartAt =
          typeof raw.applicationStartAt === 'string' ? raw.applicationStartAt : '';
        const applicationEndAt =
          typeof raw.applicationEndAt === 'string' ? raw.applicationEndAt : '';

        if (!id || !name || !applicationStartAt || !applicationEndAt) {
          return null;
        }

        const phase: LandingCyclePhase =
          typeof raw.phase === 'string' && VALID_PHASES.has(raw.phase as LandingCyclePhase)
            ? (raw.phase as LandingCyclePhase)
            : 'ACCEPTING';

        const type: LandingCycleType =
          typeof raw.type === 'string' && VALID_TYPES.has(raw.type as LandingCycleType)
            ? (raw.type as LandingCycleType)
            : 'ADMISSION';

        return {
          academicYear: typeof raw.academicYear === 'string' ? raw.academicYear : '',
          applicationEndAt,
          applicationStartAt,
          description:
            typeof raw.description === 'string' && raw.description.trim()
              ? raw.description.trim()
              : null,
          entryCohortCode:
            typeof raw.entryCohortCode === 'string' && raw.entryCohortCode.trim()
              ? raw.entryCohortCode.trim()
              : null,
          id,
          intakePaused: Boolean(raw.intakePaused),
          majorName:
            typeof raw.majorName === 'string' && raw.majorName.trim() ? raw.majorName.trim() : null,
          name,
          phase,
          programName:
            typeof raw.programName === 'string' && raw.programName.trim()
              ? raw.programName.trim()
              : null,
          roundNumber: typeof raw.roundNumber === 'number' ? raw.roundNumber : 1,
          type,
        };
      })
      .filter((item): item is LandingActiveCycle => item !== null);

    const totalActive =
      typeof payload.totalActive === 'number' && payload.totalActive >= items.length
        ? payload.totalActive
        : items.length;

    return { items, totalActive };
  } catch {
    return { items: [], totalActive: 0 };
  }
}

export async function getServerLandingData(): Promise<{
  activeCycles: LandingActiveCycle[];
  systemInfo: LandingSystemInfo;
  totalActiveCycles: number;
}> {
  const [config, activeCyclesResult] = await Promise.all([
    getServerSystemConfig(),
    getPublicActiveCycles(),
  ]);

  const systemInfo: LandingSystemInfo = {
    systemName: config.systemName || 'Chương trình Kỹ sư Tài năng IUH',
    shortName: config.shortName || 'KSTN IUH',
    institutionName: config.institutionName || 'Trường Đại học Công nghiệp TP.HCM (IUH)',
    facultyName: config.facultyName || 'Chương trình Đào tạo Kỹ sư Tài năng',
    logoUrl: config.logoUrl || '/login/logo.webp',
    contactEmail: config.contactEmail || '',
    contactPhone: config.contactPhone || '',
    address: config.address || '12 Nguyễn Văn Bảo, Phường Hạnh Thông, TP. Hồ Chí Minh',
    copyrightText:
      config.copyrightText || '© Trường Đại học Công nghiệp TP.HCM — Chương trình Kỹ sư Tài năng',
    admissionHandbookUrl: config.admissionHandbookUrl?.trim() || undefined,
    admissionFanpageUrl: resolveLandingFanpageUrl(config.admissionFanpageUrl),
    admissionZaloGroupUrl: config.admissionZaloGroupUrl?.trim() || undefined,
  };

  return {
    activeCycles: activeCyclesResult.items,
    systemInfo,
    totalActiveCycles: activeCyclesResult.totalActive,
  };
}
