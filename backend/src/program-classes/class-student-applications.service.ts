import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';

export interface ClassStudentApplicationSummary {
  attemptNumber: number;
  criteriaCount: number;
  cycleAcademicYear: string | null;
  cycleId: string;
  cycleName: string;
  cycleRoundNumber: number;
  cycleType: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  evidenceCount: number;
  hasApplicationForm: boolean;
  hasPaperForm: boolean;
  hasStudyPlan: boolean;
  id: string;
  outcomeStatus: string | null;
  rank: number | null;
  status: string;
  submissionMethod: 'ONLINE' | 'PAPER';
  submittedAt: string | null;
  totalScore: number;
}

function parseDecimalScore(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  const parsed = Number(value?.toString?.() ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function hasStudyPlanContent(studyPlan: Record<string, unknown> | null | undefined): boolean {
  if (!studyPlan || typeof studyPlan !== 'object') {
    return false;
  }
  const goals = studyPlan.studyGoals;
  const items = studyPlan.items;
  return Boolean(
    (typeof goals === 'string' && goals.trim().length > 0) ||
      (Array.isArray(items) && items.length > 0),
  );
}

/**
 * Loads concise summaries of all applications submitted by a student within a program
 * so the staff student profile page can expose quick access to submitted criteria & forms.
 */
@Injectable()
export class ClassStudentApplicationsService {
  constructor(
    @Optional()
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel?: Model<ApplicationDocument>,
    @Optional()
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel?: Model<EvaluationCycleDocument>,
  ) {}

  async findStudentApplications(
    programId: string,
    studentId: string,
  ): Promise<ClassStudentApplicationSummary[]> {
    if (!this.applicationModel || !this.cycleModel) {
      return [];
    }

    const cycles = await this.cycleModel
      .find({ deletedAt: null, programId })
      .select({ _id: 1, academicYear: 1, name: 1, roundNumber: 1, type: 1 })
      .lean()
      .exec();

    if (cycles.length === 0) {
      return [];
    }

    const cycleById = new Map(cycles.map((cycle) => [String(cycle._id), cycle]));
    const apps = await this.applicationModel
      .find({
        evaluationCycleId: { $in: Array.from(cycleById.keys()) },
        studentId,
      })
      .select({
        _id: 1,
        applicationForm: 1,
        applicationPdfFileId: 1,
        attachedAchievements: 1,
        attemptNumber: 1,
        createdAt: 1,
        evaluationCycleId: 1,
        outcomeStatus: 1,
        paperFormFileId: 1,
        rank: 1,
        scoreBreakdown: 1,
        status: 1,
        studyPlan: 1,
        submissionMethod: 1,
        submittedAt: 1,
        totalScore: 1,
      })
      .sort({ submittedAt: -1, createdAt: -1 })
      .lean()
      .exec();

    return apps.map((app) => {
      const cycle = cycleById.get(String(app.evaluationCycleId));
      const attached = Array.isArray(app.attachedAchievements) ? app.attachedAchievements : [];
      const uniqueCriteria = new Set(
        attached.map((item) => String(item.criterionCode ?? '').trim()).filter(Boolean),
      );
      if (uniqueCriteria.size === 0 && Array.isArray(app.scoreBreakdown)) {
        for (const row of app.scoreBreakdown) {
          const code = String((row as { criterionCode?: string })?.criterionCode ?? '').trim();
          if (code) {
            uniqueCriteria.add(code);
          }
        }
      }

      const submissionMethod: 'ONLINE' | 'PAPER' =
        app.submissionMethod === 'PAPER' ? 'PAPER' : 'ONLINE';
      const hasFormObject = Boolean(
        app.applicationForm &&
          typeof app.applicationForm === 'object' &&
          Object.keys(app.applicationForm).length > 0,
      );

      return {
        attemptNumber: app.attemptNumber ?? 1,
        criteriaCount: uniqueCriteria.size,
        cycleAcademicYear: cycle?.academicYear ?? null,
        cycleId: String(app.evaluationCycleId),
        cycleName: cycle?.name ?? 'Đợt xét tuyển',
        cycleRoundNumber: cycle?.roundNumber ?? 1,
        cycleType: (cycle?.type as 'ADMISSION' | 'PROMOTION' | 'COMPLETION') ?? 'ADMISSION',
        evidenceCount: attached.length,
        hasApplicationForm:
          hasFormObject || Boolean(app.applicationPdfFileId) || submissionMethod === 'ONLINE',
        hasPaperForm: Boolean(app.paperFormFileId) || submissionMethod === 'PAPER',
        hasStudyPlan: hasStudyPlanContent(app.studyPlan),
        id: String(app._id),
        outcomeStatus: app.outcomeStatus ?? null,
        rank: app.rank ?? null,
        status: app.status,
        submissionMethod,
        submittedAt: app.submittedAt ? new Date(app.submittedAt).toISOString() : null,
        totalScore: parseDecimalScore(app.totalScore),
      };
    });
  }
}
