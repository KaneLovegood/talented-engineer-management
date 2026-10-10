'use client';

import { ExternalLink, Eye, FileCheck2, FileDown, FileText, X } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import type {
  CycleProposalCandidate,
  CycleProposalCandidateAchievement,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { openEvidenceReviewTab } from '@/features/scoring/utils/evidence-review-tab';
import { notification } from '@/lib/notification';

export interface CandidateEvidenceDialogProps {
  candidate: CycleProposalCandidate | null;
  isOpen: boolean;
  onClose: () => void;
  selectedCategory?: 'ACADEMIC' | 'TRAINING' | 'LANGUAGE' | 'RESEARCH' | 'OTHER' | null;
}

const CATEGORY_LABELS: Record<string, { badge: string; color: string; label: string }> = {
  ACADEMIC: {
    label: 'Kết quả học tập',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    color: 'text-blue-600',
  },
  TRAINING: {
    label: 'Điểm rèn luyện',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    color: 'text-emerald-600',
  },
  LANGUAGE: {
    label: 'Ngoại ngữ',
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
    color: 'text-purple-600',
  },
  RESEARCH: {
    label: 'Nghiên cứu khoa học',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    color: 'text-amber-600',
  },
  OTHER: {
    label: 'Tiêu chí khác',
    badge: 'bg-slate-50 text-slate-700 border-slate-200',
    color: 'text-slate-600',
  },
};

export function CandidateEvidenceDialog({
  candidate,
  isOpen,
  onClose,
  selectedCategory,
}: CandidateEvidenceDialogProps) {
  if (!isOpen || !candidate) {
    return null;
  }

  const achievements = candidate.achievements ?? [];

  // Filter if user clicked a specific cell
  const filteredAchievements = selectedCategory
    ? achievements.filter((a) => a.category === selectedCategory)
    : achievements;

  const displayList = filteredAchievements.length > 0 ? filteredAchievements : achievements;

  const handleOpenFile = async (fileId: string) => {
    try {
      const res = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      });
      const objectUrl = URL.createObjectURL(res.data);
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      notification.error(err.response?.data?.message || 'Không thể mở tệp minh chứng.');
    }
  };

  const handleOpenReviewTab = (ach: CycleProposalCandidateAchievement) => {
    if (!ach.sourceAchievementId || !ach.criterionCode) {
      notification.warning('Không tìm thấy mã tiêu chí hoặc mã minh chứng nguồn.');
      return;
    }
    openEvidenceReviewTab({
      appId: candidate.id,
      sourceAchievementId: ach.sourceAchievementId,
      criterionCode: ach.criterionCode,
      studentName: candidate.name,
      studentCode: candidate.studentCode,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-4">
      <div className="flex h-full max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
              <FileCheck2 className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                Hồ sơ minh chứng: {candidate.name}
              </h3>
              <p className="text-xs text-slate-500">
                MSSV:{' '}
                <span className="font-mono font-bold text-slate-800">{candidate.studentCode}</span>{' '}
                • Lớp: <span className="font-semibold text-slate-700">{candidate.className}</span> •
                Ngành: <span className="font-semibold text-slate-700">{candidate.major}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Stats Bar */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-100 bg-slate-50/50 p-4 sm:grid-cols-4 sm:gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div className="text-[11px] font-medium text-slate-500">Điểm học tập</div>
            <div className="text-sm font-bold text-slate-900">{candidate.academicScore}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div className="text-[11px] font-medium text-slate-500">Điểm rèn luyện</div>
            <div className="text-sm font-bold text-slate-900">{candidate.conductScore}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div className="text-[11px] font-medium text-slate-500">Ngoại ngữ</div>
            <div
              className="truncate text-xs font-bold text-slate-900"
              title={candidate.languageCert}
            >
              {candidate.languageCert}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <div className="text-[11px] font-medium text-slate-500">Tổng điểm xét</div>
            <div className="text-accent text-sm font-extrabold">{candidate.totalScore}</div>
          </div>
        </div>

        {/* Modal Body: Achievements list */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {displayList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center text-slate-500">
              <FileText className="mx-auto size-8 text-slate-400" />
              <p className="mt-2 text-xs">Chưa có dữ liệu minh chứng nào cho sinh viên này.</p>
            </div>
          ) : (
            displayList.map((ach, idx) => {
              const meta = CATEGORY_LABELS[ach.category] || CATEGORY_LABELS.OTHER;
              return (
                <div
                  key={ach.id || idx}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition-shadow hover:shadow-xs"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 sm:text-sm">{ach.title}</h4>
                      </div>
                      {ach.value && (
                        <p className="mt-1 text-xs text-slate-600">
                          Giá trị ghi nhận:{' '}
                          <span className="font-semibold text-slate-900">{ach.value}</span>
                        </p>
                      )}
                    </div>

                    {ach.sourceAchievementId && ach.criterionCode && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenReviewTab(ach)}
                        className="cursor-pointer text-xs"
                      >
                        <ExternalLink className="mr-1 size-3.5 text-slate-500" />
                        Xem chi tiết thẩm định
                      </Button>
                    )}
                  </div>

                  {/* Proof Files */}
                  {ach.files && ach.files.length > 0 ? (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <div className="mb-2 text-[11px] font-semibold text-slate-500">
                        Tệp minh chứng đính kèm ({ach.files.length}):
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ach.files.map((file) => (
                          <button
                            key={file.fileId}
                            type="button"
                            onClick={() => handleOpenFile(file.fileId)}
                            className="hover:border-accent hover:text-accent group inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition-colors"
                          >
                            <FileDown className="group-hover:text-accent size-3.5 text-slate-500" />
                            <span className="max-w-[240px] truncate font-medium">
                              {file.originalName}
                            </span>
                            <Eye className="size-3 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-[11px] text-slate-400 italic">
                      Không có tệp tải lên kèm theo tiêu chí này.
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
          <Button variant="outline" size="sm" onClick={onClose} className="cursor-pointer text-xs">
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
}
