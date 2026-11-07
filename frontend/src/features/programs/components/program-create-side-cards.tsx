'use client';

import { CalendarPlus, LoaderCircle, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { CoordinatorNoticeCard } from '@/features/users/components/coordinator-notice-card';

interface EffectiveClass {
  capacity: string;
  code: string;
}

interface ProgramCreateSideCardsProps {
  canCreateWithDraftCycle: boolean;
  effectiveClasses: EffectiveClass[];
  handleAddClass: () => void;
  handleFormatClassCodes: () => void;
  handleOpenEditClass: (index: number) => void;
  handleRemoveClass: (index: number) => void;
  isCreatingWithDraftCycle: boolean;
  selectedMajor: unknown;
  suggestedClassCodes: string[];
}

// Cột phải của form tạo chương trình: danh sách lớp học + phân quyền người phụ trách.
// Cùng khung thẻ với trang chi tiết chương trình để 2 màn hình đồng nhất.
export function ProgramCreateSideCards({
  canCreateWithDraftCycle,
  effectiveClasses,
  handleAddClass,
  handleFormatClassCodes,
  handleOpenEditClass,
  handleRemoveClass,
  isCreatingWithDraftCycle,
  selectedMajor,
  suggestedClassCodes,
}: ProgramCreateSideCardsProps) {
  return (
    <div className="flex h-full flex-col gap-5">
      {/* Section 2: Scale & Classes */}
      <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            DANH SÁCH LỚP HỌC ({effectiveClasses.length})
          </span>
          <div className="flex items-center gap-1.5">
            <SimpleTooltip content="Tự động chuẩn hóa lại mã các lớp theo ngành và khóa" side="top">
              <button
                type="button"
                onClick={() => handleFormatClassCodes()}
                aria-label="Chuẩn hóa lại mã các lớp"
                className="hover:text-accent inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <RefreshCw className="size-3" />
                Chuẩn hóa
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
                className="bg-accent hover:bg-accent-strong inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-white shadow-2xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="size-3" />
                Thêm lớp
              </button>
            </SimpleTooltip>
          </div>
        </div>

        {effectiveClasses.length > 0 ? (
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
            {effectiveClasses.map(({ code: classCode, capacity }, index) => {
              const hasMismatch = Boolean(
                suggestedClassCodes[index] && classCode !== suggestedClassCodes[index],
              );
              return (
                <div
                  key={index}
                  className={`flex shrink-0 flex-col gap-2 rounded-xl border p-3 text-xs transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    hasMismatch
                      ? 'border-slate-300 bg-amber-50/25'
                      : 'border-slate-200/80 bg-slate-50/60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-accent block font-mono text-xs font-bold">
                      {classCode || (
                        <span className="font-sans text-[11px] font-normal text-slate-400 italic">
                          Lớp {index + 1}: Tự sinh khi chọn ngành
                        </span>
                      )}
                    </span>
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
                        className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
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
                        className={`rounded p-1 transition-colors ${
                          effectiveClasses.length <= 1
                            ? 'cursor-not-allowed text-slate-300'
                            : 'text-rose-500 hover:bg-rose-100 hover:text-rose-700'
                        }`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </SimpleTooltip>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500 sm:text-sm">
            {!selectedMajor
              ? 'Vui lòng chọn ngành để hiển thị lớp học.'
              : 'Chưa có lớp nào. Nhấn "+ Thêm lớp" để tạo lớp học.'}
          </div>
        )}
      </div>

      {/* Section 3: Coordinator / Delegation Notice */}
      <CoordinatorNoticeCard
        footerAction={
          canCreateWithDraftCycle ? (
            <div>
              <Button
                type="submit"
                value="with-draft-cycle"
                disabled={isCreatingWithDraftCycle}
                className="bg-accent hover:bg-accent-strong h-9 w-full justify-center text-xs font-semibold text-white shadow-2xs"
              >
                {isCreatingWithDraftCycle ? (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <CalendarPlus className="mr-1.5 size-3.5" />
                )}
                Tạo kèm đợt xét duyệt
              </Button>
              <p className="mt-1.5 text-center text-[11px] leading-relaxed text-slate-500">
                Chương trình sẽ được kích hoạt và tạo sẵn một đợt xét tuyển nháp để bạn cấu hình
                tiếp.
              </p>
            </div>
          ) : undefined
        }
        targetType="program"
      />
    </div>
  );
}
