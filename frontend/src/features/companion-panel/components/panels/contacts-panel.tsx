'use client';

import { Check, Copy, Mail, MessageCircle, Plus, Search, Trash2, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { openChat } from '@/features/chat/chat.store';
import { useChatContacts } from '@/features/chat/use-chat';
import { useCompanionContacts } from '@/features/companion-panel/hooks/use-companion-contacts';
import type {
  PersonalContact,
  SystemContact,
} from '@/features/companion-panel/types/companion.types';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

const ROLE_LABELS: Record<string, string> = {
  KSTN_PROGRAM_COORDINATOR: 'Điều phối viên KSTN',
  FACULTY_ADMINISTRATOR: 'Quản trị khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Đại diện Phòng Đào tạo',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban chủ nhiệm khoa',
  STUDENT: 'Sinh viên',
};

export function ContactsPanel() {
  const user = useAuthSessionStore((state) => state.user);
  const chatContacts = useChatContacts();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // Add contact form state
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('');

  // Debounce search query 300ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchInput);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchInput]);

  const {
    system: staffContacts,
    personal,
    isLoading,
    error,
    createContact,
    deleteContact,
  } = useCompanionContacts(debouncedQuery, true);
  const system = isStudent
    ? (chatContacts.data ?? []).filter((contact) =>
        `${contact.name} ${contact.email}`
          .toLocaleLowerCase('vi')
          .includes(debouncedQuery.toLocaleLowerCase('vi')),
      )
    : staffContacts;

  const handleCreateContact = async () => {
    if (!name.trim()) {
      return;
    }

    await createContact({
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      role: role.trim() || null,
      department: department.trim() || null,
    });

    setName('');
    setEmail('');
    setPhone('');
    setRole('');
    setDepartment('');
    setIsAdding(false);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Search Bar & Add Button */}
      <div className="border-line/60 space-y-2.5 border-b p-3">
        <div className="border-line bg-surface-2/60 focus-within:border-primary focus-within:bg-surface focus-within:ring-primary/20 flex items-center gap-2 rounded-full border px-3 py-1.5 focus-within:ring-2">
          <Search className="text-fg-subtle size-3.5" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên hoặc email..."
            className="text-fg placeholder:text-fg-subtle w-full bg-transparent text-xs outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="text-fg-subtle hover:text-fg text-xs"
            >
              ×
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="border-line bg-surface text-primary hover:bg-surface-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border py-1 text-xs font-semibold shadow-2xs"
        >
          <Plus className="size-3.5" />
          <span>Thêm liên hệ cá nhân</span>
        </button>
      </div>

      {/* Add Form */}
      {isAdding && (
        <div className="border-line bg-surface-2/70 animate-in fade-in border-b p-3">
          <div className="space-y-2">
            <input
              type="text"
              autoFocus
              placeholder="Họ và tên *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                placeholder="Số điện thoại"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              />
              <input
                type="text"
                placeholder="Chức vụ"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              />
            </div>
            <input
              type="text"
              placeholder="Khoa / Phòng ban"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="text-fg-subtle hover:text-fg px-2.5 py-1 text-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateContact}
                className="bg-primary rounded-full px-3 py-1 text-xs font-semibold text-white shadow-xs"
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact Lists */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {(error || chatContacts.isError) && (
          <p role="alert" className="text-danger text-sm">
            Không tải được danh bạ. Vui lòng mở lại để thử lại.
          </p>
        )}
        {/* Loading Skeletons */}
        {isLoading && (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-surface-2 h-14 animate-pulse rounded-2xl" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && system.length === 0 && personal.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="bg-surface-2 text-fg-subtle flex size-12 items-center justify-center rounded-full">
              <UserRound className="size-6 text-[#1a73e8]" />
            </div>
            <p className="text-fg mt-3 text-sm font-medium">Không tìm thấy liên hệ nào</p>
            <p className="text-fg-subtle mt-1 text-xs">Thử tìm kiếm với từ khóa khác</p>
          </div>
        )}

        {/* System Contacts Section */}
        {system.length > 0 && (
          <div className="space-y-2">
            <p className="text-primary text-[10px] font-bold tracking-wider uppercase">
              {isStudent ? 'Giảng viên phụ trách' : 'Ban điều hành KSTN'} ({system.length})
            </p>
            <div className="space-y-1.5">
              {system.map((contact) => renderSystemContact(contact))}
            </div>
          </div>
        )}

        {/* Personal Contacts Section */}
        {personal.length > 0 && (
          <div className="space-y-2">
            <p className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">
              Liên hệ của tôi ({personal.length})
            </p>
            <div className="space-y-1.5">
              {personal.map((contact) => renderPersonalContact(contact))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  function renderSystemContact(
    contact: Pick<SystemContact, 'id' | 'name' | 'email'> & { role: string },
  ) {
    const roleLabel = ROLE_LABELS[contact.role] ?? contact.role;
    const initial = contact.name.trim().charAt(0).toUpperCase();

    return (
      <div
        key={contact.id}
        className="group border-line/60 bg-surface hover:bg-surface-2 flex items-center justify-between rounded-2xl border p-2.5 shadow-2xs transition-all"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-fg truncate text-xs font-semibold">{contact.name}</p>
            <p className="text-primary truncate text-[10px]">{roleLabel}</p>
            <p className="text-fg-subtle truncate text-[10px]">{contact.email}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {chatContacts.data?.find((peer) => peer.id === contact.id) && (
            <SimpleTooltip side="left" content="Nhắn tin">
              <button
                type="button"
                aria-label={`Nhắn tin cho ${contact.name}`}
                onClick={() => {
                  const peer = chatContacts.data.find((item) => item.id === contact.id);
                  if (peer) {
                    openChat(peer);
                  }
                }}
                className="text-accent hover:bg-surface-3 focus-visible:ring-accent flex size-8 items-center justify-center rounded-full outline-none focus-visible:ring-2"
              >
                <MessageCircle className="size-4" />
              </button>
            </SimpleTooltip>
          )}
          <CopyButton value={contact.email} tooltip="Sao chép email" />
          <SimpleTooltip side="left" content="Gửi email">
            <a
              href={`mailto:${contact.email}`}
              className="text-fg-subtle hover:bg-surface-3 hover:text-fg flex size-7 items-center justify-center rounded-full"
            >
              <Mail className="size-3.5" />
            </a>
          </SimpleTooltip>
        </div>
      </div>
    );
  }

  function renderPersonalContact(contact: PersonalContact) {
    const initial = contact.name.trim().charAt(0).toUpperCase();

    return (
      <div
        key={contact.id}
        className="group border-line/60 bg-surface hover:bg-surface-2 flex items-center justify-between rounded-2xl border p-2.5 shadow-2xs transition-all"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="bg-surface-3 text-fg-subtle flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-fg truncate text-xs font-semibold">{contact.name}</p>
            {contact.role && <p className="text-fg-subtle truncate text-[10px]">{contact.role}</p>}
            {contact.department && (
              <p className="text-fg-subtle truncate text-[10px]">{contact.department}</p>
            )}
            {contact.email && (
              <p className="text-fg-subtle truncate text-[10px]">{contact.email}</p>
            )}
            {contact.phone && (
              <p className="text-fg-subtle truncate text-[10px]">{contact.phone}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {contact.email && <CopyButton value={contact.email} tooltip="Sao chép email" />}
          {contact.phone && <CopyButton value={contact.phone} tooltip="Sao chép SĐT" />}
          {contact.email && (
            <SimpleTooltip side="left" content="Gửi email">
              <a
                href={`mailto:${contact.email}`}
                className="text-fg-subtle hover:bg-surface-3 hover:text-fg flex size-7 items-center justify-center rounded-full"
              >
                <Mail className="size-3.5" />
              </a>
            </SimpleTooltip>
          )}
          <SimpleTooltip side="left" content="Xóa">
            <button
              type="button"
              onClick={() => void deleteContact(contact.id)}
              className="text-fg-subtle hover:bg-surface-3 hover:text-danger flex size-7 items-center justify-center rounded-full"
            >
              <Trash2 className="size-3.5" />
            </button>
          </SimpleTooltip>
        </div>
      </div>
    );
  }
}

function CopyButton({ value, tooltip }: { value: string; tooltip: string }) {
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
        onClick={handleCopy}
        className={`flex size-7 items-center justify-center rounded-full transition-colors ${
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
