'use client';

import { Grid3X3, Layers, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';

import { useCustomFieldsEditor } from './custom-fields/hooks/use-custom-fields-state';
import {
  FIELD_TYPE_LABELS,
  generateUniqueKey,
  slugifyKey,
} from './custom-fields/lib/field-key-utils';
import { getScoringRuleSummary } from './custom-fields/lib/scoring-summary';
import { FieldFormDialog } from './custom-fields/ui/field-form-dialog';
import { CustomFieldsTable } from './custom-fields/ui/fields-table';
import { MatrixGroupsSection } from './custom-fields/ui/matrix-groups-section';

export { FIELD_TYPE_LABELS, generateUniqueKey, getScoringRuleSummary, slugifyKey };

export function CustomCriterionFieldsEditor({
  fields,
  onChange,
  onScoringGroupChange,
  onScoringGroupRemove,
  scoringGroups = [],
}: {
  fields: AchievementAttributeField[];
  onChange: (fields: AchievementAttributeField[]) => void;
  onScoringGroupChange: (group: ScoringGroup) => void;
  onScoringGroupRemove: (groupId: string) => void;
  scoringGroups?: ScoringGroup[];
}) {
  const editor = useCustomFieldsEditor(
    fields,
    onChange,
    onScoringGroupChange,
    onScoringGroupRemove,
    scoringGroups,
  );
  const {
    editingIndex,
    eligibleFieldsForMatrix,
    expandedFieldKey,
    expandedMatrixId,
    fieldScoringGroups,
    formState,
    handleAddMatrix,
    handleDelete,
    handleMove,
    handleSaveField,
    handleToggleScoring,
    matrixGroups,
    openAddDialog,
    openEditDialog,
    setExpandedFieldKey,
    setExpandedMatrixId,
    setShowDialog,
    showDialog,
  } = editor;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <h4 className="text-sm font-bold text-slate-900">
            2. Danh sách trường thông tin & Quy tắc chấm điểm
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SimpleTooltip
            content={
              eligibleFieldsForMatrix.length >= 2
                ? 'Thêm quy tắc bảng tra 2 điều kiện kết hợp giữa 2 trường thông tin'
                : 'Cần có ít nhất 2 trường kiểu Số hoặc Danh sách lựa chọn để tạo bảng tra'
            }
          >
            <Button
              type="button"
              variant="outline"
              onClick={handleAddMatrix}
              className="h-8 gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
            >
              <Grid3X3 className="size-3.5 text-slate-500" />
              <span>Thêm bảng tra 2 điều kiện</span>
              {matrixGroups.length > 0 && (
                <span className="py-0.2 ml-1 rounded-full bg-slate-100 px-1.5 font-mono text-[10px] text-slate-600">
                  {matrixGroups.length}
                </span>
              )}
            </Button>
          </SimpleTooltip>
          <SimpleTooltip content="Thêm trường dữ liệu sinh viên cần khai báo">
            <Button
              type="button"
              onClick={openAddDialog}
              className="h-8 gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-slate-800"
            >
              <Plus className="size-3.5 text-white" />
              <span>Thêm trường thông tin</span>
            </Button>
          </SimpleTooltip>
        </div>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center sm:p-12">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl border border-slate-200/90 bg-white text-slate-400 shadow-2xs">
              <Layers className="size-6 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Chưa có trường thông tin nào</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Nhấn nút bên dưới để thêm các trường sinh viên cần khai báo và thiết lập quy tắc
                tính điểm.
              </p>
            </div>
            <SimpleTooltip content="Thêm trường thông tin đầu tiên cho biểu mẫu">
              <Button
                type="button"
                variant="outline"
                onClick={openAddDialog}
                className="mt-1 h-8.5 gap-1.5 rounded-lg border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
              >
                <Plus className="size-3.5 text-slate-500" />
                <span>Thêm trường thông tin đầu tiên</span>
              </Button>
            </SimpleTooltip>
          </div>
        </div>
      ) : (
        <CustomFieldsTable
          fields={fields}
          fieldScoringGroups={fieldScoringGroups}
          expandedFieldKey={expandedFieldKey}
          setExpandedFieldKey={setExpandedFieldKey}
          onMove={handleMove}
          onDelete={handleDelete}
          onEdit={openEditDialog}
          onToggleScoring={handleToggleScoring}
          onScoringGroupChange={onScoringGroupChange}
          onScoringGroupRemove={onScoringGroupRemove}
        />
      )}

      <MatrixGroupsSection
        fields={fields}
        matrixGroups={matrixGroups}
        expandedMatrixId={expandedMatrixId}
        setExpandedMatrixId={setExpandedMatrixId}
        onScoringGroupChange={onScoringGroupChange}
        onScoringGroupRemove={onScoringGroupRemove}
      />

      {showDialog && (
        <FieldFormDialog
          isEditing={editingIndex !== null}
          formState={formState}
          onClose={() => setShowDialog(false)}
          onSave={handleSaveField}
        />
      )}
    </div>
  );
}
