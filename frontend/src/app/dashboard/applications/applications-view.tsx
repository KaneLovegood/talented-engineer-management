"use client";

import axios from "axios";
import { CheckCircle2, Eye, Loader2, Search, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  batchReviewApplication,
  finalizeApplicationReview,
  getReviewerApplication,
  getReviewerApplications,
} from "@/features/achievements/reviewer-applications-api";
import type {
  PendingReview,
  ReviewDecision,
  ReviewerApplicationDetail,
  ReviewerApplicationStatus,
  ReviewerApplicationSummary,
} from "@/features/achievements/reviewer-applications.types";
import { DashboardSession } from "@/features/auth/components/dashboard-session";
import { getApiErrorMessage } from "@/features/auth/auth-api";
import type { AuthUser } from "@/features/auth/auth.types";

const MUTABLE_STATUSES = new Set(["SUBMITTED", "UNDER_REVIEW", "RESUBMITTED"]);
const STATUS_LABELS: Record<ReviewerApplicationStatus, string> = {
  SUBMITTED: "Chờ duyệt",
  UNDER_REVIEW: "Đang đánh giá",
  RESUBMITTED: "Đã nộp lại",
  NEEDS_SUPPLEMENT: "Cần bổ sung",
  SCORED: "Đã đánh giá",
};

