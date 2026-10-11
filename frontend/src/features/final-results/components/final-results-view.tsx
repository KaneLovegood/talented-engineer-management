'use client';

import { CandidateApplicationModal } from '@/features/final-results/components/candidate-application-modal';
import { ProposalDetailView } from '@/features/final-results/components/proposal-detail-view';
import { ProposalQueueView } from '@/features/final-results/components/proposal-queue-view';
import {
  ForwardProposalModal,
  RectorDecisionModal,
  RejectProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ProposalAppendixPdfDialog } from '@/features/final-results/components/proposal-appendix-pdf-dialog';
import { useFinalResults } from '@/features/final-results/hooks/use-final-results';

export interface FinalResultsViewProps {
  initialCycleId?: string;
  hideCycleSelector?: boolean;
}

export function FinalResultsView({
  initialCycleId,
  hideCycleSelector = false,
}: FinalResultsViewProps) {
  const data = useFinalResults(initialCycleId);
  const {
    candidatesWithCustomNotes,
    decideMutation,
    detail,
    forwardMutation,
    isForwardModalOpen,
    isPdfModalOpen,
    isRectorModalOpen,
    isRejectModalOpen,
    isSchoolLeadership,
    selectedCandidateModal,
    selectedCycleId,
    setIsForwardModalOpen,
    setIsPdfModalOpen,
    setIsRectorModalOpen,
    setIsRejectModalOpen,
    setSelectedCandidateModal,
  } = data;

  // =========================================================================
  // VIEW 1: PROPOSAL QUEUE (Khi chưa chọn đợt cụ thể)
  // =========================================================================
  if (!selectedCycleId) {
    return <ProposalQueueView data={data} />;
  }

  // =========================================================================
  // VIEW 2: PROPOSAL DETAIL & ACTION VIEW (Khi đang thẩm định 1 đợt cụ thể)
  // =========================================================================
  return (
    <>
      <ProposalDetailView data={data} hideCycleSelector={hideCycleSelector} />

      {/* Action Modals */}
      <ForwardProposalModal
        isOpen={isForwardModalOpen}
        onClose={() => setIsForwardModalOpen(false)}
        onSubmit={(notes) => forwardMutation.mutate(notes)}
        isPending={forwardMutation.isPending}
      />

      <RectorDecisionModal
        isOpen={isRectorModalOpen}
        onClose={() => setIsRectorModalOpen(false)}
        onSubmit={(input) => decideMutation.mutate(input)}
        isPending={decideMutation.isPending}
      />

      <RejectProposalModal
        isOpen={isRejectModalOpen}
        onClose={() => setIsRejectModalOpen(false)}
        onSubmit={(notes) => decideMutation.mutate({ action: 'REJECT', notes })}
        isPending={decideMutation.isPending}
        roleName={isSchoolLeadership ? 'Ban Giám hiệu' : 'Phòng Đào tạo'}
      />

      <ProposalAppendixPdfDialog
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        detail={detail}
        candidates={candidatesWithCustomNotes}
      />

      <CandidateApplicationModal
        isOpen={Boolean(selectedCandidateModal)}
        onClose={() => setSelectedCandidateModal(null)}
        candidateId={selectedCandidateModal?.id ?? null}
        initialTab={selectedCandidateModal?.tab ?? 'LETTER'}
      />
    </>
  );
}
