# KSTN DATABASE SETUP GUIDE FOR AGENTS

**Version:** 1.1
**Target environment:** MongoDB for development  
**Future migration target:** MySQL  
**Audience:** AI coding agents, backend agents, database agents, DevOps agents, QA agents  
**Purpose:** Define exactly how agents must initialize, validate, seed, index, and maintain the KSTN database based on the approved Mermaid ERD.

---

## 1. Scope

This document instructs agents how to set up the KSTN database for development.

The approved data model is assumed to already exist in a separate Mermaid ERD file.

For faculty/major/program scope, role codes, criteria ownership, and criteria
inheritance, this guide must follow the normative
[KSTN Agent Specification](KSTN_Agent_Spec_EN.md), especially Parts 1, 6, and 7.
That specification supersedes legacy names or relationships in an older ERD.

Agents must:

1. Use MongoDB during the development stage.
2. Preserve a relational-style structure to reduce future migration cost to MySQL.
3. Create collections, validators, indexes, seed data, and migration scripts.
4. Keep the setup reproducible across developer machines and deployment environments.
5. Avoid database design shortcuts that would make future MySQL migration difficult.
6. Treat application snapshots and published results as immutable historical records.
7. Use explicit schema validation despite MongoDB being schema-flexible.

---

## 2. Required Technology Choices

Recommended stack:

```text
Database: MongoDB
ODM: Mongoose
Backend: NestJS
Migration strategy: custom migration scripts or migrate-mongo
ID strategy: UUIDv7 stored as string
Date storage: UTC
Decimal storage: Decimal128
JSON-like data: native MongoDB objects and arrays
```

Agents may use Prisma with MongoDB only if the project has already standardized on Prisma.

Do not mix multiple database access layers in the same backend.

Example of an invalid setup:

```text
Mongoose for users
Prisma for applications
Native MongoDB driver for scoring
```

Use one primary data access strategy.

---

## 3. Environment Variables

Create an environment template:

```env
NODE_ENV=development

MONGODB_URI=mongodb://localhost:27017
MONGODB_DATABASE=kstn_dev

MONGODB_REPLICA_SET=

JWT_ACCESS_SECRET=replace_me
JWT_REFRESH_SECRET=replace_me

EMAIL_VERIFICATION_BASE_URL=http://localhost:3000/verify-email
EMAIL_VERIFICATION_TOKEN_TTL_MINUTES=30

FILE_STORAGE_PROVIDER=local
FILE_STORAGE_BASE_PATH=./uploads

DEFAULT_TIMEZONE=Asia/Ho_Chi_Minh
```

Production secrets must never be committed.

Create:

```text
.env.example
.env.development
.env.test
.env.production
```

Only `.env.example` may be committed.

---

## 4. Local MongoDB Setup

### 4.1. Docker Compose

Recommended local setup:

```yaml
services:
  mongodb:
    image: mongo:8
    container_name: kstn-mongodb
    restart: unless-stopped
    ports:
      - "27017:27017"
    environment:
      MONGO_INITDB_ROOT_USERNAME: root
      MONGO_INITDB_ROOT_PASSWORD: root_password
    volumes:
      - kstn_mongo_data:/data/db
    command:
      - mongod
      - --replSet
      - rs0
      - --bind_ip_all

volumes:
  kstn_mongo_data:
```

Start MongoDB:

```bash
docker compose up -d mongodb
```

Initialize the replica set:

```bash
docker exec -it kstn-mongodb mongosh \
  -u root \
  -p root_password \
  --authenticationDatabase admin
```

Then run:

```javascript
rs.initiate({
  _id: "rs0",
  members: [
    {
      _id: 0,
      host: "localhost:27017"
    }
  ]
});
```

Use a replica set even in development because the system requires transactions for:

- Application submission.
- Result publication.
- Enrollment creation.
- Promotion updates.
- Audit logging.

### 4.2. Development connection string

Example:

```env
MONGODB_URI=mongodb://root:root_password@localhost:27017/?replicaSet=rs0&authSource=admin
MONGODB_DATABASE=kstn_dev
```

---

## 5. Naming Conventions

### 5.1. Collection names

Use plural snake_case collection names:

