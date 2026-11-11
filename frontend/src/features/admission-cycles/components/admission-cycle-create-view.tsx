'use client';

import { AlertCircle, CalendarPlus, LoaderCircle } from 'lucide-react';
import Link from 'next/link';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';

import { useAdmissionCycleCreate } from './admission-cycle-create/hooks/use-admission-cycle-create';
import { CycleCreateBasicInfoCard } from './admission-cycle-create/ui/cycle-create-basic-info-card';
import { CycleCreateSideCards } from './admission-cycle-create/ui/cycle-create-side-cards';

export function AdmissionCycleCreateView() {
  const form = useAdmissionCycleCreate();

  if (!form.hasCreatePermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          backButton={<BackButton fallbackUrl="/dashboard/admission-cycles" />}
          icon={CalendarPlus}
          title="Tạo đợt xét tuyển mới"
          subtitle="Thiết lập kế hoạch tuyển sinh, thời hạn nhận hồ sơ và tiêu chí xét tuyển"
        />

        {/* Error Alert */}
        {form.errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{form.errorMessage}</span>
          </div>
        )}

        {/* 2-Column Balanced Minimalist Form */}
        <form id="create-cycle-form" onSubmit={form.handleSubmit} className="mt-5">
          {form.sourceCycleId && (
            <fieldset className="mb-6 rounded-xl bg-white p-5">
              <legend className="text-lg font-semibold">Sinh viên xét bổ sung</legend>
              <p className="mb-4 text-sm text-slate-600">
                Chọn sinh viên không đạt ở đợt trước. Sinh viên đã đạt không được xét lại.
              </p>
              {form.sourceApplications.isPending && <p>Đang tải danh sách...</p>}
              {form.sourceApplications.isError && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void form.sourceApplications.refetch()}
                >
                  Tải lại danh sách
                </Button>
              )}
              {!form.sourceApplications.isPending &&
                !form.sourceApplications.isError &&
                !form.supplementaryCandidates.length && <p>Không có sinh viên cần xét bổ sung.</p>}
              <div className="max-h-72 space-y-2 overflow-auto">
                {form.supplementaryCandidates.map((app) => (
                  <label
                    key={app.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg bg-slate-50 p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form.rosterEnrollmentIds.includes(app.enrollmentId!)}
                      onChange={(event) =>
                        form.setRosterEnrollmentIds((ids) =>
                          event.target.checked
                            ? [...ids, app.enrollmentId!]
                            : ids.filter((id) => id !== app.enrollmentId),
                        )
                      }
                    />
                    <span>
                      {app.studentCode} — {app.studentName}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
            {/* Left Column: Thông tin đợt (7 cols) */}
            <CycleCreateBasicInfoCard
              allowPaperSubmission={form.allowPaperSubmission}
              admissionFormTemplates={form.admissionFormTemplates}
              applicationFormTemplateId={form.applicationFormTemplateId}
              studyPlanTemplates={form.studyPlanTemplates}
              studyPlanTemplateId={form.studyPlanTemplateId}
              description={form.description}
              isLoadingOptions={form.isLoadingOptions}
              isQuotaBelowProgram={form.isQuotaBelowProgram}
              isRefreshing={form.isRefreshing}
              isRosterCycle={form.isRosterCycle}
              name={form.name}
              onAllowPaperSubmissionChange={form.setAllowPaperSubmission}
              onApplicationFormTemplateChange={form.setApplicationFormTemplateId}
              onStudyPlanTemplateChange={form.setStudyPlanTemplateId}
              onDescriptionChange={form.setDescription}
              onNameChange={(value) => {
                form.setName(value);
                form.setIsNameCustomized(true);
              }}
              onProgramChange={form.handleProgramChange}
              onQuotaChange={form.setQuota}
              onTypeChange={form.handleTypeChange}
              options={form.options}
              programId={form.programId}
              programQuota={form.programQuota}
              quota={form.quota}
              type={form.type}
            />

            {/* Right Column: Bộ tiêu chí & Khung thời gian (5 cols) */}
            <CycleCreateSideCards
              availableVersions={form.availableVersions}
              criteriaSearch={form.criteriaSearch}
              endDate={form.endDate}
              filteredVersions={form.filteredVersions}
              inspectingVersion={form.inspectingVersion}
              isRefreshing={form.isRefreshing}
              onCriteriaSearchChange={form.setCriteriaSearch}
              onEndDateChange={form.setEndDate}
              onInspectVersion={form.setInspectingVersion}
              onRefreshOptions={() => void form.handleRefreshOptions()}
              onSelectVersion={form.setScoringRuleSetVersionId}
              scoringCreateHref={form.scoringCreateHref}
              scoringRuleSetVersionId={form.scoringRuleSetVersionId}
              selectedProgram={form.selectedProgram}
              startDate={form.startDate}
              type={form.type}
              onStartDateChange={form.setStartDate}
            />
          </div>

          {/* Bottom Action Bar (đồng bộ tạo chương trình) */}
          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-200/80 pt-5 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              nativeButton={false}
              render={<Link href="/dashboard/admission-cycles" />}
              disabled={form.createMutation.isPending}
              className="h-10 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              disabled={
                form.createMutation.isPending || !form.programId || !form.scoringRuleSetVersionId
              }
              className="bg-accent hover:bg-accent-strong h-10 px-6 text-sm font-semibold text-white shadow-2xs transition-all"
            >
              {form.createMutation.isPending && (
                <LoaderCircle className="mr-2 size-4 animate-spin" />
              )}
              Tạo đợt xét duyệt
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
