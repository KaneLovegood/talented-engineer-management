'use client';

import { Switch } from '@/components/ui/switch';

import {
  GoogleFormCard,
  GoogleFormUnderlineInput,
  GoogleFormUnderlineTextarea,
} from './google-form-primitives';

interface BuilderTitleCardProps {
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  isMandatory: boolean;
  setIsMandatory: (m: boolean) => void;
  isActive?: boolean;
  onSelect?: () => void;
}

export function BuilderTitleCard({
  description,
  isActive = true,
  isMandatory,
  name,
  onSelect,
  setDescription,
  setIsMandatory,
  setName,
}: BuilderTitleCardProps) {
  return (
    <GoogleFormCard
      accentTopBand
      accentTopThickness="title"
      isActive={isActive}
      onSelect={onSelect}
      ariaLabel="Thông tin tiêu chí"
      bodyClassName="px-6 py-6"
    >
      <div className="space-y-3">
        <GoogleFormUnderlineInput
          type="text"
          value={name}
          onFocus={onSelect}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nhập tên tiêu chí"
          aria-label="Tên tiêu chí"
          className="text-2xl leading-tight font-normal tracking-[-0.015em] sm:text-[32px]"
        />

        <GoogleFormUnderlineTextarea
          value={description}
          onFocus={onSelect}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả tiêu chí hoặc hướng dẫn nộp minh chứng cho sinh viên..."
          aria-label="Mô tả tiêu chí"
          subtleRestingLine
        />
      </div>

      <div className="border-line/60 mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-fg text-[13px] font-medium">Bắt buộc nộp tiêu chí này</p>
          <p className="text-fg-muted mt-0.5 text-xs">
            Sinh viên bắt buộc phải kê khai và hoàn thành tiêu chí này trong hồ sơ
          </p>
        </div>

        <label className="flex shrink-0 cursor-pointer items-center gap-2.5 select-none">
          <span className="text-fg-muted text-xs font-medium">Bắt buộc</span>
          <Switch
            checked={Boolean(isMandatory)}
            onCheckedChange={(checked) => setIsMandatory(checked)}
            aria-label="Bắt buộc nộp tiêu chí này"
            className="h-5 w-9 [&>[data-slot=switch-thumb]]:size-4 [&>[data-slot=switch-thumb]]:data-[checked]:translate-x-4"
          />
        </label>
      </div>
    </GoogleFormCard>
  );
}
