'use client';

import { AlertCircle, LoaderCircle } from 'lucide-react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { getApiErrorMessage } from '@/lib/api-error';

import type { RuleSetSetupProps } from './rule-set-setup.types';
import { RuleSetSetupFields } from './rule-set-setup-fields';
import { useRuleSetForm } from './use-rule-set-form';

export type { RuleSetSetupProps } from './rule-set-setup.types';

const DEFAULT_CREATE_FORM_ID = 'rule-set-create-form';

export function RuleSetSetup(props: RuleSetSetupProps) {
  const { formId, layout = 'embedded', onCancel } = props;

  const {
    applicableCohort,
    availableMajors,
    clearDraft,
    copySourceName,
    description,
    error,
    facultyOptions,
    handleSubmit,
    isDetailMode,
    isReadOnly,
    majorCode,
    majorName,
    managingDepartment,
    name,
    organizationOptionsQuery,
    organizationUnits,
    publicationScope,
    saving,
    selectedFaculty,
    setApplicableCohort,
    setDescription,
    setError,
    setMajorCode,
    setMajorName,
    setManagingDepartment,
    setName,
    setPublicationScope,
    setTemplateKind,
    templateKind,
  } = useRuleSetForm(props);

  const selectedFacultyCode = selectedFaculty?.code ?? managingDepartment;
  const effectiveFormId = formId ?? (isDetailMode ? 'rule-set-form' : DEFAULT_CREATE_FORM_ID);
  const organizationError = organizationOptionsQuery.error
    ? getApiErrorMessage(organizationOptionsQuery.error)
    : null;

  const parsedCohort = Number(applicableCohort);
  const canSubmit = Boolean(
    name.trim() &&
    selectedFacultyCode &&
    majorCode &&
    applicableCohort.trim() &&
    Number.isFinite(parsedCohort) &&
    parsedCohort >= 1,
  );

  const handleCancelAndClearDraft = () => {
    clearDraft();
    onCancel?.();
  };

  const fieldsNode = (
    <RuleSetSetupFields
      applicableCohort={applicableCohort}
      availableMajors={availableMajors}
      copySourceName={copySourceName}
      description={description}
      facultyOptions={facultyOptions}
      isDetailMode={isDetailMode}
      isLoadingOrganization={organizationOptionsQuery.isPending}
      isReadOnly={isReadOnly}
      majorCode={majorCode}
      majorName={majorName}
      managingDepartment={managingDepartment}
      name={name}
      onApplicableCohortChange={(value) => {
        setApplicableCohort(value);
        setError(null);
      }}
      onDescriptionChange={setDescription}
      onMajorChange={(code, nextMajorName) => {
        setMajorCode(code);
        setMajorName(nextMajorName);
        setError(null);
      }}
      onManagingDepartmentChange={(value) => {
        setManagingDepartment(value);
        setError(null);
      }}
      onNameChange={(value) => {
        setName(value);
        setError(null);
      }}
      onPublicationScopeChange={(value) => {
        setPublicationScope(value);
        setError(null);
      }}
      onTemplateKindChange={(value) => {
        setTemplateKind(value);
        setError(null);
      }}
      organizationCount={organizationUnits.length}
      organizationError={organizationError}
      publicationScope={publicationScope}
      saving={saving}
      selectedFacultyCode={selectedFacultyCode}
      templateKind={templateKind ?? 'ADMISSION'}
    />
  );

  const errorBanner = error ? (
    <DismissibleNotice
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
      <span>{error}</span>
    </DismissibleNotice>
  ) : null;

  if (!isDetailMode && layout === 'sheet') {
    return (
      <DriveSheetMain>
        <div>
          {/* Top Breadcrumb & Primary Action Bar — đồng bộ Tạo đợt xét tuyển & Thư viện mẫu */}
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pt-0">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-3.5 dark:border-neutral-800">
              <BreadcrumbBack
                href="/dashboard/scoring"
                parentLabel="Tiêu chí đánh giá"
                currentLabel={copySourceName ? 'Sao chép bộ tiêu chí' : 'Tạo mới'}
                backLabel="Quay lại danh sách bộ tiêu chí"
                onBack={onCancel}
              />

              <div className="flex shrink-0 items-center gap-2">
                {onCancel && (
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    disabled={saving}
                    onClick={handleCancelAndClearDraft}
                    className="h-9 px-4 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
                  >
                    Hủy
                  </Button>
                )}
                <Button
                  type="submit"
                  form={effectiveFormId}
                  variant="drive-primary"
                  shape="pill"
                  disabled={saving || !canSubmit}
                  className="h-9 px-4 text-xs font-semibold shadow-xs sm:h-10 sm:px-6 sm:text-sm"
                >
                  {saving && (
                    <LoaderCircle
                      aria-hidden="true"
                      className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4"
                    />
                  )}
                  {saving ? 'Đang tạo...' : 'Tạo bộ tiêu chí'}
                </Button>
              </div>
            </div>
          </div>

          {/* Structured F-Pattern Document Body */}
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-16 sm:px-6 lg:px-8">
            {errorBanner}

            <form id={effectiveFormId} onSubmit={handleSubmit}>
              {fieldsNode}

              {/* Compact Footer Hint & Mobile Actions */}
              <div className="flex flex-col-reverse gap-3 border-t border-slate-200/80 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800">
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  {canSubmit
                    ? 'Bộ tiêu chí mới sẽ được tạo ở trạng thái Bản nháp; bạn có thể thêm tiêu chí và thiết kế mẫu đơn ngay sau khi tạo.'
                    : 'Nhập tên bộ tiêu chí và chọn đủ khoa, ngành, khóa áp dụng để bật nút Tạo bộ tiêu chí.'}
                </p>

                <div className="flex items-center justify-end gap-2 sm:hidden">
                  {onCancel && (
                    <Button
                      type="button"
                      variant="drive-outline"
                      shape="pill"
                      disabled={saving}
                      onClick={handleCancelAndClearDraft}
                      className="h-9 px-4 text-xs font-semibold"
                    >
                      Hủy
                    </Button>
                  )}
                  <Button
                    type="submit"
                    variant="drive-primary"
                    shape="pill"
                    disabled={saving || !canSubmit}
                    className="h-9 px-5 text-xs font-semibold shadow-xs"
                  >
                    {saving && (
                      <LoaderCircle aria-hidden="true" className="mr-1.5 size-3.5 animate-spin" />
                    )}
                    {saving ? 'Đang tạo...' : 'Tạo bộ tiêu chí'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </DriveSheetMain>
    );
  }

  if (layout === 'plain') {
    return (
      <form id={effectiveFormId} onSubmit={handleSubmit} className="w-full">
        {errorBanner}
        {fieldsNode}
      </form>
    );
  }

  return (
    <form id={effectiveFormId} onSubmit={handleSubmit} className="w-full">
      {errorBanner}

      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
        {fieldsNode}
      </div>

      {!isDetailMode && (
        <div className="mt-4 flex items-center justify-end gap-2">
          {onCancel && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              disabled={saving}
              onClick={handleCancelAndClearDraft}
              className="h-9 px-4 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
            >
              Hủy
            </Button>
          )}
          <Button
            type="submit"
            variant="drive-primary"
            shape="pill"
            disabled={saving || !canSubmit}
            className="h-9 px-4 text-xs font-semibold shadow-xs sm:h-10 sm:px-6 sm:text-sm"
          >
            {saving && <LoaderCircle aria-hidden="true" className="mr-1.5 size-3.5 animate-spin" />}
            {saving ? 'Đang tạo...' : 'Tạo bộ tiêu chí'}
          </Button>
        </div>
      )}
    </form>
  );
}
