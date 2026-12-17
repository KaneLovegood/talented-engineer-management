// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  checkCriterionCompatibility,
  createCriterionDeclaration,
  getAchievementWarehouse,
} from '@/features/achievements/api/achievements.api';
import { warehouseQueryKeys } from '@/features/achievements/hooks/achievement-warehouse.queries';
import type {
  CriterionCompatibilityResponse,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';

import { WarehousePickerModal } from './warehouse-picker-modal';

vi.mock('@/features/achievements/api/achievements.api', () => ({
  checkCriterionCompatibility: vi.fn(),
  createCriterionDeclaration: vi.fn(),
  getAchievementWarehouse: vi.fn(),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const item: StudentAchievement = {
  achievementType: {
    attributesSchema: [],
    code: 'ENG',
    description: '',
    id: 'english-type',
    name: 'Chứng chỉ tiếng Anh',
  },
  attributes: {},
  createdAt: '',
  evidence: [],
  id: 'certificate',
  issuedDate: '2026-01-01',
  issuer: 'Trung tâm ngoại ngữ',
  level: null,
  locked: false,
  numericValue: null,
  reviewerComment: null,
  sourceFlow: 'MANUAL',
  status: 'DRAFT',
  textValue: null,
  title: 'Chứng chỉ tiếng Anh',
  updatedAt: '',
};

const result: CriterionCompatibilityResponse = {
  cycleId: 'cycle',
  criterionCode: 'ENG',
  criteriaVersionId: 'version',
  sourceAchievementId: item.id,
  matches: true,
  issues: [],
  reusedFields: [],
  requiresConfirmation: false,
  prefill: {
    attributes: {},
    title: item.title,
    issuer: item.issuer,
    issuedDate: item.issuedDate,
    fileIds: [],
    fileBindings: {},
  },
};

const warehouse = {
  items: [item],
  summary: { used: 1, remaining: 19, limit: 20, canStore: true },
};

let dispose: (() => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getAchievementWarehouse).mockResolvedValue(warehouse);
  vi.mocked(checkCriterionCompatibility).mockResolvedValue(result);
  vi.mocked(createCriterionDeclaration).mockResolvedValue({ ...item, id: 'draft-copy' });
});

afterEach(() => dispose?.());

function mountPicker(
  hasSelectedAchievement: boolean,
  options?: {
    existingDeclarations?: StudentAchievement[];
    selectedIds?: string[];
  },
) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(warehouseQueryKeys.items(), warehouse);
  const onSelectCreated = vi.fn();
  const onSelectExisting = vi.fn();
  const onOpenDeclarationWithPrefill = vi.fn();
  dispose = () => {
    act(() => root.unmount());
    client.clear();
    host.remove();
    dispose = undefined;
  };

  act(() => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(WarehousePickerModal, {
          cycleId: 'cycle',
          criterion: {
            achievementTypeId: 'english-type',
            code: 'ENG',
            condition: '',
            evidence: '',
            isMandatory: false,
            name: item.title,
            pointsDescription: '',
            requiresStudentSelection: true,
          },
          existingDeclarations: options?.existingDeclarations,
          hasSelectedAchievement,
          isOpen: true,
          onClose: vi.fn(),
          onDeclareNew: vi.fn(),
          onSelectCreated,
          onSelectExisting,
          onOpenDeclarationWithPrefill,
          selectedIds: options?.selectedIds,
        }),
      ),
    );
  });

  async function click(label: string) {
    const button = [...host.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    expect(button).toBeDefined();
    await act(async () => button!.click());
  }
  return { host, click, onSelectCreated, onSelectExisting, onOpenDeclarationWithPrefill };
}

it('adds a compatible item directly when the criterion has no selection', async () => {
  const { host, click, onSelectCreated } = mountPicker(false);
  await click('Thêm vào hồ sơ');

  expect(checkCriterionCompatibility).toHaveBeenCalledWith('cycle', 'ENG', item.id);
  expect(createCriterionDeclaration).toHaveBeenCalledExactlyOnceWith('cycle', 'ENG', {
    expectedCriteriaVersionId: 'version',
    sourceAchievementId: item.id,
    saveToWarehouse: false,
  });
  expect(onSelectCreated).toHaveBeenCalledExactlyOnceWith('draft-copy');
  expect(host.textContent).not.toContain('Thay minh chứng hiện tại?');
});

it('uses the matching source directly when replacing the current selection', async () => {
  const { host, click, onSelectCreated } = mountPicker(true);
  await click('Thay trong hồ sơ');

  expect(host.textContent).not.toContain('Cần bổ sung thông tin');
  expect(onSelectCreated).toHaveBeenCalledExactlyOnceWith('draft-copy');
});

it.each(['add', 'replace'] as const)('opens the form with the chosen %s action', async (mode) => {
  const partial = {
    ...result,
    matches: false,
    issues: [{ code: 'MISSING', message: 'Thiếu minh chứng.' }],
  };
  vi.mocked(checkCriterionCompatibility).mockResolvedValue(partial);
  const { host, click, onOpenDeclarationWithPrefill } = mountPicker(false);
  await click('Thêm vào hồ sơ');

  expect(host.textContent).toContain('Cần bổ sung thông tin');
  expect(createCriterionDeclaration).not.toHaveBeenCalled();
  await click('Mở biểu mẫu');
  expect(onOpenDeclarationWithPrefill).not.toHaveBeenCalled();
  const [add, replace] = host.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  await act(async () => (mode === 'add' ? add : replace).click());
  await click('Mở biểu mẫu');
  expect(onOpenDeclarationWithPrefill).toHaveBeenCalledExactlyOnceWith(partial, item, mode);
});

it('reuses the existing declaration instead of duplicating when an equivalent item is already in the criterion', async () => {
  const existingCopy: StudentAchievement = { ...item, id: 'existing-copy' };
  const { host, click, onSelectExisting } = mountPicker(false, {
    existingDeclarations: [existingCopy],
    selectedIds: [],
  });
  expect(host.textContent).toContain('Đã có trong tiêu chí');
  await click('Chọn bản khai này');

  expect(checkCriterionCompatibility).not.toHaveBeenCalled();
  expect(createCriterionDeclaration).not.toHaveBeenCalled();
  expect(onSelectExisting).toHaveBeenCalledExactlyOnceWith('existing-copy');
});

it('disables picking a warehouse item that is already selected in the criterion', () => {
  const existingCopy: StudentAchievement = { ...item, id: 'existing-copy' };
  const { host } = mountPicker(true, {
    existingDeclarations: [existingCopy],
    selectedIds: ['existing-copy'],
  });
  expect(host.textContent).toContain('Đang được chọn');
  const button = [...host.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === 'Đã có trong tiêu chí',
  );
  expect(button).toBeDefined();
  expect(button?.disabled).toBe(true);
});
