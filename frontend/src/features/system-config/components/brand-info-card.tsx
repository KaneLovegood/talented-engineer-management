'use client';

import { Building, Globe, Loader2, UploadCloud, X } from 'lucide-react';
import React, { useRef, useState } from 'react';

import { notification as toast } from '@/lib/notification';

import { uploadFavicon, uploadLogo } from '../api/system-config.api';
import type { SystemConfig } from '../types/system-config.types';

interface BrandInfoCardProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

const FAVICON_ACCEPTED_EXTS = ['.ico', '.png', '.svg', '.webp', '.jpg', '.jpeg'];
const LOGO_ACCEPTED_EXTS = ['.png', '.svg', '.webp', '.jpg', '.jpeg', '.gif'];

export function BrandInfoCard({ formState, onChange }: BrandInfoCardProps) {
  const faviconInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [isUploadingFavicon, setIsUploadingFavicon] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isDraggingFavicon, setIsDraggingFavicon] = useState(false);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);

  const handleFaviconUpload = async (file: File) => {
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!FAVICON_ACCEPTED_EXTS.includes(ext)) {
      toast.error('Vui lòng chọn tệp biểu tượng hợp lệ (.ico, .png, .svg, .webp, .jpg)');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Kích thước tệp favicon tối đa là 2MB');
      return;
    }

    setIsUploadingFavicon(true);
    try {
      const result = await uploadFavicon(file);
      onChange('faviconUrl', result.url);
      if (result.storageKey) {
        onChange('faviconStorageKey', result.storageKey);
      }
      toast.success('Đã tải lên biểu tượng Favicon thành công');
    } catch {
      toast.error('Tải biểu tượng Favicon thất bại. Vui lòng thử lại.');
    } finally {
      setIsUploadingFavicon(false);
      if (faviconInputRef.current) {
        faviconInputRef.current.value = '';
      }
    }
  };

  const handleLogoUpload = async (file: File) => {
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!LOGO_ACCEPTED_EXTS.includes(ext)) {
      toast.error('Vui lòng chọn tệp hình ảnh logo hợp lệ (.png, .svg, .webp, .jpg, .gif)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Kích thước tệp logo tối đa là 5MB');
      return;
    }

    setIsUploadingLogo(true);
    try {
      const result = await uploadLogo(file);
      onChange('logoUrl', result.url);
      if (result.storageKey) {
        onChange('logoStorageKey', result.storageKey);
      }
      toast.success('Đã tải lên logo hệ thống thành công');
    } catch {
      toast.error('Tải logo hệ thống thất bại. Vui lòng thử lại.');
    } finally {
      setIsUploadingLogo(false);
      if (logoInputRef.current) {
        logoInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="grid size-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
          <Building className="size-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Thông tin cơ bản</h3>
          <p className="text-[11px] text-slate-500">
            Tên hệ thống, biểu tượng hiển thị và bản quyền
          </p>
        </div>
      </div>

      <div className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Tên đầy đủ của hệ thống <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={formState.systemName}
            onChange={(e) => onChange('systemName', e.target.value)}
            placeholder="VD: Hệ thống Quản lý Kỹ sư Tài năng - KSTN IUH"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tên viết tắt / Tên ngắn <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.shortName}
              onChange={(e) => onChange('shortName', e.target.value)}
              placeholder="VD: KSTN - IUH"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Đường dẫn Favicon (.ico / .png / .svg)
              </label>
              {formState.faviconUrl && (
                <button
                  type="button"
                  onClick={() => onChange('faviconUrl', '')}
                  className="flex items-center gap-0.5 text-[10px] text-slate-400 transition-colors hover:text-rose-600"
                >
                  <X className="size-3" />
                  Xóa
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFavicon(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingFavicon(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFavicon(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  void handleFaviconUpload(file);
                }
              }}
              className={`flex items-center gap-2 rounded-xl transition-colors ${
                isDraggingFavicon ? 'bg-blue-50/40 ring-2 ring-blue-500' : ''
              }`}
            >
              <input
                type="text"
                value={formState.faviconUrl}
                onChange={(e) => onChange('faviconUrl', e.target.value)}
                placeholder="/favicon.ico hoặc dán link ảnh"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />

              <input
                ref={faviconInputRef}
                type="file"
                accept=".ico,.png,.svg,.webp,.jpg,.jpeg,image/x-icon,image/vnd.microsoft.icon,image/png,image/svg+xml,image/webp,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleFaviconUpload(file);
                  }
                }}
              />

              <button
                type="button"
                disabled={isUploadingFavicon}
                onClick={() => faviconInputRef.current?.click()}
                className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                title="Tải lên tệp biểu tượng (.ico, .png, .svg)"
              >
                {isUploadingFavicon ? (
                  <Loader2 className="size-3.5 animate-spin text-blue-600" />
                ) : (
                  <UploadCloud className="size-3.5 text-slate-500" />
                )}
                <span>{isUploadingFavicon ? 'Đang tải...' : 'Tải lên'}</span>
              </button>

              <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1">
                {formState.faviconUrl ? (
                  <img
                    src={formState.faviconUrl}
                    alt="Favicon Preview"
                    className="size-5 object-contain"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <Globe className="size-4 text-slate-400" />
                )}
              </div>
            </div>
            <p className="mt-1 text-[10px] text-slate-400">
              Có thể tải ảnh lên (.ico, .png, .svg, tối đa 2MB) hoặc dán đường dẫn trực tiếp.
            </p>
          </div>
        </div>

        {/* Browser Tab Simulation Preview */}
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Xem trước tab trình duyệt (Favicon & Tiêu đề)
          </p>
          <div className="inline-flex max-w-full items-center gap-2 rounded-t-lg border border-b-0 border-slate-200 bg-white px-3 py-1.5 shadow-2xs sm:max-w-xs">
            <div className="flex size-4 shrink-0 items-center justify-center overflow-hidden">
              {formState.faviconUrl ? (
                <img
                  src={formState.faviconUrl}
                  alt="Tab Favicon"
                  className="size-4 object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              ) : (
                <Globe className="size-3.5 text-slate-400" />
              )}
            </div>
            <span className="truncate text-xs font-medium text-slate-700">
              {formState.shortName || formState.systemName || 'KSTN IUH'}
            </span>
            <span className="ml-auto text-[10px] text-slate-400">×</span>
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Đường dẫn Logo hệ thống
            </label>
            {formState.logoUrl && (
              <button
                type="button"
                onClick={() => onChange('logoUrl', '')}
                className="flex items-center gap-0.5 text-[10px] text-slate-400 transition-colors hover:text-rose-600"
              >
                <X className="size-3" />
                Xóa
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingLogo(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDraggingLogo(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingLogo(false);
              const file = e.dataTransfer.files?.[0];
              if (file) {
                void handleLogoUpload(file);
              }
            }}
            className={`flex items-center gap-2 rounded-xl transition-colors ${
              isDraggingLogo ? 'bg-blue-50/40 ring-2 ring-blue-500' : ''
            }`}
          >
            <input
              type="text"
              value={formState.logoUrl}
              onChange={(e) => onChange('logoUrl', e.target.value)}
              placeholder="/login/logo.webp hoặc dán link ảnh"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />

            <input
              ref={logoInputRef}
              type="file"
              accept=".png,.svg,.webp,.jpg,.jpeg,.gif,image/png,image/svg+xml,image/webp,image/jpeg,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleLogoUpload(file);
                }
              }}
            />

            <button
              type="button"
              disabled={isUploadingLogo}
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex h-8.5 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              title="Tải lên tệp hình ảnh logo (.png, .svg, .webp)"
            >
              {isUploadingLogo ? (
                <Loader2 className="size-3.5 animate-spin text-blue-600" />
              ) : (
                <UploadCloud className="size-3.5 text-slate-500" />
              )}
              <span>{isUploadingLogo ? 'Đang tải...' : 'Tải lên'}</span>
            </button>

            {formState.logoUrl && (
              <div className="flex h-8.5 max-w-32 min-w-20 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                <img
                  src={formState.logoUrl}
                  alt="Logo Preview"
                  className="max-h-full max-w-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            )}
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            Hỗ trợ PNG, SVG, WEBP, JPG (tối đa 5MB) hoặc liên kết tĩnh.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Văn bản bản quyền (Footer Copyright)
          </label>
          <input
            type="text"
            value={formState.copyrightText}
            onChange={(e) => onChange('copyrightText', e.target.value)}
            placeholder="VD: © 2026 Khoa CNTT - IUH"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
