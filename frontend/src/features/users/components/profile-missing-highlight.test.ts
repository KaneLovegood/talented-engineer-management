// @vitest-environment jsdom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StepperCriteriaPanel } from '@/features/achievements/components/student-application-stepper/ui/stepper-criteria-panel';
import { ProfileView } from '@/features/users/components/profile-view';
import { StudentContactInfoForm } from '@/features/users/components/student-contact-info-form';
import {
  CONTACT_FIELD_ROW_IDS,
  resolveProfileHighlightIntent,
} from '@/features/users/lib/student-profile-highlight';

const queryMocks = vi.hoisted(() => ({
  profileData: {
    className: 'DHKTPM19A',
    dateOfBirth: '',
    id: 'sp-1',
    phone: '',
    placeOfBirth: '',
    publishedFields: ['institutionalEmail'],
  } as
    | {
        className?: string | null;
        dateOfBirth?: string | null;
        id: string;
        phone?: string | null;
        placeOfBirth?: string | null;
        publishedFields?: string[];
      }
    | undefined,
  profileIsLoading: false,
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: { children: ReactNode; href: string } & Record<string, unknown>) =>
    createElement('a', { href, ...props }, children),
}));

vi.mock('@tanstack/react-query', () => ({
  keepPreviousData: undefined,
  queryOptions: (options: unknown) => options,
  useMutation: () => ({
    isPending: false,
    mutate: vi.fn(),
  }),
  useQuery: (options: { queryKey?: unknown[]; enabled?: boolean }) => {
    if (options.enabled === false) {
      return { data: undefined, isError: false, isLoading: false, refetch: vi.fn() };
    }
    const key = Array.isArray(options.queryKey) ? options.queryKey.join(':') : '';
    if (key.includes('student-profiles')) {
      return {
        data: queryMocks.profileIsLoading ? undefined : queryMocks.profileData,
        isError: false,
        isLoading: queryMocks.profileIsLoading,
        refetch: vi.fn(),
      };
    }
    return { data: undefined, isError: false, isLoading: false, refetch: vi.fn() };
  },
  useQueryClient: () => ({
    invalidateQueries: vi.fn(),
  }),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({
    user: {
      createdAt: '2026-01-01T00:00:00.000Z',
      email: '22684551.a@student.iuh.edu.vn',
      id: 'stu-1',
      institutionalCode: '22684551',
      name: 'Nguyễn Văn A',
      roleCodes: ['STUDENT'],
    },
  }),
}));

vi.mock('@/features/achievements/components/criterion-scoring-rules-view', () => ({
  CriterionScoringRulesView: () => null,
}));

vi.mock('@/features/users/components/change-password-dialog', () => ({
  ChangePasswordDialog: () => null,
}));

vi.mock('@/features/users/components/profile/profile-account-settings-section', () => ({
  ProfileAccountSettingsSection: () => null,
}));

vi.mock('@/features/users/components/profile/profile-basic-info-section', () => ({
  ProfileBasicInfoSection: () => createElement('div', { 'data-testid': 'basic-info' }),
}));

vi.mock('@/features/users/components/profile/student-academic-overview', () => ({
  StudentAcademicOverview: () => createElement('div', { 'data-testid': 'academic-overview' }),
}));

