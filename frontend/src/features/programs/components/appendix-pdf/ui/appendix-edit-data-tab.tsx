'use client';

import { Eye, RotateCcw } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';

import type { AppendixDialogModel } from '../hooks/use-appendix-dialog';

interface AppendixEditDataTabProps {
  vm: AppendixDialogModel;
}

export function AppendixEditDataTab({ vm }: AppendixEditDataTabProps) {
  const { handleCellChange, handleResetData, setActiveTab, studentRows } = vm;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Bổ sung thông tin cột trong bảng ({studentRows.length} sinh viên)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Bạn có thể nhập trực tiếp Điểm học tập, Chứng chỉ ngoại ngữ, Điểm rèn luyện, Thành
              tích và Ghi chú trước khi xuất file PDF.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetData}
              className="h-8.5 text-xs"
            >
              <RotateCcw className="mr-1.5 size-3.5" /> Hoàn tác mặc định
            </Button>
            <Button
              type="button"
              onClick={() => setActiveTab('preview')}
              className="h-8.5 bg-rose-600 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Eye className="mr-1.5 size-3.5" /> Xem bản in
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead className="table-header-brand border-b border-slate-200 bg-slate-50 font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2.5 text-center">STT</th>
                <th className="px-3 py-2.5">MSSV</th>
                <th className="px-3 py-2.5">Họ và tên</th>
                <th className="px-3 py-2.5">Lớp</th>
                <th className="px-3 py-2.5">Ngành/Chuyên ngành</th>
                <th className="px-3 py-2.5 text-center">Kết quả học tập</th>
                <th className="px-3 py-2.5 text-center">Chứng chỉ NN</th>
                <th className="px-3 py-2.5 text-center">Điểm rèn luyện</th>
                <th className="px-3 py-2.5">Thành tích học thuật</th>
                <th className="px-3 py-2.5">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {studentRows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2 text-center font-medium text-slate-500">{row.stt}</td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                    {row.studentCode}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-900">{row.name}</td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={row.className}
                      onChange={(e) => handleCellChange(idx, 'className', e.target.value)}
                      className="w-24 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      value={row.major}
                      onChange={(e) => handleCellChange(idx, 'major', e.target.value)}
                      className="w-36 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <input
                      type="text"
                      placeholder="GPA 3.6..."
                      value={row.academicScore}
                      onChange={(e) => handleCellChange(idx, 'academicScore', e.target.value)}
                      className="w-20 rounded border border-slate-200 px-2 py-1 text-center text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <input
                      type="text"
                      placeholder="IELTS 6.5..."
                      value={row.languageCert}
                      onChange={(e) => handleCellChange(idx, 'languageCert', e.target.value)}
                      className="w-24 rounded border border-slate-200 px-2 py-1 text-center text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    <input
                      type="text"
                      placeholder="ĐRL 90..."
                      value={row.conductScore}
                      onChange={(e) => handleCellChange(idx, 'conductScore', e.target.value)}
                      className="w-20 rounded border border-slate-200 px-2 py-1 text-center text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      placeholder="Giải Nhì NCKH..."
                      value={row.researchAchievements}
                      onChange={(e) =>
                        handleCellChange(idx, 'researchAchievements', e.target.value)
                      }
                      className="w-40 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      placeholder="Đặc cách..."
                      value={row.note}
                      onChange={(e) => handleCellChange(idx, 'note', e.target.value)}
                      className="w-24 rounded border border-slate-200 px-2 py-1 text-xs focus:border-rose-500 focus:outline-none"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
