import type { AuthUser } from '../auth/auth.types';
import type { AssistantConfigData } from '../system-config/assistant-config.defaults';
import type { AiAgentToolsService } from './ai-agent-tools.service';
import type {
  AiCitation,
  AiConversationTurn,
  AiImageAttachmentInput,
  AiPendingAction,
  AiStreamStatusEvent,
  AiSuggestedAction,
  AiToolExecutionResult,
  AiVisualGuide,
} from './ai-assistant.types';
import {
  buildAssistantSystemPrompt,
  buildContextAwareSearchQuery,
  compactConversationTurns,
  isLivePersonalOrDataQuery,
  isScheduleOrNotificationQuery,
  mergeCitations,
  mergePermittedActions,
  resolveToolStatusEvent,
} from './ai-assistant-prompt.helper';
import { parseEntityFromPath } from './ai-entity-context.helper';
import { buildCompactSnapshotText } from './ai-grounded-snapshot.helper';
import { normalizeVietnameseText } from './ai-knowledge.data';
import type { AiProviderClient, RunLlmAgentOutput } from './ai-provider.client';

export type AiQueryComplexity = 'simple' | 'complex';

export type AiQueryIntent =
  | 'tour_step'
  | 'criteria_scoring'
  | 'live_status'
  | 'schedule_notifications'
  | 'navigation_howto'
  | 'policy_knowledge'
  | 'compound';

export interface AiExecutionPlan {
  complexity: AiQueryComplexity;
  intent: AiQueryIntent;
  needsCycleCriteria: boolean;
  needsLiveStatus: boolean;
  needsReviewDetails: boolean;
  needsRules: boolean;
  needsSchedule: boolean;
}

const CRITERIA_SCORING_RE =
  /tieu chi|thang diem|cach tinh diem|uoc tinh diem|tinh thu diem|diem cua toi|gpa|ielts|toeic|ma tran|tuyen tinh|theo bac|bo tieu chi/;
const REVIEW_DETAIL_RE =
  /nhan xet|ly do|bo sung minh chung|chi tiet ho so|ho so.*(can bo sung|yeu cau bo sung|tu choi|cho duyet|vua nop lai)|kiem tra chi tiet ho so/;
const RULES_CONTACT_RE =
  /quy dinh|tep|file|dung luong|mb|pdf|email|lien he|zalo|cam nang|chinh sach|hoc bong|quyen loi/;
const COMPLEX_SIGNAL_RE =
  /so sanh|phan tich|tong hop|uoc tinh|tinh thu|chi tiet|quy trinh 4 buoc|vua .* vua|dong thoi|ngoai ra|neu .* thi/;
const HOWTO_SIGNAL_RE =
  /huong dan|cach |o dau|lam sao|lam the nao|buoc nao|vao muc nao|nut nao|chi duong/;

export function planAgentExecution(
  userMessage: string,
  history: AiConversationTurn[] = [],
): AiExecutionPlan {
  const normalized = normalizeVietnameseText(userMessage);
  const words = normalized.split(/\s+/).filter(Boolean);
  const isTourStep =
    normalized.startsWith('ve buoc ') || normalized.startsWith('giai thich chi tiet buoc ');

  const needsLiveStatus = !isTourStep && isLivePersonalOrDataQuery(userMessage);
  const needsSchedule = !isTourStep && isScheduleOrNotificationQuery(userMessage);
  const needsCycleCriteria = !isTourStep && CRITERIA_SCORING_RE.test(normalized);
  const needsReviewDetails = !isTourStep && REVIEW_DETAIL_RE.test(normalized);
  const needsRules = RULES_CONTACT_RE.test(normalized);
  const isHowTo = HOWTO_SIGNAL_RE.test(normalized);

  const liveAxisCount = [
    needsLiveStatus,
    needsSchedule,
    needsCycleCriteria,
    needsReviewDetails,
  ].filter(Boolean).length;

  const isPersonalOrCountSignal =
    /cua toi|cua em|cua minh|trang thai|bao nhieu|con may|da duyet|cho duyet|kiem tra/.test(
      normalized,
    );

  let intent: AiQueryIntent = 'policy_knowledge';
  if (isTourStep) {
    intent = 'tour_step';
  } else if (liveAxisCount >= 2) {
    intent = 'compound';
  } else if (needsCycleCriteria) {
    intent = 'criteria_scoring';
  } else if (isHowTo && !isPersonalOrCountSignal) {
    intent = 'navigation_howto';
  } else if (needsReviewDetails || needsLiveStatus) {
    intent = 'live_status';
  } else if (needsSchedule) {
    intent = 'schedule_notifications';
  } else if (isHowTo) {
    intent = 'navigation_howto';
  }

  const isComplex =
    !isTourStep &&
    (liveAxisCount >= 2 ||
      needsCycleCriteria ||
      needsReviewDetails ||
      COMPLEX_SIGNAL_RE.test(normalized) ||
      words.length >= 22 ||
      (history.length >= 4 && words.length >= 12));

  return {
    complexity: isComplex ? 'complex' : 'simple',
    intent,
    needsCycleCriteria,
    needsLiveStatus,
    needsReviewDetails,
    needsRules,
    needsSchedule,
  };
}

