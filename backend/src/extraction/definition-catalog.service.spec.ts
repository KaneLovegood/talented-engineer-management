import { buildCatalogDescriptor } from './definition-catalog.service';

describe('buildCatalogDescriptor', () => {
  it('publishes every persisted definition without owning document kinds', () => {
    const descriptor = buildCatalogDescriptor([
      {
        definitionHash: 'transcript-hash',
        definitionId: 'SEMESTER_TRANSCRIPT',
        version: 3,
      },
      {
        definitionHash: 'toeic-hash',
        definitionId: 'TOEIC_SCORE_REPORT',
        version: 2,
      },
    ]);

    expect(descriptor.definitions).toEqual([
      {
        definitionHash: 'transcript-hash',
        definitionId: 'SEMESTER_TRANSCRIPT',
        version: 3,
      },
      {
        definitionHash: 'toeic-hash',
        definitionId: 'TOEIC_SCORE_REPORT',
        version: 2,
      },
    ]);
    expect(descriptor.snapshotId).toMatch(/^catalog_[a-f0-9]{16}$/);
    expect(descriptor.catalogHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('is deterministic when MongoDB returns definitions in another order', () => {
    const first = buildCatalogDescriptor([
      { definitionHash: 'b', definitionId: 'B', version: 1 },
      { definitionHash: 'a', definitionId: 'A', version: 2 },
    ]);
    const second = buildCatalogDescriptor([
      { definitionHash: 'a', definitionId: 'A', version: 2 },
      { definitionHash: 'b', definitionId: 'B', version: 1 },
    ]);

    expect(first).toEqual(second);
  });
});
