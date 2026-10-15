import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import {
  decodePageCursor,
  encodePageCursor,
  escapeRegExp,
  normalizeCriterionCode,
} from '../lib/reviewer-paging';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import { ReviewerScopeService } from './reviewer-scope.service';

export interface AppraisalPageQuery {
  q?: string;
  reviewStatus?: string;
  sortBy?: string;
  order?: string;
  limit?: number;
  cursor?: string;
  criterionCode?: string;
}

export interface AppraisalPage {
  total: number;
  submittedTotal: number;
  cycleTotal: number;
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Resolve đúng 1 trang hồ sơ cho bảng thẩm định theo tiêu chí: lọc thô bằng
 * DB (đợt + trạng thái + tìm kiếm), resolve điểm/trạng thái từng hồ sơ ở
 * server, sort trong memory trên tập candidates rồi cắt keyset. Chỉ các hồ
 * sơ trong trang mới được chấm điểm chi tiết (calculateCriterionScores) ở
 * bước dựng rows — không bao giờ chấm + tải toàn bộ đợt về client.
 */
@Injectable()
export class CriteriaAppraisalPageService {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly reviewerScope: ReviewerScopeService,
  ) {}

  async resolveCriteriaAppraisalPage(
    cycleId: string,
    pageQuery: AppraisalPageQuery,
    onPage: (page: AppraisalPage) => void,
  ): Promise<any[]> {
    const criterionCode = normalizeCriterionCode(pageQuery.criterionCode);
    if (!criterionCode) {
      throw new BadRequestException({ code: 'CRITERION_CODE_INVALID' });
    }
    const reviewStatus = ['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'].includes(
      pageQuery.reviewStatus ?? '',
    )
      ? (pageQuery.reviewStatus as string)
      : null;
    const rawSortBy = pageQuery.sortBy ?? 'score';
    const sortBy: string =
      rawSortBy === 'score' ||
      rawSortBy === 'name' ||
      rawSortBy === 'code' ||
      rawSortBy === 'status' ||
      rawSortBy === 'evidence' ||
      rawSortBy.startsWith('attr:')
        ? rawSortBy.startsWith('attr:')
          ? 'attr'
          : rawSortBy
        : 'score';
    const attrKey = sortBy === 'attr' ? rawSortBy.slice('attr:'.length) : '';
    const order = pageQuery.order === 'asc' ? 'asc' : 'desc';
    const dir = order === 'asc' ? 1 : -1;
    const limit =
      pageQuery.limit === undefined
        ? 50
        : Math.min(Math.max(Math.floor(Number(pageQuery.limit)), 1), 100);

    const coarseFilter: Record<string, any> = {
      evaluationCycleId: cycleId,
      status: { $ne: 'DRAFT' },
    };
    const searchText = pageQuery.q?.trim() ?? '';
    if (searchText) {
      const safe = escapeRegExp(searchText.slice(0, 100));
      const userOrConditions: Array<Record<string, unknown>> = [
        { name: { $regex: safe, $options: 'i' } },
        { institutionalCode: { $regex: safe, $options: 'i' } },
      ];
      if (/^[0-9a-fA-F]{24}$/.test(searchText)) {
        userOrConditions.push({ _id: searchText });
      }
      const matchedUsers = await this.authUserModel
        .find({ $or: userOrConditions })
        .select({ _id: 1 })
        .limit(200)
        .lean()
        .exec();
      const matchedIds = matchedUsers.map((u: any) => String(u._id));
      coarseFilter.$and = [
        {
          $or: [{ studentId: { $in: matchedIds } }, { studentId: { $regex: safe, $options: 'i' } }],
        },
      ];
    }

    const resolved = await this.reviewerScope.resolveCriterionCandidates(
      coarseFilter,
      criterionCode,
      {
        submittedOnly: true,
      },
    );
    const submittedTotal = resolved.entries.length;
    const [cycleTotal, studentUsers] = await Promise.all([
      this.applicationModel
        .countDocuments({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
        .exec(),
      resolved.entries.length > 0
        ? this.authUserModel
            .find({
              _id: { $in: [...new Set(resolved.entries.map((entry) => entry.studentId))] },
            })
            .select({ _id: 1, name: 1, institutionalCode: 1 })
            .lean()
            .exec()
        : Promise.resolve([]),
    ]);
    const userByStudent = new Map<string, any>(
      (studentUsers as any[]).map((u: any) => [String(u._id), u]),
    );

    const sortValueOf = (entry: (typeof resolved.entries)[number]): string | number => {
      switch (sortBy) {
        case 'name':
          return String(userByStudent.get(entry.studentId)?.name ?? '');
        case 'code':
          return String(userByStudent.get(entry.studentId)?.institutionalCode ?? '');
        case 'status':
          return entry.status;
        case 'evidence':
          return entry.fileCount;
        case 'attr': {
          const raw = entry.attributes[attrKey];
          if (typeof raw === 'number') {
            return raw;
          }
          const numeric = Number(raw);
          if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(numeric)) {
            return numeric;
          }
          return String(raw ?? '');
        }
        case 'score':
        default:
          return entry.score;
      }
    };
    const compareValues = (a: string | number, b: string | number): number => {
      if (typeof a === 'number' && typeof b === 'number') {
        return a - b;
      }
      return String(a).localeCompare(String(b), 'vi', { numeric: true });
    };
    const filtered = reviewStatus
      ? resolved.entries.filter((entry) => entry.status === reviewStatus)
      : [...resolved.entries];
    const sorted = filtered.sort(
      (a, b) =>
        compareValues(sortValueOf(a), sortValueOf(b)) * dir ||
        (order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id)),
    );

    let start = 0;
    if (pageQuery.cursor) {
      const decoded = decodePageCursor(pageQuery.cursor);
      if (decoded) {
        const isNumericSort = sortBy === 'score' || sortBy === 'evidence';
        const cursorValue: string | number = isNumericSort
          ? Number(decoded.v)
          : String(decoded.v ?? '');
        if (!isNumericSort || !Number.isNaN(cursorValue)) {
          const found = sorted.findIndex((entry) => {
            const compared =
              compareValues(sortValueOf(entry), cursorValue) * dir ||
              (order === 'asc'
                ? entry.id.localeCompare(decoded.id)
                : decoded.id.localeCompare(entry.id));
            return compared > 0;
          });
          start = found === -1 ? sorted.length : found;
        }
      }
    }
    const total = sorted.length;
    const window = sorted.slice(start, start + limit + 1);
    const hasMore = window.length > limit;
    const pageSlice = hasMore ? window.slice(0, limit) : window;
    const pageIds = pageSlice.map((entry) => entry.id);
    const docs =
      pageIds.length > 0
        ? await this.applicationModel
            .find({ _id: { $in: pageIds } })
            .lean()
            .exec()
        : [];
    const docById = new Map(docs.map((doc: any) => [String(doc._id), doc]));
    const pageDocs = pageIds
      .map((id) => docById.get(String(id)))
      .filter((doc): doc is Record<string, unknown> => Boolean(doc));
    const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
    onPage({
      cycleTotal: Number(cycleTotal) || 0,
      hasMore,
      nextCursor: hasMore && last ? encodePageCursor({ id: last.id, v: sortValueOf(last) }) : null,
      submittedTotal,
      total,
    });
    return pageDocs;
  }
}