```text
users
student_profiles
staff_profiles
email_verification_tokens
password_reset_tokens
auth_sessions
roles
permissions
role_permissions
role_assignments
organizational_units
majors
academic_terms
student_term_results
programs
program_versions
criteria_profiles
criteria_profile_versions
courses
program_courses
achievement_types
student_achievements
files
achievement_files
scoring_rule_sets
scoring_rule_versions
evaluation_criteria
scoring_rules
evaluation_cycles
applications
application_achievements
application_achievement_revisions
achievement_reviews
application_score_items
application_reviews
application_status_history
program_enrollments
enrollment_progression_history
notifications
audit_logs
```

### 5.2. Field names

Use snake_case consistently in MongoDB.

Correct:

```text
institutional_email
created_at
evaluation_cycle_id
current_kstn_year
```

Avoid mixing:

```text
institutionalEmail
created_at
evaluationCycleId
```

### 5.3. Enum values

Use uppercase snake_case.

Examples:

```text
PENDING_VERIFICATION
UNDER_REVIEW
NUMERIC_RANGE
SCIENTIFIC_PUBLICATION
```

---

## 6. ID Strategy

Use UUIDv7 generated by the application layer.

Store IDs as strings.

Example:

```text
019b4b32-7b84-7ad2-97cb-4d91c6f7f684
```

Reasons:

- Database-independent.
- Easy migration to MySQL.
- Time-sortable.
- Avoids coupling to MongoDB `ObjectId`.
- Can be generated before insertion.

Agents must not mix UUID strings and ObjectId references.

Incorrect:

```text
users._id = UUID string
student_profiles.user_id = ObjectId
```

All primary keys and foreign key-like references must use the same format.

---

## 7. Date and Time Rules

All timestamps must be stored in UTC.

Required conventions:

```text
created_at
updated_at
deleted_at
published_at
submitted_at
reviewed_at
decided_at
```

Never store formatted date strings such as:

```text
21/07/2026 14:30
```

Store a MongoDB `Date`.

Timezone conversion must happen at the API or frontend layer.

Business timezone:

```text
Asia/Ho_Chi_Minh
```

---

## 8. Decimal Rules

Use `Decimal128` for:

- GPA.
- Scores.
- Maximum scores.
- Minimum required scores.
- Conduct scores.
- Credit-related decimal values if needed.

Do not use JavaScript floating-point values directly for business-critical scores.

Example:

```typescript
import { Types } from 'mongoose';

const gpa = Types.Decimal128.fromString('3.50');
```

When returning API responses, convert Decimal128 to string or a safely rounded number.

Recommended API format:

```json
{
  "cumulativeGpa": "3.50",
  "totalScore": "18.00"
}
```

---

## 9. JSON and Snapshot Storage Rules

MongoDB object data must be stored as native objects.

Correct:

```json
{
  "student_profile_snapshot": {
    "student_code": "23456712",
    "full_name": "Nguyen Van A",
    "major_code": "SE",
    "current_university_year": 2
  }
}
```

Incorrect:

```json
{
  "student_profile_snapshot": "{\"student_code\":\"23456712\"}"
}
```

Use native objects for:

```text
objectives
field_schema
attributes
student_profile_snapshot
achievement_snapshot
evidence_snapshot
recognized_attributes
raw_value
recognized_value
old_data
new_data
```

These can later migrate to MySQL `JSON` columns.

---

## 10. Mongoose Base Schema Rules

Every schema should use:

```typescript
{
  collection: 'collection_name',
  versionKey: false,
  strict: true,
  timestamps: false
}
```

Agents must explicitly define:

```text
created_at
updated_at
```

Do not rely on implicit names such as:

```text
createdAt
updatedAt
```

unless the entire project consistently maps them.

Recommended reusable base fields:

```typescript
@Prop({ type: Date, required: true, default: () => new Date() })
created_at: Date;

@Prop({ type: Date, required: true, default: () => new Date() })
updated_at: Date;
```

Soft-deletable entities should include:

```typescript
@Prop({ type: Date, default: null })
deleted_at: Date | null;
```

---

## 11. Required Collections and Setup Order

Collections should be initialized in the following order.

### Phase 1 — Identity and authorization

