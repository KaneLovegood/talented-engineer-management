# KSTN Program Management - Scoring and ranking

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

## 9. Scoring Engine

### 9.1 Mandatory design rule

Do not hard-code GPA ranges, publication scores, quota values, or maximum KSTN years in application code.

All scoring logic must be configuration-driven.

### 9.2 Rule-set versioning

Recommended entities:

```text
ScoringRuleSet
ScoringRuleSetVersion
ScoringCriterion
ScoringRule
```

A published cycle references an immutable `ScoringRuleSetVersion`.

### 9.3 Supported rule types

At minimum, support:

```text
NUMERIC_RANGE
CATEGORY_MATCH
EXACT_VALUE
```

Future-compatible types may include:

```text
COMPOSITE_CONDITION
FORMULA
COUNT_BASED
BEST_OF_CATEGORY
CAPPED_SUM
```

### 9.4 Numeric range rule

Recommended fields:

```text
metricCode
minimumValue
minimumInclusive
maximumValue
maximumInclusive
convertedScore
```

Example:

```json
{
  "metricCode": "GPA",
  "minimumValue": 3.2,
  "minimumInclusive": true,
  "maximumValue": 3.3,
  "maximumInclusive": true,
  "convertedScore": 5
}
```

### 9.5 Category rule

Recommended fields:

```text
metricCode
attributeCode
expectedValue
convertedScore
```

Example:

```json
{
  "metricCode": "SCIENTIFIC_PUBLICATION",
  "attributeCode": "publicationTier",
  "expectedValue": "SCOPUS_Q1",
  "convertedScore": 15
}
```

### 9.6 Rule validation

The system must detect invalid or ambiguous rule configurations, including:

- Overlapping numeric ranges for the same metric and priority.
- Gaps when coverage is required.
- Missing boundary behavior.
- Duplicate category rules.
- Negative scores when not explicitly allowed.
- Invalid maximum scores.
- Circular formula dependencies.

### 9.7 Current GPA example

Business-provided rules:

```text
3.2 to 3.3 -> 5 points
greater than 3.3 and less than 3.5 -> 8 points
greater than 3.5 -> 10 points
```

Open issue:

```text
GPA == 3.5 is not covered.
```

Agents must not silently choose a value for GPA equal to 3.5. Treat the rule set as incomplete until the business owner confirms the boundary.

### 9.8 Score breakdown

The system must persist a reproducible score breakdown.

Example:

```json
{
  "items": [
    {
      "criterion": "GPA",
      "recognizedValue": 3.6,
      "ruleId": "rule-gpa-03",
      "score": 10
    },
    {
      "criterion": "Scientific publication",
      "recognizedValue": "INTERNATIONAL_CONFERENCE",
      "ruleId": "rule-pub-02",
      "score": 8
    }
  ],
  "totalScore": 18
}
```

Recommended score entities:

```text
ApplicationScore
ApplicationScoreItem
```

---

## 10. Ranking and Selection

### 10.1 Ranking

The default ranking order is:

```text
totalScore DESC
```

Tie-break rules are not yet confirmed.

Do not silently use submission time, GPA, student ID, or database order as a business tie-break rule.

### 10.2 Quota-based recommendation

When a cycle has a quota:

1. Calculate all eligible scores.
2. Sort by the approved ranking rules.
3. Assign ranks.
4. Mark the top `quota` records as system-recommended.
5. Allow the Major Head to approve the final list.

### 10.3 Manual override

If the Major Head chooses a final result different from the system recommendation:

- Require an override reason.
- Store the original recommendation.
- Store the final decision.
- Store the actor and timestamp.
- Add an audit log entry.

### 10.4 Suggested result values

Admission:

```text
ADMITTED
WAITLISTED
NOT_ADMITTED
DISQUALIFIED
```

Promotion:

```text
PROMOTED
RETAINED
REMOVED
COMPLETED
```

Common processing values:

```text
PENDING
NEEDS_SUPPLEMENT
```

`RETAINED`, `REMOVED`, and `WAITLISTED` must remain optional until confirmed by the business owner.

---

