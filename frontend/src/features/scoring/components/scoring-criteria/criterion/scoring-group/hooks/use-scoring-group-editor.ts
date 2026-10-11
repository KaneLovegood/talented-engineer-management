'use client';

import { useMemo, useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  ScoringGroup,
  ScoringMethod,
} from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import {
  buildCollapsedSummary,
  buildDefaultGroupForMethod,
  buildDefaultTiers,
} from '../lib/scoring-group-lib';

interface UseScoringGroupEditorArgs {
  allFields: AchievementAttributeField[];
  defaultCollapsed?: boolean;
  field: AchievementAttributeField;
  group: ScoringGroup;
  onChange: (group: ScoringGroup) => void;
  onDone?: () => void;
}

export function useScoringGroupEditor({
  allFields,
  defaultCollapsed = false,
  field,
  group,
  onChange,
  onDone,
}: UseScoringGroupEditorArgs) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const isNumberField = field.type === 'number';
  const availableSecondaryFields = useMemo(
    () =>
      allFields.filter((f) => f.key !== field.key && (f.type === 'number' || f.type === 'select')),
    [allFields, field.key],
  );

  const collapsedSummary = useMemo(() => {
    const secondary = availableSecondaryFields.find((f) => f.key === group.secondaryFieldKey);
    return buildCollapsedSummary(group, field, secondary?.label ?? null);
  }, [group, field, availableSecondaryFields]);

  const handleSaveRule = () => {
    if (group.method === 'LINEAR' && group.linear) {
      if (!group.linear.unitSize || group.linear.unitSize <= 0) {
        notification.error('Quy tắc mức điểm tăng/giảm: bước tăng (unitSize) phải lớn hơn 0.');
        return;
      }
      const cap =
        group.linear.cap !== undefined &&
        group.linear.cap !== null &&
        String(group.linear.cap).trim() !== '' &&
        !Number.isNaN(Number(group.linear.cap)) &&
        Number(group.linear.cap) > 0
          ? Number(group.linear.cap)
          : undefined;
      if (cap !== undefined && cap < group.linear.baseScore) {
        notification.error(
          'Quy tắc mức điểm tăng/giảm: điểm trần phải lớn hơn hoặc bằng điểm cơ bản.',
        );
        return;
      }
      if (
        group.linear.bonusThreshold !== undefined &&
        (group.linear.bonusScore === undefined || Number.isNaN(group.linear.bonusScore))
      ) {
        notification.error('Quy tắc mức điểm tăng/giảm: vui lòng nhập số điểm cộng thêm.');
        return;
      }
    }
    if (group.method === 'MATRIX') {
      if (!group.secondaryFieldKey) {
        notification.error('Quy tắc bảng tra 2 điều kiện: vui lòng chọn trường thứ hai.');
        return;
      }
    }
    notification.success(`Đã lưu cấu hình quy tắc chấm điểm cho "${field.label}".`);
    setIsCollapsed(true);
    onDone?.();
  };

  const handleReset = () => {
    if (group.method === 'TIERS') {
      onChange({
        ...group,
        tiers: buildDefaultTiers(field),
        linear: null,
        matrix: undefined,
        secondaryFieldKey: null,
        disqualifyIfUnmatched: false,
      });
    } else if (group.method === 'LINEAR') {
      onChange({
        ...group,
        linear: {
          threshold: 0,
          baseScore: 1,
          unitSize: 1,
          pointsPerUnit: 1,
          cap: undefined,
          bonusThreshold: undefined,
          bonusScore: undefined,
        },
        tiers: undefined,
        matrix: undefined,
        secondaryFieldKey: null,
        disqualifyIfUnmatched: false,
      });
    } else if (group.method === 'MATRIX') {
      const secondary = availableSecondaryFields[0]?.key ?? null;
      onChange({
        ...group,
        secondaryFieldKey: secondary,
        matrix: [],
        tiers: undefined,
        linear: null,
        disqualifyIfUnmatched: false,
      });
    }
  };

  const handleMethodChange = (newMethod: ScoringMethod) => {
    if (newMethod === group.method) {
      return;
    }
    const secondary = availableSecondaryFields[0]?.key ?? null;
    onChange(buildDefaultGroupForMethod(group, newMethod, field, secondary));
  };

  return {
    availableSecondaryFields,
    collapsedSummary,
    handleMethodChange,
    handleReset,
    handleSaveRule,
    isCollapsed,
    isNumberField,
    setIsCollapsed,
  };
}
