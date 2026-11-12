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
            className={`focus-visible:ring-accent/40 flex h-8 w-12 cursor-pointer items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 ${
              isActive
                ? 'bg-accent-soft text-accent-strong dark:bg-accent/20 dark:text-accent-soft font-semibold'
                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
            }`}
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
      className={`group focus-visible:ring-accent/40 flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 ${
        isActive
          ? 'bg-accent-soft text-accent-strong dark:bg-accent/20 dark:text-accent-soft font-semibold'
          : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
      }`}
    >
      <Icon
        className={`size-5 shrink-0 transition-colors ${
          isActive
            ? 'text-accent-strong dark:text-accent-soft'
            : 'text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-white'
        }`}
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
        className={`group focus-visible:ring-accent/40 flex h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 ${
          isChildActive
            ? 'text-accent dark:text-accent-soft font-semibold'
            : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          {ItemIcon ? (
            <ItemIcon
              className={`size-5 shrink-0 transition-colors ${
                isChildActive
                  ? 'text-accent dark:text-accent-soft'
                  : 'text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-white'
              }`}
            />
          ) : null}
          <span className="truncate">{item.label}</span>
        </div>
        <ChevronDown
          className={`size-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-slate-600 dark:text-slate-300' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="ml-5 space-y-0.5 border-l border-slate-200/80 pl-2.5 dark:border-slate-800">
          {item.children?.map((child) => {
            const ChildIcon = child.icon;
            const isActive = isActivePath(pathname, child.href, search);
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={onItemClick}
                aria-current={isActive ? 'page' : undefined}
                className={`group focus-visible:ring-accent/40 flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-accent-soft text-accent-strong dark:bg-accent/20 dark:text-accent-soft font-semibold'
                    : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                {ChildIcon ? (
                  <ChildIcon
                    className={`size-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-accent-strong dark:text-accent-soft'
                        : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                    }`}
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
  const GroupIcon = group.icon;
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={onToggle}
        className="text-accent focus-visible:ring-accent/40 dark:text-accent-soft flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-1.5 text-left text-[13px] font-bold tracking-wider uppercase transition-colors outline-none hover:bg-slate-200/50 focus-visible:ring-2 dark:hover:bg-slate-800"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <GroupIcon className="text-accent dark:text-accent-soft size-4 shrink-0" />
          <span className="whitespace-nowrap">{group.label}</span>
        </div>
        <ChevronDown
          className={`size-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-slate-600 dark:text-slate-300' : ''
          }`}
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
                className={`group focus-visible:ring-accent/40 flex h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-accent-soft text-accent-strong dark:bg-accent/20 dark:text-accent-soft font-semibold'
                    : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                {ItemIcon ? (
                  <ItemIcon
                    className={`size-5 shrink-0 transition-colors ${
                      isActive
                        ? 'text-accent-strong dark:text-accent-soft'
                        : 'text-slate-500 group-hover:text-slate-800 dark:text-slate-400 dark:group-hover:text-white'
                    }`}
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
