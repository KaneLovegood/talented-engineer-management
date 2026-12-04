// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type {
  AdmissionCycle,
  CycleProposalDetail,
  CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramClass } from '@/features/programs/types/programs.types';

import {
  ProgramClassHeaderActions,
  type ProgramClassHeaderActionsProps,
} from './program-class-header-actions';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  container?.remove();
  container = null;
  document.body.innerHTML = '';
});

function mountActions(overrides: Partial<ProgramClassHeaderActionsProps>) {
  const baseProps: ProgramClassHeaderActionsProps = {
    canManageClasses: true,
    canSubmitProposal: true,
    currentClass: {
      code: 'DHKTPM18AKSTN',
      id: 'class-1',
      isAnnounced: false,
      name: 'Lớp DHKTPM18AKSTN',
    } as ProgramClass,
    isAcademicAffairs: false,
    isSchoolLeadership: false,
    isStudent: false,
    isSystemAdmin: false,
    onOpenAnnounceModal: vi.fn(),
    onOpenEditClass: vi.fn(),
    onOpenForwardModal: vi.fn(),
    onOpenRectorModal: vi.fn(),
    onOpenRejectModal: vi.fn(),
    onOpenReturnResultModal: vi.fn(),
    onOpenSubmitProposalModal: vi.fn(),
    primaryCycle: {
      id: 'cycle-1',
      name: 'Đợt 1',
      status: 'IN_PROGRESS',
      type: 'ADMISSION',
    } as AdmissionCycle,
    proposalDetail: {
      candidates: [{ id: 'app-1' }],
      proposal: { status: 'DRAFT' },
    } as unknown as CycleProposalDetail,
    proposalStatus: 'DRAFT' as CycleProposalStatus,
    studentsCount: 1,
    ...overrides,
  };

  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  container?.remove();

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(createElement(ProgramClassHeaderActions, baseProps));
  });
  return container;
}

describe('ProgramClassHeaderActions proposal workflow visibility', () => {
  it('shows class management and faculty submission actions while excluding approval actions', () => {
    const adminBase: Partial<ProgramClassHeaderActionsProps> = {
      canManageClasses: true,
      canSubmitProposal: true,
      isAcademicAffairs: true,
      isSchoolLeadership: true,
      isSystemAdmin: true,
    };

    let el = mountActions({ ...adminBase, proposalStatus: 'DRAFT' });
    expect(el.textContent).toContain('Xem đợt xét tuyển');
    expect(el.textContent).toContain('Chỉnh sửa');
    expect(el.textContent).toContain('Gửi Phòng Đào tạo');
    expect(el.textContent).not.toContain('Ra quyết định');
    expect(el.textContent).not.toContain('Phê duyệt');
    const overflowTrigger = el.querySelector('button[aria-label="Thao tác khác"]');
    expect(overflowTrigger?.className).toContain('lg:hidden');

    el = mountActions({ ...adminBase, proposalStatus: 'SUBMITTED_TO_ACADEMIC_AFFAIRS' });
    expect(el.textContent).not.toContain('Ra quyết định');
    expect(el.textContent).not.toContain('Trình Ban Giám hiệu');
    expect(el.textContent).not.toContain('Yêu cầu điều chỉnh');

    el = mountActions({ ...adminBase, proposalStatus: 'SUBMITTED_TO_RECTOR' });
    expect(el.textContent).not.toContain('Ra quyết định');
    expect(el.textContent).not.toContain('Phê duyệt');
    expect(el.textContent).not.toContain('Yêu cầu điều chỉnh');

    el = mountActions({ ...adminBase, proposalStatus: 'WAITING_ACADEMIC_AFFAIRS_RETURN' });
    expect(el.textContent).not.toContain('Trả kết quả');

    el = mountActions({ ...adminBase, proposalStatus: 'APPROVED_BY_RECTOR' });
    expect(el.textContent).toContain('Công bố lớp');
  });

  it('does not render approval decision buttons for pure school leadership in class detail', () => {
    const rectorBase: Partial<ProgramClassHeaderActionsProps> = {
      canManageClasses: false,
      canSubmitProposal: false,
      isAcademicAffairs: true,
      isSchoolLeadership: true,
      isSystemAdmin: false,
    };

    let el = mountActions({ ...rectorBase, proposalStatus: 'SUBMITTED_TO_ACADEMIC_AFFAIRS' });
    expect(el.textContent).not.toContain('Ra quyết định');
    expect(el.textContent).not.toContain('Gửi Phòng Đào tạo');

    el = mountActions({ ...rectorBase, proposalStatus: 'SUBMITTED_TO_RECTOR' });
    expect(el.textContent).not.toContain('Ra quyết định');
    expect(el.textContent).not.toContain('Yêu cầu điều chỉnh');
  });

  it('allows faculty leadership without class edit rights to submit proposal', () => {
    const el = mountActions({
      canManageClasses: false,
      canSubmitProposal: true,
      isAcademicAffairs: false,
      isSchoolLeadership: false,
      isSystemAdmin: false,
      proposalStatus: 'DRAFT',
    });

    expect(el.textContent).toContain('Gửi Phòng Đào tạo');
    expect(el.textContent).toContain('Xem đợt xét tuyển');
    expect(el.querySelector('button[aria-label="Thao tác khác"]')?.className).toContain(
      'lg:hidden',
    );
  });

  it('renders nothing in header when student has no management or workflow actions', () => {
    const el = mountActions({
      canManageClasses: false,
      canSubmitProposal: false,
      isStudent: true,
      primaryCycle: null,
    });

    expect(el.innerHTML).toBe('');
  });
});
