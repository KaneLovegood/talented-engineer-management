// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { WORKSPACE_SESSION_COOKIE, type WorkspacePersistedState } from '../types';
import {
  clearWorkspaceSessionStorage,
  getOrCreateBrowserSessionId,
  getStorageKey,
  loadWorkspaceSessionState,
  saveWorkspaceSessionState,
} from './browser-session-storage';

function resetBrowserStorageAndCookies() {
  window.localStorage.clear();
  document.cookie = `${WORKSPACE_SESSION_COOKIE}=; path=/; Max-Age=0; SameSite=Lax`;
}

function makeSampleState(
  browserSessionId: string,
  href = '/dashboard/programs',
): WorkspacePersistedState {
  return {
    browserSessionId,
    activeTabId: 'tab-1',
    tabs: [
      {
        id: 'tab-1',
        href,
        title: 'Danh sách chương trình',
        iconKey: 'layout-grid',
        openerTabId: null,
      },
    ],
    drafts: {
      'tab-1': {
        'admission-cycle-create': { name: 'Đợt tuyển K21' },
      },
    },
  };
}

describe('browser-session-storage', () => {
  beforeEach(() => {
    resetBrowserStorageAndCookies();
  });

  it('persists and reloads state when browser session cookie matches', () => {
    const sessionId = getOrCreateBrowserSessionId();
    const state = makeSampleState(sessionId);

    saveWorkspaceSessionState('u1', state);

    expect(loadWorkspaceSessionState('u1')).toEqual(state);
  });

  it('wipes stale localStorage and returns null when browser session cookie is missing', () => {
    const staleState = makeSampleState('s-old');
    saveWorkspaceSessionState('u1', staleState);

    expect(window.localStorage.getItem(getStorageKey('u1'))).not.toBeNull();
    expect(loadWorkspaceSessionState('u1')).toBeNull();
    expect(window.localStorage.getItem(getStorageKey('u1'))).toBeNull();
  });

  it('isolates persisted state between distinct userIds', () => {
    const sessionId = getOrCreateBrowserSessionId();
    const stateU1 = makeSampleState(sessionId, '/dashboard/programs');
    const stateU2 = makeSampleState(sessionId, '/dashboard/admission-cycles');

    saveWorkspaceSessionState('u1', stateU1);
    saveWorkspaceSessionState('u2', stateU2);

    expect(loadWorkspaceSessionState('u1')).toEqual(stateU1);
    expect(loadWorkspaceSessionState('u2')).toEqual(stateU2);
  });

  it('clears user storage and expires session cookie on clearWorkspaceSessionStorage', () => {
    const sessionId = getOrCreateBrowserSessionId();
    saveWorkspaceSessionState('u1', makeSampleState(sessionId));

    clearWorkspaceSessionStorage('u1');

    expect(window.localStorage.getItem(getStorageKey('u1'))).toBeNull();
    expect(document.cookie).not.toContain(`${WORKSPACE_SESSION_COOKIE}=`);
    expect(loadWorkspaceSessionState('u1')).toBeNull();
  });

  it('returns null safely and removes corrupted JSON from localStorage', () => {
    getOrCreateBrowserSessionId();
    window.localStorage.setItem(getStorageKey('u1'), '{bad-json');

    expect(loadWorkspaceSessionState('u1')).toBeNull();
    expect(window.localStorage.getItem(getStorageKey('u1'))).toBeNull();
  });
});
