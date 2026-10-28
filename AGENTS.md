# Project instructions

## CI/CD-first rule

Before reasoning about or implementing any change, read `.github/workflows/ci-cd.yaml` and identify every affected job and its exact commands. Validate the change with those same commands from the workflow's declared working directories; if any affected gate fails, fix the root cause and rerun it before considering the work complete. If a gate cannot run because of the environment, report that blocker explicitly instead of claiming CI/CD is green.  
  
A code file should not have more than 500 code lines if it unnecessary. The other (such as .md) are are not included.

## Project map

At session start, read [`.agents/PROJECT_MAP.md`](.agents/PROJECT_MAP.md) for the system purpose, business constraints, and source-code entry points. Use it as a navigation index, then verify task-relevant behavior in the current code. Do not read the full source tree by default; search and trace only the code paths needed for the task, and look for existing implementations before adding new ones.

Do not commit changes unless the user explicitly asks.
