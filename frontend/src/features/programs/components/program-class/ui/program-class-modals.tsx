'use client';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { CandidateApplicationModal } from '@/features/final-results/components/candidate-application-modal';
import {
  ForwardProposalModal,
  RectorDecisionModal,
  RejectProposalModal,
  ReturnProposalResultModal,
  SubmitProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ClassAppendixPdfDialog } from '@/features/programs/components/class-appendix-pdf-dialog';
import { ClassEditModal } from '@/features/programs/components/class-edit-modal';

import type { ProgramClassDetailVM } from '../hooks/use-program-class-detail';
import { ProgramClassStudentDialogs } from './program-class-student-dialogs';

interface ProgramClassModalsProps {
  vm: ProgramClassDetailVM;
}

/** Coordinates all student dialogs, confirmation modals, PDF export, and proposal workflow modals. */
export function ProgramClassModals({ vm }: ProgramClassModalsProps) {
  const {
    activeAdmissionCycle,
    announceMutation,
    currentClass,
    decideMutation,
    exportStudentsList,
    forwardMutation,
    handleRemoveStudentConfirm,
    isAnnounceModalOpen,
    isEditClassModalOpen,
    isExportPdfModalOpen,
    isForwardModalOpen,
    isRectorModalOpen,
    isRejectModalOpen,
    isReturnResultModalOpen,
    isSchoolLeadership,
    isSubmitProposalModalOpen,
    isSystemAdmin,
    moveEnrollmentMutation,
    pagination,
    primaryCycle,
    program,
    programId,
    proposalDetail,
    returnResultMutation,
    selectedCandidateModal,
    setIsAnnounceModalOpen,
    setIsEditClassModalOpen,
    setIsExportPdfModalOpen,
    setIsForwardModalOpen,
    setIsRectorModalOpen,
    setIsRejectModalOpen,
    setIsReturnResultModalOpen,
    setIsSubmitProposalModalOpen,
    setSelectedCandidateModal,
    setStudentToRemove,
    students,
    studentToRemove,
    submitProposalMutation,
  } = vm;

  if (!program) {
    return null;
  }

  const totalStudentsCount = pagination?.total ?? students.length;

  return (
    <>
      <ProgramClassStudentDialogs vm={vm} />

      <ConfirmationModal
        isOpen={Boolean(studentToRemove)}
        onClose={() => setStudentToRemove(null)}
        onConfirm={handleRemoveStudentConfirm}
        isLoading={moveEnrollmentMutation.isPending}
        variant="destructive"
        title="Bỏ sinh viên khỏi lớp"
        description={
          studentToRemove
            ? `Bạn có chắc chắn muốn bỏ sinh viên "${studentToRemove.name}" (${studentToRemove.studentCode}) khỏi lớp này? Hồ sơ xét tuyển nguồn được giữ lại và trả về trạng thái đã duyệt đạt, sinh viên vẫn ở lại chương trình.`
            : ''
        }
        confirmText="Xác nhận bỏ khỏi lớp"
      />

      <ClassEditModal
        isOpen={isEditClassModalOpen}
        onClose={() => setIsEditClassModalOpen(false)}
        programId={programId}
        classItem={currentClass ?? null}
        targetCohort={program.entryCohortCode?.replace(/^K/i, '')}
        isSystemAdmin={isSystemAdmin}
      />

      <ConfirmationModal
        isOpen={isAnnounceModalOpen}
        onClose={() => setIsAnnounceModalOpen(false)}
        onConfirm={() => announceMutation.mutate()}
        isLoading={announceMutation.isPending}
        title="Công bố danh sách"
        description={
          currentClass?.isAnnounced
            ? `Danh sách lớp đã được công bố trước đó. Bạn có chắc chắn muốn gửi lại thông báo cho tất cả ${totalStudentsCount} sinh viên trong lớp này không?`
            : `Hành động này sẽ chính thức công bố danh sách lớp học đến toàn bộ ${totalStudentsCount} sinh viên đã được xếp vào lớp ${currentClass?.name || currentClass?.code}. Sinh viên sẽ nhận được thông báo trong hệ thống và có thể thấy lớp học của mình. Bạn có chắc chắn muốn chốt danh sách?`
        }
        confirmText="Xác nhận & Gửi thông báo"
        variant="success"
      />

      {currentClass ? (
        <ClassAppendixPdfDialog
          isOpen={isExportPdfModalOpen}
          onClose={() => setIsExportPdfModalOpen(false)}
          program={program}
          currentClass={currentClass}
          students={exportStudentsList}
        />
      ) : null}

      <CandidateApplicationModal
        isOpen={Boolean(selectedCandidateModal)}
        candidateId={selectedCandidateModal?.id ?? null}
        initialTab={selectedCandidateModal?.tab ?? 'LETTER'}
        onClose={() => setSelectedCandidateModal(null)}
      />

      {activeAdmissionCycle || primaryCycle ? (
        <SubmitProposalModal
          isOpen={isSubmitProposalModalOpen}
          onClose={() => setIsSubmitProposalModalOpen(false)}
          candidateCount={proposalDetail?.candidates?.length ?? 0}
          onSubmit={(notes) => submitProposalMutation.mutate(notes)}
          isPending={submitProposalMutation.isPending}
        />
      ) : null}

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

      <ForwardProposalModal
        isOpen={isForwardModalOpen}
        onClose={() => setIsForwardModalOpen(false)}
        onSubmit={(notes) => forwardMutation.mutate(notes)}
        isPending={forwardMutation.isPending}
      />

      <ReturnProposalResultModal
        isOpen={isReturnResultModalOpen}
        onClose={() => setIsReturnResultModalOpen(false)}
        onSubmit={(notes) => returnResultMutation.mutate(notes)}
        isPending={returnResultMutation.isPending}
        rectorDecision={proposalDetail?.proposal?.rectorDecision}
        rectorDecisionNo={proposalDetail?.proposal?.rectorDecisionNo}
        rectorNotes={proposalDetail?.proposal?.rectorNotes}
      />
    </>
  );
}
