# Program model migration

Run from `backend` using the intended database configuration (`MONGODB_URI`, optional `MONGODB_DATABASE`).

1. `pnpm migrate:program-model` performs read-only preflight. Every class must have a positive integer capacity. Scoring cohorts must be `K<number>`; UUIDs, conflicting fields and duplicate active scoring sets stop migration.
2. Stop application writes before `pnpm migrate:program-model --apply`. Deploy backend and frontend together: scoring APIs now use `entryCohortCode`; the Program class-capacity endpoint and ProgramVersion fields have been removed.
3. The migration replaces scoring uniqueness indexes, migrates scoring cohorts and removes legacy Program/enrollment fields in a transaction. Existing `program_versions` documents remain untouched as historical data; runtime code no longer reads or writes them.
4. `pnpm build` then `pnpm check:program-model` verifies persistence, allocation, rollback, concurrency, status audit and deleted-class history in a separate temporary database, which it drops afterwards. It requires a transaction-capable MongoDB deployment.

Allocation writes serialize through a Program revision in the same transaction. No occupancy counter needs backfilling; per-class reservations can replace this lock if contention becomes significant.
