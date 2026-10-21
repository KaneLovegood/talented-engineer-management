'use client';

import {
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  Share2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import React, { useRef, useState } from 'react';

import { notification as toast } from '@/lib/notification';

import { uploadOgImage } from '../../api/system-config.api';
import type { SystemConfig } from '../../types/system-config.types';

interface PortalShareTabProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

const OG_IMAGE_ACCEPTED_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

export function PortalShareTab({ formState, onChange }: PortalShareTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewTab, setPreviewTab] = useState<'ZALO' | 'FACEBOOK'>('ZALO');

  const handleFileUpload = async (file: File) => {
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!OG_IMAGE_ACCEPTED_EXTS.includes(ext)) {
      toast.error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Kích thước ảnh tối đa là 5MB');
      return;
    }

    setIsUploading(true);
    try {
      const result = await uploadOgImage(file);
      onChange('ogImageUrl', result.url);
      if (result.storageKey) {
        onChange('ogImageStorageKey', result.storageKey);
      }
      toast.success('Đã tải lên banner chia sẻ mạng xã hội thành công');
    } catch {
      toast.error('Tải ảnh thất bại. Vui lòng thử lại.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Admission Support Channels */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-600 ring-4 ring-blue-50/50">
            <Users className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Kênh hỗ trợ thí sinh & Tài liệu tuyển sinh
            </h3>
            <p className="text-xs text-slate-500">
              Các liên kết tiếp nhận giải đáp và quy chế tuyển sinh dành cho sinh viên ứng tuyển
              KSTN
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <MessageCircle className="size-3.5 text-blue-600" />
              <span>Liên kết Nhóm Zalo tư vấn tuyển sinh KSTN</span>
            </label>
            <input
              type="url"
              value={formState.admissionZaloGroupUrl ?? ''}
              onChange={(e) => onChange('admissionZaloGroupUrl', e.target.value)}
              placeholder="https://zalo.me/g/kstniuh..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Sinh viên có thể bấm tham gia nhóm Zalo trực tiếp từ trang nộp hồ sơ.
            </p>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <ExternalLink className="size-3.5 text-indigo-600" />
              <span>Trang Fanpage chính thức của Khoa / KSTN</span>
            </label>
            <input
              type="url"
              value={formState.admissionFanpageUrl ?? ''}
              onChange={(e) => onChange('admissionFanpageUrl', e.target.value)}
              placeholder="https://facebook.com/fit.iuh..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <FileText className="size-3.5 text-amber-600" />
              <span>Đường dẫn tài liệu Thể lệ / Quy chế tuyển sinh KSTN (File PDF)</span>
            </label>
            <input
              type="text"
              value={formState.admissionHandbookUrl ?? ''}
              onChange={(e) => onChange('admissionHandbookUrl', e.target.value)}
              placeholder="https://fit.iuh.edu.vn/tai-lieu/quy-che-tuyen-sinh-kstn.pdf hoặc đường dẫn tải file"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Tài liệu này được hiển thị để sinh viên tải về tham khảo điều kiện và tiêu chí xét
              tuyển.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Social Share Card & Live Simulation Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Social Meta Controls (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="grid size-9 place-items-center rounded-xl bg-purple-50 text-purple-600 ring-4 ring-purple-50/50">
                <Share2 className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Thẻ chia sẻ mạng xã hội (Open Graph)
                </h3>
                <p className="text-xs text-slate-500">
                  Tùy chỉnh tiêu đề, mô tả và banner khi gửi link tuyển sinh KSTN qua Zalo,
                  Facebook, Messenger
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Tiêu đề chia sẻ (og:title) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {formState.ogTitle.length}/70 ký tự khuyến nghị
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={formState.ogTitle}
                  onChange={(e) => onChange('ogTitle', e.target.value)}
                  placeholder="VD: Tuyển sinh Chương trình Kỹ sư Tài năng - IUH"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Mô tả tóm tắt chia sẻ (og:description) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {formState.ogDescription.length}/160 ký tự khuyến nghị
                  </span>
                </div>
                <textarea
                  rows={3}
                  required
                  value={formState.ogDescription}
                  onChange={(e) => onChange('ogDescription', e.target.value)}
                  placeholder="VD: Cổng tiếp nhận hồ sơ xét tuyển Chương trình Đào tạo Kỹ sư Tài năng Khoa CNTT - Đại học Công nghiệp TP.HCM..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Banner chia sẻ mạng xã hội (Kích thước chuẩn: 1200 x 630 px)
                  </label>
                  {formState.ogImageUrl && (
                    <button
                      type="button"
                      onClick={() => onChange('ogImageUrl', '')}
                      className="flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-700"
                    >
                      <X className="size-3" />
                      Xóa ảnh
                    </button>
                  )}
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) {
                      void handleFileUpload(file);
                    }
                  }}
                  className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 transition-all ${
                    isDragging ? 'bg-purple-50/50 ring-2 ring-purple-500' : ''
                  }`}
                >
                  <input
                    type="text"
                    value={formState.ogImageUrl}
                    onChange={(e) => onChange('ogImageUrl', e.target.value)}
                    placeholder="Đường dẫn ảnh hoặc bấm tải lên..."
                    className="flex-1 border-none bg-transparent px-2 text-xs text-slate-700 focus:outline-none"
                  />

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleFileUpload(file);
                      }
                    }}
                  />

                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                  >
                    {isUploading ? (
                      <Loader2 className="size-3.5 animate-spin text-purple-600" />
                    ) : (
                      <UploadCloud className="size-3.5 text-slate-500" />
                    )}
                    <span>{isUploading ? 'Đang tải...' : 'Tải lên'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Mockup Simulation (5 cols) */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-bold tracking-wide text-slate-900 uppercase">
                Mô phỏng hiển thị tin nhắn
              </span>
              <div className="flex rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewTab('ZALO')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                    previewTab === 'ZALO'
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Zalo
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('FACEBOOK')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                    previewTab === 'FACEBOOK'
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Facebook
                </button>
              </div>
            </div>

            {/* Zalo Message Bubble Simulation */}
            {previewTab === 'ZALO' && (
              <div className="rounded-2xl border border-blue-100/60 bg-blue-50/50 p-4">
                <div className="max-w-[320px] overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                  <div className="relative flex aspect-16/9 w-full items-center justify-center overflow-hidden bg-slate-100">
                    {formState.ogImageUrl ? (
                      <img
                        src={formState.ogImageUrl}
                        alt="Preview"
                        className="size-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-4 text-center">
                        <Share2 className="mb-1 size-8 text-slate-300" />
                        <span className="text-[11px] text-slate-400">Chưa có banner chia sẻ</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-[10px] font-semibold tracking-wider text-blue-600 uppercase">
                      kstn.fit.iuh.edu.vn
                    </p>
                    <h4 className="mt-0.5 line-clamp-2 text-xs font-bold text-slate-900">
                      {formState.ogTitle || 'Chương trình Kỹ sư Tài năng - IUH'}
                    </h4>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                      {formState.ogDescription || 'Cổng thông tin và nộp hồ sơ xét tuyển KSTN...'}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-center text-[10px] text-slate-400">
                  Giao diện hiển thị khi sinh viên hoặc giảng viên chia sẻ link trong nhóm chat Zalo
                </p>
              </div>
            )}

            {/* Facebook Feed Card Simulation */}
            {previewTab === 'FACEBOOK' && (
              <div className="rounded-2xl border border-slate-200/60 bg-slate-50 p-4">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                  <div className="relative flex aspect-16/9 w-full items-center justify-center overflow-hidden bg-slate-100">
                    {formState.ogImageUrl ? (
                      <img
                        src={formState.ogImageUrl}
                        alt="Preview"
                        className="size-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-4 text-center">
                        <Share2 className="mb-1 size-8 text-slate-300" />
                        <span className="text-[11px] text-slate-400">Chưa có banner chia sẻ</span>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50/70 p-3">
                    <span className="text-[10px] font-medium text-slate-400 uppercase">
                      KSTN.FIT.IUH.EDU.VN
                    </span>
                    <h4 className="line-clamp-1 text-xs font-bold text-slate-900">
                      {formState.ogTitle || 'Chương trình Kỹ sư Tài năng - IUH'}
                    </h4>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                      {formState.ogDescription || 'Cổng thông tin và nộp hồ sơ xét tuyển KSTN...'}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-center text-[10px] text-slate-400">
                  Giao diện hiển thị khi chia sẻ link lên Facebook, Fanpage Khoa CNTT
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
