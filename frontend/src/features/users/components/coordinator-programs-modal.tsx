'use client';

import { ArrowUpRight, BookOpen, GraduationCap, Plus, X } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';

import type { CoordinatorDelegation } from '../types/users.types';

interface CoordinatorProgramsModalProps {
  canAssign?: boolean;
  coordinator: CoordinatorDelegation | null;
  isOpen: boolean;
  onAssign?: (coordinator: CoordinatorDelegation) => void;
  onClose: () => void;
}

export function CoordinatorProgramsModal({
  canAssign,
  coordinator,
  isOpen,
  onAssign,
  onClose,
}: CoordinatorProgramsModalProps) {
  if (!isOpen || !coordinator) {
    return null;
  }

  const programs = coordinator.assignedPrograms || [];
  const isScrollable = programs.length >= 4;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="coordinator-programs-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="relative my-8 w-full max-w-xl rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="bg-accent-soft text-accent border-accent/20 grid size-10 shrink-0 place-items-center rounded-xl border">
              <GraduationCap className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  id="coordinator-programs-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100"
                >
                  Chương trình phụ trách
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {programs.length}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {coordinator.name}
                </span>{' '}
                ({coordinator.institutionalCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Sub-header with quick assign action */}
        <div className="mt-4 flex items-center justify-between px-1">
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Danh sách chương trình ({programs.length})
          </span>
          {canAssign && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onAssign?.(coordinator);
              }}
              className="text-accent hover:text-accent-hover dark:text-accent-soft inline-flex items-center gap-1 text-xs font-semibold transition-colors hover:underline"
            >
              <Plus className="size-3.5" />
              <span>Gắn thêm chương trình</span>
            </button>
          )}
        </div>

        {/* Content: Drive-style item list, scrollable showing 3 items if 4+ items */}
        <div className="mt-2.5">
          {programs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
              <BookOpen className="mx-auto size-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Chưa được phân công chương trình nào
              </p>
              {canAssign && (
                <Button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAssign?.(coordinator);
                  }}
                  className="bg-accent hover:bg-accent-hover mt-3 h-8 gap-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="size-3.5" />
                  <span>Gắn chương trình</span>
                </Button>
              )}
            </div>
          ) : (
            <div
              className={`space-y-1 ${
                isScrollable ? 'max-h-[182px] scrollbar-thin overflow-y-auto pr-1' : ''
              }`}
            >
              {programs.map((program, idx) => (
                <div
                  key={program.id || program.code || idx}
                  className="group flex h-[58px] items-center justify-between gap-3 rounded-xl px-3 transition-colors hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* Circle icon inspired by Drive */}
                    <div className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      <GraduationCap className="size-4.5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {program.id ? (
                          <Link
                            href={`/dashboard/programs/${program.id}`}
                            onClick={onClose}
                            title={`Xem chi tiết chương trình ${program.name}`}
                            className="hover:text-accent truncate text-sm font-semibold text-slate-900 transition-colors hover:underline dark:text-slate-100"
                          >
                            {program.name}
                          </Link>
                        ) : (
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {program.name}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {program.code}
                      </div>
                    </div>
                  </div>

                  {/* Right Action */}
                  {program.id && (
                    <Link
                      href={`/dashboard/programs/${program.id}`}
                      onClick={onClose}
                      title={`Đến chương trình ${program.name}`}
                      className="hover:border-accent hover:bg-accent dark:hover:border-accent dark:hover:bg-accent inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:text-white"
                    >
                      <span>Đến chương trình</span>
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
