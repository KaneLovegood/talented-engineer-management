# State management

State is owned by the narrowest layer that can model it correctly.

| State kind                    | Tool                         | Examples                                   |
| ----------------------------- | ---------------------------- | ------------------------------------------ |
| Small component-only UI state | `useState`                   | open dialog, selected tab, current time    |
| Correlated screen transitions | `useReducer`                 | wizard step, selections, screen feedback   |
| Shared client state           | Zustand                      | authenticated user and session status      |
| API/server state              | TanStack Query               | programs, achievements, evaluation data    |
| Form values and validation    | React Hook Form              | login, achievement and configuration forms |
| Shareable list state          | URL query string with `nuqs` | search, filters, page and sort             |

## Rules

- Do not copy query results into component state. Update or invalidate the query cache after mutations.
- Do not put API loading or error state in Zustand.
- Do not put form values in Zustand or URL state.
- Keep modal visibility and other private UI details local unless multiple distant components must coordinate them.
- Use stable feature query-key factories so mutations can invalidate the smallest affected cache scope.
- Prefer derived values during render over synchronizing duplicate state with effects.
