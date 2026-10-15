'use client';

import { useQuery } from '@tanstack/react-query';
import { Building, GraduationCap, HelpCircle, Mail, Phone, Shield, X } from 'lucide-react';
import React, { useState } from 'react';

import type { RoleCode } from '@/features/auth/types/auth.types';
import { getSystemConfig } from '@/features/system-config/api/system-config.api';
import { MarkdownViewer } from '@/features/system-config/components/markdown-viewer';
import { DEFAULT_SYSTEM_CONFIG } from '@/features/system-config/types/system-config.types';
import { cn } from '@/lib/utils';

interface AboutGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  roleCodes?: readonly RoleCode[];
}

export function AboutGuideModal({ isOpen, onClose, roleCodes }: AboutGuideModalProps) {
  const isStudent = roleCodes?.includes('STUDENT') ?? false;

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
    enabled: isOpen,
  });

  const [activeTab, setActiveTab] = useState<'GUIDE' | 'ABOUT'>('GUIDE');
  const [guideAudience, setGuideAudience] = useState<'STUDENT' | 'STAFF'>(
    isStudent ? 'STUDENT' : 'STAFF',
  );

  if (!isOpen) {
    return null;
  }

  const currentGuideContent = guideAudience === 'STUDENT' ? config.studentGuide : config.staffGuide;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-guide-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs duration-200"
    >
      <div
        className="animate-in zoom-in-95 border-line bg-surface relative flex h-[85vh] max-h-[720px] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="border-line flex shrink-0 items-center justify-between border-b px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="bg-accent/10 text-accent grid size-8 place-items-center rounded-lg">
              <HelpCircle className="size-4" />
            </div>
            <div>
              <h2 id="about-guide-title" className="text-sm font-bold text-slate-900">
                {activeTab === 'GUIDE'
                  ? isStudent
                    ? 'Hướng dẫn sử dụng cho sinh viên'
                    : 'Hướng dẫn sử dụng cho cán bộ / nhân viên'
                  : 'Giới thiệu & Thông tin hệ thống'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {config.shortName || 'KSTN - IUH'} • Phiên bản 1.0
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('GUIDE')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-semibold transition-all',
                  activeTab === 'GUIDE'
                    ? 'bg-white text-blue-600 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800',
                )}
              >
                Hướng dẫn
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ABOUT')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-semibold transition-all',
                  activeTab === 'ABOUT'
                    ? 'bg-white text-blue-600 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800',
                )}
              >
                Thông tin hệ thống
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="text-fg-muted hover:bg-surface-3 grid size-8 place-items-center rounded-lg transition-colors outline-none"
            >
              <X className="size-4.5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 scrollbar-thin overflow-y-auto p-5">
          {activeTab === 'GUIDE' ? (
            <div className="space-y-4">
              {/* If staff, give option to switch between staff guide and student guide preview */}
              {!isStudent && (
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <span className="text-xs font-medium text-slate-500">Đối tượng:</span>
                  <button
                    type="button"
                    onClick={() => setGuideAudience('STAFF')}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all',
                      guideAudience === 'STAFF'
                        ? 'border border-purple-200 bg-purple-100 text-purple-800'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                    )}
                  >
                    <Shield className="size-3.5" />
                    <span>Dành cho Cán bộ / Giảng viên</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideAudience('STUDENT')}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all',
                      guideAudience === 'STUDENT'
                        ? 'border border-blue-200 bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                    )}
                  >
                    <GraduationCap className="size-3.5" />
                    <span>Dành cho Sinh viên</span>
                  </button>
                </div>
              )}

              {/* Guide Content */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/40 p-4">
                <MarkdownViewer content={currentGuideContent} />
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* About IUH & KSTN */}
              <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                <img
                  src={config.logoUrl || '/login/logo.webp'}
                  alt="IUH Logo"
                  className="h-14 w-auto max-w-[160px] object-contain"
                  onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900">{config.systemName}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP. Hồ Chí Minh
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-blue-700">
                    Phiên bản sản xuất 1.0 (Build 2026.10)
                  </p>
                </div>
              </div>

              {/* System Details */}
              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="space-y-1 rounded-xl border border-slate-100 p-3.5">
                  <div className="flex items-center gap-2 font-medium text-slate-500">
                    <Mail className="size-3.5 text-blue-600" />
                    <span>Email hỗ trợ kỹ thuật:</span>
                  </div>
                  <p className="pl-5.5 font-semibold text-slate-900">{config.contactEmail}</p>
                </div>

                <div className="space-y-1 rounded-xl border border-slate-100 p-3.5">
                  <div className="flex items-center gap-2 font-medium text-slate-500">
                    <Phone className="size-3.5 text-emerald-600" />
                    <span>Điện thoại / Hotline:</span>
                  </div>
                  <p className="pl-5.5 font-semibold text-slate-900">{config.contactPhone}</p>
                </div>
              </div>

              <div className="space-y-1 rounded-xl border border-slate-100 p-3.5 text-xs">
                <div className="flex items-center gap-2 font-medium text-slate-500">
                  <Building className="size-3.5 text-purple-600" />
                  <span>Văn phòng Khoa CNTT:</span>
                </div>
                <p className="pl-5.5 font-medium text-slate-700">{config.address}</p>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/30 p-3.5 text-[11px] text-slate-500">
                <p className="font-medium">{config.copyrightText}</p>
                <p className="mt-0.5">
                  Tất cả các quyền được bảo lưu. Hệ thống được phát triển nhằm mục đích phục vụ công
                  tác xét tuyển và quản lý sinh viên thuộc chương trình Kỹ sư Tài năng (KSTN).
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-line flex shrink-0 items-center justify-between border-t bg-slate-50/50 px-5 py-3">
          <p className="text-[11px] text-slate-400">
            Cần trợ giúp thêm? Liên hệ:{' '}
            <a href={`mailto:${config.contactEmail}`} className="text-blue-600 hover:underline">
              {config.contactEmail}
            </a>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-200 px-3.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-300"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
