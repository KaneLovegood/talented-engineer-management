'use client';

import {
  ArrowUpRight,
  Calendar,
  Copy,
  ExternalLink,
  FileText,
  Info,
  MoreVertical,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button, buttonVariants } from '@/components/ui/button';
import { DriveSurface } from '@/components/ui/drive-surface';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';
import { ProgramClassesView } from '@/features/programs/components/program-detail/ui/program-classes-view';
import { ScrollDownHint } from '@/features/programs/components/program-detail/ui/scroll-down-hint';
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
  const router = useRouter();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [cycleViewMode, setCycleViewMode] = useState<'grid' | 'list'>('grid');

  const handleCopyCycleLink = async (e: React.MouseEvent, cycleId: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/dashboard/admission-cycles/${cycleId}/applications`;
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success('Đã sao chép liên kết đợt xét tuyển');
    } catch {
      toast.error('Không thể sao chép vào bộ nhớ tạm');
    }
  };

  return (
    <div id="program-side-sections" className="flex w-full scroll-mt-20 flex-col gap-6">
      {/* KHỐI 1: DANH SÁCH LỚP HỌC (Zone container chuẩn Google Drive M3) */}
      <DriveSurface as="section" className="shadow-2xs sm:p-6">
        {/* Thông báo sinh viên nếu chưa xếp lớp */}
        {isStudent && classes.length === 0 && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-4 text-xs text-amber-900 shadow-2xs">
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
        <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
          <div className="flex items-center">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-slate-800 uppercase">
              <span>Danh sách lớp học</span>
              <span
                title={`${classes.length} lớp học`}
                className="bg-drive-blue-container text-drive-blue-on-container inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
              >
                {classes.length}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {canManageClasses && (
              <SimpleTooltip content="Tạo lớp học mới cho chương trình" side="top">
                <Button
                  variant="drive-primary"
                  shape="pill"
                  type="button"
                  onClick={onOpenAddClass}
                  title="Thêm lớp học"
                  aria-label="Thêm lớp học"
                  className="flex size-8 shrink-0 items-center justify-center shadow-xs sm:h-9 sm:w-[108px] sm:gap-1.5 sm:text-xs sm:font-semibold"
                >
                  <Plus className="size-4" />
                  <span className="hidden sm:inline">Thêm lớp</span>
                </Button>
              </SimpleTooltip>
            )}

            {/* Ẩn nút chọn chế độ danh sách/lưới trên mobile, trên mobile luôn hiển thị dạng thẻ */}
            <ViewModeSwitch
              label="Chế độ hiển thị lớp học"
              value={viewMode}
              onChange={setViewMode}
              className="hidden sm:flex"
            />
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
          viewMode={viewMode}
        />
      </DriveSurface>

      {/* KHỐI 2: CÁC ĐỢT XÉT DUYỆT (Zone container chuẩn Google Drive M3) */}
      {!isEditing && (
        <DriveSurface as="section" className="shadow-2xs sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
            <div className="flex items-center">
              <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-slate-800 uppercase">
                <span>Các đợt xét duyệt</span>
                <span
                  title={`${programCycles.length} đợt xét tuyển`}
                  className="bg-drive-blue-container text-drive-blue-on-container inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
                >
                  {programCycles.length}
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-2.5">
              {canCreateCycle && (
                <SimpleTooltip content="Thêm đợt xét tuyển mới" side="top">
                  <Link
                    href={`/dashboard/admission-cycles/new?programId=${programId}`}
                    title="Thêm đợt xét tuyển mới"
                    aria-label="Thêm đợt xét tuyển mới"
                    className={buttonVariants({
                      variant: 'drive-primary',
                      shape: 'pill',
                      className:
                        'size-8 sm:h-9 sm:w-[108px] sm:gap-1.5 sm:text-xs sm:font-semibold',
                    })}
                  >
                    <Plus className="size-4" />
                    <span className="hidden sm:inline">Thêm đợt</span>
                  </Link>
                </SimpleTooltip>
              )}

              {/* Ẩn nút chọn chế độ danh sách/lưới trên mobile, trên mobile luôn hiển thị dạng thẻ */}
              <ViewModeSwitch
                label="Chế độ hiển thị đợt xét duyệt"
                value={cycleViewMode}
                onChange={setCycleViewMode}
                className="hidden sm:flex"
              />
            </div>
          </div>

          {cyclesLoading && (
            <div className="flex items-center justify-center py-10 text-sm font-medium text-slate-500">
              Đang tải danh sách đợt xét duyệt...
            </div>
          )}

          {!cyclesLoading && programCycles.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12">
              <div className="text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl bg-blue-50 shadow-2xs">
                <Calendar className="size-7" />
              </div>
              <p className="text-base font-bold text-slate-900">
                Chưa có đợt xét duyệt nào đang diễn ra
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
                Tạo đợt xét tuyển mới để bắt đầu tiếp nhận hồ sơ xét tuyển sinh viên vào chương
                trình.
              </p>
              {canCreateCycle && (
                <Link
                  href={`/dashboard/admission-cycles/new?programId=${programId}`}
                  className="mt-4"
                >
                  <Button
                    variant="drive-primary"
                    shape="pill"
                    type="button"
                    size="sm"
                    className="h-9 px-4.5 text-xs font-semibold shadow-xs"
                  >
                    <Plus className="mr-1.5 size-4" /> Tạo đợt xét tuyển
                  </Button>
                </Link>
              )}
            </div>
          )}

          {/* Grid View: Luôn hiển thị trên mobile dạng thẻ, hoặc trên desktop khi cycleViewMode === 'grid' */}
          {!cyclesLoading && programCycles.length > 0 && (
            <div
              className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
                cycleViewMode === 'list' ? 'sm:hidden' : ''
              }`}
            >
              {programCycles.map((cycle) => (
                <div
                  key={cycle.id}
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (
                      target.closest(
                        'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"]',
                      )
                    ) {
                      return;
                    }
                    router.push(`/dashboard/admission-cycles/${cycle.id}/applications`);
                  }}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-4.5 shadow-2xs transition-all duration-200 hover:border-slate-300/80 hover:bg-slate-50/50 hover:shadow-xs"
                >
                  {/* Header card đợt: Icon + Title + Subtitle + Menu 3 chấm chuẩn Google Drive */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="text-drive-blue flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs">
                        <Calendar className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className="group-hover:text-drive-blue line-clamp-1 text-sm font-bold text-slate-900 transition-colors"
                          title={cycle.name}
                        >
                          {cycle.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Năm học: {cycle.academicYear || 'Hiện tại'}
                        </p>
                      </div>
                    </div>

                    {/* Nút menu 3 chấm phong cách Google Drive M3 */}
                    <div className="-mt-1 -mr-1 shrink-0">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          type="button"
                          title="Tùy chọn thao tác"
                          aria-label={`Tùy chọn cho đợt ${cycle.name}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 data-[popup-open]:bg-slate-100 data-[popup-open]:text-slate-900"
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="bottom" align="end" className="min-w-[190px]">
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/dashboard/admission-cycles/${cycle.id}/applications`);
                            }}
                          >
                            <FileText className="size-4 text-slate-500" />
                            <span>Xem hồ sơ xét tuyển</span>
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/dashboard/admission-cycles/${cycle.id}`);
                            }}
                          >
                            <ExternalLink className="size-4 text-slate-500" />
                            <span>Chi tiết đợt xét tuyển</span>
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          <DropdownMenuItem onClick={(e) => handleCopyCycleLink(e, cycle.id)}>
                            <Copy className="size-4 text-slate-500" />
                            <span>Sao chép liên kết</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Hành động dưới đáy */}
                  <Link
                    href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-drive-blue mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs font-semibold transition-colors"
                  >
                    <span className="group-hover:underline">Xem hồ sơ xét tuyển</span>
                    <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}

          {/* List View: Chỉ hiển thị trên desktop khi cycleViewMode === 'list' */}
          {!cyclesLoading && programCycles.length > 0 && cycleViewMode === 'list' && (
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs sm:block">
              <div className="bg-drive-card grid grid-cols-12 border-b border-slate-200/70 px-4 py-3 text-xs font-semibold tracking-wider text-slate-600 uppercase">
                <span className="col-span-6 sm:col-span-6">Tên đợt xét duyệt</span>
                <span className="col-span-3 sm:col-span-4">Năm học</span>
                <span className="col-span-3 text-right sm:col-span-2">Thao tác</span>
              </div>
              <div className="divide-y divide-slate-100">
                {programCycles.map((cycle) => (
                  <div
                    key={cycle.id}
                    className="hover:bg-drive-card/60 grid grid-cols-12 items-center px-4 py-3 text-xs transition-colors sm:text-sm"
                  >
                    <div className="col-span-6 flex items-center gap-2.5 sm:col-span-6">
                      <div className="text-drive-blue flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50">
                        <Calendar className="size-4" />
                      </div>
                      <span
                        className="line-clamp-1 font-semibold text-slate-900"
                        title={cycle.name}
                      >
                        {cycle.name}
                      </span>
                    </div>
                    <div className="col-span-3 font-medium text-slate-600 sm:col-span-4">
                      {cycle.academicYear || 'Hiện tại'}
                    </div>
                    <div className="col-span-3 text-right sm:col-span-2">
                      <Link
                        href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                        className="text-drive-blue inline-flex items-center gap-1 font-semibold transition-colors hover:underline"
                      >
                        <span>Chi tiết</span>
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </DriveSurface>
      )}

      {/* Gợi ý cuộn xuống động (Google Drive M3 floating scroll hint) */}
      <ScrollDownHint isEditing={isEditing} targetId="program-side-sections" />
    </div>
  );
}
