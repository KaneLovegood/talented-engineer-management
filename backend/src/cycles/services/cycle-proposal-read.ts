import { NotFoundException } from '@nestjs/common';
import type { Connection, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { ApplicationAchievementDocument } from '../../achievements/schemas/application-achievement.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { FacultyDocument } from '../../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { CycleAccess } from './cycle-access';
import { currentAttemptsOf } from './cycle-mapper';

/** Đọc đề xuất trúng tuyển + ứng viên, tách từ program-cycles.service.ts (không đổi logic). */
export class CycleProposalRead {
  constructor(
    private readonly connection: Connection,
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly access: CycleAccess,
  ) {}

  async getCycleProposal(user: AuthUser, cycleId: string) {
    await this.access.requireCycleInReadScope(user, cycleId);
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    const faculty = program?.facultyCode
      ? await this.facultyModel.findOne({ code: program.facultyCode }).lean().exec()
      : null;

    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    const currentAttempts = currentAttemptsOf(applications);

    const studentIds = Array.from(
      new Set(currentAttempts.map((app) => app.studentId).filter(Boolean)),
    );
    const studentUsers =
      studentIds.length && typeof this.authUserModel?.find === 'function'
        ? await this.authUserModel
            .find({ _id: { $in: studentIds } })
            .select({ _id: 1, name: 1, institutionalCode: 1, email: 1 })
            .lean()
            .exec()
        : [];
    const studentMap = new Map(studentUsers.map((u) => [String(u._id), u]));

    const userIdsToFetch = [
      cycle.proposal?.proposedByUserId,
      cycle.proposal?.academicAffairsReviewedByUserId,
      cycle.proposal?.academicAffairsReturnedByUserId,
      cycle.proposal?.rectorReviewedByUserId,
      cycle.proposal?.publishedByUserId,
    ].filter((id): id is string => typeof id === 'string' && id.length > 0);

    const staffUsers = userIdsToFetch.length
      ? await this.authUserModel
          .find({ _id: { $in: userIdsToFetch } })
          .select({ _id: 1, name: 1, email: 1 })
          .lean()
          .exec()
      : [];
    const staffMap = new Map(staffUsers.map((u) => [String(u._id), u]));

    const proposedCandidateSet = new Set(cycle.proposal?.proposedCandidateIds ?? []);

    const activeEnrollments =
      studentIds.length && typeof this.enrollmentModel?.find === 'function'
        ? await this.enrollmentModel
            .find({
              programId: cycle.programId,
              status: 'ACTIVE',
              classId: { $ne: null },
              studentId: { $in: studentIds },
            })
            .lean()
            .exec()
        : [];
    const enrollmentMap = new Map(activeEnrollments.map((e) => [String(e.studentId), e]));
    const classIds = Array.from(
      new Set(activeEnrollments.map((e) => String(e.classId)).filter(Boolean)),
    );
    const classes =
      classIds.length > 0 && typeof this.connection?.collection === 'function'
        ? await (typeof this.connection.collection('program_classes')?.find === 'function'
            ? this.connection
                .collection('program_classes')
                .find({ _id: { $in: classIds } } as any)
                .toArray()
            : [])
        : [];
    const classMap = new Map(classes.map((c: any) => [String(c._id), c]));

    // Batch fetch legacy achievements for applications without embedded attachedAchievements
    const appIdsNeedingLegacy = currentAttempts
      .filter(
        (app: any) =>
          !Array.isArray(app.attachedAchievements) || app.attachedAchievements.length === 0,
      )
      .map((app) => app._id);
    const legacyAchievements =
      appIdsNeedingLegacy.length > 0 && typeof this.applicationAchievementModel?.find === 'function'
        ? await this.applicationAchievementModel
            .find({ applicationId: { $in: appIdsNeedingLegacy } })
            .lean()
            .exec()
        : [];
    const legacyByAppId = new Map<string, any[]>();
    for (const ach of legacyAchievements) {
      const list = legacyByAppId.get(ach.applicationId) ?? [];
      list.push(ach);
      legacyByAppId.set(ach.applicationId, list);
    }

    const candidates = currentAttempts.map((app) => {
      const student = studentMap.get(String(app.studentId));
      const appForm = (app.applicationForm as Record<string, any>) || {};
      const snapshot = (app.studentProfileSnapshot as Record<string, any>) || {};

      let score = 0;
      if (app.totalScore !== undefined && app.totalScore !== null) {
        const raw =
          typeof app.totalScore === 'object' && '$numberDecimal' in (app.totalScore as any)
            ? (app.totalScore as any).$numberDecimal
            : (app.totalScore.toString?.() ?? String(app.totalScore));
        score = Number(raw) || 0;
      }
      if (score === 0 && Array.isArray(app.scoreBreakdown) && app.scoreBreakdown.length > 0) {
        score = app.scoreBreakdown.reduce(
          (sum: number, row: any) => sum + (Number(row.score) || 0),
          0,
        );
      }
      score = Math.round(score * 100) / 100;

      // Extract achievements and proofs from attachedAchievements or legacy applicationAchievementModel
      const appAny = app as any;
      const attached =
        Array.isArray(appAny.attachedAchievements) && appAny.attachedAchievements.length > 0
          ? appAny.attachedAchievements
          : (legacyByAppId.get(app._id) ?? []);

      const candidateAchievements: Array<{
        category: 'ACADEMIC' | 'TRAINING' | 'LANGUAGE' | 'RESEARCH' | 'OTHER';
        criterionCode?: string;
        criterionName?: string;
        files: Array<{ fileId: string; originalName: string; url: string }>;
        id?: string;
        score?: number;
        sourceAchievementId?: string;
        title: string;
        value: string;
      }> = [];

      let academicScore = String(appForm.academicResult || snapshot.gpa || '');
      let conductScore = String(appForm.trainingResult || snapshot.trainingPoints || '');
      let languageCert = String(appForm.languageResult || snapshot.languageCertificate || '');
      let researchAchievements = String(
        appForm.researchResult || snapshot.scientificResearch || '',
      );

      for (const att of attached as any[]) {
        const snap = (att.achievementSnapshot || att.snapshot || {}) as Record<string, any>;
        const title = snap.title || att.achievementTypeName || 'Minh chứng';
        const lowerTitle = title.toLowerCase();

        let value = '';
        if (snap.attributes && typeof snap.attributes === 'object') {
          const vals = Object.values(snap.attributes).filter(
            (v) => v !== null && v !== undefined && String(v).trim() !== '',
          );
          if (vals.length > 0) {
            value = String(vals[0]);
          }
        }
        if (!value && snap.numericValue !== null && snap.numericValue !== undefined) {
          value = String(snap.numericValue);
        }
        if (!value && snap.textValue) {
          value = String(snap.textValue);
        }

        const files = Array.isArray(snap.files)
          ? snap.files.map((f: any) => ({
              fileId: f.fileId,
              originalName: f.originalName || 'Tệp đính kèm',
              url: f.url || `/api/achievement-evidence/${f.fileId}/download`,
            }))
          : [];

        let category: 'ACADEMIC' | 'TRAINING' | 'LANGUAGE' | 'RESEARCH' | 'OTHER' = 'OTHER';
        if (
          lowerTitle.includes('học tập') ||
          lowerTitle.includes('học lực') ||
          lowerTitle.includes('gpa') ||
          lowerTitle.includes('tín chỉ')
        ) {
          category = 'ACADEMIC';
          if (!academicScore || academicScore === '—') {
            if (lowerTitle.includes('gpa') || lowerTitle.includes('học lực')) {
              academicScore = value;
            }
          }
        } else if (lowerTitle.includes('rèn luyện')) {
          category = 'TRAINING';
          if (!conductScore || conductScore === '—') {
            conductScore = value;
          }
        } else if (
          lowerTitle.includes('ngoại ngữ') ||
          lowerTitle.includes('tiếng anh') ||
          lowerTitle.includes('toeic') ||
          lowerTitle.includes('ielts') ||
          lowerTitle.includes('vstep')
        ) {
          category = 'LANGUAGE';
          if (!languageCert || languageCert === '—') {
            languageCert = value ? `${title} (${value})` : title;
          }
        } else if (
          lowerTitle.includes('nghiên cứu') ||
          lowerTitle.includes('nckh') ||
          lowerTitle.includes('khoa học') ||
          lowerTitle.includes('bài báo')
        ) {
          category = 'RESEARCH';
          if (!researchAchievements || researchAchievements === '—') {
            researchAchievements = value ? `${title}: ${value}` : title;
          }
        }

        candidateAchievements.push({
          category,
          criterionCode: att.criterionCode,
          criterionName: title,
          files,
          id: att.id || att._id,
          sourceAchievementId: att.sourceAchievementId,
          title,
          value,
        });
      }

      if (Array.isArray(app.scoreBreakdown)) {
        for (const row of app.scoreBreakdown as any[]) {
          const cat = String(row.category || '').toUpperCase();
          const name = String(row.criterionName || row.name || '').toLowerCase();
          const s = row.score !== undefined ? String(row.score) : '';
          if (cat === 'ACADEMIC' || name.includes('học tập') || name.includes('gpa')) {
            if (!academicScore || academicScore === '—') {
              academicScore = s;
            }
          } else if (cat === 'TRAINING' || name.includes('rèn luyện')) {
            if (!conductScore || conductScore === '—') {
              conductScore = s;
            }
          } else if (
            cat === 'LANGUAGE' ||
            name.includes('ngoại ngữ') ||
            name.includes('tiếng anh')
          ) {
            if (!languageCert || languageCert === '—') {
              languageCert = s;
            }
          } else if (
            cat === 'RESEARCH' ||
            name.includes('nghiên cứu') ||
            name.includes('khoa học')
          ) {
            if (!researchAchievements || researchAchievements === '—') {
              researchAchievements = s;
            }
          }
        }
      }

      const enrollment = enrollmentMap.get(String(app.studentId));
      const assignedClass = enrollment?.classId ? classMap.get(String(enrollment.classId)) : null;
      const isClassAssigned =
        app.outcomeStatus === 'CLASS_ASSIGNED' ||
        app.status === 'CLASS_ASSIGNED' ||
        Boolean(assignedClass);

      const isProposed =
        proposedCandidateSet.size > 0 ? proposedCandidateSet.has(app._id) : isClassAssigned;

      return {
        id: app._id,
        studentId: app.studentId,
        studentCode:
          student?.institutionalCode ||
          appForm.studentCode ||
          snapshot.studentCode ||
          snapshot.institutionalCode ||
          '—',
        name:
          student?.name || appForm.fullName || snapshot.fullName || snapshot.name || 'Sinh viên',
        className:
          assignedClass?.code ||
          assignedClass?.name ||
          appForm.className ||
          snapshot.className ||
          '—',
        major: appForm.majorName || snapshot.majorName || program?.name || '—',
        academicScore: academicScore || '—',
        conductScore: conductScore || '—',
        languageCert: languageCert || '—',
        researchAchievements: researchAchievements || '—',
        achievements: candidateAchievements,
        totalScore: score,
        rank: app.rank ?? null,
        status: app.status,
        outcomeStatus: app.outcomeStatus ?? null,
        isProposed,
        note: String((appForm as any)?.note || (appForm as any)?.notes || '') || '',
      };
    });

    const filteredCandidates =
      cycle.proposal?.status && cycle.proposal.status !== 'DRAFT' && proposedCandidateSet.size > 0
        ? candidates.filter((c) => proposedCandidateSet.has(c.id))
        : candidates.filter(
            (c) =>
              c.outcomeStatus === 'CLASS_ASSIGNED' ||
              c.status === 'CLASS_ASSIGNED' ||
              enrollmentMap.has(String(c.studentId)),
          );

    filteredCandidates.sort((a, b) => {
      if (b.totalScore !== a.totalScore) {
        return b.totalScore - a.totalScore;
      }
      if (a.rank && b.rank) {
        return a.rank - b.rank;
      }
      return a.name.localeCompare(b.name);
    });

    const quota = cycle.quota ?? 0;
    let approvedRankCounter = 0;
    const rankedCandidates = filteredCandidates.map((c, idx) => {
      const stt = idx + 1;
      let recommendationStatus = 'Không trúng tuyển';
      if (c.status === 'APPROVED' || c.status === 'CLASS_ASSIGNED' || c.isProposed) {
        approvedRankCounter++;
        if (!quota || approvedRankCounter <= quota) {
          recommendationStatus = 'Trúng tuyển';
        } else if (approvedRankCounter <= quota + 5) {
          recommendationStatus = 'Dự bị';
        } else {
          recommendationStatus = 'Trúng tuyển (Ngoài chỉ tiêu)';
        }
      }
      return {
        ...c,
        stt,
        recommendationStatus,
      };
    });

    const proposal = cycle.proposal ?? { status: 'DRAFT', proposedCandidateIds: [] };

    return {
      cycle: {
        id: cycle._id,
        name: cycle.name,
        academicYear: cycle.academicYear,
        quota: cycle.quota,
        type: cycle.type,
        roundNumber: cycle.roundNumber,
        status: cycle.status,
        programId: cycle.programId,
        programName: program?.name || cycle.programId,
        facultyName:
          faculty?.name ||
          (program?.facultyCode ? `Khoa ${program.facultyCode}` : 'Khoa Công nghệ Thông tin'),
        publishedAt: cycle.publishedAt ? new Date(cycle.publishedAt).toISOString() : null,
      },
      proposal: {
        status: proposal.status || 'DRAFT',
        proposedCandidateIds: proposal.proposedCandidateIds || [],
        proposedAt: proposal.proposedAt ? new Date(proposal.proposedAt).toISOString() : null,
        proposedBy: proposal.proposedByUserId
          ? staffMap.get(proposal.proposedByUserId) || null
          : null,
        proposalNotes: proposal.proposalNotes || null,

        academicAffairsReviewedAt: proposal.academicAffairsReviewedAt
          ? new Date(proposal.academicAffairsReviewedAt).toISOString()
          : null,
        academicAffairsReviewedBy: proposal.academicAffairsReviewedByUserId
          ? staffMap.get(proposal.academicAffairsReviewedByUserId) || null
          : null,
        academicAffairsNotes: proposal.academicAffairsNotes || null,

        rectorDecision: proposal.rectorDecision || null,
        rectorReviewedAt: proposal.rectorReviewedAt
          ? new Date(proposal.rectorReviewedAt).toISOString()
          : null,
        rectorReviewedBy: proposal.rectorReviewedByUserId
          ? staffMap.get(proposal.rectorReviewedByUserId) || null
          : null,
        rectorNotes: proposal.rectorNotes || null,
        rectorDecisionNo: proposal.rectorDecisionNo || null,
        rectorDecisionDate: proposal.rectorDecisionDate
          ? new Date(proposal.rectorDecisionDate).toISOString()
          : null,
        rectorSignerName: proposal.rectorSignerName || 'Hiệu trưởng',

        academicAffairsReturnedAt: proposal.academicAffairsReturnedAt
          ? new Date(proposal.academicAffairsReturnedAt).toISOString()
          : null,
        academicAffairsReturnedBy: proposal.academicAffairsReturnedByUserId
          ? staffMap.get(proposal.academicAffairsReturnedByUserId) || null
          : null,
        academicAffairsReturnNotes: proposal.academicAffairsReturnNotes || null,

        publishedAt: proposal.publishedAt ? new Date(proposal.publishedAt).toISOString() : null,
        publishedBy: proposal.publishedByUserId
          ? staffMap.get(proposal.publishedByUserId) || null
          : null,
      },
      candidates: rankedCandidates,
      stats: {
        totalCandidates: candidates.length,
        approvedCount: candidates.filter(
          (c) => c.status === 'APPROVED' || c.status === 'CLASS_ASSIGNED',
        ).length,
        proposedCount: rankedCandidates.filter((c) => c.isProposed).length,
        quota: cycle.quota,
      },
    };
  }
}
