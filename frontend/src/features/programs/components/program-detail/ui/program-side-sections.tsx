'use client';

import {
  Edit,
  ExternalLink,
  Info,
  Lightbulb,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type { ProgramClass } from '@/features/programs/types/programs.types';

interface ProgramSideSectionsProps {
  assignedCoordinators: Array<{
    email?: string;
    id: string;
    institutionalCode?: string;
    name: string;
  }>;
  canCreateCycle: boolean;
  canManageClasses: boolean;
  classes: ProgramClass[];
  classesLoading: boolean;
  currentEditCoordinators: Array<{ id: string; institutionalCode?: string; name: string }>;
  cyclesLoading: boolean;
  isEditing: boolean;
  isStudent: boolean;
  mismatchedClasses: Array<{ id: string; suggestedCode: string }>;
  onApplyClassSuggestion: (classId: string, suggestedCode: string) => void;
  onDeleteClass: (cls: ProgramClass) => void;
  onEditClass: (cls: ProgramClass) => void;
  onOpenAddClass: () => void;
  onOpenCoordinatorModal: () => void;
  onRemoveCoordinator: (id: string) => void;
  programCycles: Array<{ academicYear?: string; id: string; name: string }>;
  programId: string;
}

// Cột phải: lớp học + người phụ trách + đợt xét duyệt,
// tách từ program-detail-view.tsx (không đổi UI).
export function ProgramSideSections({
  assignedCoordinators,
  canCreateCycle,
  canManageClasses,
  classes,
  classesLoading,
  currentEditCoordinators,
  cyclesLoading,
  isEditing,
  isStudent,
  mismatchedClasses,
  onApplyClassSuggestion,
  onDeleteClass,
  onEditClass,
  onOpenAddClass,
  onOpenCoordinatorModal,
  onRemoveCoordinator,
  programCycles,
  programId,
}: ProgramSideSectionsProps) {
  return (
    <div className="flex h-full flex-col gap-5 lg:col-span-5">
      {/* Section 2: Scale & Classes */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="space-y-4">
          {/* Student Notice if no class assigned */}
          {isStudent && classes.length === 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <Info className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Thông báo xếp lớp:</p>
                <p className="mt-0.5 leading-relaxed">
                  Bạn đã trúng tuyển vào chương trình KSTN nhưng hiện chưa được xếp lớp. Vui lòng
                  theo dõi thông báo từ Khoa.
                </p>
              </div>
            </div>
          )}

          {/* Class List & Actions Header */}
          <div className="border-t border-slate-100 pt-3">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                DANH SÁCH LỚP HỌC
              </span>
              {isEditing && canManageClasses && (
                <button
                  type="button"
                  onClick={onOpenAddClass}
                  className="bg-accent hover:bg-accent-strong flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white"
                >
                  <Plus className="size-3" /> Thêm lớp
                </button>
              )}
            </div>

            {/* Classes Scrollable List */}
            {classesLoading && (
              <div className="flex h-24 items-center justify-center text-xs text-slate-500">
                Đang tải danh sách lớp...
              </div>
            )}

            {!classesLoading && classes.length === 0 && (
              <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500 sm:text-sm">
                Chưa có lớp nào trong chương trình.
              </div>
            )}

            {!classesLoading && classes.length > 0 && (
              <div className="flex max-h-[320px] flex-col gap-2.5 overflow-y-auto pr-1">
                {classes.map((cls) => {
                  const currentPerClassLimit = cls.capacity;
                  const clsMismatch = mismatchedClasses?.find((m) => m.id === cls.id);

                  return (
                    <div
                      key={cls.id}
                      className={`flex shrink-0 flex-col gap-2 rounded-xl border p-3 text-xs transition-colors sm:flex-row sm:items-center sm:justify-between ${
                        clsMismatch
                          ? 'border-slate-300 bg-amber-50/25'
                          : 'border-slate-200/80 bg-slate-50/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-accent font-mono text-xs font-bold">
                            {cls.code}
                          </span>
                          {isStudent && (
                            <span className="py-0.2 rounded bg-emerald-100 px-1 text-[10px] font-bold text-emerald-800">
                              Lớp của bạn
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">
                          Sĩ số:{' '}
                          <strong className="text-slate-800">
                            {cls.memberCount}
                            {currentPerClassLimit ? ` / ${currentPerClassLimit}` : ''} sinh viên
                          </strong>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {clsMismatch && isEditing && canManageClasses && (
                          <div className="group/clsBulb relative flex items-center">
                            <button
                              type="button"
                              className="flex size-7 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-100/80"
                              title="Xem gợi ý mã lớp"
                            >
                              <Lightbulb className="size-3.5" />
                            </button>
                            <div className="pointer-events-none absolute top-full right-0 z-30 mt-1 flex min-w-[220px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2 text-xs text-slate-700 opacity-0 shadow-lg transition-all duration-150 group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                                <span className="truncate">
                                  Gợi ý:{' '}
                                  <strong className="font-mono font-semibold text-slate-900">
                                    {clsMismatch.suggestedCode}
                                  </strong>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onApplyClassSuggestion(cls.id, clsMismatch.suggestedCode)
                                }
                                className="text-accent shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold hover:bg-slate-100"
                              >
                                Áp dụng
                              </button>
                            </div>
                          </div>
                        )}
                        {isEditing && canManageClasses && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditClass(cls)}
                              title="Chỉnh sửa mã lớp"
                              className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                            >
                              <Edit className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={cls.memberCount > 0}
                              onClick={() => {
                                if (cls.memberCount === 0) {
                                  onDeleteClass(cls);
                                }
                              }}
                              title={
                                cls.memberCount > 0
                                  ? 'Không thể xóa lớp đã có sinh viên'
                                  : 'Xóa lớp'
                              }
                              className={`rounded p-1 ${
                                cls.memberCount > 0
                                  ? 'cursor-not-allowed text-slate-300'
                                  : 'text-rose-500 hover:bg-rose-100 hover:text-rose-700'
                              }`}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </>
                        )}
                        {!isEditing && (
                          <Link href={`/dashboard/programs/${programId}/classes/${cls.id}`}>
                            <button
                              type="button"
                              title="Danh sách sinh viên"
                              className="border-accent/30 text-accent hover:bg-accent flex h-7 items-center gap-1 rounded border bg-white px-2.5 text-xs font-semibold hover:text-white"
                            >
                              <ExternalLink className="size-3" /> Chi tiết
                            </button>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Coordinators */}
      <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              NGƯỜI PHỤ TRÁCH
            </span>
            {isEditing && (
              <Button
                type="button"
                variant="outline"
                onClick={onOpenCoordinatorModal}
                className="text-accent h-7.5 border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-50"
              >
                <UserPlus className="mr-1 size-3.5" />
                {currentEditCoordinators.length > 0 ? 'Thay đổi' : '+ Phân công'}
              </Button>
            )}
          </div>

          {isEditing ? (
            currentEditCoordinators.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {currentEditCoordinators.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50 py-1 pr-2.5 pl-1.5 text-xs font-medium text-slate-800 shadow-2xs"
                  >
                    <span className="bg-accent flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white">
                      {c.name.charAt(0)}
                    </span>
                    <span className="max-w-[150px] truncate font-semibold" title={c.name}>
                      {c.name}
                    </span>
                    {c.institutionalCode && (
                      <span className="py-0.2 rounded bg-slate-200/80 px-1 font-mono text-[10px] text-slate-700">
                        {c.institutionalCode}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveCoordinator(c.id)}
                      title="Xóa người phụ trách này"
                      className="cursor-pointer rounded-full p-0.5 text-slate-400 transition-colors hover:bg-rose-100 hover:text-rose-600"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-400 sm:text-sm">
                <span className="flex items-center gap-2">
                  <Users className="size-4 text-slate-400" />
                  Chưa phân công cán bộ phụ trách
                </span>
              </div>
            )
          ) : assignedCoordinators.length > 0 ? (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white">
              {assignedCoordinators.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{c.name}</p>
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      {[c.institutionalCode, c.email].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-400 sm:text-sm">
              <span className="flex items-center gap-2">
                <Users className="size-4 text-slate-400" />
                Chưa phân công cán bộ phụ trách
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Section 4: Đợt xét duyệt & Hồ sơ */}
      {!isEditing && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              ĐỢT XÉT DUYỆT
            </span>
            {canCreateCycle && (
              <Link href={`/dashboard/admission-cycles/new?programId=${programId}`}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-accent h-7.5 border-slate-300 px-2.5 text-xs font-semibold hover:bg-slate-50"
                >
                  <Plus className="mr-1 size-3.5" /> Thêm đợt
                </Button>
              </Link>
            )}
          </div>

          {cyclesLoading && (
            <div className="py-4 text-center text-xs text-slate-500">
              Đang tải danh sách đợt xét duyệt...
            </div>
          )}

          {!cyclesLoading && programCycles.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-3 text-center text-xs text-slate-500">
              Chưa có đợt xét duyệt nào đang diễn ra cho chương trình này.
            </div>
          )}

          {!cyclesLoading && programCycles.length > 0 && (
            <div className="flex max-h-[220px] flex-col gap-2 overflow-y-auto pr-1">
              {programCycles.map((cycle) => (
                <div
                  key={cycle.id}
                  className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs transition-colors hover:bg-slate-100/60"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900" title={cycle.name}>
                      {cycle.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Năm học: {cycle.academicYear}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Link href={`/dashboard/admission-cycles/${cycle.id}/applications`}>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                      >
                        <ExternalLink className="mr-1 size-3" /> Đến đợt xét tuyển
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
