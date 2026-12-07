'use client';

import {
  BookOpen,
  Globe,
  Link as LinkIcon,
  Loader2,
  MessageSquare,
  Share2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import React, { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification as toast } from '@/lib/notification';

import { uploadOgImage } from '../api/system-config.api';
import { type SystemConfig } from '../types/system-config.types';

interface SeoSocialCardProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

export function SeoSocialCard({ formState, onChange }: SeoSocialCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileSelected = async (file: File) => {
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validTypes.includes(file.type)) {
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
      toast.success('Đã tải ảnh đại diện mạng xã hội lên máy chủ thành công');
    } catch {
      toast.error('Tải ảnh lên thất bại. Vui lòng thử lại sau.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const handleRemoveImage = () => {
    onChange('ogImageUrl', '');
    onChange('ogImageStorageKey', '');
    toast.info('Đã xóa ảnh đại diện');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="grid size-7 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
          <Share2 className="size-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Thẻ Chia sẻ Mạng xã hội & Cổng Tuyển sinh
          </h3>
          <p className="text-[11px] text-slate-500">
            Tùy biến hiển thị khi chia sẻ link trên Facebook, Zalo và kết nối cộng đồng
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Open Graph Title (Tiêu đề mạng xã hội)
          </label>
          <input
            type="text"
            value={formState.ogTitle ?? ''}
            onChange={(e) => onChange('ogTitle', e.target.value)}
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
            value={formState.ogDescription ?? ''}
            onChange={(e) => onChange('ogDescription', e.target.value)}
            placeholder="VD: Hệ thống xét tuyển và quản lý Kỹ sư Tài năng - Khoa CNTT, IUH"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        {/* Image Upload Section */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">
              Ảnh đại diện khi chia sẻ (Open Graph Image)
            </label>
            <button
              type="button"
              onClick={() => setShowManualUrl((prev) => !prev)}
              className="flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
            >
              <LinkIcon className="size-3" />
              <span>{showManualUrl ? 'Đóng nhập link' : 'Hoặc nhập link URL'}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleInputChange}
            className="hidden"
          />

          {formState.ogImageUrl ? (
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-3">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <img
                    src={formState.ogImageUrl}
                    alt="OG Preview"
                    className="size-full object-cover"
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith('/login/logo.webp')) {
                        e.currentTarget.src = '/login/logo.webp';
                      }
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-800">
                    {formState.ogImageUrl.split('/').pop()}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {formState.ogImageUrl}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="h-7 rounded-lg border-slate-300 px-2.5 text-[11px]"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="mr-1 size-3 animate-spin" />
                          <span>Đang tải...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="mr-1 size-3 text-slate-600" />
                          <span>Tải ảnh khác</span>
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={handleRemoveImage}
                      disabled={isUploading}
                      className="h-7 px-2 text-[11px] text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="mr-1 size-3" />
                      <span>Xóa</span>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/50'
                  : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {isUploading ? (
                <div className="flex flex-col items-center gap-2 text-blue-600">
                  <Loader2 className="size-7 animate-spin" />
                  <p className="text-xs font-medium">Đang tải ảnh lên máy chủ...</p>
                </div>
              ) : (
                <>
                  <div className="mb-2 grid size-10 place-items-center rounded-full bg-blue-50 text-blue-600">
                    <UploadCloud className="size-5" />
                  </div>
                  <p className="text-xs font-medium text-slate-700">
                    <span className="text-blue-600 hover:underline">Bấm để tải tệp lên</span> hoặc
                    kéo thả ảnh vào đây
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    PNG, JPG, WEBP, GIF (Khuyến nghị tỷ lệ 1.91:1, kích thước 1200x630px, tối đa
                    5MB)
                  </p>
                </>
              )}
            </div>
          )}

          {showManualUrl && (
            <div className="mt-2.5">
              <input
                type="text"
                value={formState.ogImageUrl ?? ''}
                onChange={(e) => onChange('ogImageUrl', e.target.value)}
                placeholder="/login/logo.webp hoặc URL ảnh kích thước 1200x630"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Admission Social Channels */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <MessageSquare className="size-3.5 text-blue-500" />
              <span>Nhóm Zalo Tuyển sinh</span>
            </label>
            <input
              type="url"
              value={formState.admissionZaloGroupUrl ?? ''}
              onChange={(e) => onChange('admissionZaloGroupUrl', e.target.value)}
              placeholder="https://zalo.me/g/..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Globe className="size-3.5 text-blue-600" />
              <span>Trang Fanpage Facebook</span>
            </label>
            <input
              type="url"
              value={formState.admissionFanpageUrl ?? ''}
              onChange={(e) => onChange('admissionFanpageUrl', e.target.value)}
              placeholder="https://facebook.com/..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <BookOpen className="size-3.5 text-purple-600" />
              <span>Đường dẫn Sổ tay / Cẩm nang tuyển sinh</span>
            </label>
            <input
              type="url"
              value={formState.admissionHandbookUrl ?? ''}
              onChange={(e) => onChange('admissionHandbookUrl', e.target.value)}
              placeholder="https://.../so-tay-kstn.pdf"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
