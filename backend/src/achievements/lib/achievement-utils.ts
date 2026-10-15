import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';
import type { AchievementEvidenceResponse } from '../achievement.types';

export function assertStudent(user: AuthUser): void {
  if (!user.roleCodes.includes('STUDENT')) {
    throw new ForbiddenException('Chức năng này chỉ dành cho sinh viên.');
  }
}

export function decodeFilename(name: string): string {
  try {
    return Buffer.from(name, 'latin1').toString('utf8');
  } catch {
    return name;
  }
}

/**
 * Chuẩn hoá danh sách id cho query `$in`: loại undefined/null/rỗng TRƯỚC khi
 * String() hoá. `String(undefined)` ra chuỗi `"undefined"` (truthy) nên filter
 * sau String() không chặn được và gây CastError ObjectId (ví dụ Program không
 * có `facultyId` làm sập toàn bộ query faculties).
 */
export function compactIdStrings(values: unknown[]): string[] {
  const result = new Set<string>();
  for (const value of values) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    const normalized = String(value);
    if (normalized === '' || normalized === 'undefined' || normalized === 'null') {
      continue;
    }
    result.add(normalized);
  }
  return [...result];
}

export function extensionForMime(mimeType: string): string {
  if (mimeType === 'application/pdf') {
    return '.pdf';
  }
  if (mimeType === 'image/png') {
    return '.png';
  }
  return '.jpg';
}

export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

/**
 * Keeps only the highest attempt per student so a rejected record plus its
 * re-application never reads as two applicants. Screens that mean "students in
 * this cycle" use this; screens that mean "every attempt" list them explicitly.
 */
export function currentAttemptsOf<T extends { attemptNumber?: number | null; studentId: string }>(
  applications: T[],
): T[] {
  const latestByStudent = new Map<string, number>();
  for (const application of applications) {
    const attemptNumber = application.attemptNumber ?? 1;
    latestByStudent.set(
      application.studentId,
      Math.max(latestByStudent.get(application.studentId) ?? 0, attemptNumber),
    );
  }
  return applications.filter(
    (application) =>
      (application.attemptNumber ?? 1) === latestByStudent.get(application.studentId),
  );
}

export function mapEvidence(
  link: Record<string, any>,
  file: Record<string, any>,
): AchievementEvidenceResponse {
  return {
    id: String(link._id),
    fileId: String(file._id),
    documentType: link.documentType,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    verificationStatus: link.verificationStatus,
  };
}
