'use client';

import { BookOpen, Edit2, Eye, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { notification as toast } from '@/lib/notification';

import {
  type AssistantKnowledgeDocument,
  DEFAULT_SYSTEM_CONFIG,
} from '../../types/system-config.types';
import { MarkdownViewer } from '../markdown-viewer';

interface AssistantKnowledgeTabProps {
  documents: AssistantKnowledgeDocument[];
  onChange: (documents: AssistantKnowledgeDocument[]) => void;
}

const AUDIENCE_LABELS: Record<'STUDENT' | 'STAFF' | 'BOTH', string> = {
  BOTH: 'Tất cả (Sinh viên & Giảng viên)',
  STAFF: 'Cán bộ & Giảng viên',
  STUDENT: 'Sinh viên',
};

function estimateChunkCount(content: string): number {
  const headings = content.match(/^#{2,3}\s+/gm)?.length ?? 0;
  return Math.max(1, headings);
}

export function AssistantKnowledgeTab({ documents = [], onChange }: AssistantKnowledgeTabProps) {
  const [editingDoc, setEditingDoc] = useState<AssistantKnowledgeDocument | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<AssistantKnowledgeDocument | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [filterAudience, setFilterAudience] = useState<string>('ALL');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportMarkdown = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    if (file.size > 200 * 1024) {
      toast.error('Tệp tri thức tối đa 200 KB.');
      return;
    }
    try {
      const rawText = (await file.text()).trim();
      if (!rawText) {
        toast.error('Tệp tải lên đang trống.');
        return;
      }
      const h1Match = /^#\s+(.+)$/m.exec(rawText);
      const fallbackTitle = file.name
        .replace(/\.(md|markdown|txt)$/i, '')
        .replaceAll(/[-_]+/g, ' ');
      const title = (h1Match?.[1]?.trim() || fallbackTitle).slice(0, 200);
      const content = rawText.slice(0, 24_000);
      const lowerName = file.name.toLowerCase();
      const audience: 'STUDENT' | 'STAFF' | 'BOTH' =
        lowerName.includes('sinh-vien') || lowerName.includes('student')
          ? 'STUDENT'
          : lowerName.includes('giang-vien') ||
              lowerName.includes('can-bo') ||
              lowerName.includes('staff')
            ? 'STAFF'
            : 'BOTH';

      setEditingDoc({
        audience,
        category: 'Tài liệu nhập (.md)',
        content,
        id: `doc-import-${Date.now()}`,
        isActive: true,
        title,
        updatedAt: new Date().toISOString(),
      });
      setIsCreating(true);
      toast.success('Đã nạp nội dung tệp. Kiểm tra và bấm "Thêm vào kho" để lưu.');
    } catch {
      toast.error('Không thể đọc nội dung tệp Markdown.');
    }
  };

  const filteredDocs = documents.filter((doc) => {
    if (filterAudience === 'ALL') {
      return true;
    }
    return doc.audience === filterAudience || doc.audience === 'BOTH';
  });

  const handleToggleActive = (id: string) => {
    onChange(
      documents.map((d) =>
        d.id === id ? { ...d, isActive: !d.isActive, updatedAt: new Date().toISOString() } : d,
      ),
    );
  };

  const confirmDelete = (id: string) => {
    onChange(documents.filter((d) => d.id !== id));
    if (editingDoc?.id === id) {
      setEditingDoc(null);
    }
    if (previewDoc?.id === id) {
      setPreviewDoc(null);
    }
    setDeletingId(null);
  };

  const handleSaveDoc = (doc: AssistantKnowledgeDocument) => {
    const exists = documents.some((d) => d.id === doc.id);
    if (exists) {
      onChange(documents.map((d) => (d.id === doc.id ? doc : d)));
    } else {
      onChange([doc, ...documents]);
    }
    setEditingDoc(null);
    setIsCreating(false);
  };

  const startCreate = () => {
    setEditingDoc({
      audience: 'BOTH',
      category: 'Quy chế & Nghiệp vụ',
      content: '',
      id: `doc-${Date.now()}`,
      isActive: true,
      title: '',
      updatedAt: new Date().toISOString(),
    });
    setIsCreating(true);
  };

  const defaultDocs = DEFAULT_SYSTEM_CONFIG.assistantConfig?.knowledgeDocuments ?? [];
  const missingDefaultDocs = defaultDocs.filter((def) => !documents.some((d) => d.id === def.id));

  const handleLoadFullTrainingPack = () => {
    const defaultById = new Map(defaultDocs.map((d) => [d.id, d]));
    const updatedExisting = documents.map((d) => defaultById.get(d.id) ?? d);
    const merged = [...updatedExisting, ...missingDefaultDocs];
    onChange(merged);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner and Actions */}
      <div className="border-line bg-surface flex flex-col gap-4 rounded-2xl border p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="text-accent size-5" />
            <h3 className="text-fg text-sm font-semibold">Kho tài liệu tri thức & Dữ liệu động</h3>
          </div>
          <p className="text-fg-muted text-xs">
            Các nội dung dưới đây được Trợ lý ảo tra cứu và đối chiếu theo thời gian thực để trả lời
            người dùng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={(e) => void handleImportMarkdown(e)}
            className="hidden"
          />
          <Button
            type="button"
            variant="drive-outline"
            size="sm"
            shape="pill"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-1.5 size-3.5" />
            Nhập tệp .md
          </Button>
          <Button
            type="button"
            variant="drive-outline"
            size="sm"
            shape="pill"
            onClick={handleLoadFullTrainingPack}
          >
            <Sparkles className="mr-1.5 size-3.5" />
            {missingDefaultDocs.length > 0
              ? `Nạp bộ tài liệu chuẩn (+${missingDefaultDocs.length})`
              : 'Đồng bộ bộ tài liệu chuẩn'}
          </Button>
          <Button type="button" variant="default" size="sm" shape="pill" onClick={startCreate}>
            <Plus className="mr-1.5 size-4" />
            Thêm tài liệu tri thức
          </Button>
        </div>
      </div>

      {/* Editor Modal / Drawer */}
      {(isCreating || editingDoc) && (
        <div className="border-line bg-surface space-y-4 rounded-2xl border p-5 shadow-sm">
          <h4 className="text-fg text-sm font-bold">
            {isCreating ? 'Thêm mới tài liệu tri thức' : 'Chỉnh sửa tài liệu tri thức'}
          </h4>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-fg text-xs font-medium">Tiêu đề tài liệu</label>
              <input
                type="text"
                value={editingDoc?.title || ''}
                onChange={(e) =>
                  setEditingDoc((prev) => (prev ? { ...prev, title: e.target.value } : null))
                }
                placeholder="VD: Hướng dẫn quy trình xét tuyển bổ sung đợt 2"
                className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9.5 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2"
              />
            </div>

            <div className="space-y-1">
              <label className="text-fg text-xs font-medium">Danh mục</label>
              <input
                type="text"
                value={editingDoc?.category || ''}
                onChange={(e) =>
                  setEditingDoc((prev) => (prev ? { ...prev, category: e.target.value } : null))
                }
                placeholder="VD: Tuyển sinh, Quy chế, Lớp học..."
                className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9.5 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-fg text-xs font-medium">Đối tượng áp dụng</label>
              <select
                value={editingDoc?.audience || 'BOTH'}
                onChange={(e) =>
                  setEditingDoc((prev) =>
                    prev
                      ? { ...prev, audience: e.target.value as 'STUDENT' | 'STAFF' | 'BOTH' }
                      : null,
                  )
                }
                className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 h-9.5 w-full rounded-xl border px-3 text-xs outline-none focus:ring-2"
              >
                <option value="BOTH">{AUDIENCE_LABELS.BOTH}</option>
                <option value="STUDENT">{AUDIENCE_LABELS.STUDENT}</option>
                <option value="STAFF">{AUDIENCE_LABELS.STAFF}</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-5">
              <label className="relative inline-flex cursor-pointer items-center">
                <input
                  type="checkbox"
                  checked={editingDoc?.isActive ?? true}
                  onChange={(e) =>
                    setEditingDoc((prev) => (prev ? { ...prev, isActive: e.target.checked } : null))
                  }
                  className="peer sr-only"
                />
                <div className="peer bg-surface-3 peer-checked:bg-accent h-6 w-11 rounded-full after:absolute after:top-[2px] after:left-[2px] after:size-5 after:rounded-full after:bg-white after:transition-all peer-checked:after:translate-x-full" />
              </label>
              <span className="text-fg text-xs font-medium">Kích hoạt tài liệu</span>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-fg text-xs font-medium">
              Nội dung tri thức (Hỗ trợ Markdown)
            </label>
            <textarea
              rows={8}
              value={editingDoc?.content || ''}
              onChange={(e) =>
                setEditingDoc((prev) => (prev ? { ...prev, content: e.target.value } : null))
              }
              placeholder="Nhập nội dung quy định, các bước thực hiện, mốc thời gian hoặc lưu ý quan trọng để Trợ lý ảo đọc..."
              className="border-line bg-surface text-fg focus:border-accent focus:ring-accent/20 w-full resize-y rounded-xl border p-3 font-mono text-xs leading-relaxed outline-none focus:ring-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingDoc(null);
                setIsCreating(false);
              }}
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={!editingDoc?.title.trim() || !editingDoc?.content.trim()}
              onClick={() => {
                if (editingDoc) {
                  handleSaveDoc({
                    ...editingDoc,
                    updatedAt: new Date().toISOString(),
                  });
                }
              }}
            >
              {isCreating ? 'Thêm vào kho' : 'Cập nhật tài liệu'}
            </Button>
          </div>
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-fg-subtle text-xs">Lọc đối tượng:</span>
          {(['ALL', 'STUDENT', 'STAFF', 'BOTH'] as const).map((aud) => (
            <button
              key={aud}
              type="button"
              onClick={() => setFilterAudience(aud)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                filterAudience === aud
                  ? 'bg-accent text-white'
                  : 'bg-surface-2 text-fg-muted hover:bg-surface-3'
              }`}
            >
              {aud === 'ALL'
                ? 'Tất cả'
                : aud === 'STUDENT'
                  ? 'Sinh viên'
                  : aud === 'STAFF'
                    ? 'Giảng viên'
                    : 'Cả hai'}
            </button>
          ))}
        </div>
        <span className="text-fg-subtle text-xs">Tổng số: {filteredDocs.length} tài liệu</span>
      </div>

      {/* Documents List */}
      <div className="grid grid-cols-1 gap-3.5">
        {filteredDocs.length === 0 ? (
          <div className="border-line bg-surface rounded-2xl border p-8 text-center">
            <p className="text-fg-muted text-xs">
              Chưa có tài liệu tri thức nào trong danh mục này.
            </p>
          </div>
        ) : (
          filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className={`border-line bg-surface rounded-2xl border p-4 shadow-xs transition-all ${
                !doc.isActive ? 'opacity-65' : ''
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-block size-2 rounded-full ${
                        doc.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    <h4 className="text-fg truncate text-sm font-bold">{doc.title}</h4>
                    <span className="bg-surface-2 border-line text-fg-muted rounded-full border px-2 py-0.5 text-[10px] font-semibold">
                      {doc.category}
                    </span>
                    <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[10px] font-semibold">
                      {AUDIENCE_LABELS[doc.audience]}
                    </span>
                    <span className="bg-surface-2 text-fg-subtle rounded-full px-2 py-0.5 text-[10px] font-medium">
                      ~{estimateChunkCount(doc.content)} đoạn tri thức
                    </span>
                  </div>
                  <p className="text-fg-muted line-clamp-2 text-xs leading-relaxed">
                    {doc.content}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
                  <SimpleTooltip content="Xem trước nội dung">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => setPreviewDoc(doc)}
                    >
                      <Eye className="size-4" />
                    </Button>
                  </SimpleTooltip>

                  <SimpleTooltip content="Chỉnh sửa tài liệu">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      onClick={() => {
                        setEditingDoc(doc);
                        setIsCreating(false);
                      }}
                    >
                      <Edit2 className="size-4" />
                    </Button>
                  </SimpleTooltip>

                  <SimpleTooltip content={doc.isActive ? 'Tạm dừng tra cứu' : 'Kích hoạt tra cứu'}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => handleToggleActive(doc.id)}
                      className="text-xs"
                    >
                      {doc.isActive ? 'Đang bật' : 'Đã tắt'}
                    </Button>
                  </SimpleTooltip>

                  <SimpleTooltip content="Xóa tài liệu">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-rose-500 hover:text-rose-600"
                      onClick={() => setDeletingId(doc.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </SimpleTooltip>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="border-line bg-surface max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-line flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="text-fg text-base font-bold">{previewDoc.title}</h3>
                <span className="text-fg-subtle text-xs">
                  {previewDoc.category} • {AUDIENCE_LABELS[previewDoc.audience]}
                </span>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setPreviewDoc(null)}>
                Đóng
              </Button>
            </div>
            <div className="pt-4">
              <MarkdownViewer content={previewDoc.content} />
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Modal for Delete */}
      {deletingId && (
        <div
          className="bg-fg/30 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[1px]"
          onClick={() => setDeletingId(null)}
        >
          <div
            className="border-line bg-surface w-full max-w-sm rounded-2xl border p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-fg text-sm font-bold">Xác nhận xóa tài liệu</h4>
            <p className="text-fg-muted mt-2 text-xs">
              Bạn có chắc chắn muốn xóa tài liệu tri thức này không? Thao tác này sẽ xóa nội dung
              khỏi bộ nhớ tra cứu của Trợ lý ảo.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" size="xs" onClick={() => setDeletingId(null)}>
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="xs"
                onClick={() => confirmDelete(deletingId)}
              >
                Xác nhận xóa
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
