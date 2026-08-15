# KSTN Domain Reference

The complete normative source is [`docs/for_agents/KSTN_Agent_Spec_EN.md`](../../../docs/for_agents/KSTN_Agent_Spec_EN.md). Read that file when exact fields, enums, API examples, acceptance criteria, or open business questions are needed.

## Core model

`StudentProfile` owns reusable `StudentAchievement` records. An `EvaluationCycle` represents ADMISSION, PROMOTION, or COMPLETION and references one immutable `ScoringRuleSetVersion`. A student creates at most one `Application` per cycle. Submission creates application, achievement, student, and evidence snapshots. Reviews, scores, decisions, status transitions, and publication events are historical records.

## State and effective-date rules

- Account: `PENDING_VERIFICATION` -> `ACTIVE` only after email verification.
- Achievement: `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, or `NEEDS_SUPPLEMENT`.
- Application: `DRAFT` -> `SUBMITTED` -> `UNDER_REVIEW` -> `SCORED` -> `APPROVED`/`REJECTED` -> `PUBLISHED`; supplementation returns through `NEEDS_SUPPLEMENT` and `RESUBMITTED`.
- Cycle: `DRAFT`, `SCHEDULED`, `OPEN`, `CLOSED`, `UNDER_REVIEW`, `RESULT_READY`, `PUBLISHED`, or `CANCELLED`.
- Admission/promotion is not effective until result publication.

## Required persistence guarantees

Use unique constraints for institutional code, normalized institutional email, `(evaluationCycleId, studentId)`, and one active enrollment per student/program. Store itemized scores and rank/decision snapshots. Use audit records for reviews, overrides, publication, and progression. Published cycles and historical results are immutable.

## Security baseline

Hash passwords and verification tokens, rate-limit authentication and verification endpoints, prevent account enumeration, validate file type/size/ownership, enforce role and scope authorization, and reject client-controlled role, score, rank, or decision values.

## Open questions

Do not assume answers for GPA boundaries, below-minimum GPA behavior, tie-breakers, achievement reuse, publication accumulation, caps, promotion quotas/failure, retention/removal, supplementation rounds, withdrawal, date windows, file policies, visibility before publication, waitlists, appeals, or approval hierarchy. Surface the question when it affects the requested change.
