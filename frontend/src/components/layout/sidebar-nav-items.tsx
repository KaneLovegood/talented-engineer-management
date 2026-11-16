'use client';

import { ChevronDown, House, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

export interface NavigationItem {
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
  isSidebarExpanded,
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

  if (isSidebarExpanded === false) {
    return (
      <div className="flex justify-center py-1">
        <SimpleTooltip side="right" content={item.label} sideOffset={8}>
          <Link
            href={item.href}
            onClick={onClick}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className={`focus-visible:ring-accent/40 flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
              isActive
                ? 'bg-accent-soft text-accent ring-accent/30 font-semibold ring-1'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
            style={isActive ? { color: 'var(--color-accent)' } : undefined}
          >
            <Icon className="size-5 shrink-0" />
          </Link>
        </SimpleTooltip>
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`group focus-visible:ring-accent/40 flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-full px-3 py-1.5 font-medium transition-all outline-none focus-visible:ring-2 ${
        isActive
          ? 'bg-accent-soft text-accent font-semibold'
          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
      }`}
      style={{
        fontFamily: 'var(--theme-font-family)',
        fontSize: 'calc(var(--theme-base-font-size, 16px) * 0.875)',
        ...(isActive ? { color: 'var(--color-accent)' } : {}),
      }}
    >
      <Icon
        className={`size-4.5 shrink-0 transition-colors ${
          isActive
            ? 'text-accent'
            : 'text-slate-500 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200'
        }`}
        style={isActive ? { color: 'var(--color-accent)' } : undefined}
      />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function StaffSubmenuItem({
  item,
  pathname,
  search = '',
  onItemClick,
}: {
  item: NavigationItem;
  pathname: string;
  search?: string;
  onItemClick?: () => void;
}) {
  const isChildActive = (item.children ?? []).some((child) =>
    isActivePath(pathname, child.href, search),
  );
  const [isOpen, setIsOpen] = useState(isChildActive);
  const ItemIcon = item.icon;

  useEffect(() => {
    if (isChildActive) {
      setIsOpen(true);
    }
  }, [isChildActive]);

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`group focus-visible:ring-accent/40 flex min-h-9 w-full cursor-pointer items-center justify-between rounded-full px-3 py-1.5 font-medium transition-all outline-none focus-visible:ring-2 ${
          isChildActive
            ? 'bg-accent-soft text-accent font-semibold'
            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
        }`}
        style={{
          fontFamily: 'var(--theme-font-family)',
          fontSize: 'calc(var(--theme-base-font-size, 16px) * 0.875)',
          ...(isChildActive ? { color: 'var(--color-accent)' } : {}),
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {ItemIcon ? (
            <ItemIcon
              className={`size-4.5 shrink-0 transition-colors ${
                isChildActive
                  ? 'text-accent'
                  : 'text-slate-500 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200'
              }`}
              style={isChildActive ? { color: 'var(--color-accent)' } : undefined}
            />
          ) : null}
          <span className="truncate">{item.label}</span>
        </div>
        <ChevronDown
          className={`size-3.5 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-slate-600 dark:text-slate-300' : 'text-slate-400'
          }`}
          style={isChildActive ? { color: 'var(--color-accent)' } : undefined}
        />
      </button>

      {isOpen && (
        <div className="space-y-0.5 pt-0.5">
          {item.children?.map((child) => {
            const ChildIcon = child.icon;
            const isActive = isActivePath(pathname, child.href, search);
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={onItemClick}
                aria-current={isActive ? 'page' : undefined}
                className={`group focus-visible:ring-accent/40 flex min-h-8 w-full cursor-pointer items-center gap-2.5 rounded-full py-1 pr-3 pl-8 font-medium transition-all outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                style={{
                  fontFamily: 'var(--theme-font-family)',
                  fontSize: 'calc(var(--theme-base-font-size, 16px) * 0.8125)',
                  ...(isActive ? { color: 'var(--color-accent)' } : {}),
                }}
              >
                {ChildIcon ? (
                  <ChildIcon
                    className={`size-3.5 shrink-0 transition-colors ${
                      isActive
                        ? 'text-accent'
                        : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                    }`}
                    style={isActive ? { color: 'var(--color-accent)' } : undefined}
                  />
                ) : null}
                <span className="truncate">{child.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StaffGroupSection({
  group,
  isOpen,
  onToggle,
  pathname,
  search = '',
  onItemClick,
}: {
  group: NavigationGroup;
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
  search?: string;
  onItemClick?: () => void;
}) {
  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={onToggle}
        className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3 py-1 text-left transition-colors outline-none hover:bg-slate-100/60 dark:hover:bg-slate-800/60"
      >
        <span
          data-sidebar-heading
          className="truncate text-[11px] font-bold tracking-wider whitespace-nowrap uppercase"
          style={{
            fontFamily: 'var(--theme-font-family)',
            color: 'var(--theme-sidebar-heading)',
          }}
        >
          {group.label}
        </span>
        <ChevronDown
          data-sidebar-heading
          className={`size-3.5 shrink-0 opacity-70 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          style={{ color: 'var(--theme-sidebar-heading)' }}
        />
      </button>

      {isOpen && (
        <div className="space-y-0.5 pt-0.5">
          {group.items.map((item) => {
            if (item.children && item.children.length > 0) {
              return (
                <StaffSubmenuItem
                  key={item.href || item.label}
                  item={item}
                  pathname={pathname}
                  search={search}
                  onItemClick={onItemClick}
                />
              );
            }

            const ItemIcon = item.icon;
            const isActive = isActivePath(pathname, item.href, search);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onItemClick}
                aria-current={isActive ? 'page' : undefined}
                className={`group focus-visible:ring-accent/40 flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-full px-3 py-1.5 font-medium transition-all outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
                style={{
                  fontFamily: 'var(--theme-font-family)',
                  fontSize: 'calc(var(--theme-base-font-size, 16px) * 0.875)',
                  ...(isActive ? { color: 'var(--color-accent)' } : {}),
                }}
              >
                {ItemIcon ? (
                  <ItemIcon
                    className={`size-4.5 shrink-0 transition-colors ${
                      isActive
                        ? 'text-accent'
                        : 'text-slate-500 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200'
                    }`}
                    style={isActive ? { color: 'var(--color-accent)' } : undefined}
                  />
                ) : null}
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
