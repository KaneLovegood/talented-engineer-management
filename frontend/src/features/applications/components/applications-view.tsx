'use client';

import {
  Eye,
  LockKeyhole,
  SlidersHorizontal,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

type ApplicationStatus = 'Đã đánh giá' | 'Đang đánh giá' | 'Chờ duyệt' | 'Cần bổ sung';
interface Application {
  faculty: string;
  gpa: string;
  id: string;
  lecturer: string;
  name: string;
  rank: number;
  score: string;
  status: ApplicationStatus;
}


const applications: Application[] = [
  {
    rank: 1,
    id: '20110456',
    name: 'Nguyễn Văn An',
    faculty: 'Công nghệ Thông tin',
    gpa: '3.92',
    score: '94.5',
    status: 'Đã đánh giá',
    lecturer: 'TS. Lê Hoàng',
  },
  {
    rank: 2,
    id: '20110789',
    name: 'Trần Thị Bích',
    faculty: 'Cơ khí',
    gpa: '3.85',
    score: '92.0',
    status: 'Đang đánh giá',
    lecturer: 'PGS. Phạm Hùng',
  },
  {
    rank: 3,
    id: '20110234',
    name: 'Lê Quang Cường',
    faculty: 'Điện - Điện tử',
    gpa: '3.78',
    score: '88.5',
    status: 'Chờ duyệt',
    lecturer: 'TS. Nguyễn Vinh',
  },
  {
    rank: 4,
    id: '20110912',
    name: 'Phạm Thu Dung',
    faculty: 'Hóa học',
    gpa: '3.81',
    score: '85.0',
    status: 'Cần bổ sung',
    lecturer: 'ThS. Vũ Đan',
  },
  {
    rank: 5,
    id: '20110555',
    name: 'Bùi Tiến Dũng',
    faculty: 'Xây dựng',
    gpa: '3.65',
    score: '82.5',
    status: 'Đã đánh giá',
    lecturer: 'TS. Trần Kiên',
  },
];

const statusClassNames: Record<ApplicationStatus, string> = {
  'Đã đánh giá': 'bg-[#d1fae5] text-[#047857]',
  'Đang đánh giá': 'bg-[#dbeafe] text-[#1d4ed8]',
  'Chờ duyệt': 'bg-[#fef3c7] text-[#b45309]',
  'Cần bổ sung': 'bg-[#ffedd5] text-[#c2410c]',
};

function ProgressRow({
  color,
  count,
  label,
  percent,
}: {
  color: string;
  count: string;
  label: string;
  percent: number;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-3 text-xs sm:text-[13px]">
        <span className={color}>{label}</span>
        <strong>{percent}%</strong>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#e0e3e6]">
        <div
          className={`h-full rounded-full ${color.replace('text', 'bg')}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-[11px] text-[#747782]">{count} / 120 hồ sơ</p>
    </div>
  );
}

function ApplicationsContent() {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="applications-title" className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1
                id="applications-title"
                className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[28px] sm:leading-9 md:text-[32px] md:leading-10 text-[#002b6b]"
              >
                Danh sách hồ sơ ứng tuyển
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#434651]">
                Theo dõi, đánh giá và xếp hạng hồ sơ sinh viên đăng ký chương trình Kỹ sư Tài năng.
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <section
            aria-label="Bộ lọc hồ sơ"
            className="grid gap-3 rounded-2xl border border-[#c4c6d2]/40 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto] xl:items-end"
          >
            {[
              ['CHƯƠNG TRÌNH', 'Tất cả chương trình'],
              ['KHOA', 'Tất cả khoa'],
              ['ĐỢT TUYỂN SINH', '2023 - 2024'],
              ['TRẠNG THÁI HỒ SƠ', 'Tất cả trạng thái'],
              ['SẮP XẾP THEO ĐIỂM', 'Cao xuống thấp'],
            ].map(([label, value]) => (
              <label key={label} className="block min-w-0">
                <span className="mb-1 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                  {label}
                </span>
                <select
                  defaultValue={value}
                  className="h-10 w-full appearance-none rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs outline-none focus:border-[#002b6b] focus:bg-white focus:ring-2 focus:ring-[#002b6b]/10"
                >
                  <option>{value}</option>
                </select>
              </label>
            ))}
            <Button
              type="button"
              className="h-10 w-full sm:w-auto rounded-xl bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a] shadow-xs"
            >
              <SlidersHorizontal aria-hidden="true" className="mr-1.5 size-3.5" />
              Lọc hồ sơ
            </Button>
          </section>

          {/* Data Table & Progress Sidebar */}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
            <section
              aria-label="Bảng hồ sơ"
              className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] border-collapse text-left text-xs">
                  <thead className="border-b border-[#e0e3e6] bg-[#f2f4f7] text-[11px] font-bold uppercase tracking-wider text-[#434651]">
                    <tr>
                      {[
                        'STT',
                        'MSSV',
                        'HỌ TÊN',
                        'KHOA',
                        'GPA',
                        'ĐIỂM ĐÁNH GIÁ',
                        'TRẠNG THÁI',
                        'GIẢNG VIÊN PHỤ TRÁCH',
                        'XẾP HẠNG',
                        'HÀNH ĐỘNG',
                      ].map((header) => (
                        <th key={header} scope="col" className="px-3.5 py-3.5">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0e3e6]">
                    {applications.map((application) => (
                      <tr key={application.id} className="hover:bg-[#f7f9fc] transition-colors">
                        <td className="px-3.5 py-3.5 text-center font-medium text-[#747782]">
                          {application.rank}
                        </td>
                        <td className="px-3.5 py-3.5 font-mono font-semibold text-[#002b6b]">
                          {application.id}
                        </td>
                        <td className="px-3.5 py-3.5 font-semibold text-[#191c1e]">{application.name}</td>
                        <td className="px-3.5 py-3.5 text-[#434651]">
                          {application.faculty}
                        </td>
                        <td className="px-3.5 py-3.5 font-medium">{application.gpa}</td>
                        <td className="px-3.5 py-3.5 font-bold text-[#002b6b]">
                          {application.score}
                        </td>
                        <td className="px-3.5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusClassNames[application.status]}`}
                          >
                            {application.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-3.5 text-[#434651]">
                          {application.lecturer}
                        </td>
                        <td className="px-3.5 py-3.5 text-center font-bold text-sm">
                          {application.rank}
                        </td>
                        <td className="px-3.5 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Xem hồ sơ ${application.id}`}
                              className="grid size-7 place-items-center rounded-lg bg-[#eceef1] text-[#747782] hover:bg-[#d9e2ff] hover:text-[#002b6b] transition-colors"
                            >
                              <Eye aria-hidden="true" className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Khóa hồ sơ ${application.id}`}
                              className="grid size-7 place-items-center rounded-lg bg-[#eceef1] text-[#747782] hover:bg-[#ffdad6] hover:text-[#ba1a1a] transition-colors"
                            >
                              <LockKeyhole aria-hidden="true" className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#e0e3e6] px-4 py-3 text-xs text-[#434651]">
                <span>Hiển thị 1-5 trong 120 hồ sơ</span>
                <div className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-lg bg-[#002b6b] text-white font-bold text-xs">
                    1
                  </span>
                  <span className="grid size-7 place-items-center rounded-lg text-[#434651] hover:bg-[#f2f4f7] cursor-pointer">
                    2
                  </span>
                  <span className="grid size-7 place-items-center rounded-lg text-[#434651] hover:bg-[#f2f4f7] cursor-pointer">
                    3
                  </span>
                </div>
              </footer>
            </section>

            {/* Sidebar Progress Card */}
            <aside
              aria-labelledby="review-progress-title"
              className="rounded-2xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            >
              <h2
                id="review-progress-title"
                className="flex items-center gap-2 border-b border-[#e0e3e6] pb-3 text-base font-bold text-[#191c1e]"
              >
                <span className="size-3.5 rounded-full border-[2.5px] border-[#002b6b] border-r-transparent animate-spin" />
                Tiến độ xét duyệt
              </h2>
              <div className="mt-4 space-y-4">
                <ProgressRow label="Đã đánh giá" percent={45} count="54" color="text-[#047857]" />
                <ProgressRow label="Đang đánh giá" percent={30} count="36" color="text-[#1d4ed8]" />
                <ProgressRow label="Chờ duyệt" percent={15} count="18" color="text-[#b45309]" />
                <ProgressRow label="Cần bổ sung" percent={10} count="12" color="text-[#c2410c]" />
              </div>
              <div className="mt-6 rounded-xl bg-[#d9e2ff]/60 border border-[#b6ceff]/50 py-5 text-center">
                <p className="font-[family-name:var(--font-hanken)] text-3xl font-bold tracking-tight text-[#002b6b]">
                  120
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#395ca5]">Tổng số hồ sơ đợt này</p>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}

export function ApplicationsView() {
  const { canRead } = useRbac();
  const hasReadPermission = canRead('APPLICATION');

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <DashboardSession>
      {() => <ApplicationsContent />}
    </DashboardSession>
  );
}

