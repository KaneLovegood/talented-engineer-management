'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type FormEvent, type MouseEvent, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { FormSkeleton } from '@/components/ui/skeleton';
import {
  ForwardProposalModal,
  RectorDecisionModal,
  RejectProposalModal,
  ReturnProposalResultModal,
  SubmitProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ClassEditModal } from '@/features/programs/components/class-edit-modal';
import { useProgramDetailData } from '@/features/programs/components/program-detail/hooks/use-program-detail-data';
import { useProgramDetailEffects } from '@/features/programs/components/program-detail/hooks/use-program-detail-effects';
import { useProgramDetailForm } from '@/features/programs/components/program-detail/hooks/use-program-detail-form';
import { useProgramDetailMutations } from '@/features/programs/components/program-detail/hooks/use-program-detail-mutations';
import { useProgramDetailSave } from '@/features/programs/components/program-detail/hooks/use-program-detail-save';
import { ProgramDetailActions } from '@/features/programs/components/program-detail/ui/program-detail-actions';
import { ProgramDetailBanners } from '@/features/programs/components/program-detail/ui/program-detail-banners';
import { ProgramDetailHeader } from '@/features/programs/components/program-detail/ui/program-detail-header';
import { ProgramDetailModals } from '@/features/programs/components/program-detail/ui/program-detail-modals';
import { ProgramInfoForm } from '@/features/programs/components/program-detail/ui/program-info-form';
import { ProgramSideSections } from '@/features/programs/components/program-detail/ui/program-side-sections';

