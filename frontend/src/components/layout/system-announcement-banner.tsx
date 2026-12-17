'use client';

import { AlertTriangle, Megaphone, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';

export function SystemAnnouncementBanner() {
  const { config } = useSystemConfig();
  const [isDismissed, setIsDismissed] = useState(false);

  const bannerText = config.announcementBanner?.trim();
  const showAnnouncement = Boolean(config.announcementEnabled && bannerText);
  const showMaintenance = Boolean(config.maintenanceMode);

  // Check if current announcement text was dismissed in this session
  useEffect(() => {
    if (typeof window !== 'undefined' && bannerText) {
      const dismissed = sessionStorage.getItem('kstn_announcement_dismissed');
      setIsDismissed(dismissed === bannerText);
    }
  }, [bannerText]);

  const handleDismiss = () => {
    setIsDismissed(true);
    if (typeof window !== 'undefined' && bannerText) {
      sessionStorage.setItem('kstn_announcement_dismissed', bannerText);
    }
  };

  if (!showAnnouncement && !showMaintenance) {
    return null;
  }

  return (
    <aside
      aria-label="Thông báo hệ thống"
      className="relative z-20 flex flex-col transition-[padding-left] duration-200 lg:pl-(--sidebar-width)"
    >
      {/* Maintenance Mode Notice */}
      {showMaintenance && (
        <div className="flex items-center justify-center gap-2 border-b border-rose-300 bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            Chế độ bảo trì đang BẬT: Sinh viên hiện bị khóa truy cập hệ thống (cán bộ và quản trị
            viên vẫn thao tác bình thường).
          </span>
        </div>
      )}

      {/* Global Announcement Banner */}
      {showAnnouncement && !isDismissed && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-300/80 bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 px-4 py-2.5 text-xs font-medium text-white shadow-sm">
          <div className="mx-auto flex items-center gap-2.5 overflow-hidden">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/20 text-white backdrop-blur-xs">
              <Megaphone className="size-3.5" />
            </span>
            <span className="line-clamp-2 text-left sm:line-clamp-1">{bannerText}</span>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Đóng thông báo"
            className="grid size-6 shrink-0 place-items-center rounded-md text-white/80 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
