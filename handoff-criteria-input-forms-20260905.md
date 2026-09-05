# Backend handoff: forms attached to scoring criteria

## What is available

- Every scoring criterion now returns `achievementTypeId` and immutable `inputSchema`.
- A custom criterion creates a reusable definition immediately. Its sharing scope is `SECTOR` (major), `DEPARTMENT` (faculty), or `SCHOOL_WIDE`.
- Reusing a definition keeps its type ID when its fields are unchanged. Editing the fields while adding or editing a criterion creates a local copy, so the shared definition and other scoring sets do not change.
- The student cycle response includes the exact form that must be used for each criterion. A custom criterion rejects selected achievements whose `achievementTypeId` does not match that criterion.
- When a reviewer saves an application score breakdown, the backend replaces custom-criterion scores with the calculated value: only approved achievements count, fields with matching rules are summed, the criterion maximum is applied, and the best achievement is retained.

## Read APIs

`GET /scoring/criterion-catalog` remains the source for **Hệ thống định nghĩa sẵn**.

`GET /scoring/definitions` returns the reusable custom-definition library visible to the logged-in Major Head or KSTN Program Coordinator. The response is an array of:

```ts
{
  id: string;
  code: string;
  name: string;
  description: string;
  publicationScope: 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE';
  attributesSchema: InputField[];
  currentSchemaVersion: number;
  createdByUserId: string | null;
  majorCode: string | null;
  facultyCode: string | null;
}
```

`GET /student/admission-cycles/:cycleId` now includes this shape per `criteria[]` item:

```ts
{
  code: string;
  name: string;
  achievementTypeId: string | null;
  inputSchema: InputField[];
  isMandatory: boolean;
}
```

Use `inputSchema` to render the student declaration form. Use `achievementTypeId` as the preselected, fixed type when creating the achievement; do not default to the first achievement type.

```ts
type InputField = {
  key: string;                 // backend normalizes custom keys to uppercase
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'select';
  required?: boolean;
  options?: string[];
  placeholder?: string;
  validation?: { min?: number; max?: number; step?: number; integer?: boolean; minLength?: number; maxLength?: number };
  mapsTo?: string;             // internal scoring binding; do not show this to users
};
```

## Create or update a criterion

Keep the existing routes:

- `POST /scoring/versions/:versionId/criteria`
- `PUT /scoring/criteria/:criterionId`

For **Hệ thống định nghĩa sẵn**, keep the current `categoryCode`, `criterionTypeCode`, specialized configuration, and `rules`. The response supplies the generated form. To customize the form for only this criterion, add `inputDefinition` with the complete field list and omit `achievementTypeId`; backend creates a criterion-local type.

For **Tự định nghĩa**, omit `categoryCode` and `criterionTypeCode`, set a display `name`, and include `inputDefinition`:

```json
{
  "name": "Hoạt động tình nguyện",
  "description": "Ghi nhận hoạt động được xác nhận.",
  "maxScore": 10,
  "fallbackScore": 0,
  "isMandatory": false,
  "inputDefinition": {
    "publicationScope": "SECTOR",
    "fields": [
      { "key": "HOURS", "label": "Số giờ tham gia", "type": "number", "required": true },
      { "key": "ROLE", "label": "Vai trò", "type": "select", "options": ["Thành viên", "Trưởng nhóm"], "required": true }
    ]
  },
  "rules": [
    { "metricCode": "HOURS", "ruleType": "NUMERIC_RANGE", "minValue": 20, "minInclusive": true, "maxValue": 40, "maxInclusive": false, "convertedScore": 4 },
    { "metricCode": "ROLE", "ruleType": "CATEGORY_MATCH", "categoryValue": "Trưởng nhóm", "convertedScore": 3 }
  ]
}
```

For a **reused** definition, send its `id` as `inputDefinition.achievementTypeId` and its full `attributesSchema` as `inputDefinition.fields`. If the user changes the fields, keep the same payload; backend makes an independent local copy automatically.

The field `key` is an internal stable identifier. Generate it silently from the UI and never ask users to enter it. `mapsTo` is optional; backend defaults it to the field key. A rule's `metricCode` must equal the field `mapsTo` value. Numeric range rules require a `number` field; category/exact rules require a non-number field.

## Edit a shared custom definition

`PUT /scoring/definitions/:id` is available only to the creator. It accepts any combination of:

```ts
{
  name?: string;
  description?: string;
  publicationScope?: 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE';
  fields?: InputField[];
}
```

Changing fields creates a new schema version in the library. It does not modify `inputSchema` already copied into a scoring criterion or published scoring version.

## Student and reviewer integration

1. Render the criterion preview from the returned `inputSchema`; use the same renderer in the actual achievement dialog.
2. Create the achievement with the criterion's `achievementTypeId`, then save it through the existing achievement API.
3. Continue saving selections as `{ criterionCode, achievementIds }` through `PUT /student/applications/:cycleId/draft`.
4. For reviewer scoring, keep sending the existing `scoreBreakdown`. The backend overwrites rows for custom criteria with its own itemized calculation. Display `details` from the returned breakdown when present.

No frontend files were changed in this backend delivery.
