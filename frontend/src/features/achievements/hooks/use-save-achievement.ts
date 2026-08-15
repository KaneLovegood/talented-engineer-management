'use client';

import { useCallback, useRef, useState } from 'react';

import { deleteAchievementEvidence, uploadAchievementEvidence } from '../api/achievements.api';
import type { AchievementEvidence } from '../types/achievement.types';

export interface PendingEvidenceUpload {
  achievementId: string;
  file: File;
  progress: number;
  error: string | null;
}

export function useSaveAchievement() {
  const controllers = useRef(new Map<string, AbortController>());
  const [uploads, setUploads] = useState<Record<string, PendingEvidenceUpload>>({});

  const uploadFiles = useCallback(async (achievementId: string, files: File[]) => {
    setUploads((current) => ({
      ...current,
      ...Object.fromEntries(
        files.map((file) => [
          `${achievementId}:${file.name}`,
          { achievementId, file, progress: 0, error: null },
        ]),
      ),
    }));
    return Promise.allSettled(
      files.map(async (file) => {
        const uploadKey = `${achievementId}:${file.name}`;
        const controller = new AbortController();
        controllers.current.set(uploadKey, controller);
        try {
          const evidence = await uploadAchievementEvidence(achievementId, file, undefined, {
            signal: controller.signal,
            onProgress: (progress) =>
              setUploads((current) => ({
                ...current,
                [uploadKey]: { achievementId, file, progress, error: null },
              })),
          });
          setUploads((current) => {
            const next = { ...current };
            delete next[uploadKey];
            return next;
          });
          return evidence;
        } catch (error) {
          setUploads((current) => ({
            ...current,
            [uploadKey]: {
              achievementId,
              file,
              progress: current[uploadKey]?.progress ?? 0,
              error: 'Tải lên thất bại',
            },
          }));
          throw error;
        } finally {
          controllers.current.delete(uploadKey);
        }
      }),
    );
  }, []);

  const replaceEvidence = useCallback(
    async (achievementId: string, files: File[], removed: AchievementEvidence[]) => {
      const results = await uploadFiles(achievementId, files);
      if (results.some((result) => result.status === 'rejected')) {
        return results;
      }
      await Promise.all(removed.map((evidence) => deleteAchievementEvidence(evidence.fileId)));
      return results;
    },
    [uploadFiles],
  );

  return {
    uploads,
    uploadFiles,
    replaceEvidence,
    cancelUpload: (name: string) => controllers.current.get(name)?.abort(),
  };
}