```text
users
email_verification_tokens
password_reset_tokens
auth_sessions
roles
permissions
role_permissions
role_assignments
```

### Phase 2 — Organization and profiles

```text
organizational_units
majors
student_profiles
staff_profiles
```

### Phase 3 — Academic and program data

```text
academic_terms
student_term_results
programs
program_versions
criteria_profiles
criteria_profile_versions
courses
program_courses
```

### Phase 4 — Achievement and files

```text
achievement_types
student_achievements
files
achievement_files
```

### Phase 5 — Scoring

```text
scoring_rule_sets
scoring_rule_versions
evaluation_criteria
scoring_rules
```

### Phase 6 — Evaluation

```text
evaluation_cycles
applications
application_achievements
application_achievement_revisions
achievement_reviews
application_score_items
application_reviews
application_status_history
```

### Phase 7 — Enrollment and support

```text
program_enrollments
enrollment_progression_history
notifications
audit_logs
```

---

## 12. MongoDB Validators

MongoDB collection validators should be created for critical collections.

Do not rely only on Mongoose validation.

Example for `users`:

```javascript
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: [
        "_id",
        "institutional_code",
        "institutional_email",
        "password_hash",
        "person_type",
        "status",
        "created_at",
        "updated_at"
      ],
      properties: {
        _id: {
          bsonType: "string"
        },
        institutional_code: {
          bsonType: "string",
          minLength: 1
        },
        institutional_email: {
          bsonType: "string",
          pattern: "^[^@]+@[^@]+$"
        },
        password_hash: {
          bsonType: "string"
        },
        person_type: {
          enum: ["STUDENT", "STAFF"]
        },
        status: {
          enum: [
            "PENDING_VERIFICATION",
            "ACTIVE",
            "LOCKED",
            "DISABLED"
          ]
        },
        email_verified_at: {
          bsonType: ["date", "null"]
        },
        created_at: {
          bsonType: "date"
        },
        updated_at: {
          bsonType: "date"
        }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});
```

Create equivalent validators for at least:

```text
users
evaluation_cycles
applications
student_achievements
application_achievement_revisions
application_score_items
program_enrollments
enrollment_progression_history
```

---

## 13. Required Unique Indexes

Create all indexes through migration scripts.

### 13.1. Users

```javascript
db.users.createIndex(
  { institutional_code: 1 },
  {
    unique: true,
    name: "uq_users_institutional_code"
  }
);

db.users.createIndex(
  { institutional_email: 1 },
  {
    unique: true,
    name: "uq_users_institutional_email"
  }
);
```

### 13.2. Profiles

```javascript
db.student_profiles.createIndex(
  { user_id: 1 },
  {
    unique: true,
    name: "uq_student_profiles_user_id"
  }
);

db.staff_profiles.createIndex(
  { user_id: 1 },
  {
    unique: true,
    name: "uq_staff_profiles_user_id"
  }
);
```

### 13.3. Organization and programs

```javascript
db.organizational_units.createIndex(
  { code: 1 },
  {
    unique: true,
    name: "uq_organizational_units_code"
  }
);

db.majors.createIndex(
  { code: 1 },
  {
    unique: true,
    name: "uq_majors_code"
  }
);

db.programs.createIndex(
  { code: 1 },
  {
    unique: true,
    name: "uq_programs_code"
  }
);

db.program_versions.createIndex(
  { program_id: 1, version_code: 1 },
  {
    unique: true,
    name: "uq_program_versions_program_version"
  }
);

db.criteria_profiles.createIndex(
  { origin_major_id: 1, code: 1 },
  {
    unique: true,
    name: "uq_criteria_profiles_origin_major_code"
  }
);

db.criteria_profile_versions.createIndex(
  { criteria_profile_id: 1, version_number: 1 },
  {
    unique: true,
    name: "uq_criteria_profile_versions_profile_version"
  }
);

db.courses.createIndex(
  { code: 1 },
  {
    unique: true,
    name: "uq_courses_code"
  }
);

db.program_courses.createIndex(
  { program_version_id: 1, course_id: 1 },
  {
    unique: true,
    name: "uq_program_courses_version_course"
  }
);
```

### 13.4. Scoring

