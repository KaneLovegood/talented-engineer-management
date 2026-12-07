'use client';

import { FileCheck2, Maximize2, Megaphone, RotateCcw, Send } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useMemo } from 'react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { MaterialArrowBackIcon, MaterialErrorIcon } from '@/components/ui/material-icons';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { AcademicAffairsDecisionModal } from '@/features/final-results/components/academic-affairs-decision-modal';
import { CandidateStudentSummaryModal } from '@/features/final-results/components/candidate-student-summary-modal';
import {
  RectorDecisionModal,
  ReturnProposalResultModal,
  SubmitProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ProposalCandidatesSection } from '@/features/final-results/components/proposal-candidates-section';
import { ProposalOverviewHero } from '@/features/final-results/components/proposal-overview-hero';
import { ProposalPaperFullscreenModal } from '@/features/final-results/components/proposal-paper-fullscreen-modal';
import { useProposalDetail } from '@/features/final-results/hooks/use-proposal-detail';
import { buildProposalAppendixMeta } from '@/features/final-results/lib/proposal-appendix-helpers';

interface ProposalDocumentDetailViewProps {
  cycleId?: string;
}

/**
 * Trang chi tiết phê duyệt: hiển thị khái quát chương trình & lớp, danh sách sinh viên đề xuất,
 * nút mở mẫu đơn Phụ lục 2 toàn màn hình và các thao tác ra quyết định theo vai trò.
 */
