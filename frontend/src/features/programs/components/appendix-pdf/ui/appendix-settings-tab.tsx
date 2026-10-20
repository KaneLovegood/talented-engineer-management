'use client';

import React from 'react';

import { Button } from '@/components/ui/button';

import type { AppendixDialogModel } from '../hooks/use-appendix-dialog';
import { isAppendixOrientation } from './appendix-dialog-header';

interface AppendixSettingsTabProps {
  vm: AppendixDialogModel;
}

export function AppendixSettingsTab({ vm }: AppendixSettingsTabProps) {
  const {
    decisionDate,
    decisionMonth,
    decisionNo,
    decisionYear,
    facultyName,
    orientation,
    rowsPerPage,
    setActiveTab,
    setDecisionDate,
    setDecisionMonth,
    setDecisionNo,
    setDecisionYear,
    setFacultyName,
    setOrientation,
    setRowsPerPage,
    setSignDay,
    setSignMonth,
    setSignYear,
    setSignerName,
    setSignerTitle,
    signDay,
    signMonth,
    signYear,
    signerName,
    signerTitle,
  } = vm;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
      <div className="mx-auto max-w-3xl space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Cấu hình thông tin ban hành & Chữ ký
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Các thông số này sẽ hiển thị ở phần tiêu ngữ và chữ ký cuối Phụ lục 2.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Số quyết định</label>
            <input
              type="text"
              value={decisionNo}
              onChange={(e) => setDecisionNo(e.target.value)}
              placeholder="2342/QĐ-ĐHCN"
              className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Ngày quyết định</label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={decisionDate}
                onChange={(e) => setDecisionDate(e.target.value)}
                placeholder="Ngày 24"
                className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
              />
              <input
                type="text"
                value={decisionMonth}
                onChange={(e) => setDecisionMonth(e.target.value)}
                placeholder="Tháng 7"
                className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
              />
              <input
                type="text"
                value={decisionYear}
                onChange={(e) => setDecisionYear(e.target.value)}
                placeholder="Năm 2025"
                className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold text-slate-700">Tên Khoa / Viện</label>
            <input
              type="text"
              value={facultyName}
              onChange={(e) => setFacultyName(e.target.value)}
              placeholder="KHOA CÔNG NGHỆ THÔNG TIN"
              className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Chức danh người ký</label>
            <input
              type="text"
              value={signerTitle}
              onChange={(e) => setSignerTitle(e.target.value)}
              placeholder="Trưởng khoa"
              className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Họ và tên người ký (tùy chọn)
            </label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="Để trống nếu ký tay..."
              className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-semibold text-slate-700">
              Ngày ký văn bản (Địa danh & ngày tháng)
            </label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={signDay}
                onChange={(e) => setSignDay(e.target.value)}
                placeholder="Ngày (ví dụ: 25)"
                className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
              />
              <input
                type="text"
                value={signMonth}
                onChange={(e) => setSignMonth(e.target.value)}
                placeholder="Tháng (ví dụ: 07)"
                className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
              />
              <input
                type="text"
                value={signYear}
                onChange={(e) => setSignYear(e.target.value)}
                placeholder="Năm (ví dụ: 2025)"
                className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-2 text-center text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Số sinh viên mỗi trang in (Phân trang A4)
            </label>
            <select
              value={rowsPerPage}
              onChange={(e) => setRowsPerPage(Number(e.target.value))}
              className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
            >
              <option value={10}>10 sinh viên / trang (Chuẩn theo mẫu quét A4 Ngang)</option>
              <option value={12}>12 sinh viên / trang</option>
              <option value={14}>14 sinh viên / trang</option>
              <option value={18}>18 sinh viên / trang</option>
              <option value={25}>25 sinh viên / trang</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Định hướng khổ in</label>
            <select
              value={orientation}
              onChange={(e) => {
                if (isAppendixOrientation(e.target.value)) {
                  setOrientation(e.target.value);
                }
              }}
              className="focus:border-accent h-9.5 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
            >
              <option value="landscape">Khổ Ngang (A4 Landscape - Bảng rộng rãi, Mặc định)</option>
              <option value="portrait">Khổ Dọc (A4 Portrait - Giống mẫu scan)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            onClick={() => setActiveTab('preview')}
            className="h-9 bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Áp dụng & Xem bản in
          </Button>
        </div>
      </div>
    </div>
  );
}
