'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Building,
  Eye,
  FileCode,
  Globe,
  GraduationCap,
  Info,
  Mail,
  RotateCcw,
  Save,
  Shield,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { getSystemConfig, updateSystemConfig } from '../api/system-config.api';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';
import { MarkdownViewer } from './markdown-viewer';
import { SmtpConfigCard } from './smtp-config-card';

export function SystemConfigView() {
  const queryClient = useQueryClient();

  const { data: config = DEFAULT_SYSTEM_CONFIG } = useQuery({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
  });

  const [formState, setFormState] = useState<SystemConfig>(config);
  const [guideTab, setGuideTab] = useState<'STUDENT' | 'STAFF'>('STUDENT');
  const [previewMode, setPreviewMode] = useState<boolean>(false);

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
      toast.success('Đã lưu thông tin cấu hình hệ thống thành công');
    },
    onError: () => {
      toast.error('Không thể cập nhật cấu hình hệ thống');
    },
  });

  const handleChange = (field: keyof SystemConfig, value: unknown) => {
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

  return (
    <main className="bg-bg text-fg min-h-dvh pb-32 transition-[padding-left] duration-200 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1200px] px-4 pt-20 sm:px-6 lg:px-8">
        <form onSubmit={handleSave} className="space-y-6">
          <PageHeader
            icon={Info}
            title="Thông tin hệ thống & Tài liệu hướng dẫn"
            subtitle="Cấu hình thông tin trường, thông tin liên hệ và tài liệu hướng dẫn sử dụng dành cho sinh viên và cán bộ"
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
                  <span>{updateMutation.isPending ? 'Đang lưu...' : 'Lưu cấu hình'}</span>
                </Button>
              </div>
            }
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: General System Info (7 cols) */}
            <div className="space-y-6 lg:col-span-7">
              {/* Basic Brand Info Card */}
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
                      onChange={(e) => handleChange('systemName', e.target.value)}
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
                        onChange={(e) => handleChange('shortName', e.target.value)}
                        placeholder="VD: KSTN - IUH"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Đường dẫn Favicon (.ico / .png)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={formState.faviconUrl}
                          onChange={(e) => handleChange('faviconUrl', e.target.value)}
                          placeholder="/favicon.ico"
                          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                        />
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1">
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
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Đường dẫn Logo hệ thống
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        value={formState.logoUrl}
                        onChange={(e) => handleChange('logoUrl', e.target.value)}
                        placeholder="/login/logo.webp"
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                      />
                      {formState.logoUrl && (
                        <div className="flex h-8 max-w-32 min-w-24 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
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
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Văn bản bản quyền (Footer Copyright)
                    </label>
                    <input
                      type="text"
                      value={formState.copyrightText}
                      onChange={(e) => handleChange('copyrightText', e.target.value)}
                      placeholder="VD: © 2026 Khoa CNTT - Đại học Công nghiệp TP.HCM"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Contact Info Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Mail className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Thông tin liên hệ & Hỗ trợ</h3>
                    <p className="text-[11px] text-slate-500">
                      Email, số hotline và địa chỉ văn phòng hỗ trợ
                    </p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Email liên hệ / Hỗ trợ <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={formState.contactEmail}
                        onChange={(e) => handleChange('contactEmail', e.target.value)}
                        placeholder="kstn@fit.iuh.edu.vn"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Số điện thoại / Hotline <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={formState.contactPhone}
                        onChange={(e) => handleChange('contactPhone', e.target.value)}
                        placeholder="028 38940 390"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Địa chỉ văn phòng quản lý
                    </label>
                    <textarea
                      rows={2}
                      value={formState.address}
                      onChange={(e) => handleChange('address', e.target.value)}
                      placeholder="12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Email SMTP Server Configuration Card */}
              <SmtpConfigCard formState={formState} onChange={handleChange} />
            </div>

            {/* Right Column: User Guides Editor (5 cols) */}
            <div className="space-y-6 lg:col-span-5">
              <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                {/* Header & Tabs */}
                <div className="mb-3.5 border-b border-slate-100 pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookOpen className="size-4 text-purple-600" />
                      <h3 className="text-sm font-bold text-slate-900">Tài liệu hướng dẫn</h3>
                    </div>

                    <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setPreviewMode(false)}
                        className={cn(
                          'flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-all',
                          !previewMode
                            ? 'bg-white text-blue-600 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800',
                        )}
                      >
                        <FileCode className="size-3" />
                        <span>Soạn thảo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode(true)}
                        className={cn(
                          'flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-all',
                          previewMode
                            ? 'bg-white text-blue-600 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800',
                        )}
                      >
                        <Eye className="size-3" />
                        <span>Xem trước</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setGuideTab('STUDENT')}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all',
                        guideTab === 'STUDENT'
                          ? 'border border-blue-200 bg-blue-50 text-blue-700'
                          : 'border border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      <GraduationCap className="size-3.5" />
                      <span>Hướng dẫn Sinh viên</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuideTab('STAFF')}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all',
                        guideTab === 'STAFF'
                          ? 'border border-purple-200 bg-purple-50 text-purple-700'
                          : 'border border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      <Shield className="size-3.5" />
                      <span>Hướng dẫn Cán bộ</span>
                    </button>
                  </div>
                </div>

                {/* Editor / Preview Body */}
                <div className="min-h-[380px] flex-1">
                  {!previewMode ? (
                    <div className="flex h-full flex-col">
                      <textarea
                        value={
                          guideTab === 'STUDENT' ? formState.studentGuide : formState.staffGuide
                        }
                        onChange={(e) =>
                          handleChange(
                            guideTab === 'STUDENT' ? 'studentGuide' : 'staffGuide',
                            e.target.value,
                          )
                        }
                        placeholder="Nhập nội dung tài liệu theo định dạng Markdown..."
                        className="h-full min-h-[380px] w-full resize-none rounded-xl border border-slate-200 p-3 font-mono text-xs leading-relaxed transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                      />
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Hỗ trợ Markdown: <code># Tiêu đề</code>, <code>## Mục lớn</code>,{' '}
                        <code>- Danh sách</code>, <code>**in đậm**</code>.
                      </p>
                    </div>
                  ) : (
                    <div className="h-full max-h-[500px] min-h-[380px] overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                      <MarkdownViewer
                        content={
                          guideTab === 'STUDENT' ? formState.studentGuide : formState.staffGuide
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
