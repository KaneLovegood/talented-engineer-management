import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { ADMIN_ROLE_CODES } from '../../auth/admin-roles.constants';
import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { CLOSED_UNSUBMITTED_DECISION_REASONS } from '../../cycles/cycle-type';
import {
  attrSortValueOf,
  compareSortValues,
  CRITERION_REVIEW_STATUSES,
  DECIDED_APPLICATION_STATUSES,
  decodePageCursor,
  encodePageCursor,
  escapeRegExp,
  normalizeCriterionCode,
} from '../lib/reviewer-paging';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import { ReviewerScopeService } from './reviewer-scope.service';

export interface ReviewerListQuery {
  programId?: string;
  cycleId?: string;
  status?: string;
  q?: string;
  submissionMethod?: string;
  sortBy?: string;
  order?: string;
  limit?: number;
  cursor?: string;
  decisionGroup?: string;
  criterionCode?: string;
  criterionStatus?: string;
}

export interface ResolvedListFilter {
  criterionCode: string | null;
  criterionDetailsByAppId: Map<
    string,
    { attributes: Record<string, unknown>; fileCount: number }
  > | null;
  criterionScores: Map<string, { status: string; score: number; hasSubmission: boolean }> | null;
  dir: 1 | -1;
  filter: Record<string, any>;
  limit: number;
  limitParam: number | undefined;
  order: 'asc' | 'desc';
  paginated: boolean;
  sortBy: string;
  /** Mã trường thuộc tính đang sort (`attr:<key>`), null nếu không sort attr. */
  sortAttrKey: string | null;
}

export type ListFilterResult =
  { kind: 'empty-list' } | { kind: 'empty-page' } | ({ kind: 'ready' } & ResolvedListFilter);

/**
 * Truy vấn danh sách hồ sơ cho cán bộ: dựng filter (trạng thái, tìm kiếm,
 * scope quyền, tiêu chí) và phân trang keyset theo các chiến lược sort
 * (điểm tiêu chí / giá trị thuộc tính / tên / DB index). Được
 * ReviewerApplicationsService gọi.
 */
@Injectable()
export class ReviewerListQueryService {
  constructor(
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly reviewerScope: ReviewerScopeService,
  ) {}

