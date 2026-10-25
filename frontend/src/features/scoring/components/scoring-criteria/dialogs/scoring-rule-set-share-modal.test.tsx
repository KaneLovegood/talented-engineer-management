import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { notification } from '@/lib/notification';

import { ScoringRuleSetShareModal } from './scoring-rule-set-share-modal';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  updateSharing: vi.fn().mockResolvedValue({}),
  reviewRequest: vi.fn().mockResolvedValue({}),
  searchUsers: vi.fn().mockResolvedValue({ items: [] }),
}));

const mockSharingData = {
  ruleSetId: 'ruleset-123',
  ruleSetName: 'Bộ tiêu chí KSTN 2026',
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
  useRuleSetSharing: () => ({ data: mockSharingData, isLoading: false }),
  useRuleSetAccessRequests: () => ({ data: mockPendingRequests, isLoading: false }),
  useUpdateRuleSetSharing: () => ({
    mutateAsync: mocks.updateSharing,
    isPending: false,
  }),
  useReviewAccessRequest: () => ({
    mutateAsync: mocks.reviewRequest,
    isPending: false,
  }),
}));

vi.mock('@/features/scoring/api/scoring-sharing.api', () => ({
  searchShareUsers: mocks.searchUsers,
}));

vi.mock('@/lib/notification', () => ({
  notification: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('ScoringRuleSetShareModal', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
      configurable: true,
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('does not render when isOpen is false', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={false}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    expect(container.innerHTML).toBe('');
  });

  it('renders owner and collaborators properly', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    expect(container.textContent).toContain('Bộ tiêu chí KSTN 2026');
    expect(container.textContent).toContain('Nguyễn Văn Chủ Sở Hữu');
    expect(container.textContent).toContain('GV001');
    expect(container.textContent).toContain('Chủ sở hữu');

    expect(container.textContent).toContain('Trần Văn Sửa');
    expect(container.textContent).toContain('GV002');
    expect(container.textContent).toContain('Lê Văn Bình Luận');
    expect(container.textContent).toContain('GV003');
  });

  it('triggers clipboard copy and notification when copy link button is clicked', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    const copyBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Sao chép đường liên kết'),
    );
    expect(copyBtn).toBeTruthy();

    await act(async () => {
      copyBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining('/dashboard/scoring?id=ruleset-123'),
    );
    expect(notification.success).toHaveBeenCalledWith('Đã sao chép đường liên kết vào clipboard.');
  });

  it('renders pending access requests and triggers approve/reject', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    expect(container.textContent).toContain('Phạm Yêu Cầu');
    expect(container.textContent).toContain('GV004');
    expect(container.textContent).toContain('Cần sửa tiêu chí ngành SI');

    const approveBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Chấp thuận'),
    );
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

  it('calls updateRuleSetSharing on clicking save changes', async () => {
    const handleClose = vi.fn();
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={handleClose}
          canManageSharing={true}
        />,
      );
    });

    const saveBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Xong'),
    );
    expect(saveBtn).toBeTruthy();

    await act(async () => {
      saveBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(mocks.updateSharing).toHaveBeenCalledWith(
      expect.objectContaining({
        editorCodes: ['GV002'],
        commenterCodes: ['GV003'],
        canAnyoneEdit: false,
        canAnyoneComment: true,
      }),
    );
    expect(notification.success).toHaveBeenCalledWith('Đã lưu cấu hình chia sẻ thành công.');
    expect(handleClose).toHaveBeenCalled();
  });

  it('opens and closes help modal when clicking help button', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    const helpBtn = container.querySelector('button[aria-label="Trợ giúp"]');
    expect(helpBtn).toBeTruthy();

    await act(async () => {
      helpBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(document.body.textContent).toContain('Tìm hiểu về quyền chia sẻ');
    expect(document.body.textContent).toContain(
      'Hướng dẫn phân quyền và chia sẻ liên kết bộ tiêu chí',
    );

    const understandBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đã hiểu'),
    );
    expect(understandBtn).toBeTruthy();

    await act(async () => {
      understandBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(document.body.textContent).not.toContain(
      'Hướng dẫn phân quyền và chia sẻ liên kết bộ tiêu chí',
    );
  });

  it('switches to settings sub-view on clicking settings button and returns on clicking back', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    const settingsBtn = container.querySelector('button[aria-label="Cài đặt chia sẻ"]');
    expect(settingsBtn).toBeTruthy();

    await act(async () => {
      settingsBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).toContain('Chế độ cài đặt của "Bộ tiêu chí KSTN 2026"');
    expect(container.textContent).toContain('Cho phép người chỉnh sửa thay đổi quyền và chia sẻ');

    const backBtn = container.querySelector('button[aria-label="Quay lại"]');
    expect(backBtn).toBeTruthy();

    await act(async () => {
      backBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).toContain('Những người có quyền truy cập');
    expect(container.textContent).toContain('Quyền truy cập chung');
  });

  it('switches to email sub-view on clicking mail button and returns on cancel', async () => {
    await act(async () => {
      root.render(
        <ScoringRuleSetShareModal
          ruleSetId="ruleset-123"
          isOpen={true}
          onClose={vi.fn()}
          canManageSharing={true}
        />,
      );
    });

    const mailBtn = container.querySelector('button[aria-label="Gửi email"]');
    expect(mailBtn).toBeTruthy();

    await act(async () => {
      mailBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).toContain('Gửi email cho những người có tên trong tệp này');
    expect(container.textContent).toContain('Gửi email tới*');
    expect(container.textContent).toContain('editor@fit.iuh.edu.vn');
    expect(container.textContent).toContain('commenter@fit.iuh.edu.vn');

    const cancelBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Huỷ'),
    );
    expect(cancelBtn).toBeTruthy();

    await act(async () => {
      cancelBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).toContain('Những người có quyền truy cập');
    expect(container.textContent).toContain('Quyền truy cập chung');
  });
});
