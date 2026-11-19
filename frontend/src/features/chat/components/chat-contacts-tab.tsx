'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useCompanionContacts } from '@/features/companion-panel/hooks/use-companion-contacts';
import { rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';
import { useAuthSessionStore } from '@/stores/auth.store';

import type { ChatPeer } from '../types';
import { useChatContacts } from '../use-chat';
import {
  ContactsEmptyState,
  type DirectoryItem,
  DirectorySection,
  PersonalContactRow,
} from './chat-contact-rows';

const FIELD_CLASS =
  'border-line bg-surface text-fg focus-visible:border-primary focus-visible:ring-primary/20 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus-visible:ring-2';

interface ChatContactsTabProps {
  isAdding: boolean;
  onCloseAdding: () => void;
  onSelectPeer: (peer: ChatPeer) => void;
  search: string;
}

function matchesSearch(normalizedQuery: string, parts: Array<string | null | undefined>): boolean {
  if (!normalizedQuery) {
    return true;
  }
  return parts
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .toLocaleLowerCase('vi')
    .includes(normalizedQuery);
}

export function ChatContactsTab({
  isAdding,
  onCloseAdding,
  onSelectPeer,
  search,
}: ChatContactsTabProps) {
  const user = useAuthSessionStore((state) => state.user);
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const canReadRoles = Boolean(
    user &&
    !isStudent &&
    (user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') || user.permissions?.includes('ROLE_READ')),
  );
  const chatContacts = useChatContacts();
  const rolesQuery = useQuery({
    ...rolesQueryOptions(),
    enabled: canReadRoles,
  });

  const roleLabelMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = { ...ROLE_LABELS };
    for (const roleItem of rolesQuery.data ?? []) {
      if (roleItem.code && roleItem.name) {
        map[roleItem.code] = roleItem.name;
      }
    }
    return map;
  }, [rolesQuery.data]);

  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const {
    system: staffContacts,
    personal,
    isLoading: isWorkspaceLoading,
    error: workspaceError,
    createContact,
    isCreating,
    deleteContact,
  } = useCompanionContacts(debouncedQuery, true);

  const handleCreateContact = async () => {
    if (!name.trim() || isCreating) {
      return;
    }
    try {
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
      onCloseAdding();
    } catch {
      // Error notification is handled inside useCompanionContacts
    }
  };

  const normalizedSearch = search.trim().toLocaleLowerCase('vi');

  const studentAssignedItems: DirectoryItem[] = isStudent
    ? (chatContacts.data ?? [])
        .map((peer) => ({
          id: peer.id,
          name: peer.name,
          email: peer.email,
          role: peer.role,
          programNames: peer.programNames,
          chatPeer: peer,
        }))
        .filter((item) =>
          matchesSearch(normalizedSearch, [item.name, item.email, item.programNames.join(' ')]),
        )
    : [];

  const staffMergedItems: DirectoryItem[] = (() => {
    if (isStudent) {
      return [];
    }
    const byId = new Map<string, DirectoryItem>();
    for (const peer of chatContacts.data ?? []) {
      byId.set(peer.id, {
        id: peer.id,
        name: peer.name,
        email: peer.email,
        role: peer.role,
        programNames: peer.programNames,
        chatPeer: peer,
      });
    }
    for (const staff of staffContacts) {
      if (!byId.has(staff.id)) {
        byId.set(staff.id, {
          id: staff.id,
          name: staff.name,
          email: staff.email,
          role: staff.role,
          programNames: [],
          chatPeer: null,
        });
      }
    }
    return Array.from(byId.values())
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .filter((item) =>
        matchesSearch(normalizedSearch, [
          item.name,
          item.email,
          roleLabelMap[item.role] ?? item.role,
          item.programNames.join(' '),
        ]),
      );
  })();

  const staffItems = staffMergedItems.filter((item) => item.role !== 'STUDENT');
  const studentItems = staffMergedItems.filter((item) => item.role === 'STUDENT');
  const filteredPersonal = personal.filter((contact) =>
    matchesSearch(normalizedSearch, [
      contact.name,
      contact.email,
      contact.phone,
      contact.role,
      contact.department,
    ]),
  );

  const hasDirectoryItems =
    studentAssignedItems.length > 0 || staffItems.length > 0 || studentItems.length > 0;
  const hasAnyItems = hasDirectoryItems || filteredPersonal.length > 0;
  const isInitialLoading = (chatContacts.isLoading || isWorkspaceLoading) && !hasAnyItems;
  const hasLoadError =
    (chatContacts.isError || Boolean(workspaceError)) && !isInitialLoading && !hasAnyItems;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {isAdding && (
        <div className="border-line bg-surface-2/70 animate-in fade-in border-b p-3">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleCreateContact();
            }}
            className="space-y-2"
          >
            <input
              type="text"
              autoFocus
              aria-label="Họ và tên liên hệ"
              placeholder="Họ và tên *"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={FIELD_CLASS}
            />
            <input
              type="email"
              aria-label="Email liên hệ"
              placeholder="Email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={FIELD_CLASS}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                aria-label="Số điện thoại liên hệ"
                placeholder="Số điện thoại"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={FIELD_CLASS}
              />
              <input
                type="text"
                aria-label="Chức vụ liên hệ"
                placeholder="Chức vụ"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className={FIELD_CLASS}
              />
            </div>
            <input
              type="text"
              aria-label="Khoa hoặc phòng ban"
              placeholder="Khoa / Phòng ban"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              className={FIELD_CLASS}
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" size="sm" shape="pill" onClick={onCloseAdding}>
                Hủy
              </Button>
              <Button type="submit" size="sm" shape="pill" disabled={!name.trim() || isCreating}>
                Lưu
              </Button>
            </div>
          </form>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {isInitialLoading && (
          <div role="status" aria-label="Đang tải danh bạ" className="space-y-2">
            {[1, 2, 3].map((item) => (
              <div key={item} className="bg-surface-2 h-14 animate-pulse rounded-2xl" />
            ))}
          </div>
        )}

        {hasLoadError && (
          <div role="alert" className="space-y-2 p-2 text-sm">
            <p className="text-danger">Không tải được danh bạ.</p>
            <Button variant="outline" size="sm" onClick={() => void chatContacts.refetch()}>
              Thử lại
            </Button>
          </div>
        )}

        {isStudent && studentAssignedItems.length > 0 && (
          <DirectorySection
            title={`Giảng viên phụ trách (${studentAssignedItems.length})`}
            items={studentAssignedItems}
            onSelectPeer={onSelectPeer}
            roleLabelMap={roleLabelMap}
          />
        )}

        {!isStudent && staffItems.length > 0 && (
          <DirectorySection
            title={`Ban điều hành KSTN (${staffItems.length})`}
            items={staffItems}
            onSelectPeer={onSelectPeer}
            roleLabelMap={roleLabelMap}
          />
        )}

        {!isStudent && studentItems.length > 0 && (
          <DirectorySection
            title={`Sinh viên phụ trách (${studentItems.length})`}
            items={studentItems}
            onSelectPeer={onSelectPeer}
            roleLabelMap={roleLabelMap}
          />
        )}

        {filteredPersonal.length > 0 && (
          <div className="space-y-2">
            <p className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">
              Liên hệ của tôi ({filteredPersonal.length})
            </p>
            <div className="space-y-1.5">
              {filteredPersonal.map((contact) => (
                <PersonalContactRow
                  key={contact.id}
                  contact={contact}
                  onDelete={(id) => void deleteContact(id)}
                />
              ))}
            </div>
          </div>
        )}

        {!isInitialLoading && !hasLoadError && !hasAnyItems && (
          <ContactsEmptyState isStudent={isStudent} hasSearch={Boolean(normalizedSearch)} />
        )}
      </div>
    </div>
  );
}
