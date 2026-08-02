# KSTN Criteria Scoring — Agent Business Specification

> **Authoritative input for this document:** the supervisor-provided spreadsheet image at `docs/for_humans/criteria/excel-tinh-diem.png` and the subsequently confirmed proposed GPA conversion scale.
>
> The spreadsheet is an initial reference. This document is the business-rule specification refined from confirmed supervisor decisions. Do not invent rules for any item marked **OPEN**.

## Scope and terminology

- The source defines mandatory and priority criteria for university Year 1 and university Year 2. `universityYear` is distinct from `kstnYear`.
- **Cohort notation (`K`)** identifies the student's entry cohort, not a university year or a KSTN-program year. The institution labels a student entering in calendar year `Y` as `K(Y - 2004)`; for example, entry year 2022 is `K18`, 2023 is `K19`, and 2024 is `K20`. A student's cohort code is immutable: a student who entered in 2022 remains `K18` in 2023 and later years; they do not become `K19`. Store it separately from `universityYear` and `kstnYear`; it must not be inferred from either value.
- An admission cycle opens after a cohort completes university Year 1. The KSTN cohort code for that cycle is the entry cohort code of the students being considered: students in `K18` are evaluated in the KSTN `K18` admission cycle, never in KSTN `K19` merely because the year has changed.
- A score may be awarded only from an approved application achievement/evidence snapshot.
- Evidence rule: GPA and conduct score are supplied by the university and do not require a student-uploaded file. Every other criterion that requires evidence must have exactly one PDF file, with a maximum size of 10 MB for that file.
- Store all rules as versioned configuration. A submitted/published evaluation cycle must retain its rule-set version and itemized score calculation.
- There is no cap on individual-criterion, GPA, or total score. Accumulate points for each approved qualifying condition or achievement under the cycle rule set.

### Evidence and certificate validity

- A certificate does not need to be unexpired/current at submission; certificate validity dates must not be used as an automatic rejection condition unless a later rule-set version explicitly changes this policy.
- For every evidence-bearing criterion other than university-supplied GPA and conduct score, require exactly one uploaded PDF (`application/pdf`) with a maximum configured size of 10 MB per file.
- The one-file rule is per criterion. A single PDF may contain the pages needed to evidence that criterion; do not accept multiple PDF files for the same criterion.

## Source rules — Year 1 mandatory criteria

| code | criterion | threshold | source-listed points | evidence |
|---|---|---|---:|---|
| `Y1_CREDITS_PASSED` | Passed credits | `>= 38` | 10 | IUH system academic-result export, containing student ID, name, and contact information |
| `Y1_CREDITS_FAILED` | Failed credits | `= 0` | 10 | IUH system academic-result export |
| `Y1_GPA` | Year-1 GPA | `>= 3.2` | 50 | IUH system academic-result export |
| `Y1_CONDUCT_SCORE` | Average Year-1 conduct score | `>= 80` | 30 | IUH system academic-result export |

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

## Accepted English certificates and equivalence

**Source:** the official IUH English-certificate equivalence table supplied by the user. For an English criterion written as `>= 450` (Year 1 and Year-2 mandatory), require **CEFR B1 / Vietnam National Foreign Language Framework Level 3 or higher**.

| CEFR level | Vietnam framework | VSTEP | TOEIC score used for this criterion | TOEFL ITP | IELTS | TOEFL iBT | Cambridge Assessment English |
|---|---|---:|---|---:|---:|---:|---|
| B1 | Level 3 | 4.0 | `>= 450` | 450 | 4.0 | 30 | B1 Preliminary/B1 Business Preliminary (140) |
| B2 | Level 4 | 6.0 | Higher score accepted; no per-skill check | — | 5.5 | 46 | B2 First/B2 Business Vantage (160) |
| C1 | Level 5 | 8.5 | Higher score accepted; no per-skill check | — | 6.5 | 94 | C1 Advanced/CAE (180) |

- A certificate meeting any B1, B2, or C1 row satisfies the `>= 450` English criterion; B2 and C1 are accepted as higher equivalencies.
- For TOEIC, validate only the configured qualifying score (default: total score `>= 450`). Do not require all four skills to independently meet the IUH reference values; the source table's four-skill breakdown is informational for this rule.
- Certificate types, qualifying score thresholds, minimum level, and recognized CEFR level must be versioned configuration. Persist certificate type, reported score where applicable, recognized CEFR level, and approved evidence snapshot.

## Source rules — Year 1 priority criteria

| code | criterion | qualifying condition | source-listed points | evidence |
|---|---|---|---:|---|
| `Y1_ENGLISH` | English proficiency | `>= 450` | 20 | Valid certificate |
| `Y1_SPECIALTY_COMPETITION` | Specialty competition achievement | Competition award or medal certificate | 5-20 | Award certificate |
| `Y1_RESEARCH` | Scientific research achievement | Conference publication | 20 | Publication or publication confirmation |
| `Y1_PROFESSIONAL_TRAINING` | Professional-development achievement | Specialty-relevant online/offline course certificate | 10-20 | Certificate |
| `Y1_OTHER_LANGUAGE` | Other foreign-language certificate | At least B1 or equivalent on that language's recognized scale | 20 | Certificate |
| `Y1_COMMUNITY_SERVICE` | Community-service achievement | Supporting evidence | 10 | Activity evidence |

The source note for rows marked `(*)` states: score for one achievement depends on the level attained.

