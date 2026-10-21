'use client';

import { LoaderCircle } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { getApiErrorMessage } from '@/lib/api-error';

import { RuleSetScopeCard } from './rule-set-scope-card';
import type { RuleSetSetupProps } from './rule-set-setup.types';
import { useRuleSetForm } from './use-rule-set-form';

export type { RuleSetSetupProps } from './rule-set-setup.types';

export function RuleSetSetup(props: RuleSetSetupProps) {
  const { formId, onCancel } = props;
  const nameInputRef = useRef<HTMLInputElement>(null);
  const cohortInputRef = useRef<HTMLInputElement>(null);

  const {
    applicableCohort,
    availableMajors,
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

  return (
    <form
      id={formId ?? (isDetailMode ? 'rule-set-form' : undefined)}
      onSubmit={handleSubmit}
      className="w-full"
    >
      <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Left Column: Thông tin bộ tiêu chí (7 cols) */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex flex-1 flex-col justify-between gap-4 sm:gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              <FormField label="TÊN BỘ TIÊU CHÍ" required className="sm:col-span-2">
                <Input
                  ref={nameInputRef}
                  required
                  readOnly={isReadOnly}
                  disabled={saving}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setError(null);
                  }}
                  placeholder="Ví dụ: Bộ tiêu chí Tuyển đầu vào - KSTN KTPM K21"
                  className={`h-10 text-sm ${
                    isReadOnly
                      ? 'cursor-default border-slate-200 bg-white font-medium text-slate-900 focus:border-slate-200 focus:ring-0'
                      : 'font-semibold'
                  }`}
                />
              </FormField>

              <FormField
                label="KHOA / ĐƠN VỊ QUẢN LÝ"
                required
                className="sm:col-span-2"
                error={
                  organizationOptionsQuery.error
                    ? getApiErrorMessage(organizationOptionsQuery.error)
                    : null
                }
              >
                <SearchableSelect
                  options={facultyOptions}
                  value={selectedFaculty?.code ?? managingDepartment}
                  onChange={(val) => {
                    setManagingDepartment(val);
                    setError(null);
                  }}
                  placeholder={
                    organizationOptionsQuery.isPending
                      ? 'Đang tải khoa / viện...'
                      : 'Chọn khoa / viện'
                  }
                  searchPlaceholder="Tìm kiếm khoa / viện..."
                  disabled={
                    saving || organizationOptionsQuery.isPending || organizationUnits.length === 0
                  }
                  className={
                    isReadOnly
                      ? 'pointer-events-none [&>button]:cursor-default [&>button]:border-slate-200 [&>button]:bg-white [&>button]:text-slate-900 [&>button_span]:text-slate-900 [&>button_svg]:hidden'
                      : ''
                  }
                  required
                />
              </FormField>

              <FormField label="NGÀNH ÁP DỤNG" required>
                <Select
                  required
                  value={majorCode}
                  onChange={(event) => {
                    const code = event.target.value;
                    setMajorCode(code);
                    setError(null);
                    const found = availableMajors.find((m) => m.code === code);
                    if (found) {
                      setMajorName(found.name);
                    }
                  }}
                  disabled={
                    saving ||
                    (!isReadOnly &&
                      (organizationOptionsQuery.isPending ||
                        !managingDepartment ||
                        availableMajors.length === 0))
                  }
                  className={`h-10 text-sm ${
                    isReadOnly
                      ? 'pointer-events-none cursor-default border-slate-200 bg-white text-slate-900 opacity-100 focus:ring-0 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                      : ''
                  }`}
                >
                  {!managingDepartment ? (
                    <option value="" disabled>
                      Vui lòng chọn khoa / đơn vị trước
                    </option>
                  ) : availableMajors.length === 0 ? (
                    <option value="" disabled>
                      {isDetailMode && majorName
                        ? `${majorName} (${majorCode || 'Mặc định'})`
                        : 'Không có ngành thuộc khoa này'}
                    </option>
                  ) : (
                    availableMajors.map((major) => (
                      <option key={major.code} value={major.code}>
                        {major.name} ({major.code})
                      </option>
                    ))
                  )}
                </Select>
              </FormField>

              <FormField label="KHÓA ÁP DỤNG" required>
                <InputGroup>
                  <InputAddon className="text-sm font-semibold">K</InputAddon>
                  <InputGroupInput
                    ref={cohortInputRef}
                    required
                    readOnly={isDetailMode || isReadOnly}
                    disabled={saving}
                    type="number"
                    min={1}
                    value={applicableCohort}
                    onChange={(event) => {
                      setApplicableCohort(event.target.value);
                      setError(null);
                    }}
                    placeholder="21"
                    aria-label="Số khóa áp dụng"
                    className={`h-10 text-sm ${
                      isReadOnly
                        ? 'cursor-default border-slate-200 bg-white font-medium text-slate-900 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                        : 'font-semibold disabled:bg-slate-50 disabled:text-slate-700'
                    }`}
                  />
                </InputGroup>
              </FormField>
            </div>

            <FormField label="MÔ TẢ" className="flex flex-1 flex-col">
              <Textarea
                readOnly={isReadOnly}
                disabled={saving}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Mô tả mục tiêu, đối tượng áp dụng và lưu ý của bộ tiêu chí..."
                className={`min-h-[100px] flex-1 resize-none text-sm ${
                  isReadOnly
                    ? 'cursor-default border-slate-200 bg-white text-slate-900 focus:ring-0'
                    : ''
                }`}
              />
            </FormField>
          </div>
        </div>

        {/* Right Column: Cấu hình áp dụng (5 cols) */}
        <div className="flex h-full flex-col gap-5 lg:col-span-5">
          <RuleSetScopeCard
            disabled={saving}
            isReadOnly={isReadOnly}
            publicationScope={publicationScope}
            templateKind={templateKind}
            onPublicationScopeChange={(scope) => {
              setPublicationScope(scope);
              setError(null);
            }}
            onTemplateKindChange={(kind) => {
              setTemplateKind(kind);
              setError(null);
            }}
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Action buttons (only in create mode) */}
      {!isDetailMode && (
        <div className="mt-4 flex items-center justify-end gap-3">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={onCancel}
              className="h-10 w-24 text-sm font-semibold text-slate-700"
            >
              Hủy
            </Button>
          )}
          <Button
            type="submit"
            disabled={saving}
            className="bg-accent hover:bg-accent-strong h-10 w-24 text-sm font-semibold text-white"
          >
            {saving ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : 'Tạo'}
          </Button>
        </div>
      )}
    </form>
  );
}
