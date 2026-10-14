'use client';

import { useMemo, useState } from 'react';

import type {
  AchievementAttributeField,
  AttributeFieldType,
  AttributeFieldValidation,
} from '@/features/achievements/types/achievement.types';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import { generateGroupId, generateUniqueKey } from '../lib/field-key-utils';

export interface CustomFieldsFormState {
  fieldLabel: string;
  setFieldLabel: (v: string) => void;
  fieldType: AttributeFieldType;
  setFieldType: (v: AttributeFieldType) => void;
  fieldRequired: boolean;
  setFieldRequired: (v: boolean) => void;
  fieldPlaceholder: string;
  setFieldPlaceholder: (v: string) => void;
  fieldOptionsText: string;
  setFieldOptionsText: (v: string) => void;
  valMin: string;
  setValMin: (v: string) => void;
  valMax: string;
  setValMax: (v: string) => void;
  valStep: string;
  setValStep: (v: string) => void;
  valInteger: boolean;
  setValInteger: (v: boolean) => void;
  valMinLength: string;
  setValMinLength: (v: string) => void;
  valMaxLength: string;
  setValMaxLength: (v: string) => void;
}

export function useCustomFieldsEditor(
  fields: AchievementAttributeField[],
  onChange: (fields: AchievementAttributeField[]) => void,
  onScoringGroupChange: (group: ScoringGroup) => void,
  onScoringGroupRemove: (groupId: string) => void,
  scoringGroups: ScoringGroup[],
) {
  const [showDialog, setShowDialog] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [expandedFieldKey, setExpandedFieldKey] = useState<string | null>(null);
  const [expandedMatrixId, setExpandedMatrixId] = useState<string | null>(null);

  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<AttributeFieldType>('text');
  const [fieldRequired, setFieldRequired] = useState(true);
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');
  const [fieldOptionsText, setFieldOptionsText] = useState('');

  const [valMin, setValMin] = useState('');
  const [valMax, setValMax] = useState('');
  const [valStep, setValStep] = useState('');
  const [valInteger, setValInteger] = useState(false);
  const [valMinLength, setValMinLength] = useState('');
  const [valMaxLength, setValMaxLength] = useState('');

  const editingField = editingIndex !== null ? fields[editingIndex] : null;

  const fieldScoringGroups = useMemo(() => {
    const map = new Map<string, ScoringGroup>();
    scoringGroups.forEach((g) => {
      if (g.method !== 'MATRIX') {
        map.set(g.fieldKey, g);
      }
    });
    return map;
  }, [scoringGroups]);

  const matrixGroups = useMemo(() => {
    return scoringGroups.filter((g) => g.method === 'MATRIX');
  }, [scoringGroups]);

  const eligibleFieldsForMatrix = useMemo(() => {
    return fields.filter((f) => f.type === 'number' || f.type === 'select');
  }, [fields]);

  const resetForm = () => {
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(true);
    setFieldPlaceholder('');
    setFieldOptionsText('');
    setValMin('');
    setValMax('');
    setValStep('');
    setValInteger(false);
    setValMinLength('');
    setValMaxLength('');
  };

  const openAddDialog = () => {
    setEditingIndex(null);
    resetForm();
    setShowDialog(true);
  };

  const openEditDialog = (index: number) => {
    const f = fields[index];
    if (!f) {
      return;
    }
    setEditingIndex(index);
    setFieldLabel(f.label);
    setFieldType(f.type);
    setFieldRequired(Boolean(f.required));
    setFieldPlaceholder(f.placeholder ?? '');
    setFieldOptionsText(f.options?.join(', ') ?? '');

    const v = f.validation;
    setValMin(v?.min !== undefined ? String(v.min) : '');
    setValMax(v?.max !== undefined ? String(v.max) : '');
    setValStep(v?.step !== undefined ? String(v.step) : '');
    setValInteger(Boolean(v?.integer));
    setValMinLength(v?.minLength !== undefined ? String(v.minLength) : '');
    setValMaxLength(v?.maxLength !== undefined ? String(v.maxLength) : '');
    setShowDialog(true);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= fields.length) {
      return;
    }
    const next = [...fields];
    const [item] = next.splice(index, 1);
    if (item) {
      next.splice(target, 0, item);
      onChange(next);
    }
  };

  const handleDelete = (index: number) => {
    const f = fields[index];
    if (!f) {
      return;
    }
    const next = fields.filter((_, i) => i !== index);
    onChange(next);
    const associatedGroup = fieldScoringGroups.get(f.key);
    if (associatedGroup) {
      onScoringGroupRemove(associatedGroup.id);
    }
  };

  const handleToggleScoring = (field: AchievementAttributeField, checked: boolean) => {
    const existingGroup = fieldScoringGroups.get(field.key);
    if (!checked) {
      if (existingGroup) {
        onScoringGroupRemove(existingGroup.id);
      }
    } else if (!existingGroup) {
      const id = generateGroupId(field.key.toLowerCase());
      if (field.type === 'select') {
        onScoringGroupChange({
          id,
          fieldKey: field.key,
          method: 'TIERS',
          tiers: (field.options ?? []).map((opt) => ({
            optionValue: opt,
            score: 1,
          })),
        });
      } else {
        onScoringGroupChange({
          id,
          fieldKey: field.key,
          method: 'TIERS',
          tiers: [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false, score: 1 }],
        });
      }
    }
  };

  const handleAddMatrix = () => {
    if (eligibleFieldsForMatrix.length < 2) {
      notification.error('Cần ít nhất 2 trường số hoặc danh sách lựa chọn để tạo ma trận.');
      return;
    }
    const primary = eligibleFieldsForMatrix[0];
    const secondary = eligibleFieldsForMatrix[1];
    if (!primary || !secondary) {
      return;
    }
    const id = generateGroupId('matrix');
    onScoringGroupChange({
      id,
      fieldKey: primary.key,
      secondaryFieldKey: secondary.key,
      method: 'MATRIX',
      matrix: [],
    });
    setExpandedMatrixId(id);
    notification.success(
      `Đã thêm ma trận kết hợp giữa "${primary.label}" và "${secondary.label}".`,
    );
  };

  const handleSaveField = () => {
    if (!fieldLabel.trim()) {
      notification.error('Vui lòng nhập tên trường thông tin.');
      return;
    }

    if (fieldType === 'select') {
      const opts = fieldOptionsText
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
      if (opts.length === 0) {
        notification.error(
          'Vui lòng nhập ít nhất một lựa chọn cho danh sách (cách nhau bởi dấu phẩy).',
        );
        return;
      }
    }

    let validation: AttributeFieldValidation | undefined = undefined;
    if (fieldType === 'number') {
      const minNum = valMin.trim() !== '' ? Number(valMin) : 0;
      const maxNum = valMax.trim() !== '' ? Number(valMax) : 100;
      const stepNum = valStep.trim() !== '' ? Number(valStep) : 0.01;
      if (isNaN(minNum)) {
        notification.error('Giá trị tối thiểu phải là số hợp lệ.');
        return;
      }
      if (isNaN(maxNum)) {
        notification.error('Giá trị tối đa phải là số hợp lệ.');
        return;
      }
      if (minNum > maxNum) {
        notification.error('Giá trị tối thiểu không thể lớn hơn giá trị tối đa.');
        return;
      }
      if (isNaN(stepNum) || stepNum <= 0) {
        notification.error('Bước nhảy phải là số dương lớn hơn 0.');
        return;
      }
      validation = {
        min: minNum,
        max: maxNum,
        step: stepNum,
        integer: valInteger || undefined,
      };
    } else if (fieldType === 'text' || fieldType === 'textarea') {
      const minLen = valMinLength.trim() !== '' ? Number(valMinLength) : undefined;
      const maxLen = valMaxLength.trim() !== '' ? Number(valMaxLength) : undefined;
      if (minLen !== undefined && maxLen !== undefined && minLen > maxLen) {
        notification.error('Độ dài tối thiểu không thể lớn hơn độ dài tối đa.');
        return;
      }
      if (minLen !== undefined || maxLen !== undefined) {
        validation = { minLength: minLen, maxLength: maxLen };
      }
    }

    const nextFields = [...fields];

    if (editingIndex !== null && editingField) {
      const updatedField: AchievementAttributeField = {
        ...editingField,
        label: fieldLabel.trim(),
        type: fieldType,
        required: fieldRequired,
        placeholder: fieldPlaceholder.trim() || undefined,
        options:
          fieldType === 'select'
            ? fieldOptionsText
                .split(',')
                .map((o) => o.trim())
                .filter(Boolean)
            : undefined,
        validation,
      };
      nextFields[editingIndex] = updatedField;
    } else {
      const existingKeys = new Set(fields.map((f) => f.key));
      const newKey = generateUniqueKey(fieldLabel, existingKeys);
      const newField: AchievementAttributeField = {
        key: newKey,
        label: fieldLabel.trim(),
        type: fieldType,
        required: fieldRequired,
        placeholder: fieldPlaceholder.trim() || undefined,
        options:
          fieldType === 'select'
            ? fieldOptionsText
                .split(',')
                .map((o) => o.trim())
                .filter(Boolean)
            : undefined,
        validation,
      };
      nextFields.push(newField);
    }

    onChange(nextFields);
    setShowDialog(false);
  };

  const formState: CustomFieldsFormState = {
    fieldLabel,
    setFieldLabel,
    fieldType,
    setFieldType,
    fieldRequired,
    setFieldRequired,
    fieldPlaceholder,
    setFieldPlaceholder,
    fieldOptionsText,
    setFieldOptionsText,
    valMin,
    setValMin,
    valMax,
    setValMax,
    valStep,
    setValStep,
    valInteger,
    setValInteger,
    valMinLength,
    setValMinLength,
    valMaxLength,
    setValMaxLength,
  };

  return {
    showDialog,
    setShowDialog,
    editingIndex,
    editingField,
    expandedFieldKey,
    setExpandedFieldKey,
    expandedMatrixId,
    setExpandedMatrixId,
    fieldScoringGroups,
    matrixGroups,
    eligibleFieldsForMatrix,
    formState,
    openAddDialog,
    openEditDialog,
    handleMove,
    handleDelete,
    handleToggleScoring,
    handleAddMatrix,
    handleSaveField,
  };
}

export type UseCustomFieldsEditorReturn = ReturnType<typeof useCustomFieldsEditor>;
