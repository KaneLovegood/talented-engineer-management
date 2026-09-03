'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, ChevronRight, Edit2, Globe, Plus, Sliders, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  createCertificate,
  createLanguage,
  createScheme,
  deleteCertificate,
  deleteLanguage,
  deleteScheme,
  getLanguageCertificates,
  getLanguageCertificateSchemes,
  getLanguages,
  type LanguageCertificateSchemeItem,
  updateCertificate,
  updateLanguage,
  updateScheme,
} from '@/features/achievements/api/language-normalization.api';
import { notification, notifyApiError } from '@/lib/notification';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

interface LanguageCatalogTabProps {
  canManage: boolean;
}

export function LanguageCatalogTab({ canManage }: LanguageCatalogTabProps) {
  const queryClient = useQueryClient();

  const [selectedLanguageCode, setSelectedLanguageCode] = useState<string>('EN');
  const [selectedLanguageId, setSelectedLanguageId] = useState<string>('');
  const [selectedCertificateCode, setSelectedCertificateCode] = useState<string>('IELTS');
  const [selectedCertificateId, setSelectedCertificateId] = useState<string>('');

  // Dialog states
  const [showLanguageDialog, setShowLanguageDialog] = useState(false);
  const [showCertificateDialog, setShowCertificateDialog] = useState(false);
  const [showSchemeDialog, setShowSchemeDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<{
    type: 'LANGUAGE' | 'CERTIFICATE' | 'SCHEME';
    id: string;
    name: string;
  } | null>(null);

  // Form states: Language
  const [editingLanguageId, setEditingLanguageId] = useState<string | null>(null);
  const [langCode, setLangCode] = useState('');
  const [langName, setLangName] = useState('');
  const [langDesc, setLangDesc] = useState('');

  // Form states: Certificate
  const [editingCertId, setEditingCertId] = useState<string | null>(null);
  const [certCode, setCertCode] = useState('');
  const [certName, setCertName] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [certDesc, setCertDesc] = useState('');

  // Form states: Scheme
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null);
  const [schemeCode, setSchemeCode] = useState('');
  const [schemeName, setSchemeName] = useState('');
  const [schemeValueType, setSchemeValueType] = useState<'NUMBER' | 'BAND' | 'LEVEL' | 'BOOLEAN'>(
    'NUMBER',
  );
  const [schemeMin, setSchemeMin] = useState('');
  const [schemeMax, setSchemeMax] = useState('');
  const [schemeStep, setSchemeStep] = useState('');
  const [schemeInteger, setSchemeInteger] = useState(false);
  const [schemeAllowedLevels, setSchemeAllowedLevels] = useState('');
  const [schemeDesc, setSchemeDesc] = useState('');

  // Queries
  const { data: languages = [], isPending: isPendingLangs } = useQuery({
    queryKey: ['languages'],
    queryFn: getLanguages,
  });

  const { data: certificates = [], isPending: isPendingCerts } = useQuery({
    queryKey: ['language-certificates', selectedLanguageCode],
    queryFn: () => getLanguageCertificates({ languageCode: selectedLanguageCode }),
    enabled: Boolean(selectedLanguageCode),
  });

  const { data: schemes = [], isPending: isPendingSchemes } = useQuery({
    queryKey: ['language-schemes', selectedCertificateCode],
    queryFn: () => getLanguageCertificateSchemes({ certificateCode: selectedCertificateCode }),
    enabled: Boolean(selectedCertificateCode),
  });

  // Auto sync active language ID
  useEffect(() => {
    if (languages.length > 0) {
      const match = languages.find((l) => l.code === selectedLanguageCode) || languages[0]!;
      if (selectedLanguageCode !== match.code) {
        setSelectedLanguageCode(match.code);
      }
      const matchId = match.id || (match as any)._id;
      if (selectedLanguageId !== matchId) {
        setSelectedLanguageId(matchId);
      }
    }
  }, [languages, selectedLanguageCode, selectedLanguageId]);

  // Auto sync active certificate when certificates list changes
  useEffect(() => {
    if (certificates.length > 0) {
      const exists = certificates.some((c) => c.code === selectedCertificateCode);
      if (!exists) {
        const first = certificates[0]!;
        setSelectedCertificateCode(first.code);
        setSelectedCertificateId(first.id || (first as any)._id);
      }
    } else if (selectedCertificateCode !== '' || selectedCertificateId !== '') {
      setSelectedCertificateCode('');
      setSelectedCertificateId('');
    }
  }, [certificates, selectedCertificateCode, selectedCertificateId]);

  // Mutations
  const langMutation = useMutation({
    mutationFn: (data: { id?: string; code: string; name: string; description?: string }) =>
      data.id
        ? updateLanguage(data.id, { name: data.name, description: data.description })
        : createLanguage({ code: data.code, name: data.name, description: data.description }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['languages'] });
      setShowLanguageDialog(false);
      notification.success('Đã lưu thông tin ngôn ngữ thành công.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể lưu ngôn ngữ.' }),
  });

  const deleteLangMutation = useMutation({
    mutationFn: deleteLanguage,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['languages'] });
      setShowDeleteConfirm(null);
      notification.success('Đã cập nhật trạng thái ngôn ngữ.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể xóa ngôn ngữ.' }),
  });

  const certMutation = useMutation({
    mutationFn: (data: {
      id?: string;
      languageId?: string;
      languageCode: string;
      code: string;
      name: string;
      issuer?: string;
      description?: string;
    }) =>
      data.id
        ? updateCertificate(data.id, {
            name: data.name,
            issuer: data.issuer,
            description: data.description,
          })
        : createCertificate(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['language-certificates'] });
      setShowCertificateDialog(false);
      notification.success('Đã lưu thông tin chứng chỉ thành công.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể lưu chứng chỉ.' }),
  });

  const deleteCertMutation = useMutation({
    mutationFn: deleteCertificate,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['language-certificates'] });
      setShowDeleteConfirm(null);
      notification.success('Đã cập nhật trạng thái chứng chỉ.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể xóa chứng chỉ.' }),
  });

  const schemeMutation = useMutation({
    mutationFn: (data: { id?: string; body: Partial<LanguageCertificateSchemeItem> }) =>
      data.id ? updateScheme(data.id, data.body) : createScheme(data.body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['language-schemes'] });
      setShowSchemeDialog(false);
      notification.success('Đã lưu thông tin thang đo thành công.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể lưu thang đo.' }),
  });

  const deleteSchemeMutation = useMutation({
    mutationFn: deleteScheme,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['language-schemes'] });
      setShowDeleteConfirm(null);
      notification.success('Đã cập nhật trạng thái thang đo.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể xóa thang đo.' }),
  });

  const selectedLangObj = useMemo(
    () => languages.find((l) => l.code === selectedLanguageCode),
    [languages, selectedLanguageCode],
  );

  const selectedCertObj = useMemo(
    () => certificates.find((c) => c.code === selectedCertificateCode),
    [certificates, selectedCertificateCode],
  );

  return (
    <div className="space-y-4">
      {/* Breadcrumb Path Guide */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-100/80 px-4 py-2.5 text-xs text-slate-600">
        <span className="flex items-center gap-1 font-bold text-[#002b6b]">
          <Globe className="size-3.5" /> {selectedLangObj?.name || selectedLanguageCode} (
          {selectedLanguageCode})
        </span>
        <ChevronRight className="size-3.5 text-slate-400" />
        <span className="flex items-center gap-1 font-bold text-[#002b6b]">
          <Award className="size-3.5" />{' '}
          {selectedCertObj?.name || selectedCertificateCode || 'Chưa chọn'}
        </span>
        <ChevronRight className="size-3.5 text-slate-400" />
        <span className="font-medium text-slate-700">{schemes.length} thang đo đang kích hoạt</span>
      </div>

      {/* 3-Column Catalog Grid (Spacious, Full width, Clean) */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Col 1: Languages */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
                  <Globe className="size-4 text-[#002b6b]" /> 1. Ngôn ngữ ({languages.length})
                </h2>
                <p className="text-[11px] text-slate-500">Chọn thứ tiếng để quản lý danh mục</p>
              </div>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingLanguageId(null);
                    setLangCode('');
                    setLangName('');
                    setLangDesc('');
                    setShowLanguageDialog(true);
                  }}
                  className="h-8 bg-[#002b6b] px-2.5 text-xs font-bold text-white hover:bg-[#1a428a]"
                >
                  <Plus className="mr-1 size-3.5" /> Thêm
                </Button>
              )}
            </div>

            <div className="max-h-[550px] space-y-2.5 overflow-y-auto pr-1">
              {isPendingLangs ? (
                <TableSkeleton label="Đang tải ngôn ngữ" rows={4} />
              ) : languages.length === 0 ? (
                <p className="rounded-xl border border-dashed py-10 text-center text-xs text-slate-400">
                  Chưa có ngôn ngữ nào.
                </p>
              ) : (
                languages.map((lang) => {
                  const isSelected = selectedLanguageCode === lang.code;

                  return (
                    <div
                      key={lang.code}
                      onClick={() => {
                        setSelectedLanguageCode(lang.code);
                        setSelectedLanguageId(lang.id || (lang as any)._id);
                      }}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition-all ${
                        isSelected
                          ? 'border-[#002b6b] bg-[#edf3ff] shadow-sm ring-2 ring-[#002b6b]/15'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{lang.name}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            {lang.code}
                          </span>
                        </div>
                        {lang.description && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {lang.description}
                          </p>
                        )}
                      </div>

                      {canManage && (
                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLanguageId(lang.id || (lang as any)._id);
                              setLangCode(lang.code);
                              setLangName(lang.name);
                              setLangDesc(lang.description || '');
                              setShowLanguageDialog(true);
                            }}
                            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                            title="Sửa ngôn ngữ"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setShowDeleteConfirm({
                                type: 'LANGUAGE',
                                id: lang.id || (lang as any)._id,
                                name: lang.name,
                              })
                            }
                            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa ngôn ngữ"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Col 2: Certificates */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
                  <Award className="size-4 text-[#002b6b]" /> 2. Chứng chỉ con (
                  {certificates.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Các loại chứng chỉ thuộc tiếng {selectedLanguageCode}
                </p>
              </div>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingCertId(null);
                    setCertCode('');
                    setCertName('');
                    setCertIssuer('');
                    setCertDesc('');
                    setShowCertificateDialog(true);
                  }}
                  className="h-8 bg-[#002b6b] px-2.5 text-xs font-bold text-white hover:bg-[#1a428a]"
                >
                  <Plus className="mr-1 size-3.5" /> Thêm
                </Button>
              )}
            </div>

            <div className="max-h-[550px] space-y-2.5 overflow-y-auto pr-1">
              {isPendingCerts ? (
                <TableSkeleton label="Đang tải chứng chỉ" rows={4} />
              ) : certificates.length === 0 ? (
                <p className="rounded-xl border border-dashed py-10 text-center text-xs text-slate-400">
                  Chưa có chứng chỉ nào cho tiếng {selectedLanguageCode}. Nhấn &ldquo;+ Thêm&rdquo;
                  để tạo mới.
                </p>
              ) : (
                certificates.map((cert) => {
                  const isSelected = selectedCertificateCode === cert.code;

                  return (
                    <div
                      key={cert.code}
                      onClick={() => {
                        setSelectedCertificateCode(cert.code);
                        setSelectedCertificateId(cert.id || (cert as any)._id);
                      }}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition-all ${
                        isSelected
                          ? 'border-[#002b6b] bg-[#edf3ff] shadow-sm ring-2 ring-[#002b6b]/15'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{cert.name}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            {cert.code}
                          </span>
                        </div>
                        {cert.issuer && (
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            Đơn vị cấp: <strong className="text-slate-700">{cert.issuer}</strong>
                          </p>
                        )}
                      </div>

                      {canManage && (
                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCertId(cert.id || (cert as any)._id);
                              setCertCode(cert.code);
                              setCertName(cert.name);
                              setCertIssuer(cert.issuer || '');
                              setCertDesc(cert.description || '');
                              setShowCertificateDialog(true);
                            }}
                            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                            title="Sửa chứng chỉ"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setShowDeleteConfirm({
                                type: 'CERTIFICATE',
                                id: cert.id || (cert as any)._id,
                                name: cert.name,
                              })
                            }
                            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa chứng chỉ"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Col 3: Schemes (Single Source of Truth) */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
                  <Sliders className="size-4 text-[#002b6b]" /> 3. Thang đo ({schemes.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Cấu hình thang điểm / cấp độ của{' '}
                  <strong className="text-[#002b6b]">
                    {selectedCertificateCode || 'chứng chỉ'}
                  </strong>
                </p>
              </div>
              {canManage && selectedCertificateCode && (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingSchemeId(null);
                    setSchemeCode('');
                    setSchemeName('');
                    setSchemeValueType('NUMBER');
                    setSchemeMin('');
                    setSchemeMax('');
                    setSchemeStep('');
                    setSchemeInteger(false);
                    setSchemeAllowedLevels('');
                    setSchemeDesc('');
                    setShowSchemeDialog(true);
                  }}
                  className="h-8 bg-[#002b6b] px-2.5 text-xs font-bold text-white hover:bg-[#1a428a]"
                >
                  <Plus className="mr-1 size-3.5" /> Thêm
                </Button>
              )}
            </div>

            <div className="max-h-[550px] space-y-3 overflow-y-auto pr-1">
              {isPendingSchemes ? (
                <TableSkeleton label="Đang tải thang đo" rows={4} />
              ) : schemes.length === 0 ? (
                <p className="rounded-xl border border-dashed py-10 text-center text-xs text-slate-400">
                  {selectedCertificateCode
                    ? `Chưa có thang đo nào cho ${selectedCertificateCode}. Nhấn "+ Thêm" để thiết lập.`
                    : 'Vui lòng chọn chứng chỉ ở cột 2.'}
                </p>
              ) : (
                schemes.map((scheme) => (
                  <div
                    key={scheme.code}
                    className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 transition hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{scheme.name}</span>
                        <span className="rounded bg-[#edf3ff] px-2 py-0.5 font-mono text-[10px] font-bold text-[#002b6b]">
                          {scheme.valueType}
                        </span>
                      </div>

                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSchemeId(scheme.id || (scheme as any)._id);
                              setSchemeCode(scheme.code);
                              setSchemeName(scheme.name);
                              setSchemeValueType(scheme.valueType);
                              setSchemeMin(
                                scheme.minScore !== undefined && scheme.minScore !== null
                                  ? String(scheme.minScore)
                                  : '',
                              );
                              setSchemeMax(
                                scheme.maxScore !== undefined && scheme.maxScore !== null
                                  ? String(scheme.maxScore)
                                  : '',
                              );
                              setSchemeStep(
                                scheme.step !== undefined && scheme.step !== null
                                  ? String(scheme.step)
                                  : '',
                              );
                              setSchemeInteger(Boolean(scheme.integer));
                              setSchemeAllowedLevels(scheme.allowedLevels?.join(', ') || '');
                              setSchemeDesc(scheme.description || '');
                              setShowSchemeDialog(true);
                            }}
                            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                            title="Sửa thang đo"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setShowDeleteConfirm({
                                type: 'SCHEME',
                                id: scheme.id || (scheme as any)._id,
                                name: scheme.name,
                              })
                            }
                            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa thang đo"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {scheme.minScore !== null && scheme.minScore !== undefined && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                          Min: {scheme.minScore}
                        </span>
                      )}
                      {scheme.maxScore !== null && scheme.maxScore !== undefined && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                          Max: {scheme.maxScore}
                        </span>
                      )}
                      {scheme.step !== null && scheme.step !== undefined && (
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700">
                          Step: {scheme.step}
                        </span>
                      )}
                      {scheme.allowedLevels && scheme.allowedLevels.length > 0 && (
                        <span className="mt-1 block w-full text-xs text-slate-600">
                          Cấp bậc: <strong>{scheme.allowedLevels.join(', ')}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: Language Create/Edit */}
      {showLanguageDialog && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 duration-150">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {editingLanguageId ? 'Chỉnh sửa ngôn ngữ' : 'Thêm ngôn ngữ mới'}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Mã ngôn ngữ (2-3 ký tự viết hoa)
                </label>
                <input
                  type="text"
                  value={langCode}
                  disabled={Boolean(editingLanguageId)}
                  onChange={(e) => setLangCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: EN, ZH, JA, KO, RU"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Tên ngôn ngữ</label>
                <input
                  type="text"
                  value={langName}
                  onChange={(e) => setLangName(e.target.value)}
                  placeholder="Ví dụ: Tiếng Anh, Tiếng Nhật"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Mô tả</label>
                <textarea
                  value={langDesc}
                  onChange={(e) => setLangDesc(e.target.value)}
                  rows={2}
                  className={`${inputClass} h-auto py-2`}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t pt-2">
              <Button
                variant="outline"
                onClick={() => setShowLanguageDialog(false)}
                className="h-9 text-xs"
              >
                Hủy
              </Button>
              <Button
                onClick={() => {
                  if (langName.trim()) {
                    langMutation.mutate({
                      id: editingLanguageId || undefined,
                      code: langCode.trim(),
                      name: langName.trim(),
                      description: langDesc.trim(),
                    });
                  }
                }}
                disabled={langMutation.isPending}
                className="h-9 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
              >
                Lưu
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Certificate Create/Edit */}
      {showCertificateDialog && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 duration-150">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {editingCertId
                ? 'Chỉnh sửa chứng chỉ'
                : `Thêm chứng chỉ cho tiếng ${selectedLanguageCode}`}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Mã chứng chỉ</label>
                <input
                  type="text"
                  value={certCode}
                  disabled={Boolean(editingCertId)}
                  onChange={(e) => setCertCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: IELTS, TOEIC_LR, HSK, TOPIK"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Tên chứng chỉ</label>
                <input
                  type="text"
                  value={certName}
                  onChange={(e) => setCertName(e.target.value)}
                  placeholder="Ví dụ: IELTS Academic"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Đơn vị cấp / Ban hành
                </label>
                <input
                  type="text"
                  value={certIssuer}
                  onChange={(e) => setCertIssuer(e.target.value)}
                  placeholder="Ví dụ: IDP / British Council, ETS..."
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t pt-2">
              <Button
                variant="outline"
                onClick={() => setShowCertificateDialog(false)}
                className="h-9 text-xs"
              >
                Hủy
              </Button>
              <Button
                onClick={() => {
                  if (certName.trim()) {
                    certMutation.mutate({
                      id: editingCertId || undefined,
                      languageId: selectedLanguageId || undefined,
                      languageCode: selectedLanguageCode,
                      code: certCode.trim(),
                      name: certName.trim(),
                      issuer: certIssuer.trim(),
                      description: certDesc.trim(),
                    });
                  }
                }}
                disabled={certMutation.isPending}
                className="h-9 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
              >
                Lưu
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Scheme Create/Edit */}
      {showSchemeDialog && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 duration-150">
          <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              {editingSchemeId
                ? 'Chỉnh sửa thang đo Scheme'
                : `Thêm thang đo cho ${selectedCertificateCode}`}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Mã thang đo (Scheme Code)
                </label>
                <input
                  type="text"
                  value={schemeCode}
                  disabled={Boolean(editingSchemeId)}
                  onChange={(e) => setSchemeCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: IELTS_OVERALL, TOEIC_TOTAL"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Tên thang đo</label>
                <input
                  type="text"
                  value={schemeName}
                  onChange={(e) => setSchemeName(e.target.value)}
                  placeholder="Ví dụ: Điểm IELTS Overall Band"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Kiểu giá trị (Value Type)
                </label>
                <select
                  value={schemeValueType}
                  onChange={(e) => setSchemeValueType(e.target.value as any)}
                  className={inputClass}
                >
                  <option value="NUMBER">
                    Số nguyên hoặc thực (ví dụ: TOEIC 10 - 990, TOEFL 0 - 120)
                  </option>
                  <option value="BAND">Thang điểm Band (ví dụ: IELTS 0 - 9.0)</option>
                  <option value="LEVEL">
                    Bậc / Cấp độ chữ (ví dụ: HSK 1 - 6, TOPIK 1 - 6, JLPT N5 - N1)
                  </option>
                  <option value="BOOLEAN">Đạt / Không đạt (Pass / Fail)</option>
                </select>
              </div>

              {(schemeValueType === 'NUMBER' || schemeValueType === 'BAND') && (
                <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">Điểm Min</label>
                    <input
                      type="number"
                      step="any"
                      value={schemeMin}
                      onChange={(e) => setSchemeMin(e.target.value)}
                      placeholder="0"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">Điểm Max</label>
                    <input
                      type="number"
                      step="any"
                      value={schemeMax}
                      onChange={(e) => setSchemeMax(e.target.value)}
                      placeholder="9.0"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-600">
                      Bước nhảy (Step)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={schemeStep}
                      onChange={(e) => setSchemeStep(e.target.value)}
                      placeholder="0.5"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {schemeValueType === 'LEVEL' && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Các cấp bậc cho phép (Ngăn cách dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={schemeAllowedLevels}
                    onChange={(e) => setSchemeAllowedLevels(e.target.value)}
                    placeholder="Ví dụ: HSK 1, HSK 2, HSK 3, HSK 4, HSK 5, HSK 6"
                    className={inputClass}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <Button
                variant="outline"
                onClick={() => setShowSchemeDialog(false)}
                className="h-9 text-xs"
              >
                Hủy
              </Button>
              <Button
                onClick={() => {
                  if (schemeName.trim()) {
                    schemeMutation.mutate({
                      id: editingSchemeId || undefined,
                      body: {
                        certificateId: selectedCertificateId || undefined,
                        certificateCode: selectedCertificateCode,
                        code: schemeCode.trim(),
                        name: schemeName.trim(),
                        valueType: schemeValueType,
                        minScore: schemeMin ? Number(schemeMin) : undefined,
                        maxScore: schemeMax ? Number(schemeMax) : undefined,
                        step: schemeStep ? Number(schemeStep) : undefined,
                        integer: schemeInteger,
                        allowedLevels: schemeAllowedLevels
                          ? schemeAllowedLevels
                              .split(',')
                              .map((l) => l.trim())
                              .filter(Boolean)
                          : undefined,
                        description: schemeDesc.trim(),
                      },
                    });
                  }
                }}
                disabled={schemeMutation.isPending}
                className="h-9 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
              >
                Lưu thang đo
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Delete Confirmation */}
      {showDeleteConfirm && (
        <ConfirmationModal
          isOpen={Boolean(showDeleteConfirm)}
          onClose={() => setShowDeleteConfirm(null)}
          variant="danger"
          title={`Xác nhận xóa / ẩn ${
            showDeleteConfirm.type === 'LANGUAGE'
              ? 'ngôn ngữ'
              : showDeleteConfirm.type === 'CERTIFICATE'
                ? 'chứng chỉ'
                : 'thang đo'
          }`}
          description={`Bạn có chắc chắn muốn xóa hoặc ẩn "${showDeleteConfirm.name}" không?`}
          note="Hệ thống sẽ chuyển trạng thái sang không hoạt động để bảo vệ toàn vẹn dữ liệu cho các hồ sơ lịch sử của sinh viên."
          confirmText="Xác nhận"
          isLoading={
            deleteLangMutation.isPending ||
            deleteCertMutation.isPending ||
            deleteSchemeMutation.isPending
          }
          onConfirm={() => {
            if (showDeleteConfirm.type === 'LANGUAGE') {
              deleteLangMutation.mutate(showDeleteConfirm.id);
            } else if (showDeleteConfirm.type === 'CERTIFICATE') {
              deleteCertMutation.mutate(showDeleteConfirm.id);
            } else {
              deleteSchemeMutation.mutate(showDeleteConfirm.id);
            }
          }}
        />
      )}
    </div>
  );
}
