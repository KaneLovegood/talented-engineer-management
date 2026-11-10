'use client';

import { ArrowDown } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ScrollDownHintProps {
  isEditing?: boolean;
  targetId?: string;
}

export function ScrollDownHint({ targetId = 'program-side-sections' }: ScrollDownHintProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const checkScrollState = () => {
      const scrollY = window.scrollY;
      const windowHeight = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;

      // Chỉ hiển thị khi trang có nội dung phía dưới cần cuộn (> 80px) và người dùng chưa cuộn nhiều (scrollY < 80px)
      const hasMoreContent = documentHeight - (windowHeight + scrollY) > 80;
      const isNearTop = scrollY < 80;

      setIsVisible(hasMoreContent && isNearTop);
    };

    // Kiểm tra sau khi layout & data đã mount
    const timer1 = setTimeout(checkScrollState, 300);
    const timer2 = setTimeout(checkScrollState, 800);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      resizeObserver = new ResizeObserver(() => {
        checkScrollState();
      });
      resizeObserver.observe(document.body);
    }

    window.addEventListener('scroll', checkScrollState, { passive: true });
    window.addEventListener('resize', checkScrollState);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', checkScrollState);
      window.removeEventListener('resize', checkScrollState);
    };
  }, []);

  const handleScrollDown = () => {
    const targetElement = document.getElementById(targetId);
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollBy({ top: 400, behavior: 'smooth' });
    }
  };

  return (
    <div
      aria-hidden={!isVisible}
      className={`fixed inset-x-0 bottom-6 z-30 flex justify-center px-4 transition-all duration-300 ease-out sm:bottom-7 lg:pl-(--sidebar-width) ${
        isVisible
          ? 'pointer-events-auto visible translate-y-0 opacity-100'
          : 'pointer-events-none invisible translate-y-3 opacity-0'
      }`}
    >
      {/* Floating Assist Chip chuẩn mẫu: [ (↓) Xem thêm ] */}
      <button
        type="button"
        disabled={!isVisible}
        tabIndex={isVisible ? 0 : -1}
        onClick={handleScrollDown}
        title={isVisible ? 'Cuộn xuống để xem thêm' : undefined}
        aria-label="Cuộn xuống để xem thêm"
        className={`group inline-flex h-11 items-center gap-2.5 rounded-full border border-slate-200/90 bg-white/95 pr-5 pl-2 shadow-md backdrop-blur-xs transition-all duration-200 ${
          isVisible
            ? 'hover:bg-drive-bg pointer-events-auto cursor-pointer hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg active:translate-y-0 active:scale-95'
            : 'pointer-events-none cursor-default'
        }`}
      >
        {/* Vòng tròn xanh nhạt chứa icon mũi tên hướng xuống chuyển động nhịp nhàng */}
        <span className="bg-drive-blue-container text-drive-blue group-hover:bg-drive-blue-container-hover flex size-7.5 shrink-0 items-center justify-center rounded-full transition-colors">
          <ArrowDown className="text-drive-blue size-4 animate-bounce stroke-[2.2]" />
        </span>

        {/* Nhãn chữ "Xem thêm" màu xanh Google nổi bật */}
        <span className="text-drive-blue text-xs font-semibold tracking-tight sm:text-sm">
          Xem thêm
        </span>
      </button>
    </div>
  );
}
