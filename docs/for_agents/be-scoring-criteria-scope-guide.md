# Backend Implementation Guide: Evaluation Criteria Set Sector, Department & School-Wide Scope

**Version:** 1.1  
**Target Audience:** Backend Developers, NestJS / MongoDB Agents  
**Context:** KSTN Program Management System — Evaluation Criteria & Scoring Rule Sets (`ScoringRuleSet`)

---

## 1. Overview & Business Rules

Authors (Major Heads, Program Coordinators, and System Admins) can define the **Managing Department** (`managingDepartment`), **Target Sector / Major** (`majorName` / `majorCode`), and **Publication Scope** (`publicationScope`) when creating and publishing evaluation criteria sets.

### 1.1 Scope Definitions

- **`SECTOR` (Sector / Major Level - Cấp Ngành)**:
  - Restricted to use within the target sector/major only (`majorCode` / `majorName`).
  - Invisible to other sectors within the same department and invisible to other departments.
- **`DEPARTMENT` (Department Level - Cấp Khoa / Viện)**:
  - Belongs to a specific managing department (e.g., *Khoa Công nghệ thông tin*).
  - Visible and inheritable by all sectors/majors belonging to that managing department.
- **`SCHOOL_WIDE` (School-Wide - Toàn trường)**:
  - Applies across the entire institution.
  - Visible, inheritable, and reusable by **all** departments, sectors, and majors in the university.

### 1.2 Access Matrix

| Role | `SECTOR` Scope Access | `DEPARTMENT` Scope Access | `SCHOOL_WIDE` Scope Access |
|---|---|---|---|
| **Major Head** | Full CRUD for own major/sector; invisible to other majors | CRUD for assigned department | Read & reuse all; CRUD if authorized |
| **Program Coordinator** | Read & manage within assigned major/program | Read & manage within assigned department | Read & reuse all |
| **Faculty Admin** | Read within department | Full CRUD for department scope | Read all |
| **School Leadership** | Read-only | Read-only across department | Read-only school-wide |
| **Student** | View published criteria for own major only | View published criteria for own department | View all published school-wide criteria |

---

## 2. Database Schema (`ScoringRuleSetEntity`)

### 2.1 Entity Specification

File: `backend/src/scoring/schemas/scoring-rule-set.schema.ts`

Add/update `publicationScope` property in `ScoringRuleSetEntity`:

```typescript
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export type PublicationScope = 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE';

@Schema({ collection: 'scoring_rule_sets', timestamps: true, versionKey: false })
export class ScoringRuleSetEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, trim: true, type: String })
  programId!: string;

  @Prop({ index: true, required: true, type: String })
  ownerMajorHeadId!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: '', trim: true })
  description!: string;

  // --- PUBLICATION SCOPE FIELDS ---
  @Prop({
    default: 'DEPARTMENT',
    enum: ['SECTOR', 'DEPARTMENT', 'SCHOOL_WIDE'],
    index: true,
    required: true,
    type: String,
  })
  publicationScope!: PublicationScope;

  @Prop({ index: true, required: false, trim: true, type: String })
  managingDepartment?: string;

  @Prop({ index: true, required: false, trim: true, type: String })
  majorName?: string;

  @Prop({ index: true, required: false, trim: true, type: String })
  majorCode?: string;
  // ---------------------------------

  @Prop({ default: true, index: true, required: true, type: Boolean })
  isActive!: boolean;

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isSystemTemplate!: boolean;

  @Prop({ default: null, index: true, trim: true, type: String, uppercase: true })
  templateCode!: string | null;

  @Prop({
    default: null,
    enum: ['ADMISSION', 'PROMOTION', 'COMPLETION'],
    index: true,
    type: String,
  })
  templateKind!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetDocument = HydratedDocument<ScoringRuleSetEntity>;
export const ScoringRuleSetSchema = SchemaFactory.createForClass(ScoringRuleSetEntity);

// Index updates
ScoringRuleSetSchema.index({ publicationScope: 1, managingDepartment: 1, majorCode: 1 });
```

---

## 3. Data Transfer Objects (DTOs)

### 3.1 `CreateRuleSetDto`

File: `backend/src/scoring/dto/create-rule-set.dto.ts`

