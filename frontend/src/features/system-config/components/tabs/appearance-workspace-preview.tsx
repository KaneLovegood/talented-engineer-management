'use client';

import {
  ArrowRight,
  Bell,
  CalendarDays,
  CircleUserRound,
  FolderOpen,
  GraduationCap,
  House,
  Menu,
  Monitor,
  Plus,
  Settings,
  Smartphone,
} from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { appearanceThemeToCssVariables } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';

const PROGRAMS = ['Kỹ thuật phần mềm', 'Khoa học máy tính', 'Khoa học dữ liệu'];
const NAVIGATION = [
  { id: 'home', icon: House },
  { id: 'programs', icon: GraduationCap },
  { id: 'files', icon: FolderOpen },
  { id: 'calendar', icon: CalendarDays },
  { id: 'settings', icon: Settings },
];
const DEVICES = [
  { id: 'desktop', icon: Monitor, label: 'Xem trên máy tính' },
  { id: 'mobile', icon: Smartphone, label: 'Xem trên điện thoại' },
] as const;

export function AppearanceWorkspacePreview({
  theme,
  previewFont,
}: {
  theme: AppearanceTheme;
  previewFont: string;
}) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const mobile = device === 'mobile';
  const previewStyles = appearanceThemeToCssVariables({ ...theme, fontFamily: previewFont });

  return (
    <figure className="bg-surface-2/65 @container/preview flex min-w-0 flex-col gap-5 rounded-2xl p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-fg text-base font-semibold">Xem trước</span>
        <div
          role="group"
          aria-label="Thiết bị xem trước"
          className="bg-surface border-line/70 inline-flex rounded-full border p-0.5"
        >
          {DEVICES.map(({ id, icon: Icon, label }) => (
            <Button
              key={id}
              type="button"
              variant="drive-ghost"
              shape="pill"
              size="icon"
              title={label}
              aria-label={label}
              aria-pressed={device === id}
              onClick={() => setDevice(id)}
              className={cn(
                'h-9 w-11',
                device === id ? 'bg-accent-soft text-accent hover:bg-accent-soft' : 'text-fg-muted',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </Button>
          ))}
        </div>
      </figcaption>

      <div
        className="flex flex-1 flex-col justify-center gap-5"
        style={{ ...previewStyles, fontFamily: 'var(--theme-font-family)' }}
      >
        <div
          aria-hidden="true"
          className={cn(
            'mx-auto w-full overflow-hidden rounded-2xl border p-2 shadow-sm',
            mobile && 'max-w-[18rem]',
          )}
          style={{ background: theme.sidebarBackground, borderColor: theme.border }}
        >
          <div
            className="flex items-center gap-2.5 px-2 pt-1 pb-3"
            style={{ color: theme.sidebarText }}
          >
            <Menu className="size-4" />
            <Image src="/iuh.svg" alt="" width={18} height={21} className="shrink-0" />
            <span
              className="flex-1 truncate text-xs font-semibold"
              style={{ color: theme.sidebarHeading }}
            >
              <span className="@max-[14rem]/preview:hidden">Kỹ sư Tài năng</span>
              <span className="hidden @max-[14rem]/preview:inline">IUH</span>
            </span>
            <Bell className="size-4" />
            <CircleUserRound className="size-5" />
          </div>

          <div className={cn('flex gap-2', mobile && 'flex-col-reverse')}>
            <div
              className={cn(
                'flex shrink-0 items-center gap-2',
                mobile ? 'justify-around' : 'flex-col pt-1 @max-[22rem]/preview:hidden',
              )}
              style={{ color: theme.sidebarText }}
            >
              {NAVIGATION.map(({ id, icon: Icon }) => (
                <span
                  key={id}
                  className="grid size-8 place-items-center rounded-full"
                  style={
                    id === 'programs'
                      ? {
                          color: theme.sidebarActiveText,
                          background: theme.sidebarActiveBackground,
                        }
                      : undefined
                  }
                >
                  <Icon className="size-4" />
                </span>
              ))}
            </div>

            <div
              className="min-w-0 flex-1 space-y-4 rounded-xl p-3 @min-[26rem]/preview:p-4"
              style={{ background: theme.background, color: theme.text }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold" style={{ color: theme.headingColor }}>
                  Chương trình
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    background: theme.buttonBackground,
                    color: theme.primaryForeground,
                    borderColor: theme.buttonBorder,
                  }}
                >
                  <Plus className="size-3.5" />
                  Tạo mới
                </span>
              </div>
              <div
                className="overflow-hidden rounded-lg border text-xs"
                style={{ background: theme.surface, borderColor: theme.border }}
              >
                <div
                  className="flex justify-between gap-2 px-3 py-2.5 font-semibold"
                  style={{ background: theme.tableHeader, color: theme.tableHeaderText }}
                >
                  <span>Tên chương trình</span>
                  <span>Khóa</span>
                </div>
                {PROGRAMS.map((name, index) => (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-2 border-t px-3 py-3"
                    style={{
                      borderColor: theme.border,
                      background: index === 1 ? theme.tableRowHover : undefined,
                    }}
                  >
                    <span className="min-w-0">{name}</span>
                    <span style={{ color: theme.textMuted }}>K21</span>
                  </div>
                ))}
              </div>
              <span
                className="flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: theme.linkColor }}
              >
                Xem tất cả <ArrowRight className="size-3.5" />
              </span>
            </div>
          </div>
        </div>

        <div className="border-line/70 flex items-center gap-4 border-t pt-4">
          <span
            className="text-accent text-4xl leading-none font-medium tracking-tight"
            aria-hidden="true"
          >
            Aa
          </span>
          <div className="min-w-0">
            <p className="text-fg text-sm font-semibold wrap-anywhere" aria-live="polite">
              {previewFont} · {theme.baseFontSize} px
            </p>
            <p className="text-fg-muted mt-1 text-xs tracking-wide wrap-anywhere">
              Ă Â Đ Ê Ô Ơ Ư · 0123456789
            </p>
          </div>
        </div>
      </div>
    </figure>
  );
}
