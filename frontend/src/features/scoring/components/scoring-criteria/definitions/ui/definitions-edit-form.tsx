'use client';

import { Maximize2, Minimize2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { CustomCriterionFieldsEditor } from '@/features/scoring/components/scoring-criteria/criterion/custom-criterion-fields-editor';
import { NumberInput } from '@/features/scoring/components/shared/criterion-form-fields';
import type {
  CriterionTemplateResponse,
  PublicationScope,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';

import type { TemplateCategory } from '../hooks/use-definitions-library';
import { inputClass, labelClass } from '../lib/definitions-metadata';

export function DefinitionsDetailHeader({
  title,
  subtitle,
  detailLayout,
  onToggleLayout,
  onClose,
}: {
  title: string;
  subtitle?: React.ReactNode;
  detailLayout: 'side' | 'full';
  onToggleLayout: () => void;
  onClose: () => void;
}) {
  return (
    <div className="bg-bg flex items-center justify-between border-b border-slate-200 px-6 py-4">
      <div className="min-w-0 pr-3">
        <h2 className="text-accent truncate text-base font-bold">{title}</h2>
        {subtitle && <div className="mt-0.5 text-xs text-slate-500">{subtitle}</div>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleLayout}
          className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          title={
            detailLayout === 'side'
              ? 'Mở rộng thành tab riêng toàn màn hình'
              : 'Thu nhỏ về dạng 2 cột kế bên'
          }
        >
          {detailLayout === 'side' ? (
            <>
              <Maximize2 className="size-3.5" />
              <span className="hidden sm:inline">Phóng to</span>
            </>
          ) : (
            <>
              <Minimize2 className="size-3.5" />
              <span className="hidden sm:inline">Thu nhỏ</span>
            </>
          )}
        </Button>

        <button
          type="button"
          onClick={onClose}
          className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          title="Đóng"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function DefinitionsEditForm({
  editingTemplate,
  name,
  setName,
  description,
  setDescription,
  category,
  setCategory,
  publicationScope,
  setPublicationScope,
  maxScore,
  setMaxScore,
  weight,
  setWeight,
  fields,
  setFields,
  scoringGroups,
  onScoringGroupChange,
  onScoringGroupRemove,
  detailLayout,
  onToggleLayout,
  onCancel,
  onSave,
  isSaving,
}: {
  editingTemplate: CriterionTemplateResponse | null;
  name: string;
  setName: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  category: TemplateCategory;
  setCategory: (v: TemplateCategory) => void;
  publicationScope: PublicationScope;
  setPublicationScope: (v: PublicationScope) => void;
  maxScore: number;
  setMaxScore: (v: number) => void;
  weight: number;
  setWeight: (v: number) => void;
  fields: Parameters<typeof CustomCriterionFieldsEditor>[0]['fields'];
  setFields: (v: Parameters<typeof CustomCriterionFieldsEditor>[0]['fields']) => void;
  scoringGroups: ScoringGroup[];
  onScoringGroupChange: (g: ScoringGroup) => void;
  onScoringGroupRemove: (id: string) => void;
  detailLayout: 'side' | 'full';
  onToggleLayout: () => void;
  onCancel: () => void;
  onSave: () => void;
  isSaving: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      <DefinitionsDetailHeader
        title={editingTemplate ? `Chỉnh sửa mẫu: ${editingTemplate.name}` : 'Thêm mẫu tiêu chí mới'}
        subtitle={
          editingTemplate ? (
            <span className="font-mono font-medium">Mã: {editingTemplate.code}</span>
          ) : (
            'Khởi tạo mẫu tiêu chí chuẩn hóa dùng chung'
          )
        }
        detailLayout={detailLayout}
        onToggleLayout={onToggleLayout}
        onClose={onCancel}
      />

      <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>TÊN MẪU TIÊU CHÍ *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Chứng chỉ Ngoại ngữ Chuẩn hóa"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>PHÂN LOẠI *</label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER')
              }
              className={inputClass}
            >
              <option value="ACADEMIC">Học tập & Điểm số (ACADEMIC)</option>
              <option value="PERSONAL_ACHIEVEMENT">
                Thành tích & Khen thưởng (PERSONAL_ACHIEVEMENT)
              </option>
              <option value="OTHER">Hoạt động khác (OTHER)</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelClass}>MÔ TẢ MẪU</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mô tả mục đích và cách thức tính điểm của mẫu này..."
            className="focus:border-accent focus:ring-accent/20 w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:ring-2"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass}>PHẠM VI CHIA SẺ</label>
            <select
              value={publicationScope}
              onChange={(e) => setPublicationScope(e.target.value as PublicationScope)}
              className={inputClass}
            >
              <option value="SECTOR">Cấp Ngành</option>
              <option value="DEPARTMENT">Cấp Khoa</option>
              <option value="SCHOOL_WIDE">Toàn trường</option>
            </select>
          </div>

          <div>
            <label className={labelClass}>ĐIỂM TỐI ĐA *</label>
            <NumberInput
              className={inputClass}
              value={maxScore}
              onChange={(v) => setMaxScore(Number.isNaN(v) ? 0 : v)}
            />
          </div>

          <div>
            <label className={labelClass}>TRỌNG SỐ</label>
            <NumberInput
              className={inputClass}
              value={weight}
              onChange={(v) => setWeight(Number.isNaN(v) ? 1 : v)}
            />
          </div>
        </div>

        <div className="border-line border-t pt-4">
          <CustomCriterionFieldsEditor
            fields={fields}
            onChange={setFields}
            scoringGroups={scoringGroups}
            onScoringGroupChange={onScoringGroupChange}
            onScoringGroupRemove={onScoringGroupRemove}
          />
        </div>
      </div>

      <div className="border-line bg-bg flex items-center justify-end gap-2 border-t px-6 py-3.5">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isSaving}
          onClick={onSave}
          className="bg-accent hover:bg-accent-strong text-white"
        >
          {editingTemplate ? 'Lưu thay đổi' : 'Tạo mẫu mới'}
        </Button>
      </div>
    </div>
  );
}
