import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { notification } from '@/lib/notification';

import { ScoringRuleSetShareModal } from './scoring-rule-set-share-modal';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let mockIsLoading = false;

const mocks = vi.hoisted(() => ({
  updateSharing: vi.fn().mockResolvedValue({}),
  reviewRequest: vi.fn().mockResolvedValue({}),
  searchUsers: vi.fn().mockResolvedValue({ items: [] }),
}));

const mockSharingData = {
  ruleSetId: 'ruleset-123',
  ruleSetName: 'Bộ tiêu chí KSTN 2026',
  publicationScope: 'DEPARTMENT' as const,
  managingDepartment: 'Khoa Công nghệ Thông tin',
  owner: {
    id: 'user-owner',
    name: 'Nguyễn Văn Chủ Sở Hữu',
    email: 'owner@fit.iuh.edu.vn',
    institutionalCode: 'GV001',
  },
  editorCodes: ['GV002'],
  commenterCodes: ['GV003'],
  canAnyoneEdit: false,
  canAnyoneComment: true,
  collaborators: [
    {
      id: 'user-editor',
      institutionalCode: 'GV002',
      name: 'Trần Văn Sửa',
      email: 'editor@fit.iuh.edu.vn',
      role: 'EDITOR' as const,
    },
    {
      id: 'user-commenter',
      institutionalCode: 'GV003',
      name: 'Lê Văn Bình Luận',
      email: 'commenter@fit.iuh.edu.vn',
      role: 'COMMENTER' as const,
    },
  ],
  pendingRequestsCount: 1,
};

const mockPendingRequests = [
  {
    _id: 'req-1',
    ruleSetId: 'ruleset-123',
    requesterId: 'user-req-1',
    requesterCode: 'GV004',
    requesterEmail: 'requester@fit.iuh.edu.vn',
    requesterName: 'Phạm Yêu Cầu',
    requestType: 'EDIT' as const,
    note: 'Cần sửa tiêu chí ngành SI',
    status: 'PENDING' as const,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString(),
  },
];

vi.mock('@/features/scoring/hooks/scoring-sharing.queries', () => ({
  useRuleSetSharing: () => ({
    data: mockIsLoading ? undefined : mockSharingData,
    isLoading: mockIsLoading,
  }),
  useRuleSetAccessRequests: () => ({ data: mockPendingRequests, isLoading: false }),
  useUpdateRuleSetSharing: () => ({ mutateAsync: mocks.updateSharing, isPending: false }),
  useReviewAccessRequest: () => ({ mutateAsync: mocks.reviewRequest, isPending: false }),
}));

vi.mock('@/features/scoring/api/scoring-sharing.api', () => ({
  searchShareUsers: mocks.searchUsers,
}));
vi.mock('@/lib/notification', () => ({ notification: { success: vi.fn(), error: vi.fn() } }));

