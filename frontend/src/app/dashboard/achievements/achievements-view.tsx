"use client";

import { AlertCircle, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  createAchievement,
  deleteAchievement,
  getAchievementErrorMessage,
  getAchievementTypes,
  getMyAchievements,
  submitAchievement,
  updateAchievement,
  uploadAchievementEvidence,
} from "@/features/achievements/achievements-api";
import type { AchievementInput, AchievementType, StudentAchievement } from "@/features/achievements/achievement.types";
import { AchievementErrorBoundary } from "@/features/achievements/components/achievement-error-boundary";
import { AchievementForm } from "@/features/achievements/components/achievement-form";
import { AchievementsList } from "@/features/achievements/components/achievements-list";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";

export function AchievementsView() {
  const { user } = useAuthSession();
  const [achievementTypes, setAchievementTypes] = useState<AchievementType[]>([]);
  const [achievements, setAchievements] = useState<StudentAchievement[]>([]);
  const [editing, setEditing] = useState<StudentAchievement | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [types, items] = await Promise.all([getAchievementTypes(), getMyAchievements()]);
      setAchievementTypes(types);
      setAchievements(items);
    } catch (error) {
      setLoadError(getAchievementErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => void load(), [load]);

  async function save(input: AchievementInput, id?: string) {
    const saved = id ? await updateAchievement(id, input) : await createAchievement(input);
    setAchievements((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
    setShowForm(false);
    setEditing(null);
    toast.success(id ? "Đã cập nhật bản nháp." : "Đã tạo bản nháp thành tích.");
  }

  async function upload(id: string, file: File) {
    setBusyId(id);
    try {
      const evidence = await uploadAchievementEvidence(id, file);
      setAchievements((current) =>
        current.map((item) =>
          item.id === id ? { ...item, evidence: [...item.evidence, evidence] } : item,
        ),
      );
      toast.success("Đã tải minh chứng lên.");
    } finally {
      setBusyId(null);
    }
  }

  async function submit(id: string) {
    setBusyId(id);
    try {
      const submitted = await submitAchievement(id);
      setAchievements((current) => current.map((item) => (item.id === id ? submitted : item)));
      toast.success("Đã nộp thành tích để xét duyệt.");
    } catch (error) {
      toast.error(getAchievementErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      await deleteAchievement(id);
      setAchievements((current) => current.filter((item) => item.id !== id));
      toast.success("Đã xóa bản nháp.");
    } catch (error) {
      toast.error(getAchievementErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  if (!user?.roleCodes.includes("STUDENT")) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pb-24 pt-24 lg:pl-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div role="alert" className="rounded-xl border border-[#c4c6d2] bg-white p-6">
            <AlertCircle className="size-6 text-[#ba1a1a]" aria-hidden="true" />
            <h1 className="mt-3 text-xl font-semibold">Không có quyền truy cập</h1>
            <p className="mt-1 text-sm text-[#434651]">Chức năng khai báo thành tích chỉ dành cho tài khoản sinh viên.</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 pt-24 text-[#191c1e] lg:pl-16 lg:pb-10">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">HỒ SƠ SINH VIÊN</p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] font-bold leading-8 sm:text-[32px] sm:leading-10">
              Thành tích và minh chứng
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#434651]">
              Khai báo theo bộ tiêu chí của hệ thống, đính kèm minh chứng và nộp để xét duyệt.
            </p>
          </div>
          <Button
            type="button"
            disabled={achievementTypes.length === 0}
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
          >
            <Plus aria-hidden="true" /> Khai báo thành tích
          </Button>
        </div>

        <section aria-label="Quy trình nộp thành tích" className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            ["01", "Khai báo", "Chọn tiêu chí và lưu bản nháp."],
            ["02", "Tải minh chứng", "Đính kèm PDF hoặc hình ảnh hợp lệ."],
            ["03", "Nộp xét duyệt", "Khóa chỉnh sửa và chuyển sang chờ duyệt."],
          ].map(([number, title, description]) => (
            <div key={number} className="rounded-xl border border-[#c4c6d2] bg-[#f2f4f7] p-4">
              <span className="text-[12px] font-bold text-[#395ca5]">BƯỚC {number}</span>
              <p className="mt-1 font-semibold">{title}</p>
              <p className="mt-1 text-[13px] text-[#434651]">{description}</p>
            </div>
          ))}
        </section>

        {showForm && (
          <div className="mt-6">
            <AchievementErrorBoundary>
              <AchievementForm
                key={editing?.id ?? "new"}
                achievement={editing}
                achievementTypes={achievementTypes}
                onCancel={() => {
                  setEditing(null);
                  setShowForm(false);
                }}
                onSave={save}
              />
            </AchievementErrorBoundary>
          </div>
        )}

        <section aria-labelledby="achievement-list-title" className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 id="achievement-list-title" className="text-lg font-semibold">Danh sách đã khai báo</h2>
              <p className="text-[13px] text-[#747782]">{achievements.length} thành tích</p>
            </div>
            <Button type="button" variant="ghost" disabled={isLoading} onClick={() => void load()}>
              <RefreshCw aria-hidden="true" className={isLoading ? "animate-spin" : ""} /> Làm mới
            </Button>
          </div>
          {isLoading ? (
            <div className="grid min-h-48 place-items-center rounded-xl border border-[#c4c6d2] bg-white">
              <div className="text-center text-sm text-[#434651]">
                <LoaderCircle aria-hidden="true" className="mx-auto mb-2 size-6 animate-spin text-[#395ca5]" />
                Đang tải thành tích...
              </div>
            </div>
          ) : loadError ? (
            <div role="alert" className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-[#93000a]">
              <p className="font-semibold">Không thể tải dữ liệu</p>
              <p className="mt-1 text-sm">{loadError}</p>
              <Button type="button" variant="outline" onClick={() => void load()} className="mt-4 border-[#93000a]">Thử lại</Button>
            </div>
          ) : (
            <AchievementsList
              achievements={achievements}
              busyId={busyId}
              onDelete={remove}
              onEdit={(achievement) => {
                setEditing(achievement);
                setShowForm(true);
                window.scrollTo({ behavior: "smooth", top: 0 });
              }}
              onSubmit={submit}
              onUpload={upload}
            />
          )}
        </section>
      </div>
    </main>
  );
}
