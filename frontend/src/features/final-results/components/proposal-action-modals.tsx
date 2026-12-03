'use client';

import { FileCheck, Send, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ProposalModalPortal } from '@/features/final-results/components/return-proposal-result-modal';

interface SubmitProposalModalProps {
  candidateCount: number;
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function SubmitProposalModal({
  isOpen,
  isPending,
  candidateCount,
  onClose,
  onSubmit,
}: SubmitProposalModalProps) {
  const [notes, setNotes] = useState('');

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <div className="w-full rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <Send className="text-accent size-5" />
            <h3 className="text-base font-bold text-slate-900">Trình Dự thảo DS Trúng tuyển</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/80 p-3.5 text-xs text-blue-900">
            <p className="font-semibold">Quy định Điều 10 - Khoản 1:</p>
            <p className="mt-1">
              Đơn vị đào tạo dự thảo Danh sách sinh viên trúng tuyển chương trình Kỹ sư/Cử nhân tài
              năng; trình Ban Giám hiệu (thông qua Phòng Đào tạo) xem xét, phê duyệt.
            </p>
          </div>

          <div className="text-sm text-slate-700">
            Số lượng sinh viên trong dự thảo đề xuất:{' '}
            <strong className="text-slate-900">{candidateCount} sinh viên</strong>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
              Ý kiến / Giải trình của Đơn vị đào tạo (tùy chọn)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập ghi chú hoặc ý kiến gửi đến Phòng Đào tạo..."
              rows={3}
              className="focus:border-accent w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button
            size="sm"
            onClick={() => onSubmit(notes)}
            disabled={isPending}
            className="bg-accent hover:bg-accent-strong font-semibold text-white"
          >
            {isPending ? 'Đang gửi...' : 'Gửi Phòng Đào tạo thẩm định'}
          </Button>
        </div>
      </div>
    </ProposalModalPortal>
  );
}

interface ForwardProposalModalProps {
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function ForwardProposalModal({
  isOpen,
  isPending,
  onClose,
  onSubmit,
}: ForwardProposalModalProps) {
  const [notes, setNotes] = useState(
    'Phòng Đào tạo đã thẩm định danh sách, các tiêu chí và chỉ tiêu phù hợp quy chế.',
  );

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <div className="w-full rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <FileCheck className="size-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              Phòng Đào tạo Thẩm định & Trình Ban Giám hiệu
            </h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-900">
            Xác nhận kết quả thẩm định danh sách trúng tuyển từ Khoa/Viện và kính trình Ban Giám
            hiệu xem xét, phê duyệt.
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
              Ý kiến thẩm định của Phòng Đào tạo
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập ý kiến thẩm định..."
              rows={3}
              className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button
            size="sm"
            onClick={() => onSubmit(notes)}
            disabled={isPending}
            className="bg-indigo-600 font-semibold text-white hover:bg-indigo-700"
          >
            {isPending ? 'Đang trình...' : 'Trình Ban Giám hiệu phê duyệt'}
          </Button>
        </div>
      </div>
    </ProposalModalPortal>
  );
}

interface RectorDecisionModalProps {
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (input: {
    action: 'APPROVE' | 'REJECT';
    decisionDate?: string;
    decisionNo?: string;
    notes?: string;
    signerName?: string;
  }) => void;
}

