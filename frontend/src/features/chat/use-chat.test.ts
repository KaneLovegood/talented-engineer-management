// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useChatRealtime } from './use-chat';

const mocks = vi.hoisted(() => {
  const refresh = vi.fn();
  const invalidate = vi.fn();
  const remove = vi.fn();
  const setState = vi.fn();
  return {
    refresh,
    invalidate,
    remove,
    setState,
    client: { invalidateQueries: invalidate, removeQueries: remove },
  };
});
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => mocks.client,
}));
vi.mock('@/features/auth/api/auth.api', () => ({ getCurrentUser: mocks.refresh }));
vi.mock('@/stores/auth.store', () => ({
  useAuthSessionStore: (selector: (state: { user: { id: string } }) => unknown) =>
    selector({ user: { id: 'student' } }),
}));
vi.mock('./chat.store', () => ({ useChatStore: { setState: mocks.setState } }));
vi.mock('./chat.api', () => ({}));

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: (() => void) | null = null;
  close = vi.fn();
  constructor() {
    FakeEventSource.instances.push(this);
  }
}
function Fixture() {
  useChatRealtime();
  return null;
}

describe('Chat realtime lifecycle', () => {
  let root: Root;
  let element: HTMLDivElement;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.refresh.mockResolvedValue({});
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    element = document.createElement('div');
    document.body.append(element);
    root = createRoot(element);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    element.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('recreates a permanently closed stream after refreshing an expired cookie', async () => {
    await act(async () => root.render(createElement(Fixture)));
    const first = FakeEventSource.instances[0];
    await act(async () => first.onerror?.());
    expect(first.close).toHaveBeenCalledOnce();
    expect(mocks.refresh).toHaveBeenCalledWith(true);
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(FakeEventSource.instances).toHaveLength(2);
    await act(async () => FakeEventSource.instances[1].onopen?.());
    expect(mocks.setState).toHaveBeenLastCalledWith({ connection: 'connected' });
    expect(mocks.invalidate).toHaveBeenCalledWith({ queryKey: ['chat', 'student'] });
  });

  it('does not reconnect after logout/unmount while refresh is in flight', async () => {
    let resolveRefresh: (() => void) | undefined;
    mocks.refresh.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveRefresh = resolve;
      }),
    );
    await act(async () => root.render(createElement(Fixture)));
    await act(async () => FakeEventSource.instances[0].onerror?.());
    await act(async () => root.render(null));
    await act(async () => {
      resolveRefresh?.();
    });
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(mocks.remove).toHaveBeenCalledWith({ queryKey: ['chat', 'student'] });
  });

  it('refreshes only this account conversation and message caches when a signal arrives', async () => {
    await act(async () => root.render(createElement(Fixture)));
    await act(async () => FakeEventSource.instances[0].onmessage?.());
    expect(mocks.invalidate.mock.calls).toEqual([
      [{ queryKey: ['chat', 'student', 'conversations'] }],
      [{ queryKey: ['chat', 'student', 'messages'] }],
    ]);
  });
});
