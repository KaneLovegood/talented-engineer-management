import type { Metadata } from 'next';
import { Suspense } from 'react';

import { FullCalendarView } from '@/features/calendar/components/full-calendar-view';

export const metadata: Metadata = {
  title: 'Lịch | KSTN IUH',
  description: 'Lịch làm việc, mốc đợt xét tuyển KSTN và hạn nhiệm vụ',
};

export default function CalendarPage() {
  return (
    <Suspense fallback={null}>
      <FullCalendarView />
    </Suspense>
  );
}
