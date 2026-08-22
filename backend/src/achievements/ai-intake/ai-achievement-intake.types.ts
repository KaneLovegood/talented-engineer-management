import type {
  ExtractionError,
  ExtractionJobStatus,
  OcrOutput,
} from '../../extraction/extraction.types';
import type { AiBatchStatus, AiExtractedFieldSnapshot } from './ai-achievement-intake.domain';

export interface TemporaryEvidenceUpload {
  path: string;
  originalname: string;
  size: number;
}

export interface StoredAttachmentResponse {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AiIntakeJobRecord {
  id: string;
  batchId: string;
  status: ExtractionJobStatus;
  attemptCount: number;
  error: ExtractionError | null;
  confirmedAchievementId: string | null;
  selectedDefinitionId: string | null;
  achievementTypeId?: string | null;
  file: StoredAttachmentResponse;
  result: {
    fields: AiExtractedFieldSnapshot[];
    warnings: string[];
    overallConfidence: number | null;
    ocrOutput: OcrOutput;
    pipelineVersion: string;
  } | null;
}

export interface AiIntakeBatchRecord {
  id: string;
  ownerId: string;
  jobs: AiIntakeJobRecord[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AiIntakeStore {
  createBatch(ownerId: string, fileIds: string[]): Promise<{ batchId: string; jobIds: string[] }>;
  countRecentJobs(ownerId: string, since: Date): Promise<number>;
  listBatches(ownerId: string, limit: number): Promise<AiIntakeBatchRecord[]>;
  findBatch(ownerId: string, batchId: string): Promise<AiIntakeBatchRecord | null>;
  findJob(ownerId: string, jobId: string): Promise<AiIntakeJobRecord | null>;
  markConfirmed(ownerId: string, jobId: string, achievementId: string): Promise<void>;
  retry(ownerId: string, jobId: string): Promise<boolean>;
}

export interface AiIntakeProgress {
  total: number;
  queued: number;
  processing: number;
  ready: number;
  failed: number;
  confirmed: number;
}

export interface AiIntakeJobResponse extends AiIntakeJobRecord {
  candidate: import('./ai-achievement-intake.domain').AchievementCandidate;
}

export interface AiIntakeBatchResponse {
  id: string;
  status: AiBatchStatus;
  progress: AiIntakeProgress;
  items: AiIntakeJobResponse[];
  createdAt: string;
  updatedAt: string;
}
