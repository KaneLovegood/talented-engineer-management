"use client";

import {
  AlertTriangle,
  BookOpenCheck,
  CircleCheck,
  Eye,
  FileQuestion,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/features/auth/auth-api";
import { CriteriaProfileDetailDialog } from "@/features/programs/components/criteria-profile-detail-dialog";
import { getCriteriaProfiles } from "@/features/programs/programs-api";
import type { CriteriaProfileOption } from "@/features/programs/programs.types";

export function EvaluationCriteriaView() {
  const [profiles, setProfiles] = useState<CriteriaProfileOption[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfiles = useCallback(() => {
    setIsLoading(true);
    setError(null);

    getCriteriaProfiles()
      .then(setProfiles)
      .catch((requestError: unknown) => setError(getApiErrorMessage(requestError)))
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(loadProfiles, [loadProfiles]);

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pl-16 lg:pb-8">
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-[#395ca5] uppercase">
            Cấu hình xét chọn KSTN
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-9 tracking-[-0.02em] sm:text-[32px] sm:leading-10">
            Bộ tiêu chí đánh giá
          </h1>
          <p className="mt-2 text-sm leading-5 text-[#434651]">
            Xem các phiên bản tiêu chí đang được sử dụng, gồm điều kiện, cách tính điểm,
            minh chứng và những nội dung nghiệp vụ còn chờ xác nhận.
          </p>
        </div>

        <aside className="mt-6 flex max-w-4xl gap-3 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4 text-[13px] leading-[18px] text-[#1a428a]">
          <BookOpenCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <p>
            Đây là dữ liệu chỉ đọc theo từng phiên bản. Nội dung được đánh dấu “Còn mở”
            chưa phải là quy tắc đã được phê duyệt để áp dụng tự động.
          </p>
        </aside>

        {error ? (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-3 rounded-xl border border-[#ba1a1a]/30 bg-[#ffdad6] p-4 text-sm text-[#93000a] sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex gap-2">
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              {error}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={loadProfiles}
              className="h-9 border-[#ba1a1a]/40 bg-white"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Thử lại
            </Button>
          </div>
        ) : null}

        {isLoading ? (
          <div className="mt-6 flex min-h-64 items-center justify-center rounded-xl border border-[#c4c6d2]/40 bg-white">
            <span role="status" className="flex items-center gap-2 text-sm text-[#434651]">
              <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
              Đang tải bộ tiêu chí
            </span>
          </div>
        ) : profiles.length ? (
          <section
            aria-label="Danh sách bộ tiêu chí"
            className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {profiles.map((profile) => {
              const isValid = profile.validationStatus === "VALID";

              return (
                <article
                  key={profile.id}
                  className="flex min-h-72 flex-col rounded-xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
                      <BookOpenCheck aria-hidden="true" className="size-5" />
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
                        isValid
                          ? "bg-[#e4f4e8] text-[#0b6b3e]"
                          : "bg-[#fff3e0] text-[#735a00]"
                      }`}
                    >
                      {isValid ? (
                        <CircleCheck aria-hidden="true" className="size-3.5" />
                      ) : (
                        <AlertTriangle aria-hidden="true" className="size-3.5" />
                      )}
                      {isValid ? "Có thể áp dụng" : "Cần xác nhận"}
                    </span>
                  </div>

                  <p className="mt-4 text-[11px] font-semibold tracking-[0.06em] text-[#747782] uppercase">
                    {profile.code} · Phiên bản {profile.versionCode}
                  </p>
                  <h2 className="mt-1 font-[family-name:var(--font-hanken)] text-xl font-bold leading-6 text-[#191c1e]">
                    {profile.title}
                  </h2>
                  <p className="mt-2 text-[13px] leading-[18px] text-[#434651]">
                    {profile.summary}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <dt className="text-[11px] text-[#747782]">Năm đại học</dt>
                      <dd className="mt-1 text-sm font-semibold">{profile.universityYear}</dd>
                    </div>
                    <div className="rounded-lg bg-[#f2f4f7] p-3">
                      <dt className="text-[11px] text-[#747782]">Số tiêu chí</dt>
                      <dd className="mt-1 text-sm font-semibold">
                        {profile.criterionCount}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex items-start gap-2 text-[12px] leading-4 text-[#735a00]">
                    <FileQuestion aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span>
                      {profile.unresolvedQuestionCount
                        ? `${profile.unresolvedQuestionCount} nội dung nghiệp vụ còn mở`
                        : "Không còn nội dung nghiệp vụ mở"}
                    </span>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedProfileId(profile.id)}
                    className="mt-auto h-10 w-full border-[#395ca5] text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Eye aria-hidden="true" className="size-4" />
                    Xem chi tiết
                  </Button>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="mt-6 flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-white p-6 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <BookOpenCheck aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-[family-name:var(--font-hanken)] text-lg font-semibold">
              Chưa có bộ tiêu chí
            </h2>
            <p className="mt-2 max-w-md text-sm leading-5 text-[#434651]">
              Chưa có phiên bản bộ tiêu chí đang hoạt động để hiển thị.
            </p>
          </section>
        )}
      </div>

      {selectedProfileId ? (
        <CriteriaProfileDetailDialog
          criteriaProfileId={selectedProfileId}
          onClose={() => setSelectedProfileId(null)}
        />
      ) : null}
    </main>
  );
}
