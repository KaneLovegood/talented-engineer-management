'use client';

import { AlertTriangle, Bell, HardDrive, ShieldAlert } from 'lucide-react';
import React from 'react';

import type { SystemConfig } from '../../types/system-config.types';

interface OperationsTabProps {
  formState: SystemConfig;
  onChange: (field: keyof SystemConfig, value: unknown) => void;
}

export function OperationsTab({ formState, onChange }: OperationsTabProps) {
  return (
    <div className="space-y-6">
      {/* 1. Evidence Upload Limits & Rules */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-600 ring-4 ring-blue-50/50">
            <HardDrive className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Quy định tải lên tệp minh chứng</h3>
            <p className="text-xs text-slate-500">
              Cấu hình dung lượng và định dạng cho phép khi sinh viên nộp bảng điểm, chứng chỉ và
              thành tích
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Dung lượng tối đa mỗi tệp minh chứng (MB) <span className="text-rose-500">*</span>
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={50}
                required
                value={formState.maxEvidenceFileSizeMb ?? 10}
                onChange={(e) =>
                  onChange('maxEvidenceFileSizeMb', Math.max(1, parseInt(e.target.value, 10) || 10))
                }
                className="w-32 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
              <span className="text-xs font-medium text-slate-500">
                Megabytes (Khuyến nghị: 10 - 20 MB)
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Hệ thống sẽ từ chối các tệp vượt quá dung lượng để tối ưu bộ nhớ máy chủ.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Định dạng tệp cho phép nộp <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formState.allowedEvidenceExtensions ?? 'pdf,png,jpg,jpeg'}
              onChange={(e) => onChange('allowedEvidenceExtensions', e.target.value)}
              placeholder="pdf, png, jpg, jpeg"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] text-slate-400">
              Các đuôi tệp cách nhau bằng dấu phẩy. Mặc định nên cho phép:{' '}
              <code>pdf, png, jpg, jpeg</code>.
            </p>
          </div>
        </div>
      </div>

      {/* 2. System-wide Announcement Banner */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-4 ring-amber-50/50">
              <Bell className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Thông báo toàn hệ thống (Banner)
              </h3>
              <p className="text-xs text-slate-500">
                Hiển thị biểu ngữ nhắc nhở quan trọng trên đầu tất cả các trang của sinh viên & cán
                bộ
              </p>
            </div>
          </div>

          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={Boolean(formState.announcementEnabled)}
              onChange={(e) => onChange('announcementEnabled', e.target.checked)}
              className="peer sr-only"
            />
            <div className="peer h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-amber-500 peer-focus:outline-none after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-all after:content-[''] peer-checked:after:translate-x-full" />
          </label>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nội dung thông điệp thông báo
            </label>
            <textarea
              rows={2}
              value={formState.announcementBanner ?? ''}
              onChange={(e) => onChange('announcementBanner', e.target.value)}
              placeholder="VD: Cổng tiếp nhận hồ sơ xét tuyển Chương trình Kỹ sư Tài năng K19 sẽ chính thức đóng vào lúc 17h00 ngày 30/10/2026. Sinh viên vui lòng hoàn tất minh chứng sớm!"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          {/* Live Preview of Announcement Banner */}
          {formState.announcementEnabled && (
            <div className="pt-1">
              <span className="mb-1.5 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Xem trước biểu ngữ hiển thị thực tế
              </span>
              <div className="flex items-center gap-2.5 rounded-xl border border-amber-200/90 bg-amber-50/80 px-4 py-3 text-amber-900 shadow-2xs">
                <AlertTriangle className="size-4 shrink-0 text-amber-600" />
                <p className="text-xs leading-relaxed font-medium">
                  {formState.announcementBanner ||
                    'Nội dung thông báo toàn hệ thống sẽ xuất hiện tại đây khi bật công tắc...'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Maintenance Mode Controls */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 ring-4 ring-rose-50/50">
              <ShieldAlert className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Chế độ bảo trì hệ thống (Maintenance Mode)
              </h3>
              <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-slate-500">
                Khi kích hoạt, sinh viên sẽ thấy thông báo hệ thống đang bảo trì hoặc tạm ngưng nhận
                hồ sơ để chuẩn bị dữ liệu. Tài khoản quản trị viên và cán bộ hội đồng vẫn có thể
                đăng nhập bình thường.
              </p>
            </div>
          </div>

          <label className="relative ml-4 inline-flex shrink-0 cursor-pointer items-center">
            <input
              type="checkbox"
              checked={Boolean(formState.maintenanceMode)}
              onChange={(e) => onChange('maintenanceMode', e.target.checked)}
              className="peer sr-only"
            />
            <div className="peer h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-rose-500 peer-focus:outline-none after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow-sm after:transition-all after:content-[''] peer-checked:after:translate-x-full" />
          </label>
        </div>

        {formState.maintenanceMode && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-2.5 text-xs font-medium text-rose-800">
            <ShieldAlert className="size-4 shrink-0 text-rose-600" />
            <span>
              Chế độ bảo trì đang được BẬT. Sinh viên sẽ bị giới hạn các thao tác nộp hồ sơ.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