vi.mock('@/lib/notification', () => ({
  notification: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function setInputValue(input: HTMLInputElement | null, value: string) {
  expect(input).not.toBeNull();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(input, value);
    input?.dispatchEvent(new Event('input', { bubbles: true }));
    input?.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('Student profile missing info scroll and highlight', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let originalScrollIntoView: typeof HTMLElement.prototype.scrollIntoView;
  let scrollCalls: Array<{ id: string; arg: ScrollIntoViewOptions | boolean | undefined }>;

  beforeEach(() => {
    vi.clearAllMocks();
    queryMocks.profileIsLoading = false;
    queryMocks.profileData = {
      className: 'DHKTPM19A',
      dateOfBirth: '',
      id: 'sp-1',
      phone: '',
      placeOfBirth: '',
      publishedFields: ['institutionalEmail'],
    };
    window.history.replaceState(null, '', '/dashboard/profile');

    scrollCalls = [];
    originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function mockScrollIntoView(
      arg?: ScrollIntoViewOptions | boolean,
    ) {
      scrollCalls.push({ arg, id: this.id });
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it('builds profile update link with only missing required fields in StepperCriteriaPanel', async () => {
    await act(async () => {
      root?.render(
        createElement(StepperCriteriaPanel, {
          criteria: [],
          cycle: { allowPaperSubmission: false, scoringRuleSet: { title: 'Bộ KSTN' } },
          expandedCriteria: {},
          hasClass: false,
          hasDob: false,
          hasPhone: false,
          mandatoryCount: 0,
          onToggleCriterion: vi.fn(),
          profileBlocked: true,
          profileIsLoading: false,
        }),
      );
    });

    const fullLink = container.querySelector('a[href*="/dashboard/profile"]');
    expect(fullLink?.getAttribute('href')).toBe(
      '/dashboard/profile?scroll=contact-info&missing=className,phone,dateOfBirth',
    );

    await act(async () => {
      root?.render(
        createElement(StepperCriteriaPanel, {
          criteria: [],
          cycle: { allowPaperSubmission: false, scoringRuleSet: { title: 'Bộ KSTN' } },
          expandedCriteria: {},
          hasClass: false,
          hasDob: false,
          hasPhone: true,
          mandatoryCount: 0,
          onToggleCriterion: vi.fn(),
          profileBlocked: true,
          profileIsLoading: false,
        }),
      );
    });

    const partialLink = container.querySelector('a[href*="/dashboard/profile"]');
    expect(partialLink?.getAttribute('href')).toBe(
      '/dashboard/profile?scroll=contact-info&missing=className,dateOfBirth',
    );
  });

  it('highlights missing fields in StudentContactInfoForm and clears each highlight once filled', async () => {
    await act(async () => {
      root?.render(
        createElement(StudentContactInfoForm, {
          highlightedFields: ['className', 'phone', 'dateOfBirth'],
          initialProfile: {
            className: 'DHKTPM19A',
            dateOfBirth: '',
            id: 'sp-1',
            name: 'Nguyễn Văn A',
            phone: '',
            placeOfBirth: '',
            publishedFields: [],
            studentCode: '22684551',
          },
        }),
      );
    });

    const classRow = container.querySelector<HTMLElement>(`#${CONTACT_FIELD_ROW_IDS.className}`);
    const phoneRow = container.querySelector<HTMLElement>(`#${CONTACT_FIELD_ROW_IDS.phone}`);
    const dobRow = container.querySelector<HTMLElement>(`#${CONTACT_FIELD_ROW_IDS.dateOfBirth}`);

    expect(classRow).not.toBeNull();
    expect(classRow?.getAttribute('data-highlighted')).toBeNull();
    expect(classRow?.querySelector('[data-slot="missing-accent-rail"]')).toBeNull();
    expect(phoneRow?.getAttribute('data-highlighted')).toBe('true');
    expect(phoneRow?.querySelector('[data-slot="missing-accent-rail"]')).not.toBeNull();
    expect(phoneRow?.textContent).toContain('Cần bổ sung');
    expect(dobRow?.getAttribute('data-highlighted')).toBe('true');
    expect(dobRow?.querySelector('[data-slot="missing-accent-rail"]')).not.toBeNull();
    expect(dobRow?.textContent).toContain('Cần bổ sung');

    setInputValue(container.querySelector('#student-phone'), '0912345678');
    expect(phoneRow?.getAttribute('data-highlighted')).toBeNull();
    expect(phoneRow?.querySelector('[data-slot="missing-accent-rail"]')).toBeNull();
    expect(phoneRow?.textContent).toContain('Đã nhập');
    expect(dobRow?.getAttribute('data-highlighted')).toBe('true');

    setInputValue(container.querySelector('#student-dob'), '15/05/2004');
    expect(dobRow?.getAttribute('data-highlighted')).toBeNull();
    expect(dobRow?.querySelector('[data-slot="missing-accent-rail"]')).toBeNull();
  });

  it('waits for profile load then scrolls to first missing row, focuses input, and highlights only missing rows in ProfileView', async () => {
    window.history.replaceState(
      null,
      '',
      '/dashboard/profile?scroll=contact-info&missing=phone,dateOfBirth',
    );
    queryMocks.profileIsLoading = true;
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus');

    await act(async () => {
      root?.render(createElement(ProfileView));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });

    expect(scrollCalls).toHaveLength(0);

    queryMocks.profileIsLoading = false;
    await act(async () => {
      root?.render(createElement(ProfileView));
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 220));
    });

    expect(scrollCalls).toContainEqual({
      arg: { behavior: 'smooth', block: 'center' },
      id: CONTACT_FIELD_ROW_IDS.phone,
    });
    const phoneInput = container.querySelector<HTMLInputElement>('#student-phone');
    expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(phoneInput);

    const contactSection = container.querySelector<HTMLElement>('#contact-info');
    expect(contactSection?.className).not.toContain('ring-4');
    expect(contactSection?.className).not.toContain('ring-amber');
    expect(contactSection?.textContent).toContain('Thiếu 2 mục bắt buộc');

    const phoneRow = container.querySelector<HTMLElement>(`#${CONTACT_FIELD_ROW_IDS.phone}`);
    const dobRow = container.querySelector<HTMLElement>(`#${CONTACT_FIELD_ROW_IDS.dateOfBirth}`);
    const classRow = container.querySelector<HTMLElement>(`#${CONTACT_FIELD_ROW_IDS.className}`);
    expect(phoneRow?.querySelector('[data-slot="missing-accent-rail"]')).not.toBeNull();
    expect(phoneRow?.textContent).toContain('Cần bổ sung');
    expect(dobRow?.querySelector('[data-slot="missing-accent-rail"]')).not.toBeNull();
    expect(dobRow?.textContent).toContain('Cần bổ sung');
    expect(classRow?.querySelector('[data-slot="missing-accent-rail"]')).toBeNull();
    expect(classRow?.textContent).not.toContain('Cần bổ sung');
  });

  it('resolves empty required fields when scrolled without explicit missing query and stays idle normally', () => {
    expect(
      resolveProfileHighlightIntent('', '', {
        className: '',
        dateOfBirth: '',
        phone: '',
      }),
    ).toEqual({ fields: [], shouldScroll: false });

    expect(
      resolveProfileHighlightIntent('?scroll=contact-info', '', {
        className: 'DHKTPM19A',
        dateOfBirth: null,
        phone: '',
      }),
    ).toEqual({ fields: ['phone', 'dateOfBirth'], shouldScroll: true });
  });
});