export function buildToolCacheKey(name: string, args: Record<string, unknown>): string {
  const keys = Object.keys(args).sort();
  const stable: Record<string, unknown> = {};
  for (const key of keys) {
    if (args[key] !== undefined && args[key] !== null && args[key] !== '') {
      stable[key] = args[key];
    }
  }
  return `${name}:${JSON.stringify(stable)}`;
}

export async function runHybridPreGrounding(params: {
  collectedActions: AiSuggestedAction[];
  collectedCitations: AiCitation[];
  currentPath?: string;
  detailLevel: 'compact' | 'rich';
  permittedHrefs: Set<string>;
  plan: AiExecutionPlan;
  searchQuery: string;
  toolCache?: Map<string, AiToolExecutionResult>;
  toolsService: AiAgentToolsService;
  toolsUsed: Set<string>;
  user: AuthUser;
  userMessage: string;
}): Promise<{ text: string; visualGuide: AiVisualGuide | null }> {
  const {
    collectedActions,
    collectedCitations,
    currentPath,
    detailLevel,
    permittedHrefs,
    plan,
    searchQuery,
    toolCache,
    toolsService,
    toolsUsed,
    user,
    userMessage,
  } = params;
  const isStudent = user.roleCodes.includes('STUDENT');
  const statusTool = isStudent ? 'get_student_status' : 'get_staff_workspace_overview';

  const execCached = async (
    toolName: string,
    args: Record<string, unknown> = {},
  ): Promise<AiToolExecutionResult> => {
    const cacheKey = buildToolCacheKey(toolName, args);
    const hit = toolCache?.get(cacheKey);
    if (hit) {
      return hit;
    }
    const res = await toolsService.executeTool(user, toolName, args, currentPath);
    toolCache?.set(cacheKey, res);
    return res;
  };

  const hasPageEntity = Boolean(parseEntityFromPath(currentPath));
  const [entityRes, statusRes, scheduleRes, cycleRes, reviewRes, guideRes, navRes, kbRes] =
    await Promise.all([
      hasPageEntity ? execCached('get_current_page_entity_context') : Promise.resolve(null),
      plan.needsLiveStatus ? execCached(statusTool) : Promise.resolve(null),
      plan.needsSchedule ? execCached('get_my_schedule_and_notifications') : Promise.resolve(null),
      plan.needsCycleCriteria
        ? execCached('get_cycle_details_and_criteria')
        : Promise.resolve(null),
      plan.needsReviewDetails
        ? execCached('get_application_review_details')
        : Promise.resolve(null),
      plan.needsRules || detailLevel === 'rich'
        ? execCached('get_system_guide_and_rules')
        : Promise.resolve(null),
      execCached('get_app_navigation_guide', { topic: userMessage }),
      execCached('search_knowledge_base', { query: searchQuery }),
    ]);

  const recordResult = (name: string, res: AiToolExecutionResult | null) => {
    if (!res) {
      return;
    }
    toolsUsed.add(name);
    mergePermittedActions(collectedActions, res.suggestedActions, permittedHrefs);
    mergeCitations(collectedCitations, res.citations);
  };

  if (entityRes && (entityRes.data as Record<string, unknown>)?.entityType) {
    recordResult('get_current_page_entity_context', entityRes);
  }
  recordResult(statusTool, statusRes);
  recordResult('get_my_schedule_and_notifications', scheduleRes);
  recordResult('get_cycle_details_and_criteria', cycleRes);
  recordResult('get_application_review_details', reviewRes);

  const navData = navRes.data as {
    guides?: Array<{ label: string; steps: string[] }>;
    hasExactMatch?: boolean;
  };
  if (navData.hasExactMatch) {
    toolsUsed.add('get_app_navigation_guide');
    mergePermittedActions(collectedActions, navRes.suggestedActions, permittedHrefs);
    mergeCitations(collectedCitations, navRes.citations);
  }

  const kbHits = (kbRes.data as { hits?: Array<{ excerpt: string; heading: string }> }).hits ?? [];
  if (kbHits.length > 0) {
    toolsUsed.add('search_knowledge_base');
    mergeCitations(collectedCitations, kbRes.citations);
  }

  const guideData = (guideRes?.data ?? {}) as {
    allowedEvidenceExtensions?: string;
    contactEmail?: string;
    contactPhone?: string;
    maxEvidenceFileSizeMb?: number;
  };

  return {
    text: buildCompactSnapshotText({
      cycleData: cycleRes?.data as Record<string, unknown> | undefined,
      detailLevel,
      guides: navData.guides ?? [],
      hasExactGuideMatch: Boolean(navData.hasExactMatch),
      kbHits,
      pageEntityData: entityRes?.data as Record<string, unknown> | undefined,
      reviewData: reviewRes?.data as Record<string, unknown> | undefined,
      rules: guideData,
      scheduleData: scheduleRes?.data as Record<string, unknown> | undefined,
      statusData: statusRes?.data,
    }),
    visualGuide: navData.hasExactMatch ? (navRes.visualGuide ?? null) : null,
  };
}

