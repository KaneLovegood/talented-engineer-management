'use client';

import React from 'react';

import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { InputAddon, InputGroup, InputGroupInput } from '@/components/ui/input-group';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

interface CriteriaTemplateMetadataCardProps {
  applicableCohort: string;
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
  setDescription: (val: string) => void;
  setMajorCode: (val: string) => void;
  setManagingDepartment: (val: string) => void;
  setName: (val: string) => void;
  setPublicationScope: (val: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR') => void;
  setTemplateKind: (val: 'ADMISSION' | 'PROMOTION' | 'COMPLETION') => void;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}

export function CriteriaTemplateMetadataCard({
  applicableCohort,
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
  setDescription,
  setMajorCode,
  setManagingDepartment,
  setName,
  setPublicationScope,
  setTemplateKind,
  templateKind,
}: CriteriaTemplateMetadataCardProps) {
  const filteredMajors = managingDepartment
    ? majors.filter((m) => !m.facultyCode || m.facultyCode === managingDepartment)
    : majors;

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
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
            <InputAddon>K</InputAddon>
            <InputGroupInput
              required
              value={applicableCohort}
              onChange={(e) => setApplicableCohort(e.target.value)}
              placeholder="21"
              maxLength={4}
              className="h-10 text-sm font-semibold"
            />
          </InputGroup>
        </FormField>

        <FormField
          label="LOẠI ĐÁNH GIÁ"
          required
          helper="Giai đoạn áp dụng: Tuyển đầu vào, Xét lên lớp hoặc Hoàn thành chương trình."
          className="sm:col-span-1 lg:col-span-2"
        >
          <Select
            value={templateKind}
            onChange={(e) =>
              setTemplateKind(e.target.value as 'ADMISSION' | 'PROMOTION' | 'COMPLETION')
            }
            className="h-10 text-sm"
          >
            <option value="ADMISSION">Tuyển đầu vào</option>
            <option value="PROMOTION">Xét chuyển tiếp / Lên lớp</option>
            <option value="COMPLETION">Xét tốt nghiệp / Hoàn thành</option>
          </Select>
        </FormField>

        <FormField
          label="PHẠM VI CÔNG BỐ"
          required
          helper="Phạm vi hiệu lực và quyền sử dụng bộ tiêu chí trên toàn hệ thống."
          className="sm:col-span-1 lg:col-span-2"
        >
          <Select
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

        <FormField label="MÔ TẢ" className="sm:col-span-2 lg:col-span-4">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mô tả mục tiêu, đối tượng áp dụng và lưu ý của bộ tiêu chí..."
            rows={3}
            className="min-h-[80px] text-sm"
          />
        </FormField>
      </div>
    </section>
  );
}