export function ProposalDocumentDetailView({
  cycleId: explicitCycleId,
}: ProposalDocumentDetailViewProps) {
  const params = useParams();
  const cycleId = explicitCycleId || ((params?.cycleId as string) ?? '');
  const vm = useProposalDetail(cycleId);

  const meta = useMemo(
    () => (vm.proposalDetail ? buildProposalAppendixMeta(vm.proposalDetail) : null),
    [vm.proposalDetail],
  );

  if (vm.proposalQuery.isLoading) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
          <DetailSkeleton label="Đang tải danh sách phê duyệt..." />
        </div>
      </DriveSheetMain>
    );
  }

  if (vm.proposalQuery.isError || !vm.proposalDetail || !meta) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12 text-center sm:px-6 lg:px-8">
          <MaterialErrorIcon className="mx-auto size-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-neutral-100">
            Không tìm thấy danh sách phê duyệt
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
            Tờ trình không tồn tại hoặc bạn không có quyền xem đợt xét duyệt này.
          </p>
          <div className="mt-5">
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/final-results" />}
              variant="drive-outline"
              shape="pill"
              size="pill"
            >
              <MaterialArrowBackIcon className="size-4" />
              <span>Quay lại danh sách phê duyệt</span>
            </Button>
          </div>
        </div>
      </DriveSheetMain>
    );
  }

  const detail = vm.proposalDetail;
  const currentBreadcrumb = vm.currentClass?.code || meta.primaryClassLabel || detail.cycle.name;

  return (
    <DriveSheetMain>
      <div className="mx-auto w-full max-w-[1440px] px-4 pb-10 sm:px-6 lg:px-8">
        {/* Thanh tiêu đề & thao tác trên cùng */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-4 dark:border-neutral-800">
          <BreadcrumbBack
            href="/dashboard/final-results"
            parentLabel="Phê duyệt"
            ancestors={[{ href: '/dashboard/final-results', label: 'Phê duyệt' }]}
            currentLabel={currentBreadcrumb}
            backLabel="Quay lại danh sách phê duyệt"
          />

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill"
              onClick={() => vm.setIsPaperFullscreenOpen(true)}
              className="px-3.5 sm:px-4"
              title="Mở mẫu đơn Phụ lục 2 ở chế độ toàn màn hình (hỗ trợ in & tải PDF)"
            >
              <Maximize2 className="size-4" aria-hidden="true" />
              <span>Xem đơn</span>
            </Button>

            {vm.canForward ? (
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                onClick={() => vm.setIsForwardModalOpen(true)}
                className="px-3.5 sm:px-4.5"
              >
                <FileCheck2 className="size-4" aria-hidden="true" />
                <span>Ra quyết định</span>
              </Button>
            ) : null}

            {vm.canRectorDecide ? (
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                onClick={() => vm.setIsRectorModalOpen(true)}
                className="px-3.5 sm:px-4.5"
              >
                <FileCheck2 className="size-4" aria-hidden="true" />
                <span>Ra quyết định</span>
              </Button>
            ) : null}

            {vm.canReturnResult ? (
              <Button
                type="button"
                shape="pill"
                size="pill"
                onClick={() => vm.setIsReturnResultModalOpen(true)}
                className="bg-purple-700 px-3.5 text-white hover:bg-purple-800 sm:px-4.5"
              >
                <Send className="size-4" aria-hidden="true" />
                <span>Trả kết quả</span>
              </Button>
            ) : null}

            {vm.canResubmit ? (
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                onClick={() => vm.setIsSubmitProposalModalOpen(true)}
                className="px-3.5 sm:px-4.5"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>Trình lại danh sách</span>
              </Button>
            ) : null}

            {vm.canPublishProposal ? (
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                disabled={vm.publishProposalMutation.isPending}
                onClick={() => vm.publishProposalMutation.mutate()}
                className="px-3.5 sm:px-4.5"
              >
                <Megaphone className="size-4" aria-hidden="true" />
                <span>
                  {vm.publishProposalMutation.isPending ? 'Đang công bố...' : 'Công bố kết quả'}
                </span>
              </Button>
            ) : null}
          </div>
        </header>

        <div className="mt-5 flex flex-col gap-6 sm:mt-6">
          {/* 1. Thông tin khái quát chương trình & lớp */}
          <ProposalOverviewHero
            classLabel={meta.primaryClassLabel}
            currentClass={vm.currentClass}
            detail={detail}
            program={vm.program}
          />

          {/* 2. Danh sách sinh viên đề xuất */}
          <ProposalCandidatesSection
            candidates={detail.candidates}
            onInspectCandidate={vm.setInspectCandidate}
          />
        </div>
      </div>

      {/* Trình xem đơn giấy toàn màn hình (Khổ Dọc/Ngang, thu phóng, đọc di động, in & tải PDF) */}
      <ProposalPaperFullscreenModal
        classId={vm.primaryClassId}
        detail={detail}
        isOpen={vm.isPaperFullscreenOpen}
        onClose={() => vm.setIsPaperFullscreenOpen(false)}
      />

      {/* Các modal ra quyết định & xem hồ sơ sinh viên */}
      <AcademicAffairsDecisionModal
        classId={vm.primaryClassId}
        forwardPending={vm.forwardMutation.isPending}
        isOpen={vm.isForwardModalOpen}
        onClose={() => vm.setIsForwardModalOpen(false)}
        onForward={(notes) => vm.forwardMutation.mutate(notes)}
        onReject={(notes) => vm.decideMutation.mutate({ action: 'REJECT', notes })}
        programId={vm.programId}
        proposalDetail={detail}
        rejectPending={vm.decideMutation.isPending}
      />

      <RectorDecisionModal
        classId={vm.primaryClassId}
        isOpen={vm.isRectorModalOpen}
        isPending={vm.decideMutation.isPending}
        onClose={() => vm.setIsRectorModalOpen(false)}
        onSubmit={(input) => vm.decideMutation.mutate(input)}
        programId={vm.programId}
        proposalDetail={detail}
      />

      <ReturnProposalResultModal
        isOpen={vm.isReturnResultModalOpen}
        isPending={vm.returnResultMutation.isPending}
        onClose={() => vm.setIsReturnResultModalOpen(false)}
        onSubmit={(notes) => vm.returnResultMutation.mutate(notes)}
        rectorDecision={detail.proposal.rectorDecision}
        rectorDecisionNo={detail.proposal.rectorDecisionNo}
        rectorNotes={detail.proposal.rectorNotes}
      />

      <SubmitProposalModal
        candidateCount={detail.candidates.length}
        isOpen={vm.isSubmitProposalModalOpen}
        isPending={vm.submitProposalMutation.isPending}
        onClose={() => vm.setIsSubmitProposalModalOpen(false)}
        onSubmit={(notes) => vm.submitProposalMutation.mutate(notes)}
      />

      <CandidateStudentSummaryModal
        candidate={vm.inspectCandidate}
        classId={vm.primaryClassId}
        cycleId={detail.cycle.id}
        onClose={() => vm.setInspectCandidate(null)}
        programId={vm.programId}
      />
    </DriveSheetMain>
  );
}
