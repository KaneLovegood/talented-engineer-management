import type { HydratedDocument, Model } from 'mongoose';

import { ConflictDomainError, ValidationDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';

/** Bounded slots plus a unique index enforce capacity across concurrent API instances. */
export async function createWithinQuota<T extends { userId: string; quotaSlot: number }>(
  model: Model<T>,
  userId: string,
  limit: number,
  fullMessage: string,
  values: Partial<T>,
): Promise<HydratedDocument<T>> {
  // Wait for this new collection's indexes before accepting writes. init() is cached by Mongoose.
  await model.init();
  if ((await model.countDocuments({ userId }).exec()) >= limit) {
    throw new ValidationDomainError(ErrorCode.VALIDATION_FAILED, fullMessage);
  }
  for (let attempt = 0; attempt <= limit; attempt += 1) {
    const existing = await model
      .find({ userId })
      .select('quotaSlot')
      .limit(limit)
      .lean<Array<{ quotaSlot: number }>>()
      .exec();
    const occupied = new Set(existing.map((doc) => Number(doc.quotaSlot)));
    let quotaSlot = 0;
    while (occupied.has(quotaSlot) && quotaSlot < limit) {
      quotaSlot += 1;
    }
    if (quotaSlot >= limit) {
      throw new ValidationDomainError(ErrorCode.VALIDATION_FAILED, fullMessage);
    }
    try {
      return await model.create({ ...values, userId, quotaSlot });
    } catch (error) {
      // Only a competing create for the same user's slot is retryable.
      if (!isSlotCollision(error)) {
        throw error;
      }
    }
  }
  throw new ConflictDomainError(
    ErrorCode.CONFLICT,
    'Dữ liệu đang được cập nhật. Vui lòng thử lại.',
  );
}

function isSlotCollision(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const duplicate = error as { code?: number; keyPattern?: Record<string, unknown> };
  return (
    duplicate.code === 11000 &&
    Boolean(duplicate.keyPattern?.userId && duplicate.keyPattern?.quotaSlot)
  );
}
