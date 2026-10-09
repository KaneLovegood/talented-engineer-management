# Field conventions

Schema changes must not add a second persisted copy of an identifier without a
migration and synchronized read/write paths.

Run the read-only dump audit from `backend/` with
`pnpm exec tsx src/migrations/audit-dump-fields.ts ../db/kstn`. In this backup,
`role_permissions` originally had 87 rows storing both `scope` and `scopes`: 41
had an empty `scopes` array and relied on `scope`, while the other 46 had a
nonempty array whose values included `scope`. All 8 `language_certificates` ID/code pairs
and 8 `language_certificate_schemes` ID/code pairs resolve to the same catalog
record; no mismatches were found. The backup contains no normalization rules,
enrollments, or extraction confirmations, so their data cannot be verified here.

On 2026-10-08 the local MongoDB collection and `db/kstn/role_permissions.bson`
were migrated: all 87 rows now store only `scopes`. Originals were backed up
outside the repository in the `opencode` temporary directory (one EJSON file
and one BSON file). New writers persist only `scopes`, and readers retain the
legacy fallback for databases not yet migrated. For other deployments, use
`pnpm migrate:role-permission-scopes` from `backend/` to preview, then run
`pnpm migrate:role-permission-scopes --apply --backup <path>` after deploying
the updated backend. The migration refuses inconsistent rows.

| Data                    | Persisted source                                          | API alias / other meaning                                                                                    |
| ----------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Student account         | `students.accountId` → `users._id`                        | Expose `userId` through a response mapper if needed. `studentCode` is the student number, not an ID.         |
| Student email           | `users.institutionalEmail`                                | `students.publishedFields` controls whether it is returned; the student profile does not store another copy. |
| Student major           | `students.majorId` → `majors._id`                         | Registration accepts `majorCode`, resolves it to the ID; `users.majorCodes` holds authorization scopes.      |
| Admission cycle         | `program_enrollments.entryCycleId` → `program_cycles._id` | Expose `admissionCycleId` in responses if needed; do not persist both.                                       |
| Extraction confirmation | `extraction_confirmations.status`                         | Values are `ACCEPTED`, `EDITED`, `REJECTED`; no second persisted confirmation status.                        |
| Normalization           | `ruleSetCode`, `targetFramework`                          | Rule set identity and output scale have different meanings; do not merge them.                               |
| Staff avatar            | `avatarStorageKey`                                        | Derive URL for the response rather than storing another URL in `staff_profiles`.                             |

`program_versions` appears in the backup but no longer has a backend schema;
`staff_profiles` has a schema but is absent from that backup. These differences
require checking the deployed database before any data migration. The schema
alone does not establish that legacy data can be dropped.

Soft deletion in `programs`, `majors`, `organizational_units`, and `roles` is
not implemented. These collections still use their existing `status` or
`isActive` fields; adding `deletedAt` would require changing readers, writers,
and indexes together.
