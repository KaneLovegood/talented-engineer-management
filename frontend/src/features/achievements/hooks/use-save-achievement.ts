"use client";

import { useCallback, useRef, useState } from "react";

import type { AchievementEvidence } from "../achievement.types";
import { deleteAchievementEvidence, uploadAchievementEvidence } from "../achievements-api";

export interface PendingEvidenceUpload {
  file: File;
  progress: number;
  error: string | null;
}

export function useSaveAchievement() {
  const controllers = useRef(new Map<string, AbortController>());
  const [uploads, setUploads] = useState<Record<string, PendingEvidenceUpload>>({});

  const uploadFiles = useCallback(async (achievementId: string, files: File[]) => {
    setUploads((current) => ({ ...current, ...Object.fromEntries(files.map((file) => [file.name, { file, progress: 0, error: null }])) }));
    return Promise.allSettled(files.map(async (file) => {
      const controller = new AbortController();
      controllers.current.set(file.name, controller);
      try {
        return await uploadAchievementEvidence(achievementId, file, undefined, {
          signal: controller.signal,
          onProgress: (progress) => setUploads((current) => ({ ...current, [file.name]: { file, progress, error: null } })),
        });
      } catch (error) {
        setUploads((current) => ({ ...current, [file.name]: { file, progress: current[file.name]?.progress ?? 0, error: "Tải lên thất bại" } }));
        throw error;
      } finally {
        controllers.current.delete(file.name);
      }
    }));
  }, []);

  const replaceEvidence = useCallback(async (achievementId: string, files: File[], removed: AchievementEvidence[]) => {
    const results = await uploadFiles(achievementId, files);
    if (results.some((result) => result.status === "rejected")) {return results;}
    await Promise.all(removed.map((evidence) => deleteAchievementEvidence(evidence.fileId)));
    return results;
  }, [uploadFiles]);

  return { uploads, uploadFiles, replaceEvidence, cancelUpload: (name: string) => controllers.current.get(name)?.abort() };
}
