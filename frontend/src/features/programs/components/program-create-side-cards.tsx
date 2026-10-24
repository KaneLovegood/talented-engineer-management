'use client';

import { ExternalLink, Pencil, Plus, RefreshCw, Trash2, Users } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { CoordinatorNoticeCard } from '@/features/users/components/coordinator-notice-card';
import { notification } from '@/lib/notification';

interface EffectiveClass {
  capacity: string;
  code: string;
}

interface ProgramCreateSideCardsProps {
  effectiveClasses: EffectiveClass[];
  handleAddClass: () => void;
  handleFormatClassCodes: () => void;
  handleOpenEditClass: (index: number) => void;
  handleRemoveClass: (index: number) => void;
  numStudents: number;
  selectedMajor: unknown;
  suggestedClassCodes: string[];
}

export function ProgramCreateSideCards({
  effectiveClasses,
  handleAddClass,
  handleFormatClassCodes,
  handleOpenEditClass,
  handleRemoveClass,
  numStudents,
  selectedMajor,
  suggestedClassCodes,
}: ProgramCreateSideCardsProps) {
  return (
    <div className="flex h-full flex-col gap-5 lg:col-span-5">
      {/* Section 2: Scale & Classes */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="space-y-4">
          {numStudents > 0 && (
            <div className="text-accent flex items-center gap-2.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-medium sm:text-sm">
              <Users className="text-accent size-4 shrink-0" />
              <span>
                Chỉ tiêu dự kiến: <strong className="font-bold">{numStudents} sinh viên</strong>
              </span>
            </div>
          )}

          {/* Class List */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  DANH SÁCH LỚP HỌC ({effectiveClasses.length})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <SimpleTooltip
                  content="Tự động chuẩn hóa lại mã các lớp theo ngành và khóa"
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => handleFormatClassCodes()}
                    aria-label="Chuẩn hóa lại mã các lớp"
                    className="hover:text-accent flex size-7.5 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                  >
                    <RefreshCw className="size-3.5" />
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
                    className="bg-accent hover:bg-accent-strong flex size-7.5 items-center justify-center rounded-lg text-white shadow-2xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="size-4" />
                  </button>
                </SimpleTooltip>
              </div>
            </div>

            {effectiveClasses.length > 0 ? (
              <div className="flex max-h-[185px] min-h-[108px] flex-col gap-2 overflow-y-auto pr-1">
                {effectiveClasses.map(({ code: classCode, capacity }, index) => {
                  const hasMismatch = Boolean(
                    suggestedClassCodes[index] && classCode !== suggestedClassCodes[index],
                  );
                  return (
                    <div
                      key={index}
                      className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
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
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          Sĩ số: <strong className="text-slate-800">0/{capacity} SV</strong>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <SimpleTooltip content="Chỉnh sửa mã lớp và sĩ số" side="top">
                          <button
                            type="button"
                            onClick={() => handleOpenEditClass(index)}
                            aria-label="Chỉnh sửa mã lớp và sĩ số"
                            className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800"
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
              <div className="flex h-[108px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500 sm:text-sm">
                {!selectedMajor
                  ? 'Vui lòng chọn ngành để hiển thị lớp học.'
                  : 'Chưa có lớp nào. Nhấn "+ Thêm lớp" để tạo lớp học.'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Coordinator / Delegation Notice */}
      <CoordinatorNoticeCard targetType="program" />
    </div>
  );
}