```typescript
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import type { PublicationScope } from '../schemas/scoring-rule-set.schema';

export class CreateRuleSetDto {
  @IsString()
  @Length(1, 50)
  programId!: string;

  @IsString()
  @Length(1, 200)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(['SECTOR', 'DEPARTMENT', 'SCHOOL_WIDE'])
  publicationScope?: PublicationScope;

  @IsOptional()
  @IsString()
  managingDepartment?: string;

  @IsOptional()
  @IsString()
  majorName?: string;

  @IsOptional()
  @IsString()
  majorCode?: string;

  @IsOptional()
  @IsString({ each: true })
  reuseCriterionIds?: string[];
}
```

### 3.2 Response Mapping (`ScoringRuleSetResponse`)

File: `backend/src/scoring/scoring.types.ts`

```typescript
export type PublicationScope = 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE';

export interface ScoringRuleSetResponse {
  id: string;
  programId: string;
  name: string;
  description: string;
  isActive: boolean;
  publicationScope: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  createdAt: string;
  updatedAt: string;
  latestVersion: RuleSetVersionResponse | null;
}
```

---

## 4. Service Layer Logic (`ScoringService`)

File: `backend/src/scoring/scoring.service.ts`

### 4.1 Scope Filter Construction

Implement `getRuleSetScopeFilter` to build MongoDB query filters enforcing strict sector and department boundary visibility:

```typescript
private async getRuleSetScopeFilter(user: AuthUser): Promise<Record<string, any>> {
  // System administrators and Senior School Leadership see all sets
  if (
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    user.roleCodes.includes('SCHOOL_LEADERSHIP')
  ) {
    return {};
  }

  // Extract user's assigned department and sector/major codes from session
  const userDepartments = user.facultyCodes || [];
  const userMajorCodes = user.majorCodes || [];

  return {
    $or: [
      // 1. School-wide publications are visible to everyone
      { publicationScope: 'SCHOOL_WIDE' },

      // 2. Department-level publications visible to all majors within that department
      {
        publicationScope: 'DEPARTMENT',
        managingDepartment: { $in: userDepartments },
      },

      // 3. Sector-level publications visible ONLY to users belonging to that specific sector/major
      {
        publicationScope: 'SECTOR',
        managingDepartment: { $in: userDepartments },
        majorCode: { $in: userMajorCodes },
      },

      // 4. Criteria sets created by the user (owner)
      { ownerMajorHeadId: user.id },
    ],
  };
}
```

### 4.2 Handling Criteria Set Creation

In `createRuleSet`:

```typescript
async createRuleSet(user: AuthUser, dto: CreateRuleSetDto): Promise<ScoringRuleSetResponse> {
  this.assertCanCreateRuleSet(user);

  const publicationScope = dto.publicationScope || 'DEPARTMENT';
  const managingDepartment = dto.managingDepartment || user.facultyCodes?.[0] || 'Khoa Công nghệ thông tin';

  const created = await this.ruleSetModel.create({
    programId: dto.programId,
    ownerMajorHeadId: user.id,
    name: dto.name,
    description: dto.description || '',
    publicationScope,
    managingDepartment,
    majorName: dto.majorName || null,
    majorCode: dto.majorCode || null,
    isActive: true,
    isSystemTemplate: false,
  });

  // ... Initialize draft version 1 & copy criteria if reuseCriterionIds provided
}
```

---

## 5. Verification & Testing Strategy

### 5.1 Unit Tests (`scoring.service.spec.ts`)

1. **Sector Scope Isolation Test**:
   - Create RuleSet A (`publicationScope = 'SECTOR'`, `managingDepartment = 'Khoa CNTT'`, `majorCode = 'KTPM'`).
   - Query `listRuleSets` with User B (`managingDepartment = 'Khoa CNTT'`, `majorCode = 'KHMT'`).
   - Expect RuleSet A to **not** be visible to User B.

2. **Department Scope Isolation Test**:
   - Create RuleSet B (`publicationScope = 'DEPARTMENT'`, `managingDepartment = 'Khoa CNTT'`).
   - Query `listRuleSets` with User C (`managingDepartment = 'Khoa Cơ khí'`).
   - Expect RuleSet B to **not** be visible to User C.

3. **School-Wide Scope Test**:
   - Create RuleSet C (`publicationScope = 'SCHOOL_WIDE'`).
   - Query `listRuleSets` with User C (`managingDepartment = 'Khoa Cơ khí'`).
   - Expect RuleSet C to **be visible** to User C.
