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
import type { ProgramClass } from '@/features/programs/types/programs.types';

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
  if (classesLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm font-medium text-slate-500">
        Đang tải danh sách lớp học...
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12">
        <div className="text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl bg-blue-50 shadow-2xs">
          <Users className="size-7" />
        </div>
        <p className="text-base font-bold text-slate-900">Chưa có lớp nào trong chương trình</p>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
          Tạo các lớp học KSTN để phân bổ sinh viên trúng tuyển và quản lý sĩ số theo từng khóa.
        </p>
        {canManageClasses && (
          <button
            type="button"
            onClick={onOpenAddClass}
            className="bg-drive-blue hover:bg-drive-blue-hover mt-4 flex h-9 items-center gap-1.5 rounded-full px-4.5 text-xs font-semibold text-white shadow-xs transition-colors"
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

          const cardInner = (
            <>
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
                <div className="-mt-1 -mr-1 shrink-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      type="button"
                      title="Thao tác khác"
                      aria-label={`Tùy chọn cho lớp ${cls.code}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
                    >
                      <MoreVertical className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="bottom" align="end" className="min-w-[190px]">
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/dashboard/programs/${programId}/classes/${cls.id}`);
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
                </div>
              </div>

              {isEditing && canManageClasses ? (
                <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                  {clsMismatch && (
                    <div className="group/clsBulb relative flex items-center">
                      <button
                        type="button"
                        className="flex size-7 items-center justify-center rounded-full text-amber-600 hover:bg-amber-100"
                        title="Xem gợi ý mã lớp"
                      >
                        <Lightbulb className="size-3.5" />
                      </button>
                      <div className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 flex min-w-[220px] items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 opacity-0 shadow-lg group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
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
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditClass(cls);
                      }}
                      title="Chỉnh sửa mã lớp"
                      className="flex size-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-black/10 hover:text-slate-900 active:bg-black/15 dark:hover:bg-white/15 dark:hover:text-white"
                    >
                      <Edit2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={cls.memberCount > 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (cls.memberCount === 0) {
                          onDeleteClass(cls);
                        }
                      }}
                      title={cls.memberCount > 0 ? 'Không thể xóa lớp đã có sinh viên' : 'Xóa lớp'}
                      className={`flex size-7 items-center justify-center rounded-full ${
                        cls.memberCount > 0
                          ? 'cursor-not-allowed text-slate-300'
                          : 'text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <Link
                  href={`/dashboard/programs/${programId}/classes/${cls.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-accent mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs font-semibold dark:border-neutral-700/70"
                >
                  <span className="group-hover:underline">Xem chi tiết lớp</span>
                  <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              )}
            </>
          );

          const cardClasses = `group flex flex-col justify-between rounded-2xl p-4.5 transition-all duration-200 shadow-2xs hover:shadow-xs ${
            clsMismatch ? 'bg-amber-50/90' : 'bg-drive-card hover:bg-drive-card-hover'
          } ${!isEditing ? 'cursor-pointer' : ''}`;

          return (
            <div
              key={cls.id}
              onClick={(e) => {
                if (isEditing) {
                  return;
                }
                const target = e.target as HTMLElement;
                if (
                  target.closest('button, [role="menuitem"], [data-slot="dropdown-menu-trigger"]')
                ) {
                  return;
                }
                router.push(`/dashboard/programs/${programId}/classes/${cls.id}`);
              }}
              className={cardClasses}
            >
              {cardInner}
            </div>
          );
        })}
      </div>

      {/* List View kiểu Google Drive: không viền hộp, dòng kẻ mảnh, hover xám, cả dòng bấm được */}
      {viewMode === 'list' && (
        <div className="hidden sm:block" role="table" aria-label="Danh sách lớp học">
          <div
            role="row"
            className="grid grid-cols-12 border-b border-slate-200 px-3 py-3 text-sm font-medium text-slate-600"
          >
            <span role="columnheader" className="col-span-4">
              Mã lớp
            </span>
            <span role="columnheader" className="col-span-3">
              Sĩ số
            </span>
            <span role="columnheader" className="col-span-4">
              Tiến độ
            </span>
            <span role="columnheader" className="sr-only col-span-1">
              Thao tác
            </span>
          </div>
          <div>
            {classes.map((cls) => {
              const currentLimit = cls.capacity;
              const fillPercent = currentLimit
                ? Math.min(100, Math.round((cls.memberCount / currentLimit) * 100))
                : 0;
              const detailHref = `/dashboard/programs/${programId}/classes/${cls.id}`;

              return (
                <div
                  key={cls.id}
                  role="row"
                  onClick={(e) => {
                    if (isEditing) {
                      return;
                    }
                    if (
                      (e.target as HTMLElement).closest(
                        'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"]',
                      )
                    ) {
                      return;
                    }
                    router.push(detailHref);
                  }}
                  className={`hover:bg-accent-soft/60 grid h-12 grid-cols-12 items-center border-b border-slate-200/80 px-3 text-sm text-slate-700 transition-colors ${
                    isEditing ? '' : 'cursor-pointer'
                  }`}
                >
                  <div role="cell" className="col-span-4 flex min-w-0 items-center gap-3">
                    <Users className="text-drive-blue size-5 shrink-0" aria-hidden="true" />
                    <span className="truncate font-mono font-medium text-slate-900">
                      {cls.code}
                    </span>
                  </div>
                  <div role="cell" className="col-span-3">
                    <span className="font-medium text-slate-900">{cls.memberCount}</span>
                    {currentLimit ? ` / ${currentLimit}` : ''} SV
                  </div>
                  <div role="cell" className="col-span-4 flex items-center gap-2">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="bg-drive-blue h-full rounded-full"
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs text-slate-500">{fillPercent}%</span>
                  </div>
                  <div role="cell" className="col-span-1 flex items-center justify-end gap-1">
                    {!isEditing ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          type="button"
                          title="Thao tác khác"
                          aria-label={`Tùy chọn cho lớp ${cls.code}`}
                          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="bottom" align="end" className="min-w-[190px]">
                          <DropdownMenuItem onClick={() => router.push(detailHref)}>
                            <ExternalLink className="size-4 text-slate-500" />
                            <span>Xem chi tiết lớp</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => handleCopyCode(e, cls.code)}>
                            <Copy className="size-4 text-slate-500" />
                            <span>Sao chép mã lớp</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditClass(cls)}
                          title="Chỉnh sửa mã lớp"
                          className="flex size-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-black/10 hover:text-slate-900 active:bg-black/15 dark:hover:bg-white/15 dark:hover:text-white"
                        >
                          <Edit2 className="size-4" />
                        </button>
                        <button
                          type="button"
                          disabled={cls.memberCount > 0}
                          onClick={() => {
                            if (cls.memberCount === 0) {
                              onDeleteClass(cls);
                            }
                          }}
                          className={`flex size-8 items-center justify-center rounded-full ${
                            cls.memberCount > 0
                              ? 'cursor-not-allowed text-slate-300'
                              : 'text-rose-600 hover:bg-rose-50'
                          }`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </>
                    )}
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