### Confirmed competition-achievement conversion

For both Year-1 and Year-2 specialty-competition criteria, award points according to the award or medal recorded on the certificate:

| matched award level | points |
|---|---:|
| First prize / Gold medal | 20 |
| Second prize / Silver medal | 15 |
| Third prize / Bronze medal | 10 |
| Consolation prize | 5 |

### Confirmed professional-training conversion

For the Year-1 professional-training criterion, the assigned reviewer verifies from the uploaded evidence that the course content is relevant to the student's specialty and confirms its duration. Only an approved evidence snapshot may receive points.

| recognized course duration | points |
|---|---:|
| More than 3 hours | 20 |
| 3 hours or fewer | 10 |

### Confirmed other-foreign-language conversion

For both Year-1 and Year-2 other-foreign-language criteria, award 20 points for a certificate at B1 or above, or the equivalent level on the recognized scale for the language shown on the certificate. The assigned reviewer determines that equivalence from the uploaded evidence; only an approved evidence snapshot may receive points.

The competition-achievement, professional-training, and other-foreign-language tables above are confirmed and replace the previously listed fixed-point values.

## Source rules — Year 2 mandatory criteria

| code | criterion | threshold | source-listed points | notes |
|---|---|---|---:|---|
| `Y2_CREDITS_PASSED` | Passed credits | `>= 38` | 5 |  |
| `Y2_CREDITS_FAILED` | Failed credits | `= 0` | 5 |  |
| `Y2_GPA` | Year-2 GPA | `>= 3.2` | 30 |  |
| `Y2_CONDUCT_SCORE` | Average Year-2 conduct score | `> 80` | 20 |  |
| `Y2_ENGLISH` | English proficiency | `>= 450` | 20 |  |
| `Y2_RESEARCH` | Scientific research achievement | 1 achievement | 20 | Source annotation: “one criterion or more than one criterion” |

**Confirmed rule — no failed credits:** when `failed credits = 0`, award **5 points** for this criterion. When there is one or more failed credits, award 0 points. This is a positive award, not a deduction rule.

**Configuration requirement:** Authorized users must be able to version and configure both the qualifying condition (default: failed credits equals 0) and awarded points (default: 5).

### Year-2 GPA conversion scale

Year 2 uses the same increments as Year 1 but a different base: **30 points at GPA 3.20**.

- GPA 3.20 -> 30 points.
- Each 0.10 GPA increase -> +10 points.
- Each 0.01 increase at the second decimal place -> +1 point.

Examples: GPA 3.21 -> 31; 3.30 -> 40; 3.40 -> 50. For `k` 0.01 steps above 3.20, Year-2 GPA points are `30 + k`. There is no cap.

This is versioned configuration. Authorized users may change the base GPA, base points, GPA increment, and points increment.

**OPEN:** The scientific-research annotation does not specify how multiple achievements are scored or capped.

## Source rules — Year 2 priority criteria

| code | criterion | qualifying condition | source-listed points |
|---|---|---|---:|
| `Y2_ENGLISH` | English proficiency | `>= 550` | 20 |
| `Y2_SPECIALTY_COMPETITION` | Specialty competition achievement | Competition award or medal certificate | 5-20 |
| `Y2_RESEARCH` | Scientific research achievement | Conference publication | 20 |
| `Y2_PROFESSIONAL_TRAINING` | Professional-development achievement | Short online/offline course certificate | 20 |
| `Y2_OTHER_LANGUAGE` | Other foreign-language certificate | At least B1 or equivalent on that language's recognized scale | 20 |
| `Y2_COMMUNITY_SERVICE` | Community-service achievement | Supporting evidence | 10 |

Accumulate the listed points for every approved qualifying criterion or achievement. There is no group-total limit.

## Implementation constraints

1. Represent each criterion and its conversion rule as versioned configuration; never hard-code these thresholds or points.
2. Preserve numeric operators exactly (`>=`, `>`, `=`). For every unconfirmed boundary, keep the rule set invalid/unpublishable instead of guessing.
3. Use `NUMERIC_RANGE` rules for credits, GPA, conduct score, English score, and duration; use `CATEGORY_MATCH` rules for award, language level, publication type, certificate, and community evidence.
4. Persist a score item for each contribution: criterion code, recognized evidence snapshot, recognized value, matched rule ID/version, awarded points, reviewer, and timestamp.
5. Only approved evidence snapshots can contribute points. Rejected, pending, or supplementation-required evidence receives zero points.
6. Configuration validation must reject overlapping ranges, gaps in required ranges, duplicate category mappings, invalid numeric values, and unresolved blockers.
7. Do not impose a per-criterion, GPA, or total-score cap. Approved qualifying achievements accumulate according to the cycle's rule set. Achievement reuse across cycles remains **OPEN** unless the cycle configuration explicitly supplies a confirmed rule.
8. A manual score/result override requires a non-empty reason and audit record. Published score breakdowns and cycle results are immutable.

## Ranking rule

- There is no cap on GPA points, individual-criterion points, or the total score; qualifying achievements accumulate according to the configured cycle rule set.
- Rank applicants by `totalScore` in descending order to support admission review.
- Tie-break behavior is not yet confirmed. Do not invent a secondary ordering rule.

## Required business confirmations before automation

1. Whether the Year-1 and Year-2 GPA scales apply to other cycle types.
2. Equivalence mapping for the Year-2 priority English criterion `>= 550`.
