'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, Image as ImageIcon, RotateCcw, Save, Search, Share2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { getSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';

export function SeoConfigView() {
  const queryClient = useQueryClient();

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
  });

  const [formState, setFormState] = useState<SystemConfig>(config);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (config) {
      setFormState(config);
    }
  }, [config]);

  const updateMutation = useMutation({
    mutationFn: (data: Partial<SystemConfig>) => updateSystemConfig(data),
    onSuccess: (updated) => {
      setFormState(updated);
      void queryClient.invalidateQueries({ queryKey: ['system-config'] });
      toast.success('Đã lưu cấu hình SEO & Metadata thành công');
    },
    onError: () => {
      toast.error('Không thể cập nhật cấu hình SEO');
    },
  });

  const handleChange = (field: keyof SystemConfig, value: unknown) => {
    if (field === 'ogImageUrl') {
      setImgError(false);
    }
    setFormState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    updateMutation.mutate(formState);
  };

  const handleReset = () => {
    setFormState(config);
    toast.info('Đã hoàn tác các thay đổi chưa lưu');
  };

  const isDirty = JSON.stringify(formState) !== JSON.stringify(config);

  const displayTitle = formState.metaTitle || formState.systemName;
  const displayDesc =
    formState.metaDescription ||
    'Cổng thông tin tuyển sinh và quản lý chương trình đào tạo Kỹ sư Tài năng (KSTN) - IUH.';
  const displayOgTitle = formState.ogTitle || displayTitle;
  const displayOgDesc = formState.ogDescription || displayDesc;
  const displayUrl = formState.canonicalUrl || 'https://kstn.fit.iuh.edu.vn';
  const displayDomain = displayUrl.replace(/^https?:\/\//, '').split('/')[0];

  return (
    <main className="bg-bg text-fg min-h-dvh pb-32 transition-[padding-left] duration-200 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1200px] px-4 pt-20 sm:px-6 lg:px-8">
        <form onSubmit={handleSave} className="space-y-6">
          <PageHeader
            icon={Globe}
            title="Quản lý SEO & Social Metadata"
            subtitle="Tối ưu hóa công cụ tìm kiếm (Google, Bing) và tùy biến giao diện chia sẻ trên mạng xã hội (Facebook, Zalo)"
            actions={
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  disabled={!isDirty || updateMutation.isPending}
                  className="h-8 gap-1.5 rounded-lg border-slate-300 text-xs"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Hoàn tác</span>
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={updateMutation.isPending}
                  className="bg-accent hover:bg-accent-strong h-8 gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-xs"
                >
                  <Save className="size-3.5" />
                  <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu SEO'}</span>
                </Button>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Form Controls (7 cols) */}
            <div className="space-y-6 lg:col-span-7">
              {/* Meta Tags Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="grid size-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
                    <Search className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Thẻ Meta Tìm kiếm (Search Engine)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Cấu hình tiêu đề, mô tả và từ khóa tìm kiếm
                    </p>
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
                          formState.metaTitle.length > 60
                            ? 'font-semibold text-amber-600'
                            : 'text-slate-400',
                        )}
                      >
                        {formState.metaTitle.length}/60 ký tự khuyến nghị
                      </span>
                    </div>
                    <input
                      type="text"
                      required
                      value={formState.metaTitle}
                      onChange={(e) => handleChange('metaTitle', e.target.value)}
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
                          formState.metaDescription.length > 160
                            ? 'font-semibold text-amber-600'
                            : 'text-slate-400',
                        )}
                      >
                        {formState.metaDescription.length}/160 ký tự khuyến nghị
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={formState.metaDescription}
                      onChange={(e) => handleChange('metaDescription', e.target.value)}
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
                      value={formState.metaKeywords}
                      onChange={(e) => handleChange('metaKeywords', e.target.value)}
                      placeholder="KSTN, Kỹ sư tài năng, IUH, Công nghệ thông tin, Tuyển sinh"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      Các từ khóa cách nhau bởi dấu phẩy
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Đường dẫn chuẩn (Canonical URL)
                    </label>
                    <input
                      type="url"
                      value={formState.canonicalUrl}
                      onChange={(e) => handleChange('canonicalUrl', e.target.value)}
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
                        Bật để cho phép Google Index hệ thống (`index, follow`). Tắt sẽ đặt
                        `noindex`.
                      </p>
                    </div>
                    <label className="relative inline-flex cursor-pointer items-center">
                      <input
                        type="checkbox"
                        checked={formState.robotsIndexing}
                        onChange={(e) => handleChange('robotsIndexing', e.target.checked)}
                        className="peer sr-only"
                      />
                      <div className="peer h-5 w-9 rounded-full bg-slate-300 peer-checked:bg-blue-600 peer-focus:ring-2 peer-focus:ring-blue-600/20 after:absolute after:top-0.5 after:left-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-full"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Social Media (OG) Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="grid size-7 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Share2 className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Thẻ Chia sẻ Mạng xã hội (Open Graph)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Tùy biến hiển thị khi chia sẻ link trên Facebook, Zalo, Teams
                    </p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Open Graph Title (Tiêu đề mạng xã hội)
                    </label>
                    <input
                      type="text"
                      value={formState.ogTitle}
                      onChange={(e) => handleChange('ogTitle', e.target.value)}
                      placeholder="VD: KSTN - Chương trình Kỹ sư Tài năng IUH"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Open Graph Description (Mô tả mạng xã hội)
                    </label>
                    <textarea
                      rows={2}
                      value={formState.ogDescription}
                      onChange={(e) => handleChange('ogDescription', e.target.value)}
                      placeholder="VD: Hệ thống xét tuyển và quản lý Kỹ sư Tài năng - Khoa CNTT, IUH"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Open Graph Image URL (Ảnh đại diện khi chia sẻ)
                    </label>
                    <input
                      type="text"
                      value={formState.ogImageUrl}
                      onChange={(e) => handleChange('ogImageUrl', e.target.value)}
                      placeholder="/login/logo.webp hoặc URL ảnh kích thước 1200x630"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Previews (5 cols) */}
            <div className="space-y-6 lg:col-span-5">
              {/* Google Search Live Preview */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Search className="size-4 text-blue-600" />
                    <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                      Google Search Preview
                    </h3>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    Mô phỏng
                  </span>
                </div>

                <div className="rounded-xl border border-slate-100 bg-[#f8f9fa] p-4 text-left">
                  {/* Google snippet url/breadcrumb */}
                  <div className="flex items-center gap-2 text-xs text-[#202124]">
                    <div className="grid size-5 place-items-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600">
                      G
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-[#202124]">
                        {displayDomain}
                      </p>
                      <p className="truncate text-[11px] text-[#4d5156]">{displayUrl}</p>
                    </div>
                  </div>

                  {/* Google title */}
                  <h4 className="mt-1.5 line-clamp-1 cursor-pointer text-base font-medium text-[#1a0dab] hover:underline">
                    {displayTitle}
                  </h4>

                  {/* Google snippet description */}
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4d5156]">
                    {displayDesc}
                  </p>
                </div>
              </div>

              {/* Social Media Card Live Preview */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Share2 className="size-4 text-indigo-600" />
                    <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                      Social Card Preview (Facebook / Zalo)
                    </h3>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    Mô phỏng
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                  {/* Image banner */}
                  <div className="relative flex h-44 w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200">
                    {formState.ogImageUrl && !imgError ? (
                      <img
                        src={formState.ogImageUrl}
                        alt="OG Preview"
                        className="h-full w-full object-cover"
                        onError={() => setImgError(true)}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-slate-400">
                        <ImageIcon className="size-8" />
                        <span className="text-[11px] font-medium">
                          Chưa có ảnh đại diện (1200x630)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card meta text */}
                  <div className="border-t border-slate-100 bg-[#f0f2f5] p-3 text-left">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                      {displayDomain}
                    </p>
                    <h5 className="mt-0.5 line-clamp-1 text-xs font-bold text-slate-900">
                      {displayOgTitle}
                    </h5>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                      {displayOgDesc}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