  async buildListFilter(user: AuthUser, query: ReviewerListQuery): Promise<ListFilterResult> {
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes.includes(r));

    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem danh sách hồ sơ.');
    }

    const filter: Record<string, any> = {};
    if (query.cycleId) {
      filter.evaluationCycleId = query.cycleId;
    }
    // Nhóm theo tab hoặc trạng thái quyết định
    const decided = DECIDED_APPLICATION_STATUSES;
    const unsubmittedClosedClause = {
      submittedAt: null,
      decisionReason: { $in: [...CLOSED_UNSUBMITTED_DECISION_REASONS] },
    };
    if (query.decisionGroup === 'PASSED') {
      filter.status = { $in: ['APPROVED', 'CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'] };
    } else if (query.decisionGroup === 'FAILED') {
      filter.status = 'REJECTED';
    } else if (query.decisionGroup === 'UNSUBMITTED') {
      filter.$or = [{ status: 'DRAFT' }, { status: 'REJECTED', ...unsubmittedClosedClause }];
    } else if (query.status === 'DRAFT') {
      return { kind: 'empty-list' };
    } else if (query.decisionGroup === 'DECIDED') {
      filter.status = { $in: decided };
      filter.$nor = [unsubmittedClosedClause];
    } else if (query.decisionGroup === 'PENDING') {
      filter.status = { $nin: [...decided, 'DRAFT'] };
    } else if (query.status) {
      filter.status = query.status;
    } else {
      filter.status = { $ne: 'DRAFT' };
      filter.$nor = [unsubmittedClosedClause];
    }

    if (query.submissionMethod === 'ONLINE' || query.submissionMethod === 'PAPER') {
      filter.submissionMethod = query.submissionMethod;
    }

    // Tìm kiếm theo tên / MSSV / studentId: bước 1 resolve ra studentIds
    // từ collection users (có index name/institutionalCode), bước 2 mới
    // lọc applications — tránh regex scan toàn bộ bảng applications.
    const searchText = query.q?.trim() ?? '';
    if (searchText) {
      const safe = escapeRegExp(searchText.slice(0, 100));
      // Chỉ match _id khi từ khóa đúng dạng ObjectId, tránh CastError khi
      // người dùng gõ tên/MSSV tự do.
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
      filter.$and = [
        {
          $or: [{ studentId: { $in: matchedIds } }, { studentId: { $regex: safe, $options: 'i' } }],
        },
      ];
    }

    // Scope theo chương trình/đợt/quyền truy cập (dùng chung với stats).
    const scopedFilter = await this.reviewerScope.buildReviewerScopedFilter(user, query);
    if (!scopedFilter) {
      return { kind: 'empty-list' };
    }
    Object.assign(filter, scopedFilter);

    // Lọc theo từng tiêu chí hoàn toàn ở server: chuẩn hóa + whitelist input,
    // resolve tập hồ sơ khớp qua collection links (có index) rồi giao với
    // filter DB thô bên trên bằng _id $in — frontend không bao giờ tải full
    // danh sách về filter()/sort() ở client.
    const criterionCode = normalizeCriterionCode(query.criterionCode);
    const criterionStatus = CRITERION_REVIEW_STATUSES.includes(query.criterionStatus ?? '')
      ? (query.criterionStatus as string)
      : null;

    // Server-side filter + sort + keyset (cursor) pagination: frontend chỉ gửi
    // filter/sort/pagination lên API, database dùng index để lọc/sort và chỉ
    // trả về một trang (20–100 records). Sort luôn kèm _id tie-breaker để
    // record không bị trùng/mất giữa các trang khi nhiều hồ sơ cùng giá trị.
    // Sort theo giá trị thuộc tính (`attr:<key>`, vd `attr:GPA`) yêu cầu đang
    // lọc đúng tiêu chí đó; ngược lại rơi về mặc định như sortBy lạ.
    const attrKeyMatch = /^attr:([A-Za-z0-9_.-]{1,64})$/.exec(query.sortBy ?? '');
    const sortAttrKey = attrKeyMatch && criterionCode ? attrKeyMatch[1] : null;
    const sortBy =
      query.sortBy === 'totalScore' || query.sortBy === 'name' || query.sortBy === 'status'
        ? query.sortBy
        : query.sortBy === 'criterionScore' && criterionCode
          ? 'criterionScore'
          : sortAttrKey
            ? 'criterionAttr'
            : 'submittedAt';
    const order =
      query.order === 'asc' || query.order === 'desc'
        ? query.order
        : sortBy === 'name'
          ? 'asc'
          : 'desc';
    const dir = order === 'asc' ? 1 : -1;
    const limitParam =
      query.limit === undefined
        ? undefined
        : Math.min(Math.max(Math.floor(Number(query.limit)), 1), 100);
    const paginated = limitParam !== undefined || query.cursor !== undefined;
    const limit = limitParam ?? 20;

    // Giao tập hồ sơ khớp tiêu chí (đã resolve ở server) vào filter DB để
    // mọi nhánh sort/pagination bên dưới (name/totalScore/submittedAt) đều
    // chỉ làm việc trên tập đã lọc, đúng tổng số (total) đã lọc.
    let criterionScores: Map<
      string,
      { status: string; score: number; hasSubmission: boolean }
    > | null = null;
    let criterionDetailsByAppId: Map<
      string,
      { attributes: Record<string, unknown>; fileCount: number }
    > | null = null;
    if (criterionCode) {
      // Lọc theo tiêu chí nghĩa là chỉ lấy hồ sơ ĐÃ NỘP tiêu chí đó (ẩn hồ
      // sơ chưa nộp), trừ khi client lọc tường minh NOT_SUBMITTED. Khi không
      // truyền criterionStatus, mặc định submittedOnly để danh sách đúng kỳ
      // vọng (không hiện sinh viên chưa nộp tiêu chí đang lọc).
      const resolved = await this.reviewerScope.resolveCriterionCandidates(filter, criterionCode, {
        allowedStatuses: criterionStatus ? new Set([criterionStatus]) : null,
        submittedOnly: !criterionStatus,
      });
      criterionScores = resolved.scoreByAppId;
      criterionDetailsByAppId = new Map(
        resolved.entries.map((entry) => [
          entry.id,
          { attributes: entry.attributes, fileCount: entry.fileCount },
        ]),
      );
      const matchedIds = resolved.entries.map((entry) => entry.id);
      if (matchedIds.length === 0) {
        return { kind: paginated ? 'empty-page' : 'empty-list' };
      }
      filter._id = { $in: matchedIds };
    }

    return {
      criterionCode,
      criterionDetailsByAppId,
      criterionScores,
      dir: dir as 1 | -1,
      filter,
      kind: 'ready',
      limit,
      limitParam,
      order,
      paginated,
      sortAttrKey,
      sortBy,
    };
  }

  async fetchSortedPage(
    resolved: ResolvedListFilter,
    query: ReviewerListQuery,
  ): Promise<{
    applications: any[];
    pagination: { nextCursor: string | null; hasMore: boolean; total: number } | null;
  }> {
    const {
      criterionCode,
      criterionDetailsByAppId,
      criterionScores,
      dir,
      filter,
      limit,
      limitParam,
      order,
      paginated,
      sortAttrKey,
      sortBy,
    } = resolved;
    let applications: any[] = [];
    let pagination: { nextCursor: string | null; hasMore: boolean; total: number } | null = null;

    if (
      (sortBy === 'criterionScore' || sortBy === 'criterionAttr') &&
      criterionCode &&
      criterionScores
    ) {
      // Điểm / giá trị thuộc tính từng tiêu chí là giá trị tính toán nên không
      // sort bằng DB index được: sort ở server trên tập candidate đã lọc thô
      // bằng DB, cắt đúng 1 trang theo keyset, FE chỉ nhận 1 trang. Giá trị
      // thiếu xếp cuối mọi hướng sort; _id làm khóa phụ.
      const isAttrSort = sortBy === 'criterionAttr' && criterionDetailsByAppId && sortAttrKey;
      const scored: Array<{ id: string; sortValue: unknown }> = isAttrSort
        ? [...criterionDetailsByAppId.entries()].map(([id, details]) => ({
            id,
            sortValue: attrSortValueOf(details.attributes, sortAttrKey),
          }))
        : [...criterionScores.entries()].map(([id, state]) => ({
            id,
            sortValue: state.score,
          }));
      const sorted = scored.sort((a, b) => compareSortValues(a, b, order));
      let start = 0;
      if (query.cursor) {
        const decoded = decodePageCursor(query.cursor);
        if (decoded) {
          if (isAttrSort) {
            const cursorEntry = { id: decoded.id, sortValue: decoded.v };
            const found = sorted.findIndex(
              (candidate) => compareSortValues(candidate, cursorEntry, order) > 0,
            );
            start = found === -1 ? sorted.length : found;
          } else {
            const cursorScore = Number(decoded.v);
            if (!Number.isNaN(cursorScore)) {
              const found = sorted.findIndex((candidate) => {
                const candidateScore = Number((candidate as { sortValue: unknown }).sortValue);
                const compared =
                  (order === 'asc' ? candidateScore - cursorScore : cursorScore - candidateScore) ||
                  (order === 'asc'
                    ? candidate.id.localeCompare(decoded.id)
                    : decoded.id.localeCompare(candidate.id));
                return compared > 0;
              });
              start = found === -1 ? sorted.length : found;
            }
          }
        }
      }
      const total = sorted.length;
      const window = paginated ? sorted.slice(start, start + limit + 1) : sorted.slice(start);
      const hasMore = paginated && window.length > limit;
      const pageSlice = hasMore ? window.slice(0, limit) : window;
      const pageIds = pageSlice.map((candidate) => candidate.id);
      const docs =
        pageIds.length > 0
          ? await this.applicationModel
              .find({ _id: { $in: pageIds } })
              .lean()
              .exec()
          : [];
      const docById = new Map(docs.map((doc: any) => [String(doc._id), doc]));
      applications = pageIds
        .map((id: string) => docById.get(String(id)))
        .filter((doc): doc is Record<string, unknown> => Boolean(doc));
      if (paginated) {
        const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
        pagination = {
          hasMore,
          nextCursor: hasMore && last ? encodePageCursor({ id: last.id, v: last.sortValue }) : null,
          total,
        };
      }
    } else if (sortBy === 'name') {
      // Tên sinh viên nằm ở collection users nên sort bằng 1 query nhẹ
      // (_id + studentId) + 1 query users, sort trong memory rồi cắt trang —
      // vẫn là server-side (client không tải toàn bộ chi tiết).
      const candidates = await this.applicationModel
        .find(filter)
        .select({ _id: 1, studentId: 1 })
        .lean()
        .exec();
      const uniqueStudentIds = [...new Set(candidates.map((c: any) => String(c.studentId)))];
      const nameUsers =
        uniqueStudentIds.length > 0
          ? await this.authUserModel
              .find({ _id: { $in: uniqueStudentIds } })
              .select({ _id: 1, name: 1 })
              .lean()
              .exec()
          : [];
      const nameByStudent = new Map(
        nameUsers.map((u: any) => [String(u._id), String(u.name ?? '')]),
      );
      // Tên người Việt: sắp theo tên gọi (từ cuối), rồi họ tên đầy đủ, cuối
      // cùng _id tie-breaker — đồng bộ với comparator phía client để thứ tự
      // ổn định khi client sort lại trên các trang đã tải.
      const givenOf = (fullName: string): string => fullName.trim().split(/\s+/).pop() ?? '';
      const compareCandidateNames = (
        nameA: string,
        nameB: string,
        idA: string,
        idB: string,
      ): number =>
        givenOf(nameA).localeCompare(givenOf(nameB), 'vi') ||
        nameA.localeCompare(nameB, 'vi') ||
        idA.localeCompare(idB);
      const sorted = [...candidates].sort((a: any, b: any) => {
        const compared = compareCandidateNames(
          nameByStudent.get(String(a.studentId)) ?? '',
          nameByStudent.get(String(b.studentId)) ?? '',
          String(a._id),
          String(b._id),
        );
        return order === 'asc' ? compared : -compared;
      });
      let start = 0;
      if (query.cursor) {
        const decoded = decodePageCursor(query.cursor);
        if (decoded) {
          const found = sorted.findIndex((c: any) => {
            const candidateName = nameByStudent.get(String(c.studentId)) ?? '';
            const compared = compareCandidateNames(
              candidateName,
              String(decoded.v),
              String(c._id),
              decoded.id,
            );
            return order === 'asc' ? compared > 0 : compared < 0;
          });
          start = found === -1 ? sorted.length : found;
        }
      }
      const total = sorted.length;
      const window = paginated ? sorted.slice(start, start + limit + 1) : sorted.slice(start);
      const hasMore = paginated && window.length > limit;
      const pageSlice = hasMore ? window.slice(0, limit) : window;
      const pageIds = pageSlice.map((c: any) => c._id);
      const docs =
        pageIds.length > 0
          ? await this.applicationModel
              .find({ _id: { $in: pageIds } })
              .lean()
              .exec()
          : [];
      const docById = new Map(docs.map((d: any) => [String(d._id), d]));
      applications = pageIds
        .map((id: unknown) => docById.get(String(id)))
        .filter((d): d is Record<string, unknown> => Boolean(d));
      if (paginated) {
        const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
        pagination = {
          hasMore,
          nextCursor:
            hasMore && last
              ? encodePageCursor({
                  id: String((last as any)._id),
                  v: nameByStudent.get(String((last as any).studentId)) ?? '',
                })
              : null,
          total,
        };
      }
    } else {
      const sortField =
        sortBy === 'totalScore' ? 'totalScore' : sortBy === 'status' ? 'status' : 'submittedAt';
      const sortSpec: Record<string, 1 | -1> = { [sortField]: dir, _id: dir };
      const pageFilter: Record<string, any> = { ...filter };
      if (query.cursor) {
        const decoded = decodePageCursor(query.cursor);
        if (decoded) {
          let cursorValue: unknown = decoded.v;
          if (sortField === 'submittedAt') {
            cursorValue = decoded.v ? new Date(String(decoded.v)) : null;
          }
          if (sortField === 'totalScore') {
            cursorValue = Types.Decimal128.fromString(String(decoded.v ?? '0'));
          }
          if (sortField === 'status') {
            cursorValue = String(decoded.v ?? '');
          }
          const operator = dir === 1 ? '$gt' : '$lt';
          pageFilter.$and = [
            ...(pageFilter.$and ?? []),
            {
              $or: [
                { [sortField]: { [operator]: cursorValue } },
                { [sortField]: cursorValue, _id: { [operator]: decoded.id } },
              ],
            },
          ];
        }
      }
      if (!paginated) {
        applications = await this.applicationModel.find(pageFilter).sort(sortSpec).lean().exec();
      } else {
        const docs = await this.applicationModel
          .find(pageFilter)
          .sort(sortSpec)
          .limit(limit + 1)
          .lean()
          .exec();
        const hasMore = docs.length > limit;
        const page = hasMore ? docs.slice(0, limit) : docs;
        applications = page;
        const total = await this.applicationModel.countDocuments(filter).exec();
        const last = page.length > 0 ? page[page.length - 1] : null;
        let nextCursor: string | null = null;
        if (hasMore && last) {
          const rawValue = (last as any)[sortField];
          const value =
            sortField === 'submittedAt'
              ? rawValue
                ? new Date(rawValue).toISOString()
                : null
              : sortField === 'status'
                ? String(rawValue ?? '')
                : Number(rawValue?.toString?.() ?? rawValue ?? 0);
          nextCursor = encodePageCursor({
            id: String((last as any)._id),
            v: value,
          });
        }
        pagination = { hasMore, nextCursor, total };
      }
    }

    const sanitizedApplications = applications.map((app: any) =>
      !app.submittedAt && app.status === 'REJECTED'
        ? { ...app, outcomeStatus: null, status: 'DRAFT' }
        : app,
    );

    return { applications: sanitizedApplications, pagination };
  }

  getEmptyPage(): { hasMore: boolean; items: never[]; nextCursor: null; total: number } {
    return { hasMore: false, items: [], nextCursor: null, total: 0 };
  }
}
