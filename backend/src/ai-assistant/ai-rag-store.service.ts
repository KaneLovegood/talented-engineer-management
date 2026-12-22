import { createHash } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { AiCacheService } from './ai-cache.service';
import type { KnowledgeChunk } from './ai-knowledge-base.service';
import type { EmbeddingProviderTarget } from './ai-semantic-rag.helper';
import {
  embeddingCacheKey,
  loadDocumentEmbeddings,
  validEmbedding,
} from './ai-vector-cache.helper';
import { type AiRagChunkDocument, AiRagChunkEntity } from './schemas/ai-rag-chunk.schema';

export function ragChunkIdentity(chunk: KnowledgeChunk, target: EmbeddingProviderTarget): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        chunk.source,
        chunk.heading,
        chunk.audience,
        chunk.content,
        embeddingCacheKey(target, `${chunk.heading}\n${chunk.content.slice(0, 600)}`),
      ]),
    )
    .digest('hex');
}

export function ragCorpusVersion(chunks: KnowledgeChunk[]): string {
  return createHash('sha256')
    .update(
      JSON.stringify(
        chunks.map((chunk) => [chunk.source, chunk.heading, chunk.audience, chunk.content]),
      ),
    )
    .digest('hex');
}

@Injectable()
export class AiRagStoreService {
  private readonly logger = new Logger(AiRagStoreService.name);

  constructor(
    @InjectModel(AiRagChunkEntity.name) private readonly model: Model<AiRagChunkDocument>,
  ) {}

  /** Materialize the current authorized corpus; old revisions are never searched. */
  async loadOrImport(
    chunks: KnowledgeChunk[],
    target: EmbeddingProviderTarget,
    cache?: AiCacheService,
  ): Promise<number[][] | null> {
    const vectors: number[][] = [];
    for (let offset = 0; offset < chunks.length; offset += 32) {
      const batch = chunks.slice(offset, offset + 32);
      const ids = batch.map((chunk) => ragChunkIdentity(chunk, target));
      const stored = await this.model
        .find({ _id: { $in: ids } })
        .select({ _id: 1, vector: 1, dimensions: 1 })
        .lean()
        .exec();
      const byId = new Map(
        stored
          .filter((row) => validEmbedding(row.vector) && row.vector.length === row.dimensions)
          .map((row) => [row._id, row.vector]),
      );
      const missing = batch.map((_, i) => i).filter((i) => !byId.has(ids[i]));
      if (missing.length) {
        const texts = missing.map((i) => `${batch[i].heading}\n${batch[i].content.slice(0, 600)}`);
        // Imports existing Redis vectors first; only missing embeddings call the provider.
        const fresh = await loadDocumentEmbeddings(target, texts, cache);
        if (!fresh) {
          this.logger.warn(
            `RAG MongoDB import failed: embedding provider returned no vectors (${target.provider}/${target.model}).`,
          );
          return null;
        }
        const writes = missing.map((i, index) => {
          const chunk = batch[i];
          const vector = fresh[index];
          byId.set(ids[i], vector);
          return {
            updateOne: {
              filter: { _id: ids[i] },
              update: {
                $set: {
                  source: chunk.source,
                  heading: chunk.heading,
                  content: chunk.content,
                  audience: chunk.audience,
                  embeddingKey: embeddingCacheKey(target, texts[index]),
                  embeddingModel: target.model,
                  provider: target.provider,
                  dimensions: vector.length,
                  vector,
                },
              },
              upsert: true,
            },
          };
        });
        await this.model.bulkWrite(writes, { ordered: false });
      }
      vectors.push(...ids.map((id) => byId.get(id)!));
    }
    if (vectors.some((vector) => vector.length !== vectors[0]?.length)) {
      this.logger.warn(
        'RAG import contains incompatible embedding dimensions; using lexical search.',
      );
      return null;
    }
    this.logger.log(`RAG MongoDB corpus ready: ${vectors.length} chunks loaded into RAM.`);
    return vectors;
  }
}
