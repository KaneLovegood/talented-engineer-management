'use client';

import { ArrowUpRight, Award, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

export interface CandidateStudentSummaryModalProps {
  candidate: CycleProposalCandidate | null;
  classId?: string | null;
  cycleId?: string;
  onClose: () => void;
  onOpenedDetail?: () => void;
  programId?: string;
}

function formatDateDdMmYyyy(raw?: string | null): string {
  if (!raw?.trim()) {
    return '—';
  }
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${day}/${month}/${year}`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

function hasValue(val?: string | null): boolean {
  const trimmed = val?.trim();
  return Boolean(trimmed && trimmed !== '—' && trimmed !== '-');
}

/**
 * Compact Google Drive M3 quick-summary modal for a proposed candidate inside the decision flow.
 * Allows reviewers to inspect key student info at a glance and open the full student profile
 * page in a new workspace tab without losing their current place.
 */
export function CandidateStudentSummaryModal({
  candidate,
  classId,
  cycleId,
  onClose,
  onOpenedDetail,
  programId,
}: CandidateStudentSummaryModalProps) {
  const router = useRouter();

  useEffect(() => {
    if (!candidate) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [candidate, onClose]);

  if (!candidate || typeof document === 'undefined') {
    return null;
  }

  const resolvedClassId = candidate.classId || classId || null;
  const detailHref =
    programId && resolvedClassId && candidate.studentId
      ? `/dashboard/programs/${programId}/classes/${resolvedClassId}/students/${candidate.studentId}`
      : cycleId
        ? `/dashboard/admission-cycles/${cycleId}/applications`
        : null;

  const evaluationItems = [
    { label: 'Kết quả học tập', value: candidate.academicScore },
    { label: 'Điểm rèn luyện', value: candidate.conductScore },
    { label: 'Ngoại ngữ', value: candidate.languageCert },
    { label: 'Nghiên cứu khoa học', value: candidate.researchAchievements },
  ].filter((item) => hasValue(item.value));

  const handleOpenDetailInNewTab = () => {
    if (!detailHref) {
      return;
    }
    const { activeTabId, openNewTab, setTabCustomTitle, tabs } = useWorkspaceTabsStore.getState();

    if (tabs.length >= MAX_WORKSPACE_TABS) {
      notification.warning(
        `Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở. Đang chuyển trong tab hiện tại.`,
      );
      onClose();
      onOpenedDetail?.();
      router.push(detailHref);
      return;
    }

    const created = openNewTab(detailHref, {
      activate: true,
      insertAfterActive: true,
      openerTabId: activeTabId || null,
    });
    if (created) {
      setTabCustomTitle(created.id, candidate.name);
    }
    onClose();
    onOpenedDetail?.();
    router.push(detailHref);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Thông tin khái quát sinh viên ${candidate.name}`}
      onClick={onClose}
      className="animate-in fade-in fixed inset-0 z-[130] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs duration-150 sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="animate-in slide-in-from-bottom sm:zoom-in-95 sm:slide-in-from-bottom-0 w-full max-w-[500px] rounded-t-3xl bg-white p-5 shadow-2xl ring-1 ring-slate-200/70 sm:rounded-[28px] sm:p-6 dark:bg-[#1e1f20] dark:ring-neutral-800"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-neutral-700" />

        {/* Đầu hộp thoại: Avatar + Họ tên + MSSV */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <StudentAvatar avatarUrl={candidate.avatarUrl} name={candidate.name} size="lg" />
            <div className="min-w-0">
              <h3 className="text-fg truncate text-base font-bold sm:text-lg">{candidate.name}</h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
                <span className="font-mono font-medium">{candidate.studentCode}</span>
                {hasValue(candidate.studentCode) ? (
                  <CopyButton value={candidate.studentCode} label="Sao chép MSSV" />
                ) : null}
                {candidate.recommendationStatus ? (
                  <span className="rounded-full bg-emerald-100/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {candidate.recommendationStatus}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông tin sinh viên"
            className="text-fg-muted hover:bg-surface-2 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tóm tắt điểm xét duyệt */}
        <div className="bg-drive-card/80 mt-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 dark:bg-neutral-800/70">
          <div className="flex items-center gap-2.5">
            <span className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-xl">
              <Award className="size-4.5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-fg-muted text-xs">Tổng điểm xét duyệt</p>
              <p className="text-fg text-base font-bold tabular-nums">
                {candidate.totalScore} điểm
              </p>
            </div>
          </div>
          {candidate.rank ? (
            <div className="text-right">
              <p className="text-fg-muted text-xs">Xếp hạng</p>
              <p className="text-fg text-sm font-bold tabular-nums">#{candidate.rank}</p>
            </div>
          ) : null}
        </div>

        {/* Thông tin cơ bản */}
        <dl className="bg-drive-card/60 mt-3 grid grid-cols-1 gap-x-5 gap-y-3 rounded-2xl p-4 text-xs sm:grid-cols-2 sm:text-sm dark:bg-neutral-800/50">
          <div className="min-w-0">
            <dt className="text-fg-muted text-xs">Ngành đào tạo</dt>
            <dd className="text-fg mt-0.5 font-semibold break-words">{candidate.major || '—'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fg-muted text-xs">Lớp học</dt>
            <dd className="text-fg mt-0.5 font-mono font-semibold">
              {candidate.className || '—'}
              {hasValue(candidate.cohort) ? ` · ${candidate.cohort}` : ''}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fg-muted text-xs">Email</dt>
            <dd className="text-fg mt-0.5 font-semibold break-all">{candidate.email || '—'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fg-muted text-xs">Số điện thoại</dt>
            <dd className="text-fg mt-0.5 font-semibold tabular-nums">{candidate.phone || '—'}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-fg-muted text-xs">Ngày sinh</dt>
            <dd className="text-fg mt-0.5 font-semibold tabular-nums">
              {formatDateDdMmYyyy(candidate.dateOfBirth)}
            </dd>
          </div>
          {hasValue(candidate.note) ? (
            <div className="min-w-0">
              <dt className="text-fg-muted text-xs">Ghi chú</dt>
              <dd className="text-fg mt-0.5 font-medium">{candidate.note}</dd>
            </div>
          ) : null}
        </dl>

        {/* Tóm tắt tiêu chí nổi bật (nếu có) */}
        {evaluationItems.length > 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {evaluationItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-neutral-800/60"
              >
                <p className="text-fg-muted truncate text-[11px]">{item.label}</p>
                <p className="text-fg mt-0.5 truncate font-semibold" title={item.value}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {/* Chân hộp thoại */}
        <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            onClick={onClose}
            className="h-10 px-5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            Đóng
          </Button>

          {detailHref ? (
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              onClick={handleOpenDetailInNewTab}
              title="Mở trang hồ sơ chi tiết sinh viên trong thẻ hệ thống mới"
              className="h-10 px-5 text-sm font-semibold shadow-xs"
            >
              <span>Xem chi tiết</span>
              <ArrowUpRight className="ml-1.5 size-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
