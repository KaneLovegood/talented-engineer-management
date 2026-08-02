"use client";

import { Check, FileText, LockKeyhole } from "lucide-react";

import type {
  ActiveCycleCriterion,
  StudentAchievement,
} from "@/features/achievements/types/achievement.types";

export function AchievementSelector({
  achievements,
  criterion,
  disabled,
  selectedIds,
  onChange,
}: {
  achievements: StudentAchievement[];
  criterion: ActiveCycleCriterion;
  disabled: boolean;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset
      disabled={disabled}
      className="rounded-xl border border-[#c4c6d2] bg-white p-4 disabled:opacity-75"
    >
      <legend className="sr-only">{criterion.name}</legend>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{criterion.name}</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                criterion.isMandatory
                  ? "bg-[#ffdad6] text-[#93000a]"
                  : "bg-[#e0e3e6] text-[#434651]"
              }`}
            >
              {criterion.isMandatory ? "Bắt buộc" : "Tự chọn"}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[#434651]">{criterion.condition}</p>
          <p className="mt-1 text-xs text-[#747782]">
            Minh chứng: {criterion.evidence}
          </p>
        </div>
        <span className="shrink-0 text-xs font-semibold text-[#395ca5]">
          {selectedIds.length} đã chọn
        </span>
      </div>

      {!criterion.requiresStudentSelection ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#d7f5e5] p-3 text-[13px] text-[#0b6b3e]">
          <Check aria-hidden="true" className="size-4" />
          Dữ liệu do IUH cung cấp, sinh viên không cần chọn thành tích.
        </div>
      ) : achievements.length === 0 ? (
        <p className="mt-3 rounded-lg bg-[#fff3e0] p-3 text-[13px] text-[#8a4b00]">
          Kho thành tích chưa có dữ liệu phù hợp. Hãy khai báo và tải minh chứng ở
          phần Kho thành tích bên dưới.
        </p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {achievements.map((achievement) => {
            const selected = selectedIds.includes(achievement.id);
            return (
              <label
                key={achievement.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                  selected
                    ? "border-[#395ca5] bg-[#f0f4ff]"
                    : "border-[#e0e3e6] hover:border-[#91b1ff]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() =>
                    onChange(
                      selected
                        ? selectedIds.filter((id) => id !== achievement.id)
                        : [...selectedIds, achievement.id],
                    )
                  }
                  className="mt-1 size-4 accent-[#002b6b]"
                />
                <FileText
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-[#395ca5]"
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {achievement.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#747782]">
                    {achievement.achievementType.name} · {achievement.evidence.length} tệp
                  </span>
                  {achievement.locked && (
                    <span className="mt-1 flex items-center gap-1 text-[11px] text-[#735a00]">
                      <LockKeyhole aria-hidden="true" className="size-3" />
                      Đang được khóa bởi hồ sơ
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
