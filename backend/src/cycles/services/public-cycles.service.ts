import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../../achievements/schemas/program-cycle.schema';
import {
  type FacultyDocument,
  FacultyEntity,
  flattenFacultyMajors,
} from '../../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';

export type PublicCyclePhase = 'ACCEPTING' | 'PAUSED' | 'REVIEWING' | 'UPCOMING';

export interface PublicActiveCycleItem {
  academicYear: string;
  applicationEndAt: string;
  applicationStartAt: string;
  description: string | null;
  entryCohortCode: string | null;
  id: string;
  intakePaused: boolean;
  majorName: string | null;
  name: string;
  phase: PublicCyclePhase;
  programName: string | null;
  roundNumber: number;
  type: 'ADMISSION' | 'COMPLETION' | 'PROMOTION' | 'SUPPLEMENTARY_RECRUITMENT';
}

export interface PublicActiveCyclesResponse {
  items: PublicActiveCycleItem[];
  totalActive: number;
}

const MAX_PUBLIC_CYCLES = 6;

function resolveCyclePhase(
  now: Date,
  startAt: Date,
  endAt: Date,
  intakePaused: boolean,
): PublicCyclePhase {
  if (intakePaused) {
    return 'PAUSED';
  }
  if (now.getTime() < startAt.getTime()) {
    return 'UPCOMING';
  }
  if (now.getTime() <= endAt.getTime()) {
    return 'ACCEPTING';
  }
  return 'REVIEWING';
}

@Injectable()
export class PublicCyclesService {
  constructor(
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
  ) {}

  async listLatestActiveCycles(): Promise<PublicActiveCyclesResponse> {
    const baseFilter = { deletedAt: null, status: 'IN_PROGRESS' as const };

    const [totalActive, cycles] = await Promise.all([
      this.cycleModel.countDocuments(baseFilter),
      this.cycleModel
        .find(baseFilter)
        .sort({ createdAt: -1, applicationStartAt: -1 })
        .limit(MAX_PUBLIC_CYCLES)
        .select({
          _id: 1,
          academicYear: 1,
          applicationEndAt: 1,
          applicationStartAt: 1,
          description: 1,
          intakePaused: 1,
          name: 1,
          programId: 1,
          roundNumber: 1,
          type: 1,
        })
        .lean(),
    ]);

    if (cycles.length === 0) {
      return { items: [], totalActive: 0 };
    }

    const programIds = Array.from(new Set(cycles.map((cycle) => cycle.programId).filter(Boolean)));
    const [programs, faculties] = await Promise.all([
      this.programModel
        .find({ _id: { $in: programIds } })
        .select({ _id: 1, entryCohortCode: 1, majorCode: 1, name: 1 })
        .lean(),
      this.facultyModel.find({ isActive: true }).select({ code: 1, majors: 1 }).lean(),
    ]);

    const programMap = new Map(programs.map((program) => [String(program._id), program]));
    const majorNameByCode = new Map(
      flattenFacultyMajors(faculties).map((major) => [major.code.toUpperCase(), major.name]),
    );

    const now = new Date();
    const items: PublicActiveCycleItem[] = cycles.map((cycle) => {
      const program = programMap.get(cycle.programId);
      const startAt = new Date(cycle.applicationStartAt);
      const endAt = new Date(cycle.applicationEndAt);
      const intakePaused = Boolean(cycle.intakePaused);
      const majorName = program?.majorCode
        ? (majorNameByCode.get(program.majorCode.toUpperCase()) ?? null)
        : null;

      return {
        academicYear: cycle.academicYear,
        applicationEndAt: endAt.toISOString(),
        applicationStartAt: startAt.toISOString(),
        description: cycle.description?.trim() || null,
        entryCohortCode: program?.entryCohortCode ?? null,
        id: String(cycle._id),
        intakePaused,
        majorName,
        name: cycle.name,
        phase: resolveCyclePhase(now, startAt, endAt, intakePaused),
        programName: program?.name ?? null,
        roundNumber: cycle.roundNumber,
        type: cycle.type,
      };
    });

    return { items, totalActive };
  }
}
