import type { AuthUser } from '../auth/auth.types';
import type { AssistantConfigData } from '../system-config/assistant-config.defaults';
import { formatCriteriaMarkdownReply, isPureCriteriaListQuery } from './ai-admission-format.helper';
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
  buildCycleContextQuery,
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
  needsSystemRoles: boolean;
}

const CRITERIA_SCORING_RE =
  /\b(tieu chi|thang diem|cach tinh diem|uoc tinh diem|tinh thu diem|diem cua toi|gpa|ielts|toeic|ma tran|tuyen tinh|theo bac|bo tieu chi|barem|chi tieu|thanh tich gi|cac thanh tich|nhung thanh tich|can(?: phai)? nop(?: cac| nhung)? (?:thanh tich|minh chung|gi))\b/;
const CRITERIA_LIVE_SIGNAL_RE =
  /\b(uoc tinh|tinh thu|duoc may diem|bao nhieu diem|diem cua toi|diem cua em|diem cua minh|dot tuyen|dot k\d+|k\d{2}|xet tuyen|dang mo|cua toi|cua em|cua minh|kiem tra|can(?: phai)? nop)\b|\bdot(?:\s+(?:xet\s+tuyen|xet\s+duyet))?\s+(?:hien\s+tai|dang\s+mo|nay)\b|\b(gpa|ielts|toeic)\s*[:=]?\s*\d/;
const REVIEW_DETAIL_RE =
  /\b(nhan xet|ly do|chi tiet ho so|danh sach ho so|ho so uu tien|can cham|vua nop lai)\b|ho so.*(can bo sung|yeu cau bo sung|tu choi|cho duyet|vua nop lai)/;
const REVIEW_LIVE_SIGNAL_RE =
  /\b(cua toi|cua em|cua minh|kiem tra|xem chi tiet|liet ke|danh sach|uu tien|cho duyet|can duyet|can cham|vua nop lai|ho so nay|bi tu choi|dang bao|nhan xet cua giang vien|ly do tu choi)\b|\bdot(?:\s+(?:xet\s+tuyen|xet\s+duyet))?\s+(?:hien\s+tai|dang\s+mo|nay)\b/;
const REVIEW_OWNERSHIP_RE = /\b(cua toi|cua em|cua minh|kiem tra|liet ke|danh sach|ho so nay)\b/;
const PURE_HOWTO_WORKFLOW_RE =
  /\b(huong dan|cach |o dau|vao dau|lam sao|lam the nao|xu ly the nao|quy trinh|co hoan tac|co duoc khong|neu .* thi)\b/;
const STATUS_SPECIFIC_RE =
  /\b(ho so|trang thai|kiem tra|tom tat|thong ke|tien do|cho duyet|can duyet|kho thanh tich|thanh tich|lop|dieu phoi vien|pham vi|chuong trinh|con may|con bao nhieu|sap het han)\b|\b(bao nhieu|so luong)\s+(ho so|dot|thanh tich|sinh vien|chuong trinh|lop|chi tieu|slot)\b/;
const RULES_CONTACT_RE =
  /\b(quy dinh|tep|file|dung luong|mb|pdf|png|jpg|duoi file|dinh dang|email|sdt|so dien thoai|hotline|lien he|dia chi|zalo|fanpage|cam nang|chinh sach|hoc bong|quyen loi)\b/;
const COMPLEX_SIGNAL_RE =
  /\b(so sanh|phan tich|tong hop|uoc tinh|tinh thu|chi tiet|quy trinh 4 buoc|vua .* vua|dong thoi|ngoai ra|neu .* thi)\b/;
const HOWTO_SIGNAL_RE =
  /\b(huong dan|cach |o dau|vao dau|lam sao|lam the nao|xu ly the nao|buoc nao|vao muc nao|nut nao|chi duong)\b/;
const SYSTEM_ROLES_RE = /\b(?:role|roles|vai tro|tac nhan)\b/;
const ELIGIBILITY_FOLLOWUP_RE =
  /\b(nop ho so|xet tuyen|du dieu kien|trung tuyen)\b.*\b(duoc khong|dc khong|duoc ko|co duoc|khong|chua)\b|\b(co|dc|duoc)\s+(nop|xet|du)\s+(ho so|tuyen|dieu kien)\b/;
const BARE_SCORE_RE = /\b\d[.,]\d+\b/;

function resolveQueryIntent(flags: {
  isHowTo: boolean;
  isTourStep: boolean;
  liveAxisCount: number;
  needsCycleCriteria: boolean;
  needsLiveStatus: boolean;
  needsReviewDetails: boolean;
  needsSchedule: boolean;
}): AiQueryIntent {
  if (flags.isTourStep) {
    return 'tour_step';
  }
  if (flags.liveAxisCount >= 2) {
    return 'compound';
  }
  if (flags.needsCycleCriteria) {
    return 'criteria_scoring';
  }
  if (flags.isHowTo && flags.liveAxisCount === 0) {
    return 'navigation_howto';
  }
  if (flags.needsReviewDetails || flags.needsLiveStatus) {
    return 'live_status';
  }
  if (flags.needsSchedule) {
    return 'schedule_notifications';
  }
  return flags.isHowTo ? 'navigation_howto' : 'policy_knowledge';
}

