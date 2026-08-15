---
name: nestjs-resource-advisor
description: Discover and evaluate NestJS libraries, integrations, starter projects, testing tools, and open-source examples using the curated Awesome NestJS reference. Use when selecting NestJS packages, comparing implementation options, finding boilerplates, or researching ecosystem solutions for authentication, authorization, logging, caching, queues, validation, testing, databases, GraphQL, or microservices. Do not use the reference as the authority for current APIs, compatibility, or security-sensitive configuration.
---

# NestJS Resource Advisor

Use the bundled Awesome NestJS snapshot for initial discovery. It is a curated
index of resources, not an API reference or an endorsement of every project.

## Reference

Search [references/awesome-nestjs.md](references/awesome-nestjs.md) for the
smallest relevant category or keyword. Do not load the entire file by default.

Useful searches include:

```bash
rg -n -i "authentication|authorization|jwt|rbac" references/awesome-nestjs.md
rg -n -i "redis|cache|bull|bullmq|queue" references/awesome-nestjs.md
rg -n -i "logging|pino|winston|testing|jest|vitest" references/awesome-nestjs.md
rg -n -i "prisma|typeorm|mongoose|graphql|microservice" references/awesome-nestjs.md
```

## Workflow

1. Identify the concrete technical need and inspect the project's existing
   dependencies and architecture.
2. Search the reference and shortlist two to five candidates when alternatives
   are useful.
3. Separate official NestJS packages, community integrations, starter
   templates, and example applications.
4. Explain what each candidate solves, its fit, benefits, and trade-offs.
5. Before recommending installation or implementation, verify current APIs,
   maintenance, version compatibility, and security guidance in the official
   NestJS documentation and the selected project's official documentation.
6. Prefer maintained, documented, narrowly scoped packages. Do not add a
   dependency if the project already has one that serves the same purpose.

Do not infer production readiness, active maintenance, security, or current
compatibility from the reference alone. Do not install or modify dependencies
unless the user explicitly requests it.

## Updating the snapshot

Run `node scripts/update-reference.mjs` from this skill directory only when a
new snapshot is needed. Review and commit the resulting reference and metadata
files together.