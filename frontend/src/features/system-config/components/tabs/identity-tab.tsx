'use client';

import {
  Building2,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import React, { useRef, useState } from 'react';

import { notification as toast } from '@/lib/notification';

import { uploadFavicon, uploadLogo } from '../../api/system-config.api';
import type { SystemConfig } from '../../types/system-config.types';

interface IdentityTabProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

const FAVICON_ACCEPTED_EXTS = ['.ico', '.png', '.svg', '.webp', '.jpg', '.jpeg'];
const LOGO_ACCEPTED_EXTS = ['.png', '.svg', '.webp', '.jpg', '.jpeg', '.gif'];

export function IdentityTab({ formState, onChange }: IdentityTabProps) {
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
    <div className="space-y-6">
      {/* 1. Academic Institution & Organization Identity */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-600 ring-4 ring-blue-50/50">
            <Building2 className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Đơn vị chủ quản & Nhận diện hệ thống
            </h3>
            <p className="text-xs text-slate-500">
              Thông tin Trường, Khoa phụ trách và tên chính thức của Chương trình KSTN
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Cơ sở đào tạo / Trường đại học <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.institutionName ?? ''}
              onChange={(e) => onChange('institutionName', e.target.value)}
              placeholder="VD: Trường Đại học Công nghiệp TP. Hồ Chí Minh (IUH)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Khoa / Đơn vị chuyên trách KSTN <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.facultyName ?? ''}
              onChange={(e) => onChange('facultyName', e.target.value)}
              placeholder="VD: Khoa Công nghệ Thông tin - Bộ phận KSTN"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Tên đầy đủ của hệ thống <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.systemName}
              onChange={(e) => onChange('systemName', e.target.value)}
              placeholder="VD: Hệ thống Quản lý Kỹ sư Tài năng - IUH"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Tên viết tắt / Tên ngắn <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.shortName}
              onChange={(e) => onChange('shortName', e.target.value)}
              placeholder="VD: KSTN - IUH"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Mô tả ngắn gọn về chương trình / hệ thống
            </label>
            <textarea
              rows={2}
              value={formState.description ?? ''}
              onChange={(e) => onChange('description', e.target.value)}
              placeholder="Mô tả mục tiêu đào tạo, đối tượng sinh viên xét tuyển của chương trình KSTN..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 2. Brand Visual Assets: Logo & Favicon */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600 ring-4 ring-indigo-50/50">
            <Sparkles className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Biểu tượng & Nhận diện hình ảnh</h3>
            <p className="text-xs text-slate-500">
              Biểu tượng Favicon trên tab trình duyệt và Logo hiển thị trên Header, Sidebar & Trang
              đăng nhập
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Favicon Upload & Tab Simulation */}
          <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-800">
                Biểu tượng Favicon (.ico, .png, .svg)
              </label>
              {formState.faviconUrl && (
                <button
                  type="button"
                  onClick={() => onChange('faviconUrl', '')}
                  className="flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-700"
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
              className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 transition-all ${
                isDraggingFavicon ? 'bg-blue-50/50 ring-2 ring-blue-500' : ''
              }`}
            >
              <input
                type="text"
                value={formState.faviconUrl}
                onChange={(e) => onChange('faviconUrl', e.target.value)}
                placeholder="/favicon.ico hoặc dán link ảnh"
                className="flex-1 border-none bg-transparent px-2.5 py-1 text-xs text-slate-700 focus:outline-none"
              />

              <input
                ref={faviconInputRef}
                type="file"
                accept=".ico,.png,.svg,.webp,.jpg,.jpeg"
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
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50"
              >
                {isUploadingFavicon ? (
                  <Loader2 className="size-3.5 animate-spin text-blue-600" />
                ) : (
                  <UploadCloud className="size-3.5 text-slate-500" />
                )}
                <span>{isUploadingFavicon ? 'Đang tải...' : 'Tải lên'}</span>
              </button>

              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                {formState.faviconUrl ? (
                  <img
                    src={formState.faviconUrl}
                    alt="Favicon"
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

            {/* Live Browser Tab Preview */}
            <div className="pt-2">
              <span className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Xem trước tab trình duyệt thực tế
              </span>
              <div className="inline-flex max-w-full items-center gap-2 rounded-t-lg border border-slate-200 bg-white px-3.5 py-2 shadow-2xs">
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
                <span className="truncate text-xs font-medium text-slate-800">
                  {formState.shortName || 'KSTN - IUH'} | {formState.systemName || 'Hệ thống KSTN'}
                </span>
                <span className="ml-2 text-xs text-slate-400 hover:text-slate-600">×</span>
              </div>
            </div>
          </div>

          {/* Logo Upload & Preview */}
          <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-800">
                Logo hệ thống (.png, .svg, .webp)
              </label>
              {formState.logoUrl && (
                <button
                  type="button"
                  onClick={() => onChange('logoUrl', '')}
                  className="flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:text-rose-700"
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
              className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 transition-all ${
                isDraggingLogo ? 'bg-blue-50/50 ring-2 ring-blue-500' : ''
              }`}
            >
              <input
                type="text"
                value={formState.logoUrl}
                onChange={(e) => onChange('logoUrl', e.target.value)}
                placeholder="/login/logo.webp hoặc dán link ảnh"
                className="flex-1 border-none bg-transparent px-2.5 py-1 text-xs text-slate-700 focus:outline-none"
              />

              <input
                ref={logoInputRef}
                type="file"
                accept=".png,.svg,.webp,.jpg,.jpeg,.gif"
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
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 disabled:opacity-50"
              >
                {isUploadingLogo ? (
                  <Loader2 className="size-3.5 animate-spin text-blue-600" />
                ) : (
                  <UploadCloud className="size-3.5 text-slate-500" />
                )}
                <span>{isUploadingLogo ? 'Đang tải...' : 'Tải lên'}</span>
              </button>
            </div>

            {/* Logo Preview Canvas */}
            <div className="pt-2">
              <span className="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Xem trước Logo hiển thị (Header & Đăng nhập)
              </span>
              <div className="flex h-16 w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-2">
                {formState.logoUrl ? (
                  <img
                    src={formState.logoUrl}
                    alt="Logo Preview"
                    className="max-h-12 max-w-[240px] object-contain"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="text-xs text-slate-400 italic">
                    Chưa tải lên logo chính thức
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Copyright */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Dòng chữ bản quyền chân trang (Footer Copyright)
          </label>
          <input
            type="text"
            value={formState.copyrightText}
            onChange={(e) => onChange('copyrightText', e.target.value)}
            placeholder="VD: © 2026 Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP.HCM (IUH)"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
          />
        </div>
      </div>

      {/* 3. Contact & Support Center Info */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600 ring-4 ring-emerald-50/50">
            <Phone className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Thông tin liên hệ & Hỗ trợ sinh viên
            </h3>
            <p className="text-xs text-slate-500">
              Kênh liên lạc giải đáp thắc mắc về hồ sơ và quy trình xét tuyển KSTN
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Mail className="size-3.5 text-slate-400" />
              <span>Email tiếp nhận hỗ trợ</span>
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={formState.contactEmail}
              onChange={(e) => onChange('contactEmail', e.target.value)}
              placeholder="kstn@fit.iuh.edu.vn"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Phone className="size-3.5 text-slate-400" />
              <span>Số điện thoại / Hotline tư vấn</span>
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.contactPhone}
              onChange={(e) => onChange('contactPhone', e.target.value)}
              placeholder="(028) 38940 390"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <MapPin className="size-3.5 text-slate-400" />
              <span>Địa chỉ văn phòng Khoa / Ban Quản lý KSTN</span>
            </label>
            <input
              type="text"
              value={formState.address}
              onChange={(e) => onChange('address', e.target.value)}
              placeholder="Văn phòng Khoa CNTT, Nhà H - 12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP.HCM"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
