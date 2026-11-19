export type AiProviderKind =
  'gemini' | 'groq' | 'openrouter' | 'ollama' | 'openai-compatible' | 'local-fallback';

export interface AiSuggestedAction {
  href: string;
  label: string;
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
  clientMessageId: string | null;
  content: string;
  conversationId: string;
  createdAt: string;
  id: string;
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

export function createOptimisticMessage(
  role: 'user' | 'assistant',
  content: string,
  conversationId: string,
  clientMessageId: string | null = null,
): AiChatMessage {
  return {
    clientMessageId,
    content,
    conversationId,
    createdAt: new Date().toISOString(),
    id: clientMessageId ? `optimistic-${clientMessageId}` : 'streaming-active',
    model: null,
    provider: null,
    role,
    suggestedActions: [],
    toolsUsed: [],
  };
}
