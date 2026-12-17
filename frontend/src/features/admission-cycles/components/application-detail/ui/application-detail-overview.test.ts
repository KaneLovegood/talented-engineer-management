// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  hasCycleApplicationsReturn,
  markCycleApplicationsReturn,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';

import { CriteriaList } from './criteria-list';
import { CriterionDetail } from './criterion-detail';
import { DetailHeader } from './detail-header';
import { DetailHero } from './detail-hero';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    back: vi.fn(),
    push: vi.fn(),
  }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: Record<string, unknown>) =>
    createElement('a', { href, ...props }, children as never),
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
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function mountElement(node: React.ReactElement) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(node);
  });
  return container;
}

describe('application detail overview UI', () => {
  it('renders Chi tiết > Duyệt hồ sơ > MSSV without MSSV prefix and clears return state on Chi tiết click', () => {
    markCycleApplicationsReturn('cycle-1');
    expect(hasCycleApplicationsReturn('cycle-1')).toBe(true);

    const el = mountElement(
      createElement(DetailHeader, {
        canFinishReview: true,
        cycleId: 'cycle-1',
        detail: { status: 'PENDING' },
        finishPending: false,
        isStaleRevision: false,
        onFinishClick: vi.fn(),
        onShowLetter: vi.fn(),
        onShowPlan: vi.fn(),
        studentCode: '22666191',
        viewStage: 'overview',
      }),
    );

    const desktopNav = el.querySelector('nav[aria-label="Breadcrumb"]');
    const mobileNav = el.querySelector('nav[aria-label="Đường dẫn trang trên di động"]');
    expect(desktopNav?.textContent).toContain('Chi tiết');
    expect(desktopNav?.textContent).toContain('Duyệt hồ sơ');
    expect(desktopNav?.textContent).toContain('22666191');
    expect(desktopNav?.textContent).not.toContain('MSSV 22666191');

    expect(mobileNav?.textContent).toContain('Chi tiết');
    expect(mobileNav?.textContent).toContain('Duyệt hồ sơ');
    expect(mobileNav?.textContent).toContain('22666191');

    const cycleOverviewLink = desktopNav?.querySelector<HTMLAnchorElement>(
      'a[href="/dashboard/admission-cycles/cycle-1"]',
    );
    const applicationsLink = desktopNav?.querySelector<HTMLAnchorElement>(
      'a[href="/dashboard/admission-cycles/cycle-1/applications"]',
    );
    expect(cycleOverviewLink).not.toBeNull();
    expect(applicationsLink).not.toBeNull();

    act(() => {
      cycleOverviewLink?.click();
    });
    expect(hasCycleApplicationsReturn('cycle-1')).toBe(false);
  });

  it('renders student information and review scores', () => {
    const el = mountElement(
      createElement(DetailHero, {
        canFinishReview: false,
        className: 'DHKTPM18ATT',
        cohortCode: 'K18',
        cycleId: 'cycle-1',
        cycleName: 'KSTN K18',
        detail: { status: 'PENDING' },
        doneCount: 1,
        fullName: 'Lê Nguyễn Duy Khang',
        previewTotalScore: 162,
        studentCode: '22666191',
        submittedCount: 4,
        validTotalScore: 130,
      }),
    );

    expect(el.textContent).toContain('Lê Nguyễn Duy Khang');
    expect(el.textContent).toContain('KSTN K18');
    expect(el.textContent).toContain('Hệ thống chấm 162.00đ');
    expect(el.textContent).toContain('Bạn chấm 130.00đ');
    expect(el.textContent).not.toContain('Tiến độ duyệt');

    const studentToggle = el.querySelector<HTMLButtonElement>(
      'button[aria-controls="application-student-info"]',
    );
    const scoreToggle = el.querySelector<HTMLButtonElement>(
      'button[aria-controls="application-score-info"]',
    );
    expect(studentToggle?.getAttribute('aria-expanded')).toBe('false');
    expect(scoreToggle?.getAttribute('aria-expanded')).toBe('false');
    expect(el.textContent).not.toContain('DHKTPM18ATT');

    act(() => {
      studentToggle?.click();
      scoreToggle?.click();
    });
    expect(studentToggle?.getAttribute('aria-expanded')).toBe('true');
    expect(scoreToggle?.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('#application-student-info')?.textContent).toContain('22666191');
    expect(el.querySelector('#application-student-info')?.textContent).toContain('DHKTPM18ATT');
    expect(el.querySelector('#application-score-info')?.textContent).toContain(
      'Điểm hệ thống chấm',
    );
    expect(el.querySelector('#application-score-info')?.textContent).toContain('162.00đ');
  });

  it('switches criteria view between list and cards and opens the selected criterion', () => {
    const onSelectCriterion = vi.fn();
    const el = mountElement(
      createElement(CriteriaList, {
        onSelectCriterion,
        selectedCode: null,
        submittedCount: 2,
        submittedCriteria: [
          {
            criterion: {
              code: 'GPA',
              id: 'c1',
              isMandatory: true,
              maxScore: 145,
              name: 'GPA & Số tín chỉ',
            },
            rawScore: 130,
            reviewStatus: 'PENDING',
            score: 0,
          },
          {
            criterion: { code: 'ENG', id: 'c2', maxScore: 10, name: 'Chứng chỉ tiếng Anh' },
            rawScore: 10,
            reviewStatus: 'APPROVED',
            score: 10,
          },
        ],
      }),
    );

    expect(el.textContent).toContain('Tiêu chí đã nộp');
    expect(el.textContent).toContain('GPA & Số tín chỉ');
    expect(el.textContent).toContain('130.00đ');
    expect(el.textContent).toContain('10.00đ');

    const gridBtn = Array.from(el.querySelectorAll('button')).find(
      (b) => b.getAttribute('aria-label') === 'Chế độ lưới' || b.title === 'Chế độ lưới',
    );
    expect(gridBtn).toBeDefined();
    act(() => {
      gridBtn?.click();
    });
    expect(el.textContent).toContain('Mở biểu mẫu chấm');

    const criterionCard = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('GPA & Số tín chỉ'),
    );
    expect(criterionCard).toBeDefined();
    act(() => {
      criterionCard?.click();
    });
    expect(onSelectCriterion).toHaveBeenCalledWith('GPA');
  });

  it('keeps the machine score in the header and shows a manual score underneath', () => {
    const el = mountElement(
      createElement(CriterionDetail, {
        activeScore: 120,
        autoScore: 130,
        canEditScore: true,
        evidenceFiles: [],
        formAttributes: {},
        isAutoScored: false,
        isLoadingFileId: null,
        onDownloadFile: vi.fn(),
        onPreviewFile: vi.fn(),
        onSaveManualScore: vi.fn(),
        reviewStatus: 'APPROVED',
        selectedCriterion: {
          code: 'GPA',
          inputSchema: [],
          maxScore: 145,
          name: 'GPA & Số tín chỉ',
        },
        selectedSnap: null,
      }),
    );

    expect(el.textContent).toMatch(/Hệ thống chấm\s*130\.00đ/);
    expect(el.textContent).not.toContain('145.00');
    expect(el.textContent).toMatch(/Chấm tay\s*120\.00đ/);
    expect(el.textContent).not.toContain('Tự chấm');
    expect(el.textContent).not.toContain('Sửa điểm');

    const manualButton = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Chấm tay'),
    );
    act(() => {
      manualButton?.click();
    });
    expect(el.textContent).toContain('Đóng chấm tay');
    expect(el.textContent).not.toContain('145.00');
  });
});
