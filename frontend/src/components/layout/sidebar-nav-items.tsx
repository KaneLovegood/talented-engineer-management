'use client';

import { ChevronDown, ChevronUp, House, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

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

export function isActivePath(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname.startsWith(href);
}

export function StudentNavItem({
  item,
  pathname,
  isSidebarExpanded,
  onClick,
}: {
  item: NavigationItem;
  pathname: string;
  isSidebarExpanded?: boolean;
  onClick?: () => void;
}) {
  const isActive = isActivePath(pathname, item.href);
  const Icon = item.icon || House;

  if (isSidebarExpanded === false) {
    return (
      <div className="group relative flex justify-center py-1">
        <Link
          href={item.href}
          title={item.label}
          aria-current={isActive ? 'page' : undefined}
          className={`focus-visible:ring-accent/40 grid size-10 cursor-pointer place-items-center rounded-lg border transition-all duration-150 outline-none focus-visible:ring-2 ${
            isActive
              ? 'border-accent-line bg-accent-soft/40 text-accent font-semibold shadow-xs'
              : 'text-fg-subtle hover:bg-surface-2 hover:text-accent border-transparent'
          }`}
        >
          <Icon className="size-[18px]" />
        </Link>
        <div className="pointer-events-none absolute top-1/2 left-full z-50 hidden -translate-y-1/2 pl-2 group-hover:flex">
          <div className="bg-fg rounded-md px-2.5 py-1 text-xs whitespace-nowrap text-white shadow-md">
            {item.label}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`focus-visible:ring-accent/40 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all outline-none focus-visible:ring-2 ${
        isActive
          ? 'border-accent-line bg-accent-soft/40 text-accent border font-semibold shadow-2xs'
          : 'text-fg-muted hover:bg-surface-2 hover:text-accent border border-transparent'
      }`}
    >
      <Icon className={`size-[18px] shrink-0 ${isActive ? 'text-accent' : 'text-fg-subtle'}`} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function StaffSubmenuItem({
  item,
  pathname,
  onItemClick,
}: {
  item: NavigationItem;
  pathname: string;
  onItemClick?: () => void;
}) {
  const isChildActive = (item.children ?? []).some((child) => isActivePath(pathname, child.href));
  const [isOpen, setIsOpen] = useState(isChildActive);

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
        className={`focus-visible:ring-accent/40 flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-1.5 text-[13px] font-medium transition-all outline-none focus-visible:ring-2 ${
          isChildActive
            ? 'text-accent font-semibold'
            : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
        }`}
      >
        <span className="truncate">{item.label}</span>
        {isOpen ? (
          <ChevronUp className="size-3.5 shrink-0 opacity-70" />
        ) : (
          <ChevronDown className="size-3.5 shrink-0 opacity-70" />
        )}
      </button>

      {isOpen && (
        <div className="border-border/40 ml-3.5 flex flex-col gap-0.5 border-l-2 pt-0.5 pr-0.5 pl-3">
          {item.children?.map((child) => {
            const isActive = isActivePath(pathname, child.href);
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={onItemClick}
                aria-current={isActive ? 'page' : undefined}
                className={`focus-visible:ring-accent/40 flex w-full cursor-pointer items-center rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-all outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-surface-3/80 text-accent font-semibold shadow-2xs'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
                }`}
              >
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
  onItemClick,
}: {
  group: NavigationGroup;
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
  onItemClick?: () => void;
}) {
  const GroupIcon = group.icon;
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={onToggle}
        className="text-accent hover:bg-surface-2 focus-visible:ring-accent/40 flex w-full cursor-pointer items-center justify-between rounded px-1.5 py-1.5 text-left text-[11px] font-semibold tracking-[0.03em] uppercase transition-colors outline-none focus-visible:ring-2"
      >
        <div className="flex min-w-0 items-center gap-2">
          <GroupIcon className="text-accent size-4 shrink-0" />
          <span className="truncate">{group.label}</span>
        </div>
        {isOpen ? (
          <ChevronUp className="text-accent size-3.5 shrink-0" />
        ) : (
          <ChevronDown className="text-fg-subtle size-3.5 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="flex flex-col gap-0.5 pt-0.5 pr-0.5 pl-6">
          {group.items.map((item) => {
            if (item.children && item.children.length > 0) {
              return (
                <StaffSubmenuItem
                  key={item.href || item.label}
                  item={item}
                  pathname={pathname}
                  onItemClick={onItemClick}
                />
              );
            }

            const isActive = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onItemClick}
                aria-current={isActive ? 'page' : undefined}
                className={`focus-visible:ring-accent/40 flex w-full cursor-pointer items-center rounded-md px-3 py-1.5 text-[13px] font-medium transition-all outline-none focus-visible:ring-2 ${
                  isActive
                    ? 'bg-surface-3/80 text-accent font-semibold shadow-2xs'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
                }`}
              >
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
