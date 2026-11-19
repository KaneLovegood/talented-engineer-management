'use client';

import { Plus, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

export interface BuilderCriterion {
  id: string;
  name: string;
  description: string;
  maxScore: string;
  scoringMethod?: 'TIERS' | 'LINEAR' | 'MATRIX';
}

interface CriteriaTemplateFormProps {
  applicableCohort: string;
  criteria: BuilderCriterion[];
  description: string;
  faculties: Array<{ code: string; name: string }>;
  isReadOnlyFaculty: boolean;
  isReadOnlyMajor: boolean;
  isReadOnlyScope: boolean;
  majorCode: string;
  majors: Array<{ code: string; facultyCode?: string; name: string }>;
  managingDepartment: string;
  name: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  setApplicableCohort: (val: string) => void;
  setCriteria: React.Dispatch<React.SetStateAction<BuilderCriterion[]>>;
  setDescription: (val: string) => void;
  setMajorCode: (val: string) => void;
  setManagingDepartment: (val: string) => void;
  setName: (val: string) => void;
  setPublicationScope: (val: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR') => void;
  setTemplateKind: (val: 'ADMISSION' | 'PROMOTION' | 'COMPLETION') => void;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}

function makeId() {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function CriteriaTemplateForm({
  applicableCohort,
  criteria,
  description,
  faculties,
  isReadOnlyFaculty,
  isReadOnlyMajor,
  isReadOnlyScope,
  majorCode,
  majors,
  managingDepartment,
  name,
  publicationScope,
  setApplicableCohort,
  setCriteria,
  setDescription,
  setMajorCode,
  setManagingDepartment,
  setName,
  setPublicationScope,
  setTemplateKind,
  templateKind,
}: CriteriaTemplateFormProps) {
  const filteredMajors = managingDepartment
    ? majors.filter((m) => !m.facultyCode || m.facultyCode === managingDepartment)
    : majors;

  return (
    <div className="space-y-6">
      {/* KHUNG 1: THIẾT LẬP THÔNG TIN BỘ TIÊU CHÍ (Chuẩn Hình 3 / RuleSetSetup) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
          {/* Hàng 1: Tên bộ tiêu chí (Full width) */}
          <FormField label="TÊN BỘ TIÊU CHÍ" required className="sm:col-span-2 lg:col-span-4">
            <Input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Bộ tiêu chí Tuyển đầu vào - KSTN KTPM K21"
              className="h-10 text-sm font-semibold"
            />
          </FormField>

          {/* Hàng 2: Phạm vi quản lý (Khoa 2 cols, Ngành 1 col, Khóa 1 col) */}
          <FormField label="KHOA / ĐƠN VỊ QUẢN LÝ" required className="sm:col-span-2 lg:col-span-2">
            <Select
              required
              disabled={isReadOnlyFaculty}
              value={managingDepartment}
              onChange={(e) => {
                setManagingDepartment(e.target.value);
                const firstMajor = majors.find((m) => m.facultyCode === e.target.value);
                if (firstMajor && !isReadOnlyMajor) {
                  setMajorCode(firstMajor.code);
                }
              }}
              className={`h-10 text-sm ${
                isReadOnlyFaculty
                  ? 'pointer-events-none cursor-default border-slate-200 bg-slate-50 text-slate-800'
                  : ''
              }`}
            >
              <option value="">-- Chọn khoa / đơn vị quản lý --</option>
              {faculties.map((f) => {
                const cleanName = f.name.replace(/^Khoa\s+/i, '');
                return (
                  <option key={f.code} value={f.code}>
                    Khoa {cleanName} ({f.code})
                  </option>
                );
              })}
            </Select>
          </FormField>

          <FormField label="NGÀNH ÁP DỤNG" required className="sm:col-span-1 lg:col-span-1">
            <Select
              required
              disabled={isReadOnlyMajor || filteredMajors.length === 0}
              value={majorCode}
              onChange={(e) => setMajorCode(e.target.value)}
              className={`h-10 text-sm ${
                isReadOnlyMajor
                  ? 'pointer-events-none cursor-default border-slate-200 bg-slate-50 text-slate-800'
                  : ''
              }`}
            >
              {filteredMajors.length === 0 ? (
                <option value="">Không có ngành</option>
              ) : (
                filteredMajors.map((m) => {
                  const cleanName = m.name.replace(/^Ngành\s+/i, '');
                  return (
                    <option key={m.code} value={m.code}>
                      Ngành {cleanName} ({m.code})
                    </option>
                  );
                })
              )}
            </Select>
          </FormField>

          <FormField label="KHÓA ÁP DỤNG" required className="sm:col-span-1 lg:col-span-1">
            <InputGroup>
              <InputAddon className="text-sm font-semibold">K</InputAddon>
              <InputGroupInput
                required
                type="number"
                min={1}
                value={applicableCohort}
                onChange={(e) => setApplicableCohort(e.target.value)}
                placeholder="21"
                aria-label="Số khóa áp dụng"
                className="h-10 text-sm font-semibold"
              />
            </InputGroup>
          </FormField>

          {/* Hàng 3: Cấu hình đánh giá (Loại 2 cols, Phạm vi 2 cols) */}
          <FormField
            label="LOẠI ĐÁNH GIÁ"
            required
            helper="Giai đoạn áp dụng: Tuyển đầu vào, Xét lên lớp hoặc Hoàn thành chương trình."
            className="sm:col-span-1 lg:col-span-2"
          >
            <Select
              required
              value={templateKind}
              onChange={(e) =>
                setTemplateKind(e.target.value as 'ADMISSION' | 'PROMOTION' | 'COMPLETION')
              }
              className="h-10 text-sm"
            >
              <option value="ADMISSION">Tuyển đầu vào</option>
              <option value="PROMOTION">Xét lên lớp</option>
              <option value="COMPLETION">Hoàn thành chương trình</option>
            </Select>
          </FormField>

          <FormField
            label="PHẠM VI CÔNG BỐ"
            required
            helper="Phạm vi hiệu lực và quyền sử dụng bộ tiêu chí trên toàn hệ thống."
            className="sm:col-span-1 lg:col-span-2"
          >
            <Select
              required
              disabled={isReadOnlyScope}
              value={publicationScope}
              onChange={(e) =>
                setPublicationScope(e.target.value as 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR')
              }
              className={`h-10 text-sm ${
                isReadOnlyScope
                  ? 'pointer-events-none cursor-default border-slate-200 bg-slate-50 text-slate-800'
                  : ''
              }`}
            >
              <option value="DEPARTMENT">Cấp Khoa / Viện</option>
              <option value="SECTOR">Cấp Ngành</option>
              <option value="SCHOOL_WIDE">Toàn trường</option>
            </Select>
          </FormField>

          {/* Hàng 4: Mô tả chi tiết (Full width) */}
          <FormField label="MÔ TẢ" className="sm:col-span-2 lg:col-span-4">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả mục tiêu, đối tượng áp dụng và lưu ý của bộ tiêu chí..."
              rows={4}
              className="min-h-[100px] text-sm"
            />
          </FormField>
        </div>
      </section>

      {/* KHUNG 2: DANH SÁCH TIÊU CHÍ VÀ THANG ĐIỂM */}
      <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Danh sách tiêu chí đánh giá</h2>
            <p className="text-xs text-slate-500">
              Cấu hình các tiêu chí xét tuyển, thang điểm và phương pháp đánh giá cho bộ mẫu.
            </p>
          </div>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={() =>
              setCriteria((items) => [
                ...items,
                {
                  id: makeId(),
                  name: '',
                  description: '',
                  maxScore: '10',
                  scoringMethod: 'TIERS',
                },
              ])
            }
          >
            <Plus className="mr-1 size-4" /> Thêm tiêu chí
          </Button>
        </div>

        {criteria.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center">
            <p className="text-sm font-medium text-slate-600">Chưa có tiêu chí nào trong mẫu.</p>
            <p className="mt-1 text-xs text-slate-400">
              Bấm &ldquo;+ Thêm tiêu chí&rdquo; ở trên để thiết lập các tiêu chí chuẩn.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {criteria.map((item, index) => (
              <div
                key={item.id}
                className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition-colors hover:border-slate-300 sm:grid-cols-[1fr_1fr_130px_130px_auto] sm:items-center"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 uppercase">
                    Tiêu chí {index + 1} *
                  </label>
                  <input
                    required
                    placeholder="Tên tiêu chí (ví dụ: GPA tích lũy)"
                    value={item.name}
                    onChange={(e) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id ? { ...entry, name: e.target.value } : entry,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 uppercase">
                    Mô tả / Hướng dẫn
                  </label>
                  <input
                    placeholder="Mô tả tiêu chuẩn đạt"
                    value={item.description}
                    onChange={(e) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id ? { ...entry, description: e.target.value } : entry,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 uppercase">
                    Phương pháp
                  </label>
                  <select
                    value={item.scoringMethod ?? 'TIERS'}
                    onChange={(e) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id
                            ? {
                                ...entry,
                                scoringMethod: e.target.value as 'TIERS' | 'LINEAR' | 'MATRIX',
                              }
                            : entry,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
                  >
                    <option value="TIERS">Thang bậc</option>
                    <option value="LINEAR">Tuyến tính</option>
                    <option value="MATRIX">Ma trận</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 uppercase">
                    Điểm tối đa
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={item.maxScore}
                    onChange={(e) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id ? { ...entry, maxScore: e.target.value } : entry,
                        ),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-right text-xs font-bold text-slate-800"
                  />
                </div>

                <div className="flex sm:justify-center sm:pt-4">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setCriteria((items) => items.filter((entry) => entry.id !== item.id))
                    }
                    title="Xóa tiêu chí này"
                    className="size-8 cursor-pointer rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
