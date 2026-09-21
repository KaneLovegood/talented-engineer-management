# Current Architecture - KSTN Program Management

## Current Architecture
```text
Current Architecture
├── Frontend
│   ├── Framework: React (Next.js App Router)
│   ├── Component Library: Tailwind CSS, Lucide icons, shadcn/ui components (radix-ui under the hood)
│   ├── State & Data Fetching: React Query, React Hook Form
│   └── Path: frontend/src/
├── Backend
│   ├── Framework: NestJS (REST API architecture)
│   ├── Modular Structure: AuthModule, UsersModule, ProgramsModule, AchievementsModule, ScoringModule, RolesModule
│   └── Path: backend/src/
├── Database
│   ├── Provider: MongoDB
│   ├── ODM: Mongoose (defined schemas for entities)
│   └── Path: backend/src/.../schemas/
├── Authentication
│   ├── Protocol: JWT (AccessToken & RefreshToken rotated automatically via HTTP-only Cookies)
│   └── Concurrency Store: auth_sessions collection (grace window of 15 seconds)
├── Authorization
│   ├── Model: 3-Layer Access Control
│   │   ├── Layer 1: Authentication Guard (JwtAuthGuard/AccessTokenGuard)
│   │   ├── Layer 2: RBAC (Roles Guard and @Roles() / @RequirePermission() decorators)
│   │   └── Layer 3: ABAC / Data Isolation (db-level filters for faculty/major/program scopes, returns 404 on out-of-scope queries)
│   └── Scope resolution: derived from DB-assigned user roles & permissions
├── File Storage
│   ├── Location: Local filesystem storage
│   └── Reference: MongoDB `files` collection (`FileEntity`) with mimeType, storageKey, sizeBytes, checksum
├── Existing Student Features
│   ├── Portal: frontend/src/features/achievements/ (Intake batch, evidence upload, confirm candidates)
│   └── Applications: frontend/src/features/applications/ (apply, select achievements, submit)
├── Existing Admin Features
│   ├── Management: frontend/src/features/users/ (coordinators assignment, roles, user list)
│   └── Configurations: frontend/src/features/programs/ and frontend/src/features/scoring/ (programs, rubrics, rulesets)
└── Existing Approval Features
    ├── Review Workflow: KSTN Coordinator and Major Head reviews achievements, validates snapshots, calculates scores, ranks, and publishes results.
```

---

## Architecture Reuse & Mapping Analysis

Following the core principle of **Reuse > Refactor > Create New**, we mapping the conceptual elements of the KSTN specifications to the already implemented codebase abstractions:

| Conceptual Feature | Database Entity / Code abstraction | Status / Reuse Strategy |
| :--- | :--- | :--- |
| **KSTN Program** | `ProgramEntity` (`backend/src/programs/schemas/program.schema.ts`) | **Fully Reuse:** Represents a unique KSTN program scoped by Major + Entry Cohort Code (e.g. `SE/K18`). |
| **Recruitment Round** | `EvaluationCycleEntity` (`backend/src/achievements/schemas/program-cycle.schema.ts`) | **Fully Reuse:** Configures execution window, type (`ADMISSION`, `PROMOTION`, `COMPLETION`), quota, and dates. |
| **Achievement Template** | `AchievementTypeEntity` (`backend/src/achievements/schemas/achievement-type.schema.ts`) | **Fully Reuse:** Contains code, name, and `attributesSchema` (`AchievementAttributeField[]`) defining the dynamic fields for inputs. |
| **Admin Form Builder** | UI components mapping to `AchievementType` mutations | **Reuse & Extend:** Implement UI in Admin section to allow CRUD of `AchievementType` and dynamic fields configuration. |
| **Student Achievement** | `StudentAchievementEntity` (`backend/src/achievements/schemas/student-achievement.schema.ts`) | **Fully Reuse:** Holds dynamic values in `attributes: Record<string, unknown>` and links to `AchievementTypeEntity`. |
| **Student Application** | `ApplicationEntity` (`backend/src/achievements/schemas/application.schema.ts`) | **Fully Reuse:** Captures student profile snapshot, selected achievements, total calculated score, rank, and status. |
| **State Machine** | `APPLICATION_STATUSES` & `ACHIEVEMENT_STATUSES` | **Fully Reuse:** Implemented state limits (DRAFT -> SUBMITTED -> UNDER_REVIEW -> APPROVED/REJECTED/NEEDS_SUPPLEMENT). |
| **Audit Logging** | `AuditLogEntity` (`backend/src/database/schemas/audit-log.schema.ts`) | **Fully Reuse:** Active audit service recording actor, action, target entity, old/new states, and timestamp. |
| **File Validation** | `FileEntity` & upload endpoints | **Fully Reuse:** Standard file verification for originalName, mimeType, checksum, and size. |

---

## Gap Analysis

Based on the codebase audit, the core structural models and services are already implemented, but we have the following gaps to connect:
1. **Dynamic Form Builder UI:** Admin pages currently lack a structured UI for constructing/editing `attributesSchema` on `AchievementType`.
2. **Promotion Review UI & Logic:** The backend supports the `PROMOTION` cycle type, but the frontend needs dedicated views to display promotion rounds, let enrolled students submit progression achievements, and let PICs evaluate them without creating a new KSTN enrollment.
3. **Supplementary Recruitment Round:** Standard ADMISSION flow can be reused but needs clear labelling and route distinction for `SUPPLEMENTARY_RECRUITMENT` rounds.
4. **PIC Dashboard Enhancements:** Consolidate filters for scopes (faculty, major) and add export options (Excel/CSV) if supported.
