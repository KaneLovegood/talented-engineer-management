import { ConfigService } from '@nestjs/config';

import { buildConfiguredProviderCandidates } from '../../../src/ai-assistant/ai-provider-config.helper';
import { resolveEmbeddingProvider } from '../../../src/ai-assistant/ai-semantic-rag.helper';

describe('OpenRouter environment API key validation', () => {
  it('ignores malformed OPENROUTER_API_KEY values that do not start with sk-or-', () => {
    const configService = new ConfigService({
      OPENROUTER_API_KEY: 'invalid-non-openrouter-placeholder-key',
      GROQ_API_KEY: 'gsk_valid_test_key',
    });

    const candidates = buildConfiguredProviderCandidates(configService);
    expect(candidates.map((c) => c.provider)).toEqual(['groq']);

    const embedding = resolveEmbeddingProvider(configService);
    expect(embedding).toBeNull();
  });

  it('registers OpenRouter candidate when OPENROUTER_API_KEY starts with sk-or-', () => {
    const configService = new ConfigService({
      OPENROUTER_API_KEY: 'sk-or-v1-abc123456789',
    });

    const candidates = buildConfiguredProviderCandidates(configService);
    expect(candidates.map((c) => c.provider)).toEqual(['openrouter']);

    const embedding = resolveEmbeddingProvider(configService);
    expect(embedding?.key).toBe('env-openrouter');
  });
});
