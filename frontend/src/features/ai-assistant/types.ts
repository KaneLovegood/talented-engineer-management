export type AiProviderKind =
  'gemini' | 'groq' | 'openrouter' | 'ollama' | 'openai-compatible' | 'local-fallback';

export interface AiSuggestedAction {
  href: string;
  label: string;
}

export interface AiCitation {
  label: string;
  source: string;
}

export interface AiMessageFeedback {
  comment: string | null;
  rating: 'up' | 'down';
  updatedAt: string;
}

export interface AiStreamStatusEvent {
  label: string;
  stage: 'searching_kb' | 'checking_data' | 'estimating' | 'generating';
}

export type AiVisualTargetArea = 'sidebar' | 'header' | 'main' | 'companion' | 'bottom-nav';

export interface AiVisualStep {
  description: string;
  hotspotLabel: string;
  href: string;
  selector?: string;
  stepNumber: number;
  targetArea: AiVisualTargetArea;
  textMatch?: string;
  title: string;
}

export interface AiVisualGuide {
  diagramId: string;
  steps: AiVisualStep[];
  summary: string;
  title: string;
  topic: string;
}

export interface AiChatMessage {
  citations?: AiCitation[];
  clientMessageId: string | null;
  content: string;
  conversationId: string;
  createdAt: string;
  feedback?: AiMessageFeedback | null;
  followUpPrompts?: string[];
  id: string;
  latencyMs?: number | null;
  model: string | null;
  provider: string | null;
  role: 'user' | 'assistant';
  suggestedActions: AiSuggestedAction[];
  toolsUsed: string[];
  visualGuide?: AiVisualGuide | null;
}

export interface AiConversationSummary {
  conversationId: string;
  lastMessagePreview: string;
  messageCount: number;
  title: string;
  updatedAt: string;
}

export interface AiHistoryResponse {
  conversationId: string | null;
  messages: AiChatMessage[];
}

export interface AiStatusResponse {
  available: boolean;
  isExternalLlmConfigured: boolean;
  mode: string;
  model: string;
  provider: AiProviderKind;
  providerLabel: string;
  quickPrompts: string[];
  roleLabel: string;
  userAudience: 'STUDENT' | 'STAFF';
}

export interface SendAiMessageResponse {
  assistantMessage: AiChatMessage;
  conversationId: string;
  userMessage: AiChatMessage;
}

export interface AiProviderHealthItem {
  cooldownUntil: string | null;
  lastError: string | null;
  model: string;
  provider: Exclude<AiProviderKind, 'local-fallback'>;
  status: 'healthy' | 'cooldown';
}

export interface AiAdminAnalyticsResponse {
  cache: {
    hits: number;
    localEntries: number;
    misses: number;
    redisReady: boolean;
    version: number;
  };
  feedback: {
    downCount: number;
    recentDownvoted: Array<{
      assistantExcerpt: string;
      comment: string | null;
      createdAt: string;
      messageId: string;
      userQuestion: string;
    }>;
    satisfactionRate: number | null;
    upCount: number;
  };
  knowledgeBase: {
    customDocCount: number;
    totalChunks: number;
  };
  provider: {
    activeModel: string;
    activeProvider: AiProviderKind;
    candidates: AiProviderHealthItem[];
    isExternalLlmConfigured: boolean;
    mode: string;
  };
  usageLast30Days: {
    avgLatencyMs: number | null;
    totalAssistantReplies: number;
    totalConversations: number;
    totalUserMessages: number;
  };
}

export interface AiPlaygroundResponse {
  kbHits: Array<{
    excerpt: string;
    heading: string;
    score: number;
    source: string;
  }>;
  latencyMs: number;
  llmReply: {
    content: string;
    model: string;
    provider: AiProviderKind;
    toolsUsed: string[];
  } | null;
  matchedGuides: Array<{
    href: string;
    label: string;
    topic: string;
  }>;
  securityVerdict: {
    category: string;
    reply: string;
  } | null;
  visualGuide: AiVisualGuide | null;
}

export function createOptimisticMessage(
  role: 'user' | 'assistant',
  content: string,
  conversationId: string,
  clientMessageId: string | null = null,
): AiChatMessage {
  return {
    citations: [],
    clientMessageId,
    content,
    conversationId,
    createdAt: new Date().toISOString(),
    feedback: null,
    followUpPrompts: [],
    id: clientMessageId ? `optimistic-${clientMessageId}` : 'streaming-active',
    latencyMs: null,
    model: null,
    provider: null,
    role,
    suggestedActions: [],
    toolsUsed: [],
  };
}
