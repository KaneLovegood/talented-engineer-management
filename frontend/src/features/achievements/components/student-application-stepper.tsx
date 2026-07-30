"use client";

import {
  AlertCircle,
  Check,
  Clock3,
  LoaderCircle,
  Save,
  Send,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";

import {
  getActiveApplication,
  getActiveCycle,
  getAchievementErrorMessage,
  saveApplicationDraft,
  submitActiveApplication,
} from "../achievements-api";
import type {
  ActiveCycle,
  StudentAchievement,
  StudentApplication,
} from "../achievement.types";
import { AchievementSelector } from "./achievement-selector";

export function StudentApplicationStepper({
  achievements,
  onApplicationChanged,
}: {
  achievements: StudentAchievement[];
  onApplicationChanged: () => Promise<void>;
}) {
  const [cycle, setCycle] = useState<ActiveCycle | null>(null);
  const [application, setApplication] = useState<StudentApplication | null>(null);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [step, setStep] = useState(1);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(
    null,
  );

  useEffect(() => {
    Promise.all([getActiveCycle(), getActiveApplication()])
      .then(([activeCycle, activeApplication]) => {
        setCycle(activeCycle);
        setApplication(activeApplication);
        setSelections(
          Object.fromEntries(
            activeApplication.selections.map((item) => [
              item.criterionCode,
              item.achievementIds,
            ]),
          ),
        );
        if (activeApplication.status !== "DRAFT") setStep(3);
      })
      .catch((error) =>
        setMessage({ error: true, text: getAchievementErrorMessage(error) }),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const expired = cycle ? now > new Date(cycle.applicationEndAt).getTime() : false;
  const submitted = application?.status !== "DRAFT";
  const readOnly = expired || submitted;
  const missingMandatory = useMemo(
    () =>
      cycle?.criteria.filter(
        (criterion) =>
          criterion.isMandatory &&
          criterion.requiresStudentSelection &&
          !(selections[criterion.code]?.length > 0),
      ) ?? [],
    [cycle, selections],
  );

  const payload = Object.entries(selections)
    .filter(([, achievementIds]) => achievementIds.length)
    .map(([criterionCode, achievementIds]) => ({ criterionCode, achievementIds }));

  async function saveDraft() {
    setBusy(true);
    setMessage(null);
    try {
      const saved = await saveApplicationDraft(payload);
      setApplication(saved);
      setMessage({ error: false, text: "Đã lưu hồ sơ nháp và khóa các thành tích đã chọn." });
      await onApplicationChanged();
    } catch (error) {
      setMessage({ error: true, text: getAchievementErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (missingMandatory.length) {
      setMessage({
        error: true,
        text: `Còn thiếu tiêu chí bắt buộc: ${missingMandatory.map((item) => item.name).join(", ")}.`,
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await saveApplicationDraft(payload);
      const submittedApplication = await submitActiveApplication();
      setApplication(submittedApplication);
      setStep(3);
      setMessage({ error: false, text: "Đã nộp hồ sơ xét tuyển thành công." });
      await onApplicationChanged();
    } catch (error) {
      setMessage({ error: true, text: getAchievementErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-52 place-items-center rounded-xl border border-[#c4c6d2] bg-white">
        <span role="status" className="flex items-center gap-2 text-sm text-[#434651]">
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
          Đang tải đợt xét tuyển...
        </span>
      </div>
    );
  }
  if (!cycle) {
    return (
      <div role="alert" className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-[#93000a]">
        {message?.text ?? "Hiện chưa có đợt xét tuyển đang mở."}
      </div>
    );
  }

  return (
    <section aria-labelledby="application-stepper-title" className="rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
            {cycle.criteriaProfile.code} · PHIÊN BẢN {cycle.criteriaProfile.versionCode}
          </p>
          <h2 id="application-stepper-title" className="mt-1 text-xl font-semibold">
            {cycle.name}
          </h2>
          <p className="mt-1 text-[13px] text-[#434651]">
            Hạn nộp: {new Intl.DateTimeFormat("vi-VN", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(cycle.applicationEndAt))}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
            expired
              ? "bg-[#ffdad6] text-[#93000a]"
              : submitted
                ? "bg-[#d7f5e5] text-[#0b6b3e]"
                : "bg-[#d9e2ff] text-[#1c448c]"
          }`}
        >
          {expired ? <Clock3 className="size-3.5" /> : <Check className="size-3.5" />}
          {expired ? "Đã hết hạn" : submitted ? "Đã nộp" : "Đang nhận hồ sơ"}
        </span>
      </div>

      <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Các bước nộp hồ sơ">
        {["Thông tin đợt", "Chọn thành tích", "Kiểm tra và nộp"].map((label, index) => {
          const number = index + 1;
          return (
            <li key={label} className={`rounded-lg border p-3 text-center text-[12px] font-semibold ${step === number ? "border-[#395ca5] bg-[#d9e2ff] text-[#002b6b]" : "border-[#e0e3e6] bg-white text-[#747782]"}`}>
              <span className="block text-base">{number}</span>{label}
            </li>
          );
        })}
      </ol>

      {expired && (
        <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-[#ffb4ab] bg-[#ffdad6] p-3 text-sm text-[#93000a]">
          <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
          Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ xem.
        </div>
      )}
      {message && (
        <div role={message.error ? "alert" : "status"} className={`mt-4 rounded-lg p-3 text-sm ${message.error ? "bg-[#ffdad6] text-[#93000a]" : "bg-[#d7f5e5] text-[#0b6b3e]"}`}>
          {message.text}
        </div>
      )}

      <div className="mt-5">
        {step === 1 && (
          <div className="rounded-lg bg-white p-4 text-sm text-[#434651]">
            <p className="font-semibold text-[#191c1e]">{cycle.criteriaProfile.title}</p>
            <p className="mt-2">
              Có {cycle.criteria.length} tiêu chí, gồm{" "}
              {cycle.criteria.filter((item) => item.isMandatory).length} tiêu chí bắt buộc.
              Các dữ liệu do IUH cung cấp không yêu cầu sinh viên tải minh chứng.
            </p>
          </div>
        )}
        {step === 2 && (
          <div className="grid gap-4">
            {cycle.criteria.map((criterion) => (
              <AchievementSelector
                key={criterion.code}
                criterion={criterion}
                achievements={achievements}
                disabled={readOnly || !criterion.requiresStudentSelection}
                selectedIds={selections[criterion.code] ?? []}
                onChange={(ids) =>
                  setSelections((current) => ({ ...current, [criterion.code]: ids }))
                }
              />
            ))}
          </div>
        )}
        {step === 3 && (
          <div className="rounded-lg bg-white p-4">
            <h3 className="font-semibold">Tóm tắt hồ sơ</h3>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-[#747782]">Tiêu chí đã khai báo</dt><dd className="mt-1 font-semibold">{payload.length}</dd></div>
              <div><dt className="text-[#747782]">Thành tích đã chọn</dt><dd className="mt-1 font-semibold">{payload.reduce((sum, item) => sum + item.achievementIds.length, 0)}</dd></div>
              <div><dt className="text-[#747782]">Tiêu chí bắt buộc còn thiếu</dt><dd className={`mt-1 font-semibold ${missingMandatory.length ? "text-[#ba1a1a]" : "text-[#0b6b3e]"}`}>{missingMandatory.length}</dd></div>
            </dl>
          </div>
        )}
      </div>

      <footer className="mt-5 flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center">
        <Button type="button" variant="outline" disabled={step === 1} onClick={() => setStep((current) => Math.max(1, current - 1))}>
          Quay lại
        </Button>
        {!readOnly && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void saveDraft()} className="sm:ml-auto">
            {busy ? <LoaderCircle className="animate-spin" /> : <Save />} Lưu nháp
          </Button>
        )}
        {step < 3 ? (
          <Button type="button" onClick={() => setStep((current) => Math.min(3, current + 1))} className={readOnly ? "sm:ml-auto" : ""}>
            Tiếp tục
          </Button>
        ) : !readOnly ? (
          <Button type="button" disabled={busy || missingMandatory.length > 0} onClick={() => void submit()} className="bg-[#002b6b] text-white hover:bg-[#1a428a]">
            {busy ? <LoaderCircle className="animate-spin" /> : <Send />} Nộp hồ sơ
          </Button>
        ) : null}
      </footer>
    </section>
  );
}
