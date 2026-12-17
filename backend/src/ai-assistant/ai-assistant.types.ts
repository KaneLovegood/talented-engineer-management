export type AiProviderKind =
  'gemini' | 'groq' | 'openrouter' | 'ollama' | 'openai-compatible' | 'local-fallback';

export type AiConfiguredMode = 'auto' | 'priority_fallback' | 'smart_routing' | AiProviderKind;

export interface AiSuggestedAction {
  href: string;
  label: string;
}

export interface AiCitation {
  label: string;
  source: string;
}

export interface AiImageAttachmentInput {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  name?: string;
}

export interface AiTokenUsage {
  completionTokens: number;
  promptTokens: number;
  totalTokens: number;
}

export interface AiPendingAction {
  dueDate?: string | null;
  endTime?: string | null;
  id: string;
  location?: string | null;
  startTime?: string | null;
  status?: 'pending' | 'confirmed' | 'dismissed';
  title: string;
  type: 'CREATE_TASK' | 'CREATE_CALENDAR_EVENT';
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
  /** Keep the user's chosen record/form instead of navigating to a generic list. */
  navigation?: 'manual';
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

export interface AiToolDeclaration {
  description: string;
  name: string;
  parameters: {
    properties: Record<string, { description: string; type: string }>;
    required?: string[];
    type: 'object';
  };
}

export interface AiToolExecutionResult {
  citations?: AiCitation[];
  data: unknown;
  name: string;
  pendingAction?: AiPendingAction | null;
  suggestedActions?: AiSuggestedAction[];
  visualGuide?: AiVisualGuide | null;
}

export interface AiChatMessageResponse {
  attachmentName?: string | null;
  citations: AiCitation[];
  clientMessageId: string | null;
  content: string;
  conversationId: string;
  createdAt: string;
  feedback: AiMessageFeedback | null;
  followUpPrompts: string[];
  id: string;
  latencyMs: number | null;
  model: string | null;
  pendingAction?: AiPendingAction | null;
  provider: string | null;
  role: 'user' | 'assistant';
  suggestedActions: AiSuggestedAction[];
  tokenUsage?: AiTokenUsage | null;
  toolsUsed: string[];
  visualGuide: AiVisualGuide | null;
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
  messages: AiChatMessageResponse[];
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
  assistantMessage: AiChatMessageResponse;
  conversationId: string;
  userMessage: AiChatMessageResponse;
}

export interface AiAgentRunResult {
  citations?: AiCitation[];
  content: string;
  followUpPrompts?: string[];
  latencyMs?: number;
  model: string;
  pendingAction?: AiPendingAction | null;
  provider: AiProviderKind;
  suggestedActions: AiSuggestedAction[];
  tokenUsage?: AiTokenUsage | null;
  toolsUsed: string[];
  visualGuide: AiVisualGuide | null;
}

export interface AiConversationTurn {
  content: string;
  role: 'user' | 'assistant';
}

export interface AiProviderHealthItem {
  cooldownUntil: string | null;
  id: string;
  label: string;
  lastError: string | null;
  model: string;
  provider: Exclude<AiProviderKind, 'local-fallback'>;
  role: 'general' | 'fast' | 'smart';
  source: 'admin' | 'env';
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
    orchestrationStrategy: 'priority_fallback' | 'smart_routing';
  };
  tokenUsageLast30Days?: {
    byModel: Array<{
      model: string;
      provider: string;
      requests: number;
      totalTokens: number;
    }>;
    completionTokens: number;
    promptTokens: number;
    totalTokens: number;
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

export interface AiHealthCheckProviderItem {
  error: string | null;
  id: string;
  label: string;
  latencyMs: number;
  model: string;
  ok: boolean;
  provider: Exclude<AiProviderKind, 'local-fallback'>;
  replyPreview: string | null;
  role: 'general' | 'fast' | 'smart';
  source: 'admin' | 'env';
  supportsTools: boolean;
}

export interface AiAgentHealthCheckResponse {
  checkedAt: string;
  checks: {
    cache: { detail: string; ok: boolean; status: 'pass' | 'warn' };
    knowledgeBase: {
      chunkCount: number;
      customDocCount: number;
      detail: string;
      ok: boolean;
      probeLatencyMs: number;
      status: 'pass' | 'warn';
    };
    orchestration: {
      detail: string;
      enableHybridPreGrounding: boolean;
      ok: boolean;
      routingStrategy: 'priority_fallback' | 'smart_routing';
      status: 'pass' | 'warn';
      strictGrounding: boolean;
    };
    securityGuard: { detail: string; ok: boolean; status: 'pass' | 'fail' };
  };
  isDraftConfig: boolean;
  overallStatus: 'healthy' | 'degraded' | 'unhealthy';
  providers: AiHealthCheckProviderItem[];
  summary: string;
  totalLatencyMs: number;
}

export interface AiEvalCaseResult {
  audience: 'STUDENT' | 'STAFF';
  category: string;
  id: string;
  latencyMs: number;
  llmModel?: string | null;
  llmProvider?: string | null;
  notes: string;
  passed: boolean;
  query: string;
  replyPreview?: string | null;
}

export interface AiEvalRunResponse {
  cases: AiEvalCaseResult[];
  passRate: number;
  passedCount: number;
  ranLlm: boolean;
  totalCount: number;
  totalLatencyMs: number;
}
