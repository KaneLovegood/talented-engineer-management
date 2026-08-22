import { ConflictException } from '@nestjs/common';

export const EXTRACTION_JOB_STATUSES = [
  'QUEUED',
  'PROCESSING',
  'RETRY_SCHEDULED',
  'COMPLETED',
  'NEEDS_REVIEW',
  'FAILED',
  'CANCELLED',
] as const;

export type ExtractionJobStatus = (typeof EXTRACTION_JOB_STATUSES)[number];

export const CLASSIFICATION_RESULTS = ['MATCH', 'UNKNOWN', 'AMBIGUOUS', 'UNSUPPORTED'] as const;

export type ClassificationResult = (typeof CLASSIFICATION_RESULTS)[number];

export const VERIFICATION_STATUSES = [
  'PENDING',
  'NEEDS_REVIEW',
  'NEEDS_CLASSIFICATION_REVIEW',
  'AUTO_APPROVED',
  'APPROVED',
  'REJECTED',
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const IDENTITY_MATCH_RESULTS = [
  'MATCH',
  'PARTIAL_MATCH',
  'MISMATCH',
  'INSUFFICIENT_EVIDENCE',
  'NOT_APPLICABLE',
] as const;

export type IdentityMatchResult = (typeof IDENTITY_MATCH_RESULTS)[number];

export const SOURCE_TRUST_LEVELS = [
  'VERIFIED_INTERNAL',
  'SIGNED_EXTERNAL',
  'KNOWN_ISSUER',
  'SELF_UPLOADED',
  'UNVERIFIED',
] as const;

export type SourceTrustLevel = (typeof SOURCE_TRUST_LEVELS)[number];

export type ExtractionConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type ExtractionMethod = 'REGEX' | 'OCR' | 'NATIVE_PDF' | 'LAYOUT_PRIMITIVE';

export interface RelativeBBox {
  page: number;
  ymin: number; // 0..1
  xmin: number; // 0..1
  ymax: number; // 0..1
  xmax: number; // 0..1
}

export interface ExtractionProvenance {
  chunkIds?: string[];
  sourcePage: number;
  sourceText: string;
  method: ExtractionMethod;
  bbox?: RelativeBBox;
  primitive?: string;
  anchor?: string;
}

export interface ExtractedField {
  key: string;
  extractedValue: unknown | null;
  qualityScore: number;
  confidenceLevel: ExtractionConfidenceLevel;
  provenance: ExtractionProvenance[];
  correctedValue?: unknown | null;
  correctedBy?: string | null;
  correctedAt?: string | null;
}

export interface OcrPageOutput {
  page: number;
  text: string;
  averageConfidence: number | null;
  discardedLineCount: number;
  truncated: boolean;
}

export interface OcrOutput {
  pages: OcrPageOutput[];
  truncated: boolean;
}

export interface ExtractionError {
  code: string;
  category: 'TRANSIENT' | 'PERMANENT' | 'REVIEW_REQUIRED' | 'SECURITY' | 'SYSTEM';
  retryable: boolean;
  safeMessage: string;
}

export class LeaseLostError extends ConflictException {
  constructor(jobId: string) {
    super({
      code: 'EXTRACTION_LEASE_LOST',
      message: `Worker lost lease for extraction job ${jobId}`,
    });
    this.name = 'LeaseLostError';
  }
}
