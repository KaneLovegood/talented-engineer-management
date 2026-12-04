'use client';

import { ChevronDown, House, LayoutGrid, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

export interface NavigationItem {
  badgeCount?: number;
  children?: NavigationItem[];
  href: string;
  icon?: LucideIcon;
  label: string;
}

export interface NavigationGroup {
  icon: LucideIcon;
  id: string;
  items: NavigationItem[];
  label: string;
}

export function isActivePath(pathname: string, href: string, search = '') {
  const [path, query] = href.split('?');
  const isPathActive =
    path === '/dashboard' || path === '/dashboard/system-config'
      ? pathname === path
      : pathname.startsWith(path);
  if (!isPathActive) {
    return false;
  }

  const currentParams = new URLSearchParams(search);
  const targetParams = new URLSearchParams(query ?? '');
  if (targetParams.size > 0) {
    return [...targetParams].every(([key, value]) => currentParams.get(key) === value);
  }

  return !(pathname === path && currentParams.get('tab') === 'appearance');
}

export function StudentNavItem({
  item,
  pathname,
  isSidebarExpanded = true,
  search = '',
  onClick,
}: {
  item: NavigationItem;
  pathname: string;
  isSidebarExpanded?: boolean;
  search?: string;
  onClick?: () => void;
}) {
  const isActive = isActivePath(pathname, item.href, search);
  const Icon = item.icon || House;

  if (!isSidebarExpanded) {
    return (
      <div className="flex justify-center py-0.5">
        <SimpleTooltip side="right" content={item.label} sideOffset={12}>
          <Link
            href={item.href}
            onClick={onClick}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className={`focus-visible:ring-accent/40 flex h-8 w-11 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
              isActive
                ? 'bg-accent-soft text-accent ring-accent/30 font-semibold ring-1'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white'
            }`}
            style={isActive ? { color: 'var(--color-accent)' } : undefined}
          >
            <Icon className="size-4.5 shrink-0" />
          </Link>
        </SimpleTooltip>
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onClick}
      title={item.label}
      aria-current={isActive ? 'page' : undefined}
      className={`group focus-visible:ring-accent/40 flex min-h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-full px-3 py-1.5 text-[0.8125rem] font-medium transition-colors outline-none focus-visible:ring-2 ${
        isActive
          ? 'bg-accent-soft text-accent font-semibold'
          : 'text-slate-700 hover:bg-slate-200/50 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white'
      }`}
      style={{
        fontFamily: 'var(--theme-font-family)',
        ...(isActive ? { color: 'var(--color-accent)' } : {}),
      }}
    >
      <Icon
        className={`size-4 shrink-0 transition-colors ${
          isActive
            ? 'text-accent'
            : 'text-slate-500 group-hover:text-slate-700 dark:text-neutral-400 dark:group-hover:text-neutral-200'
        }`}
        style={isActive ? { color: 'var(--color-accent)' } : undefined}
      />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function StaffNavItem({
  item,
  pathname,
  isSidebarExpanded = true,
  search = '',
  onClick,
}: {
  item: NavigationItem;
  pathname: string;
  isSidebarExpanded?: boolean;
  search?: string;
  onClick?: () => void;
}) {
  const isActive = isActivePath(pathname, item.href, search);
  const Icon = item.icon || LayoutGrid;

  const hasBadge = typeof item.badgeCount === 'number' && item.badgeCount > 0;
  const badgeText = hasBadge ? (item.badgeCount! > 99 ? '99+' : String(item.badgeCount)) : null;

  if (!isSidebarExpanded) {
    return (
      <div className="flex justify-center py-0.5">
        <SimpleTooltip
          side="right"
          content={hasBadge ? `${item.label} (${item.badgeCount} chờ xử lý)` : item.label}
          sideOffset={12}
        >
          <Link
            href={item.href}
            onClick={onClick}
            aria-label={hasBadge ? `${item.label} (${item.badgeCount} chờ xử lý)` : item.label}
            aria-current={isActive ? 'page' : undefined}
            className={`focus-visible:ring-accent/40 relative flex h-8 w-11 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
              isActive
                ? 'bg-accent-soft text-accent ring-accent/30 font-semibold ring-1'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white'
            }`}
            style={isActive ? { color: 'var(--color-accent)' } : undefined}
          >
            <Icon className="size-4.5 shrink-0" />
            {hasBadge ? (
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] leading-none font-bold text-white tabular-nums"
              >
                {badgeText}
              </span>
            ) : null}
          </Link>
        </SimpleTooltip>
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onClick}
      title={hasBadge ? `${item.label} (${item.badgeCount} chờ xử lý)` : item.label}
      aria-current={isActive ? 'page' : undefined}
      className={`group focus-visible:ring-accent/40 flex min-h-8.5 w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3 py-1.5 text-[0.8125rem] font-medium transition-colors outline-none focus-visible:ring-2 ${
        isActive
          ? 'bg-accent-soft text-accent font-semibold'
          : 'text-slate-700 hover:bg-slate-200/50 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white'
      }`}
      style={{
        fontFamily: 'var(--theme-font-family)',
        ...(isActive ? { color: 'var(--color-accent)' } : {}),
      }}
    >
      <span className="truncate">{item.label}</span>
      {hasBadge ? (
        <span
          aria-label={`${item.badgeCount} tờ trình cần xử lý`}
          className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] leading-none font-bold text-amber-900 tabular-nums dark:bg-amber-900/60 dark:text-amber-200"
        >
          {badgeText}
        </span>
      ) : null}
    </Link>
  );
}

/** Renders a sidebar item row with an L-shaped tree connector to the parent trunk. */
function TreeConnectorRow({
  children,
  isLast,
  paddingLeftClass,
  trunkLeftClass,
}: {
  children: ReactNode;
  isLast: boolean;
  paddingLeftClass: string;
  trunkLeftClass: string;
}) {
  return (
    <div className={`relative py-[1.5px] ${paddingLeftClass}`}>
      {!isLast && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 bottom-0 ${trunkLeftClass} border-l border-slate-300 dark:border-neutral-700`}
        />
      )}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 ${trunkLeftClass} h-1/2 w-2.5 rounded-bl-lg border-b border-l border-slate-300 dark:border-neutral-700`}
      />
      {children}
    </div>
  );
}

export function StaffSubmenuItem({
  item,
  pathname,
  isSidebarExpanded = true,
  search = '',
  onItemClick,
}: {
  item: NavigationItem;
  pathname: string;
  isSidebarExpanded?: boolean;
  search?: string;
  onItemClick?: () => void;
}) {
  const isChildActive = (item.children ?? []).some((child) =>
    isActivePath(pathname, child.href, search),
  );
  const [isOpen, setIsOpen] = useState(isChildActive);
  const ItemIcon = item.icon || LayoutGrid;

  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  if (!isSidebarExpanded) {
    return (
      <div className="flex justify-center py-0.5">
        <SimpleTooltip side="right" content={item.label} sideOffset={12}>
          <Link
            href={item.children?.[0]?.href ?? item.href}
            onClick={onItemClick}
            aria-label={item.label}
            aria-current={isChildActive ? 'page' : undefined}
            className={`focus-visible:ring-accent/40 flex h-8 w-11 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
              isChildActive
                ? 'bg-accent-soft text-accent ring-accent/30 font-semibold ring-1'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white'
            }`}
            style={isChildActive ? { color: 'var(--color-accent)' } : undefined}
          >
            <ItemIcon className="size-4.5 shrink-0" />
          </Link>
        </SimpleTooltip>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        title={item.label}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`group focus-visible:ring-accent/40 flex min-h-8.5 w-full cursor-pointer items-center justify-between rounded-full px-3 py-1.5 text-[0.8125rem] font-medium transition-colors outline-none focus-visible:ring-2 ${
          isChildActive
            ? 'bg-accent-soft text-accent font-semibold'
            : 'text-slate-700 hover:bg-slate-200/50 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white'
        }`}
        style={{
          fontFamily: 'var(--theme-font-family)',
          ...(isChildActive ? { color: 'var(--color-accent)' } : {}),
        }}
      >
        <span className="truncate">{item.label}</span>
        <ChevronDown
          className={`size-3.5 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-slate-600 dark:text-neutral-300' : 'text-slate-400'
          }`}
          style={isChildActive ? { color: 'var(--color-accent)' } : undefined}
        />
      </button>

      {isOpen && (
        <div className="pt-0.5">
          {item.children?.map((child, idx) => {
            const isActive = isActivePath(pathname, child.href, search);
            const isLast = idx === (item.children?.length ?? 0) - 1;
            return (
              <TreeConnectorRow
                key={child.href}
                isLast={isLast}
                paddingLeftClass="pl-6"
                trunkLeftClass="left-3.5"
              >
                <Link
                  href={child.href}
                  onClick={onItemClick}
                  title={child.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group focus-visible:ring-accent/40 flex min-h-8 w-full cursor-pointer items-center rounded-full px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 ${
                    isActive
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-white'
                  }`}
                  style={{
                    fontFamily: 'var(--theme-font-family)',
                    ...(isActive ? { color: 'var(--color-accent)' } : {}),
                  }}
                >
                  <span className="truncate">{child.label}</span>
                </Link>
              </TreeConnectorRow>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StaffGroupSection({
  group,
  isOpen = true,
  onToggle,
  pathname,
  isSidebarExpanded = true,
  search = '',
  onItemClick,
}: {
  group: NavigationGroup;
  isOpen?: boolean;
  onToggle?: () => void;
  pathname: string;
  isSidebarExpanded?: boolean;
  search?: string;
  onItemClick?: () => void;
}) {
  const GroupIcon = group.icon;

  if (!isSidebarExpanded) {
    return (
      <div className="space-y-0.5">
        {group.items.map((item) => {
          if (item.children && item.children.length > 0) {
            return (
              <StaffSubmenuItem
                key={item.href || item.label}
                item={item}
                pathname={pathname}
                isSidebarExpanded={false}
                search={search}
                onItemClick={onItemClick}
              />
            );
          }

          return (
            <StaffNavItem
              key={item.href}
              item={item}
              pathname={pathname}
              isSidebarExpanded={false}
              search={search}
              onClick={onItemClick}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {/* Tiêu đề chính theo đúng phong cách trong hình */}
      <button
        type="button"
        onClick={onToggle}
        className="group focus-visible:ring-accent/40 flex w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3 py-1.5 text-left transition-colors outline-none hover:bg-slate-200/50 focus-visible:ring-2 dark:hover:bg-neutral-800/60"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <GroupIcon
            className="text-accent size-4 shrink-0 transition-colors"
            style={{ color: 'var(--color-accent)' }}
          />
          <span
            data-sidebar-heading
            className="text-accent truncate text-xs font-bold tracking-wider uppercase"
            style={{
              fontFamily: 'var(--theme-font-family)',
              color: 'var(--color-accent)',
            }}
          >
            {group.label}
          </span>
        </div>
        <ChevronDown
          className={`text-accent size-3.5 shrink-0 opacity-80 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          style={{ color: 'var(--color-accent)' }}
        />
      </button>

      {/* Các items bên dưới với đường nối cây giống ảnh */}
      {isOpen && (
        <div className="pt-0.5">
          {group.items.map((item, idx) => {
            const isLast = idx === group.items.length - 1;
            const content =
              item.children && item.children.length > 0 ? (
                <StaffSubmenuItem
                  item={item}
                  pathname={pathname}
                  isSidebarExpanded={true}
                  search={search}
                  onItemClick={onItemClick}
                />
              ) : (
                <StaffNavItem
                  item={item}
                  pathname={pathname}
                  isSidebarExpanded={true}
                  search={search}
                  onClick={onItemClick}
                />
              );

            return (
              <TreeConnectorRow
                key={item.href || item.label}
                isLast={isLast}
                paddingLeftClass="pl-7.5"
                trunkLeftClass="left-5"
              >
                {content}
              </TreeConnectorRow>
            );
          })}
        </div>
      )}
    </div>
  );
}
