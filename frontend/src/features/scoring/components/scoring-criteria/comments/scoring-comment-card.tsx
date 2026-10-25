'use client';

import {
  Check,
  CornerDownRight,
  MessageSquare,
  MoreHorizontal,
  Reply,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import type { ScoringRuleSetComment } from '@/features/scoring/types/scoring-comments.types';
import { cn } from '@/lib/utils';

interface ScoringCommentCardProps {
  comment: ScoringRuleSetComment;
  currentUserId?: string;
  isOwnerOrAdmin: boolean;
  canComment: boolean;
  onSelectTarget?: (targetId: string | null) => void;
  onReply: (commentId: string, content: string) => Promise<void>;
  onToggleResolve: (commentId: string, isResolved: boolean) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onDeleteReply: (commentId: string, replyId: string) => Promise<void>;
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

function getInitials(name?: string): string {
  if (!name) {
    return 'U';
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function ScoringCommentCard({
  comment,
  currentUserId,
  isOwnerOrAdmin,
  canComment,
  onSelectTarget,
  onReply,
  onToggleResolve,
  onDeleteComment,
  onDeleteReply,
}: ScoringCommentCardProps) {
  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAuthor = Boolean(currentUserId && comment.author?.id === currentUserId);
  const canDeleteComment = isAuthor || isOwnerOrAdmin;

  const handleSendReply = async () => {
    if (!replyText.trim()) {
      return;
    }
    setIsSubmitting(true);
    try {
      await onReply(comment._id, replyText.trim());
      setReplyText('');
      setIsReplying(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id={`comment-card-${comment._id}`}
      className={cn(
        'group relative rounded-xl border p-3.5 transition-all duration-200',
        comment.isResolved
          ? 'border-emerald-200 bg-emerald-50/40 opacity-80'
          : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300',
      )}
    >
      {/* Target Anchor Chip */}
      {comment.targetLabel && (
        <button
          type="button"
          onClick={() => onSelectTarget?.(comment.targetId ?? null)}
          className="mb-2 inline-flex max-w-full items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 transition-colors hover:bg-sky-100"
          title="Bấm để cuộn đến tiêu chí này"
        >
          <MessageSquare className="size-3 shrink-0" />
          <span className="truncate">{comment.targetLabel}</span>
        </button>
      )}

      {/* Author and Date */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700">
            {getInitials(comment.author?.name)}
          </span>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-xs leading-tight font-semibold text-slate-900">
                {comment.author?.name}
              </span>
              {comment.author?.roleName && (
                <Badge
                  variant="outline"
                  className="px-1 py-0 text-[9px] font-normal text-slate-500"
                >
                  {comment.author.roleName}
                </Badge>
              )}
            </div>
            <span className="text-[10px] text-slate-400">{formatDate(comment.createdAt)}</span>
          </div>
        </div>

        {/* Actions Dropdown / Resolve Button */}
        <div className="flex items-center gap-1">
          {canComment && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onToggleResolve(comment._id, !comment.isResolved)}
              className={cn(
                'size-6 rounded-md',
                comment.isResolved
                  ? 'text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600',
              )}
              title={comment.isResolved ? 'Đánh dấu chưa giải quyết' : 'Đánh dấu đã giải quyết'}
            >
              {comment.isResolved ? <Undo2 className="size-3.5" /> : <Check className="size-3.5" />}
            </Button>
          )}

          {canDeleteComment && (
            <DropdownMenu>
              <DropdownMenuTrigger
                className="grid size-6 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tùy chọn bình luận"
              >
                <MoreHorizontal className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[120px]">
                <DropdownMenuItem
                  onClick={() => onDeleteComment(comment._id)}
                  className="cursor-pointer gap-1.5 text-xs text-red-600 focus:bg-red-50 focus:text-red-700"
                >
                  <Trash2 className="size-3.5" />
                  <span>Xóa</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Main Comment Content */}
      <div className="mt-2 text-xs leading-relaxed break-words whitespace-pre-wrap text-slate-700">
        {comment.content}
      </div>

      {/* Replies Thread */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="mt-3 ml-1 space-y-2 border-l-2 border-slate-100 pl-2.5">
          {comment.replies.map((reply) => {
            const isReplyAuthor = currentUserId && reply.author?.id === currentUserId;
            const canDeleteReply = isReplyAuthor || isAuthor || isOwnerOrAdmin;

            return (
              <div
                key={reply._id}
                className="group/reply relative rounded-lg bg-slate-50/80 p-2 text-xs"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="grid size-4 place-items-center rounded-full bg-slate-200 text-[8px] font-semibold text-slate-600">
                      {getInitials(reply.author?.name)}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-800">
                      {reply.author?.name}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatDate(reply.createdAt)}
                    </span>
                  </div>
                  {canDeleteReply && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onDeleteReply(comment._id, reply._id)}
                      className="size-5 text-slate-400 opacity-0 transition-opacity group-hover/reply:opacity-100 hover:text-red-600"
                      title="Xóa phản hồi"
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  )}
                </div>
                <div className="mt-1 text-[11px] leading-snug break-words whitespace-pre-wrap text-slate-700">
                  {reply.content}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reply Action Form / Trigger */}
      {canComment && !comment.isResolved && (
        <div className="mt-2.5 flex flex-col gap-2 pt-1">
          {!isReplying ? (
            <button
              type="button"
              onClick={() => setIsReplying(true)}
              className="hover:text-accent inline-flex items-center gap-1 self-start text-[11px] font-medium text-slate-500 transition-colors"
            >
              <Reply className="size-3" />
              <span>Trả lời</span>
            </button>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <CornerDownRight className="size-3" />
                <span>Viết câu trả lời:</span>
              </div>
              <Textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Nội dung phản hồi..."
                rows={2}
                className="resize-none text-xs"
                autoFocus
              />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsReplying(false);
                    setReplyText('');
                  }}
                  className="h-7 px-2 text-xs"
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSubmitting || !replyText.trim()}
                  onClick={handleSendReply}
                  className="h-7 px-2.5 text-xs"
                >
                  {isSubmitting ? 'Đang gửi...' : 'Gửi'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
