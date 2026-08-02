# Documentation guide

The documentation is organized for three audiences:

- [for_humans](for_humans/README.md) contains business requirements, confirmed
  governance decisions, process descriptions, and source criterion material.
- [for_agents](for_agents/README.md) contains the normative implementation
  specification and task-oriented technical guidance for coding agents.
- [reference](reference/README.md) contains supporting technical references that
  explain a topic without defining product behavior.

## Precedence

For product behavior, a confirmed requirement in `for_humans` takes precedence over
an older conflicting statement elsewhere. Agents must begin at `for_agents`, then
consult the relevant human requirement before implementing a business rule. The
`reference` folder is informative unless a document explicitly says otherwise.
