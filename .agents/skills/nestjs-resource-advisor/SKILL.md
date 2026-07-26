---
name: nestjs-resource-advisor
description: Consult the curated Awesome NestJS reference when implementing, reviewing, or researching NestJS features, especially when selecting libraries, integrations, or established ecosystem solutions for authentication, authorization, logging, caching, queues, validation, testing, databases, GraphQL, or microservices. Do not use it as a framework or boilerplate reference.
---

# NestJS Resource Advisor

The repository at `.agents\skills\nestjs-resource-advisor\references\awesome-nestjs` is an external,
read-only reference containing a curated list of NestJS resources,
libraries, integrations, examples, and boilerplates.

### When to consult it

Search `references/awesome-nestjs/README.md` when:

- selecting a NestJS library or integration;
- looking for authentication, authorization, logging, caching, queues,
  scheduling, validation, testing, database, GraphQL, or microservice tools;
- comparing NestJS boilerplates or example projects;
- researching existing NestJS ecosystem solutions before implementing
  a custom solution.

Do not read the entire reference file by default. Search only for the
section relevant to the current task.

Examples:

```bash
rg -n -i "redis|cache" references/awesome-nestjs/README.md
rg -n -i "authentication|authorization|jwt" references/awesome-nestjs/README.md
rg -n -i "queue|bull|bullmq" references/awesome-nestjs/README.md
rg -n -i "logging|pino|winston" references/awesome-nestjs/README.md
rg -n -i "prisma|typeorm|mongoose" references/awesome-nestjs/README.md
