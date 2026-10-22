'use client';

import { ExternalLink, Pencil, Plus, RefreshCw, Trash2, Users } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { notification } from '@/lib/notification';

interface EffectiveClass {
  capacity: string;
  code: string;
}

interface ProgramCreateClassesCardProps {
  effectiveClasses: EffectiveClass[];
  handleAddClass: () => void;
  handleFormatClassCodes: () => void;
  handleOpenEditClass: (index: number) => void;
  handleRemoveClass: (index: number) => void;
  numStudents: number;
  selectedMajor: unknown;
  suggestedClassCodes: string[];
}

export function ProgramCreateClassesCard({
  effectiveClasses,
  handleAddClass,
  handleFormatClassCodes,
  handleOpenEditClass,
  handleRemoveClass,
  numStudents,
  selectedMajor,
  suggestedClassCodes,
}: ProgramCreateClassesCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
      {/* Header: Title + Quota + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <span className="text-xs font-bold tracking-wider text-slate-800 uppercase sm:text-sm">
            DANH SÁCH LỚP HỌC ({effectiveClasses.length})
          </span>
          {numStudents > 0 && (
            <span className="text-accent inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold">
              <Users className="size-3.5" />
              <span>
                Chỉ tiêu dự kiến: <strong className="font-bold">{numStudents} sinh viên</strong>
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <SimpleTooltip content="Tự động chuẩn hóa lại mã các lớp theo ngành và khóa" side="top">
            <button
              type="button"
              onClick={() => handleFormatClassCodes()}
              aria-label="Chuẩn hóa lại mã các lớp"
              className="hover:text-accent inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <RefreshCw className="size-3.5" />
              <span className="hidden sm:inline">Chuẩn hóa mã</span>
            </button>
          </SimpleTooltip>
          <SimpleTooltip
            content={effectiveClasses.length >= 26 ? 'Tối đa 26 lớp học' : 'Thêm lớp học mới'}
            side="top"
          >
            <button
              type="button"
              onClick={handleAddClass}
              disabled={effectiveClasses.length >= 26}
              aria-label="Thêm lớp học mới"
              className="bg-accent hover:bg-accent-strong inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-2xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="size-3.5" />
              <span>Thêm lớp</span>
            </button>
          </SimpleTooltip>
        </div>
      </div>

      {/* Classes Grid */}
      <div className="mt-4">
        {effectiveClasses.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {effectiveClasses.map(({ code: classCode, capacity }, index) => {
              const hasMismatch = Boolean(
                suggestedClassCodes[index] && classCode !== suggestedClassCodes[index],
              );
              return (
                <div
                  key={index}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
                    hasMismatch
                      ? 'border-slate-300 bg-amber-50/25'
                      : 'border-slate-200/80 bg-slate-50/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-accent font-mono text-xs font-bold">
                        {classCode || (
                          <span className="font-sans text-[11px] font-normal text-slate-400 italic">
                            Lớp {index + 1}: Tự sinh khi chọn ngành
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Sĩ số: <strong className="text-slate-800">0/{capacity} SV</strong>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <SimpleTooltip content="Chỉnh sửa mã lớp và sĩ số" side="top">
                      <button
                        type="button"
                        onClick={() => handleOpenEditClass(index)}
                        aria-label="Chỉnh sửa mã lớp và sĩ số"
                        className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </SimpleTooltip>
                    <SimpleTooltip
                      content={
                        effectiveClasses.length <= 1
                          ? 'Chương trình cần có ít nhất 1 lớp học'
                          : `Xóa lớp ${index + 1}`
                      }
                      side="top"
                    >
                      <button
                        type="button"
                        onClick={() => handleRemoveClass(index)}
                        disabled={effectiveClasses.length <= 1}
                        aria-label={`Xóa lớp ${index + 1}`}
                        className={`rounded p-1.5 transition-colors ${
                          effectiveClasses.length <= 1
                            ? 'cursor-not-allowed text-slate-300'
                            : 'text-rose-500 hover:bg-rose-100 hover:text-rose-700'
                        }`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </SimpleTooltip>
                    <SimpleTooltip
                      content="Danh sách sinh viên (khả dụng sau khi tạo chương trình)"
                      side="top"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          notification.info(
                            'Danh sách sinh viên sẽ khả dụng sau khi chương trình được tạo thành công.',
                          )
                        }
                        aria-label="Danh sách sinh viên"
                        className="border-accent/30 text-accent hover:bg-accent flex items-center gap-1 rounded border bg-white px-2 py-1 text-[11px] font-semibold hover:text-white"
                      >
                        <ExternalLink className="size-3" /> SV
                      </button>
                    </SimpleTooltip>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-500 sm:text-sm">
            {!selectedMajor
              ? 'Vui lòng chọn ngành để hiển thị lớp học.'
              : 'Chưa có lớp nào. Nhấn "+ Thêm lớp" để tạo lớp học.'}
          </div>
        )}
      </div>
    </div>
  );
}
