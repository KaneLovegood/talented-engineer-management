'use client';

import { ArrowRight, FileText, GraduationCap, X } from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from '@/components/ui/button';

interface StudentApplicationDrawerProps {
  applicationForm: any;
  isOpen: boolean;
  matchingCycle: any;
  onClose: () => void;
  onSwitchToTab: (tab: 'APPLICATION_FORM' | 'STUDY_PLAN') => void;
  selectedApp: any;
  studyPlan: any;
  type: 'LETTER' | 'PLAN' | null;
}

export function StudentApplicationDrawer({
  applicationForm,
  isOpen,
  matchingCycle,
  onClose,
  onSwitchToTab,
  selectedApp,
  studyPlan,
  type,
}: StudentApplicationDrawerProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !type) {
    return null;
  }

  const isLetter = type === 'LETTER';
  const title = isLetter
    ? 'Đơn xin xét tuyển (Phụ lục 1) — Dữ liệu khai báo'
    : 'Kế hoạch học tập KSTN';
  const subtitle = isLetter
    ? 'Xem nhanh dữ liệu hồ sơ sinh viên đã khai báo'
    : 'Xem nhanh kế hoạch học tập của sinh viên';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Overlay Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-10">
        <aside className="relative flex w-screen max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform dark:border-slate-800 dark:bg-slate-900">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-2.5">
              <div className="bg-accent-soft text-accent grid size-8 place-items-center rounded-lg dark:bg-blue-950 dark:text-blue-300">
                {isLetter ? <FileText className="size-4" /> : <GraduationCap className="size-4" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              title="Đóng (Esc)"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Drawer Content Body */}
          <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
            {isLetter ? (
              <>
                {/* General Info */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                  <span className="block text-[11px] font-medium text-slate-400">
                    Nguyện vọng đăng ký:
                  </span>
                  <p className="text-accent mt-1 text-sm font-bold dark:text-blue-400">
                    {selectedApp?.programName ||
                      matchingCycle?.programName ||
                      'Chương trình Kỹ sư tài năng'}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    {selectedApp?.cycleName || matchingCycle?.name}
                  </p>
                  {selectedApp?.enrollment && (
                    <p className="mt-0.5 text-slate-500">
                      Lớp KSTN:{' '}
                      {selectedApp.enrollment.class?.name ??
                        (selectedApp.enrollment.classId ? 'Lớp học đã bị xoá' : 'Chưa phân lớp')}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                    <span className="block text-[11px] text-slate-400">Họ và tên sinh viên</span>
                    <span className="mt-0.5 block font-bold text-slate-900 dark:text-slate-100">
                      {applicationForm?.fullName || selectedApp?.studentName || '—'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                    <span className="block text-[11px] text-slate-400">Mã số sinh viên (MSSV)</span>
                    <span className="text-accent mt-0.5 block font-mono font-bold dark:text-blue-400">
                      {applicationForm?.studentCode || selectedApp?.studentCode || '—'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                    <span className="block text-[11px] text-slate-400">Ngày sinh & Nơi sinh</span>
                    <span className="mt-0.5 block font-medium text-slate-800 dark:text-slate-200">
                      {applicationForm?.dateOfBirth || '—'} • {applicationForm?.placeOfBirth || '—'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                    <span className="block text-[11px] text-slate-400">Lớp sinh hoạt</span>
                    <span className="mt-0.5 block font-medium text-slate-800 dark:text-slate-200">
                      {applicationForm?.className || '—'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2 dark:border-slate-800 dark:bg-slate-950">
                    <span className="block text-[11px] text-slate-400">Ngành & Chuyên ngành</span>
                    <span className="mt-0.5 block font-medium text-slate-800 dark:text-slate-200">
                      {applicationForm?.majorName || 'Công nghệ thông tin'}
                      {applicationForm?.specialization
                        ? ` (${applicationForm.specialization})`
                        : ''}
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 sm:col-span-2 dark:border-slate-800 dark:bg-slate-950">
                    <span className="block text-[11px] text-slate-400">Khoa / Viện đào tạo</span>
                    <span className="mt-0.5 block font-medium text-slate-800 dark:text-slate-200">
                      {applicationForm?.facultyName || 'Khoa Công nghệ Thông tin'}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                  <strong className="block text-slate-900 dark:text-slate-100">
                    Cam kết của sinh viên:
                  </strong>
                  <p className="mt-1 leading-relaxed italic">
                    &quot;Nếu trúng tuyển, tôi cam kết sẽ thực hiện nghiêm túc các nội quy, quy
                    định, quy chế đào tạo hiện hành của Chương trình Cử nhân/Kỹ sư tài năng và của
                    Nhà trường.&quot;
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                  <span className="block text-[11px] font-medium text-slate-400">
                    Mục tiêu học tập & Định hướng:
                  </span>
                  <p className="mt-1 leading-relaxed text-slate-700 italic dark:text-slate-200">
                    &quot;{studyPlan?.studyGoals || 'Chưa cập nhật mục tiêu học tập.'}&quot;
                  </p>
                </div>

                <div className="space-y-2.5">
                  <span className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    Các giai đoạn kế hoạch ({studyPlan?.items?.length || 0} học kỳ):
                  </span>
                  {!studyPlan?.items || studyPlan.items.length === 0 ? (
                    <p className="text-slate-400 italic">Chưa có giai đoạn nào được thiết lập.</p>
                  ) : (
                    studyPlan.items.map((item: any, idx: number) => (
                      <div
                        key={item.id || idx}
                        className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {item.stage || `Giai đoạn ${idx + 1}`}
                          </span>
                          <span className="text-accent font-mono text-[11px] font-semibold dark:text-blue-400">
                            Học kỳ {idx + 1}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                          <p>
                            <span className="text-slate-400">Nhiệm vụ:</span> {item.goals || '—'}
                          </p>
                          <p>
                            <span className="text-slate-400">Kết quả dự kiến:</span>{' '}
                            <strong className="text-slate-800 dark:text-slate-200">
                              {item.expectedOutcome || '—'}
                            </strong>
                          </p>
                          {item.notes && (
                            <p className="text-slate-400 italic">Ghi chú: {item.notes}</p>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          {/* Footer with Switch Tab Action */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/80 px-6 py-3 dark:border-slate-800 dark:bg-slate-950">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs font-semibold"
            >
              Đóng
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onClose();
                onSwitchToTab(isLetter ? 'APPLICATION_FORM' : 'STUDY_PLAN');
              }}
              className="bg-accent hover:bg-accent-strong gap-1.5 text-xs font-semibold text-white dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              Chuyển sang Tab đầy đủ <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
