# Standardize Criteria and Program Cycles Domain Naming

## Status
Accepted

## Context
The database collections and backend schemas previously used mixed and inconsistent lexical terms for evaluation cycles, scoring rule sets, evaluation criteria, and scoring rules:
- `evaluation_cycles` (Evaluation domain)
- `scoring_rule_sets` (Scoring domain)
- `scoring_rule_set_versions` (Scoring domain)
- `evaluation_criteria` (Evaluation domain)
- `scoring_rules` (Scoring domain)

This lexical drift caused confusion when navigating parent-child relationships across the domain model (e.g., `scoring_rule_set_versions` containing `evaluation_criteria` which in turn contained `scoring_rules`).

## Decision
We standardize the domain vocabulary and database collection names into a single consistent hierarchy based on **Program Cycles & Criteria**:

1. **`program_cycles`** (formerly `evaluation_cycles`): Manages operational execution windows for admission, promotion, or completion.
2. **`criteria_sets`** (formerly `scoring_rule_sets`): Root entity for major-owned or institution-wide criteria packages.
3. **`criteria_set_versions`** (formerly `scoring_rule_set_versions`): Versioned snapshots of a criteria set.
4. **`criteria`** (formerly `evaluation_criteria`): Single measurable evaluation dimensions within a criteria set version.
5. **`criteria_scoring_rules`** (formerly `scoring_rules`): Specific score conversion rules per criterion.

## Consequences
- Eliminates ambiguity between evaluation execution (`program_cycles`) and scoring configuration (`criteria_*`).
- Provides natural foreign key naming: `programId` -> `criteriaSetId` -> `criteriaSetVersionId` -> `criterionId`.
- Requires updating database collection names, Mongoose entity schemas, DTOs, API endpoints, services, repository methods, unit tests, and frontend type definitions.

