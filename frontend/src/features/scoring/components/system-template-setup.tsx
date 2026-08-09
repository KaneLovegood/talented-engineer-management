"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { createSystemTemplate, scoringErrorMessage } from "@/features/scoring/api/scoring.api";
import type { SystemScoringTemplate } from "@/features/scoring/types/scoring.types";
import { notification } from "@/lib/notification";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

export function SystemTemplateSetup({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (template: SystemScoringTemplate) => void;
}) {
  const [templateKind, setTemplateKind] = useState<SystemScoringTemplate["templateKind"]>("ADMISSION");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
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
      notification.success("Đã tạo mẫu hệ thống ở trạng thái bản nháp.");
      onCreated(template);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 pt-24 text-[#191c1e] lg:pl-16 lg:pb-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <form onSubmit={submit} className="rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">THƯ VIỆN HỆ THỐNG</p>
          <h1 className="mt-1 text-2xl font-bold">Tạo bộ tiêu chí mẫu</h1>
          <p className="mt-2 text-sm text-[#434651]">
            Mẫu được tạo dưới dạng bản nháp. Cấu hình tiêu chí và công bố phiên bản để người dùng khác có thể tham khảo.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="mb-1.5 block text-[12px] font-semibold">LOẠI MẪU <span className="text-[#ba1a1a]">*</span></span>
              <select value={templateKind} onChange={(event) => setTemplateKind(event.target.value as SystemScoringTemplate["templateKind"])} className={fieldClass}>
                <option value="ADMISSION">Xét tuyển đầu vào</option>
                <option value="PROMOTION">Xét tuyển chuyển tiếp</option>
                <option value="COMPLETION">Xét hoàn thành</option>
              </select>
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1.5 block text-[12px] font-semibold">TÊN MẪU <span className="text-[#ba1a1a]">*</span></span>
              <input required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1.5 block text-[12px] font-semibold">MÔ TẢ <span className="text-[#ba1a1a]">*</span></span>
              <textarea required rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className={`${fieldClass} h-auto py-2`} />
            </label>
          </div>

          {error ? <p role="alert" className="mt-4 text-sm text-[#ba1a1a]">{error}</p> : null}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={isSaving} onClick={onCancel}>Hủy</Button>
            <Button type="submit" disabled={isSaving} className="bg-[#002b6b] text-white hover:bg-[#1a428a]">
              {isSaving ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Plus aria-hidden="true" />}
              Tạo mẫu hệ thống
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
