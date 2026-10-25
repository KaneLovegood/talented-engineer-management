import { CalendarX2 } from 'lucide-react';
import React from 'react';

export function AdmissionCyclesEmptyState() {
  return (
    <div className="flex flex-1 flex-col space-y-6">
      {/* Main notice banner */}
      <section
        aria-labelledby="active-cycle-empty-title"
        className="flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs"
      >
        <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
          <CalendarX2 className="text-accent size-8" />
        </div>
        <h3 id="active-cycle-empty-title" className="mt-4 text-lg font-bold text-slate-900">
          Hiện tại chưa có đợt xét tuyển KSTN nào đang mở
        </h3>
        <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
          Hệ thống xét tuyển lớp Kỹ sư Tài năng theo từng đợt được công bố bởi Nhà trường và Khoa.
          Khi đợt tuyển sinh mở, sinh viên có thể đăng ký trực tuyến, nộp minh chứng và theo dõi
          tiến độ xét duyệt trực tiếp tại đây.
        </p>
      </section>

      {/* Steps / Guidance Preview */}
      <div className="grid shrink-0 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="bg-accent flex size-7 items-center justify-center rounded-lg text-xs font-bold text-white">
              1
            </span>
            <h4 className="text-sm font-bold text-slate-900">Chuẩn bị thành tích</h4>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
            Chủ động khai báo trước các chứng chỉ ngoại ngữ, giải thưởng học thuật, nghiên cứu khoa
            học tại mục <strong>Quản lý thành tích cá nhân</strong>.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="bg-accent flex size-7 items-center justify-center rounded-lg text-xs font-bold text-white">
              2
            </span>
            <h4 className="text-sm font-bold text-slate-900">Theo dõi đợt mở</h4>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
            Khi Khoa công bố kế hoạch tuyển sinh theo niên khóa, đợt xét tuyển tương ứng cho ngành
            của bạn sẽ xuất hiện cùng danh sách tiêu chí.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="bg-accent flex size-7 items-center justify-center rounded-lg text-xs font-bold text-white">
              3
            </span>
            <h4 className="text-sm font-bold text-slate-900">Nộp hồ sơ</h4>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
            Chọn đợt tuyển sinh, đính kèm các minh chứng hợp lệ và theo dõi tiến độ chấm điểm, xếp
            hạng từ Hội đồng xét tuyển.
          </p>
        </div>
      </div>
    </div>
  );
}