function ReviewDialog({
  application,
  canFinalize,
  onClose,
  onChanged,
}: {
  application: ReviewerApplicationDetail;
  canFinalize: boolean;
  onClose: () => void;
  onChanged: (application: ReviewerApplicationDetail) => void;
}) {
  const [reviews, setReviews] = useState<Record<string, PendingReview>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const readOnly = !MUTABLE_STATUSES.has(application.status);

  function updateDecision(id: string, decision: ReviewDecision) {
    setReviews((current) => ({
      ...current,
      [id]: { achievementId: id, decision, comment: current[id]?.comment ?? "" },
    }));
  }

  async function run(action: () => Promise<ReviewerApplicationDetail>) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
      setReviews({});
    } catch (requestError) {
      if (axios.isAxiosError(requestError) && requestError.response?.status === 409) {
        setConflict(true);
      } else {
        setError(getApiErrorMessage(requestError));
      }
    } finally {
      setBusy(false);
    }
  }

  async function submit(autoApproveRemaining = false) {
    const pending = Object.values(reviews);
    const missingComment = pending.some(
      (review) => review.decision !== "APPROVED" && !review.comment?.trim(),
    );
    if (missingComment) {
      setError("Vui lòng nhập lý do từ chối hoặc hướng dẫn bổ sung.");
      return;
    }
    await run(() =>
      batchReviewApplication(application.id, {
        reviews: pending,
        autoApproveRemaining,
        version: application.version,
      }),
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/45 p-4">
      <div className="mx-auto my-4 max-w-4xl rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b p-5">
          <div>
            <h2 className="text-xl font-semibold">
              Hồ sơ {application.student.institutionalCode}
            </h2>
            <p className="text-sm text-slate-600">
              {application.student.name} · {application.majorCode}
            </p>
          </div>
          <button aria-label="Đóng" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </header>

        <div className="space-y-4 p-5">
          {readOnly ? (
            <p className="rounded-lg bg-slate-100 p-3 text-sm">
              Hồ sơ đã khóa ở trạng thái {STATUS_LABELS[application.status]}.
            </p>
          ) : null}
          {application.achievements.map((achievement) => {
            const draft = reviews[achievement.id];
            return (
              <article key={achievement.id} className="rounded-xl border p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {achievement.snapshot.title ?? achievement.criterionCode}
                    </p>
                    <p className="text-sm text-slate-600">
                      {achievement.criterionCode} · {achievement.snapshot.issuer ?? "Không có đơn vị cấp"}
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
                    {achievement.reviewStatus}
                  </span>
                </div>

                {(achievement.snapshot.files ?? []).length ? (
                  <div className="mt-3 flex flex-wrap gap-2 text-sm">
                    {achievement.snapshot.files?.map((file) => (
                      <a key={file.fileId} href={file.url} target="_blank" className="text-blue-700 underline">
                        {file.originalName}
                      </a>
                    ))}
                  </div>
                ) : null}

                {!readOnly ? (
                  <div className="mt-4 grid gap-3 md:grid-cols-[220px_1fr]">
                    <select
                      value={draft?.decision ?? ""}
                      onChange={(event) =>
                        updateDecision(achievement.id, event.target.value as ReviewDecision)
                      }
                      className="h-10 rounded-lg border px-3 text-sm"
                    >
                      <option value="">Chọn quyết định</option>
                      <option value="APPROVED">Phê duyệt</option>
                      <option value="REJECTED">Từ chối</option>
                      <option value="NEEDS_SUPPLEMENT">Yêu cầu bổ sung</option>
                    </select>
                    <input
                      value={draft?.comment ?? ""}
                      onChange={(event) =>
                        setReviews((current) => ({
                          ...current,
                          [achievement.id]: {
                            achievementId: achievement.id,
                            decision: current[achievement.id]?.decision ?? "APPROVED",
                            comment: event.target.value,
                          },
                        }))
                      }
                      placeholder="Nhận xét / hướng dẫn bổ sung"
                      className="h-10 rounded-lg border px-3 text-sm"
                    />
                  </div>
                ) : null}

                {achievement.reviewHistory.length ? (
                  <details className="mt-4 text-sm">
                    <summary className="cursor-pointer font-medium">
                      Lịch sử đánh giá ({achievement.reviewHistory.length})
                    </summary>
                    <ul className="mt-2 space-y-2 border-l pl-4 text-slate-600">
                      {achievement.reviewHistory.map((entry, index) => (
                        <li key={`${entry.reviewedAt}-${index}`}>
                          {entry.decision} · {entry.reviewerRole} ·{" "}
                          {new Date(entry.reviewedAt).toLocaleString("vi-VN")}
                          {entry.comment ? ` — ${entry.comment}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </article>
            );
          })}
          {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p> : null}
        </div>

        <footer className="flex flex-wrap justify-end gap-3 border-t p-5">
          {!readOnly ? (
            <>
              <Button disabled={busy} variant="outline" onClick={() => void submit(true)}>
                Duyệt tất cả còn lại
              </Button>
              <Button disabled={busy || Object.keys(reviews).length === 0} onClick={() => void submit()}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null} Lưu đánh giá
              </Button>
              {canFinalize ? (
                <Button
                  disabled={busy || application.achievements.some((item) => item.reviewStatus === "PENDING")}
                  onClick={() => void run(() => finalizeApplicationReview(application.id, application.version))}
                  className="bg-emerald-700 hover:bg-emerald-800"
                >
                  <CheckCircle2 className="size-4" /> Hoàn tất
                </Button>
              ) : null}
            </>
          ) : null}
        </footer>
      </div>

      {conflict ? (
        <div className="fixed inset-0 z-60 grid place-items-center bg-black/40 p-4">
          <div role="alertdialog" className="max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="font-semibold">Hồ sơ đã thay đổi</h3>
            <p className="mt-2 text-sm text-slate-600">
              Hồ sơ này đã được cập nhật bởi một người duyệt khác. Vui lòng tải lại trang để cập nhật thông tin mới nhất trước khi duyệt.
            </p>
            <Button className="mt-4 w-full" onClick={() => window.location.reload()}>
              Tải lại trang
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ApplicationsContent({ user }: { user: AuthUser }) {
  const [items, setItems] = useState<ReviewerApplicationSummary[]>([]);
  const [detail, setDetail] = useState<ReviewerApplicationDetail | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ReviewerApplicationStatus | "">("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getReviewerApplications({ page, limit: 20, search: search || undefined, status });
      setItems(result.items);
      setTotalPages(Math.max(result.pagination.totalPages, 1));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => { void load(); }, [load]);

  async function openDetail(id: string) {
    setError(null);
    try {
      setDetail(await getReviewerApplication(id));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  return (
    <main className="min-h-dvh bg-slate-50 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-7xl">
        <h1 className="text-2xl font-semibold">Đánh giá hồ sơ thành tích</h1>
        <p className="mt-1 text-sm text-slate-600">Hồ sơ trong phạm vi ngành/chương trình được phân công.</p>

        <section className="mt-6 flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row">
          <label className="relative flex-1">
            <Search className="absolute top-3 left-3 size-4 text-slate-400" />
            <input
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              placeholder="Tìm theo họ tên hoặc mã sinh viên"
              className="h-10 w-full rounded-lg border pr-3 pl-9 text-sm"
            />
          </label>
          <select
            value={status}
            onChange={(event) => { setStatus(event.target.value as ReviewerApplicationStatus | ""); setPage(1); }}
            className="h-10 rounded-lg border px-3 text-sm"
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </section>

        {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-red-800">{error}</p> : null}
        <section className="mt-5 overflow-hidden rounded-xl border bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                <tr><th className="p-4">MSSV</th><th className="p-4">Sinh viên</th><th className="p-4">Ngành</th><th className="p-4">Trạng thái</th><th className="p-4">Cập nhật</th><th className="p-4">Thao tác</th></tr>
              </thead>
              <tbody className="divide-y">
                {items.map((application) => (
                  <tr key={application.id}>
                    <td className="p-4 font-medium text-blue-800">{application.student.institutionalCode}</td>
                    <td className="p-4 font-medium">{application.student.name}</td>
                    <td className="p-4">{application.majorCode}</td>
                    <td className="p-4">{STATUS_LABELS[application.status]}</td>
                    <td className="p-4">{new Date(application.updatedAt).toLocaleString("vi-VN")}</td>
                    <td className="p-4"><button onClick={() => void openDetail(application.id)} className="rounded-lg p-2 hover:bg-slate-100" aria-label={`Xem hồ sơ ${application.student.institutionalCode}`}><Eye className="size-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {loading ? <p className="p-5 text-center text-sm text-slate-500">Đang tải hồ sơ…</p> : null}
          {!loading && !items.length ? <p className="p-5 text-center text-sm text-slate-500">Không có hồ sơ phù hợp.</p> : null}
          <footer className="flex items-center justify-between border-t p-4 text-sm">
            <span>Trang {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Trước</Button>
              <Button variant="outline" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Sau</Button>
            </div>
          </footer>
        </section>
      </div>
      {detail ? (
        <ReviewDialog
          application={detail}
          canFinalize={user.roleCodes.includes("MAJOR_HEAD")}
          onClose={() => setDetail(null)}
          onChanged={(changed) => { setDetail(changed); void load(); }}
        />
      ) : null}
    </main>
  );
}

export function ApplicationsView() {
  return (
    <DashboardSession>
      {({ user }) => <ApplicationsContent user={user} />}
    </DashboardSession>
  );
}
