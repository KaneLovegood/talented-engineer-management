export type AiProviderKind =
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'ollama'
  | 'openai-compatible'
  | 'local-fallback';

export type AiConfiguredMode = 'auto' | AiProviderKind;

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
  data: unknown;
  name: string;
  suggestedActions?: AiSuggestedAction[];
  visualGuide?: AiVisualGuide | null;
}

export interface AiChatMessageResponse {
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
  content: string;
  model: string;
  provider: AiProviderKind;
  suggestedActions: AiSuggestedAction[];
  toolsUsed: string[];
  visualGuide: AiVisualGuide | null;
}

export interface AiConversationTurn {
  content: string;
  role: 'user' | 'assistant';
}
