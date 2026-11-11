'use client';

import { Check, ExternalLink, Pencil, X } from 'lucide-react';
import React from 'react';

import { TableRowsSkeleton } from '@/components/ui/skeleton';

export interface ProposalCandidatesTableProps {
  customNotes: Record<string, string>;
  editingNoteCandidateId: string | null;
  filteredCandidates: any[];
  handleOpenApplicationForm: (id: string, type: 'LETTER' | 'CRITERIA') => void;
  handleSaveNote: (id: string, note: string) => void;
  isPending?: boolean;
  setEditingNoteCandidateId: (id: string | null) => void;
  setTempNoteText: (text: string) => void;
  tempNoteText: string;
}

export function ProposalCandidatesTable({
  customNotes,
  editingNoteCandidateId,
  filteredCandidates,
  handleOpenApplicationForm,
  handleSaveNote,
  isPending,
  setEditingNoteCandidateId,
  setTempNoteText,
  tempNoteText,
}: ProposalCandidatesTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-collapse text-left text-xs">
        <thead className="table-header-brand border-b border-slate-200 bg-slate-100/80 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
          <tr>
            <th className="px-3 py-3 font-mono">MSSV</th>
            <th className="px-4 py-3">Họ và tên</th>
            <th className="px-3 py-3">Lớp</th>
            <th className="px-3 py-3">Ngành</th>
            <th className="px-3 py-3 text-center">Điểm học tập</th>
            <th className="px-3 py-3 text-center">Ngoại ngữ</th>
            <th className="px-3 py-3 text-center">Điểm RL</th>
            <th className="px-3 py-3">Thành tích NCKH</th>
            <th className="px-3 py-3">Ghi chú</th>
            <th className="px-3 py-3 text-center">Tổng điểm</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {isPending ? (
            <TableRowsSkeleton columns={10} rows={5} />
          ) : filteredCandidates.length === 0 ? (
            <tr>
              <td colSpan={10} className="py-12 text-center text-slate-400">
                Chưa có sinh viên nào phù hợp với bộ lọc hiện tại.
              </td>
            </tr>
          ) : (
            filteredCandidates.map((c) => (
              <tr key={c.id} className="transition-colors hover:bg-slate-50/80">
                <td className="px-3 py-3 font-mono font-medium text-slate-900">
                  <button
                    type="button"
                    onClick={() => handleOpenApplicationForm(c.id, 'LETTER')}
                    className="hover:text-accent cursor-pointer font-mono font-medium transition-colors hover:underline"
                    title="Nhấn để xem đơn xét tuyển (Phụ lục 1) của sinh viên"
                  >
                    {c.studentCode}
                  </button>
                </td>
                <td className="px-4 py-3 font-bold text-slate-900">
                  <button
                    type="button"
                    onClick={() => handleOpenApplicationForm(c.id, 'LETTER')}
                    className="hover:text-accent cursor-pointer text-left font-bold transition-colors hover:underline"
                    title="Nhấn để xem đơn xét tuyển (Phụ lục 1) của sinh viên"
                  >
                    {c.name}
                  </button>
                </td>
                <td className="px-3 py-3 text-slate-600">{c.className}</td>
                <td className="px-3 py-3 text-slate-600">{c.major}</td>
                <td className="px-3 py-3 text-center">
                  {c.academicScore !== '—' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                      className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                      title="Xem tiêu chí & minh chứng học tập đã nộp"
                    >
                      <span>{c.academicScore}</span>
                      <ExternalLink className="size-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                    </button>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-center">
                  {c.languageCert !== '—' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                      className="hover:text-accent group inline-flex max-w-[130px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                      title={`Ngoại ngữ: ${c.languageCert} (Xem hồ sơ & minh chứng đã nộp)`}
                    >
                      <span className="truncate">{c.languageCert}</span>
                      <ExternalLink className="size-3 shrink-0 text-slate-400 opacity-60 group-hover:opacity-100" />
                    </button>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-3 text-center">
                  {c.conductScore !== '—' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                      className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                      title="Xem tiêu chí & minh chứng rèn luyện đã nộp"
                    >
                      <span>{c.conductScore}</span>
                      <ExternalLink className="size-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                    </button>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="max-w-[200px] truncate px-3 py-3">
                  {c.researchAchievements !== '—' ? (
                    <button
                      type="button"
                      onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                      className="hover:text-accent group inline-flex max-w-[190px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                      title={`NCKH: ${c.researchAchievements} (Xem hồ sơ & minh chứng đã nộp)`}
                    >
                      <span className="truncate">{c.researchAchievements}</span>
                      <ExternalLink className="size-3 shrink-0 text-slate-400 opacity-60 group-hover:opacity-100" />
                    </button>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-2 text-slate-700">
                  {editingNoteCandidateId === c.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={tempNoteText}
                        onChange={(e) => setTempNoteText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleSaveNote(c.id, tempNoteText);
                          } else if (e.key === 'Escape') {
                            setEditingNoteCandidateId(null);
                          }
                        }}
                        autoFocus
                        className="focus:border-accent w-36 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNote(c.id, tempNoteText)}
                        className="rounded p-0.5 text-emerald-600 hover:bg-emerald-50"
                        title="Lưu ghi chú"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteCandidateId(null)}
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-100"
                        title="Hủy"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="group flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs text-slate-700">
                        {customNotes[c.id] !== undefined ? customNotes[c.id] || '—' : c.note || '—'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteCandidateId(c.id);
                          setTempNoteText(
                            customNotes[c.id] !== undefined ? customNotes[c.id] : c.note || '',
                          );
                        }}
                        className="hover:text-accent rounded p-0.5 text-slate-400 opacity-70 transition-colors group-hover:opacity-100"
                        title="Chỉnh sửa ghi chú"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </div>
                  )}
                </td>
                <td className="text-accent px-3 py-3 text-center font-bold">{c.totalScore}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