const ENUM_DISPLAY_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bNEEDS_SUPPLEMENT\b/g, 'Yêu cầu bổ sung minh chứng'],
  [/\bCLASS_ASSIGNED\b/g, 'Đã xếp lớp'],
  [/\bIN_PROGRESS\b/g, 'Đang diễn ra'],
  [/\bKSTN_PROGRAM_COORDINATOR\b/g, 'Điều phối viên KSTN'],
  [/\bSYSTEM_ADMINISTRATOR\b/g, 'Quản trị hệ thống'],
  [/\bACADEMIC_AFFAIRS_REPRESENTATIVE\b/g, 'Đại diện Phòng Đào tạo'],
  [/\bFACULTY_LEADERSHIP_REPRESENTATIVE\b/g, 'Lãnh đạo Khoa'],
  [/\bSCHOOL_LEADERSHIP\b/g, 'Ban Giám hiệu'],
];

export function polishGroundedOutput(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  let cleaned = raw
    .replaceAll(/<\/?du_lieu_he_thong_chi_doc>/gi, '')
    .replaceAll(/<\/?system_context>/gi, '')
    .trim();

  for (const [pattern, label] of ENUM_DISPLAY_REPLACEMENTS) {
    cleaned = cleaned.replaceAll(pattern, label);
  }

  return cleaned.trim();
}

