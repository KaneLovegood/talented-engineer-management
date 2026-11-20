import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { AiProviderClient } from './ai-provider.client';

const OLLAMA_KEEP_WARM_INTERVAL_MS = 45 * 60_000;

@Injectable()
export class AiWarmupService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AiWarmupService.name);
  private keepWarmTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly knowledgeBaseService: AiKnowledgeBaseService,
    private readonly providerClient: AiProviderClient,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined) {
      return;
    }
    if (this.configService.get<string>('AI_WARMUP_ENABLED') === 'false') {
      return;
    }

    // Non-blocking background warm-up so HTTP server & /api/health become ready immediately
    void this.runWarmup();

    if (this.configService.get<string>('OLLAMA_BASE_URL')) {
      this.keepWarmTimer = setInterval(() => {
        void this.providerClient.warmupOllama();
      }, OLLAMA_KEEP_WARM_INTERVAL_MS);
      this.keepWarmTimer.unref?.();
    }
  }

  onModuleDestroy(): void {
    if (this.keepWarmTimer) {
      clearInterval(this.keepWarmTimer);
      this.keepWarmTimer = null;
    }
  }

  async runWarmup(): Promise<void> {
    const startMs = Date.now();
    try {
      const chunkCount = await this.knowledgeBaseService.warmup();
      const ollamaWarmed = await this.providerClient.warmupOllama();
      this.logger.log(
        `AI warm-up completed in ${String(Date.now() - startMs)}ms (kbChunks=${String(chunkCount)}, ollamaWarmed=${String(ollamaWarmed)})`,
      );
    } catch (error) {
      this.logger.warn(
        `AI warm-up finished with warning: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
