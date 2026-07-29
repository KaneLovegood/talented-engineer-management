# KSTN Criteria Scoring — Agent Business Specification

> **Authoritative input for this document:** the supervisor-provided spreadsheet image at `docs/business_flow/criteria/image.png` and the subsequently confirmed proposed GPA conversion scale.
>
> This is a machine-oriented transcription, not a replacement for unresolved policy decisions. Do not invent rules for any item marked **OPEN**.

## Scope and terminology

- The source defines mandatory and priority criteria for university Year 1 and university Year 2. `universityYear` is distinct from `kstnYear`.
- A score may be awarded only from an approved application achievement/evidence snapshot.
- The Year-1 sheet says evidence is one PDF file with maximum size 10 MB. Its scope (per evidence, per application, and/or whether it applies to Year 2) is **OPEN**.
- Store all rules as versioned configuration. A submitted/published evaluation cycle must retain its rule-set version and itemized score calculation.

## Source rules — Year 1 mandatory criteria

| code | criterion | threshold | source-listed points | evidence |
|---|---|---|---:|---|
| `Y1_CREDITS_PASSED` | Passed credits | `>= 38` | 10 | IUH system academic-result export, containing student ID, name, and contact information |
| `Y1_CREDITS_FAILED` | Failed credits | `= 0` | 10 | IUH system academic-result export |
| `Y1_GPA` | Year-1 GPA | `>= 3.2` | 50 | IUH system academic-result export |
| `Y1_CONDUCT_SCORE` | Average Year-1 conduct score | `>= 80` | 30 | IUH system academic-result export |

Source-listed total: **100**.

**Confirmed rule — no failed credits:** when `failed credits = 0`, award **10 points** for this criterion. When there is one or more failed credits, award 0 points. This is a positive award, not a deduction rule.

**Configuration requirement:** Authorized users must be able to version and configure both the qualifying condition (default: failed credits equals 0) and awarded points (default: 10).

### Proposed configurable GPA conversion scale

The initial proposed scale has a **base score of 50 at GPA 3.20**. Each additional **0.01 GPA increment (the second decimal place) adds 1 point**.

| GPA value | awarded GPA points |
|---|---:|
| 3.20 | 50 |
| 3.21 | 51 |
| 3.22 | 52 |
| 3.30 | 60 |
| 3.40 | 70 |
| 3.50 | 80 |
| 3.60 | 90 |

For tier index `k >= 0`, where `k` counts 0.01 increments above GPA 3.20, the proposed awarded score is `50 + k`. Examples: 3.21 -> 51; 3.30 -> 60; 3.40 -> 70; 3.60 -> 90. Use fixed-precision decimal arithmetic; do not use binary floating-point arithmetic that can misclassify a boundary.

**Configuration requirement:** This is an initial default rule set, not application code. Authorized users must be able to version and reconfigure the base GPA, base points, GPA increment (currently 0.01), points increment (currently 1), and tier boundaries. **There is no GPA score cap.**

## Source rules — Year 1 priority criteria

| code | criterion | qualifying condition | source-listed points | evidence |
|---|---|---|---:|---|
| `Y1_ENGLISH` | English proficiency | `>= 450` | 20 | Valid certificate |
| `Y1_SPECIALTY_COMPETITION` | Specialty competition achievement | Certificate of merit | 20 | Award certificate |
| `Y1_RESEARCH` | Scientific research achievement | Conference publication | 20 | Publication or publication confirmation |
| `Y1_PROFESSIONAL_TRAINING` | Professional-development achievement | Short online/offline course certificate | 20 | Certificate |
| `Y1_OTHER_LANGUAGE` | Other foreign-language certificate | Certificate | 10 | Certificate |
| `Y1_COMMUNITY_SERVICE` | Community-service achievement | Supporting evidence | 10 | Activity evidence |

Source-listed total: **100**.

The source note for rows marked `(*)` states: score for one achievement depends on the level attained.

### Supplementary conversion tables in the source image

| conversion group | matched level/value | points |
|---|---|---:|
| Competition achievement | Gold medal / First prize | 20 |
| Competition achievement | Silver medal / Second prize | 15 |
| Competition achievement | Bronze medal / Third prize | 10 |
| Competition achievement | Consolation prize | 5 |
| Online/offline course | `< 3 hours` | 10 |
| Online/offline course | `>= 3 hours` | 20 |
| Foreign-language level | Basic | 5 |
| Foreign-language level | Intermediate | 10 |
| Foreign-language level | Advanced | 15 |

