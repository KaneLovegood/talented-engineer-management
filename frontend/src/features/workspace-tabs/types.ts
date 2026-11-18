export const MAX_WORKSPACE_TABS = 8;

export const WORKSPACE_SESSION_COOKIE = 'kstn_ws_session';

export type WorkspaceFormKey =
  'admission-cycle-create' | 'scoring-ruleset-create' | 'template-create' | 'program-create';

export interface WorkspaceTab {
  id: string;
  href: string;
  title: string;
  iconKey: string;
  openerTabId: string | null;
  customTitle?: string;
}

export interface WorkspacePersistedState {
  browserSessionId: string;
  activeTabId: string;
  tabs: WorkspaceTab[];
  drafts: Record<string, Partial<Record<WorkspaceFormKey, unknown>>>;
}
