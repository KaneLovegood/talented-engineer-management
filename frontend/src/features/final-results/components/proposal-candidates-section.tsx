'use client';

import { Eye, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

import { DriveList, DriveListHeader, DriveListRow } from '@/components/ui/drive-list';
import { DriveSearchInput } from '@/components/ui/drive-toolbar';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';

interface ProposalCandidatesSectionProps {
  candidates: CycleProposalCandidate[];
  onInspectCandidate: (candidate: CycleProposalCandidate) => void;
}

const TABLE_GRID_COLS =
  'grid-cols-[52px_minmax(0,1.8fr)_minmax(0,1.4fr)_84px_88px_minmax(0,1.3fr)_64px]';

function cleanText(value?: string | null): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed === '-' || trimmed === '—') {
    return '';
  }
  return trimmed;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'SV';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Danh sách sinh viên đề xuất phê duyệt dạng bảng Google Drive M3 + thẻ di động.
 * Bấm vào sinh viên bất kỳ để mở modal thông tin khái quát và xem hồ sơ chi tiết.
 */
export function ProposalCandidatesSection({
  candidates,
  onInspectCandidate,
}: ProposalCandidatesSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return candidates;
    }
    return candidates.filter((candidate) => {
      const haystack = [
        candidate.name,
        candidate.studentCode,
        candidate.className,
        candidate.major,
        candidate.languageCert,
        candidate.researchAchievements,
        candidate.note,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [candidates, searchQuery]);

  return (
    <section aria-label="Danh sách sinh viên đề xuất" className="space-y-3">
      {/* Thanh công cụ danh sách sinh viên */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
            Danh sách sinh viên
          </h2>
          <span className="bg-surface-2 text-fg-muted rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums">
            {searchQuery.trim()
              ? `${filteredCandidates.length} / ${candidates.length}`
              : candidates.length}
          </span>
        </div>

        <DriveSearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Tìm theo MSSV, họ tên, lớp..."
          ariaLabel="Tìm sinh viên trong danh sách phê duyệt"
          className="w-full sm:max-w-xs"
        />
      </div>

      {/* Trạng thái trống */}
      {filteredCandidates.length === 0 ? (
        <div className="border-line-strong/80 bg-drive-surface/60 flex flex-col items-center justify-center rounded-2xl border border-dashed p-10 text-center">
          <div className="bg-surface-2 text-fg-subtle flex size-12 items-center justify-center rounded-full">
            <Users className="size-6" aria-hidden="true" />
          </div>
          <p className="text-fg mt-3 text-sm font-semibold">
            {candidates.length === 0
              ? 'Chưa có sinh viên nào trong danh sách'
              : 'Không tìm thấy sinh viên phù hợp'}
          </p>
          {searchQuery.trim() ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-accent mt-2 cursor-pointer text-xs font-semibold hover:underline"
            >
              Xóa từ khóa tìm kiếm
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Bảng máy tính chuẩn Google Drive */}
          <DriveList
            className="hidden sm:block"
            role="table"
            aria-label="Bảng sinh viên đề xuất phê duyệt"
          >
            <div className="overflow-x-auto">
              <div className="min-w-[780px]">
                <DriveListHeader role="row" className={TABLE_GRID_COLS}>
                  <div role="columnheader" className="text-center">
                    STT
                  </div>
                  <div role="columnheader">Sinh viên</div>
                  <div role="columnheader">Lớp & Ngành</div>
                  <div role="columnheader" className="text-center">
                    Học tập
                  </div>
                  <div role="columnheader" className="text-center">
                    Rèn luyện
                  </div>
                  <div role="columnheader">Ngoại ngữ & Thành tích</div>
                  <div role="columnheader" className="text-right">
                    Xem
                  </div>
                </DriveListHeader>

                <div className="w-full">
                  {filteredCandidates.map((candidate, index) => {
                    const stt = candidate.stt || index + 1;
                    const academic = cleanText(candidate.academicScore) || '—';
                    const conduct = cleanText(candidate.conductScore) || '—';
                    const extraInfo = [
                      cleanText(candidate.languageCert),
                      cleanText(candidate.researchAchievements),
                      cleanText(candidate.note),
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <DriveListRow
                        key={candidate.id || candidate.studentCode || index}
                        role="row"
                        tabIndex={0}
                        onClick={() => onInspectCandidate(candidate)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onInspectCandidate(candidate);
                          }
                        }}
                        className={TABLE_GRID_COLS}
                      >
                        <div
                          role="cell"
                          className="text-center font-mono text-xs text-slate-500 tabular-nums dark:text-neutral-400"
                        >
                          {stt}
                        </div>

                        <div role="cell" className="flex min-w-0 items-center gap-2.5 pr-2">
                          <span
                            aria-hidden="true"
                            className="bg-drive-blue-container text-drive-blue-on-container flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                          >
                            {getInitials(candidate.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                              {candidate.name}
                            </p>
                            <p className="truncate font-mono text-xs text-slate-500 dark:text-neutral-400">
                              {candidate.studentCode}
                            </p>
                          </div>
                        </div>

                        <div role="cell" className="min-w-0 pr-2">
                          <p className="truncate text-xs font-medium text-slate-800 sm:text-sm dark:text-neutral-200">
                            {cleanText(candidate.className) || '—'}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {cleanText(candidate.major) || '—'}
                          </p>
                        </div>

                        <div
                          role="cell"
                          className="min-w-0 truncate text-center font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100"
                        >
                          {academic}
                        </div>

                        <div
                          role="cell"
                          className="min-w-0 truncate text-center font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100"
                        >
                          {conduct}
                        </div>

                        <div role="cell" className="min-w-0 pr-2">
                          <p
                            title={extraInfo || undefined}
                            className="truncate text-xs text-slate-600 dark:text-neutral-300"
                          >
                            {extraInfo || (
                              <span className="text-slate-400 dark:text-neutral-500">—</span>
                            )}
                          </p>
                        </div>

                        <div role="cell" className="flex items-center justify-end">
                          <SimpleTooltip content="Xem hồ sơ sinh viên">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onInspectCandidate(candidate);
                              }}
                              aria-label={`Xem hồ sơ ${candidate.name}`}
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              <Eye className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        </div>
                      </DriveListRow>
                    );
                  })}
                </div>
              </div>
            </div>
          </DriveList>

          {/* Thẻ di động (< sm) */}
          <div className="space-y-2.5 sm:hidden">
            {filteredCandidates.map((candidate, index) => {
              const stt = candidate.stt || index + 1;
              const academic = cleanText(candidate.academicScore) || '—';
              const conduct = cleanText(candidate.conductScore) || '—';
              return (
                <button
                  key={candidate.id || candidate.studentCode || index}
                  type="button"
                  onClick={() => onInspectCandidate(candidate)}
                  className="bg-drive-card hover:bg-drive-card-hover flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl p-3.5 text-left transition-colors dark:bg-neutral-800/60"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="bg-drive-blue-container text-drive-blue-on-container mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold">
                      {stt}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-neutral-100">
                        {candidate.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-neutral-400">
                        {candidate.studentCode}
                        {cleanText(candidate.className) ? ` · ${candidate.className}` : ''}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-neutral-300">
                        <span className="tabular-nums">Học tập: {academic}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Rèn luyện: {conduct}</span>
                      </div>
                    </div>
                  </div>
                  <Eye className="mt-1 size-4 shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
