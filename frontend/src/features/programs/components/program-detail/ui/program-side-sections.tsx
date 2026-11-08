'use client';

import {
  ArrowUpRight,
  Calendar,
  Copy,
  ExternalLink,
  FileText,
  Info,
  LayoutGrid,
  List,
  MoreVertical,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import { SimpleTooltip } from '@/components/ui/tooltip';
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
      <section className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4.5 shadow-2xs sm:p-6">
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
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D3E3FD] px-2 font-mono text-xs font-bold text-[#041E49]"
              >
                {classes.length}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {canManageClasses && (
              <SimpleTooltip content="Tạo lớp học mới cho chương trình" side="top">
                <button
                  type="button"
                  onClick={onOpenAddClass}
                  title="Thêm lớp học"
                  aria-label="Thêm lớp học"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white shadow-xs transition-colors hover:bg-[#0842A0] sm:h-9 sm:w-[108px] sm:gap-1.5 sm:text-xs sm:font-semibold"
                >
                  <Plus className="size-4" />
                  <span className="hidden sm:inline">Thêm lớp</span>
                </button>
              </SimpleTooltip>
            )}

            {/* Ẩn nút chọn chế độ danh sách/lưới trên mobile, trên mobile luôn hiển thị dạng thẻ */}
            <div
              role="group"
              aria-label="Chế độ hiển thị lớp học"
              className="hidden items-center rounded-full border border-slate-300/80 bg-white p-0.5 shadow-2xs sm:flex"
            >
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="Chế độ danh sách"
                aria-label="Chế độ danh sách"
                className={`flex size-8 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#D3E3FD] font-semibold text-[#041E49]'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <List className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Chế độ lưới"
                aria-label="Chế độ lưới"
                className={`flex size-8 items-center justify-center rounded-full transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#D3E3FD] font-semibold text-[#041E49]'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="size-4" />
              </button>
            </div>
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
      </section>

      {/* KHỐI 2: CÁC ĐỢT XÉT DUYỆT (Zone container chuẩn Google Drive M3) */}
      {!isEditing && (
        <section className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4.5 shadow-2xs sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
            <div className="flex items-center">
              <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-slate-800 uppercase">
                <span>Các đợt xét duyệt</span>
                <span
                  title={`${programCycles.length} đợt xét tuyển`}
                  className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D3E3FD] px-2 font-mono text-xs font-bold text-[#041E49]"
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
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white shadow-xs transition-colors hover:bg-[#0842A0] sm:h-9 sm:w-[108px] sm:gap-1.5 sm:text-xs sm:font-semibold"
                  >
                    <Plus className="size-4" />
                    <span className="hidden sm:inline">Thêm đợt</span>
                  </Link>
                </SimpleTooltip>
              )}

              {/* Ẩn nút chọn chế độ danh sách/lưới trên mobile, trên mobile luôn hiển thị dạng thẻ */}
              <div
                role="group"
                aria-label="Chế độ hiển thị đợt xét duyệt"
                className="hidden items-center rounded-full border border-slate-300/80 bg-white p-0.5 shadow-2xs sm:flex"
              >
                <button
                  type="button"
                  onClick={() => setCycleViewMode('list')}
                  title="Chế độ danh sách"
                  aria-label="Chế độ danh sách"
                  className={`flex size-8 items-center justify-center rounded-full transition-colors ${
                    cycleViewMode === 'list'
                      ? 'bg-[#D3E3FD] font-semibold text-[#041E49]'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <List className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCycleViewMode('grid')}
                  title="Chế độ lưới"
                  aria-label="Chế độ lưới"
                  className={`flex size-8 items-center justify-center rounded-full transition-colors ${
                    cycleViewMode === 'grid'
                      ? 'bg-[#D3E3FD] font-semibold text-[#041E49]'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {cyclesLoading && (
            <div className="flex items-center justify-center py-10 text-sm font-medium text-slate-500">
              Đang tải danh sách đợt xét duyệt...
            </div>
          )}

          {!cyclesLoading && programCycles.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12">
              <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0B57D0] shadow-2xs">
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
                    type="button"
                    size="sm"
                    className="h-9 rounded-full bg-[#0B57D0] px-4.5 text-xs font-semibold text-white shadow-xs hover:bg-[#0842A0]"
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
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0B57D0] shadow-2xs">
                        <Calendar className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className="line-clamp-1 text-sm font-bold text-slate-900 transition-colors group-hover:text-[#0B57D0]"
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
                    className="mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs font-semibold text-[#0B57D0] transition-colors"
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
              <div className="grid grid-cols-12 border-b border-slate-200/70 bg-[#F0F4F9] px-4 py-3 text-xs font-semibold tracking-wider text-slate-600 uppercase">
                <span className="col-span-6 sm:col-span-6">Tên đợt xét duyệt</span>
                <span className="col-span-3 sm:col-span-4">Năm học</span>
                <span className="col-span-3 text-right sm:col-span-2">Thao tác</span>
              </div>
              <div className="divide-y divide-slate-100">
                {programCycles.map((cycle) => (
                  <div
                    key={cycle.id}
                    className="grid grid-cols-12 items-center px-4 py-3 text-xs transition-colors hover:bg-[#F0F4F9]/60 sm:text-sm"
                  >
                    <div className="col-span-6 flex items-center gap-2.5 sm:col-span-6">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#0B57D0]">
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
                        className="inline-flex items-center gap-1 font-semibold text-[#0B57D0] transition-colors hover:underline"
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
        </section>
      )}

      {/* Gợi ý cuộn xuống động (Google Drive M3 floating scroll hint) */}
      <ScrollDownHint isEditing={isEditing} targetId="program-side-sections" />
    </div>
  );
}
