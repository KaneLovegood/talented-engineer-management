'use client';

import { Award, CalendarDays, CaseSensitive, Columns2, FilePlus2, Minus, User } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { CanvasBlockType } from '@/features/admission-cycles/types/application-form-template.types';

// Tab thêm khối, tách từ application-form-canvas.tsx (không đổi UI).
export function CanvasBlocksTab({ onAddBlock }: { onAddBlock: (type: CanvasBlockType) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] font-bold text-slate-700 uppercase">
          Khối thông tin có dòng chấm
        </label>
        <div className="grid grid-cols-1 gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('CUSTOM_LINE_1COL')}
            className="h-8.5 cursor-pointer justify-start px-2.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
          >
            <FilePlus2 className="text-accent mr-2 size-3.5" /> Dòng 1 cột (Nhãn + Đường chấm)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('CUSTOM_LINE_2COL')}
            className="h-8.5 cursor-pointer justify-start px-2.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
          >
            <Columns2 className="text-accent mr-2 size-3.5" /> Dòng 2 cột (Song song 2 mục)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('ACHIEVEMENT_CUSTOM')}
            className="h-8.5 cursor-pointer justify-start px-2.5 text-xs font-medium text-slate-800 hover:border-blue-300 hover:bg-blue-50/50"
          >
            <Award className="mr-2 size-3.5 text-amber-600" /> Khối thành tích & tiêu chí
          </Button>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-3">
        <label className="mb-2 block text-[11px] font-bold text-slate-700 uppercase">
          Khối văn bản & Tiêu chuẩn
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('CUSTOM_TEXT')}
            className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
          >
            <CaseSensitive className="text-accent mr-1.5 size-3.5" /> Văn bản
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('LOCATION_DATE')}
            className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
          >
            <CalendarDays className="text-accent mr-1.5 size-3.5" /> Ngày tháng
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('DIVIDER')}
            className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
          >
            <Minus className="text-accent mr-1.5 size-3.5" /> Kẻ ngang
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onAddBlock('SIGNATURE')}
            className="h-8 cursor-pointer justify-start px-2 text-xs font-medium text-slate-700"
          >
            <User className="text-accent mr-1.5 size-3.5" /> Khối chữ ký
          </Button>
        </div>
      </div>
    </div>
  );
}