export function planAgentExecution(
  userMessage: string,
  history: AiConversationTurn[] = [],
): AiExecutionPlan {
  const normalized = normalizeVietnameseText(userMessage);
  const words = normalized.split(/\s+/).filter(Boolean);
  const isTourStep =
    normalized.startsWith('ve buoc ') || normalized.startsWith('giai thich chi tiet buoc ');

  const hasLiveSignal = !isTourStep && isLivePersonalOrDataQuery(userMessage);
  const needsSchedule = !isTourStep && isScheduleOrNotificationQuery(userMessage);
  const contextual = normalizeVietnameseText(buildContextAwareSearchQuery(userMessage, history));
  const needsCycleCriteria =
    !isTourStep &&
    ((CRITERIA_SCORING_RE.test(contextual) &&
      (CRITERIA_LIVE_SIGNAL_RE.test(contextual) || BARE_SCORE_RE.test(normalized))) ||
      ELIGIBILITY_FOLLOWUP_RE.test(normalized) ||
      /\b(dieu kien|du dieu kien|duoc xet|co xet|dc xet|duoc nop)\b.*\b(tuyen|ho so)\b/.test(
        contextual,
      ));
  const isPureHowToWithoutOwner =
    PURE_HOWTO_WORKFLOW_RE.test(normalized) && !REVIEW_OWNERSHIP_RE.test(normalized);
  const needsReviewDetails =
    !isTourStep &&
    !isPureHowToWithoutOwner &&
    REVIEW_DETAIL_RE.test(normalized) &&
    REVIEW_LIVE_SIGNAL_RE.test(normalized);
  const needsSystemRoles = !isTourStep && SYSTEM_ROLES_RE.test(normalized);
  const needsLiveStatus =
    hasLiveSignal &&
    (STATUS_SPECIFIC_RE.test(normalized) ||
      (!needsCycleCriteria && !needsSchedule && !needsSystemRoles));
  const needsRules = !isTourStep && RULES_CONTACT_RE.test(normalized);
  const isHowTo = HOWTO_SIGNAL_RE.test(normalized);

  const liveAxisCount = [
    needsLiveStatus,
    needsSchedule,
    needsCycleCriteria,
    needsReviewDetails,
  ].filter(Boolean).length;

  const intent = resolveQueryIntent({
    isHowTo,
    isTourStep,
    liveAxisCount,
    needsCycleCriteria,
    needsLiveStatus,
    needsReviewDetails,
    needsSchedule,
  });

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
    needsSystemRoles,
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
  cycleContextQuery?: string;
  detailLevel: 'compact' | 'rich';
  permittedHrefs: Set<string>;
  plan: AiExecutionPlan;
  searchQuery: string;
  toolCache?: Map<string, AiToolExecutionResult>;
  toolsService: AiAgentToolsService;
  toolsUsed: Set<string>;
  user: AuthUser;
  userMessage: string;
}): Promise<{
  cycleData?: Record<string, unknown>;
  text: string;
  visualGuide: AiVisualGuide | null;
}> {
  const {
    collectedActions,
    collectedCitations,
    currentPath,
    cycleContextQuery,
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

  const pageEntity = parseEntityFromPath(currentPath);
  const hasPageEntity =
    Boolean(pageEntity) && !(pageEntity?.entityType === 'cycle' && plan.needsCycleCriteria);
  const [
    entityRes,
    statusRes,
    scheduleRes,
    cycleRes,
    reviewRes,
    guideRes,
    rolesRes,
    navRes,
    kbRes,
  ] = await Promise.all([
    hasPageEntity ? execCached('get_current_page_entity_context') : Promise.resolve(null),
    plan.needsLiveStatus ? execCached(statusTool) : Promise.resolve(null),
    plan.needsSchedule ? execCached('get_my_schedule_and_notifications') : Promise.resolve(null),
    plan.needsCycleCriteria
      ? execCached(
          'get_cycle_details_and_criteria',
          pageEntity?.entityType === 'cycle'
            ? { cycleQuery: pageEntity.entityId }
            : { contextQuery: cycleContextQuery || searchQuery },
        )
      : Promise.resolve(null),
    plan.needsReviewDetails ? execCached('get_application_review_details') : Promise.resolve(null),
    plan.needsRules ? execCached('get_system_guide_and_rules') : Promise.resolve(null),
    plan.needsSystemRoles ? execCached('get_system_roles') : Promise.resolve(null),
    plan.intent === 'criteria_scoring'
      ? Promise.resolve({ data: {}, name: 'get_app_navigation_guide' } as AiToolExecutionResult)
      : execCached('get_app_navigation_guide', { topic: userMessage }),
    plan.intent === 'criteria_scoring'
      ? Promise.resolve({
          data: { hits: [] },
          name: 'search_knowledge_base',
        } as AiToolExecutionResult)
      : execCached('search_knowledge_base', { query: searchQuery }),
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
  recordResult('get_system_guide_and_rules', guideRes);
  recordResult('get_system_roles', rolesRes);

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
    cycleData: cycleRes?.data as Record<string, unknown> | undefined,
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
      systemRolesData: rolesRes?.data as Record<string, unknown> | undefined,
    }),
    visualGuide: navData.hasExactMatch ? (navRes.visualGuide ?? null) : null,
  };
}

