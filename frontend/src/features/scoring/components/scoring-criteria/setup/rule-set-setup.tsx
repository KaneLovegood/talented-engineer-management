'use client';

import { Copy, LoaderCircle } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { CreateRuleSetInput, PublicationScope } from '@/features/scoring/types/scoring.types';
import { getApiErrorMessage } from '@/lib/api-error';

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

  return (
    <form
      id={formId ?? (isDetailMode ? 'rule-set-form' : undefined)}
      onSubmit={handleSubmit}
      className="w-full"
    >
      {!isDetailMode && copySourceName ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-blue-900">
          <Copy className="mt-0.5 size-4 shrink-0 text-[#0B57D0]" aria-hidden="true" />
          <span>
            Đang sao chép trọn bộ tiêu chí đánh giá và mẫu đơn giấy đi kèm từ{' '}
            <strong>&ldquo;{copySourceName}&rdquo;</strong>. Sau khi tạo, bộ mới hoạt động hoàn toàn
            độc lập để bạn chỉnh sửa tự do.
          </span>
        </div>
      ) : null}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
          {/* Hàng 1: Tên bộ tiêu chí (Full width) */}
          <FormField label="TÊN BỘ TIÊU CHÍ" required className="sm:col-span-2 lg:col-span-4">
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

          {/* Hàng 2: Phạm vi quản lý (Khoa 2 cols, Ngành 1 col, Khóa 1 col) */}
          <FormField
            label="KHOA / ĐƠN VỊ QUẢN LÝ"
            required
            className="sm:col-span-2 lg:col-span-2"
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
                organizationOptionsQuery.isPending ? 'Đang tải khoa / viện...' : 'Chọn khoa / viện'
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

          <FormField label="NGÀNH ÁP DỤNG" required className="sm:col-span-1 lg:col-span-1">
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

          <FormField label="KHÓA ÁP DỤNG" required className="sm:col-span-1 lg:col-span-1">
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

          {/* Hàng 3: Cấu hình đánh giá (Loại 2 cols, Phạm vi 2 cols) */}
          <FormField
            label="LOẠI ĐÁNH GIÁ"
            required
            helper="Giai đoạn áp dụng: Tuyển đầu vào, Xét lên lớp hoặc Hoàn thành chương trình."
            className="sm:col-span-1 lg:col-span-2"
          >
            <Select
              required
              disabled={saving || isReadOnly}
              value={templateKind}
              onChange={(event) => {
                setTemplateKind(event.target.value as CreateRuleSetInput['templateKind']);
                setError(null);
              }}
              className={`h-10 text-sm ${
                isReadOnly
                  ? 'pointer-events-none cursor-default border-slate-200 bg-white text-slate-900 opacity-100 focus:ring-0 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                  : ''
              }`}
            >
              <option value="ADMISSION">Tuyển đầu vào</option>
              <option value="PROMOTION">Xét lên lớp</option>
              <option value="COMPLETION">Hoàn thành chương trình</option>
            </Select>
          </FormField>

          <FormField
            label="PHẠM VI CÔNG BỐ"
            required
            helper="Phạm vi hiệu lực và quyền sử dụng bộ tiêu chí trên toàn hệ thống."
            className="sm:col-span-1 lg:col-span-2"
          >
            <Select
              required
              disabled={saving || isReadOnly}
              value={publicationScope}
              onChange={(event) => {
                setPublicationScope(event.target.value as PublicationScope);
                setError(null);
              }}
              className={`h-10 text-sm ${
                isReadOnly
                  ? 'pointer-events-none cursor-default border-slate-200 bg-white text-slate-900 opacity-100 focus:ring-0 disabled:bg-white disabled:text-slate-900 disabled:opacity-100'
                  : ''
              }`}
            >
              <option value="DEPARTMENT">Cấp Khoa / Viện</option>
              <option value="SECTOR">Cấp Ngành</option>
              <option value="SCHOOL_WIDE">Toàn trường</option>
            </Select>
          </FormField>

          {/* Hàng 4: Mô tả chi tiết (Full width) */}
          <FormField label="MÔ TẢ" className="sm:col-span-2 lg:col-span-4">
            <Textarea
              readOnly={isReadOnly}
              disabled={saving}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Mô tả mục tiêu, đối tượng áp dụng và lưu ý của bộ tiêu chí..."
              rows={5}
              className={`min-h-[130px] text-sm ${
                isReadOnly
                  ? 'cursor-default border-slate-200 bg-white text-slate-900 focus:ring-0'
                  : ''
              }`}
            />
          </FormField>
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
              onClick={() => {
                clearDraft();
                onCancel();
              }}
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
