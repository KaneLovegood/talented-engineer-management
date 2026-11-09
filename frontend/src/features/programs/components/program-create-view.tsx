'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { FormSkeleton } from '@/components/ui/skeleton';
import { useProgramCreate } from '@/features/programs/components/program-create/hooks/use-program-create';
import { ProgramCreateAttributeTiles } from '@/features/programs/components/program-create/ui/program-create-attribute-tiles';
import { ProgramCreateClassesSection } from '@/features/programs/components/program-create/ui/program-create-classes-section';
import { ProgramCreateDraftCycleCard } from '@/features/programs/components/program-create/ui/program-create-draft-cycle-card';
import { ProgramCreateHeader } from '@/features/programs/components/program-create/ui/program-create-header';
import { ProgramCreateHero } from '@/features/programs/components/program-create/ui/program-create-hero';
import { ProgramCreateSyncModal } from '@/features/programs/components/program-create/ui/program-create-sync-modal';
import { getApiErrorMessage } from '@/lib/api-error';

export function ProgramCreateView() {
  const create = useProgramCreate();

  useEffect(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, []);

  if (!create.canCreateProgram) {
    return (
      <AccessDeniedView
        backHref="/dashboard/programs"
        backLabel="Quay lại danh sách chương trình"
      />
    );
  }

  if (create.optionsQuery.isPending) {
    return (
      <main className="min-h-dvh bg-[#F8FAFD] pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs sm:rounded-[28px] sm:p-8">
            <FormSkeleton label="Đang tải dữ liệu khởi tạo chương trình..." />
          </div>
        </div>
      </main>
    );
  }

  if (!create.options) {
    return (
      <main className="min-h-dvh bg-[#F8FAFD] pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-2xs sm:rounded-[28px]">
            <AlertCircle className="mx-auto size-10 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              Không thể tải thông tin biểu mẫu
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {getApiErrorMessage(create.optionsQuery.error)}
            </p>
            <div className="mt-5">
              <Link href="/dashboard/programs">
                <Button
                  variant="outline"
                  className="rounded-full border-slate-300 px-5 text-sm font-medium hover:bg-slate-50"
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

  return (
    <main className="min-h-dvh bg-[#F8FAFD] pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:rounded-[28px] sm:p-6 lg:p-8">
          {/* Header chuẩn Google Material 3 */}
          <ProgramCreateHeader
            canCreateWithDraftCycle={create.canCreateWithDraftCycle}
            isSubmitting={create.isSubmitting}
            onDraftCycleSubmit={create.handleCreateWithDraftCycle}
            onSubmit={create.handleCreateProgram}
          />

          {create.error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2 text-xs font-medium text-rose-700 sm:text-sm"
            >
              {create.error}
            </div>
          )}

          <form
            id="program-create-form"
            onSubmit={(e) => create.handleSubmit(e)}
            className="mt-6 flex flex-col gap-6"
          >
            {/* Tiêu đề chương trình hero input + Năm chip + Bản nháp chip */}
            <ProgramCreateHero
              name={create.name}
              onClearError={() => create.setError(null)}
              onNameChange={create.setName}
              onTalentedEngineerYearChange={create.setTalentedEngineerYear}
              suggestions={create.suggestions}
              talentedEngineerYear={create.talentedEngineerYear}
            />

            {/* Khối thuộc tính Google Drive: Khoa, Ngành, Khóa, Mã chương trình + Mô tả */}
            <ProgramCreateAttributeTiles
              availableMajors={create.availableMajors}
              code={create.code}
              description={create.description}
              entryCohortNumber={create.entryCohortNumber}
              facultyOptions={create.facultyOptions}
              isCodeCustomized={create.isCodeCustomized}
              isSystemAdministrator={create.isSystemAdministrator}
              majorCode={create.majorCode}
              onClearError={() => create.setError(null)}
              onCodeChange={create.setCustomCode}
              onDescriptionChange={create.setDescription}
              onEntryCohortChange={create.setEntryCohortNumber}
              onFacultyChange={create.setFacultyCode}
              onMajorChange={create.setMajorCode}
              onResetToAutoCode={create.resetToAutoCode}
              selectedFacultyCode={create.effectiveFacultyCode}
              suggestions={create.suggestions}
            />

            {/* Danh sách lớp học chuẩn Google Drive M3 cards + 3-dots menu */}
            <ProgramCreateClassesSection
              editingClassIndex={create.editingClassIndex}
              effectiveClasses={create.effectiveClasses}
              handleAddClass={create.handleAddClass}
              handleFormatClassCodes={create.handleFormatClassCodes}
              handleOpenEditClass={create.handleOpenEditClass}
              handleRemoveClass={create.handleRemoveClass}
              handleSaveEditClass={create.handleSaveEditClass}
              onCloseEditClass={() => create.setEditingClassIndex(null)}
              setTempClassCapacity={create.setTempClassCapacity}
              setTempClassCode={create.setTempClassCode}
              suggestedClassCodes={create.suggestedClassCodes}
              tempClassCapacity={create.tempClassCapacity}
              tempClassCode={create.tempClassCode}
            />

            {/* Thẻ tạo kèm đợt xét tuyển đầu tiên (nếu có quyền) */}
            <ProgramCreateDraftCycleCard
              canCreateWithDraftCycle={create.canCreateWithDraftCycle}
              isSubmitting={create.isSubmitting}
              onDraftCycleSubmit={create.handleCreateWithDraftCycle}
            />
          </form>

          {/* Modal cảnh báo và đồng bộ gợi ý trước khi lưu */}
          <ProgramCreateSyncModal
            code={create.code}
            effectiveClasses={create.effectiveClasses}
            entryCohortNumber={create.entryCohortNumber}
            isClassCodesCustomized={create.isClassCodesCustomized}
            isOpen={create.isConfirmSaveModalOpen}
            isSubmitting={create.isSubmitting}
            name={create.name}
            onApplyAll={create.handleApplyAllSuggestions}
            onClose={create.handleCancelSyncModal}
            onConfirmWithoutSync={() => {
              create.setIsConfirmSaveModalOpen(false);
              void create.handleSubmit(undefined, true);
            }}
            suggestedClassCodes={create.suggestedClassCodes}
            suggestions={create.suggestions}
          />
        </div>
      </div>
    </main>
  );
}