// Màn hình chi tiết chương trình (đã tách logic ra hooks/lib/ui trong
// ./program-detail). Component này chỉ điều phối + render khung.
export function ProgramDetailView() {
  const params = useParams();
  const programId = (params?.programId as string) || '';

  const data = useProgramDetailData(programId);

  const form = useProgramDetailForm({
    classes: data.classes,
    faculties: data.faculties,
    isActive: data.isActive,
    majors: data.majors,
    program: data.program,
  });

  const targetCycleId = data.activeAdmissionCycle?.id ?? data.primaryCycle?.id;

  const mutations = useProgramDetailMutations({
    isSystemAdmin: data.isSystemAdmin,
    programId,
    targetCycleId,
  });

  const save = useProgramDetailSave({
    classes: data.classes,
    code: form.code,
    createClassMutation: mutations.createClassMutation,
    description: form.description,
    entryCohortNumber: form.entryCohortNumber,
    hasEnrolledStudents: data.hasEnrolledStudents,
    isActive: data.isActive,
    isDraft: data.program?.status === 'DRAFT',
    isEditing: form.isEditing,
    isSaving: form.isSaving,
    isSystemAdmin: data.isSystemAdmin,
    name: form.name,
    newClassCapacity: mutations.newClassCapacity,
    newClassCode: mutations.newClassCode,
    program: data.program,
    programId,
    selectedFacultyCode: form.selectedFacultyCode,
    selectedMajorCode: form.selectedMajorCode,
    setClassToEdit: mutations.setClassToEdit,
    setFormError: form.setFormError,
    setIsAddClassModalOpen: mutations.setIsAddClassModalOpen,
    setIsConfirmSaveModalOpen: form.setIsConfirmSaveModalOpen,
    setIsEditing: form.setIsEditing,
    setIsSaving: form.setIsSaving,
    setIsSyncingClasses: form.setIsSyncingClasses,
    setNewClassCapacity: mutations.setNewClassCapacity,
    setNewClassCode: mutations.setNewClassCode,
    suggestions: form.suggestions,
    talentedEngineerYear: form.talentedEngineerYear,
    updateClassMutation: mutations.updateClassMutation,
    updateProgramMutation: mutations.updateProgramMutation,
  });

  useProgramDetailEffects({
    canDeleteProgram: data.canDeleteProgram,
    canEditProgram: data.canEditProgram,
    initFormStates: form.initFormStates,
    isDeleteModalOpen: mutations.isDeleteModalOpen,
    isEditing: form.isEditing,
    program: data.program,
    setDeleteAdminReason: mutations.setDeleteAdminReason,
    setDeleteError: mutations.setDeleteError,
    setDeletePassword: mutations.setDeletePassword,
    setIsDeleteModalOpen: mutations.setIsDeleteModalOpen,
    setIsEditing: form.setIsEditing,
  });

  useEffect(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, []);

  if (data.programQuery.isLoading) {
    return (
      <main className="bg-drive-bg min-h-dvh pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-[28px] border border-slate-200/60 bg-white p-8 shadow-xs">
            <FormSkeleton label="Đang tải thông tin chương trình..." />
          </div>
        </div>
      </main>
    );
  }

  if (!data.program) {
    return (
      <main className="bg-drive-bg min-h-dvh pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-[28px] border border-slate-200/60 bg-white p-10 text-center shadow-xs">
            <AlertCircle className="mx-auto size-10 text-rose-500" />
            <h2 className="text-drive-text-main mt-3 text-lg font-bold">
              Không tìm thấy chương trình
            </h2>
            <p className="text-drive-text-muted mt-1 text-xs">
              Chương trình không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-5">
              <Link href="/dashboard/programs">
                <Button
                  variant="outline"
                  className="text-drive-text-main hover:bg-drive-card rounded-full border-slate-300 px-5 text-sm font-medium"
                >
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách chương trình
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const program = data.program;
  const isDraft = program.status === 'DRAFT';

  const handleSaveEditClick = (e: MouseEvent) => {
    e.preventDefault();
    const formEl = document.getElementById('program-edit-form') as HTMLFormElement | null;
    if (formEl && !formEl.reportValidity()) {
      return;
    }
    void save.handleSaveProgram(e as unknown as FormEvent);
  };

  const handleApplyAllSuggestions = async () => {
    form.setIsConfirmSaveModalOpen(false);
    const newName = form.suggestions.suggestedName || form.name;
    const newCode = form.suggestions.suggestedCode || form.code;
    const newCohort = form.suggestions.suggestedCohort || form.entryCohortNumber;
    if (form.suggestions.suggestedName) {
      form.setName(form.suggestions.suggestedName);
    }
    if (form.suggestions.suggestedCode) {
      form.setCode(form.suggestions.suggestedCode);
    }
    if (isDraft && form.suggestions.suggestedCohort) {
      form.setEntryCohortNumber(form.suggestions.suggestedCohort);
    }
    if (form.suggestions.mismatchedClasses?.length) {
      await save.handleSyncAllClassCodes();
    }
    await save.handleSaveProgram(undefined, true, {
      name: newName,
      code: newCode,
      entryCohortNumber: newCohort,
    });
  };

  return (
    <main className="bg-drive-bg min-h-dvh pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:rounded-[28px] sm:p-6 lg:p-8">
          {/* Page Header Google Drive M3 */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-4 sm:gap-3 sm:pb-5">
            <ProgramDetailHeader isEditing={form.isEditing} />
            <ProgramDetailActions
              activeAdmissionCycle={data.activeAdmissionCycle}
              canCreateCycle={data.canCreateCycle}
              canDeleteProgram={data.canDeleteProgram}
              canEditProgram={data.canEditProgram}
              deletePending={mutations.deleteProgramMutation.isPending}
              hasAnyAction={data.hasAnyAction}
              isAcademicAffairs={data.isAcademicAffairs}
              isActive={data.isActive ?? false}
              isEditing={form.isEditing}
              isFaculty={data.isFaculty}
              isSaving={form.isSaving}
              isSchoolLeadership={data.isSchoolLeadership}
              isStudent={data.isStudent}
              onCancelEdit={form.handleCancelEdit}
              onDeleteProgram={() => {
                mutations.setDeletePassword('');
                mutations.setDeleteAdminReason('');
                mutations.setDeleteError(null);
                mutations.setIsDeleteModalOpen(true);
              }}
              onForwardModal={() => mutations.setIsForwardModalOpen(true)}
              onRectorModal={() => mutations.setIsRectorModalOpen(true)}
              onRejectModal={() => mutations.setIsRejectModalOpen(true)}
              onReturnResultModal={() => mutations.setIsReturnResultModalOpen(true)}
              onSaveEdit={handleSaveEditClick}
              onStartEdit={form.handleStartEdit}
              onSubmitProposalModal={() => mutations.setIsSubmitProposalModalOpen(true)}
              program={program}
              proposalDetail={data.proposalDetail}
              proposalStatus={data.proposalStatus}
              statusPending={mutations.statusMutation.isPending}
              submitProposalPending={mutations.submitProposalMutation.isPending}
              onToggleStatus={() =>
                mutations.statusMutation.mutate(data.isActive ? 'INACTIVE' : 'ACTIVE')
              }
            />
          </div>

          <ProgramDetailBanners
            formError={form.formError}
            isEditing={form.isEditing}
            proposalDetail={data.proposalDetail}
            proposalStatus={data.proposalStatus}
          />

          {/* Vertical Stacked Form / View */}
          <form
            id="program-edit-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (form.isEditing) {
                void save.handleSaveProgram(e);
              }
            }}
            className="mt-6 flex flex-col gap-8"
          >
            {/* Section 1: Thông tin chương trình (Full-width) */}
            <ProgramInfoForm
              activeAdmissionCycle={data.activeAdmissionCycle}
              autoGeneratedCode={form.autoGeneratedCode}
              availableMajors={form.availableMajors}
              canEditProgram={data.canEditProgram}
              code={form.code}
              description={form.description}
              entryCohortNumber={form.entryCohortNumber}
              facultyOptions={form.facultyOptions}
              hasEnrolledStudents={data.hasEnrolledStudents}
              isActive={data.isActive ?? false}
              isDraft={isDraft}
              isEditing={form.isEditing}
              isSystemAdmin={data.isSystemAdmin}
              name={form.name}
              onCodeChange={form.setCode}
              onDescriptionChange={form.setDescription}
              onEntryCohortChange={form.setEntryCohortNumber}
              onFacultyChange={form.handleFacultyChange}
              onFormErrorClear={() => form.setFormError(null)}
              onMajorChange={(value) => {
                form.setSelectedMajorCode(value);
                form.setFormError(null);
              }}
              onNameChange={form.setName}
              onResetToAutoCode={form.resetToAutoCode}
              onStatusChange={(status) => mutations.statusMutation.mutate(status)}
              onTalentedEngineerYearChange={form.setTalentedEngineerYear}
              optionsError={data.optionsQuery.error}
              program={program}
              proposalDetail={data.proposalDetail}
              proposalStatus={data.proposalStatus}
              selectedFacultyCode={form.selectedFacultyCode}
              selectedMajorCode={form.selectedMajorCode}
              statusPending={mutations.statusMutation.isPending}
              suggestions={form.suggestions}
              talentedEngineerYear={form.talentedEngineerYear}
            />

            {/* Section 2 & 3: Danh sách lớp học & Đợt xét duyệt (Full-width) */}
            <ProgramSideSections
              canCreateCycle={data.canCreateCycle}
              canManageClasses={data.canManageClasses}
              classes={data.classes}
              classesLoading={data.classesQuery.isLoading}
              cyclesLoading={data.cyclesQuery.isLoading}
              isEditing={form.isEditing}
              isStudent={data.isStudent}
              mismatchedClasses={form.suggestions.mismatchedClasses ?? []}
              onApplyClassSuggestion={(classId, suggestedCode) =>
                mutations.updateClassMutation.mutate({
                  classId,
                  data: {
                    adminReason: data.isSystemAdmin ? 'Đồng bộ mã lớp theo khóa' : undefined,
                    code: suggestedCode,
                    name: suggestedCode,
                  },
                })
              }
              onDeleteClass={(cls) => mutations.setClassToDelete(cls)}
              onEditClass={(cls) => save.openEditClassModal(cls)}
              onOpenAddClass={save.handleOpenAddClassModal}
              programCycles={data.activeProgramCycles}
              programId={programId}
            />
          </form>
        </div>

        {/* Edit / Customize Class Modal */}
        <ClassEditModal
          isOpen={Boolean(mutations.classToEdit)}
          onClose={() => mutations.setClassToEdit(null)}
          programId={programId}
          classItem={mutations.classToEdit}
          targetCohort={form.suggestions.targetCohort}
          isSystemAdmin={data.isSystemAdmin}
        />

        <ProgramDetailModals
          classToDelete={mutations.classToDelete}
          code={form.code}
          createClassPending={mutations.createClassMutation.isPending}
          deleteAdminReason={mutations.deleteAdminReason}
          deleteClassPending={mutations.deleteClassMutation.isPending}
          deleteError={mutations.deleteError}
          deletePassword={mutations.deletePassword}
          deleteProgramPending={mutations.deleteProgramMutation.isPending}
          entryCohortNumber={form.entryCohortNumber}
          isAddClassModalOpen={mutations.isAddClassModalOpen}
          isConfirmSaveModalOpen={form.isConfirmSaveModalOpen}
          isDeleteModalOpen={mutations.isDeleteModalOpen}
          isDraft={isDraft}
          isSaving={form.isSaving}
          isSystemAdmin={data.isSystemAdmin}
          name={form.name}
          newClassCapacity={mutations.newClassCapacity}
          newClassCode={mutations.newClassCode}
          onAddClassSubmit={save.handleAddClassSubmit}
          onApplyAllSuggestions={() => void handleApplyAllSuggestions()}
          onCloseAddClass={() => mutations.setIsAddClassModalOpen(false)}
          onCloseConfirmSave={() => form.setIsConfirmSaveModalOpen(false)}
          onCloseDeleteClass={() => mutations.setClassToDelete(null)}
          onCloseDeleteProgram={() => {
            if (!mutations.deleteProgramMutation.isPending) {
              mutations.setIsDeleteModalOpen(false);
              mutations.setDeletePassword('');
              mutations.setDeleteAdminReason('');
              mutations.setDeleteError(null);
            }
          }}
          onConfirmDeleteClass={() => {
            if (mutations.classToDelete) {
              mutations.deleteClassMutation.mutate({
                classId: mutations.classToDelete.id,
                reason: data.isSystemAdmin ? 'Admin delete empty class' : undefined,
              });
            }
          }}
          onConfirmDeleteProgram={() => {
            if (!mutations.deletePassword.trim()) {
              mutations.setDeleteError('Vui lòng nhập mật khẩu xác nhận.');
              return;
            }
            if (data.isSystemAdmin && !mutations.deleteAdminReason.trim()) {
              mutations.setDeleteError('Quản trị viên hệ thống phải nhập lý do xóa chương trình.');
              return;
            }
            mutations.setDeleteError(null);
            void mutations.deleteProgramMutation.mutateAsync();
          }}
          onConfirmSaveAnyway={() => {
            form.setIsConfirmSaveModalOpen(false);
            void save.handleSaveProgram(undefined, true);
          }}
          onDeleteAdminReasonChange={(value) => {
            mutations.setDeleteAdminReason(value);
            mutations.setDeleteError(null);
          }}
          onDeletePasswordChange={(value) => {
            mutations.setDeletePassword(value);
            mutations.setDeleteError(null);
          }}
          onNewClassCapacityChange={mutations.setNewClassCapacity}
          onNewClassCodeChange={mutations.setNewClassCode}
          program={program}
          suggestions={form.suggestions}
        />

        {/* Submit Proposal Modal for the entire program */}
        {(data.activeAdmissionCycle || data.primaryCycle) && (
          <SubmitProposalModal
            isOpen={mutations.isSubmitProposalModalOpen}
            onClose={() => mutations.setIsSubmitProposalModalOpen(false)}
            candidateCount={data.proposalDetail?.candidates?.length ?? 0}
            onSubmit={(notes) => mutations.submitProposalMutation.mutate(notes)}
            isPending={mutations.submitProposalMutation.isPending}
          />
        )}

        {/* Rector Decision Modal for BGH approval */}
        <RectorDecisionModal
          isOpen={mutations.isRectorModalOpen}
          onClose={() => mutations.setIsRectorModalOpen(false)}
          onSubmit={(input) => mutations.decideProposalMutation.mutate(input)}
          isPending={mutations.decideProposalMutation.isPending}
        />

        {/* Reject Proposal Modal */}
        <RejectProposalModal
          isOpen={mutations.isRejectModalOpen}
          onClose={() => mutations.setIsRejectModalOpen(false)}
          onSubmit={(notes) => mutations.decideProposalMutation.mutate({ action: 'REJECT', notes })}
          isPending={mutations.decideProposalMutation.isPending}
          roleName={data.isSchoolLeadership ? 'Ban Giám hiệu' : 'Phòng Đào tạo'}
        />

        {/* Forward Proposal Modal for Academic Affairs */}
        <ForwardProposalModal
          isOpen={mutations.isForwardModalOpen}
          onClose={() => mutations.setIsForwardModalOpen(false)}
          onSubmit={(notes) => mutations.forwardProposalMutation.mutate(notes)}
          isPending={mutations.forwardProposalMutation.isPending}
        />

        {/* Return Result Modal for Academic Affairs to return result to program */}
        <ReturnProposalResultModal
          isOpen={mutations.isReturnResultModalOpen}
          onClose={() => mutations.setIsReturnResultModalOpen(false)}
          rectorDecision={data.proposalDetail?.proposal?.rectorDecision}
          rectorDecisionNo={data.proposalDetail?.proposal?.rectorDecisionNo}
          rectorNotes={data.proposalDetail?.proposal?.rectorNotes}
          onSubmit={(notes) => mutations.returnResultMutation.mutate(notes)}
          isPending={mutations.returnResultMutation.isPending}
        />
      </div>
    </main>
  );
}
