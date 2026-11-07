'use client';

import {
  ArrowUpRight,
  Edit2,
  LayoutGrid,
  Lightbulb,
  List,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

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
}: ProgramClassesViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  if (classesLoading) {
    return (
      <div className="text-drive-text-muted flex items-center justify-center py-12 text-sm font-medium">
        Đang tải danh sách lớp học...
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="bg-drive-card/40 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200/80 p-8 text-center sm:p-12">
        <div className="bg-drive-blue-container text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl shadow-2xs">
          <Users className="size-7" />
        </div>
        <p className="text-drive-text-main text-base font-semibold">
          Chưa có lớp nào trong chương trình
        </p>
        <p className="text-drive-text-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
          Tạo các lớp học KSTN để phân bổ sinh viên trúng tuyển và quản lý sĩ số theo từng khóa.
        </p>
        {isEditing && canManageClasses && (
          <button
            type="button"
            onClick={onOpenAddClass}
            className="bg-drive-blue hover:bg-drive-blue-hover mt-4 flex h-9 items-center gap-1.5 rounded-full px-4.5 text-xs font-medium text-white shadow-xs transition-colors"
          >
            <Plus className="size-4" /> Tạo lớp học mới
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Switcher & Actions bar */}
      <div className="flex items-center justify-end gap-2.5">
        <div
          role="group"
          aria-label="Chế độ hiển thị lớp học"
          className="bg-drive-card flex items-center rounded-full border border-slate-200/80 p-0.5"
        >
          <button
            type="button"
            onClick={() => setViewMode('list')}
            title="Chế độ danh sách"
            aria-label="Chế độ danh sách"
            className={`flex size-8 items-center justify-center rounded-full transition-colors ${
              viewMode === 'list'
                ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold shadow-2xs'
                : 'text-drive-text-muted hover:text-drive-text-main'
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
                ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold shadow-2xs'
                : 'text-drive-text-muted hover:text-drive-text-main'
            }`}
          >
            <LayoutGrid className="size-4" />
          </button>
        </div>

        {isEditing && canManageClasses && (
          <button
            type="button"
            onClick={onOpenAddClass}
            className="bg-drive-blue hover:bg-drive-blue-hover flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-white shadow-xs transition-colors"
          >
            <Plus className="size-4" /> Thêm lớp mới
          </button>
        )}
      </div>

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => {
            const currentLimit = cls.capacity;
            const clsMismatch = mismatchedClasses?.find((m) => m.id === cls.id);
            const fillPercent = currentLimit
              ? Math.min(100, Math.round((cls.memberCount / currentLimit) * 100))
              : 0;

            const cardInner = (
              <>
                <div>
                  <div className="flex items-start gap-3">
                    <div className="text-drive-blue flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs">
                      <Users className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-drive-text-main group-hover:text-drive-blue truncate font-mono text-sm font-bold transition-colors">
                          {cls.code}
                        </span>
                        {isStudent && (
                          <span className="rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-900">
                            Lớp của bạn
                          </span>
                        )}
                      </div>
                      <p className="text-drive-text-muted mt-0.5 text-xs">Lớp sinh viên KSTN</p>
                    </div>
                  </div>

                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-drive-text-muted font-medium">Sĩ số sinh viên:</span>
                      <span className="text-drive-text-main font-semibold">
                        {cls.memberCount}
                        {currentLimit ? ` / ${currentLimit}` : ''} SV
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="bg-drive-blue h-full rounded-full transition-all"
                        style={{ width: `${fillPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {isEditing && canManageClasses ? (
                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-3">
                    {clsMismatch && (
                      <div className="group/clsBulb relative flex items-center">
                        <button
                          type="button"
                          className="flex size-7 items-center justify-center rounded-full text-amber-600 hover:bg-amber-100"
                          title="Xem gợi ý mã lớp"
                        >
                          <Lightbulb className="size-3.5" />
                        </button>
                        <div className="text-drive-text-main pointer-events-none absolute bottom-full left-0 z-30 mb-2 flex min-w-[220px] items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-xs opacity-0 shadow-lg group-focus-within/clsBulb:pointer-events-auto group-focus-within/clsBulb:opacity-100 group-hover/clsBulb:pointer-events-auto group-hover/clsBulb:opacity-100">
                          <span className="truncate">
                            Gợi ý: <strong>{clsMismatch.suggestedCode}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onApplyClassSuggestion(cls.id, clsMismatch.suggestedCode);
                            }}
                            className="bg-drive-blue-container text-drive-blue-on-container rounded-full px-2.5 py-0.5 text-[11px] font-medium"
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
                        className="hover:text-drive-text-main flex size-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/60"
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
                        title={
                          cls.memberCount > 0 ? 'Không thể xóa lớp đã có sinh viên' : 'Xóa lớp'
                        }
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
                  <div className="text-drive-blue group-hover:text-drive-blue-hover mt-4 flex items-center justify-between border-t border-slate-200/60 pt-3 text-xs font-medium">
                    <span className="group-hover:underline">Xem chi tiết lớp</span>
                    <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                )}
              </>
            );

            const cardClasses = `group flex flex-col justify-between rounded-2xl border p-4.5 transition-all duration-150 ${
              clsMismatch
                ? 'border-amber-300/80 bg-drive-yellow-container'
                : 'bg-drive-card hover:bg-drive-card-hover border-transparent hover:border-slate-300/50'
            }`;

            return !isEditing ? (
              <Link
                key={cls.id}
                href={`/dashboard/programs/${programId}/classes/${cls.id}`}
                className={cardClasses}
              >
                {cardInner}
              </Link>
            ) : (
              <div key={cls.id} className={cardClasses}>
                {cardInner}
              </div>
            );
          })}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="bg-drive-card/60 text-drive-text-muted grid grid-cols-12 border-b border-slate-200/60 px-4 py-2.5 text-xs font-semibold uppercase">
            <span className="col-span-5 sm:col-span-4">Mã lớp</span>
            <span className="col-span-3 sm:col-span-3">Sĩ số</span>
            <span className="hidden sm:col-span-3 sm:block">Tiến độ</span>
            <span className="col-span-4 text-right sm:col-span-2">Thao tác</span>
          </div>
          <div className="divide-y divide-slate-100">
            {classes.map((cls) => {
              const currentLimit = cls.capacity;
              const fillPercent = currentLimit
                ? Math.min(100, Math.round((cls.memberCount / currentLimit) * 100))
                : 0;

              return (
                <div
                  key={cls.id}
                  className="hover:bg-drive-card/50 grid grid-cols-12 items-center px-4 py-3 text-xs transition-colors sm:text-sm"
                >
                  <div className="col-span-5 flex items-center gap-2.5 sm:col-span-4">
                    <div className="bg-drive-blue-container/60 text-drive-blue flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <Users className="size-4" />
                    </div>
                    <span className="text-drive-text-main font-mono font-bold">{cls.code}</span>
                  </div>
                  <div className="text-drive-text-muted col-span-3 font-medium sm:col-span-3">
                    <span className="text-drive-text-main font-semibold">{cls.memberCount}</span>
                    {currentLimit ? ` / ${currentLimit}` : ''} SV
                  </div>
                  <div className="hidden sm:col-span-3 sm:block">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className="bg-drive-blue h-full rounded-full"
                          style={{ width: `${fillPercent}%` }}
                        />
                      </div>
                      <span className="text-drive-text-subtle font-mono text-xs">
                        {fillPercent}%
                      </span>
                    </div>
                  </div>
                  <div className="col-span-4 text-right sm:col-span-2">
                    {!isEditing ? (
                      <Link
                        href={`/dashboard/programs/${programId}/classes/${cls.id}`}
                        className="text-drive-blue hover:text-drive-blue-hover inline-flex items-center gap-1 font-medium hover:underline"
                      >
                        <span>Chi tiết</span>
                        <ArrowUpRight className="size-3.5" />
                      </Link>
                    ) : (
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditClass(cls)}
                          title="Chỉnh sửa mã lớp"
                          className="hover:text-drive-text-main flex size-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={cls.memberCount > 0}
                          onClick={() => {
                            if (cls.memberCount === 0) {
                              onDeleteClass(cls);
                            }
                          }}
                          className={`flex size-7 items-center justify-center rounded-full ${
                            cls.memberCount > 0
                              ? 'cursor-not-allowed text-slate-300'
                              : 'text-rose-600 hover:bg-rose-50'
                          }`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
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
