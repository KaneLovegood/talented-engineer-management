import { createHash } from 'node:crypto';

export interface CatalogDefinitionPointerInput {
  definitionId: string;
  version: number;
  definitionHash: string;
}

export interface CatalogDescriptor {
  snapshotId: string;
  catalogHash: string;
  definitions: CatalogDefinitionPointerInput[];
}

export function buildCatalogDescriptor(
  definitions: CatalogDefinitionPointerInput[],
): CatalogDescriptor {
  const pointers = definitions
    .map(({ definitionHash, definitionId, version }) => ({
      definitionHash,
      definitionId,
      version,
    }))
    .sort(
      (left, right) =>
        left.definitionId.localeCompare(right.definitionId) || left.version - right.version,
    );
  const catalogHash = createHash('sha256').update(JSON.stringify(pointers)).digest('hex');
  return {
    snapshotId: `catalog_${catalogHash.slice(0, 16)}`,
    catalogHash,
    definitions: pointers,
  };
}
