'use client';

import { Check, Copy, ExternalLink, Network } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { type SystemConfig } from '../types/system-config.types';

interface SeoSitemapCardProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

const FREQUENCY_OPTIONS = [
  { label: 'Hàng tuần (Khuyến nghị cho tuyển sinh)', value: 'weekly' },
  { label: 'Hàng ngày (Cập nhật thường xuyên)', value: 'daily' },
  { label: 'Hàng tháng (Ít biến động)', value: 'monthly' },
  { label: 'Hàng giờ (Tin tức liên tục)', value: 'hourly' },
  { label: 'Luôn luôn (Realtime)', value: 'always' },
  { label: 'Hàng năm', value: 'yearly' },
  { label: 'Không bao giờ', value: 'never' },
];

export function SeoSitemapCard({ formState, onChange }: SeoSitemapCardProps) {
  const [copied, setCopied] = useState(false);

  const baseUrl = formState.canonicalUrl || 'https://kstn.fit.iuh.edu.vn';
  const cleanBaseUrl = baseUrl.replace(/\/$/, '');
  const sitemapUrl = `${cleanBaseUrl}/sitemap.xml`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(sitemapUrl);
      setCopied(true);
      toast.success('Đã sao chép đường dẫn sitemap vào bộ nhớ tạm');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Không thể sao chép liên kết');
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
            <Network className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Cấu hình Sơ đồ trang web (XML Sitemap)
            </h3>
            <p className="text-[11px] text-slate-500">
              Quản lý sơ đồ liên kết sitemap.xml giúp Google, Bing thu thập dữ liệu tự động
            </p>
          </div>
        </div>

        <span
          className={cn(
            'inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
            formState.sitemapEnabled
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-600',
          )}
        >
          {formState.sitemapEnabled ? 'Đang kích hoạt' : 'Đang tắt'}
        </span>
      </div>

      <div className="space-y-4">
        {/* Toggle Switch */}
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Kích hoạt sơ đồ trang web (XML Sitemap)
            </p>
            <p className="text-[11px] text-slate-500">
              Khi bật, bot tìm kiếm có thể truy cập `/sitemap.xml` để index các trang tuyển sinh.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={Boolean(formState.sitemapEnabled)}
              onChange={(e) => onChange('sitemapEnabled', e.target.checked)}
              className="peer sr-only"
            />
            <div className="peer h-5 w-9 rounded-full bg-slate-300 peer-checked:bg-emerald-600 peer-focus:ring-2 peer-focus:ring-emerald-600/20 after:absolute after:top-0.5 after:left-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
          </label>
        </div>

        {/* Live Sitemap Link Bar */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-medium text-slate-400">
                ĐƯỜNG DẪN TRỰC TIẾP SITEMAP
              </span>
              <p className="truncate text-xs font-semibold text-slate-800">{sitemapUrl}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="h-7 gap-1 rounded-lg border-slate-300 px-2.5 text-[11px]"
              >
                {copied ? (
                  <Check className="size-3 text-emerald-600" />
                ) : (
                  <Copy className="size-3" />
                )}
                <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.open('/sitemap.xml', '_blank')}
                className="h-7 gap-1 rounded-lg border-slate-300 px-2.5 text-[11px]"
              >
                <ExternalLink className="size-3" />
                <span>Xem Sitemap XML</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Sitemap Parameter Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tần suất thay đổi mặc định (Change Frequency)
            </label>
            <select
              value={formState.sitemapChangeFreq ?? 'weekly'}
              onChange={(e) => onChange('sitemapChangeFreq', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              {FREQUENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Độ ưu tiên mặc định (Priority)
            </label>
            <input
              type="number"
              min="0.0"
              max="1.0"
              step="0.1"
              value={formState.sitemapPriority ?? 0.8}
              onChange={(e) => onChange('sitemapPriority', parseFloat(e.target.value) || 0.8)}
              placeholder="0.8"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Giá trị từ 0.0 (thấp nhất) đến 1.0 (cao nhất)
            </p>
          </div>
        </div>

        {/* Custom URLs Textarea */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Đường dẫn tùy chỉnh bổ sung vào Sitemap (Mỗi đường dẫn 1 dòng)
          </label>
          <textarea
            rows={3}
            value={formState.sitemapCustomUrls ?? ''}
            onChange={(e) => onChange('sitemapCustomUrls', e.target.value)}
            placeholder={`/gioi-thieu\n/chuong-trinh-dao-tao\n/thong-tin-xet-tuyen\n/lien-he`}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Mặc định hệ thống luôn bao gồm trang chủ (`/`), đăng nhập (`/login`) và đăng ký
            (`/register/student`).
          </p>
        </div>
      </div>
    </div>
  );
}
