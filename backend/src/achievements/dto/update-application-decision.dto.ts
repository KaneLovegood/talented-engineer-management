import { IsIn } from 'class-validator';

export const APPLICATION_REVIEW_DECISIONS = [
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;

export type ApplicationReviewDecision = (typeof APPLICATION_REVIEW_DECISIONS)[number];

export class UpdateApplicationDecisionDto {
  @IsIn(APPLICATION_REVIEW_DECISIONS)
  status!: ApplicationReviewDecision;
}
