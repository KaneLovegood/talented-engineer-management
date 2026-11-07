'use client';

import { ArrowUpRight, Calendar, ChevronDown, Info, Plus } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { ProgramClassesView } from '@/features/programs/components/program-detail/ui/program-classes-view';
import type { ProgramClass } from '@/features/programs/types/programs.types';

interface ProgramSideSectionsProps {
  canCreateCycle: boolean;
  canManageClasses: boolean;
  classes: ProgramClass[];
  classesLoading: boolean;
  cyclesLoading: boolean;
  isEditing: boolean;
  isStudent: boolean;
  mismatchedClasses: Array<{ id: string; suggestedCode: string }>;
  onApplyClassSuggestion: (classId: string, suggestedCode: string) => void;
  onDeleteClass: (cls: ProgramClass) => void;
  onEditClass: (cls: ProgramClass) => void;
  onOpenAddClass: () => void;
  programCycles: Array<{ academicYear?: string; id: string; name: string }>;
  programId: string;
}

// Khối Lớp học & Đợt xét duyệt chuẩn Google Workspace / Drive M3
export function ProgramSideSections({
  canCreateCycle,
  canManageClasses,
  classes,
  classesLoading,
  cyclesLoading,
  isEditing,
  isStudent,
  mismatchedClasses,
  onApplyClassSuggestion,
  onDeleteClass,
  onEditClass,
  onOpenAddClass,
  programCycles,
  programId,
}: ProgramSideSectionsProps) {
  return (
    <div className="flex w-full flex-col gap-10">
      {/* KHỐI 1: DANH SÁCH LỚP HỌC (Đường phân cách dứt khoát ngăn với thông tin mô tả ở trên) */}
      <section className="flex w-full flex-col border-t border-slate-200/90 pt-8">
        {/* Thông báo sinh viên nếu chưa xếp lớp */}
        {isStudent && classes.length === 0 && (
          <div className="bg-drive-yellow-container text-drive-yellow-on-container mb-5 flex items-start gap-3 rounded-2xl border border-amber-300/80 p-4 text-xs shadow-2xs">
            <Info className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-bold">Thông báo xếp lớp:</p>
              <p className="mt-1 leading-relaxed font-medium">
                Bạn đã trúng tuyển vào chương trình KSTN nhưng hiện chưa được xếp lớp. Vui lòng theo
                dõi thông báo từ Khoa.
              </p>
            </div>
          </div>
        )}

        {/* Header Danh sách lớp học chuẩn Google Drive M3 */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <ChevronDown className="text-drive-text-muted size-5" />
            <h2 className="text-drive-text-main text-base font-semibold tracking-normal uppercase">
              Danh sách lớp học
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {classes.length}
            </span>
          </div>
        </div>

        {/* Nội dung danh sách lớp (Grid & List Mode) */}
        <ProgramClassesView
          canManageClasses={canManageClasses}
          classes={classes}
          classesLoading={classesLoading}
          isEditing={isEditing}
          isStudent={isStudent}
          mismatchedClasses={mismatchedClasses}
          onApplyClassSuggestion={onApplyClassSuggestion}
          onDeleteClass={onDeleteClass}
          onEditClass={onEditClass}
          onOpenAddClass={onOpenAddClass}
          programId={programId}
        />
      </section>

      {/* KHỐI 2: CÁC ĐỢT XÉT DUYỆT (Đường phân cách dứt khoát ngăn với danh sách lớp học) */}
      {!isEditing && (
        <section className="flex w-full flex-col border-t border-slate-200/90 pt-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2.5">
              <ChevronDown className="text-drive-text-muted size-5" />
              <h2 className="text-drive-text-main text-base font-semibold tracking-normal uppercase">
                Các đợt xét duyệt
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {programCycles.length}
              </span>
            </div>
            {canCreateCycle && (
              <SimpleTooltip content="Thêm đợt xét tuyển mới" side="top">
                <Link href={`/dashboard/admission-cycles/new?programId=${programId}`}>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-drive-blue hover:bg-drive-blue-hover h-9 rounded-full px-4 text-xs font-medium text-white shadow-xs transition-colors"
                    aria-label="Thêm đợt xét tuyển"
                  >
                    <Plus className="mr-1.5 size-4" /> Thêm đợt xét tuyển
                  </Button>
                </Link>
              </SimpleTooltip>
            )}
          </div>

          {cyclesLoading && (
            <div className="text-drive-text-muted flex items-center justify-center py-10 text-sm font-medium">
              Đang tải danh sách đợt xét duyệt...
            </div>
          )}

          {!cyclesLoading && programCycles.length === 0 && (
            <div className="bg-drive-card/40 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200/80 p-8 text-center sm:p-12">
              <div className="bg-drive-blue-container text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl shadow-2xs">
                <Calendar className="size-7" />
              </div>
              <p className="text-drive-text-main text-base font-semibold">
                Chưa có đợt xét duyệt nào đang diễn ra
              </p>
              <p className="text-drive-text-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
                Tạo đợt xét tuyển mới để bắt đầu tiếp nhận hồ sơ xét tuyển sinh viên vào chương
                trình.
              </p>
              {canCreateCycle && (
                <Link
                  href={`/dashboard/admission-cycles/new?programId=${programId}`}
                  className="mt-4"
                >
                  <Button
                    type="button"
                    size="sm"
                    className="bg-drive-blue hover:bg-drive-blue-hover h-9 rounded-full px-4.5 text-xs font-medium text-white shadow-xs"
                  >
                    <Plus className="mr-1.5 size-4" /> Tạo đợt xét tuyển
                  </Button>
                </Link>
              )}
            </div>
          )}

          {!cyclesLoading && programCycles.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {programCycles.map((cycle) => (
                <Link
                  key={cycle.id}
                  href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                  className="group bg-drive-card hover:bg-drive-card-hover flex flex-col justify-between rounded-2xl border border-transparent p-4.5 transition-all duration-150 hover:border-slate-300/50"
                >
                  {/* Header card đợt: Icon + Title + Subtitle */}
                  <div className="flex items-start gap-3">
                    <div className="text-drive-blue flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs">
                      <Calendar className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-drive-text-main group-hover:text-drive-blue line-clamp-1 text-sm font-semibold transition-colors"
                        title={cycle.name}
                      >
                        {cycle.name}
                      </p>
                      <p className="text-drive-text-muted mt-0.5 text-xs">
                        Năm học: {cycle.academicYear || 'Hiện tại'}
                      </p>
                    </div>
                  </div>

                  {/* Hành động dưới đáy */}
                  <div className="text-drive-blue group-hover:text-drive-blue-hover mt-4 flex items-center justify-between border-t border-slate-200/60 pt-3 text-xs font-medium transition-colors">
                    <span className="group-hover:underline">Xem hồ sơ xét tuyển</span>
                    <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
