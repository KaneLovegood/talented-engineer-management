'use client';

import { Download, FileSpreadsheet, Info, Search, ShieldCheck } from 'lucide-react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

const students = [
  { rank: '1', id: '20110001', name: 'Nguyễn Văn An', score: '9.85', status: 'Trúng tuyển' },
  { rank: '2', id: '20110045', name: 'Trần Thị Bích', score: '9.60', status: 'Trúng tuyển' },
  { rank: '3', id: '20110123', name: 'Lê Hoàng Cường', score: '9.45', status: 'Trúng tuyển' },
  { rank: '4', id: '20110201', name: 'Phạm Đình Duy', score: '8.90', status: 'Dự bị 1' },
  { rank: '5', id: '20110333', name: 'Vũ Tiến Đạt', score: '8.85', status: 'Dự bị 2' },
  {
    rank: '3*',
    id: '20110405',
    name: 'Hoàng Ngọc Anh',
    score: '8.80',
    status: 'Trúng tuyển (Đặc cách)',
  },
];

function FinalResultsContent() {
  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-accent font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[28px] sm:leading-9 md:text-[32px] md:leading-10">
                Duyệt kết quả cuối cùng
              </h1>
              <p className="text-fg-muted mt-1 text-xs sm:text-sm">
                Kỳ tuyển sinh: Học kỳ 1, Năm học 2024-2025 • Ngành: Công nghệ Thông tin (CNTT)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="border-line-strong hover:bg-surface-2 h-10 bg-white text-xs font-semibold"
              >
                <Download className="mr-1.5 size-4" />
                Xuất PDF
              </Button>
              <Button
                variant="outline"
                className="border-line-strong hover:bg-surface-2 h-10 bg-white text-xs font-semibold"
              >
                <FileSpreadsheet className="mr-1.5 size-4" />
                Xuất Excel
              </Button>
              <Button className="bg-accent hover:bg-accent-strong h-10 px-4 text-xs font-semibold text-white shadow-xs">
                <ShieldCheck className="mr-1.5 size-4" />
                Duyệt kết quả
              </Button>
            </div>
          </div>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
            <section className="border-line overflow-hidden rounded-xl border bg-white shadow-[0_4px_10px_rgba(0,0,0,0.05)]">
              <div className="border-line bg-bg flex flex-wrap items-center justify-between gap-4 border-b p-5">
                <h2 className="text-lg font-semibold">Danh sách đề xuất trúng tuyển</h2>
                <label className="relative">
                  <Search className="text-fg-subtle absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <input
                    placeholder="Tìm theo MSSV, Họ tên..."
                    className="border-line-strong bg-bg h-10 w-64 rounded-lg border pr-3 pl-10 text-sm outline-none"
                  />
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead className="bg-bg text-fg-muted text-[12px] font-semibold tracking-[0.05em]">
                    <tr>
                      {[
                        'Xếp hạng',
                        'MSSV',
                        'Họ tên',
                        'Chương trình',
                        'Điểm tổng',
                        'Trạng thái đề xuất',
                        'Thao tác',
                      ].map((h) => (
                        <th key={h} className="px-4 py-4">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-line divide-y">
                    {students.map((s) => (
                      <tr key={s.id} className={s.rank.includes('*') ? 'bg-bg' : ''}>
                        <td className="text-accent px-4 py-4 text-center font-semibold">
                          {s.rank}
                        </td>
                        <td className="text-fg-muted px-4 py-4 text-sm">{s.id}</td>
                        <td className="px-4 py-4 text-sm font-semibold">{s.name}</td>
                        <td className="text-fg-muted px-4 py-4 text-sm">KSTN - CNTT</td>
                        <td className="px-4 py-4 text-sm font-bold">{s.score}</td>
                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2 py-1 text-[12px] font-semibold ${s.status.includes('Dự bị') ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok'}`}
                          >
                            {s.status}
                          </span>
                          {s.rank.includes('*') ? (
                            <p className="text-fg-subtle mt-1 text-[10px]">
                              Thành tích QG giải Nhất...
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-4">
                          <button className="text-accent text-[12px] font-semibold hover:underline">
                            Điều chỉnh
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="border-line text-fg-muted flex items-center justify-between border-t p-4 text-[12px]">
                <span>Hiển thị 1-6 của 120 hồ sơ</span>
                <span>
                  ‹ <span className="bg-accent rounded px-2 py-1 text-white">1</span> 2 3 … ›
                </span>
              </footer>
            </section>
            <aside className="space-y-4">
              <section className="border-line rounded-xl border bg-white p-4 shadow-[0_4px_10px_rgba(0,0,0,0.05)]">
                <h2 className="text-fg flex gap-2 text-lg font-semibold">
                  <Info className="text-accent size-5" />
                  Tổng quan Chỉ tiêu
                </h2>
                <div className="divide-line mt-5 divide-y">
                  <div className="flex justify-between py-4 text-sm">
                    <span>Chỉ tiêu khóa tuyển</span>
                    <strong className="text-2xl">30</strong>
                  </div>
                  <div className="flex justify-between py-4 text-sm">
                    <span>Số hồ sơ đạt (Điểm sàn)</span>
                    <strong className="text-2xl">120</strong>
                  </div>
                </div>
                <div className="border-accent-line bg-bg text-accent mt-3 rounded-lg border p-3 text-sm">
                  <p>Đề xuất Trúng tuyển</p>
                  <p className="mt-1 text-2xl font-bold">
                    30 <span className="text-fg-muted text-sm font-normal">/ 30 chỉ tiêu</span>
                  </p>
                </div>
                <p className="mt-5 text-right text-xs">
                  Tỷ lệ lấp đầy <strong>100%</strong>
                </p>
                <div className="bg-line mt-1 h-1.5 rounded">
                  <div className="bg-accent h-full w-full rounded" />
                </div>
              </section>
              <section className="border-line text-fg-muted rounded-xl border bg-white p-4 text-[13px] leading-[18px]">
                <h2 className="text-fg flex gap-2 text-lg font-semibold">
                  <Info className="text-fg-subtle size-5" />
                  Lưu ý hệ thống
                </h2>
                <div className="mt-4 space-y-3">
                  <p>Hệ thống đã tự động sắp xếp theo Điểm tổng từ cao xuống thấp.</p>
                  <p>
                    Trạng thái “Trúng tuyển” được gán tự động cho 30 sinh viên top đầu dựa trên chỉ
                    tiêu.
                  </p>
                  <p>
                    Sử dụng chức năng{' '}
                    <span className="text-accent font-semibold">Điều chỉnh thứ hạng đặc biệt</span>{' '}
                    để xét các trường hợp có thành tích xuất sắc.
                  </p>
                  <p>
                    Sau khi Duyệt kết quả, danh sách sẽ được khóa và chuyển sang bộ phận Nhập học.
                  </p>
                </div>
              </section>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}
export function FinalResultsView() {
  const { canRead } = useRbac();
  const hasPermission = canRead('PROGRAM_CYCLE') || canRead('APPLICATION');

  if (!hasPermission) {
    return <AccessDeniedView />;
  }

  return <DashboardSession>{() => <FinalResultsContent />}</DashboardSession>;
}
