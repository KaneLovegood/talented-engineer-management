import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { EvaluationCriterionDocument } from '../../scoring/schemas/scoring-criteria.schema';
import type { SaveApplicationDraftDto } from '../dto/save-application-draft.dto';
import type { EvaluationCycleDocument } from '../schemas/program-cycle.schema';
import type { StudentAchievementDocument } from '../schemas/student-achievement.schema';

export interface ValidatedSelectionsResult {
  profile: EvaluationCriterionDocument[];
  selections: Array<{ criterionCode: string; achievementIds: string[] }>;
}

export async function validateDraftSelections(input: {
  cycle: EvaluationCycleDocument;
  dto: SaveApplicationDraftDto;
  profile: EvaluationCriterionDocument[] | null;
  studentAchievementModel: Model<StudentAchievementDocument>;
  studentId: string;
}): Promise<ValidatedSelectionsResult> {
  const { cycle, dto, profile, studentAchievementModel, studentId } = input;
  if (!profile) {
    throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
  }
  const allowedCodes = new Set(profile.map((item) => item.code));
  const seenCodes = new Set<string>();
  const seenPairs = new Set<string>();

  const selections = dto.selections.map((selection) => ({
    criterionCode: selection.criterionCode.trim().toUpperCase(),
    achievementIds: [...new Set(selection.achievementIds)],
  }));

  for (const selection of selections) {
    if (!allowedCodes.has(selection.criterionCode)) {
      throw new BadRequestException(
        `Tiêu chí ${selection.criterionCode} không thuộc đợt xét tuyển.`,
      );
    }
    if (seenCodes.has(selection.criterionCode)) {
      throw new BadRequestException(`Tiêu chí ${selection.criterionCode} bị khai báo lặp.`);
    }
    seenCodes.add(selection.criterionCode);

    if (selection.achievementIds.length > 1) {
      throw new BadRequestException({
        code: 'CRITERION_SINGLE_DECLARATION_ONLY',
        criterionCode: selection.criterionCode,
        message: `Tiêu chí ${selection.criterionCode} chỉ được khai báo tối đa 1 thành tích.`,
      });
    }

    for (const id of selection.achievementIds) {
      const pair = `${selection.criterionCode}:${id}`;
      if (seenPairs.has(pair)) {
        throw new BadRequestException('Thành tích bị chọn trùng.');
      }
      seenPairs.add(pair);
    }
  }

  const achievementIds = [...new Set(selections.flatMap((item) => item.achievementIds))];
  const ownedCount = await studentAchievementModel.countDocuments({
    _id: { $in: achievementIds },
    studentId,
  });
  if (ownedCount !== achievementIds.length) {
    throw new NotFoundException('Không tìm thấy một hoặc nhiều thành tích khả dụng.');
  }

  const customCriteria = new Map(
    profile
      .filter((criterion) => criterion.achievementTypeId)
      .map((criterion) => [criterion.code, criterion.achievementTypeId]),
  );

  if (customCriteria.size) {
    const achievements = await studentAchievementModel
      .find({ _id: { $in: achievementIds }, studentId })
      .select({
        _id: 1,
        achievementTypeId: 1,
        declarationCycleId: 1,
        declarationCriterionCode: 1,
      })
      .lean()
      .exec();
    const achMap = new Map(achievements.map((item) => [item._id, item]));

    for (const selection of selections) {
      const wrongContext = selection.achievementIds.some((id) => {
        const item = achMap.get(id);
        return (
          item?.declarationCycleId &&
          (item.declarationCycleId !== cycle._id ||
            item.declarationCriterionCode !== selection.criterionCode)
        );
      });
      if (wrongContext) {
        throw new BadRequestException({
          code: 'CRITERION_DECLARATION_CONTEXT_MISMATCH',
          message:
            'Khai báo thuộc đợt hoặc tiêu chí khác. Vui lòng tái sử dụng qua kho để khai báo theo biểu mẫu hiện tại.',
        });
      }

      const requiredTypeId = customCriteria.get(selection.criterionCode);
      if (
        requiredTypeId &&
        selection.achievementIds.some((id) => achMap.get(id)?.achievementTypeId !== requiredTypeId)
      ) {
        throw new BadRequestException(
          `Tiêu chí ${selection.criterionCode} chỉ nhận thành tích khai báo theo đúng biểu mẫu của tiêu chí.`,
        );
      }
    }
  }

  return { profile, selections };
}
