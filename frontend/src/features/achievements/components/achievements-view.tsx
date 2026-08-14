"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Plus, RefreshCw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ApplicationSkeleton, CardGridSkeleton } from "@/components/ui/skeleton";
import {
  createAchievement,
  deleteAchievement,
  updateAchievement,
  uploadAchievementEvidence,
} from "@/features/achievements/api/achievements.api";
import { AchievementErrorBoundary } from "@/features/achievements/components/achievement-error-boundary";
import { AchievementForm } from "@/features/achievements/components/achievement-form";
import { AchievementsList } from "@/features/achievements/components/achievements-list";
import { StudentApplicationStepper } from "@/features/achievements/components/student-application-stepper";
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
  myAchievementsQueryOptions,
} from "@/features/achievements/hooks/achievements.queries";
import type { AchievementInput, StudentAchievement } from "@/features/achievements/types/achievement.types";

import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import { useViewportActivation } from "@/hooks/use-viewport-activation";
import { getApiErrorMessage } from "@/lib/api-error";
import { notification, notifyApiError } from "@/lib/notification";

export function AchievementsView() {
  const { user } = useAuthSession();
  const queryClient = useQueryClient();
  const isStudent = user.roleCodes.includes("STUDENT");
  const achievementTypesQuery = useQuery(achievementTypesQueryOptions(isStudent));
  const achievementsQuery = useQuery(myAchievementsQueryOptions(isStudent));
  const achievementTypes = achievementTypesQuery.data ?? [];
  const achievements = achievementsQuery.data ?? [];
  const [editing, setEditing] = useState<StudentAchievement | null>(null);
  const [showForm, setShowForm] = useState(false);
  const applicationSection = useViewportActivation<HTMLDivElement>();


  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: AchievementInput }) =>
      id ? updateAchievement(id, input) : createAchievement(input),
    onSuccess: (saved, variables) => {
      queryClient.setQueryData<StudentAchievement[]>(
        achievementQueryKeys.mine(),
        (current = []) => [
          saved,
          ...current.filter((item) => item.id !== saved.id),
        ],
      );
      setShowForm(false);
      setEditing(null);
      notification.success(
        variables.id ? "Đã cập nhật bản nháp." : "Đã tạo bản nháp thành tích.",
      );
    },
  });
  const uploadMutation = useMutation({
    mutationFn: ({ file, id }: { file: File; id: string }) =>
      uploadAchievementEvidence(id, file),
    onSuccess: (evidence, { id }) => {
      queryClient.setQueryData<StudentAchievement[]>(
        achievementQueryKeys.mine(),
        (current = []) =>
          current.map((item) =>
            item.id === id
              ? { ...item, evidence: [...item.evidence, evidence] }
              : item,
          ),
      );
      notification.success("Đã tải minh chứng lên.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAchievement,
    onError: (error) =>
      notifyApiError(error, {
        fallback: "Không thể xóa bản nháp. Vui lòng thử lại.",
        id: "delete-achievement-error",
      }),
    onSuccess: (_, id) => {
      queryClient.setQueryData<StudentAchievement[]>(
        achievementQueryKeys.mine(),
        (current = []) => current.filter((item) => item.id !== id),
      );
      notification.success("Đã xóa bản nháp.");
    },
  });

  const isLoading =
    achievementTypesQuery.isPending || achievementsQuery.isPending;
  const isFetching =
    achievementTypesQuery.isFetching || achievementsQuery.isFetching;
  const loadErrorValue = achievementTypesQuery.error ?? achievementsQuery.error;
  const loadError = loadErrorValue
    ? getApiErrorMessage(loadErrorValue, {
        fallback: "Không thể tải danh sách thành tích.",
      })
    : null;
  const busyId = deleteMutation.isPending
      ? deleteMutation.variables ?? null
      : null;

  async function save(input: AchievementInput, id?: string) {
    await saveMutation.mutateAsync({ id, input });
  }

  async function upload(id: string, file: File) {
    const results = await evidenceSaver.uploadFiles(id, [file]);
    const uploaded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    if (uploaded.length) {
      queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) =>
        current.map((item) => item.id === id ? { ...item, evidence: [...item.evidence, ...uploaded] } : item),
      );
      toast.success("Đã tải minh chứng lên.");
    }
    const failed = results.find((result) => result.status === "rejected");
    if (failed?.status === "rejected") {throw failed.reason;}
  }

  async function replaceEvidence(id: string, files: File[], removed: StudentAchievement["evidence"]) {
    const results = await evidenceSaver.replaceEvidence(id, files, removed);
    if (results.some((result) => result.status === "rejected")) {
      throw new Error("Một hoặc nhiều tệp tải lên thất bại; các tệp cũ vẫn được giữ nguyên.");
    }
    await queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
    toast.success("Đã cập nhật tệp minh chứng.");
  }

  async function remove(id: string) {
    await deleteMutation.mutateAsync(id).catch(() => undefined);
  }

  async function refetchAll() {
    await Promise.all([
      achievementTypesQuery.refetch(),
      achievementsQuery.refetch(),
    ]);
  }

  if (!isStudent) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 lg:pl-16">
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
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">HỒ SƠ SINH VIÊN</p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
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

        <div ref={applicationSection.targetRef} className="mt-6">
          {applicationSection.isActivated ? (
            <StudentApplicationStepper
              achievements={achievements}
              onApplicationChanged={() =>
                queryClient.invalidateQueries({
                  queryKey: achievementQueryKeys.mine(),
                })
              }
            />
          ) : (
            <ApplicationSkeleton />
          )}
        </div>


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
            <Button
              type="button"
              variant="ghost"
              disabled={isFetching}
              onClick={() => void refetchAll()}
            >
              <RefreshCw aria-hidden="true" className={isFetching ? "animate-spin" : ""} /> Làm mới
            </Button>
          </div>
          {isLoading ? (
            <CardGridSkeleton count={3} label="Đang tải thành tích" />
          ) : loadError ? (
            <div role="alert" className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-[#93000a]">
              <p className="font-semibold">Không thể tải dữ liệu</p>
              <p className="mt-1 text-sm">{loadError}</p>
              <Button type="button" variant="outline" onClick={() => void refetchAll()} className="mt-4 border-[#93000a]">Thử lại</Button>
            </div>
          ) : (
            <AchievementsList
              achievements={achievements}
              busyId={busyId}
              uploads={evidenceSaver.uploads}
              onDelete={remove}
              onEdit={(achievement) => {
                setEditing(achievement);
                setShowForm(true);
                window.scrollTo({ behavior: "smooth", top: 0 });
              }}
              onUpload={upload}
              onReplace={replaceEvidence}
            />
          )}
        </section>
      </div>
    </main>
  );
}
