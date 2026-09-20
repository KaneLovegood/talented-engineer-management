# KSTN Implementation Gap Analysis

This document identifies the gap between the existing KSTN system architecture and the requirements of the Unified Recruitment, Achievement & Promotion Workflow specification.

---

## 1. Feature Analysis & Reuse Matrix

| Conceptual Requirement | Existing Abstraction | Status / Action Plan |
| :--- | :--- | :--- |
| **KSTN Program** | `ProgramEntity` | **Reuse:** Maps unique `majorCode` + `entryCohortCode`. |
| **Recruitment Round** | `EvaluationCycleEntity` | **Extend:** Supports `ADMISSION` and `PROMOTION`. Need to ensure `SUPPLEMENTARY_RECRUITMENT` is supported (either via configuration or a new enum type). |
| **Dynamic Form Templates** | `AchievementTypeEntity` | **Reuse & Extend:** Leverage `attributesSchema` (`AchievementAttributeField[]`) to generate dynamic forms for both students and reviewers. |
| **Student Achievement** | `StudentAchievementEntity` | **Reuse:** Stores values inside `attributes: Record<string, unknown>` pointing to an `AchievementType`. |
| **KSTN Application** | `ApplicationEntity` | **Reuse:** Keeps snapshot of student profile, selected achievements, score breakdown, and rank. |
| **Promotion Result** | `ApplicationEntity` or new entity | **New / Refactor:** The spec states that **Flow 2 (Promotion Review) must not create a new Application**. We need to verify if the existing `ApplicationEntity` is reused for promotion with `result: 'PROMOTED'` or if we need a separate progression history. |
| **Template Versioning** | `schemas` array inside `AchievementTypeEntity` | **Extend:** Support template version pinning at submission time to protect historical achievements from new updates. |
| **Audit Logs** | `AuditLogEntity` | **Reuse:** Log transitions of cycles, achievements, and applications. |
| **Scoring / Ranking** | `ScoringModule` | **Reuse:** Map eligibility rules to the versioned scoring criteria. |

---

## 2. Identified Gaps

### Backend (API & Business Logic)
1. **Supplementary Recruitment Type:** If not already supported, extend `EvaluationCycle` types to support `SUPPLEMENTARY_RECRUITMENT` cleanly.
2. **Promotion Flow Isolation:** Ensure promotion submissions do not generate a standard `ApplicationEntity` if designed otherwise, or structure `ApplicationEntity` to act purely as a progression audit container without enrollment side effects.
3. **Template Version Gating:** Ensure that when a student submits an achievement, it snapshots and pins the current `attributesSchemaVersion` so future admin template updates do not break validation of existing submissions.
4. **Scope Gating in DB Queries:** Enforce Layer 3 (Data Scope/ABAC) database-level queries on all newly exposed endpoints.

### Frontend (UI & UX)
1. **Admin Achievement Form Builder:** Create `achievement-templates-builder.tsx` in `frontend/src/features/scoring/components/` to configure dynamic field schemas.
2. **Student Portal Redesign:** Redesign `frontend/src/features/applications/components/` and `frontend/src/features/achievements/` into a unified workspace highlighting status, actions, and deadlines.
3. **Dedicated Promotion Page:** Implement a progress tracking page for promotion cycles.
4. **PIC Workspace:** Update coordinators' workspace to filter achievements and applications by cycle type, status, faculty, and major scope.
