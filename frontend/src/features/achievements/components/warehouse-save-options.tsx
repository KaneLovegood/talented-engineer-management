import { useId } from 'react';

import { SelectionCard } from '@/components/ui/selection-card';
import type { WarehouseReuseSaveMode } from '@/features/achievements/types/warehouse.types';

interface WarehouseSaveOptionsProps {
  value: WarehouseReuseSaveMode | null;
  onChange: (value: WarehouseReuseSaveMode) => void;
  canAdd: boolean;
  disabled?: boolean;
}

export function WarehouseSaveOptions({
  value,
  onChange,
  canAdd,
  disabled,
}: WarehouseSaveOptionsProps) {
  const groupName = useId();

  return (
    <fieldset className="min-w-0 space-y-2" disabled={disabled}>
      <legend className="text-fg mb-2 text-sm font-semibold">Cách lưu vào kho</legend>
      <SelectionCard
        type="radio"
        name={groupName}
        checked={value === 'add'}
        title="Thêm mục mới"
        description={canAdd ? 'Giữ mục gốc và lưu thêm mục đã chỉnh.' : 'Kho đã đầy.'}
        disabled={disabled || !canAdd}
        onChange={() => onChange('add')}
      />
      <SelectionCard
        type="radio"
        name={groupName}
        checked={value === 'replace'}
        title="Ghi đè mục trong kho"
        description="Thay mục gốc trong kho. Hồ sơ đợt trước vẫn giữ bản khai đã dùng."
        disabled={disabled}
        onChange={() => onChange('replace')}
      />
    </fieldset>
  );
}