```javascript
db.scoring_rule_sets.createIndex(
  { criteria_profile_id: 1, code: 1 },
  {
    unique: true,
    name: "uq_scoring_rule_sets_criteria_profile_code"
  }
);

db.scoring_rule_versions.createIndex(
  { rule_set_id: 1, version_number: 1 },
  {
    unique: true,
    name: "uq_scoring_rule_versions_version"
  }
);

db.evaluation_criteria.createIndex(
  { scoring_rule_version_id: 1, code: 1 },
  {
    unique: true,
    name: "uq_evaluation_criteria_version_code"
  }
);
```

### 13.5. Cycles and applications

```javascript
db.evaluation_cycles.createIndex(
  { code: 1 },
  {
    unique: true,
    name: "uq_evaluation_cycles_code"
  }
);

db.applications.createIndex(
  { application_no: 1 },
  {
    unique: true,
    name: "uq_applications_application_no"
  }
);

db.applications.createIndex(
  { evaluation_cycle_id: 1, student_id: 1 },
  {
    unique: true,
    name: "uq_applications_cycle_student"
  }
);

db.application_achievements.createIndex(
  { application_id: 1, source_achievement_id: 1 },
  {
    unique: true,
    name: "uq_application_achievements_source"
  }
);

db.application_achievement_revisions.createIndex(
  { application_achievement_id: 1, revision_number: 1 },
  {
    unique: true,
    name: "uq_application_achievement_revisions_revision"
  }
);
```

### 13.6. Academic results

```javascript
db.student_term_results.createIndex(
  { student_id: 1, academic_term_id: 1 },
  {
    unique: true,
    name: "uq_student_term_results_student_term"
  }
);
```

### 13.7. Enrollment

MongoDB does not support a traditional partial unique rule with a calculated active marker unless explicitly designed.

Recommended:

```javascript
db.program_enrollments.createIndex(
  { student_id: 1, program_version_id: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: {
        $in: ["ACTIVE", "PROBATION", "SUSPENDED"]
      }
    },
    name: "uq_program_enrollments_active"
  }
);
```

---

## 14. Required Performance Indexes

```javascript
db.applications.createIndex(
  { evaluation_cycle_id: 1, workflow_status: 1 },
  { name: "ix_applications_cycle_status" }
);

db.applications.createIndex(
  { evaluation_cycle_id: 1, total_final_score: -1 },
  { name: "ix_applications_cycle_score" }
);

db.applications.createIndex(
  { student_id: 1, created_at: -1 },
  { name: "ix_applications_student_created" }
);

db.student_achievements.createIndex(
  {
    student_id: 1,
    achievement_type_id: 1,
    base_verification_status: 1
  },
  { name: "ix_student_achievements_student_type_status" }
);

db.application_achievements.createIndex(
  { application_id: 1, current_review_status: 1 },
  { name: "ix_application_achievements_review_status" }
);

db.achievement_reviews.createIndex(
  { reviewer_user_id: 1, reviewed_at: -1 },
  { name: "ix_achievement_reviews_reviewer" }
);

db.notifications.createIndex(
  { user_id: 1, is_read: 1, created_at: -1 },
  { name: "ix_notifications_user_read_created" }
);

db.audit_logs.createIndex(
  { entity_type: 1, entity_id: 1, created_at: -1 },
  { name: "ix_audit_logs_entity_created" }
);

db.role_assignments.createIndex(
  { user_id: 1, role_id: 1, status: 1 },
  { name: "ix_role_assignments_user_role_status" }
);
```

---

## 15. TTL Indexes

Use TTL indexes only for temporary technical data.

```javascript
db.email_verification_tokens.createIndex(
  { expires_at: 1 },
  {
    expireAfterSeconds: 0,
    name: "ttl_email_verification_tokens"
  }
);

db.password_reset_tokens.createIndex(
  { expires_at: 1 },
  {
    expireAfterSeconds: 0,
    name: "ttl_password_reset_tokens"
  }
);

db.auth_sessions.createIndex(
  { expires_at: 1 },
  {
    expireAfterSeconds: 0,
    name: "ttl_auth_sessions"
  }
);
```

Do not use TTL indexes for:

