'use client';

import { useMemo, useState } from 'react';

import { notification } from '@/lib/notification';

import {
  computeEffectiveClasses,
  computeSuggestedClassCodes,
  type EffectiveClassItem,
  formatClassItems,
  generateDefaultClassCode,
} from '../lib/program-create-utils';

interface UseProgramCreateClassesProps {
  effectiveClassCodePrefix: string;
  effectiveCohortNumber: string;
  onClearError: () => void;
}

export function useProgramCreateClasses({
  effectiveClassCodePrefix,
  effectiveCohortNumber,
  onClearError,
}: UseProgramCreateClassesProps) {
  const [classCount, setClassCount] = useState<number>(1);
  const [customClasses, setCustomClasses] = useState<EffectiveClassItem[]>([]);
  const [isClassCodesCustomized, setIsClassCodesCustomized] = useState(false);
  const [editingClassIndex, setEditingClassIndex] = useState<number | null>(null);
  const [tempClassCode, setTempClassCode] = useState('');
  const [tempClassCapacity, setTempClassCapacity] = useState('20');

  const suggestedClassCodes = useMemo(
    () => computeSuggestedClassCodes(classCount, effectiveClassCodePrefix, effectiveCohortNumber),
    [classCount, effectiveClassCodePrefix, effectiveCohortNumber],
  );

  const effectiveClasses = useMemo<EffectiveClassItem[]>(
    () =>
      computeEffectiveClasses({
        classCodePrefix: effectiveClassCodePrefix,
        classCount,
        cohortNumber: effectiveCohortNumber,
        customClasses,
        isCustomized: isClassCodesCustomized,
      }),
    [
      isClassCodesCustomized,
      customClasses,
      classCount,
      effectiveClassCodePrefix,
      effectiveCohortNumber,
    ],
  );

  const totalCapacity = useMemo(
    () => effectiveClasses.reduce((total, item) => total + (Number(item.capacity) || 0), 0),
    [effectiveClasses],
  );

  const handleFormatClassCodes = (silent = false) => {
    if (!effectiveClassCodePrefix || !effectiveCohortNumber) {
      if (!silent) {
        notification.warning('Vui lòng chọn ngành và khóa áp dụng trước khi format mã lớp.');
      }
      return;
    }
    setIsClassCodesCustomized(false);
    setCustomClasses(
      formatClassItems({
        classCodePrefix: effectiveClassCodePrefix,
        classCount,
        cohortNumber: effectiveCohortNumber,
        existingClasses: effectiveClasses,
      }),
    );
    onClearError();
    if (!silent) {
      notification.success('Đã format lại mã lớp theo chuẩn ngành và khóa.');
    }
  };

  const handleAddClass = () => {
    if (effectiveClasses.length >= 26) {
      notification.warning('Tối đa 26 lớp học trong một chương trình.');
      return;
    }
    setClassCount(effectiveClasses.length + 1);
    if (isClassCodesCustomized) {
      setCustomClasses((prev) => [
        ...prev,
        {
          capacity: '20',
          code: generateDefaultClassCode(
            effectiveClassCodePrefix,
            effectiveCohortNumber,
            effectiveClasses.length,
          ),
        },
      ]);
    }
    onClearError();
  };

  const handleRemoveClass = (indexToRemove: number) => {
    if (effectiveClasses.length <= 1) {
      notification.warning('Chương trình cần có ít nhất 1 lớp học.');
      return;
    }
    const nextClasses = effectiveClasses.filter((_, i) => i !== indexToRemove);
    setCustomClasses(nextClasses);
    setClassCount(nextClasses.length);
    setIsClassCodesCustomized(true);
    onClearError();
  };

  const handleOpenEditClass = (index: number) => {
    setEditingClassIndex(index);
    setTempClassCode(effectiveClasses[index]?.code || '');
    setTempClassCapacity(effectiveClasses[index]?.capacity || '20');
  };

  const handleSaveEditClass = () => {
    if (editingClassIndex === null) {
      return;
    }
    const normalized = tempClassCode.trim().toUpperCase().replace(/\s+/g, '_');
    const cap = Number(tempClassCapacity);
    if (!normalized) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }
    if (!Number.isInteger(cap) || cap < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }
    setCustomClasses(
      effectiveClasses.map((item, idx) =>
        idx === editingClassIndex ? { capacity: String(cap), code: normalized } : item,
      ),
    );
    setIsClassCodesCustomized(true);
    setEditingClassIndex(null);
    onClearError();
    notification.success('Đã cập nhật thông tin lớp.');
  };

  return {
    classCount,
    editingClassIndex,
    effectiveClasses,
    handleAddClass,
    handleFormatClassCodes,
    handleOpenEditClass,
    handleRemoveClass,
    handleResetClassCodes: () => handleFormatClassCodes(true),
    handleSaveEditClass,
    isClassCodesCustomized,
    setClassCount,
    setCustomClasses,
    setEditingClassIndex,
    setIsClassCodesCustomized,
    setTempClassCapacity,
    setTempClassCode,
    suggestedClassCodes,
    tempClassCapacity,
    tempClassCode,
    totalCapacity,
  };
}
