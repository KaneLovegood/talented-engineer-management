import type { AuthUser } from '../auth/auth.types';
import type { AiAgentToolsService } from './ai-agent-tools.service';
import type { AiCitation, AiSuggestedAction, AiVisualGuide } from './ai-assistant.types';
import {
  buildCompactSnapshotText,
  isLivePersonalOrDataQuery,
  isScheduleOrNotificationQuery,
  mergeCitations,
  mergePermittedActions,
} from './ai-assistant-prompt.helper';

export async function buildGroundedSnapshotContext(params: {
  collectedActions: AiSuggestedAction[];
  collectedCitations: AiCitation[];
  currentPath?: string;
  permittedHrefs: Set<string>;
  searchQuery: string;
  toolsService: AiAgentToolsService;
  toolsUsed: Set<string>;
  user: AuthUser;
  userMessage: string;
}): Promise<{ text: string; visualGuide: AiVisualGuide | null }> {
  const {
    collectedActions,
    collectedCitations,
    currentPath,
    permittedHrefs,
    searchQuery,
    toolsService,
    toolsUsed,
    user,
    userMessage,
  } = params;
  const isStudent = user.roleCodes.includes('STUDENT');
  const needsLiveStatus = isLivePersonalOrDataQuery(userMessage);
  const needsSchedule = isScheduleOrNotificationQuery(userMessage);
  const statusTool = isStudent ? 'get_student_status' : 'get_staff_workspace_overview';

  const [statusRes, scheduleRes, guideRes, navRes, kbRes] = await Promise.all([
    needsLiveStatus
      ? toolsService.executeTool(user, statusTool, {}, currentPath)
      : Promise.resolve(null),
    needsSchedule
      ? toolsService.executeTool(user, 'get_my_schedule_and_notifications', {}, currentPath)
      : Promise.resolve(null),
    toolsService.executeTool(user, 'get_system_guide_and_rules', {}, currentPath),
    toolsService.executeTool(user, 'get_app_navigation_guide', { topic: userMessage }, currentPath),
    toolsService.executeTool(user, 'search_knowledge_base', { query: searchQuery }, currentPath),
  ]);

  if (statusRes) {
    toolsUsed.add(statusTool);
    mergePermittedActions(collectedActions, statusRes.suggestedActions, permittedHrefs);
    mergeCitations(collectedCitations, statusRes.citations);
  }
  if (scheduleRes) {
    toolsUsed.add('get_my_schedule_and_notifications');
    mergePermittedActions(collectedActions, scheduleRes.suggestedActions, permittedHrefs);
    mergeCitations(collectedCitations, scheduleRes.citations);
  }
  toolsUsed.add('get_app_navigation_guide');

  const navData = navRes.data as {
    guides?: Array<{ label: string; steps: string[] }>;
    hasExactMatch?: boolean;
  };
  if (navData.hasExactMatch) {
    mergePermittedActions(collectedActions, navRes.suggestedActions, permittedHrefs);
    mergeCitations(collectedCitations, navRes.citations);
  }

  const kbHits = (kbRes.data as { hits?: Array<{ excerpt: string; heading: string }> }).hits ?? [];
  if (kbHits.length > 0) {
    toolsUsed.add('search_knowledge_base');
    mergeCitations(collectedCitations, kbRes.citations);
  }

  const guideData = guideRes.data as {
    allowedEvidenceExtensions?: string;
    contactEmail?: string;
    maxEvidenceFileSizeMb?: number;
  };

  return {
    text: buildCompactSnapshotText({
      guides: navData.guides ?? [],
      hasExactGuideMatch: Boolean(navData.hasExactMatch),
      kbHits,
      rules: guideData,
      scheduleData: scheduleRes?.data as Record<string, unknown> | undefined,
      statusData: statusRes?.data,
    }),
    visualGuide: navData.hasExactMatch ? (navRes.visualGuide ?? null) : null,
  };
}