**OPEN:** Confirm whether these conversion tables replace the fixed points in the priority table or select an awarded value within a criterion cap.

## Source rules — Year 2 mandatory criteria

| code | criterion | threshold | source-listed points | notes |
|---|---|---|---:|---|
| `Y2_CREDITS_PASSED` | Passed credits | `>= 38` | 5 |  |
| `Y2_CREDITS_FAILED` | Failed credits | `= 0` | 5 |  |
| `Y2_GPA` | Year-2 GPA | `>= 3.2` | 30 |  |
| `Y2_CONDUCT_SCORE` | Average Year-2 conduct score | `> 80` | 20 |  |
| `Y2_ENGLISH` | English proficiency | `>= 450` | 20 |  |
| `Y2_RESEARCH` | Scientific research achievement | 1 achievement | 20 | Source annotation: “one criterion or more than one criterion” |

Source-listed total: **100**.

**Confirmed rule — no failed credits:** when `failed credits = 0`, award **5 points** for this criterion. When there is one or more failed credits, award 0 points. This is a positive award, not a deduction rule.

**Configuration requirement:** Authorized users must be able to version and configure both the qualifying condition (default: failed credits equals 0) and awarded points (default: 5).

**OPEN:** The scientific-research annotation does not specify how multiple achievements are scored or capped.

## Source rules — Year 2 priority criteria

| code | criterion | qualifying condition | source-listed points |
|---|---|---|---:|
| `Y2_ENGLISH` | English proficiency | `>= 550` | 20 |
| `Y2_SPECIALTY_COMPETITION` | Specialty competition achievement | Certificate of merit | 20 |
| `Y2_RESEARCH` | Scientific research achievement | Conference publication | 20 |
| `Y2_PROFESSIONAL_TRAINING` | Professional-development achievement | Short online/offline course certificate | 20 |
| `Y2_OTHER_LANGUAGE` | Other foreign-language certificate | Certificate | 20 |
| `Y2_COMMUNITY_SERVICE` | Community-service achievement | Supporting evidence | 10 |

The row total in the source is **100**, while the six listed values sum to **110**.

**BLOCKER:** Do not publish/configure this rule set as valid until the 100-versus-110 discrepancy is resolved by the business owner. Do not silently cap, normalize, or discard a criterion.

## Implementation constraints

1. Represent each criterion and its conversion rule as versioned configuration; never hard-code these thresholds or points.
2. Preserve numeric operators exactly (`>=`, `>`, `=`). For every unconfirmed boundary, keep the rule set invalid/unpublishable instead of guessing.
3. Use `NUMERIC_RANGE` rules for credits, GPA, conduct score, English score, and duration; use `CATEGORY_MATCH` rules for award, language level, publication type, certificate, and community evidence.
4. Persist a score item for each contribution: criterion code, recognized evidence snapshot, recognized value, matched rule ID/version, awarded points, reviewer, and timestamp.
5. Only approved evidence snapshots can contribute points. Rejected, pending, or supplementation-required evidence receives zero points.
6. Configuration validation must reject overlapping ranges, gaps in required ranges, duplicate category mappings, invalid totals, and unresolved blockers.
7. Do not impose a per-criterion, GPA, or total-score cap. Approved qualifying achievements accumulate according to the cycle's rule set. Achievement reuse across cycles remains **OPEN** unless the cycle configuration explicitly supplies a confirmed rule.
8. A manual score/result override requires a non-empty reason and audit record. Published score breakdowns and cycle results are immutable.

## Ranking rule

- There is no cap on GPA points, individual-criterion points, or the total score; qualifying achievements accumulate according to the configured cycle rule set.
- Rank applicants by `totalScore` in descending order to support admission review.
- Tie-break behavior is not yet confirmed. Do not invent a secondary ordering rule.

## Required business confirmations before automation

1. Whether this GPA scale applies to Year 2 or other cycles.
2. Relationship between fixed priority points and supplementary conversion tables.
3. Per-criterion and overall caps; accumulation of multiple achievements within a criterion.
4. Correct Year-2 priority total and/or corrected criterion point values.
5. Accepted foreign-language certificates, level mapping, and certificate validity period.
6. Evidence file count, allowed formats, and exact applicability of the 10 MB PDF rule.
