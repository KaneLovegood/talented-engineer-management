# Standardize Pure Scoring and Program Cycles Domain Naming

## Status
Accepted

## Context
The database collections and backend schemas previously used mixed and inconsistent lexical terms for evaluation cycles, scoring rule sets, evaluation criteria, and scoring rules:
- `evaluation_cycles` (Evaluation domain)
- `scoring_rule_sets` (Scoring domain)
- `scoring_rule_set_versions` (Scoring domain)
- `evaluation_criteria` (Evaluation domain)
- `scoring_rules` (Scoring domain)

This lexical drift caused confusion when navigating parent-child relationships across the domain model.

## Decision
We standardize the domain vocabulary and database collection names into a single consistent hierarchy aligned with the `scoring/` codebase module directory structure based on **Pure `Scoring` & `Program Cycles`**:

1. **`program_cycles`** (formerly `evaluation_cycles`): Manages operational execution windows for admission, promotion, or completion.
2. **`scoring_sets`** (formerly `scoring_rule_sets` / `criteria_sets`): Root entity for major-owned or institution-wide rubric packages.
3. **`scoring_set_versions`** (formerly `scoring_rule_set_versions` / `criteria_set_versions`): Versioned snapshots of a scoring set.
4. **`scoring_criteria`** (formerly `evaluation_criteria` / `criteria`): Single measurable evaluation dimensions within a scoring set version.
5. **`scoring_rules`** (formerly `scoring_rules` / `criteria_scoring_rules`): Specific score conversion rules per criterion.

## Consequences
- Eliminates ambiguity and aligns 1-to-1 with backend (`backend/src/scoring`) and frontend (`frontend/src/features/scoring`) directory structure.
- Provides natural foreign key naming: `programId` -> `scoringSetId` -> `scoringSetVersionId` -> `scoringCriterionId`.
- Requires updating database collection names, Mongoose entity schemas, DTOs, API endpoints, services, repository methods, unit tests, and frontend type definitions.