async function clickMenuItemByText(label: string) {
  const item = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find((el) =>
    el.textContent?.includes(label),
  );
  expect(item).toBeTruthy();
  await act(async () => {
    item?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

async function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const findButton = (text: string) =>
  Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes(text));

describe('ScoringRuleSetShareModal', () => {
  let container: HTMLDivElement;
  let root: Root;
  let originalResizeObserver: typeof globalThis.ResizeObserver | undefined;

  const renderModal = async (isOpen: boolean, onClose = vi.fn()) => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={isOpen}
          onClose={onClose}
          canManageSharing={true}
        />,
      );
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsLoading = false;
    originalResizeObserver = globalThis.ResizeObserver;
    class ResizeObserverStub {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: ResizeObserverStub,
      configurable: true,
      writable: true,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
  });

  afterEach(async () => {
    vi.useRealTimers();
    await act(async () => {
      root.unmount();
    });
    container.remove();
    if (originalResizeObserver === undefined) {
      delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
    } else {
      Object.defineProperty(globalThis, 'ResizeObserver', {
        value: originalResizeObserver,
        configurable: true,
        writable: true,
      });
    }
  });

  it('does not render when isOpen is false', async () => {
    await renderModal(false);
    expect(container.innerHTML).toBe('');
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('renders scope badge, headings, owner, collaborators, and omits settings and obsolete labels', async () => {
    await renderModal(true);
    expect(document.body.textContent).toContain('Bộ tiêu chí KSTN 2026');
    expect(document.body.textContent).toContain('Cấp Khoa / Viện · Khoa Công nghệ Thông tin');
    expect(document.body.textContent).toContain('Những người có quyền tương tác');
    expect(document.body.textContent).toContain('Quyền chung trong phạm vi');
    expect(document.body.textContent).toContain('Tất cả mọi người trong phạm vi');
    expect(document.body.textContent).toContain('Bình luận');
    expect(document.body.textContent).toContain('Nguyễn Văn Chủ Sở Hữu');
    expect(document.body.textContent).toContain('GV001');
    expect(document.body.textContent).toContain('Chủ sở hữu');
    expect(document.body.textContent).toContain('Trần Văn Sửa');
    expect(document.body.textContent).toContain('GV002');
    expect(document.body.textContent).toContain('Lê Văn Bình Luận');
    expect(document.body.textContent).toContain('GV003');
    expect(document.body.querySelector('button[aria-label="Cài đặt chia sẻ"]')).toBeNull();
    expect(document.body.textContent).not.toContain('Người xem');
    expect(document.body.textContent).not.toContain('Người nhận xét');
  });

  it('disables Xong button and prevents saving while sharing data is loading', async () => {
    mockIsLoading = true;
    await renderModal(true);
    const saveBtn = findButton('Xong') as HTMLButtonElement | undefined;
    expect(saveBtn).toBeTruthy();
    expect(saveBtn?.disabled).toBe(true);
    await act(async () => {
      saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mocks.updateSharing).not.toHaveBeenCalled();
  });

  it('triggers clipboard copy and notification when copy link button is clicked', async () => {
    await renderModal(true);
    const copyBtn = findButton('Sao chép đường liên kết');
    expect(copyBtn).toBeTruthy();
    await act(async () => {
      copyBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining('/dashboard/scoring?id=ruleset-123'),
    );
    expect(notification.success).toHaveBeenCalledWith('Đã sao chép đường liên kết vào clipboard.');
  });

  it('renders pending access requests and triggers approve', async () => {
    await renderModal(true);
    expect(document.body.textContent).toContain('Phạm Yêu Cầu');
    expect(document.body.textContent).toContain('GV004');
    expect(document.body.textContent).toContain('Cần sửa tiêu chí ngành SI');
    const approveBtn = findButton('Chấp thuận');
    expect(approveBtn).toBeTruthy();
    await act(async () => {
      approveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(notification.success).toHaveBeenCalledWith(
      'Đã phê duyệt yêu cầu và gửi email kèm thông báo hệ thống tới người được cấp quyền.',
    );
    expect(mocks.reviewRequest).toHaveBeenCalledWith({
      requestId: 'req-1',
      input: { action: 'APPROVE' },
    });
  });

  it('switches general access mode between restricted and in-scope roles and saves payload', async () => {
    const handleClose = vi.fn();
    await renderModal(true, handleClose);

    const modeTrigger = document.body.querySelector(
      'button[aria-label="Cấu hình quyền chung trong phạm vi"]',
    );
    expect(modeTrigger).toBeTruthy();
    await act(async () => {
      modeTrigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await clickMenuItemByText('Chỉ người được thêm');

    const saveBtn = findButton('Xong');
    expect(saveBtn).toBeTruthy();
    await act(async () => {
      saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mocks.updateSharing).toHaveBeenLastCalledWith(
      expect.objectContaining({ canAnyoneEdit: false, canAnyoneComment: false }),
    );

    await act(async () => {
      modeTrigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await clickMenuItemByText('Tất cả mọi người trong phạm vi');

    const roleTrigger = document.body.querySelector(
      'button[aria-label="Quyền tương tác chung trong phạm vi"]',
    );
    expect(roleTrigger?.textContent).toContain('Bình luận');
    await act(async () => {
      roleTrigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await clickMenuItemByText('Chỉnh sửa');

    await act(async () => {
      saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mocks.updateSharing).toHaveBeenLastCalledWith(
      expect.objectContaining({ canAnyoneEdit: true, canAnyoneComment: true }),
    );
    expect(mocks.updateSharing.mock.calls.at(-1)?.[0]).not.toHaveProperty('viewerCodes');
    expect(notification.success).toHaveBeenCalledWith('Đã lưu cấu hình chia sẻ thành công.');
    expect(handleClose).toHaveBeenCalled();
  });

  it('removes collaborator GV003 via Xóa quyền and omits viewerCodes on save', async () => {
    await renderModal(true);
    const roleTrigger = document.body.querySelector(
      'button[aria-label="Quyền của Lê Văn Bình Luận"]',
    );
    expect(roleTrigger).toBeTruthy();
    await act(async () => {
      roleTrigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await clickMenuItemByText('Xóa quyền');
    expect(document.body.textContent).not.toContain('Lê Văn Bình Luận');

    const saveBtn = findButton('Xong');
    await act(async () => {
      saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(mocks.updateSharing).toHaveBeenCalledWith(
      expect.objectContaining({
        editorCodes: ['GV002'],
        commenterCodes: [],
        canAnyoneEdit: false,
        canAnyoneComment: true,
      }),
    );
    expect(mocks.updateSharing.mock.calls[0][0]).not.toHaveProperty('viewerCodes');
  });

  it('resets discarded collaborator removal when closing without saving and reopening', async () => {
    const onClose = vi.fn();
    await renderModal(true, onClose);
    const roleTrigger = document.body.querySelector(
      'button[aria-label="Quyền của Lê Văn Bình Luận"]',
    );
    await act(async () => {
      roleTrigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await clickMenuItemByText('Xóa quyền');
    expect(document.body.textContent).not.toContain('Lê Văn Bình Luận');

    const closeBtn = document.body.querySelector('button[aria-label="Đóng"]');
    await act(async () => {
      closeBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    await renderModal(false, onClose);
    await renderModal(true, onClose);
    expect(document.body.textContent).toContain('Lê Văn Bình Luận');
    expect(mocks.updateSharing).not.toHaveBeenCalled();
  });

  it('dismisses ADD dropdown on first Escape and returns to MAIN on second Escape', async () => {
    vi.useFakeTimers();
    mocks.searchUsers.mockResolvedValueOnce({
      items: [
        {
          id: 'u-9',
          institutionalCode: 'GV009',
          name: 'Nguyễn Tìm Kiếm',
          email: 'search@fit.iuh.edu.vn',
          role: 'MAJOR_HEAD',
        },
      ],
    });
    const onClose = vi.fn();
    await renderModal(true, onClose);

    const mainInput = document.body.querySelector('#share-main-search-input') as HTMLInputElement;
    expect(mainInput).toBeTruthy();
    await setInputValue(mainInput, 'Nguyễn');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });

    const candidateBtn = findButton('Nguyễn Tìm Kiếm');
    expect(candidateBtn).toBeTruthy();
    await act(async () => {
      candidateBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.body.querySelector('button[aria-label="Quay lại"]')).toBeTruthy();

    mocks.searchUsers.mockResolvedValueOnce({
      items: [
        {
          id: 'u-10',
          institutionalCode: 'GV010',
          name: 'Trần Phụ Trách',
          email: 'coord@fit.iuh.edu.vn',
          role: 'KSTN_PROGRAM_COORDINATOR',
        },
      ],
    });
    const addInput = document.body.querySelector('#share-add-search-input') as HTMLInputElement;
    expect(addInput).toBeTruthy();
    await setInputValue(addInput, 'Trần');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(document.body.textContent).toContain('Trần Phụ Trách');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.body.textContent).not.toContain('Trần Phụ Trách');
    expect(document.body.querySelector('button[aria-label="Quay lại"]')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.body.querySelector('button[aria-label="Quay lại"]')).toBeNull();
    expect(document.body.textContent).toContain('Những người có quyền tương tác');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('opens and closes help modal when clicking help button', async () => {
    await renderModal(true);
    const helpBtn = document.body.querySelector('button[aria-label="Trợ giúp"]');
    expect(helpBtn).toBeTruthy();
    await act(async () => {
      helpBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.body.textContent).toContain('Tìm hiểu về quyền chia sẻ');
    expect(document.body.textContent).toContain('Phạm vi nhìn thấy theo cấu hình bộ tiêu chí');

    const understandBtn = findButton('Đã hiểu');
    expect(understandBtn).toBeTruthy();
    await act(async () => {
      understandBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.body.textContent).not.toContain('Phạm vi nhìn thấy theo cấu hình bộ tiêu chí');
  });

  it('switches to email sub-view on clicking mail button, uses Người bình luận, and returns on cancel', async () => {
    await renderModal(true);
    const mailBtn = document.body.querySelector('button[aria-label="Gửi email"]');
    expect(mailBtn).toBeTruthy();
    await act(async () => {
      mailBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(document.body.textContent).toContain('Gửi email cho những người có tên trong tệp này');
    expect(document.body.textContent).toContain('Người bình luận (1)');
    expect(document.body.textContent).not.toContain('Người nhận xét');
    expect(document.body.textContent).not.toContain('Người xem');
    expect(document.body.textContent).toContain('Gửi email tới*');
    expect(document.body.textContent).toContain('editor@fit.iuh.edu.vn');
    expect(document.body.textContent).toContain('commenter@fit.iuh.edu.vn');

    const cancelBtn = findButton('Huỷ');
    expect(cancelBtn).toBeTruthy();
    await act(async () => {
      cancelBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.body.textContent).toContain('Những người có quyền tương tác');
    expect(document.body.textContent).toContain('Quyền chung trong phạm vi');
  });
});