```text
applications
audit_logs
notifications
achievement revisions
published results
enrollment history
```

---

## 16. Seed Data

Create deterministic seed scripts.

Recommended files:

```text
database/
  seeds/
    001_roles.seed.ts
    002_permissions.seed.ts
    003_role_permissions.seed.ts
    004_organizational_units.seed.ts
    005_achievement_types.seed.ts
    006_default_admin.seed.ts
```

### 16.1. Default roles

Seed at least:

```text
SYSTEM_ADMINISTRATOR
FACULTY_ADMINISTRATOR
SCHOOL_LEADERSHIP
ACADEMIC_AFFAIRS_REPRESENTATIVE
MAJOR_HEAD
KSTN_PROGRAM_COORDINATOR
FACULTY_LEADERSHIP_REPRESENTATIVE
STUDENT
```

### 16.2. Default achievement types

Seed at least:

```text
GPA
FOREIGN_LANGUAGE_CERTIFICATE
SCIENTIFIC_PUBLICATION
RESEARCH_PROJECT
ACADEMIC_AWARD
COMPETITION_AWARD
OTHER
```

### 16.3. Seed behavior

Seed scripts must be idempotent.

Correct:

```typescript
await collection.updateOne(
  { code: 'STUDENT' },
  {
    $setOnInsert: {
      _id: generateUuidV7(),
      code: 'STUDENT',
      name: 'Student',
      status: 'ACTIVE',
      created_at: now,
      updated_at: now
    }
  },
  { upsert: true }
);
```

Do not insert duplicate records on every run.

---

## 17. Migration Structure

Recommended structure:

```text
database/
  migrations/
    001_create_core_collections.ts
    002_create_auth_indexes.ts
    003_create_program_indexes.ts
    004_create_scoring_indexes.ts
    005_create_application_indexes.ts
    006_create_ttl_indexes.ts
  seeds/
  scripts/
    migrate.ts
    rollback.ts
    seed.ts
    reset-dev.ts
```

Each migration must include:

```text
id
description
up()
down()
```

Example:

```typescript
export const migration = {
  id: '005_create_application_indexes',
  description: 'Create application uniqueness and query indexes',

  async up(db: Db): Promise<void> {
    await db.collection('applications').createIndex(
      { evaluation_cycle_id: 1, student_id: 1 },
      {
        unique: true,
        name: 'uq_applications_cycle_student'
      }
    );
  },

  async down(db: Db): Promise<void> {
    await db.collection('applications').dropIndex(
      'uq_applications_cycle_student'
    );
  }
};
```

Never edit an already-applied migration in a shared environment.

Create a new migration instead.

---

## 18. Migration Tracking

Create a collection:

```text
database_migrations
```

Recommended document:

```json
{
  "_id": "005_create_application_indexes",
  "description": "Create application indexes",
  "applied_at": "2026-07-21T08:00:00.000Z",
  "checksum": "..."
}
```

Migration execution rules:

1. Sort migrations by ID.
2. Skip already-applied migrations.
3. Stop immediately on failure.
4. Never mark a failed migration as successful.
5. Print a clear execution summary.

---

## 19. Transaction Requirements

### 19.1. Application submission transaction

The following must occur in one transaction:

1. Validate cycle status is `OPEN`.
2. Validate application dates.
3. Validate student eligibility.
4. Validate one application per cycle.
5. Create or update the application.
6. Create immutable student profile snapshot.
7. Create achievement snapshot revisions.
8. Change workflow status to `SUBMITTED`.
9. Insert application status history.
10. Insert audit log.

### 19.2. Result publication transaction

The following must occur in one transaction:

1. Validate the cycle is ready for publication.
2. Freeze final scores.
3. Freeze final rankings.
4. Freeze final decisions.
5. Create program enrollment for admitted students.
6. Create progression history for promoted students.
7. Update active enrollment state.
8. Mark applications as published.
9. Mark evaluation cycle as published.
10. Create notifications.
11. Create audit logs.

Any failure must roll back the whole operation.

---

## 20. Snapshot Rules

Snapshots must be immutable after submission.

Required application snapshot data:

```text
student_profile_snapshot
achievement_snapshot
evidence_snapshot
recognized_value
matched_scoring_rule_id
score_breakdown
```

