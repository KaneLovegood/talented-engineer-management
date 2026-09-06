'use client';

import { Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

interface Application {
  faculty: string;
  id: string;
  lecturer: string;
  name: string;
  status: 'Chờ phân công' | 'Đang đánh giá';
}

const applications: Application[] = [
  {
    id: '20123456',
    name: 'Nguyễn Văn A',
    faculty: 'Khoa học Máy tính',
    status: 'Chờ phân công',
    lecturer: '-',
  },
  {
    id: '20123457',
    name: 'Trần Thị B',
    faculty: 'Kỹ thuật Phần mềm',
    status: 'Chờ phân công',
    lecturer: '-',
  },
  {
    id: '20123458',
    name: 'Lê Văn C',
    faculty: 'Hệ thống Thông tin',
    status: 'Đang đánh giá',
    lecturer: 'TS. Nguyễn Hữu D',
  },
  {
    id: '20123459',
    name: 'Phạm Thị E',
    faculty: 'Khoa học Máy tính',
    status: 'Đang đánh giá',
    lecturer: 'PGS. Trần Văn F',
  },
];

function MetricCard({ accent, label, value }: { accent?: 'danger'; label: string; value: string }) {
  return (
    <article
      className={`relative rounded-2xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] ${accent === 'danger' ? 'overflow-hidden' : ''}`}
    >
      <p className="text-[11px] leading-4 font-semibold tracking-[0.04em] text-[#434651] uppercase">
        {label}
      </p>
      <p
        className={`mt-2 font-[family-name:var(--font-hanken)] text-[28px] leading-10 font-bold tracking-[-0.02em] sm:text-[32px] ${accent === 'danger' ? 'text-[#ba1a1a]' : label === 'Tổng giảng viên tham gia' ? 'text-[#002b6b]' : 'text-[#191c1e]'}`}
      >
        {value}
      </p>
      {accent === 'danger' ? (
        <span className="absolute inset-y-0 left-0 w-1.5 bg-[#ba1a1a]" />
      ) : null}
    </article>
  );
}

function ReviewerAssignmentsContent() {
  const [selectedIds, setSelectedIds] = useState<string[]>(['20123456', '20123457']);
  const selectedCount = selectedIds.length;
  const toggleApplication = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((currentId) => currentId !== id) : [...current, id],
    );

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section
          aria-labelledby="reviewer-assignments-title"
          className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]"
        >
          <div className="space-y-5">
            <div>
              <h1
                id="reviewer-assignments-title"
                className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] text-[#002b6b] sm:text-[28px] sm:leading-9 md:text-[32px] md:leading-10"
              >
                Phân công giảng viên đánh giá
              </h1>
              <p className="mt-1 text-xs text-[#434651] sm:text-sm">
                Phân bổ hội đồng giảng viên thẩm định và chấm điểm hồ sơ xét tuyển.
              </p>
            </div>

            <section
              aria-label="Tổng quan phân công"
              className="grid grid-cols-1 gap-4 sm:grid-cols-3"
            >
              <MetricCard label="Tổng giảng viên tham gia" value="15" />
              <MetricCard accent="danger" label="Hồ sơ chưa phân công" value="45" />
              <MetricCard label="Hồ sơ đã phân công" value="80" />
            </section>
            <section
              aria-label="Bộ lọc hồ sơ"
              className="flex flex-wrap items-center gap-4 rounded-xl border border-[#c4c6d2] bg-white p-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)]"
            >
              <SlidersHorizontal aria-hidden="true" className="size-5 text-[#747782]" />
              <select
                defaultValue="Chương trình: Kỹ sư tài năng CNTT"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              >
                <option>Chương trình: Kỹ sư tài năng CNTT</option>
                <option>Chương trình: Kỹ sư tài năng Cơ khí</option>
              </select>
              <select
                defaultValue="Đợt tuyển sinh: Học kỳ 1 - 2024"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              >
                <option>Đợt tuyển sinh: Học kỳ 1 - 2024</option>
                <option>Đợt tuyển sinh: Học kỳ 2 - 2024</option>
              </select>
              <select
                defaultValue="Trạng thái: Tất cả"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              >
                <option>Trạng thái: Tất cả</option>
                <option>Trạng thái: Chờ phân công</option>
                <option>Trạng thái: Đang đánh giá</option>
              </select>
            </section>
            <section
              aria-label="Danh sách hồ sơ"
              className="min-h-[488px] overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[790px] border-collapse text-left">
                  <thead className="border-b border-[#c4c6d2] bg-[#f2f4f7] text-[12px] font-bold tracking-[0.05em] text-[#434651]">
                    <tr>
                      <th scope="col" className="w-12 px-4 py-4">
                        <span className="sr-only">Chọn</span>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        MSSV
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Họ tên
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Khoa
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Trạng thái
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Giảng viên phụ trách
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c6d2]">
                    {applications.map((application) => {
                      const isSelected = selectedIds.includes(application.id);
                      return (
                        <tr key={application.id} className={isSelected ? 'bg-[#ffdad6]/10' : ''}>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              aria-label={`Chọn hồ sơ ${application.id}`}
                              checked={isSelected}
                              onChange={() => toggleApplication(application.id)}
                              className="size-[18px] accent-[#002b6b]"
                            />
                          </td>
                          <td className="px-4 py-3 text-sm font-semibold">{application.id}</td>
                          <td className="px-4 py-3 text-sm">{application.name}</td>
                          <td className="px-4 py-3 text-sm text-[#434651]">
                            {application.faculty}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-1 text-[12px] font-semibold ${application.status === 'Chờ phân công' ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#d0e7ea] text-[#53686b]'}`}
                            >
                              {application.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-[#434651]">
                            {application.lecturer}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <aside className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] xl:sticky xl:top-20 xl:self-start">
            <div className="flex items-center justify-between gap-3 border-b border-[#c4c6d2] pb-2">
              <h2 className="text-base leading-6 font-semibold">Phân công giảng viên</h2>
              <span className="rounded bg-[#214a96] px-2 py-1 text-[12px] font-semibold text-white">
                {selectedCount} đã chọn
              </span>
            </div>
            <label className="mt-5 block text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
              Chọn giảng viên
              <span className="relative mt-2 block">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
                />
                <input
                  defaultValue="TS. Nguyễn Hữu D"
                  className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white py-1 pr-3 pl-9 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                />
              </span>
            </label>
            <section
              aria-label="Thông tin giảng viên được chọn"
              className="mt-3 rounded-lg border border-[#c4c6d2] bg-[#f2f4f7] p-4"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-full bg-[#1a428a] text-sm text-[#91b1ff]">
                  D
                </span>
                <div>
                  <p className="text-sm">TS. Nguyễn Hữu D</p>
                  <p className="text-[13px] text-[#434651]">Khoa KHMT</p>
                </div>
              </div>
              <div className="mt-3 border-t border-[#c4c6d2] pt-3">
                <div className="flex items-center justify-between text-[13px] text-[#434651]">
                  <span>Hồ sơ đang phụ trách</span>
                  <strong className="text-sm text-[#191c1e]">5 / 10</strong>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e0e3e6]">
                  <div className="h-full w-1/2 rounded-full bg-[#002b6b]" />
                </div>
              </div>
            </section>
            <label className="mt-4 block text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
              Hạn đánh giá
              <input
                placeholder="mm/dd/yyyy"
                className="mt-2 h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none placeholder:text-[#434651] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </label>
            <div className="mt-90 space-y-3">
              <Button
                type="button"
                className="h-10 w-full rounded-md bg-[#002b6b] text-[12px] font-semibold tracking-[0.05em] text-white hover:bg-[#1a428a]"
              >
                Phân công ({selectedCount} hồ sơ)
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 rounded-md border-[#c4c6d2] text-[12px] font-semibold text-[#191c1e] hover:bg-[#f2f4f7]"
                >
                  Phân công lại
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 rounded-md border-[#ba1a1a] text-[12px] font-semibold text-[#ba1a1a] hover:bg-[#ffdad6]"
                >
                  Gỡ phân công
                </Button>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}

export function ReviewerAssignmentsView() {
  const { canApprove, canRead } = useRbac();
  const hasPermission = canApprove('PROGRAM_CYCLE') || canRead('PROGRAM_CYCLE');

  if (!hasPermission) {
    return <AccessDeniedView />;
  }

  return <DashboardSession>{() => <ReviewerAssignmentsContent />}</DashboardSession>;
}