export async function runOrchestratedLlmTurn(params: {
  assistantConfig?: AssistantConfigData | null;
  attachment?: AiImageAttachmentInput;
  collectedActions: AiSuggestedAction[];
  collectedCitations: AiCitation[];
  currentPath?: string;
  history: AiConversationTurn[];
  onDelta?: (delta: string) => void;
  onStatus?: (status: AiStreamStatusEvent) => void;
  permittedHrefs: Set<string>;
  providerClient: AiProviderClient;
  signal?: AbortSignal;
  toolsService: AiAgentToolsService;
  toolsUsed: Set<string>;
  user: AuthUser;
  userMessage: string;
}): Promise<{
  llmResult: RunLlmAgentOutput | null;
  pendingAction: AiPendingAction | null;
  visualGuide: AiVisualGuide | null;
}> {
  const {
    assistantConfig,
    attachment,
    collectedActions,
    collectedCitations,
    currentPath,
    history,
    onDelta,
    onStatus,
    permittedHrefs,
    providerClient,
    signal,
    toolsService,
    toolsUsed,
    user,
    userMessage,
  } = params;

  const compactHistory = compactConversationTurns(history);
  const contextSearchQuery = buildContextAwareSearchQuery(userMessage, history);
  const plan = planAgentExecution(userMessage, compactHistory);
  const systemPrompt = buildAssistantSystemPrompt(
    user,
    currentPath,
    assistantConfig ?? undefined,
    plan.intent,
  );
  const toolDeclarations = toolsService.getScopedDeclarations(user, userMessage, history);
  const toolCache = new Map<string, AiToolExecutionResult>();
  const orchestration = assistantConfig?.orchestration;
  let resolvedVisualGuide: AiVisualGuide | null = null;
  let resolvedPendingAction: AiPendingAction | null = null;

  const loadGrounded = async (detailLevel: 'compact' | 'rich') => {
    const grounded = await runHybridPreGrounding({
      collectedActions,
      collectedCitations,
      currentPath,
      detailLevel,
      permittedHrefs,
      plan,
      searchQuery: contextSearchQuery,
      toolCache,
      toolsService,
      toolsUsed,
      user,
      userMessage,
    });
    if (grounded.visualGuide && !resolvedVisualGuide) {
      resolvedVisualGuide = grounded.visualGuide;
    }
    return grounded.text;
  };

  let preGroundedSnapshot = '';
  if (orchestration?.enableHybridPreGrounding !== false) {
    onStatus?.({
      label: attachment
        ? 'Đang chuẩn bị phân tích ảnh minh chứng & quy chế KSTN...'
        : 'Đang tra cứu tri thức & dữ liệu KSTN...',
      stage: 'searching_kb',
    });
    preGroundedSnapshot = await loadGrounded('rich');
    onStatus?.({ label: 'Đang tổng hợp câu trả lời...', stage: 'generating' });
  }

  const llmResult = await providerClient.runWithFallback({
    attachment,
    customInstructions: assistantConfig?.systemInstructions,
    history: compactHistory,
    modelOverride: assistantConfig?.modelOverride,
    onDelta,
    onStatus,
    onToolCall: async (name, args) => {
      const cacheKey = buildToolCacheKey(name, args);
      const cachedTool = toolCache.get(cacheKey);
      if (cachedTool) {
        toolsUsed.add(name);
        if (cachedTool.pendingAction && !resolvedPendingAction) {
          resolvedPendingAction = cachedTool.pendingAction;
        }
        return cachedTool;
      }
      onStatus?.(resolveToolStatusEvent(name));
      toolsUsed.add(name);
      const result = await toolsService.executeTool(user, name, args, currentPath);
      toolCache.set(cacheKey, result);
      mergePermittedActions(collectedActions, result.suggestedActions, permittedHrefs);
      mergeCitations(collectedCitations, result.citations);
      if (result.visualGuide && !resolvedVisualGuide) {
        resolvedVisualGuide = result.visualGuide;
      }
      if (result.pendingAction && !resolvedPendingAction) {
        resolvedPendingAction = result.pendingAction;
      }
      return result;
    },
    orchestration,
    preGroundedSnapshot,
    preloadContext: async (detailLevel = 'compact') =>
      preGroundedSnapshot && detailLevel === 'rich'
        ? preGroundedSnapshot
        : loadGrounded(detailLevel),
    queryComplexity: attachment ? 'complex' : plan.complexity,
    runtimeProviders: assistantConfig?.providers,
    signal,
    systemPrompt,
    temperature: assistantConfig?.temperature,
    tools: toolDeclarations,
    userMessage,
  });

  return { llmResult, pendingAction: resolvedPendingAction, visualGuide: resolvedVisualGuide };
}