export function RectorDecisionModal({
  isOpen,
  isPending,
  onClose,
  onSubmit,
}: RectorDecisionModalProps) {
  const [action, setAction] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [decisionNo, setDecisionNo] = useState('242/QĐ-ĐHCN');
  const [decisionDate, setDecisionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [signerName, setSignerName] = useState('TS. Phan Hồng Hải - Hiệu trưởng');
  const [notes, setNotes] = useState(
    'Đồng ý phê duyệt danh sách sinh viên trúng tuyển như dự thảo đề xuất.',
  );

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal
      isOpen={isOpen}
      disabled={isPending}
      maxWidthClassName="max-w-xl"
      onClose={onClose}
    >
      <div className="w-full rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            {action === 'APPROVE' ? (
              <ShieldCheck className="size-6 text-emerald-600" />
            ) : (
              <ShieldAlert className="size-6 text-rose-600" />
            )}
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Ban Giám hiệu Xem xét & Phê duyệt Danh sách
              </h3>
              <p className="text-xs text-slate-500">
                Thẩm quyền phê duyệt cấp cao nhất theo Điều 10
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAction('APPROVE')}
              className={`flex-1 rounded-lg border px-3 py-2.5 text-xs font-bold transition-all ${
                action === 'APPROVE'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              ✓ Phê duyệt danh sách trúng tuyển
            </button>
            <button
              type="button"
              onClick={() => setAction('REJECT')}
              className={`flex-1 rounded-lg border px-3 py-2.5 text-xs font-bold transition-all ${
                action === 'REJECT'
                  ? 'border-rose-600 bg-rose-50 text-rose-800 ring-2 ring-rose-500/20'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              ✕ Yêu cầu điều chỉnh lại danh sách
            </button>
          </div>

          {action === 'APPROVE' ? (
            <div className="space-y-3.5 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
                    Số Quyết định <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={decisionNo}
                    onChange={(e) => setDecisionNo(e.target.value)}
                    placeholder="vd: 242/QĐ-ĐHCN"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
                    Ngày ký Quyết định
                  </label>
                  <input
                    type="date"
                    value={decisionDate}
                    onChange={(e) => setDecisionDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
                  Người ký quyết định
                </label>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="TS. Phan Hồng Hải - Hiệu trưởng"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
                  Ý kiến chỉ đạo / Ghi chú
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-rose-100 bg-rose-50/40 p-4">
              <label className="block text-xs font-semibold text-rose-900 uppercase">
                Lý do yêu cầu điều chỉnh / Chỉ đạo của Ban Giám hiệu{' '}
                <span className="text-rose-600">*</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nhập lý do hoặc chỉ đạo yêu cầu rà soát lại..."
                rows={3}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-900 outline-none focus:border-rose-600"
              />
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button
            size="sm"
            onClick={() =>
              onSubmit({
                action,
                decisionDate: action === 'APPROVE' ? decisionDate : undefined,
                decisionNo: action === 'APPROVE' ? decisionNo : undefined,
                notes,
                signerName: action === 'APPROVE' ? signerName : undefined,
              })
            }
            disabled={
              isPending ||
              (action === 'APPROVE' && !decisionNo.trim()) ||
              (action === 'REJECT' && !notes.trim())
            }
            className={`font-semibold text-white ${
              action === 'APPROVE'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {isPending
              ? 'Đang xử lý...'
              : action === 'APPROVE'
                ? 'Xác nhận Phê duyệt'
                : 'Gửi yêu cầu điều chỉnh'}
          </Button>
        </div>
      </div>
    </ProposalModalPortal>
  );
}

export interface RejectProposalModalProps {
  isOpen: boolean;
  isPending: boolean;
  roleName?: string;
  onClose: () => void;
  onSubmit: (notes: string) => void;
}

export function RejectProposalModal({
  isOpen,
  isPending,
  roleName = 'Phòng Đào tạo',
  onClose,
  onSubmit,
}: RejectProposalModalProps) {
  const [notes, setNotes] = useState('');

  if (!isOpen) {
    return null;
  }

  return (
    <ProposalModalPortal isOpen={isOpen} disabled={isPending} onClose={onClose}>
      <div className="w-full rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="size-5 text-rose-600" />
            <h3 className="text-base font-bold text-slate-900">Yêu cầu điều chỉnh lại danh sách</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            Dự thảo danh sách trúng tuyển sẽ được chuyển về trạng thái{' '}
            <strong>Yêu cầu điều chỉnh</strong>. Đơn vị xét tuyển sẽ nhận được thông báo để rà soát
            lại danh sách theo ý kiến chỉ đạo.
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 uppercase">
              Lý do yêu cầu điều chỉnh / Chỉ đạo của {roleName}{' '}
              <span className="text-rose-600">*</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nhập lý do hoặc chỉ đạo yêu cầu đơn vị rà soát lại..."
              rows={3}
              className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 outline-none focus:border-rose-600"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isPending}>
            Hủy
          </Button>
          <Button
            size="sm"
            onClick={() => onSubmit(notes)}
            disabled={isPending || !notes.trim()}
            className="bg-rose-600 font-semibold text-white hover:bg-rose-700"
          >
            {isPending ? 'Đang gửi...' : 'Gửi yêu cầu điều chỉnh'}
          </Button>
        </div>
      </div>
    </ProposalModalPortal>
  );
}

export {
  ReturnProposalResultModal,
  type ReturnProposalResultModalProps,
} from '@/features/final-results/components/return-proposal-result-modal';