const ENUM_DISPLAY_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bNEEDS_SUPPLEMENT\b/g, 'Yêu cầu bổ sung minh chứng'],
  [/\bCLASS_ASSIGNED\b/g, 'Đã xếp lớp'],
  [/\bIN_PROGRESS\b/g, 'Đang diễn ra'],
  [/\bPENDING\b/g, 'Đang chờ xét duyệt'],
  [/\bAPPROVED\b/g, 'Đã duyệt'],
  [/\bREJECTED\b/g, 'Không đạt / Từ chối'],
  [/\bDRAFT\b/g, 'Bản nháp'],
  [/\bENDED\b/g, 'Đã kết thúc'],
  [/\bCONTINUED\b/g, 'Đủ điều kiện chuyển tiếp'],
  [/\bKSTN_PROGRAM_COORDINATOR\b/g, 'Người phụ trách chương trình'],
  [/\bSYSTEM_ADMINISTRATOR\b/g, 'Quản trị hệ thống'],
  [/\bACADEMIC_AFFAIRS_REPRESENTATIVE\b/g, 'Phòng Đào tạo'],
  [/\bFACULTY_LEADERSHIP_REPRESENTATIVE\b/g, 'Lãnh đạo Khoa'],
  [/\bSCHOOL_LEADERSHIP\b/g, 'Ban giám hiệu'],
  [/\bFACULTY_ADMINISTRATOR\b/g, 'Giáo vụ Khoa'],
  [/\bMAJOR_HEAD\b/g, 'Chủ Nhiệm Ngành'],
];

export function polishGroundedOutput(raw: string | null | undefined): string {
  if (!raw) {
    return '';
  }
  let cleaned = raw
    .replaceAll('\r\n', '\n')
    .replaceAll(/<\/?du_lieu_he_thong_chi_doc>/gi, '')
    .replaceAll(/<\/?system_context>/gi, '')
    .trim();

  for (const [pattern, label] of ENUM_DISPLAY_REPLACEMENTS) {
    cleaned = cleaned.replaceAll(pattern, label);
  }

  return cleaned.replaceAll(/\n{3,}/g, '\n\n').trim();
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

  const plan = planAgentExecution(userMessage, history);
  const effectiveComplexity: AiQueryComplexity = attachment ? 'complex' : plan.complexity;
  const isCompactPrimary =
    !attachment &&
    Boolean(providerClient.isPrimaryProviderCompact?.(assistantConfig, effectiveComplexity));
  const preferredDetailLevel: 'compact' | 'rich' = isCompactPrimary ? 'compact' : 'rich';

  const compactHistory = compactConversationTurns(history, isCompactPrimary ? 4 : 6);
  const contextSearchQuery = buildContextAwareSearchQuery(userMessage, history);
  const cycleContextQuery = buildCycleContextQuery(userMessage, history);
  const systemPrompt = buildAssistantSystemPrompt(
    user,
    currentPath,
    assistantConfig ?? undefined,
    plan.intent,
    isCompactPrimary,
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
      cycleContextQuery,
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
    return grounded;
  };

  let preGroundedSnapshot = '';
  let preGroundedCycleData: Record<string, unknown> | undefined;
  let preGroundedDetailLevel: 'compact' | 'rich' | null = null;
  if (orchestration?.enableHybridPreGrounding !== false) {
    onStatus?.({
      label: attachment
        ? 'Đang chuẩn bị phân tích ảnh minh chứng & quy chế KSTN...'
        : 'Đang tra cứu tri thức & dữ liệu KSTN...',
      stage: 'searching_kb',
    });
    const grounded = await loadGrounded(preferredDetailLevel);
    preGroundedSnapshot = grounded.text;
    preGroundedCycleData = grounded.cycleData;
    preGroundedDetailLevel = preferredDetailLevel;
    if (
      !attachment &&
      plan.intent === 'criteria_scoring' &&
      preGroundedCycleData &&
      isPureCriteriaListQuery(userMessage)
    ) {
      const content = formatCriteriaMarkdownReply(preGroundedCycleData);
      onDelta?.(content);
      return {
        llmResult: { content, model: 'kstn-criteria-direct', provider: 'local-fallback' },
        pendingAction: null,
        visualGuide: null,
      };
    }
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
      preGroundedSnapshot && preGroundedDetailLevel === detailLevel
        ? preGroundedSnapshot
        : (await loadGrounded(detailLevel)).text,
    queryComplexity: effectiveComplexity,
    runtimeProviders: assistantConfig?.providers,
    signal,
    systemPrompt,
    temperature: assistantConfig?.temperature,
    tools: toolDeclarations,
    userMessage,
  });

  return { llmResult, pendingAction: resolvedPendingAction, visualGuide: resolvedVisualGuide };
}
