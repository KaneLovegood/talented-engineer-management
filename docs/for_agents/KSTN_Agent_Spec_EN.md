# KSTN Program Management - Agent Specification

**Version:** 1.2
**Audience:** AI coding agents, software architects, backend developers, frontend developers, QA agents, and database designers
**System:** Talented Engineer Program Management System (KSTN)

This is the normative index for the KSTN agent specification. The specification is
split by bounded context so an agent reads the relevant material without loading one
large document. A rule in any linked part is normative.

## Required reading order

1. [Foundations and roles](kstn-spec/01-foundations-and-roles.md) - system purpose,
   domain concepts, faculty/major/program scope, criteria inheritance, and roles.
2. [Authentication and achievements](kstn-spec/02-authentication-and-achievements.md)
3. [Cycles, applications, and reviews](kstn-spec/03-cycles-applications-and-reviews.md)
4. [Scoring and ranking](kstn-spec/04-scoring-and-ranking.md)
5. [Enrollment and business rules](kstn-spec/05-enrollment-and-business-rules.md)
6. [Data model and service boundaries](kstn-spec/06-data-model-and-service-boundaries.md)
7. [API, security, and acceptance criteria](kstn-spec/07-api-security-and-acceptance.md)
8. [Open questions and agent directives](kstn-spec/08-open-questions-and-agent-directives.md)

## How agents must use this specification

- Always read Part 1 before changing a KSTN domain feature.
- Read every part covering the affected bounded context before implementation.
- Read Part 7 when adding or changing an API, authorization, persistence, or test
  expectation.
- Read Part 8 before finalizing behavior that could depend on an open business
  question.
- The confirmed Vietnamese governance requirements are maintained in
  [organizational-governance-requirements.md](../for_humans/organizational-governance-requirements.md).
  If it conflicts with an older statement, the confirmed governance requirement
  takes precedence until the relevant spec part is updated.
