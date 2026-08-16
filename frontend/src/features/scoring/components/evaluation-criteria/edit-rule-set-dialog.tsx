'use client';

import { LoaderCircle, Pencil, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { SelectionCard } from '@/components/ui/selection-card';
import { Textarea } from '@/components/ui/textarea';
import { updateRuleSet } from '@/features/scoring/api/scoring.api';
import type { PublicationScope, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export function EditRuleSetDialog({
  ruleSet,
  onClose,
  onUpdated,
}: {
  ruleSet: ScoringRuleSet;
  onClose: () => void;
  onUpdated: (updated: ScoringRuleSet) => void;
}) {
  const [name, setName] = useState(ruleSet.name);
  const [description, setDescription] = useState(ruleSet.description || '');
  const [authorName, setAuthorName] = useState(ruleSet.authorName || '');
  const [authorRole, setAuthorRole] = useState(ruleSet.authorRole || '');
  const [publicationScope, setPublicationScope] = useState<PublicationScope>(
    ruleSet.publicationScope || 'DEPARTMENT',
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError('Tên bộ tiêu chí không được để trống.');
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      const updated = await updateRuleSet(ruleSet.id, {
        name: name.trim(),
        description: description.trim(),
        authorName: authorName.trim(),
        authorRole: authorRole.trim(),
        publicationScope,
      });
      notification.success('Đã cập nhật thông tin bộ tiêu chí.');
      onUpdated(updated);
      onClose();
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-rule-set-title"
      className="fixed inset-0 z-50 grid place-items-center bg-[#191c1e]/45 p-4 overflow-y-auto"
    >
      <section className="w-full max-w-xl rounded-xl bg-white p-6 shadow-[0_16px_40px_rgba(0,0,0,0.2)] my-8">
        <div className="flex items-center justify-between border-b border-[#c4c6d2]/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b]">
              <Pencil aria-hidden="true" className="size-4" />
            </span>
            <h2 id="edit-rule-set-title" className="text-lg font-bold text-[#191c1e]">
              Chỉnh sửa thông tin bộ tiêu chí
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-[#5d5f68] hover:bg-[#f2f4f7] hover:text-[#191c1e]"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <FormField label="TÊN BỘ TIÊU CHÍ" required>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bộ tiêu chí cho KSTN K18"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="TÁC GIẢ (HỌ VÀ TÊN)" helper="Họ và tên người biên soạn / phụ trách.">
              <Input
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Ví dụ: TS. Nguyễn Văn A"
              />
            </FormField>

            <FormField label="CHỨC VỤ" helper="Chức vụ hoặc vai trò của tác giả.">
              <Input
                value={authorRole}
                onChange={(e) => setAuthorRole(e.target.value)}
                placeholder="Ví dụ: Chủ nhiệm ngành Kỹ thuật Phần mềm"
              />
            </FormField>
          </div>

          <div>
            <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
              PHẠM VI CÔNG BỐ
            </span>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <SelectionCard
                type="radio"
                name="publicationScope"
                value="SECTOR"
                checked={publicationScope === 'SECTOR'}
                onCheckedChange={() => setPublicationScope('SECTOR')}
                title="Cấp Ngành"
                description="Nội bộ ngành."
              />
              <SelectionCard
                type="radio"
                name="publicationScope"
                value="DEPARTMENT"
                checked={publicationScope === 'DEPARTMENT'}
                onCheckedChange={() => setPublicationScope('DEPARTMENT')}
                title="Cấp Khoa"
                description="Thuộc Khoa này."
              />
              <SelectionCard
                type="radio"
                name="publicationScope"
                value="SCHOOL_WIDE"
                checked={publicationScope === 'SCHOOL_WIDE'}
                onCheckedChange={() => setPublicationScope('SCHOOL_WIDE')}
                title="Toàn trường"
                description="Tất cả các Khoa."
              />
            </div>
          </div>

          <FormField label="MÔ TẢ">
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Nhập mô tả bộ tiêu chí..."
            />
          </FormField>

          {error ? (
            <p role="alert" className="text-sm text-[#ba1a1a]">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" disabled={isSaving} onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {isSaving ? <LoaderCircle className="size-4 animate-spin mr-1.5" /> : null}
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
