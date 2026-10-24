import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/features/auth/api/auth.api';
import {
  createRuleSetAccessRequest,
  getRuleSetSharing,
  listRuleSetAccessRequests,
  reviewRuleSetAccessRequest,
  searchShareUsers,
  updateRuleSetSharing,
} from '@/features/scoring/api/scoring-sharing.api';
import { scoringSharingKeys } from '@/features/scoring/hooks/scoring-sharing.queries';
import type {
  CreateRuleSetAccessRequestInput,
  ReviewRuleSetAccessRequestInput,
  UpdateRuleSetSharingInput,
} from '@/features/scoring/types/scoring-sharing.types';

vi.mock('@/features/auth/api/auth.api', () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}));

describe('scoring-sharing.api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getRuleSetSharing calls GET /scoring/rule-sets/:id/sharing', async () => {
    const mockData = {
      ruleSetId: 'set-1',
      ruleSetName: 'KSTN Set',
      owner: {
        id: 'u1',
        name: 'Author',
        email: 'author@fit.iuh.edu.vn',
        institutionalCode: 'GV001',
      },
      editorCodes: ['GV002'],
      commenterCodes: ['GV003'],
      canAnyoneEdit: false,
      canAnyoneComment: true,
      collaborators: [],
      pendingRequestsCount: 0,
    };
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockData });

    const result = await getRuleSetSharing('set-1');
    expect(apiClient.get).toHaveBeenCalledWith('/scoring/rule-sets/set-1/sharing');
    expect(result).toEqual(mockData);
  });

  it('updateRuleSetSharing calls PUT /scoring/rule-sets/:id/sharing', async () => {
    const input: UpdateRuleSetSharingInput = {
      editorCodes: ['GV005'],
      commenterCodes: ['GV006'],
      canAnyoneEdit: true,
      canAnyoneComment: true,
    };
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { ruleSetId: 'set-1', ...input } });

    const result = await updateRuleSetSharing('set-1', input);
    expect(apiClient.put).toHaveBeenCalledWith('/scoring/rule-sets/set-1/sharing', input);
    expect(result.ruleSetId).toBe('set-1');
  });

  it('searchShareUsers calls GET /users/search-share with query parameter', async () => {
    const mockUsers = [
      {
        id: 'u2',
        institutionalCode: 'GV002',
        name: 'Giảng viên A',
        email: 'gva@fit.iuh.edu.vn',
        role: 'LECTURER',
      },
    ];
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { items: mockUsers } });

    const result = await searchShareUsers('gva');
    expect(apiClient.get).toHaveBeenCalledWith('/users/search-share', { params: { q: 'gva' } });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].institutionalCode).toBe('GV002');
  });

  it('createRuleSetAccessRequest calls POST /scoring/rule-sets/:id/access-requests', async () => {
    const input: CreateRuleSetAccessRequestInput = {
      requestType: 'EDIT',
      note: 'Cần cập nhật các tiêu chí',
    };
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { message: 'Đã gửi yêu cầu thành công.', requestId: 'req-123' },
    });

    const result = await createRuleSetAccessRequest('set-1', input);
    expect(apiClient.post).toHaveBeenCalledWith('/scoring/rule-sets/set-1/access-requests', input);
    expect(result.requestId).toBe('req-123');
  });

  it('listRuleSetAccessRequests calls GET /scoring/rule-sets/:id/access-requests', async () => {
    const mockRequests = [
      {
        _id: 'req-1',
        ruleSetId: 'set-1',
        requesterId: 'u3',
        requesterCode: 'GV003',
        requesterEmail: 'gvc@fit.iuh.edu.vn',
        requesterName: 'Giảng viên C',
        requestType: 'COMMENT' as const,
        status: 'PENDING' as const,
        createdAt: '2026-10-22T00:00:00Z',
      },
    ];
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockRequests });

    const result = await listRuleSetAccessRequests('set-1');
    expect(apiClient.get).toHaveBeenCalledWith('/scoring/rule-sets/set-1/access-requests');
    expect(result).toHaveLength(1);
    expect(result[0]._id).toBe('req-1');
  });

  it('reviewRuleSetAccessRequest calls PUT /scoring/rule-sets/:id/access-requests/:reqId/review', async () => {
    const input: ReviewRuleSetAccessRequestInput = {
      action: 'APPROVE',
      note: 'Đã duyệt',
    };
    vi.mocked(apiClient.put).mockResolvedValueOnce({
      data: { message: 'Đã phê duyệt yêu cầu thành công.' },
    });

    const result = await reviewRuleSetAccessRequest('set-1', 'req-1', input);
    expect(apiClient.put).toHaveBeenCalledWith(
      '/scoring/rule-sets/set-1/access-requests/req-1/review',
      input,
    );
    expect(result.message).toBe('Đã phê duyệt yêu cầu thành công.');
  });
});

describe('scoringSharingKeys', () => {
  it('generates correct query keys for caching and invalidation', () => {
    expect(scoringSharingKeys.all).toEqual(['scoring-sharing']);
    expect(scoringSharingKeys.sharing('set-42')).toEqual(['scoring-sharing', 'sharing', 'set-42']);
    expect(scoringSharingKeys.requests('set-42')).toEqual([
      'scoring-sharing',
      'requests',
      'set-42',
    ]);
  });
});
