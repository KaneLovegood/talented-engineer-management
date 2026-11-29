// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DriveListToolbarLayout,
  DrivePillTabs,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('DriveListToolbarLayout grid placement', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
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

  it('places filters in sm:col-span-1 beside actions when no tabs exist so ViewModeSwitch is clickable', async () => {
    const onViewModeChange = vi.fn();

    await act(async () => {
      root?.render(
        createElement(DriveListToolbarLayout, {
          actions: createElement(ViewModeSwitch, {
            label: 'Chế độ hiển thị giảng viên',
            onChange: onViewModeChange,
            value: 'list',
          }),
          ariaLabel: 'Bộ lọc giảng viên',
          filters: createElement('div', { 'data-testid': 'faculty-major-filters' }, 'Khoa Ngành'),
          search: createElement(DriveSearchInput, {
            ariaLabel: 'Tìm kiếm',
            onChange: vi.fn(),
            placeholder: 'Tìm kiếm...',
            value: '',
          }),
        }),
      );
    });

    const filtersContainer = container.querySelector<HTMLElement>('div.no-scrollbar');
    expect(filtersContainer).not.toBeNull();
    expect(filtersContainer?.classList.contains('sm:col-span-1')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:col-start-2')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:row-start-1')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:col-span-2')).toBe(false);

    const viewSwitchGroup = container.querySelector<HTMLElement>(
      '[role="group"][aria-label="Chế độ hiển thị giảng viên"]',
    );
    const actionsContainer = viewSwitchGroup?.parentElement;
    expect(actionsContainer).not.toBeNull();
    expect(actionsContainer?.classList.contains('sm:col-start-3')).toBe(true);
    expect(actionsContainer?.classList.contains('sm:row-start-1')).toBe(true);

    const gridBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Chế độ lưới"]');
    expect(gridBtn).not.toBeNull();
    await act(async () => {
      gridBtn?.click();
    });
    expect(onViewModeChange).toHaveBeenCalledWith('grid');
  });

  it('places filters across sm:col-span-2 row 2 when tabs and actions exist', async () => {
    await act(async () => {
      root?.render(
        createElement(DriveListToolbarLayout, {
          actions: createElement('button', { type: 'button' }, 'Tạo mới'),
          filters: createElement('div', null, 'Khoa'),
          search: createElement(DriveSearchInput, {
            ariaLabel: 'Tìm kiếm',
            onChange: vi.fn(),
            placeholder: 'Tìm kiếm...',
            value: '',
          }),
          tabs: createElement(DrivePillTabs, {
            ariaLabel: 'Trạng thái',
            items: [{ key: 'ALL', label: 'Tất cả' }],
            onChange: vi.fn(),
            value: 'ALL',
          }),
        }),
      );
    });

    const filtersContainer = container.querySelector<HTMLElement>('section > div.no-scrollbar');
    expect(filtersContainer).not.toBeNull();
    expect(filtersContainer?.classList.contains('sm:col-span-2')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:col-start-2')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:row-start-2')).toBe(true);
  });

  it('places filters across sm:col-span-2 row 1 when neither tabs nor actions exist', async () => {
    await act(async () => {
      root?.render(
        createElement(DriveListToolbarLayout, {
          filters: createElement('div', null, 'Khoa'),
          search: createElement(DriveSearchInput, {
            ariaLabel: 'Tìm kiếm',
            onChange: vi.fn(),
            placeholder: 'Tìm kiếm...',
            value: '',
          }),
        }),
      );
    });

    const filtersContainer = container.querySelector<HTMLElement>('section > div.no-scrollbar');
    expect(filtersContainer).not.toBeNull();
    expect(filtersContainer?.classList.contains('sm:col-span-2')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:col-start-2')).toBe(true);
    expect(filtersContainer?.classList.contains('sm:row-start-1')).toBe(true);
  });
});
