'use client';

import type { ApplicationStep } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';

export const STEP_LABELS = [
  'Xác nhận thông tin',
  'Chọn thành tích',
  'Kế hoạch học tập',
  'Kiểm tra và nộp',
];

export const SHORT_STEP_LABELS = ['Thông tin', 'Thành tích', 'Kế hoạch', 'Kiểm tra'];

export const STEP_ID_BY_NUMBER: Record<ApplicationStep, string> = {
  1: 'personal-info',
  2: 'achievements',
  3: 'study-plan',
  4: 'review-submit',
};

export const STEP_NUMBER_BY_ID: Record<string, ApplicationStep> = {
  'personal-info': 1,
  achievements: 2,
  'study-plan': 3,
  'review-submit': 4,
};

export const STEP_LABEL_BY_ID: Record<string, string> = {
  'personal-info': 'Xác nhận thông tin',
  achievements: 'Chọn thành tích',
  'study-plan': 'Kế hoạch học tập',
  'review-submit': 'Kiểm tra và nộp',
};

/** Đưa người dùng về đầu trang mỗi khi chuyển bước để không bị kẹt ở cuối trang. */
export const scrollToStepperTop = () => {
  const main = document.querySelector('[data-application-stepper]')?.closest('main');
  const content = main?.querySelector<HTMLElement>(':scope > [data-application-scroll]');
  const scrollTarget = [content, main].find(
    (element) => element && window.getComputedStyle(element).overflowY === 'auto',
  );

  (scrollTarget ?? window).scrollTo({ top: 0, behavior: 'smooth' });
};
