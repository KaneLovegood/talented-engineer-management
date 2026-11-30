'use client';

import {
  ArrowUpRight,
  Copy,
  Edit2,
  ExternalLink,
  Lightbulb,
  MoreVertical,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ProgramClass } from '@/features/programs/types/programs.types';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';

interface ProgramClassesViewProps {
  canManageClasses: boolean;
  classes: ProgramClass[];
  classesLoading: boolean;
  isEditing: boolean;
  isStudent: boolean;
  mismatchedClasses: Array<{ id: string; suggestedCode: string }>;
  onApplyClassSuggestion: (classId: string, suggestedCode: string) => void;
  onDeleteClass: (cls: ProgramClass) => void;
  onEditClass: (cls: ProgramClass) => void;
  onOpenAddClass: () => void;
  programId: string;
  viewMode?: 'grid' | 'list';
}

export function ProgramClassesView({
  canManageClasses,
  classes,
  classesLoading,
  isEditing,
  isStudent,
  mismatchedClasses,
  onApplyClassSuggestion,
  onDeleteClass,
  onEditClass,
  onOpenAddClass,
  programId,
  viewMode = 'grid',
}: ProgramClassesViewProps) {
  const router = useRouter();

  const handleCopyCode = async (e: React.MouseEvent, code: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success(`Đã sao chép mã lớp: ${code}`);
    } catch {
      toast.error('Không thể sao chép vào bộ nhớ tạm');
    }
  };
  const handleRowClick = (e: React.MouseEvent<HTMLElement>, classId: string) => {
    if (isEditing || shouldIgnoreCardActivation(e)) {
      return;
    }
    router.push(`/dashboard/programs/${programId}/classes/${classId}`);
  };

  const rowIconBtnClass =
    'flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white';

  const renderQuickAction = (
    label: string,
    onClick: (e: React.MouseEvent) => void,
    icon: React.ReactNode,
    disabled = false,
    danger: boolean | 'amber' = false,
  ) => {
    let btnClass = rowIconBtnClass;
    if (danger === true) {
      btnClass = `flex size-8 items-center justify-center rounded-full transition-colors ${
        disabled
          ? 'cursor-not-allowed text-slate-300 dark:text-neutral-600'
          : 'cursor-pointer text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
      }`;
    } else if (danger === 'amber') {
      btnClass =
        'flex size-8 cursor-pointer items-center justify-center rounded-full text-amber-600 transition-colors hover:bg-amber-50 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/40';
    }

    return (
      <SimpleTooltip content={label}>
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) {
              onClick(e);
            }
          }}
          aria-label={label}
          className={btnClass}
        >
          {icon}
        </button>
      </SimpleTooltip>
    );
  };

  const renderClassMenu = (
    cls: ProgramClass,
    clsMismatch?: { id: string; suggestedCode: string },
  ) => {
    const detailHref = `/dashboard/programs/${programId}/classes/${cls.id}`;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          title="Thao tác khác"
          aria-label={`Tùy chọn cho lớp ${cls.code}`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 data-[popup-open]:bg-slate-200/80 data-[popup-open]:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white dark:data-[popup-open]:bg-neutral-700"
        >
          <MoreVertical className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" className="min-w-[190px]">
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              router.push(detailHref);
            }}
          >
            <ExternalLink className="size-4 text-slate-500" />
            <span>Xem chi tiết lớp</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={(e) => handleCopyCode(e, cls.code)}>
            <Copy className="size-4 text-slate-500" />
            <span>Sao chép mã lớp</span>
          </DropdownMenuItem>
          {canManageClasses && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onEditClass(cls);
                }}
              >
                <Edit2 className="size-4 text-slate-500" />
                <span>Chỉnh sửa lớp</span>
              </DropdownMenuItem>
              {clsMismatch && (
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation();
                    onApplyClassSuggestion(cls.id, clsMismatch.suggestedCode);
                  }}
                >
                  <Lightbulb className="size-4 text-amber-500" />
                  <span>Gợi ý: {clsMismatch.suggestedCode}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                destructive
                disabled={cls.memberCount > 0}
                onClick={(e) => {
                  e.stopPropagation();
                  if (cls.memberCount === 0) {
                    onDeleteClass(cls);
                  }
                }}
              >
                <Trash2 className="size-4" />
                <span>{cls.memberCount > 0 ? 'Không thể xóa (có SV)' : 'Xóa lớp'}</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  if (classesLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm font-medium text-slate-500">
        Đang tải danh sách lớp học...
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
        <div className="bg-drive-blue-container text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl shadow-2xs">
          <Users className="size-7" />
        </div>
        <p className="text-fg text-base font-bold">Chưa có lớp nào trong chương trình</p>
        <p className="text-fg-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
          Tạo các lớp học KSTN để phân bổ sinh viên trúng tuyển và quản lý sĩ số theo từng khóa.
        </p>
        {canManageClasses && (
          <button
            type="button"
            onClick={onOpenAddClass}
            className="bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on mt-4 flex h-9 items-center gap-1.5 rounded-full px-4.5 text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="size-4" /> Tạo lớp học mới
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Grid View: Giữ nguyên style thẻ cũ nhưng bỏ viền ngoài */}
      <div
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
          viewMode === 'list' ? 'sm:hidden' : ''
        }`}
      >
        {classes.map((cls) => {
          const currentLimit = cls.capacity;
          const clsMismatch = mismatchedClasses?.find((m) => m.id === cls.id);
          const detailHref = `/dashboard/programs/${programId}/classes/${cls.id}`;

          const cardClasses = `group focus-visible:ring-accent/40 flex flex-col justify-between rounded-2xl p-4.5 shadow-2xs transition-all duration-200 outline-none hover:shadow-xs focus-visible:ring-2 ${
            clsMismatch ? 'bg-amber-50/90' : 'bg-drive-card hover:bg-drive-card-hover'
          } ${!isEditing ? 'active:bg-drive-card-hover cursor-pointer' : ''}`;

          return (
            <div
              key={cls.id}
              role={isEditing ? undefined : 'link'}
              tabIndex={isEditing ? undefined : 0}
              onClick={(e) => handleRowClick(e, cls.id)}
              onKeyDown={(e) =>
                handleInteractiveCardKeyDown(e, () => router.push(detailHref), isEditing)
              }
              className={cardClasses}
            >
              {/* Header thẻ: Icon + Tên lớp + Sĩ số + Menu 3 chấm chuẩn Google Drive */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="text-accent flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs dark:bg-neutral-700/70">
                    <Users className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="group-hover:text-accent truncate font-mono text-sm font-bold text-slate-900 transition-colors dark:text-neutral-100">
                        {cls.code}
                      </span>
                      {isStudent && (
                        <span className="shrink-0 rounded-full border border-emerald-300/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                          Lớp của bạn
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Sĩ số: {cls.memberCount}
                      {currentLimit ? ` / ${currentLimit}` : ''} SV
                    </p>
                  </div>
                </div>

                {/* Nút menu 3 chấm phong cách Google Drive M3 */}
                <div className="-mt-1 -mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {renderClassMenu(cls, clsMismatch)}
                </div>
              </div>

              {isEditing && canManageClasses ? (
                <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                  {clsMismatch && (
                    <div
                      className="group/clsBulb relative flex items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="flex size-7 items-center justify-center rounded-full text-amber-600 hover:bg-amber-100"
                        title="Xem gợi ý mã lớp"
                      >
                        <Lightbulb className="size-3.5" />
                      </button>
                      <div className="border-line bg-surface text-fg pointer-events-none absolute bottom-full left-0 z-30 mb-2 flex min-w-[220px] items-center justify-between gap-2 rounded-2xl border p-2.5 text-xs opacity-0 shadow-lg group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
                        <span className="truncate">
                          Gợi ý: <strong>{clsMismatch.suggestedCode}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onApplyClassSuggestion(cls.id, clsMismatch.suggestedCode);
                          }}
                          className="bg-drive-blue-container text-drive-blue-on-container rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          Áp dụng
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    {renderQuickAction(
                      'Chỉnh sửa mã lớp',
                      () => onEditClass(cls),
                      <Edit2 className="size-3.5" />,
                    )}
                    {renderQuickAction(
                      cls.memberCount > 0 ? 'Không thể xóa lớp đã có sinh viên' : 'Xóa lớp',
                      () => onDeleteClass(cls),
                      <Trash2 className="size-3.5" />,
                      cls.memberCount > 0,
                      true,
                    )}
                  </div>
                </div>
              ) : (
                <Link
                  href={detailHref}
                  onClick={(e) => e.stopPropagation()}
                  className="text-accent mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs font-semibold transition-colors dark:border-neutral-700/70"
                >
                  <span className="group-hover:underline">Xem chi tiết lớp</span>
                  <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {/* List View kiểu Google Drive thống nhất toàn hệ thống */}
      {viewMode === 'list' && (
        <div className="hidden sm:block" role="table" aria-label="Danh sách lớp học">
          <div
            role="row"
            className="table-header-brand grid grid-cols-12 items-center gap-3 rounded-t-2xl border-b px-4 py-2.5 text-xs font-semibold select-none sm:text-sm"
          >
            <div role="columnheader" className="col-span-5 sm:col-span-4">
              Mã lớp
            </div>
            <div role="columnheader" className="col-span-3">
              Sĩ số
            </div>
            <div role="columnheader" className="col-span-2">
              Tiến độ
            </div>
            <div role="columnheader" className="col-span-2 pr-1 text-right sm:col-span-3">
              Thao tác
            </div>
          </div>
          <div className="w-full">
            {classes.map((cls) => {
              const currentLimit = cls.capacity;
              const fillPercent = currentLimit
                ? Math.min(100, Math.round((cls.memberCount / currentLimit) * 100))
                : 0;
              const isFull = Boolean(currentLimit && cls.memberCount >= currentLimit);
              let statusLabel = 'Chưa có sinh viên';
              if (isFull) {
                statusLabel = 'Đã đủ sĩ số';
              } else if (cls.memberCount > 0) {
                statusLabel = 'Đang có sinh viên';
              }
              const clsMismatch = mismatchedClasses?.find((m) => m.id === cls.id);
              const detailHref = `/dashboard/programs/${programId}/classes/${cls.id}`;

              return (
                <div
                  key={cls.id}
                  role="row"
                  onClick={(e) => handleRowClick(e, cls.id)}
                  className={`group grid min-h-12 grid-cols-12 items-center gap-3 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70 ${
                    isEditing ? '' : 'cursor-pointer'
                  }`}
                >
                  <div role="cell" className="col-span-5 min-w-0 pr-2 sm:col-span-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="group-hover:text-accent truncate font-mono text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                          {cls.code}
                        </span>
                        {clsMismatch && (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Chưa chuẩn
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                        {statusLabel}
                      </div>
                    </div>
                  </div>

                  <div role="cell" className="col-span-3 min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                      {cls.memberCount}
                      {currentLimit ? ` / ${currentLimit}` : ''} sinh viên
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                      {currentLimit ? `Tối đa ${currentLimit} SV` : 'Không giới hạn'}
                    </div>
                  </div>

                  <div role="cell" className="col-span-2 flex items-center gap-2.5">
                    <div className="h-1.5 w-full max-w-28 overflow-hidden rounded-full bg-slate-200/80 dark:bg-neutral-800">
                      <div
                        className="bg-accent h-full rounded-full"
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-neutral-400">
                      {fillPercent}%
                    </span>
                  </div>

                  <div
                    role="cell"
                    className="col-span-2 flex items-center justify-end gap-0.5 pr-1 sm:col-span-3"
                  >
                    <div
                      className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                        isEditing
                          ? 'opacity-100'
                          : 'pointer-events-none opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100'
                      }`}
                    >
                      {renderQuickAction(
                        'Xem chi tiết lớp',
                        () => router.push(detailHref),
                        <ExternalLink className="size-4" />,
                      )}
                      {renderQuickAction(
                        'Sao chép mã lớp',
                        (e) => handleCopyCode(e, cls.code),
                        <Copy className="size-4" />,
                      )}
                      {canManageClasses &&
                        clsMismatch &&
                        renderQuickAction(
                          `Gợi ý: ${clsMismatch.suggestedCode}`,
                          () => onApplyClassSuggestion(cls.id, clsMismatch.suggestedCode),
                          <Lightbulb className="size-4" />,
                          false,
                          'amber',
                        )}
                      {canManageClasses &&
                        renderQuickAction(
                          'Chỉnh sửa lớp',
                          () => onEditClass(cls),
                          <Edit2 className="size-4" />,
                        )}
                      {canManageClasses &&
                        renderQuickAction(
                          cls.memberCount > 0 ? 'Không thể xóa lớp có SV' : 'Xóa lớp',
                          () => onDeleteClass(cls),
                          <Trash2 className="size-4" />,
                          cls.memberCount > 0,
                          true,
                        )}
                    </div>
                    {renderClassMenu(cls, clsMismatch)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