Agents must not update a previous snapshot in place.

For supplementation:

1. Keep the existing revision.
2. Create a new `application_achievement_revision`.
3. Increment `revision_number`.
4. Review the new revision.
5. Preserve the old review history.

---

## 21. Soft Delete Rules

Use soft delete only for master or user-maintained data where history matters.

Recommended soft-delete collections:

```text
users
organizational_units
majors
programs
courses
student_achievements
files
```

Do not soft-delete by default:

```text
audit_logs
application_status_history
achievement_reviews
application_score_items
enrollment_progression_history
```

Historical collections should be append-only.

Queries for active records must include:

```javascript
{ deleted_at: null }
```

or:

```javascript
{ deleted_at: { $exists: false } }
```

Choose one convention and use it consistently.

Recommended convention:

```text
deleted_at = null
```

---

## 22. Referential Integrity in MongoDB

MongoDB does not enforce foreign keys.

Agents must implement application-level checks for all references.

Before inserting a child entity, validate that the parent exists.

Examples:

```text
student_profiles.user_id -> users._id
applications.evaluation_cycle_id -> evaluation_cycles._id
application_score_items.criterion_id -> evaluation_criteria._id
program_enrollments.student_id -> student_profiles._id
```

Deletion rules must be explicit.

Recommended behavior:

- Prevent deletion when dependent records exist.
- Prefer `DISABLED`, `ARCHIVED`, or soft delete.
- Never cascade-delete historical applications or scoring records.
- Never delete a scoring rule version used by a cycle.
- Never delete a program version with applications or enrollments.

---

## 23. Scoring Rule Validation

Before publishing a scoring rule version:

1. Validate all required criteria exist.
2. Validate numeric ranges.
3. Detect overlapping ranges.
4. Detect missing required boundaries.
5. Detect duplicate category matches.
6. Validate maximum scores.
7. Validate aggregation method.
8. Validate all referenced achievement types.
9. Prevent changes after version publication.

Example invalid GPA rules:

```text
3.2 <= GPA <= 3.3
3.3 <= GPA < 3.5
```

These overlap at `3.3`.

Example incomplete rules:

```text
3.2 <= GPA <= 3.3
3.3 < GPA < 3.5
GPA > 3.5
```

These do not cover `GPA == 3.5`.

The setup must include unit tests for rule validation.

---

## 24. Recommended Database Scripts

Add package scripts:

```json
{
  "scripts": {
    "db:migrate": "tsx database/scripts/migrate.ts",
    "db:rollback": "tsx database/scripts/rollback.ts",
    "db:seed": "tsx database/scripts/seed.ts",
    "db:reset:dev": "tsx database/scripts/reset-dev.ts",
    "db:indexes": "tsx database/scripts/ensure-indexes.ts",
    "db:validate": "tsx database/scripts/validate-database.ts"
  }
}
```

`db:reset:dev` must be blocked in production.

Example protection:

```typescript
if (process.env.NODE_ENV === 'production') {
  throw new Error('Database reset is forbidden in production');
}
```

---

## 25. Database Validation Script

Create a validation script that checks:

```text
Required collections exist
Required indexes exist
Unique indexes are enabled
TTL indexes are configured
Seed roles exist
Seed permissions exist
Achievement types exist
No duplicate institutional codes exist
No duplicate emails exist
No duplicate cycle applications exist
No published cycle references a draft scoring version
No application references missing snapshots
No active enrollment duplicates exist
```

The script must exit with a non-zero status on failure.

Example output:

```text
[PASS] users collection exists
[PASS] uq_users_institutional_email exists
[PASS] required roles seeded
[FAIL] 2 applications missing student_profile_snapshot
```

---

## 26. Test Database

Use a separate database:

```env
MONGODB_DATABASE=kstn_test
```

Test rules:

- Never use the development database for automated tests.
- Clear the test database before each test suite or use isolated test transactions.
- Seed only the minimum required data.
- Test unique constraints.
- Test transaction rollback.
- Test snapshot immutability.
- Test scoring rule boundary validation.
- Test admission enrollment creation.
- Test promotion history creation.

---

## 27. Backup and Restore

