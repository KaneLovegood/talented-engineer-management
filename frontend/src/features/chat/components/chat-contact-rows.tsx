'use client';

import { Check, Copy, Mail, MessageCircle, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { PersonalContact } from '@/features/companion-panel/types/companion.types';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';
import { notification } from '@/lib/notification';

import type { ChatPeer } from '../types';

const DEFAULT_ROLE_LABELS: Record<string, string> = { ...ROLE_LABELS };

export interface DirectoryItem {
  id: string;
  name: string;
  email: string;
  role: string;
  programNames: string[];
  chatPeer: ChatPeer | null;
}

const ROW_CARD_CLASS =
  'group border-line/60 bg-surface hover:bg-surface-2 flex items-center justify-between gap-2 rounded-2xl border p-2.5 shadow-2xs transition-all';

const ACTION_BTN_CLASS =
  'text-fg-subtle hover:bg-surface-3 hover:text-fg focus-visible:ring-accent flex size-7 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2';

function ContactAvatar({ name }: { name: string }) {
  return (
    <div
      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${getAvatarBgClass(
        name,
      )}`}
    >
      {getAvatarInitial(name)}
    </div>
  );
}

export function DirectorySection({
  title,
  items,
  onSelectPeer,
  roleLabelMap = DEFAULT_ROLE_LABELS,
}: {
  title: string;
  items: DirectoryItem[];
  onSelectPeer: (peer: ChatPeer) => void;
  roleLabelMap?: Record<string, string>;
}) {
  return (
    <div className="space-y-2">
      <p className="text-primary text-[10px] font-bold tracking-wider uppercase">{title}</p>
      <div className="space-y-1.5">
        {items.map((item) => (
          <DirectoryContactRow
            key={item.id}
            item={item}
            onSelectPeer={onSelectPeer}
            roleLabelMap={roleLabelMap}
          />
        ))}
      </div>
    </div>
  );
}

function DirectoryContactRow({
  item,
  onSelectPeer,
  roleLabelMap,
}: {
  item: DirectoryItem;
  onSelectPeer: (peer: ChatPeer) => void;
  roleLabelMap: Record<string, string>;
}) {
  const peer = item.chatPeer;
  const subtitle = item.programNames.join(', ') || (roleLabelMap[item.role] ?? item.role);
  const content = (
    <>
      <ContactAvatar name={item.name} />
      <div className="min-w-0 flex-1">
        <p className="text-fg truncate text-xs font-semibold">{item.name}</p>
        <p className="text-primary truncate text-[10px]">{subtitle}</p>
        <p className="text-fg-subtle truncate text-[10px]">{item.email}</p>
      </div>
      {peer !== null && (
        <MessageCircle aria-hidden="true" className="text-accent mr-0.5 size-4 shrink-0" />
      )}
    </>
  );

  return (
    <div className={ROW_CARD_CLASS}>
      {peer !== null ? (
        <button
          type="button"
          onClick={() => onSelectPeer(peer)}
          className="focus-visible:ring-accent flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl text-left outline-none focus-visible:ring-2"
        >
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">{content}</div>
      )}

      <div className="flex shrink-0 items-center gap-0.5">
        <CopyActionButton value={item.email} tooltip="Sao chép email" ariaLabel="Sao chép email" />
        <SimpleTooltip side="left" content="Gửi email">
          <a
            href={`mailto:${item.email}`}
            aria-label={`Gửi email cho ${item.name}`}
            className={ACTION_BTN_CLASS}
          >
            <Mail className="size-3.5" />
          </a>
        </SimpleTooltip>
      </div>
    </div>
  );
}

export function PersonalContactRow({
  contact,
  onDelete,
}: {
  contact: PersonalContact;
  onDelete: (id: string) => void;
}) {
  return (
    <div className={ROW_CARD_CLASS}>
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <ContactAvatar name={contact.name} />
        <div className="min-w-0">
          <p className="text-fg truncate text-xs font-semibold">{contact.name}</p>
          {contact.role && <p className="text-fg-subtle truncate text-[10px]">{contact.role}</p>}
          {contact.department && (
            <p className="text-fg-subtle truncate text-[10px]">{contact.department}</p>
          )}
          {contact.email && <p className="text-fg-subtle truncate text-[10px]">{contact.email}</p>}
          {contact.phone && <p className="text-fg-subtle truncate text-[10px]">{contact.phone}</p>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {contact.email && (
          <CopyActionButton
            value={contact.email}
            tooltip="Sao chép email"
            ariaLabel="Sao chép email"
          />
        )}
        {contact.phone && (
          <CopyActionButton
            value={contact.phone}
            tooltip="Sao chép SĐT"
            ariaLabel="Sao chép số điện thoại"
          />
        )}
        {contact.email && (
          <SimpleTooltip side="left" content="Gửi email">
            <a
              href={`mailto:${contact.email}`}
              aria-label={`Gửi email cho ${contact.name}`}
              className={ACTION_BTN_CLASS}
            >
              <Mail className="size-3.5" />
            </a>
          </SimpleTooltip>
        )}
        <SimpleTooltip side="left" content="Xóa">
          <button
            type="button"
            aria-label={`Xóa ${contact.name}`}
            onClick={() => onDelete(contact.id)}
            className="text-fg-subtle hover:bg-surface-3 hover:text-danger focus-visible:ring-accent flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <Trash2 className="size-3.5" />
          </button>
        </SimpleTooltip>
      </div>
    </div>
  );
}

function CopyActionButton({
  value,
  tooltip,
  ariaLabel,
}: {
  value: string;
  tooltip: string;
  ariaLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      notification.success(`Đã sao chép: ${value}`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notification.error('Không thể sao chép');
    }
  };

  return (
    <SimpleTooltip side="left" content={copied ? 'Đã chép!' : tooltip}>
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => void handleCopy()}
        className={`focus-visible:ring-accent flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
          copied
            ? 'bg-emerald-50 text-emerald-600'
            : 'text-fg-subtle hover:bg-surface-3 hover:text-fg'
        }`}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </SimpleTooltip>
  );
}

export function ContactsEmptyState({
  isStudent,
  hasSearch,
}: {
  isStudent: boolean;
  hasSearch: boolean;
}) {
  if (hasSearch) {
    return <p className="text-fg-muted p-4 text-center text-sm">Không tìm thấy người phù hợp.</p>;
  }
  return (
    <div className="flex flex-col items-center justify-center px-3 py-10 text-center">
      <div className="bg-surface-2 text-fg-subtle flex size-12 items-center justify-center rounded-full">
        <UserRound className="size-6 text-[#1a73e8]" />
      </div>
      {isStudent ? (
        <>
          <p className="text-fg mt-3 text-xs font-medium">
            Chưa có người phụ trách được phân công cho chương trình bạn đang theo học.
          </p>
          <p className="text-fg-subtle mt-1 text-[11px]">
            Bạn có thể thêm liên hệ cá nhân ở trên để lưu thông tin riêng.
          </p>
        </>
      ) : (
        <>
          <p className="text-fg mt-3 text-sm font-medium">Chưa có liên hệ nào</p>
          <p className="text-fg-subtle mt-1 text-xs">
            Nhấn “Thêm liên hệ cá nhân” để lưu danh bạ riêng.
          </p>
        </>
      )}
    </div>
  );
}
