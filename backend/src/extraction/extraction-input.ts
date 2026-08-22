import type { AchievementAttributeField } from '../achievements/achievement.types';
import type {
  ClassificationProfileConfig,
  FieldPrimitiveConfig,
  IdentityPolicyConfig,
  VerificationPolicyConfig,
} from './schemas/document-definition.schema';

export interface ExtractionCatalogPointer {
  definitionId: string;
  version: number;
  definitionHash: string;
}

export interface ExtractionCatalogRecord {
  snapshotId: string;
  catalogHash: string;
  definitions: ExtractionCatalogPointer[];
}

export interface ExtractionDefinitionRecord {
  definitionId: string;
  version: number;
  definitionHash: string;
  achievementTypeCode?: string | null;
  category?: string;
  classificationProfile?: ClassificationProfileConfig;
  fields?: FieldPrimitiveConfig[];
  verificationPolicy?: VerificationPolicyConfig;
  identityPolicy?: IdentityPolicyConfig;
}

export interface ExtractionAchievementTypeRecord {
  _id: string;
  code: string;
  name: string;
  description: string;
  classificationAliases: string[];
  currentSchemaVersion: number;
  attributesSchema: AchievementAttributeField[];
}

export interface WorkerExtractionInput {
  catalog: {
    snapshotId: string;
    hash: string;
    definitions: Array<ExtractionDefinitionRecord & { achievementTypeId?: string }>;
  };
  achievementTypes: Array<{
    id: string;
    code: string;
    name: string;
    description: string;
    classificationAliases: string[];
    currentSchemaVersion: number;
    attributesSchema: AchievementAttributeField[];
  }>;
}

export function buildWorkerExtractionInput(
  catalog: ExtractionCatalogRecord,
  definitions: ExtractionDefinitionRecord[],
  achievementTypes: ExtractionAchievementTypeRecord[],
): WorkerExtractionInput {
  const typeIdByCode = new Map(
    achievementTypes.map((type) => [type.code.trim().toUpperCase(), String(type._id)]),
  );
  const resolveTypeId = (rawCode: string | null | undefined): string | undefined => {
    if (!rawCode) {
      return undefined;
    }
    const code = rawCode.trim().toUpperCase();
    const exact = typeIdByCode.get(code);
    if (exact) {
      return exact;
    }
    const compatible = [...typeIdByCode].filter(
      ([candidate]) => code.endsWith(`_${candidate}`) || candidate.endsWith(`_${code}`),
    );
    return compatible.length === 1 ? compatible[0][1] : undefined;
  };
  const definitionByPointer = new Map(
    definitions.map((definition) => [
      `${definition.definitionId}:${definition.version}:${definition.definitionHash}`,
      definition,
    ]),
  );
  const selectedDefinitions = catalog.definitions.flatMap((pointer) => {
    const definition = definitionByPointer.get(
      `${pointer.definitionId}:${pointer.version}:${pointer.definitionHash}`,
    );
    if (!definition) {
      return [];
    }
    const typeCode = definition.achievementTypeCode ?? definition.category;
    const achievementTypeId = resolveTypeId(typeCode);
    return [{ ...definition, achievementTypeId }];
  });

  return {
    catalog: {
      snapshotId: catalog.snapshotId,
      hash: catalog.catalogHash,
      definitions: selectedDefinitions,
    },
    achievementTypes: achievementTypes.map((type) => ({
      id: String(type._id),
      code: type.code,
      name: type.name,
      description: type.description,
      classificationAliases: type.classificationAliases ?? [],
      currentSchemaVersion: type.currentSchemaVersion,
      attributesSchema: type.attributesSchema ?? [],
    })),
  };
}
