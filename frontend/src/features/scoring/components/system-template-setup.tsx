'use client';

import { LoaderCircle, Plus } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { createSystemTemplate, scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import type { SystemScoringTemplate } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

export function SystemTemplateSetup({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (template: SystemScoringTemplate) => void;
}) {
  const [templateKind, setTemplateKind] =
    useState<SystemScoringTemplate['templateKind']>('ADMISSION');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const template = await createSystemTemplate({
        templateKind,
        name,
        description,
      });
      notification.success('Đã tạo mẫu hệ thống ở trạng thái bản nháp.');
      onCreated(template);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <form
          onSubmit={submit}
          className="rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
        >
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
            THƯ VIỆN HỆ THỐNG
          </p>
          <h1 className="mt-1 text-2xl font-bold">Tạo bộ tiêu chí mẫu</h1>
          <p className="mt-2 text-sm text-[#434651]">
            Mẫu được tạo dưới dạng bản nháp. Cấu hình tiêu chí và công bố phiên bản để người dùng
            khác có thể tham khảo.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <FormField label="LOẠI MẪU" required className="sm:col-span-2">
              <Select
                value={templateKind}
                onChange={(event) =>
                  setTemplateKind(event.target.value as SystemScoringTemplate['templateKind'])
                }
              >
                <option value="ADMISSION">Xét tuyển đầu vào</option>
                <option value="PROMOTION">Xét học tiếp</option>
                <option value="COMPLETION">Xét hoàn thành</option>
              </Select>
            </FormField>
            <FormField label="TÊN MẪU" required className="sm:col-span-2">
              <Input required value={name} onChange={(event) => setName(event.target.value)} />
            </FormField>
            <FormField label="MÔ TẢ" className="sm:col-span-2">
              <Textarea
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </FormField>
          </div>

          {error ? (
            <p role="alert" className="mt-4 text-sm text-[#ba1a1a]">
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={isSaving} onClick={onCancel}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {isSaving ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Plus aria-hidden="true" />
              )}
              Tạo mẫu hệ thống
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
