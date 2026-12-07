// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FacultyDetailView } from './faculty-detail-view';

const apiMocks = vi.hoisted(() => ({
  getMajors: vi.fn(),
  getPrograms: vi.fn(),
  listAdmissionCycles: vi.fn(),
  listRuleSets: vi.fn(),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: { children: ReactNode; href: string } & Record<string, unknown>) =>
    createElement('a', { href, ...props }, children),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({
    canRead: () => true,
  }),
}));

vi.mock('../api/departments.api', () => ({
  getMajors: apiMocks.getMajors,
}));

vi.mock('@/features/programs/api/programs.api', () => ({
  getPrograms: apiMocks.getPrograms,
}));

vi.mock('@/features/admission-cycles/api/admission-cycles.api', () => ({
  listAdmissionCycles: apiMocks.listAdmissionCycles,
}));

vi.mock('@/features/scoring/api/scoring.api', () => ({
  listRuleSets: apiMocks.listRuleSets,
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('FacultyDetailView', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.getMajors.mockResolvedValue([
      { id: 'm1', code: 'SE', name: 'Kỹ thuật Phần mềm', facultyCode: 'FIT' },
    ]);
    apiMocks.getPrograms.mockResolvedValue([]);
    apiMocks.listAdmissionCycles.mockResolvedValue([]);
    apiMocks.listRuleSets.mockResolvedValue({
      items: [
        {
          id: 'rs-1',
          name: 'Bộ tiêu chí KSTN KTPM K21',
          managingDepartment: 'FIT',
          majorCode: 'SE',
          latestVersionNumber: 1,
        },
      ],
      total: 1,
      page: 1,
      limit: 50,
    });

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

  it('requests rule sets within backend @Max(50) limit and renders faculty rule sets', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await act(async () => {
      root?.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(FacultyDetailView, {
            faculty: { id: 'f1', code: 'FIT', name: 'Khoa Công nghệ Thông tin' } as never,
          }),
        ),
      );
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });

    expect(apiMocks.listRuleSets).toHaveBeenCalledWith({ page: 1, limit: 50 });
    expect(container.textContent).toContain('Bộ tiêu chí KSTN KTPM K21');
  });
});
