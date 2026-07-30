"use client";

import { FileCheck2, FileText, LoaderCircle, Pencil, Send, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { getAchievementErrorMessage } from "../achievements-api";
import type { AchievementStatus, StudentAchievement } from "../achievement.types";

const statusLabels: Record<AchievementStatus, string> = {
  DRAFT: "Bản nháp",
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Bị từ chối",
  NEEDS_SUPPLEMENT: "Cần bổ sung",
};
const statusClasses: Record<AchievementStatus, string> = {
  DRAFT: "bg-[#eceef1] text-[#434651]",
  PENDING: "bg-[#fff3e0] text-[#8a4b00]",
  APPROVED: "bg-[#d7f5e5] text-[#0b6b3e]",
  REJECTED: "bg-[#ffdad6] text-[#93000a]",
  NEEDS_SUPPLEMENT: "bg-[#d9e2ff] text-[#1c448c]",
};

type ListProps = {
  achievements: StudentAchievement[];
  busyId: string | null;
  onDelete: (id: string) => Promise<void>;
  onEdit: (achievement: StudentAchievement) => void;
  onSubmit: (id: string) => Promise<void>;
  onUpload: (id: string, file: File) => Promise<void>;
};

export function AchievementsList(props: ListProps) {
  if (props.achievements.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-white px-6 py-12 text-center">
        <FileCheck2 aria-hidden="true" className="mx-auto size-10 text-[#395ca5]" />
        <h2 className="mt-4 font-semibold">Chưa có thành tích nào</h2>
        <p className="mt-1 text-sm text-[#434651]">Chọn “Khai báo thành tích” để tạo bản nháp đầu tiên.</p>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      {props.achievements.map((achievement) => (
        <AchievementCard
          key={achievement.id}
          {...props}
          achievement={achievement}
          busy={props.busyId === achievement.id}
        />
      ))}
    </div>
  );
}

function AchievementCard({
  achievement,
  busy,
  onDelete,
  onEdit,
  onSubmit,
  onUpload,
}: Omit<ListProps, "achievements" | "busyId"> & {
  achievement: StudentAchievement;
  busy: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const editable = achievement.status === "DRAFT" || achievement.status === "NEEDS_SUPPLEMENT";

  async function chooseFile(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Tệp minh chứng không được vượt quá 10 MB.");
      return;
    }
    try {
      await onUpload(achievement.id, file);
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      toast.error(getAchievementErrorMessage(error));
    }
  }

  return (
    <article className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
              {achievement.achievementType.name.toUpperCase()}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${statusClasses[achievement.status]}`}>
              {statusLabels[achievement.status]}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-semibold">{achievement.title}</h2>
          <p className="mt-1 text-sm text-[#434651]">
            {achievement.issuer} · {new Intl.DateTimeFormat("vi-VN").format(new Date(achievement.issuedDate))}
          </p>
          {achievement.reviewerComment && (
            <p className="mt-3 rounded-lg bg-[#fff3e0] p-3 text-[13px] text-[#8a4b00]">
              <strong>Phản hồi:</strong> {achievement.reviewerComment}
            </p>
          )}
        </div>
        {editable && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => onEdit(achievement)} className="h-9">
              <Pencil aria-hidden="true" /> Sửa
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()} className="h-9">
              <Upload aria-hidden="true" /> Tải minh chứng
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              className="sr-only"
              onChange={(event) => void chooseFile(event.target.files?.[0])}
            />
          </div>
        )}
      </div>
      <div className="mt-4 border-t border-[#e0e3e6] pt-4">
        <p className="text-[12px] font-semibold text-[#434651]">MINH CHỨNG ({achievement.evidence.length})</p>
        {achievement.evidence.length ? (
          <ul className="mt-2 grid gap-2">
            {achievement.evidence.map((evidence) => (
              <li key={evidence.id} className="flex min-w-0 items-center gap-3 rounded-lg bg-[#f2f4f7] px-3 py-2 text-sm">
                <FileText aria-hidden="true" className="size-4 shrink-0 text-[#395ca5]" />
                <span className="min-w-0 flex-1 truncate">{evidence.originalName}</span>
                <span className="shrink-0 text-xs text-[#747782]">{(evidence.sizeBytes / 1024 / 1024).toFixed(2)} MB</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] text-[#747782]">Chưa có tệp. Hỗ trợ PDF, PNG, JPEG; tối đa 10 MB mỗi tệp.</p>
        )}
      </div>
      {editable && (
        <div className="mt-5 flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center sm:justify-between">
          {confirmingDelete ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-[13px] text-[#93000a]">
              <span>Xóa vĩnh viễn bản nháp này?</span>
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void onDelete(achievement.id)}>Xác nhận xóa</Button>
              <Button type="button" variant="ghost" onClick={() => setConfirmingDelete(false)}>Hủy</Button>
            </div>
          ) : (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirmingDelete(true)} className="self-start text-[#93000a] hover:bg-[#ffdad6]">
              <Trash2 aria-hidden="true" /> Xóa bản nháp
            </Button>
          )}
          <Button
            type="button"
            disabled={busy || achievement.evidence.length === 0}
            title={achievement.evidence.length === 0 ? "Cần ít nhất một tệp minh chứng" : undefined}
            onClick={() => void onSubmit(achievement.id)}
            className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
          >
            {busy ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />}
            {busy ? "Đang xử lý..." : "Nộp thành tích"}
          </Button>
        </div>
      )}
    </article>
  );
}
