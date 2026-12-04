import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { buildDefaultFacultyName } from '@/features/programs/components/appendix-pdf/lib/appendix-rows';

export type ProposalPaperOrientation = 'portrait' | 'landscape';

export interface ProposalAppendixRow {
  academicScore: string;
  candidate: CycleProposalCandidate;
  className: string;
  conductScore: string;
  id: string;
  languageCert: string;
  major: string;
  name: string;
  note: string;
  researchAchievements: string;
  stt: number;
  studentCode: string;
}

export interface ParsedDateParts {
  day: string;
  month: string;
  year: string;
}

export interface ProposalAppendixMeta {
  decisionDateParts: ParsedDateParts;
  decisionNo: string;
  documentHeading: string;
  documentSubheading: string;
  facultyUpper: string;
  fileName: string;
  primaryClassLabel: string;
  signDateParts: ParsedDateParts;
  signerName: string;
  signerTitle: string;
}

function cleanFieldValue(value?: string | null): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') {
    return '';
  }
  return trimmed;
}

function parseDateParts(iso?: string | null, fallbackYear?: string): ParsedDateParts {
  if (iso) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        day: String(parsed.getDate()).padStart(2, '0'),
        month: String(parsed.getMonth() + 1).padStart(2, '0'),
        year: String(parsed.getFullYear()),
      };
    }
  }
  return {
    day: '',
    month: '',
    year: fallbackYear ?? '',
  };
}

export function resolveAppendixHeadingByCycleType(cycleType: string): string {
  switch (cycleType) {
    case 'PROMOTION':
      return 'DANH SÁCH SINH VIÊN ĐỦ ĐIỀU KIỆN CHUYỂN TIẾP';
    case 'COMPLETION':
      return 'DANH SÁCH SINH VIÊN CÔNG NHẬN HOÀN THÀNH';
    case 'SUPPLEMENTARY_RECRUITMENT':
      return 'DANH SÁCH SINH VIÊN TRÚNG TUYỂN BỔ SUNG';
    default:
      return 'DANH SÁCH SINH VIÊN TRÚNG TUYỂN';
  }
}

export function buildProposalAppendixRows(
  candidates: CycleProposalCandidate[],
): ProposalAppendixRow[] {
  return candidates.map((candidate, index) => ({
    academicScore: cleanFieldValue(candidate.academicScore),
    candidate,
    className: cleanFieldValue(candidate.className),
    conductScore: cleanFieldValue(candidate.conductScore),
    id: candidate.id || candidate.studentCode || String(index),
    languageCert: cleanFieldValue(candidate.languageCert),
    major: cleanFieldValue(candidate.major),
    name: candidate.name,
    note: cleanFieldValue(candidate.note),
    researchAchievements: cleanFieldValue(candidate.researchAchievements),
    stt: candidate.stt || index + 1,
    studentCode: cleanFieldValue(candidate.studentCode),
  }));
}

export function chunkProposalAppendixRows(
  rows: ProposalAppendixRow[],
  rowsPerPage: number,
): ProposalAppendixRow[][] {
  const limit = Math.max(5, rowsPerPage);
  const pages: ProposalAppendixRow[][] = [];
  for (let i = 0; i < rows.length; i += limit) {
    pages.push(rows.slice(i, i + limit));
  }
  return pages.length > 0 ? pages : [[]];
}

export function buildProposalAppendixMeta(detail: CycleProposalDetail): ProposalAppendixMeta {
  const { candidates, cycle, proposal } = detail;
  const currentYear = String(new Date().getFullYear());
  const isApproved =
    proposal.status === 'APPROVED_BY_RECTOR' || proposal.rectorDecision === 'APPROVED';

  const decisionDateParts = parseDateParts(proposal.rectorDecisionDate ?? proposal.rectorReviewedAt);
  const signDateParts = parseDateParts(
    isApproved
      ? (proposal.rectorDecisionDate ?? proposal.rectorReviewedAt)
      : proposal.proposedAt,
    currentYear,
  );

  const firstClass = candidates.find((c) => cleanFieldValue(c.className))?.className;
  const primaryClassLabel = cleanFieldValue(firstClass) || cycle.programName || cycle.name;
  const safeSlug = (primaryClassLabel || cycle.id).replace(/[^a-zA-Z0-9_-]+/g, '_');

  return {
    decisionDateParts,
    decisionNo: proposal.rectorDecisionNo?.trim() || '',
    documentHeading: resolveAppendixHeadingByCycleType(cycle.type),
    documentSubheading: 'CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG',
    facultyUpper: buildDefaultFacultyName(cycle.facultyName),
    fileName: `Phu_luc_2_${safeSlug}.pdf`,
    primaryClassLabel,
    signDateParts,
    signerName: isApproved ? (proposal.rectorSignerName?.trim() || '') : '',
    signerTitle: isApproved ? 'HIỆU TRƯỞNG' : 'TRƯỞNG KHOA',
  };
}
