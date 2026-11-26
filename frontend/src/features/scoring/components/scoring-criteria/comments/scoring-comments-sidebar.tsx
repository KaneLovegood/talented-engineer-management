'use client';

import { MessageSquare, MessageSquareDashed, Send, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  useCreateRuleSetComment,
  useDeleteRuleSetComment,
  useDeleteRuleSetCommentReply,
  useReplyRuleSetComment,
  useRuleSetComments,
  useToggleResolveRuleSetComment,
} from '@/features/scoring/hooks/scoring-comments.queries';
import { cn } from '@/lib/utils';

import { ScoringCommentCard } from './scoring-comment-card';

interface ScoringCommentsSidebarProps {
  ruleSetId: string;
  isOpen: boolean;
  onClose: () => void;
  canComment: boolean;
  isOwnerOrAdmin: boolean;
  currentUserId?: string;
  activeTarget?: { targetId: string; targetLabel: string } | null;
  onClearActiveTarget?: () => void;
  onSelectTarget?: (targetId: string | null) => void;
}

type CommentFilter = 'ALL' | 'UNRESOLVED' | 'TARGET_ONLY';

export function ScoringCommentsSidebar({
  ruleSetId,
  isOpen,
  onClose,
  canComment,
  isOwnerOrAdmin,
  currentUserId,
  activeTarget,
  onClearActiveTarget,
  onSelectTarget,
}: ScoringCommentsSidebarProps) {
  const [filter, setFilter] = useState<CommentFilter>('ALL');
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: comments = [], isLoading } = useRuleSetComments(ruleSetId, undefined, isOpen);

  const createCommentMutation = useCreateRuleSetComment(ruleSetId);
  const replyCommentMutation = useReplyRuleSetComment(ruleSetId);
  const toggleResolveMutation = useToggleResolveRuleSetComment(ruleSetId);
  const deleteCommentMutation = useDeleteRuleSetComment(ruleSetId);
  const deleteReplyMutation = useDeleteRuleSetCommentReply(ruleSetId);

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      if (filter === 'UNRESOLVED' && c.isResolved) {
        return false;
      }
      if (filter === 'TARGET_ONLY') {
        if (!activeTarget) {
          return true;
        }
        return c.targetId === activeTarget.targetId;
      }
      return true;
    });
  }, [comments, filter, activeTarget]);

  const unresolvedCount = useMemo(() => {
    return comments.filter((c) => !c.isResolved).length;
  }, [comments]);

  const handleCreateComment = async () => {
    if (!newCommentText.trim() || !canComment) {
      return;
    }
    setIsSubmitting(true);
    try {
      await createCommentMutation.mutateAsync({
        content: newCommentText.trim(),
        targetId: activeTarget?.targetId,
        targetLabel: activeTarget?.targetLabel,
        targetType: activeTarget ? 'CRITERION' : 'GENERAL',
      });
      setNewCommentText('');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <aside className="fixed inset-y-0 right-0 z-[115] flex w-96 flex-col border-l border-slate-200 bg-slate-50 shadow-2xl transition-all duration-300 ease-in-out md:w-[420px]">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="text-accent size-5" />
          <h3 className="text-sm font-semibold text-slate-900">Bình luận & Góp ý</h3>
          <Badge variant="secondary" className="px-1.5 py-0 text-xs">
            {comments.length}
          </Badge>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="size-7 rounded-lg text-slate-400 hover:text-slate-600"
          title="Đóng sidebar nhận xét"
        >
          <X className="size-4" />
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-3 py-2 text-xs">
        <Button
          type="button"
          size="sm"
          variant={filter === 'ALL' ? 'secondary' : 'ghost'}
          onClick={() => setFilter('ALL')}
          className={cn(
            'h-7 rounded-md px-2.5 text-xs',
            filter === 'ALL' && 'font-semibold text-slate-900',
          )}
        >
          Tất cả ({comments.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={filter === 'UNRESOLVED' ? 'secondary' : 'ghost'}
          onClick={() => setFilter('UNRESOLVED')}
          className={cn(
            'h-7 rounded-md px-2.5 text-xs',
            filter === 'UNRESOLVED' && 'font-semibold text-slate-900',
          )}
        >
          Chưa xử lý ({unresolvedCount})
        </Button>
        {activeTarget && (
          <Button
            type="button"
            size="sm"
            variant={filter === 'TARGET_ONLY' ? 'secondary' : 'ghost'}
            onClick={() => setFilter('TARGET_ONLY')}
            className={cn(
              'h-7 max-w-[140px] truncate rounded-md px-2.5 text-xs',
              filter === 'TARGET_ONLY' && 'font-semibold text-slate-900',
            )}
            title={activeTarget.targetLabel}
          >
            Mục đang chọn
          </Button>
        )}
      </div>

      {/* Active Target Banner */}
      {activeTarget && (
        <div className="flex items-center justify-between border-b border-sky-100 bg-sky-50/80 px-3.5 py-2 text-xs text-sky-800">
          <div className="flex items-center gap-1.5 truncate">
            <span className="text-[11px] font-semibold tracking-wide text-sky-600 uppercase">
              Gắn vào:
            </span>
            <span className="truncate font-medium">{activeTarget.targetLabel}</span>
          </div>
          <button
            type="button"
            onClick={onClearActiveTarget}
            className="rounded p-0.5 text-sky-600 hover:bg-sky-100 hover:text-sky-800"
            title="Hủy gắn với tiêu chí này"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Comment List */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200/60" />
            ))}
          </div>
        ) : filteredComments.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center">
            <MessageSquareDashed className="size-8 text-slate-300" />
            <p className="mt-2 text-xs font-medium text-slate-600">
              {filter === 'UNRESOLVED'
                ? 'Tất cả bình luận đã được giải quyết!'
                : filter === 'TARGET_ONLY'
                  ? 'Chưa có bình luận nào cho mục này.'
                  : 'Chưa có bình luận nào cho bộ tiêu chí này.'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {canComment
                ? 'Hãy để lại góp ý hoặc câu hỏi của bạn bên dưới.'
                : 'Chỉ người có quyền mới có thể thêm bình luận.'}
            </p>
          </div>
        ) : (
          filteredComments.map((comment) => (
            <ScoringCommentCard
              key={comment._id}
              comment={comment}
              currentUserId={currentUserId}
              isOwnerOrAdmin={isOwnerOrAdmin}
              canComment={canComment}
              onSelectTarget={onSelectTarget}
              onReply={async (commentId, content) => {
                await replyCommentMutation.mutateAsync({ commentId, input: { content } });
              }}
              onToggleResolve={async (commentId, isResolved) => {
                await toggleResolveMutation.mutateAsync({ commentId, isResolved });
              }}
              onDeleteComment={async (commentId) => {
                await deleteCommentMutation.mutateAsync(commentId);
              }}
              onDeleteReply={async (commentId, replyId) => {
                await deleteReplyMutation.mutateAsync({ commentId, replyId });
              }}
            />
          ))
        )}
      </div>

      {/* New Comment Input Box at bottom */}
      <div className="border-t border-slate-200 bg-white p-3.5">
        {canComment ? (
          <div className="flex flex-col gap-2">
            <Textarea
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder={
                activeTarget
                  ? `Bình luận về "${activeTarget.targetLabel}"...`
                  : 'Viết bình luận hoặc góp ý chung...'
              }
              rows={3}
              className="resize-none text-xs"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                {activeTarget ? 'Đang gắn với tiêu chí' : 'Bình luận chung'}
              </span>
              <Button
                type="button"
                size="sm"
                disabled={isSubmitting || !newCommentText.trim()}
                onClick={handleCreateComment}
                className="h-8 gap-1.5 px-3 text-xs"
              >
                <Send className="size-3.5" />
                <span>{isSubmitting ? 'Đang gửi...' : 'Gửi'}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-500">
            Bạn đang ở chế độ xem. Cần quyền bình luận để thêm góp ý.
          </div>
        )}
      </div>
    </aside>,
    document.body,
  );
}
