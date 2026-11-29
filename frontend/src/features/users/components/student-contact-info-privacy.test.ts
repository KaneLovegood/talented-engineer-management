// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentContactInfoForm } from '@/features/users/components/student-contact-info-form';

const apiMocks = vi.hoisted(() => ({
  updateMyStudentProfile: vi.fn(),
}));

vi.mock('@/features/programs/api/programs.api', () => ({
  updateMyStudentProfile: apiMocks.updateMyStudentProfile,
}));

vi.mock('@/lib/notification', () => ({
  notification: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: {
    mutationFn: (input: unknown) => Promise<unknown>;
    onError?: (error: unknown) => void;
    onSuccess?: (data: unknown) => void;
  }) => ({
    isPending: false,
    mutate: (input: unknown) => {
      void options
        .mutationFn(input)
        .then((res) => options.onSuccess?.(res))
        .catch((err) => options.onError?.(err));
    },
  }),
  useQueryClient: () => ({
    invalidateQueries: vi.fn(),
  }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const SWITCH_IDS = ['toggle-publish-phone', 'toggle-publish-dob', 'toggle-publish-pob'] as const;

function getSwitchElement(container: HTMLElement, id: string): HTMLElement {
  const el = container.querySelector<HTMLElement>(`#${id}`);
  if (el?.getAttribute('role') === 'switch') {
    return el;
  }
  const label = container.querySelector<HTMLLabelElement>(`label[for="${id}"]`);
  const fallback = label?.parentElement?.querySelector<HTMLElement>('[role="switch"]');
  expect(fallback).not.toBeNull();
  return fallback!;
}

describe('StudentContactInfoForm privacy switch control', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.updateMyStudentProfile.mockResolvedValue({});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it('renders fixed "Công khai" labels beside switches and "Luôn công khai" on class row', async () => {
    await act(async () => {
      root?.render(
        createElement(StudentContactInfoForm, {
          initialProfile: {
            className: 'DHKTPM19A',
            dateOfBirth: '15/08/2005',
            id: 'sp-1',
            name: 'Nguyễn Văn A',
            phone: '0912345678',
            placeOfBirth: 'TP. Hồ Chí Minh',
            publishedFields: ['institutionalEmail', 'dateOfBirth'],
            studentCode: '22684551',
          },
        }),
      );
    });

    expect(container.textContent).toContain('Luôn công khai');
    expect(container.textContent).not.toContain('Riêng tư');
    expect(container.textContent).not.toContain('Công khai lớp');
    expect(container.textContent).not.toContain('Công khai trong lớp');

    for (const id of SWITCH_IDS) {
      const label = container.querySelector<HTMLLabelElement>(`label[for="${id}"]`);
      expect(label?.textContent?.trim()).toBe('Công khai');
    }

    expect(getSwitchElement(container, 'toggle-publish-phone').getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(getSwitchElement(container, 'toggle-publish-dob').getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(getSwitchElement(container, 'toggle-publish-pob').getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('toggles switches cleanly while keeping labels fixed and submits updated publishedFields', async () => {
    await act(async () => {
      root?.render(
        createElement(StudentContactInfoForm, {
          initialProfile: {
            className: 'DHKTPM19A',
            dateOfBirth: '15/08/2005',
            id: 'sp-1',
            name: 'Nguyễn Văn A',
            phone: '0912345678',
            placeOfBirth: 'TP. Hồ Chí Minh',
            publishedFields: ['institutionalEmail', 'dateOfBirth'],
            studentCode: '22684551',
          },
        }),
      );
    });

    const phoneSwitch = getSwitchElement(container, 'toggle-publish-phone');
    const dobSwitch = getSwitchElement(container, 'toggle-publish-dob');

    await act(async () => {
      phoneSwitch.click();
      dobSwitch.click();
    });

    expect(getSwitchElement(container, 'toggle-publish-phone').getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(getSwitchElement(container, 'toggle-publish-dob').getAttribute('aria-checked')).toBe(
      'false',
    );

    for (const id of SWITCH_IDS) {
      const label = container.querySelector<HTMLLabelElement>(`label[for="${id}"]`);
      expect(label?.textContent?.trim()).toBe('Công khai');
    }
    expect(container.textContent).not.toContain('Riêng tư');

    const form = container.querySelector('form');
    expect(form).not.toBeNull();

    await act(async () => {
      form?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(apiMocks.updateMyStudentProfile).toHaveBeenCalledTimes(1);
    expect(apiMocks.updateMyStudentProfile).toHaveBeenCalledWith({
      className: 'DHKTPM19A',
      dateOfBirth: '15/08/2005',
      phone: '0912345678',
      placeOfBirth: 'TP. Hồ Chí Minh',
      publishedFields: ['institutionalEmail', 'phone'],
    });
  });
});
