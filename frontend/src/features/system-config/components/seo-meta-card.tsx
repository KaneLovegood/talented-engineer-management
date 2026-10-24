'use client';

import { Search } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';

import { type SystemConfig } from '../types/system-config.types';

interface SeoMetaCardProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

export function SeoMetaCard({ formState, onChange }: SeoMetaCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="grid size-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
          <Search className="size-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Thẻ Meta Tìm kiếm (Search Engine)</h3>
          <p className="text-[11px] text-slate-500">Cấu hình tiêu đề, mô tả và từ khóa tìm kiếm</p>
        </div>
      </div>

      <div className="space-y-3.5">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              Meta Title (Tiêu đề trang) <span className="text-rose-500">*</span>
            </label>
            <span
              className={cn(
                'text-[11px]',
                (formState.metaTitle?.length ?? 0) > 60
                  ? 'font-semibold text-amber-600'
                  : 'text-slate-400',
              )}
            >
              {formState.metaTitle?.length ?? 0}/60 ký tự khuyến nghị
            </span>
          </div>
          <input
            type="text"
            required
            value={formState.metaTitle ?? ''}
            onChange={(e) => onChange('metaTitle', e.target.value)}
            placeholder="VD: KSTN - Chương trình Kỹ sư Tài năng | Đại học Công nghiệp TP.HCM"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              Meta Description (Đoạn trích mô tả) <span className="text-rose-500">*</span>
            </label>
            <span
              className={cn(
                'text-[11px]',
                (formState.metaDescription?.length ?? 0) > 160
                  ? 'font-semibold text-amber-600'
                  : 'text-slate-400',
              )}
            >
              {formState.metaDescription?.length ?? 0}/160 ký tự khuyến nghị
            </span>
          </div>
          <textarea
            rows={3}
            required
            value={formState.metaDescription ?? ''}
            onChange={(e) => onChange('metaDescription', e.target.value)}
            placeholder="Nhập mô tả tóm tắt nội dung cổng thông tin KSTN hiển thị trên Google..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Từ khóa tìm kiếm (Meta Keywords)
          </label>
          <input
            type="text"
            value={formState.metaKeywords ?? ''}
            onChange={(e) => onChange('metaKeywords', e.target.value)}
            placeholder="KSTN, Kỹ sư tài năng, IUH, Công nghệ thông tin, Tuyển sinh"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">Các từ khóa cách nhau bởi dấu phẩy</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Đường dẫn chuẩn (Canonical URL)
          </label>
          <input
            type="url"
            value={formState.canonicalUrl ?? ''}
            onChange={(e) => onChange('canonicalUrl', e.target.value)}
            placeholder="https://kstn.fit.iuh.edu.vn"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Cho phép công cụ tìm kiếm lập chỉ mục (Robots Indexing)
            </p>
            <p className="text-[11px] text-slate-500">
              Bật để cho phép Google Index hệ thống (`index, follow`). Tắt sẽ đặt `noindex`.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={formState.robotsIndexing}
              onChange={(e) => onChange('robotsIndexing', e.target.checked)}
              className="peer sr-only"
            />
            <div className="peer h-5 w-9 rounded-full bg-slate-300 peer-checked:bg-blue-600 peer-focus:ring-2 peer-focus:ring-blue-600/20 after:absolute after:top-0.5 after:left-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
          </label>
        </div>
      </div>
    </div>
  );
}
