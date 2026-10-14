# Project instructions

## CI/CD-first rule

Before reasoning about or implementing any change, read `.github/workflows/ci-cd.yaml` and identify every affected job and its exact commands. Validate the change with those same commands from the workflow's declared working directories; if any affected gate fails, fix the root cause and rerun it before considering the work complete. If a gate cannot run because of the environment, report that blocker explicitly instead of claiming CI/CD is green.  
  
A file should not have more than 500 code lines if it unnecessary.
