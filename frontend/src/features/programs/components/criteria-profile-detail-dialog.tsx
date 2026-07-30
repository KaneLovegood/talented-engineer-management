"use client";

import {
  AlertTriangle,
  BookOpenCheck,
  CircleCheck,
  LoaderCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/features/auth/auth-api";
import { getCriteriaProfile } from "@/features/programs/programs-api";
import type { CriteriaProfileDetail } from "@/features/programs/programs.types";

export function CriteriaProfileDetailDialog({
  criteriaProfileId,
  onClose,
}: {
  criteriaProfileId: string;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [profile, setProfile] = useState<CriteriaProfileDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadProfile = useCallback(() => {
    setIsLoading(true);
    setError(null);
    getCriteriaProfile(criteriaProfileId)
      .then(setProfile)
      .catch((requestError: unknown) => setError(getApiErrorMessage(requestError)))
      .finally(() => setIsLoading(false));
  }, [criteriaProfileId]);

  useEffect(loadProfile, [loadProfile]);

  useEffect(() => {
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#191c1e]/50 p-3 sm:p-5">
      <section
        aria-labelledby="criteria-detail-title"
        aria-modal="true"
        role="dialog"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-[#c4c6d2]/60 bg-white shadow-[0_8px_30px_rgba(26,66,138,0.12)] sm:max-h-[calc(100dvh-2.5rem)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[#c4c6d2]/60 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b]">
              <BookOpenCheck aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.05em] text-[#747782] uppercase">
                Chi tiết phiên bản bộ tiêu chí
              </p>
              <h2
                id="criteria-detail-title"
                className="truncate font-[family-name:var(--font-hanken)] text-xl font-bold text-[#191c1e]"
              >
                {profile?.title ?? "Đang tải bộ tiêu chí"}
              </h2>
              {profile ? (
                <p className="mt-1 text-[12px] text-[#747782]">
                  {profile.code} · Phiên bản {profile.versionCode} · Năm đại học{" "}
                  {profile.universityYear}
                </p>
              ) : null}
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Đóng chi tiết bộ tiêu chí"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-[#434651] outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex min-h-72 items-center justify-center">
              <span role="status" className="flex items-center gap-2 text-sm text-[#434651]">
                <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
                Đang tải chi tiết tiêu chí
              </span>
            </div>
          ) : error ? (
            <div className="flex min-h-72 flex-col items-center justify-center p-6 text-center">
              <AlertTriangle aria-hidden="true" className="size-8 text-[#ba1a1a]" />
              <p role="alert" className="mt-3 max-w-lg text-sm text-[#93000a]">
                {error}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={loadProfile}
                className="mt-4 h-10 border-[#c4c6d2]"
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Thử lại
              </Button>
            </div>
          ) : profile ? (
            <div className="space-y-5 p-4 sm:p-5">
              <div className="flex flex-col gap-3 rounded-lg bg-[#f7f9fc] p-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm leading-5 text-[#434651]">{profile.summary}</p>
                  <p className="mt-2 text-[12px] text-[#747782]">
                    {profile.criterionCount} tiêu chí ·{" "}
                    {profile.items.filter((item) => item.group === "MANDATORY").length} bắt buộc ·{" "}
                    {profile.items.filter((item) => item.group === "PRIORITY").length} ưu tiên
                  </p>
                </div>
                <span
                  className={`w-fit shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                    profile.validationStatus === "VALID"
                      ? "bg-[#e4f4e8] text-[#0b6b3e]"
                      : "bg-[#fff3e0] text-[#735a00]"
                  }`}
                >
                  {profile.validationStatus === "VALID"
                    ? "Có thể áp dụng"
                    : "Còn nội dung cần xác nhận"}
                </span>
              </div>

              <section aria-labelledby="criteria-items-title">
                <h3 id="criteria-items-title" className="text-lg font-semibold text-[#191c1e]">
                  Danh sách tiêu chí
                </h3>
                <div className="mt-3 hidden overflow-x-auto rounded-lg border border-[#c4c6d2]/60 md:block">
                  <table className="w-full min-w-[1000px] border-collapse text-left">
                    <thead className="bg-[#f2f4f7] text-[11px] font-semibold tracking-[0.05em] text-[#434651] uppercase">
                      <tr>
                        <th className="px-3 py-3">Nhóm</th>
                        <th className="px-3 py-3">Tiêu chí</th>
                        <th className="px-3 py-3">Điều kiện</th>
                        <th className="px-3 py-3">Điểm</th>
                        <th className="px-3 py-3">Minh chứng</th>
                        <th className="px-3 py-3">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e0e3e6]">
                      {profile.items.map((item) => (
                        <tr key={item.code} className="align-top">
                          <td className="px-3 py-4">
                            <span className="rounded-full bg-[#e0e3e6] px-2 py-1 text-[10px] font-semibold text-[#434651]">
                              {item.group === "MANDATORY" ? "Bắt buộc" : "Ưu tiên"}
                            </span>
                          </td>
                          <td className="px-3 py-4">
                            <p className="text-[13px] font-semibold">{item.name}</p>
                            <p className="mt-1 text-[11px] text-[#747782]">{item.code}</p>
                          </td>
                          <td className="max-w-60 px-3 py-4 text-[13px] leading-[18px] text-[#434651]">
                            {item.condition}
                          </td>
                          <td className="max-w-60 px-3 py-4 text-[13px] leading-[18px]">
                            {item.pointsDescription}
                          </td>
                          <td className="max-w-64 px-3 py-4 text-[12px] leading-4 text-[#434651]">
                            {item.evidence}
                          </td>
                          <td className="px-3 py-4">
                            <span
                              className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                                item.status === "CONFIRMED"
                                  ? "bg-[#e4f4e8] text-[#0b6b3e]"
                                  : "bg-[#fff3e0] text-[#735a00]"
                              }`}
                            >
                              {item.status === "CONFIRMED" ? "Đã xác nhận" : "Còn mở"}
                            </span>
                            {item.note ? (
                              <p className="mt-2 max-w-60 text-[11px] leading-4 text-[#747782]">
                                {item.note}
                              </p>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 space-y-3 md:hidden">
                  {profile.items.map((item) => (
                    <article
                      key={item.code}
                      className="rounded-lg border border-[#c4c6d2]/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#002b6b]">
                          {item.code}
                        </span>
                        <span
                          className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                            item.status === "CONFIRMED"
                              ? "bg-[#e4f4e8] text-[#0b6b3e]"
                              : "bg-[#fff3e0] text-[#735a00]"
                          }`}
                        >
                          {item.status === "CONFIRMED" ? "Đã xác nhận" : "Còn mở"}
                        </span>
                      </div>
                      <h4 className="mt-2 text-sm font-semibold">{item.name}</h4>
                      <dl className="mt-3 space-y-2 text-[12px] leading-4">
                        <div>
                          <dt className="font-semibold text-[#747782]">Nhóm</dt>
                          <dd>{item.group === "MANDATORY" ? "Bắt buộc" : "Ưu tiên"}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[#747782]">Điều kiện</dt>
                          <dd>{item.condition}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[#747782]">Điểm</dt>
                          <dd>{item.pointsDescription}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[#747782]">Minh chứng</dt>
                          <dd>{item.evidence}</dd>
                        </div>
                      </dl>
                      {item.note ? (
                        <p className="mt-3 rounded bg-[#f7f9fc] p-2 text-[11px] leading-4 text-[#434651]">
                          {item.note}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>

              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#002b6b]">
                    <CircleCheck aria-hidden="true" className="size-4" />
                    Chính sách chung
                  </h3>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-[12px] leading-4 text-[#434651]">
                    {profile.policies.map((policy) => (
                      <li key={policy}>{policy}</li>
                    ))}
                  </ul>
                </section>
                <section className="rounded-lg border border-[#e8c36a] bg-[#fff8e7] p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#735a00]">
                    <AlertTriangle aria-hidden="true" className="size-4" />
                    Nội dung cần xác nhận
                  </h3>
                  {profile.unresolvedQuestions.length ? (
                    <ul className="mt-3 list-disc space-y-2 pl-5 text-[12px] leading-4 text-[#5d4600]">
                      {profile.unresolvedQuestions.map((question) => (
                        <li key={question}>{question}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-[12px] text-[#5d4600]">
                      Không còn câu hỏi nghiệp vụ mở.
                    </p>
                  )}
                </section>
              </div>
            </div>
          ) : null}
        </div>

        <footer className="flex justify-end border-t border-[#c4c6d2]/60 p-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-10 border-[#c4c6d2] px-4"
          >
            Đóng
          </Button>
        </footer>
      </section>
    </div>
  );
}
