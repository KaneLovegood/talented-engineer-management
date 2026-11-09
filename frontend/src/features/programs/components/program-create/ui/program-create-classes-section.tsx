'use client';

import {
  Copy,
  Edit2,
  LayoutGrid,
  Lightbulb,
  List,
  MoreVertical,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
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

import type { EffectiveClassItem } from '../hooks/use-program-create';

interface ProgramCreateClassesSectionProps {
  editingClassIndex: number | null;
  effectiveClasses: EffectiveClassItem[];
  handleAddClass: () => void;
  handleFormatClassCodes: () => void;
  handleOpenEditClass: (index: number) => void;
  handleRemoveClass: (index: number) => void;
  handleSaveEditClass: () => void;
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
  onCloseEditClass,
  setTempClassCapacity,
  setTempClassCode,
  suggestedClassCodes,
  tempClassCapacity,
  tempClassCode,
}: ProgramCreateClassesSectionProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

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
    <section className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4.5 shadow-2xs sm:p-6">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
        <div className="flex items-center">
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-slate-800 uppercase">
            <span>Danh sách lớp học</span>
            <span
              title={`${effectiveClasses.length} lớp học`}
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D3E3FD] px-2 font-mono text-xs font-bold text-[#041E49]"
            >
              {effectiveClasses.length}
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <SimpleTooltip content="Chuẩn hóa lại mã các lớp theo ngành và khóa" side="top">
            <button
              type="button"
              onClick={handleFormatClassCodes}
              aria-label="Chuẩn hóa lại mã các lớp"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-300/80 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-[#0B57D0]"
            >
              <RefreshCw className="size-3.5" />
              <span className="hidden sm:inline">Chuẩn hóa</span>
            </button>
          </SimpleTooltip>

          <SimpleTooltip
            content={effectiveClasses.length >= 26 ? 'Tối đa 26 lớp học' : 'Tạo lớp học mới'}
            side="top"
          >
            <button
              type="button"
              onClick={handleAddClass}
              disabled={effectiveClasses.length >= 26}
              title="Thêm lớp học"
              aria-label="Thêm lớp học"
              className="flex h-8 items-center gap-1.5 rounded-full bg-[#0B57D0] px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0842A0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="size-3.5" />
              <span>Thêm lớp</span>
            </button>
          </SimpleTooltip>

          {/* Grid / List Switcher */}
          <div
            role="group"
            aria-label="Chế độ hiển thị lớp học"
            className="hidden items-center rounded-full border border-slate-300/80 bg-white p-0.5 shadow-2xs sm:flex"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Chế độ danh sách"
              className={`flex size-7 items-center justify-center rounded-full transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#D3E3FD] text-[#041E49]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Chế độ lưới thẻ"
              className={`flex size-7 items-center justify-center rounded-full transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#D3E3FD] text-[#041E49]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {effectiveClasses.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12">
          <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0B57D0] shadow-2xs">
            <Users className="size-7" />
          </div>
          <p className="text-base font-bold text-slate-900">Chưa có lớp nào</p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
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
                  className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-2xs transition-all hover:border-slate-300/90 hover:shadow-xs ${
                    hasMismatch ? 'border-amber-300/90 bg-amber-50/20' : 'border-slate-200/80'
                  }`}
                >
                  <div>
                    {/* Header: Icon + Code + Sĩ số + 3-dots menu */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0B57D0] shadow-2xs">
                          <Users className="size-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block truncate font-mono text-sm font-bold text-slate-900 transition-colors group-hover:text-[#0B57D0]">
                            {cls.code || (
                              <span className="font-sans text-xs font-normal text-slate-400 italic">
                                Lớp {index + 1}
                              </span>
                            )}
                          </span>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Sĩ số tối đa:{' '}
                            <strong className="text-slate-800">{cls.capacity} SV</strong>
                          </p>
                        </div>
                      </div>

                      {/* 3-dots Menu phong cách Google Drive */}
                      <div className="-mt-1 -mr-1 shrink-0">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            type="button"
                            className="flex size-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none"
                            title="Tùy chọn lớp học"
                          >
                            <MoreVertical className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-48 rounded-xl p-1 shadow-lg"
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

                    {/* Mismatch suggestion banner */}
                    {hasMismatch && (
                      <div className="mt-3 flex items-center justify-between gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 p-2 text-xs text-amber-800">
                        <div className="flex min-w-0 items-center gap-1">
                          <Lightbulb className="size-3 shrink-0 text-amber-600" />
                          <span className="truncate">
                            Gợi ý: <strong>{suggestedClassCodes[index]}</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTempClassCode(suggestedClassCodes[index]);
                            handleOpenEditClass(index);
                          }}
                          className="shrink-0 rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          Chỉnh
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                    Lớp thứ {index + 1}
                  </div>
                </div>
              );
            })}
          </div>

          {/* List View on Desktop */}
          <div
            className={`hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs ${
              viewMode === 'list' ? 'sm:block' : ''
            }`}
          >
            <div className="grid grid-cols-12 items-center gap-3 border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-[11px] font-semibold tracking-wider text-slate-600 uppercase">
              <div className="col-span-1 text-center">STT</div>
              <div className="col-span-5">Mã lớp học</div>
              <div className="col-span-3">Sĩ số tối đa</div>
              <div className="col-span-3 text-right">Tùy chọn</div>
            </div>

            <div className="divide-y divide-slate-100">
              {effectiveClasses.map((cls, index) => {
                const hasMismatch = Boolean(
                  suggestedClassCodes[index] && cls.code !== suggestedClassCodes[index],
                );
                return (
                  <div
                    key={index}
                    className="grid grid-cols-12 items-center gap-3 px-4 py-3 text-xs transition-colors hover:bg-slate-50/80"
                  >
                    <div className="col-span-1 text-center font-mono font-semibold text-slate-400">
                      {index + 1}
                    </div>
                    <div className="col-span-5 flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">{cls.code}</span>
                      {hasMismatch && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Chưa chuẩn
                        </span>
                      )}
                    </div>
                    <div className="col-span-3 font-medium text-slate-700">{cls.capacity} SV</div>
                    <div className="col-span-3 flex items-center justify-end gap-1">
                      <SimpleTooltip content="Chỉnh sửa mã & sĩ số" side="top">
                        <button
                          type="button"
                          onClick={() => handleOpenEditClass(index)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip content="Xóa lớp học" side="top">
                        <button
                          type="button"
                          disabled={effectiveClasses.length <= 1}
                          onClick={() => handleRemoveClass(index)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </SimpleTooltip>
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
                        className="shrink-0 rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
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
                type="button"
                onClick={handleSaveEditClass}
                className="h-9 rounded-full bg-[#0B57D0] px-4.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0842A0] sm:text-sm"
              >
                Lưu thay đổi
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
