'use client';

import { Copy, Edit2, Lightbulb, MoreVertical, RefreshCw, Trash2, Users, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { DriveAddButton } from '@/components/ui/drive-add-button';
import { DriveSurface } from '@/components/ui/drive-surface';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';

import type { EffectiveClassItem } from '../hooks/use-program-create';

interface ProgramCreateClassesSectionProps {
  editingClassIndex: number | null;
  effectiveClasses: EffectiveClassItem[];
  handleAddClass: () => void;
  handleFormatClassCodes: () => void;
  handleOpenEditClass: (index: number) => void;
  handleRemoveClass: (index: number) => void;
  handleSaveEditClass: () => void;
  highlightedField?: string | null;
  onCloseEditClass: () => void;
  setTempClassCapacity: (value: string) => void;
  setTempClassCode: (value: string) => void;
  suggestedClassCodes: string[];
  tempClassCapacity: string;
  tempClassCode: string;
}

export function ProgramCreateClassesSection({
  editingClassIndex,
  effectiveClasses,
  handleAddClass,
  handleFormatClassCodes,
  handleOpenEditClass,
  handleRemoveClass,
  handleSaveEditClass,
  highlightedField,
  onCloseEditClass,
  setTempClassCapacity,
  setTempClassCode,
  suggestedClassCodes,
  tempClassCapacity,
  tempClassCode,
}: ProgramCreateClassesSectionProps) {
  const [viewMode, setViewMode] = usePersistentViewMode(
    'kstn_view_mode_program_create_classes',
    'grid',
  );

  const handleCopyCode = async (e: React.MouseEvent, code: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Đã sao chép mã lớp: ${code}`);
    } catch {
      toast.error('Không thể sao chép vào bộ nhớ tạm');
    }
  };

  return (
    <DriveSurface
      as="section"
      id="program-classes-section"
      className={`scroll-mt-24 shadow-2xs transition-all duration-300 sm:p-6 ${
        highlightedField === 'classes'
          ? 'border-amber-500 bg-amber-50/30 ring-4 ring-amber-400/80'
          : ''
      }`}
    >
      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
        <div className="flex items-center">
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-slate-800 uppercase">
            <span>Các lớp học</span>
            <span
              title={`${effectiveClasses.length} lớp học`}
              className="bg-drive-blue-container text-drive-blue-on-container inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
            >
              {effectiveClasses.length}
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <SimpleTooltip content="Chuẩn hóa lại mã các lớp theo ngành và khóa" side="top">
            <Button
              variant="drive-outline"
              shape="pill"
              type="button"
              onClick={handleFormatClassCodes}
              aria-label="Chuẩn hóa lại mã các lớp"
              className="hover:text-drive-blue inline-flex h-8 items-center gap-1 px-3 text-xs font-semibold"
            >
              <RefreshCw className="size-3.5" />
              <span className="hidden sm:inline">Chuẩn hóa</span>
            </Button>
          </SimpleTooltip>

          <DriveAddButton
            label="Thêm lớp"
            tooltip={effectiveClasses.length >= 26 ? 'Tối đa 26 lớp học' : 'Tạo lớp học mới'}
            onClick={handleAddClass}
            disabled={effectiveClasses.length >= 26}
          />

          {/* Grid / List Switcher */}
          <ViewModeSwitch
            label="Chế độ hiển thị lớp học"
            value={viewMode}
            onChange={setViewMode}
            className="hidden sm:flex"
            compact
          />
        </div>
      </div>

      {effectiveClasses.length === 0 ? (
        <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
          <div className="bg-drive-blue-container text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl shadow-2xs">
            <Users className="size-7" />
          </div>
          <p className="text-fg text-base font-bold">Chưa có lớp nào</p>
          <p className="text-fg-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
            Nhấn nút &ldquo;Thêm lớp&rdquo; ở góc trên để tạo lớp học KSTN mới cho chương trình.
          </p>
        </div>
      ) : (
        <>
          {/* Grid View */}
          <div
            className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
              viewMode === 'list' ? 'sm:hidden' : ''
            }`}
          >
            {effectiveClasses.map((cls, index) => {
              const hasMismatch = Boolean(
                suggestedClassCodes[index] && cls.code !== suggestedClassCodes[index],
              );
              return (
                <div
                  key={index}
                  className={`group flex flex-col justify-between rounded-2xl p-4.5 shadow-2xs transition-all duration-200 hover:shadow-xs ${
                    hasMismatch
                      ? 'bg-amber-50/90'
                      : 'bg-drive-card hover:bg-drive-card-hover dark:bg-neutral-800/60 dark:hover:bg-neutral-800'
                  }`}
                >
                  <div>
                    {/* Header: Icon + Code + Sĩ số + 3-dots menu chuẩn Google Workspace */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="text-accent flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs dark:bg-neutral-700/70">
                          <Users className="size-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="group-hover:text-accent block truncate font-mono text-sm font-bold text-slate-900 transition-colors dark:text-neutral-100">
                            {cls.code || (
                              <span className="font-sans text-xs font-normal text-slate-400 italic">
                                Lớp {index + 1}
                              </span>
                            )}
                          </span>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Sĩ số tối đa: {cls.capacity} SV
                          </p>
                        </div>
                      </div>

                      {/* 3-dots Menu phong cách Google Drive M3 */}
                      <div className="-mt-1 -mr-1 shrink-0">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            type="button"
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
                            title="Tùy chọn lớp học"
                          >
                            <MoreVertical className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="min-w-[190px] rounded-xl p-1 shadow-lg"
                          >
                            <DropdownMenuItem
                              onClick={(e) => handleCopyCode(e, cls.code)}
                              className="gap-2 text-xs"
                            >
                              <Copy className="size-3.5 text-slate-500" />
                              <span>Sao chép mã lớp</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleOpenEditClass(index)}
                              className="gap-2 text-xs"
                            >
                              <Edit2 className="size-3.5 text-slate-500" />
                              <span>Chỉnh sửa thông tin</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={effectiveClasses.length <= 1}
                              onClick={() => handleRemoveClass(index)}
                              className="gap-2 text-xs text-rose-600 focus:bg-rose-50 focus:text-rose-700 disabled:opacity-40"
                            >
                              <Trash2 className="size-3.5 text-rose-600" />
                              <span>Xóa lớp học</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>

                  {/* Footer thẻ: Đồng bộ chuẩn Google Workspace với nút chỉnh sửa & xóa */}
                  <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 dark:border-neutral-700/70">
                    {hasMismatch ? (
                      <div className="group/clsBulb relative flex items-center">
                        <button
                          type="button"
                          className="flex size-7 items-center justify-center rounded-full text-amber-600 hover:bg-amber-100"
                          title="Xem gợi ý mã lớp"
                        >
                          <Lightbulb className="size-3.5" />
                        </button>
                        <div className="border-line bg-surface text-fg pointer-events-none absolute bottom-full left-0 z-30 mb-2 flex min-w-[220px] items-center justify-between gap-2 rounded-2xl border p-2.5 text-xs opacity-0 shadow-lg group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
                          <span className="truncate">
                            Gợi ý: <strong>{suggestedClassCodes[index]}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTempClassCode(suggestedClassCodes[index]);
                              handleOpenEditClass(index);
                            }}
                            className="bg-drive-blue-container text-drive-blue-on-container rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          >
                            Áp dụng
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditClass(index)}
                        title="Chỉnh sửa thông tin lớp"
                        className="flex size-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-black/10 hover:text-slate-900 active:bg-black/15 dark:hover:bg-white/15 dark:hover:text-white"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={effectiveClasses.length <= 1}
                        onClick={() => handleRemoveClass(index)}
                        title={
                          effectiveClasses.length <= 1
                            ? 'Chương trình cần ít nhất 1 lớp'
                            : 'Xóa lớp'
                        }
                        className={`flex size-7 items-center justify-center rounded-full ${
                          effectiveClasses.length <= 1
                            ? 'cursor-not-allowed text-slate-300 dark:text-neutral-600'
                            : 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        }`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* List View on Desktop: Kiểu Google Drive thống nhất toàn hệ thống */}
          <div
            className={`hidden ${viewMode === 'list' ? 'sm:block' : ''}`}
            role="table"
            aria-label="Danh sách lớp học"
          >
            <div
              role="row"
              className="table-header-brand grid grid-cols-12 items-center gap-3 rounded-t-2xl border-b px-4 py-2.5 text-xs font-semibold select-none sm:text-sm"
            >
              <span role="columnheader" className="col-span-5">
                Mã lớp
              </span>
              <span role="columnheader" className="col-span-4">
                Sĩ số tối đa
              </span>
              <span role="columnheader" className="col-span-3 pr-1 text-right">
                Thao tác
              </span>
            </div>

            <div className="w-full">
              {effectiveClasses.map((cls, index) => {
                const hasMismatch = Boolean(
                  suggestedClassCodes[index] && cls.code !== suggestedClassCodes[index],
                );
                return (
                  <div
                    key={index}
                    role="row"
                    className="group grid min-h-12 grid-cols-12 items-center gap-3 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                  >
                    <div role="cell" className="col-span-5 flex min-w-0 items-start gap-2.5">
                      <span
                        className="mt-1.5 block size-2 shrink-0 rounded-full bg-blue-500"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="group-hover:text-accent truncate font-mono text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {cls.code || `Lớp ${index + 1}`}
                          </span>
                          {hasMismatch && (
                            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              Chưa chuẩn
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          Lớp dự kiến tạo
                        </div>
                      </div>
                    </div>
                    <div role="cell" className="col-span-4 min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                        {cls.capacity} sinh viên
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                        Sĩ số tối đa
                      </div>
                    </div>
                    <div
                      role="cell"
                      className="col-span-3 flex items-center justify-end gap-1 pr-1"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenEditClass(index)}
                        title="Chỉnh sửa mã & sĩ số"
                        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                      >
                        <Edit2 className="size-4" />
                      </button>
                      <button
                        type="button"
                        disabled={effectiveClasses.length <= 1}
                        onClick={() => handleRemoveClass(index)}
                        title={
                          effectiveClasses.length <= 1
                            ? 'Chương trình cần ít nhất 1 lớp'
                            : 'Xóa lớp'
                        }
                        className={`flex size-8 items-center justify-center rounded-full transition-colors ${
                          effectiveClasses.length <= 1
                            ? 'cursor-not-allowed text-slate-300 dark:text-neutral-600'
                            : 'cursor-pointer text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        }`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Edit Class Modal - Sửa được cả mã và sĩ số */}
      {editingClassIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Chỉnh sửa thông tin lớp {editingClassIndex + 1}
              </h3>
              <button
                type="button"
                onClick={onCloseEditClass}
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <FormField label="MÃ LỚP" required>
                  <Input
                    value={tempClassCode}
                    onChange={(e) =>
                      setTempClassCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))
                    }
                    placeholder="Ví dụ: DHKTPM21AKSTN"
                    className="font-mono text-xs uppercase sm:text-sm"
                    autoFocus
                  />
                </FormField>
                {suggestedClassCodes[editingClassIndex] &&
                  tempClassCode !== suggestedClassCodes[editingClassIndex] && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-amber-800">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                        <span className="truncate">
                          Gợi ý:{' '}
                          <strong className="font-mono font-semibold">
                            {suggestedClassCodes[editingClassIndex]}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTempClassCode(suggestedClassCodes[editingClassIndex])}
                        className="bg-surface shrink-0 rounded-full border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
                      >
                        Áp dụng
                      </button>
                    </div>
                  )}
              </div>

              <div>
                <FormField label="SĨ SỐ TỐI ĐA" required>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={tempClassCapacity}
                    onChange={(e) => setTempClassCapacity(e.target.value)}
                    placeholder="20"
                    className="text-xs sm:text-sm"
                  />
                </FormField>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onCloseEditClass}
                className="h-9 rounded-full px-4 text-xs font-semibold sm:text-sm"
              >
                Hủy
              </Button>
              <Button
                variant="drive-primary"
                shape="pill"
                type="button"
                onClick={handleSaveEditClass}
                className="h-9 px-4.5 text-xs font-semibold sm:text-sm"
              >
                Lưu thay đổi
              </Button>
            </div>
          </div>
        </div>
      )}
    </DriveSurface>
  );
}
