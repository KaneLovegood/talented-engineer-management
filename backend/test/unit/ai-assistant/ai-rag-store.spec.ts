import type { Model } from 'mongoose';

import type { KnowledgeChunk } from '../../../src/ai-assistant/ai-knowledge-base.service';
import {
  AiRagStoreService,
  ragChunkIdentity,
  ragCorpusVersion,
} from '../../../src/ai-assistant/ai-rag-store.service';
import type { EmbeddingProviderTarget } from '../../../src/ai-assistant/ai-semantic-rag.helper';
import { loadDocumentEmbeddings } from '../../../src/ai-assistant/ai-vector-cache.helper';
import type { AiRagChunkDocument } from '../../../src/ai-assistant/schemas/ai-rag-chunk.schema';

jest.mock('../../../src/ai-assistant/ai-vector-cache.helper', () => ({
  ...jest.requireActual('../../../src/ai-assistant/ai-vector-cache.helper'),
  loadDocumentEmbeddings: jest.fn(),
}));

const target: EmbeddingProviderTarget = {
  key: 'provider',
  model: 'model-a',
  provider: 'openai-compatible',
  baseUrl: 'https://example.test/v1',
};
const chunk: KnowledgeChunk = {
  source: 'guide.md',
  heading: 'Admission',
  audience: 'STUDENT',
  content: 'Current guidance',
  normalizedSearchText: 'current guidance',
};
function modelWith(rows: unknown[]) {
  return {
    find: jest.fn(() => ({ select: () => ({ lean: () => ({ exec: async () => rows }) }) })),
    bulkWrite: jest.fn().mockResolvedValue({}),
  };
}

describe('MongoDB RAG materialization', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads durable vectors without re-embedding after restart', async () => {
    const model = modelWith([
      { _id: ragChunkIdentity(chunk, target), dimensions: 2, vector: [1, 2] },
    ]);
    const service = new AiRagStoreService(model as unknown as Model<AiRagChunkDocument>);
    expect(await service.loadOrImport([chunk], target)).toEqual([[1, 2]]);
    expect(loadDocumentEmbeddings).not.toHaveBeenCalled();
    expect(model.bulkWrite).not.toHaveBeenCalled();
  });

  it('upserts missing content and vectors into the same collection', async () => {
    const model = modelWith([]);
    jest.mocked(loadDocumentEmbeddings).mockResolvedValue([[1, 2]]);
    const service = new AiRagStoreService(model as unknown as Model<AiRagChunkDocument>);
    await service.loadOrImport([chunk], target);
    expect(model.bulkWrite).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          updateOne: expect.objectContaining({
            filter: { _id: ragChunkIdentity(chunk, target) },
            upsert: true,
            update: {
              $set: expect.objectContaining({
                content: chunk.content,
                audience: 'STUDENT',
                vector: [1, 2],
                dimensions: 2,
              }),
            },
          }),
        }),
      ],
      { ordered: false },
    );
  });

  it('imports more than 120 chunks in bounded batches', async () => {
    const model = modelWith([]);
    jest
      .mocked(loadDocumentEmbeddings)
      .mockImplementation(async (_target, texts) => texts.map(() => [1, 2]));
    const service = new AiRagStoreService(model as unknown as Model<AiRagChunkDocument>);
    const chunks = Array.from({ length: 129 }, (_, i) => ({ ...chunk, heading: `Heading ${i}` }));
    expect(await service.loadOrImport(chunks, target)).toHaveLength(129);
    expect(model.find).toHaveBeenCalledTimes(5);
    expect(
      jest.mocked(loadDocumentEmbeddings).mock.calls.every((call) => call[1].length <= 32),
    ).toBe(true);
  });

  it('separates document revisions, models and audiences', () => {
    const id = ragChunkIdentity(chunk, target);
    expect(ragChunkIdentity({ ...chunk, audience: 'STAFF' }, target)).not.toBe(id);
    expect(ragChunkIdentity({ ...chunk, content: 'Changed' }, target)).not.toBe(id);
    expect(ragChunkIdentity(chunk, { ...target, model: 'model-b' })).not.toBe(id);
    expect(ragCorpusVersion([chunk])).not.toBe(
      ragCorpusVersion([{ ...chunk, content: 'Changed' }]),
    );
  });
});
