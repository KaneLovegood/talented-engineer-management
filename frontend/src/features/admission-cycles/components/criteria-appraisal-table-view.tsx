'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  Calculator,
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  HelpCircle,
  Loader2,
  PenLine,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { Skeleton, TableRowsSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import {
  type CriteriaAppraisalCriterion,
  type CriteriaAppraisalResponse,
  type CriteriaAppraisalRow,
  type CriterionSubmissionItem,
  getCycleCriteriaAppraisal,
  reviewApplicationAchievement,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { apiClient } from '@/features/auth/api/auth.api';
import { useDebounce } from '@/hooks/use-debounce';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

interface CriteriaAppraisalTableViewProps {
  cycleId: string;
  cycle: any;
  canApprove: boolean;
}

function cleanColumnLabel(label?: string | null): string {
  if (!label) {
    return '';
  }
  return label
    .replace(/\s*\(\*\)\s*/g, '')
    .replace(/\s*\*\s*/g, '')
    .trim();
}

export function CriteriaAppraisalTableView({
  cycleId,
  cycle: _cycle,
  canApprove,
}: CriteriaAppraisalTableViewProps) {
  const queryClient = useQueryClient();

  // Selected criterion state (cần trước query vì server phân trang theo tiêu chí)
  const [selectedCriterionCode, setSelectedCriterionCode] = useState<string>('');

  // Search & sort state — mọi giá trị đều đẩy xuống server qua API phân trang
  // cursor (không tải full đợt về filter()/sort() ở client).
  const [searchTerm, setSearchTerm] = useState('');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<string>('ALL');
  // Sorting (3 trạng thái: nhấn lần 1 giảm dần -> lần 2 tăng dần -> lần 3 mặc định)
  const [sortColumn, setSortColumn] = useState<string | null>('score');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc' | null>('desc');

  const debouncedMatrixSearch = useDebounce(searchTerm, 300);
  const [pageSize, setPageSize] = useState<number>(10);
  const serverMatrixSortBy =
    sortColumn === 'score' ||
    sortColumn === 'studentName' ||
    sortColumn === 'studentCode' ||
    sortColumn === 'reviewStatus' ||
    sortColumn === 'evidence'
      ? sortColumn === 'studentName'
        ? 'name'
        : sortColumn === 'studentCode'
          ? 'code'
          : sortColumn === 'reviewStatus'
            ? 'status'
            : sortColumn
      : sortColumn
        ? `attr:${sortColumn}`
        : undefined;
  const matrixListFilter = {
    criterionCode: selectedCriterionCode || null,
    q: debouncedMatrixSearch.trim(),
    reviewStatus: reviewStatusFilter,
    sortBy: serverMatrixSortBy ?? null,
    order: sortDirection ?? 'desc',
  };
  // Query appraisal data: server chỉ chấm điểm chi tiết + trả về đúng 1 trang
  // (cursor) thay vì toàn bộ đợt. Khi chưa chọn tiêu chí thì chưa tải rows
  // (criteria vẫn cần để render selector) — dùng limit 1 lấy criteria + total.
  const appraisalQuery = useInfiniteQuery({
    enabled: Boolean(cycleId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getCycleCriteriaAppraisal(cycleId, undefined, {
        criterionCode: selectedCriterionCode || undefined,
        cursor: pageParam,
        limit: selectedCriterionCode ? pageSize : 1,
        order: sortDirection ?? 'desc',
        q: debouncedMatrixSearch.trim() || undefined,
        reviewStatus:
          reviewStatusFilter === 'ALL'
            ? undefined
            : (reviewStatusFilter as 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT'),
        sortBy: serverMatrixSortBy,
      }),
    getNextPageParam: (lastPage: CriteriaAppraisalResponse) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    queryKey: [
      'reviewer',
      'cycle-criteria-appraisal',
      cycleId,
      'paged',
      matrixListFilter,
      pageSize,
    ],
  });
  const data = appraisalQuery.data?.pages[0];
  const isLoading = appraisalQuery.isPending;
  const isError = appraisalQuery.isError;
  const refetch = appraisalQuery.refetch;

  const criteria = useMemo(() => data?.criteria ?? [], [data?.criteria]);
  const rows = useMemo(
    () => appraisalQuery.data?.pages.flatMap((page) => page.rows ?? []) ?? [],
    [appraisalQuery.data],
  );

  // Fallback / Auto-select first criterion
  const activeCriterion = useMemo(() => {
    if (!criteria.length) {
      return null;
    }
    return criteria.find((c) => c.code === selectedCriterionCode) ?? criteria[0];
  }, [criteria, selectedCriterionCode]);

  // Đồng bộ tiêu chí đang xem vào query (server phân trang theo tiêu chí):
  // khi criteria vừa tải xong hoặc đổi đợt mà chưa chọn, tự chọn tiêu chí
  // đầu tiên để tải rows thay vì hiển thị bảng rỗng.
  useEffect(() => {
    if (criteria.length > 0 && !criteria.some((c) => c.code === selectedCriterionCode)) {
      setSelectedCriterionCode(criteria[0].code);
    }
  }, [criteria, selectedCriterionCode]);

  // Evidence files have their own column, so omit file fields from dynamic columns.
  const displayFields = useMemo(() => {
    return (activeCriterion?.inputSchema ?? []).filter((field) => field.type !== 'file');
  }, [activeCriterion]);

  // Modals state
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [viewingCriterionModal, setViewingCriterionModal] = useState<{
    row: CriteriaAppraisalRow;
    criterion: CriteriaAppraisalCriterion;
    submission: CriterionSubmissionItem;
  } | null>(null);

  const modalDisplayFields = useMemo(() => {
    return (viewingCriterionModal?.criterion?.inputSchema ?? []).filter(
      (field) => field.type !== 'file',
    );
  }, [viewingCriterionModal]);

  // Manual score override state in modal
  const [isManualOverride, setIsManualOverride] = useState(false);
  const [modalCustomScore, setModalCustomScore] = useState<number>(0);

  // Modal file viewer & evidence state
  const [modalActiveFileIndex, setModalActiveFileIndex] = useState(0);
  const [modalFileBlobUrl, setModalFileBlobUrl] = useState<string | null>(null);
  const [modalFileBlobType, setModalFileBlobType] = useState<string>('');
  const [isModalFileLoading, setIsModalFileLoading] = useState(false);
  const [modalZoom, setModalZoom] = useState(1);
  const [modalRotation, setModalRotation] = useState(0);

  // Modal review status & comment state
  const [modalReviewStatus, setModalReviewStatus] = useState<string>('PENDING');
  const [modalReviewComment, setModalReviewComment] = useState<string>('');

  // Automatically fetch file for left preview panel when modal opens or active file index changes
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    const files = viewingCriterionModal?.submission?.files ?? [];
    const currentFile = files[modalActiveFileIndex];
    const fileId = currentFile?.fileId || currentFile?.id;

    if (!viewingCriterionModal || !fileId) {
      setModalFileBlobUrl(null);
      setModalFileBlobType('');
      setIsModalFileLoading(false);
      return;
    }

    setIsModalFileLoading(true);
    setModalZoom(1);
    setModalRotation(0);

    void apiClient
      .get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      })
      .then((res) => {
        if (!active) {
          return;
        }
        objectUrl = URL.createObjectURL(res.data);
        setModalFileBlobUrl(objectUrl);
        setModalFileBlobType(res.data.type || '');
      })
      .catch(() => {
        if (active) {
          setModalFileBlobUrl(null);
          setModalFileBlobType('');
        }
      })
      .finally(() => {
        if (active) {
          setIsModalFileLoading(false);
        }
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [viewingCriterionModal, modalActiveFileIndex]);

  // Keyboard navigation (Escape to close modal)
  useEffect(() => {
    if (!viewingCriterionModal) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewingCriterionModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewingCriterionModal]);

  // Mutation for updating a single criterion score
  const updateScoreMutation = useMutation({
    mutationFn: async ({
      applicationId,
      criterionCode,
      score,
      isAutoScored,
    }: {
      applicationId: string;
      criterionCode: string;
      score?: number;
      isAutoScored: boolean;
    }) => {
      return updateSingleCriterionScore(applicationId, criterionCode, {
        score,
        isAutoScored,
      });
    },
    onSuccess: (_, variables) => {
      notification.success('Đã lưu điểm thành công.');
      setViewingCriterionModal((prev) => {
        if (!prev) {
          return null;
        }
        const newScore = variables.isAutoScored
          ? prev.submission.autoScore
          : (variables.score ?? 0);
        return {
          ...prev,
          submission: {
            ...prev.submission,
            activeScore: newScore,
            manualScore: variables.score ?? 0,
            isAutoScored: variables.isAutoScored,
          },
        };
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
    },
    onError: () => {
      notification.error('Không thể cập nhật điểm. Vui lòng thử lại.');
    },
  });

  // Mutation for updating achievement review status (Đạt / Cần bổ sung / Không đạt)
  const reviewAchievementMutation = useMutation({
    mutationFn: async ({
      applicationId,
      achievementId,
      status,
      comment,
    }: {
      applicationId: string;
      achievementId: string;
      status: string;
      comment?: string;
    }) => {
      return reviewApplicationAchievement(applicationId, achievementId, status, comment);
    },
    onSuccess: (_, variables) => {
      notification.success('Đã cập nhật kết quả thẩm định.');
      setViewingCriterionModal((prev) => {
        if (!prev) {
          return null;
        }
        if (prev.submission.achievementId === variables.achievementId) {
          return {
            ...prev,
            submission: {
              ...prev.submission,
              reviewStatus: variables.status as CriterionSubmissionItem['reviewStatus'],
              reviewerComment: variables.comment ?? prev.submission.reviewerComment,
            },
          };
        }
        return prev;
      });
      setModalReviewStatus(variables.status);
      if (variables.comment !== undefined) {
        setModalReviewComment(variables.comment);
      }
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
    },
    onError: () => {
      notification.error('Không thể cập nhật kết quả thẩm định.');
    },
  });

  // Handle file preview
  const handlePreviewFile = async (fileId: string, originalName: string) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId,
        originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    }
  };

  const handleCloseFilePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  // Helper to resolve clean human-readable value for schema fields
  const resolveAttributeValue = (
    val: unknown,
    field: {
      code?: string;
      key?: string;
      label?: string;
      options?: Array<{ label: string; value: string }>;
    },
    submission?: CriterionSubmissionItem,
  ): string => {
    if (val !== undefined && val !== null && val !== '' && typeof val !== 'object') {
      if (field?.options && Array.isArray(field.options)) {
        const matched = field.options.find(
          (opt) => String(opt.value ?? '').toLowerCase() === String(val ?? '').toLowerCase(),
        );
        if (matched?.label) {
          return matched.label;
        }
      }
      if (typeof val === 'number') {
        return Number.isInteger(val) ? val.toString() : val.toFixed(2);
      }
      return String(val);
    }

    // Try finding attribute key case-insensitively
    const fieldCode = (field?.code || field?.key || '').trim().toLowerCase();
    if (fieldCode && submission?.attributes) {
      for (const [k, v] of Object.entries(submission.attributes)) {
        if (k && k.toLowerCase() === fieldCode && v !== undefined && v !== null && v !== '') {
          if (typeof v === 'number') {
            return Number.isInteger(v) ? v.toString() : v.toFixed(2);
          }
          return String(v);
        }
      }
    }

    // Fallback to numericValue if present
    if (submission?.numericValue !== null && submission?.numericValue !== undefined) {
      const num = submission.numericValue;
      return Number.isInteger(num) ? num.toString() : num.toFixed(2);
    }

    return '—';
  };

  // Header sort (3 trạng thái) — mọi cột đều sort ở server qua API phân trang.
  const handleSort = (columnKey: string) => {
    if (sortColumn !== columnKey) {
      setSortColumn(columnKey);
      setSortDirection('desc');
    } else if (sortDirection === 'desc') {
      setSortDirection('asc');
    } else if (sortDirection === 'asc') {
      setSortColumn(null);
      setSortDirection(null);
    } else {
      setSortColumn(columnKey);
      setSortDirection('desc');
    }
  };

  const renderSortIcon = (columnKey: string) => {
    if (sortColumn !== columnKey || !sortDirection) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="text-accent ml-1 inline size-3 font-bold" />
    ) : (
      <ArrowDown className="text-accent ml-1 inline size-3 font-bold" />
    );
  };

  // Rows hiển thị = các trang server đã tải nối lại (server giữ thứ tự toàn
  // cục bằng keyset, đã lọc submitted + search + trạng thái ở database).
  // Client không filter()/sort() lại trên full dataset.
  const processedRows = useMemo(() => {
    if (!activeCriterion) {
      return [];
    }
    return rows;
  }, [rows, activeCriterion]);
  const matrixTotal = appraisalQuery.data?.pages[0]?.total ?? processedRows.length;
  const matrixSubmittedTotal = appraisalQuery.data?.pages[0]?.submittedTotal;
  const matrixCycleTotal = appraisalQuery.data?.pages[0]?.cycleTotal;
  const matrixHasNextPage = appraisalQuery.hasNextPage ?? false;
  const matrixRemaining = Math.max(matrixTotal - processedRows.length, 0);

  if (isLoading && !data) {
    return (
      <div className="space-y-3.5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Tiêu chí:
              </span>
              <Skeleton className="h-7 w-32 rounded-lg" />
              <Skeleton className="h-7 w-36 rounded-lg" />
              <Skeleton className="h-7 w-28 rounded-lg" />
              <Skeleton className="h-7 w-32 rounded-lg" />
            </div>
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <Skeleton className="h-8 w-60 rounded-lg" />
              <Skeleton className="h-8 w-36 rounded-lg" />
            </div>
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
        <TableSkeleton
          columns={[
            '#',
            'MSSV',
            'Họ và tên',
            'Xếp hạng bài báo / tạp chí',
            'Vai trò tác giả',
            'Minh chứng',
            'Điểm',
            'Thẩm định',
            'Thao tác',
          ]}
          rows={pageSize}
          label="Đang tải dữ liệu duyệt theo tiêu chí..."
        />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center">
        <AlertCircle className="mx-auto size-7 text-rose-500" />
        <h3 className="mt-2 text-sm font-bold text-slate-900">
          Không thể tải dữ liệu bảng thẩm định
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          Có lỗi xảy ra khi truy vấn dữ liệu từ máy chủ. Vui lòng thử lại.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void refetch()}
          className="mt-3 text-xs"
        >
          <RotateCcw className="mr-1.5 size-3.5" /> Thử lại
        </Button>
      </div>
    );
  }

  if (!criteria.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <HelpCircle className="mx-auto size-8 text-slate-400" />
        <h3 className="mt-2 text-sm font-bold text-slate-800">
          Đợt này chưa thiết lập bộ tiêu chí chấm điểm
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Vui lòng kiểm tra lại cấu hình bộ quy tắc chấm điểm của đợt xét tuyển.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* 1. COMPACT CRITERIA SELECTOR & INFO TOOLBAR */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 flex items-center gap-1 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              <Award className="text-accent size-3.5" /> Tiêu chí:
            </span>
            {criteria.map((crit) => {
              const isSelected = activeCriterion?.code === crit.code;
              return (
                <button
                  key={crit.id || crit.code}
                  type="button"
                  onClick={() => setSelectedCriterionCode(crit.code)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                    isSelected
                      ? 'border-accent bg-accent/10 text-accent font-bold shadow-2xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="max-w-[200px] truncate">{cleanColumnLabel(crit.name)}</span>
                  {crit.isMandatory && (
                    <span className="py-0.2 rounded bg-rose-100 px-1 text-[9px] font-bold text-rose-700">
                      Bắt buộc
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeCriterion && (
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span>
                Tối đa: <strong className="text-accent">{activeCriterion.maxScore}đ</strong> (x
                {activeCriterion.weight})
              </span>
              <span>
                Nộp tiêu chí:{' '}
                <strong className="text-slate-800">
                  {matrixSubmittedTotal ?? processedRows.length}/
                  {matrixCycleTotal ?? processedRows.length}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* 2. COMPACT SEARCH & FILTER BAR */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative max-w-xs min-w-[200px] flex-1">
              <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm MSSV hoặc họ tên..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="focus:border-accent h-8 w-full rounded-lg border border-slate-200 bg-slate-50/50 pr-3 pl-8 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 text-xs text-slate-600">
              <Filter className="size-3 text-slate-400" />
              <select
                value={reviewStatusFilter}
                onChange={(e) => setReviewStatusFilter(e.target.value)}
                className="focus:border-accent h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="APPROVED">Đạt</option>
                <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                <option value="REJECTED">Không đạt</option>
                <option value="PENDING">Chờ duyệt</option>
              </select>
            </div>
          </div>

          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            {appraisalQuery.isFetching && <Loader2 className="text-accent size-3 animate-spin" />}
            <span>
              Hiển thị {processedRows.length}/{matrixTotal} thí sinh
            </span>
          </span>
        </div>
      </div>

      {/* 3. APPRAISAL TABLE */}
      {activeCriterion && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          {appraisalQuery.isFetching && <div className="bg-accent h-0.5 w-full animate-pulse" />}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                <tr>
                  <th scope="col" className="w-10 px-3 py-2.5 text-center">
                    #
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('studentCode')}
                    className="group w-24 cursor-pointer px-3 py-2.5 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    MSSV {renderSortIcon('studentCode')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('studentName')}
                    className="group min-w-[140px] cursor-pointer px-3 py-2.5 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Họ và tên {renderSortIcon('studentName')}
                  </th>

                  {/* Dynamic Criterion Input Schema Columns */}
                  {displayFields.length > 0 ? (
                    displayFields.map((field) => {
                      const fKey = field.code || (field as any).key || field.label;
                      return (
                        <th
                          key={fKey}
                          scope="col"
                          onClick={() => handleSort(fKey)}
                          className="group min-w-[120px] cursor-pointer px-3 py-2.5 font-bold text-slate-700 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                        >
                          {cleanColumnLabel(field.label)}
                          {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                          {renderSortIcon(fKey)}
                        </th>
                      );
                    })
                  ) : (activeCriterion.inputSchema?.length ?? 0) === 0 ? (
                    <th scope="col" className="min-w-[120px] px-3 py-2.5 font-bold text-slate-700">
                      {cleanColumnLabel(activeCriterion.name)}
                    </th>
                  ) : null}

                  {/* Minh chứng */}
                  <th
                    scope="col"
                    onClick={() => handleSort('evidence')}
                    className="group min-w-[100px] cursor-pointer px-3 py-2.5 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Minh chứng {renderSortIcon('evidence')}
                  </th>

                  {/* Điểm (gộp điểm hệ thống & thẩm định, sắp xếp động) */}
                  <th
                    scope="col"
                    onClick={() => handleSort('score')}
                    className="group w-28 cursor-pointer px-3 py-2.5 font-bold text-slate-800 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                    title="Bấm để sắp xếp theo điểm"
                  >
                    Điểm {renderSortIcon('score')}
                  </th>

                  {/* Thẩm định (Select option) */}
                  <th
                    scope="col"
                    onClick={() => handleSort('reviewStatus')}
                    className="group w-36 cursor-pointer px-3 py-2.5 text-center transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Thẩm định {renderSortIcon('reviewStatus')}
                  </th>

                  {/* Thao tác */}
                  <th scope="col" className="w-20 px-3 py-2.5 text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody
                className={`divide-y divide-slate-100 ${
                  appraisalQuery.isFetching && processedRows.length > 0
                    ? 'opacity-70 transition-opacity'
                    : ''
                }`}
              >
                {processedRows.length === 0 && appraisalQuery.isPending ? (
                  <TableRowsSkeleton
                    columns={6 + (displayFields.length > 0 ? displayFields.length : 1)}
                    rows={pageSize}
                  />
                ) : processedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={
                        7 +
                        (displayFields.length > 0
                          ? displayFields.length
                          : (activeCriterion.inputSchema?.length ?? 0) === 0
                            ? 1
                            : 0)
                      }
                      className="p-8 text-center text-slate-400"
                    >
                      Không tìm thấy sinh viên nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  processedRows.map((row, index) => {
                    const submission = row.criterionSubmissions?.[activeCriterion.code];
                    const reviewStatus = submission?.reviewStatus ?? 'NOT_SUBMITTED';
                    const hasFiles = submission?.files && submission.files.length > 0;
                    const finalScore = submission?.activeScore ?? submission?.autoScore ?? 0;

                    return (
                      <tr key={row.applicationId} className="bg-surface">
                        {/* 1. STT */}
                        <td className="px-3 py-2.5 text-center font-mono font-medium text-slate-400">
                          {index + 1}
                        </td>

                        {/* 2. MSSV */}
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-800">
                          {row.studentCode || '—'}
                        </td>

                        {/* 3. Họ và tên */}
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          <div>{row.studentName || '—'}</div>
                          {row.submissionMethod === 'PAPER' && (
                            <span className="py-0.2 mt-0.5 inline-block rounded bg-amber-50 px-1 text-[9px] font-bold text-amber-700">
                              Hồ sơ giấy
                            </span>
                          )}
                        </td>

                        {/* 4. Dynamic Attribute Columns */}
                        {displayFields.length > 0 ? (
                          displayFields.map((field) => {
                            const fCode = field.code || (field as any).key || '';
                            const val = submission?.attributes?.[fCode];
                            const displayStr = resolveAttributeValue(val, field, submission);
                            return (
                              <td key={fCode} className="px-3 py-2.5 font-medium text-slate-800">
                                {displayStr}
                              </td>
                            );
                          })
                        ) : (activeCriterion.inputSchema?.length ?? 0) === 0 ? (
                          <td className="px-3 py-2.5 font-medium text-slate-800">
                            {submission?.numericValue !== null &&
                            submission?.numericValue !== undefined
                              ? submission.numericValue
                              : submission?.title || (submission?.hasSubmission ? 'Đã nộp' : '—')}
                          </td>
                        ) : null}

                        {/* 5. Minh chứng */}
                        <td className="px-3 py-2.5">
                          {hasFiles ? (
                            <div className="flex flex-col gap-0.5">
                              {submission.files.slice(0, 2).map((file, fIdx) => (
                                <button
                                  key={file.fileId || file.id || fIdx}
                                  type="button"
                                  onClick={() =>
                                    handlePreviewFile(
                                      file.fileId || file.id || '',
                                      file.originalName ||
                                        file.originalFileName ||
                                        file.fileName ||
                                        file.name ||
                                        'Minh chứng',
                                    )
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-800 hover:underline"
                                  title="Nhấn để xem tệp minh chứng"
                                >
                                  <FileText className="size-3 shrink-0" />
                                  <span className="max-w-[110px] truncate">
                                    {file.originalName ||
                                      file.originalFileName ||
                                      file.fileName ||
                                      file.name ||
                                      'Xem file'}
                                  </span>
                                </button>
                              ))}
                              {submission.files.length > 2 && (
                                <span className="text-[10px] text-slate-400">
                                  +{submission.files.length - 2} tệp
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              {submission?.hasSubmission ? 'Không có tệp' : 'Chưa khai báo'}
                            </span>
                          )}
                        </td>

                        {/* 6. Điểm (gộp điểm hệ thống & thẩm định) */}
                        <td className="px-3 py-2.5 font-mono">
                          <div className="flex items-center gap-1.5">
                            {submission?.hasSubmission ? (
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-900">
                                {Number(finalScore).toFixed(2)}đ
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                Chưa khai báo
                              </span>
                            )}
                            {submission?.isAutoScored === false && (
                              <span
                                className="py-0.2 rounded border border-amber-200 bg-amber-50 px-1 text-[9px] font-semibold text-amber-700"
                                title="Điểm do người thẩm định tự chấm"
                              >
                                Tự chấm
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 7. Thẩm định (Select option) */}
                        <td className="px-3 py-2.5 text-center">
                          {submission?.achievementId ? (
                            <select
                              value={reviewStatus}
                              disabled={
                                !canApprove ||
                                reviewStatus === 'APPROVED' ||
                                row.applicationStatus !== 'PENDING'
                              }
                              onChange={(e) => {
                                const newStatus = e.target.value;
                                if (newStatus === 'REJECTED' || newStatus === 'NEEDS_SUPPLEMENT') {
                                  setViewingCriterionModal({
                                    row,
                                    criterion: activeCriterion,
                                    submission,
                                  });
                                  setModalReviewStatus(newStatus);
                                  setModalReviewComment('');
                                  return;
                                }
                                if (submission.achievementId) {
                                  reviewAchievementMutation.mutate({
                                    applicationId: row.applicationId,
                                    achievementId: submission.achievementId,
                                    status: newStatus,
                                  });
                                }
                              }}
                              className={`h-7 cursor-pointer rounded-lg border px-2 text-xs font-semibold transition-colors focus:outline-none ${
                                reviewStatus === 'APPROVED'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : reviewStatus === 'NEEDS_SUPPLEMENT'
                                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                                    : reviewStatus === 'REJECTED'
                                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                                      : 'border-slate-200 bg-slate-50 text-slate-600'
                              }`}
                            >
                              <option value="PENDING">Chờ duyệt</option>
                              <option value="APPROVED">Đạt</option>
                              <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                              <option value="REJECTED">Không đạt</option>
                            </select>
                          ) : (
                            <span className="text-[11px] text-slate-400">Chưa nộp</span>
                          )}
                        </td>

                        {/* 8. Thao tác (Chỉ có nút Xem) */}
                        <td className="px-3 py-2.5 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const sub = submission || {
                                hasSubmission: false,
                                achievementId: null,
                                sourceAchievementId: null,
                                reviewStatus: 'NOT_SUBMITTED',
                                reviewerComment: '',
                                title: '',
                                attributes: {},
                                numericValue: null,
                                files: [],
                                autoScore: 0,
                                manualScore: 0,
                                activeScore: 0,
                                isAutoScored: true,
                              };
                              setViewingCriterionModal({
                                row,
                                criterion: activeCriterion,
                                submission: sub,
                              });
                              setIsManualOverride(sub.isAutoScored === false);
                              setModalCustomScore(
                                sub.isAutoScored === false
                                  ? (sub.activeScore ?? sub.autoScore)
                                  : sub.autoScore,
                              );
                              setModalReviewStatus(sub.reviewStatus ?? 'PENDING');
                              setModalReviewComment(sub.reviewerComment ?? '');
                              setModalActiveFileIndex(0);
                            }}
                            className="h-7 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            title="Xem chi tiết tiêu chí"
                          >
                            <Eye className="mr-1 size-3 text-slate-500" />
                            Xem
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {/* Cursor pagination: tổng số do server đếm (đã áp dụng bộ lọc) */}
          {processedRows.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="whitespace-nowrap">Hiển thị:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    aria-label="Số bản ghi trên mỗi trang"
                    className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-8 cursor-pointer rounded-lg border px-2 text-xs font-medium shadow-2xs transition outline-none focus:ring-2"
                  >
                    {[10, 20, 50].map((opt) => (
                      <option key={opt} value={opt}>
                        {opt} / trang
                      </option>
                    ))}
                  </select>
                </div>
                <span>
                  Hiển thị{' '}
                  <span className="font-semibold text-slate-900">{processedRows.length}</span> /{' '}
                  <span className="font-semibold text-slate-900">{matrixTotal}</span> thí sinh
                </span>
              </div>
              {matrixHasNextPage && (
                <button
                  type="button"
                  onClick={() => void appraisalQuery.fetchNextPage()}
                  disabled={appraisalQuery.isFetchingNextPage}
                  className="text-accent hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
                >
                  {appraisalQuery.isFetchingNextPage
                    ? 'Đang tải...'
                    : `Hiển thị thêm (${matrixRemaining} thí sinh)`}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. MODAL: XEM CHI TIẾT VÀ CHẤM ĐIỂM TIÊU CHÍ */}
      {viewingCriterionModal &&
        (() => {
          const modalFiles = viewingCriterionModal.submission.files ?? [];
          const currentFile = modalFiles[modalActiveFileIndex] ?? null;
          const currentFileName =
            currentFile?.originalName ||
            currentFile?.originalFileName ||
            currentFile?.fileName ||
            currentFile?.name ||
            'Tệp minh chứng';
          const isImage =
            modalFileBlobType.startsWith('image/') ||
            /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(currentFileName);
          const isPdf = modalFileBlobType.includes('pdf') || /\.pdf$/i.test(currentFileName);

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5">
              <div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                {/* Top Modal Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50/90 px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="bg-accent/10 text-accent grid size-9 place-items-center rounded-xl font-bold">
                      <Award className="size-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          {cleanColumnLabel(viewingCriterionModal.criterion.name)}
                        </h3>
                        {viewingCriterionModal.criterion.isMandatory && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">
                            Bắt buộc
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Thí sinh:{' '}
                        <strong className="text-slate-800">
                          {viewingCriterionModal.row.studentName}
                        </strong>
                        {' · '}MSSV:{' '}
                        <strong className="font-mono text-slate-800">
                          {viewingCriterionModal.row.studentCode}
                        </strong>
                        {viewingCriterionModal.row.submissionMethod === 'PAPER' && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Hồ sơ giấy
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewingCriterionModal(null)}
                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                    title="Đóng (Esc)"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                {/* Split Content: Left = Evidence Preview, Right = Info & Scoring */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
                  {/* LEFT: EVIDENCE FILE VIEWER */}
                  <div className="flex min-w-0 flex-1 flex-col border-b border-slate-200 bg-slate-950/95 text-slate-200 md:border-r md:border-b-0">
                    {/* Left Top Bar: File Tabs & Viewer Controls */}
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-2">
                      {/* File Selector / Tabs */}
                      <div className="flex scrollbar-none items-center gap-1.5 overflow-x-auto py-0.5">
                        {modalFiles.length > 0 ? (
                          modalFiles.map((f, idx) => {
                            const name =
                              f.originalName ||
                              f.originalFileName ||
                              f.fileName ||
                              f.name ||
                              `Tệp ${idx + 1}`;
                            const isSelected = idx === modalActiveFileIndex;
                            return (
                              <button
                                key={f.fileId || f.id || idx}
                                type="button"
                                onClick={() => setModalActiveFileIndex(idx)}
                                className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                                  isSelected
                                    ? 'bg-accent font-semibold text-white shadow-2xs'
                                    : 'bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                                }`}
                                title={name}
                              >
                                <FileText className="size-3 shrink-0" />
                                <span className="max-w-[140px] truncate">{name}</span>
                              </button>
                            );
                          })
                        ) : (
                          <span className="text-xs text-slate-400">Không có tệp minh chứng</span>
                        )}
                      </div>

                      {/* Viewer Controls */}
                      {modalFileBlobUrl && (
                        <div className="flex items-center gap-1">
                          {isImage && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setModalZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
                                }
                                className="grid size-7 cursor-pointer place-items-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
                                title="Thu nhỏ (-)"
                              >
                                <ZoomOut className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalZoom(1);
                                  setModalRotation(0);
                                }}
                                className="px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-400 hover:text-white"
                                title="Đặt lại zoom (100%)"
                              >
                                {Math.round(modalZoom * 100)}%
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setModalZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))
                                }
                                className="grid size-7 cursor-pointer place-items-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
                                title="Phóng to (+)"
                              >
                                <ZoomIn className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setModalRotation((r) => (r + 90) % 360)}
                                className="grid size-7 cursor-pointer place-items-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
                                title="Xoay ảnh 90°"
                              >
                                <RotateCw className="size-3.5" />
                              </button>
                              <div className="mx-1 h-3.5 w-px bg-slate-700" />
                            </>
                          )}

                          <a
                            href={modalFileBlobUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="grid size-7 cursor-pointer place-items-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
                            title="Mở tab mới"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                          <a
                            href={modalFileBlobUrl}
                            download={currentFileName}
                            className="grid size-7 cursor-pointer place-items-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
                            title="Tải về"
                          >
                            <Download className="size-3.5" />
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Left Body: Image / PDF / Empty Viewer */}
                    <div className="relative flex flex-1 items-center justify-center overflow-auto p-2">
                      {isModalFileLoading ? (
                        <div className="flex flex-col items-center gap-2 text-slate-400">
                          <Loader2 className="text-accent size-6 animate-spin" />
                          <span className="text-xs">Đang tải tệp minh chứng...</span>
                        </div>
                      ) : modalFileBlobUrl ? (
                        isImage ? (
                          <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
                            <img
                              src={modalFileBlobUrl}
                              alt={currentFileName}
                              style={{
                                transform: `scale(${modalZoom}) rotate(${modalRotation}deg)`,
                                transition: 'transform 0.15s ease-out',
                              }}
                              className="max-h-full max-w-full object-contain shadow-lg select-none"
                            />
                          </div>
                        ) : isPdf ? (
                          <iframe
                            src={modalFileBlobUrl}
                            title={currentFileName}
                            className="h-full w-full rounded border-0 bg-white"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-3 p-6 text-center text-slate-400">
                            <FileText className="size-12 text-slate-500" />
                            <div>
                              <p className="font-semibold text-slate-200">{currentFileName}</p>
                              <p className="mt-1 text-xs text-slate-400">
                                Định dạng tệp này không hỗ trợ xem trực tiếp.
                              </p>
                            </div>
                            <a
                              href={modalFileBlobUrl}
                              download={currentFileName}
                              className="bg-accent hover:bg-accent/90 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              <Download className="size-3.5" />
                              Tải tệp về máy
                            </a>
                          </div>
                        )
                      ) : (
                        <div className="flex flex-col items-center gap-2 p-8 text-center text-slate-500">
                          <AlertCircle className="size-8 text-slate-600" />
                          <p className="text-xs">Không có tệp minh chứng để hiển thị</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* RIGHT: APPLICATION INFO & SCORING */}
                  <div className="flex w-full shrink-0 flex-col bg-white md:w-[420px]">
                    <div className="flex-1 scrollbar-thin space-y-4 overflow-y-auto p-5 text-xs">
                      {/* 1. THÔNG TIN ĐÃ ĐIỀN */}
                      <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                        <h4 className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          <FileText className="text-accent size-3.5" /> Thông tin đã điền
                        </h4>
                        <div className="space-y-2">
                          {modalDisplayFields.length > 0 ? (
                            modalDisplayFields.map((field) => {
                              const fCode = field.code || (field as any).key || '';
                              const rawVal = viewingCriterionModal.submission.attributes?.[fCode];
                              const displayVal = resolveAttributeValue(
                                rawVal,
                                field,
                                viewingCriterionModal.submission,
                              );
                              return (
                                <div
                                  key={fCode}
                                  className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0"
                                >
                                  <span className="font-medium text-slate-500">
                                    {cleanColumnLabel(field.label)}:
                                  </span>
                                  <span className="font-mono font-bold text-slate-900">
                                    {displayVal}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-b-0 last:pb-0">
                              <span className="font-medium text-slate-500">Giá trị:</span>
                              <span className="font-mono font-bold text-slate-900">
                                {viewingCriterionModal.submission.numericValue ??
                                  viewingCriterionModal.submission.title ??
                                  (viewingCriterionModal.submission.hasSubmission ? 'Đã nộp' : '—')}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 2. ĐIỂM TIÊU CHÍ */}
                      <div
                        className={cn(
                          'space-y-3.5 rounded-xl border p-4 shadow-2xs transition-all',
                          isManualOverride
                            ? 'border-amber-200/90 bg-amber-50/20'
                            : 'border-slate-200/90 bg-white',
                        )}
                      >
                        {/* Header: Title + Mode Badge */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="bg-accent/10 text-accent flex size-5.5 items-center justify-center rounded-md">
                              <Calculator className="size-3.5" />
                            </span>
                            <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                              Điểm tiêu chí
                            </span>
                          </div>

                          {isManualOverride ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              <PenLine className="size-2.5 text-amber-600" />
                              Tự chấm thủ công
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                              <Sparkles className="size-2.5 text-blue-600" />
                              Điểm hệ thống
                            </span>
                          )}
                        </div>

                        {/* Segmented Switch: Tự động vs Chấm thủ công (Chỉ hiển thị cho người có quyền thẩm định) */}
                        {canApprove && (
                          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => {
                                if (isManualOverride) {
                                  if (viewingCriterionModal.submission.isAutoScored === false) {
                                    updateScoreMutation.mutate({
                                      applicationId: viewingCriterionModal.row.applicationId,
                                      criterionCode: viewingCriterionModal.criterion.code,
                                      score: viewingCriterionModal.submission.autoScore,
                                      isAutoScored: true,
                                    });
                                  }
                                  setIsManualOverride(false);
                                  setModalCustomScore(viewingCriterionModal.submission.autoScore);
                                }
                              }}
                              className={cn(
                                'flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 transition-all select-none',
                                !isManualOverride
                                  ? 'bg-white font-bold text-blue-900 shadow-2xs'
                                  : 'text-slate-500 hover:text-slate-900',
                              )}
                            >
                              <Sparkles className="size-3 text-blue-600" />
                              <span>Hệ thống tự động</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setIsManualOverride(true);
                              }}
                              className={cn(
                                'flex cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 transition-all select-none',
                                isManualOverride
                                  ? 'bg-white font-bold text-amber-900 shadow-2xs'
                                  : 'text-slate-500 hover:text-slate-900',
                              )}
                            >
                              <PenLine className="size-3 text-amber-600" />
                              <span>Chấm thủ công</span>
                            </button>
                          </div>
                        )}

                        {/* Mode View: Automatic Readout vs Manual Input */}
                        {!isManualOverride ? (
                          <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3">
                            <div>
                              <span className="text-[11px] font-medium text-slate-500">
                                Điểm áp dụng:
                              </span>
                              <div className="mt-0.5 flex items-baseline gap-1">
                                <span className="font-mono text-2xl font-black tracking-tight text-slate-900">
                                  {(
                                    Number(
                                      viewingCriterionModal.submission.activeScore ??
                                        viewingCriterionModal.submission.autoScore,
                                    ) || 0
                                  ).toFixed(2)}
                                </span>
                                <span className="font-mono text-xs font-semibold text-slate-400">
                                  / {viewingCriterionModal.criterion.maxScore}đ
                                </span>
                              </div>
                            </div>

                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                              <Check className="size-3 text-emerald-600" /> Tự động tính Đạt
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-3 rounded-xl border border-amber-200/80 bg-white p-3.5 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <label className="text-[11px] font-bold text-slate-700">
                                Nhập điểm tự chấm:
                              </label>
                              <span className="text-[11px] text-slate-400">
                                Tối đa:{' '}
                                <span className="font-mono font-bold text-slate-700">
                                  {viewingCriterionModal.criterion.maxScore}đ
                                </span>
                              </span>
                            </div>

                            <div className="relative">
                              <input
                                type="number"
                                min={0}
                                max={viewingCriterionModal.criterion.maxScore}
                                step={0.1}
                                value={modalCustomScore}
                                onChange={(e) => {
                                  const val = Math.min(
                                    viewingCriterionModal.criterion.maxScore,
                                    Math.max(0, Number(e.target.value) || 0),
                                  );
                                  setModalCustomScore(val);
                                }}
                                className="focus:border-accent focus:ring-accent/15 h-10 w-full rounded-lg border border-slate-300 bg-slate-50/50 pr-14 pl-3 font-mono text-base font-bold text-slate-900 shadow-2xs transition-colors focus:bg-white focus:ring-2 focus:outline-none"
                                placeholder="0.0"
                              />
                              <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-xs font-bold text-slate-400">
                                / {viewingCriterionModal.criterion.maxScore}đ
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span>
                                Điểm gốc hệ thống:{' '}
                                <span className="font-mono font-semibold text-slate-700">
                                  {(
                                    Number(viewingCriterionModal.submission.autoScore) || 0
                                  ).toFixed(2)}
                                  đ
                                </span>
                              </span>
                              {modalCustomScore !== viewingCriterionModal.submission.autoScore && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setModalCustomScore(viewingCriterionModal.submission.autoScore)
                                  }
                                  className="text-accent cursor-pointer font-medium hover:underline"
                                >
                                  Lấy lại điểm gốc
                                </button>
                              )}
                            </div>

                            {canApprove && (
                              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                                {viewingCriterionModal.submission.isAutoScored === false && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      updateScoreMutation.mutate({
                                        applicationId: viewingCriterionModal.row.applicationId,
                                        criterionCode: viewingCriterionModal.criterion.code,
                                        score: viewingCriterionModal.submission.autoScore,
                                        isAutoScored: true,
                                      });
                                      setIsManualOverride(false);
                                      setModalCustomScore(
                                        viewingCriterionModal.submission.autoScore,
                                      );
                                    }}
                                    disabled={updateScoreMutation.isPending}
                                    className="h-8 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                                  >
                                    <RotateCcw className="mr-1.5 size-3 text-slate-400" />
                                    Khôi phục tự động
                                  </Button>
                                )}

                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() => {
                                    updateScoreMutation.mutate({
                                      applicationId: viewingCriterionModal.row.applicationId,
                                      criterionCode: viewingCriterionModal.criterion.code,
                                      score: modalCustomScore,
                                      isAutoScored: false,
                                    });
                                  }}
                                  disabled={updateScoreMutation.isPending}
                                  className="h-8 cursor-pointer bg-[#002b6b] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#1a428a]"
                                >
                                  {updateScoreMutation.isPending ? (
                                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                  ) : (
                                    <Check className="mr-1.5 size-3.5" />
                                  )}
                                  Lưu điểm tự chấm
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* 3. THẨM ĐỊNH KẾT QUẢ TIÊU CHÍ (Đạt / Cần bổ sung / Không đạt & Nhận xét) */}
                      {viewingCriterionModal.submission.achievementId && (
                        <div className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                              Kết quả thẩm định
                            </span>
                            <select
                              value={modalReviewStatus}
                              disabled={
                                !canApprove ||
                                reviewAchievementMutation.isPending ||
                                viewingCriterionModal.row.applicationStatus !== 'PENDING' ||
                                viewingCriterionModal.submission.reviewStatus === 'APPROVED'
                              }
                              onChange={(e) => setModalReviewStatus(e.target.value)}
                              className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-2xs focus:outline-none"
                            >
                              <option value="PENDING">Chờ duyệt</option>
                              <option value="APPROVED">Đạt</option>
                              <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                              <option value="REJECTED">Không đạt</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[11px] font-medium text-slate-500">
                              Lý do thẩm định{' '}
                              {modalReviewStatus === 'REJECTED' ||
                              modalReviewStatus === 'NEEDS_SUPPLEMENT'
                                ? '(bắt buộc)'
                                : '(tuỳ chọn)'}
                              :
                            </label>
                            <textarea
                              rows={2}
                              disabled={!canApprove}
                              value={modalReviewComment}
                              onChange={(e) => setModalReviewComment(e.target.value)}
                              placeholder="Nhập lý do hoặc yêu cầu bổ sung nếu có..."
                              className="focus:border-accent w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none"
                            />
                          </div>

                          {canApprove && (
                            <div className="flex justify-end pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  reviewAchievementMutation.mutate({
                                    applicationId: viewingCriterionModal.row.applicationId,
                                    achievementId: viewingCriterionModal.submission.achievementId!,
                                    status: modalReviewStatus,
                                    comment: modalReviewComment,
                                  });
                                }}
                                disabled={
                                  reviewAchievementMutation.isPending ||
                                  viewingCriterionModal.row.applicationStatus !== 'PENDING' ||
                                  viewingCriterionModal.submission.reviewStatus === 'APPROVED' ||
                                  ((modalReviewStatus === 'REJECTED' ||
                                    modalReviewStatus === 'NEEDS_SUPPLEMENT') &&
                                    !modalReviewComment.trim())
                                }
                                className="h-8 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                              >
                                {reviewAchievementMutation.isPending ? (
                                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                                ) : (
                                  <Check className="mr-1.5 size-3.5 text-emerald-600" />
                                )}
                                Lưu kết quả thẩm định
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right Bottom Footer: Close button */}
                    <div className="flex shrink-0 items-center justify-end border-t border-slate-200 bg-slate-50/80 px-5 py-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setViewingCriterionModal(null)}
                        className="h-8 text-xs font-semibold"
                      >
                        Đóng
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Preview Evidence File Modal */}
      <FilePreviewModal file={previewFile} onClose={handleCloseFilePreview} />
    </div>
  );
}
