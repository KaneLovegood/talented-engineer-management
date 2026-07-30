"use client";

import {
  AlertCircle,
  CheckCircle2,
  Copy,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  cloneVersion,
  createRuleSet,
  deleteCriterion,
  listCriteria,
  listRuleSets,
  listVersions,
  publishVersion,
  saveCriterion,
  scoringErrorMessage,
} from "@/features/scoring/scoring-api";
import type {
  CriterionInput,
  EvaluationCriterion,
  RuleSetVersion,
  ScoringRuleSet,
} from "@/features/scoring/scoring.types";
import { CriterionErrorBoundary } from "@/features/scoring/components/criterion-error-boundary";
import { CriterionForm } from "@/features/scoring/components/criterion-form";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

export function EvaluationCriteriaView() {
  const { user } = useAuthSession();
  const [ruleSets, setRuleSets] = useState<ScoringRuleSet[]>([]);
  const [versions, setVersions] = useState<RuleSetVersion[]>([]);
  const [criteria, setCriteria] = useState<EvaluationCriterion[]>([]);
  const [selectedRuleSetId, setSelectedRuleSetId] = useState("");
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [editing, setEditing] = useState<EvaluationCriterion | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const canManage = user.roleCodes.includes("MAJOR_HEAD");

  const loadRuleSets = useCallback(async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      const items = await listRuleSets();
      setRuleSets(items);
      setSelectedRuleSetId((current) =>
        items.some((item) => item.id === current) ? current : (items[0]?.id ?? ""),
      );
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canManage) void loadRuleSets();
    else setIsLoading(false);
  }, [canManage, loadRuleSets]);

  const loadVersions = useCallback(async (ruleSetId: string) => {
    if (!ruleSetId) {
      setVersions([]);
      setSelectedVersionId("");
      return;
    }
    try {
      const items = await listVersions(ruleSetId);
      setVersions(items);
      setSelectedVersionId((current) =>
        items.some((item) => item.id === current) ? current : (items[0]?.id ?? ""),
      );
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    }
  }, []);

  useEffect(() => void loadVersions(selectedRuleSetId), [loadVersions, selectedRuleSetId]);

  const loadCurrentCriteria = useCallback(async (versionId: string) => {
    if (!versionId) {
      setCriteria([]);
      return;
    }
    try {
      setCriteria(await listCriteria(versionId));
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    }
  }, []);

  useEffect(() => void loadCurrentCriteria(selectedVersionId), [loadCurrentCriteria, selectedVersionId]);

  const selectedVersion = versions.find((item) => item.id === selectedVersionId) ?? null;
  const selectedRuleSet = ruleSets.find((item) => item.id === selectedRuleSetId) ?? null;
  const isDraft = selectedVersion?.status === "DRAFT";

  async function refreshSelection() {
    await loadVersions(selectedRuleSetId);
    await loadCurrentCriteria(selectedVersionId);
  }

  async function save(input: CriterionInput, id?: string) {
    try {
      const saved = await saveCriterion(selectedVersionId, input, id);
      setCriteria((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setEditing(null);
      setShowForm(false);
      setMessage({ error: false, text: id ? "Đã cập nhật tiêu chí." : "Đã thêm tiêu chí." });
      await loadVersions(selectedRuleSetId);
    } catch (error) {
      throw new Error(scoringErrorMessage(error));
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Xóa tiêu chí và toàn bộ quy tắc đi kèm?")) return;
    setIsBusy(true);
    try {
      await deleteCriterion(id);
      setCriteria((current) => current.filter((item) => item.id !== id));
      setMessage({ error: false, text: "Đã xóa tiêu chí." });
      await loadVersions(selectedRuleSetId);
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function clone() {
    setIsBusy(true);
    try {
      const version = await cloneVersion(selectedRuleSetId);
      await loadVersions(selectedRuleSetId);
      setSelectedVersionId(version.id);
      setMessage({ error: false, text: `Đã tạo bản nháp phiên bản ${version.versionNumber}.` });
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function publish() {
    if (!selectedVersion || !window.confirm("Sau khi công bố, phiên bản sẽ bị khóa chỉnh sửa. Tiếp tục?")) return;
    setIsBusy(true);
    try {
      const published = await publishVersion(selectedVersion);
      setVersions((current) => current.map((item) => (item.id === published.id ? published : item)));
      setMessage({ error: false, text: `Đã công bố phiên bản ${published.versionNumber}.` });
    } catch (error) {
      setMessage({ error: true, text: scoringErrorMessage(error) });
      await refreshSelection();
    } finally {
      setIsBusy(false);
    }
  }

  if (!canManage) {
    return (
      <Page>
        <div role="alert" className="rounded-xl border border-[#ffb4ab] bg-white p-6">
          <LockKeyhole aria-hidden="true" className="size-7 text-[#ba1a1a]" />
          <h1 className="mt-3 text-xl font-semibold">Không có quyền cấu hình tiêu chí</h1>
          <p className="mt-1 text-sm text-[#434651]">
            Theo phân quyền hệ thống, chỉ Chủ nhiệm ngành được tạo, chỉnh sửa và công bố quy tắc điểm.
          </p>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">CẤU HÌNH CHẤM ĐIỂM</p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] font-bold leading-8 sm:text-[32px] sm:leading-10">
            Tiêu chí đánh giá động
          </h1>
          <p className="mt-1 text-sm text-[#434651]">Quản lý bộ quy tắc có phiên bản, kiểm tra biên và công bố an toàn.</p>
        </div>
        {selectedRuleSet && (
          <Button type="button" variant="outline" disabled={isBusy} onClick={() => void clone()} className="h-10">
            <Copy aria-hidden="true" /> Nhân bản phiên bản
          </Button>
        )}
      </div>

      {message && (
        <div role={message.error ? "alert" : "status"} className={`mt-5 flex items-start gap-2 rounded-lg border p-3 text-sm ${message.error ? "border-[#ffb4ab] bg-[#ffdad6] text-[#93000a]" : "border-[#a8d5ba] bg-[#d7f5e5] text-[#0b6b3e]"}`}>
          {message.error ? <AlertCircle aria-hidden="true" className="size-5 shrink-0" /> : <CheckCircle2 aria-hidden="true" className="size-5 shrink-0" />}
          {message.text}
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 grid min-h-64 place-items-center rounded-xl bg-white">
          <LoaderCircle aria-hidden="true" className="size-7 animate-spin text-[#395ca5]" />
        </div>
      ) : ruleSets.length === 0 ? (
        <RuleSetSetup onCreated={async () => loadRuleSets()} />
      ) : (
        <>
          <section aria-label="Chọn bộ tiêu chí và phiên bản" className="mt-6 grid gap-4 rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] md:grid-cols-2">
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">BỘ TIÊU CHÍ</span>
              <select value={selectedRuleSetId} onChange={(event) => setSelectedRuleSetId(event.target.value)} className={fieldClass}>
                {ruleSets.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.programId}</option>)}
              </select>
              <span className="mt-1 block text-xs text-[#747782]">{selectedRuleSet?.description}</span>
            </label>
            <label>
              <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">PHIÊN BẢN</span>
              <select value={selectedVersionId} onChange={(event) => setSelectedVersionId(event.target.value)} className={fieldClass}>
                {versions.map((item) => <option key={item.id} value={item.id}>Phiên bản {item.versionNumber} · {item.status === "DRAFT" ? "Bản nháp" : "Đã công bố"}</option>)}
              </select>
            </label>
          </section>

          {showForm && isDraft && (
            <div className="mt-6">
              <CriterionErrorBoundary>
                <CriterionForm key={editing?.id ?? "new"} criterion={editing} onCancel={() => { setEditing(null); setShowForm(false); }} onSave={save} />
              </CriterionErrorBoundary>
            </div>
          )}

          <section className="mt-6 overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]" aria-labelledby="criteria-title">
            <header className="flex flex-col gap-3 border-b border-[#e0e3e6] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="criteria-title" className="text-lg font-semibold">Danh sách tiêu chí</h2>
                <p className="text-[13px] text-[#747782]">{criteria.length} tiêu chí · {selectedVersion?.status === "PUBLISHED" ? "Phiên bản bất biến" : "Đang chỉnh sửa"}</p>
              </div>
              {isDraft && (
                <Button type="button" onClick={() => { setEditing(null); setShowForm(true); }} className="h-10 bg-[#002b6b] text-white hover:bg-[#1a428a]">
                  <Plus aria-hidden="true" /> Thêm tiêu chí
                </Button>
              )}
            </header>
            {criteria.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#434651]">Phiên bản chưa có tiêu chí. Hãy thêm tiêu chí đầu tiên.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left">
                  <thead className="bg-[#f2f4f7] text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
                    <tr><th className="px-4 py-3">TIÊU CHÍ</th><th className="px-4 py-3">ĐIỂM TỐI ĐA</th><th className="px-4 py-3">TRỌNG SỐ</th><th className="px-4 py-3">ĐIỂM MẶC ĐỊNH</th><th className="px-4 py-3">QUY TẮC</th><th className="px-4 py-3 text-right">HÀNH ĐỘNG</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0e3e6]">
                    {criteria.map((criterion) => (
                      <tr key={criterion.id}>
                        <td className="px-4 py-4"><strong className="text-[#002b6b]">{criterion.code}</strong><p className="mt-1 text-sm font-semibold">{criterion.name}</p><p className="text-[13px] text-[#747782]">{criterion.description}</p></td>
                        <td className="px-4 py-4 text-sm">{criterion.maxScore}</td>
                        <td className="px-4 py-4 text-sm">{criterion.weight}</td>
                        <td className="px-4 py-4 text-sm">{criterion.fallbackScore}</td>
                        <td className="px-4 py-4"><span className="rounded-full bg-[#d9e2ff] px-2.5 py-1 text-[12px] font-semibold text-[#1c448c]">{criterion.rules.length} quy tắc</span></td>
                        <td className="px-4 py-4"><div className="flex justify-end gap-2">{isDraft ? <><button type="button" aria-label={`Sửa ${criterion.name}`} onClick={() => { setEditing(criterion); setShowForm(true); }} className="grid size-9 place-items-center rounded-lg hover:bg-[#d9e2ff] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Pencil aria-hidden="true" className="size-4" /></button><button type="button" aria-label={`Xóa ${criterion.name}`} disabled={isBusy} onClick={() => void remove(criterion.id)} className="grid size-9 place-items-center rounded-lg text-[#93000a] hover:bg-[#ffdad6] focus-visible:ring-3 focus-visible:ring-[#ba1a1a]/30"><Trash2 aria-hidden="true" className="size-4" /></button></> : <LockKeyhole aria-label="Đã khóa" className="size-4 text-[#747782]" />}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {isDraft && (
              <footer className="flex flex-col gap-3 border-t border-[#e0e3e6] bg-[#f7f9fc] p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] text-[#434651]">Công bố sẽ kiểm tra lại toàn bộ overlap, gap và giá trị trùng trên server.</p>
                <Button type="button" disabled={isBusy || criteria.length === 0} onClick={() => void publish()} className="h-10 bg-[#0b6b3e] px-4 text-white hover:bg-[#07522f]">
                  {isBusy ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />} Công bố phiên bản
                </Button>
              </footer>
            )}
          </section>
        </>
      )}
    </Page>
  );
}

function RuleSetSetup({ onCreated }: { onCreated: () => Promise<void> }) {
  const [programId, setProgramId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        try {
          await createRuleSet({ programId, name, description });
          await onCreated();
        } catch (cause) {
          setError(scoringErrorMessage(cause));
        } finally {
          setSaving(false);
        }
      }}
      className="mx-auto mt-8 max-w-2xl rounded-xl border border-[#c4c6d2] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
    >
      <h2 className="text-lg font-semibold">Khởi tạo bộ tiêu chí</h2>
      <p className="mt-1 text-sm text-[#434651]">Tạo bộ quy tắc đầu tiên cho chương trình thuộc phạm vi của bạn.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label><span className="mb-1.5 block text-[12px] font-semibold">MÃ CHƯƠNG TRÌNH *</span><input required value={programId} onChange={(event) => setProgramId(event.target.value.toUpperCase().replace(/[^A-Z0-9_.:-]/g, ""))} className={fieldClass} /></label>
        <label><span className="mb-1.5 block text-[12px] font-semibold">TÊN BỘ TIÊU CHÍ *</span><input required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} /></label>
        <label className="sm:col-span-2"><span className="mb-1.5 block text-[12px] font-semibold">MÔ TẢ</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className={`${fieldClass} h-auto py-2`} /></label>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-[#ba1a1a]">{error}</p>}
      <Button type="submit" disabled={saving} className="mt-5 h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]">{saving ? <LoaderCircle className="animate-spin" /> : <Plus />} Tạo bộ tiêu chí</Button>
    </form>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return <main className="min-h-dvh bg-[#f7f9fc] pb-24 pt-24 text-[#191c1e] lg:pl-16 lg:pb-10"><div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">{children}</div></main>;
}