Development environments may use simple dump and restore scripts.

Backup:

```bash
mongodump \
  --uri="$MONGODB_URI" \
  --db="$MONGODB_DATABASE" \
  --out="./backups/$(date +%Y%m%d_%H%M%S)"
```

Restore:

```bash
mongorestore \
  --uri="$MONGODB_URI" \
  --db="$MONGODB_DATABASE" \
  --drop \
  ./backups/<backup-folder>/<database-name>
```

Production backup strategy must include:

- Scheduled backups.
- Retention policy.
- Restore testing.
- Encryption.
- Restricted access.

---

## 28. Logging Rules

Database logs must not expose:

```text
password hashes
refresh tokens
verification tokens
reset tokens
full authentication payloads
sensitive file URLs
```

Allowed operational logs:

```text
migration ID
collection name
index name
transaction result
document count
elapsed time
```

---

## 29. Future MySQL Migration Compatibility

To reduce migration cost:

1. Use UUID strings, not ObjectId.
2. Use separate collections for entities that will become tables.
3. Do not embed unbounded arrays.
4. Use native objects only for snapshot and flexible metadata.
5. Keep explicit `_id` references.
6. Avoid polymorphic references where possible.
7. Use explicit enum strings.
8. Keep timestamps and audit history.
9. Use Decimal128 for values that will become `DECIMAL`.
10. Define unique indexes equivalent to future unique constraints.

Likely MySQL mappings:

```text
Mongo string UUID -> CHAR(36) or BINARY(16)
Mongo Decimal128 -> DECIMAL
Mongo Date -> DATETIME(3)
Mongo object -> JSON
Mongo collection -> table
Mongo unique index -> UNIQUE constraint
Mongo application reference -> FOREIGN KEY
```

---

## 30. Agent Setup Procedure

Agents must execute the following sequence.

### Step 1

Read:

```text
KSTN business requirements
KSTN agent specification
Approved Mermaid ERD
This database setup guide
```

### Step 2

Create MongoDB configuration.

### Step 3

Create migration infrastructure.

### Step 4

Create collections and validators.

### Step 5

Create indexes.

### Step 6

Create idempotent seeds.

### Step 7

Run migrations.

### Step 8

Run seeds.

### Step 9

Run database validation.

### Step 10

Run integration tests.

Expected commands:

```bash
docker compose up -d mongodb
npm run db:migrate
npm run db:seed
npm run db:validate
npm run test:e2e
```

---

## 31. Definition of Done

Database setup is complete only when:

- MongoDB runs through Docker Compose.
- Replica set is enabled.
- All approved collections exist.
- Critical validators are active.
- All required unique indexes exist.
- All performance indexes exist.
- TTL indexes exist for temporary tokens and sessions.
- Seed data is idempotent.
- Migration tracking works.
- Application submission transaction passes tests.
- Result publication transaction passes tests.
- Snapshot immutability passes tests.
- Scoring rule validation passes tests.
- Database validation script returns success.
- No sensitive secrets are committed.
- The setup is documented in the project README.

---

## 32. Prohibited Agent Actions

Agents must not:

```text
1. Replace the approved schema without explaining and documenting the change.
2. Use MongoDB ObjectId for some collections and UUID for others.
3. Store JSON as escaped strings.
4. Store passwords or tokens in plaintext.
5. Skip unique indexes.
6. Depend only on frontend validation.
7. Update historical snapshots in place.
8. Delete published applications or progression history.
9. Hard-code GPA thresholds or publication scores.
10. Hard-code KSTN duration or cycle quota.
11. Publish partial results outside a transaction.
12. Create a second application for the same student and cycle.
13. Activate accounts before email verification.
14. Trust client-provided roles, scores, ranks, or final decisions.
15. Run destructive reset scripts in production.
```

---

## 33. Final Agent Directive

The MongoDB implementation must behave like a strongly controlled relational system while preserving MongoDB flexibility for immutable snapshots and dynamic achievement metadata.

The implementation must optimize for:

```text
Data integrity
Auditability
Historical immutability
Configurable scoring
Reliable transactions
Future MySQL migration
```

When a business rule is unresolved, the agent must stop and surface the question instead of silently inventing behavior.
