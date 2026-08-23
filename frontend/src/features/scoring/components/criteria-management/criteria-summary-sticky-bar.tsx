'use client';

import { Award, Calculator, MoreHorizontal, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

function getCriterionMinScore(item: EvaluationCriterion): number {
  const scores: number[] = [];

  if (Array.isArray(item.rules) && item.rules.length > 0) {
    item.rules.forEach((rule) => {
      if (typeof rule.convertedScore === 'number' && !Number.isNaN(rule.convertedScore)) {
        scores.push(rule.convertedScore);
      }
    });
  }

  if (item.gpaConfig && typeof item.gpaConfig.baseScore === 'number') {
    scores.push(item.gpaConfig.baseScore);
  }

  if (item.creditConfig && typeof item.creditConfig.baseBonusScore === 'number') {
    scores.push(item.creditConfig.baseBonusScore);
  }

  if (
    item.professionalTrainingConfig &&
    typeof item.professionalTrainingConfig.baseBonusScore === 'number'
  ) {
    scores.push(item.professionalTrainingConfig.baseBonusScore);
  }

  if (typeof item.fallbackScore === 'number' && item.fallbackScore > 0) {
    scores.push(item.fallbackScore);
  }

  if (scores.length > 0) {
    return Math.min(...scores);
  }

  return item.fallbackScore || 0;
}

export function CriteriaSummaryStickyBar({ criteria }: { criteria: EvaluationCriterion[] }) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Floating bubble position
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; initialX: number; initialY: number }>({
    initialX: 0,
    initialY: 0,
    startX: 0,
    startY: 0,
  });

  const stats = useMemo(() => {
    let maxTotalScore = 0;
    let minTotalScore = 0;
    let mandatoryCount = 0;
    let totalRulesCount = 0;
    const mandatoryList: string[] = [];

    criteria.forEach((item) => {
      maxTotalScore += item.maxScore || 0;
      minTotalScore += getCriterionMinScore(item);
      totalRulesCount += item.rules?.length || 0;
      if (item.isMandatory) {
        mandatoryCount += 1;
        mandatoryList.push(item.name);
      }
    });

    return {
      mandatoryCount,
      mandatoryList,
      maxTotalScore,
      minTotalScore,
      totalCriteria: criteria.length,
      totalRulesCount,
    };
  }, [criteria]);

  useEffect(() => {
    if (typeof window !== 'undefined' && !bubblePos) {
      setBubblePos({
        x: window.innerWidth - 80,
        y: window.innerHeight - 140,
      });
    }
  }, [bubblePos]);

  const startDrag = (clientX: number, clientY: number) => {
    setIsDragging(false);
    dragRef.current = {
      initialX: bubblePos?.x ?? window.innerWidth - 80,
      initialY: bubblePos?.y ?? window.innerHeight - 140,
      startX: clientX,
      startY: clientY,
    };
  };

  const onDragMove = useCallback((clientX: number, clientY: number) => {
    const dx = clientX - dragRef.current.startX;
    const dy = clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      setIsDragging(true);
    }
    const newX = Math.max(16, Math.min(window.innerWidth - 72, dragRef.current.initialX + dx));
    const newY = Math.max(16, Math.min(window.innerHeight - 72, dragRef.current.initialY + dy));
    setBubblePos({ x: newX, y: newY });
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    startDrag(e.clientX, e.clientY);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      onDragMove(moveEvent.clientX, moveEvent.clientY);
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      startDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      onDragMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleBubbleClick = () => {
    if (!isDragging) {
      setIsModalOpen((prev) => !prev);
    }
  };

  const popoverStyle = useMemo(() => {
    if (!bubblePos || typeof window === 'undefined') {
      return {};
    }

    // On mobile viewports, dock cleanly above the bottom navigation
    if (window.innerWidth < 640) {
      return {
        bottom: '84px',
        left: '16px',
        maxHeight: 'calc(100vh - 120px)',
        position: 'fixed' as const,
        right: '16px',
        width: 'calc(100vw - 32px)',
        zIndex: 50,
      };
    }

    const popoverWidth = Math.min(420, window.innerWidth - 32);
    const isRightHalf = bubblePos.x > window.innerWidth / 2;
    const isBottomHalf = bubblePos.y > window.innerHeight / 2;

    let left: number | undefined;
    let top: number | undefined;
    let right: number | undefined;
    let bottom: number | undefined;

    if (isRightHalf) {
      const targetLeft = bubblePos.x - popoverWidth - 12;
      if (targetLeft >= 16) {
        left = targetLeft;
      } else {
        right = Math.max(16, window.innerWidth - bubblePos.x + 8);
      }
    } else {
      const targetLeft = bubblePos.x + 68;
      if (targetLeft + popoverWidth <= window.innerWidth - 16) {
        left = targetLeft;
      } else {
        left = Math.max(16, bubblePos.x);
      }
    }

    if (isBottomHalf) {
      bottom = Math.max(16, window.innerHeight - bubblePos.y - 56);
    } else {
      top = Math.max(16, bubblePos.y);
    }

    const transformOrigin = `${isBottomHalf ? 'bottom' : 'top'} ${isRightHalf ? 'right' : 'left'}`;

    return {
      bottom: bottom !== undefined ? `${bottom}px` : undefined,
      left: left !== undefined ? `${left}px` : undefined,
      maxHeight: 'calc(100vh - 40px)',
      position: 'fixed' as const,
      right: right !== undefined ? `${right}px` : undefined,
      top: top !== undefined ? `${top}px` : undefined,
      transformOrigin,
      width: `${popoverWidth}px`,
    };
  }, [bubblePos]);

  if (criteria.length === 0) {
    return null;
  }

  return (
    <>
      {/* Floating 3-Dot Draggable Bubble */}
      {bubblePos && (
        <div
          style={{
            left: `${bubblePos.x}px`,
            top: `${bubblePos.y}px`,
          }}
          className="fixed z-50 cursor-grab select-none active:cursor-grabbing"
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
        >
          <div className="group relative">
            <button
              type="button"
              onClick={handleBubbleClick}
              aria-label="Xem tóm tắt thông số bộ tiêu chí"
              title="Kéo di chuyển hoặc nhấp để xem tóm tắt thông số tiêu chí"
              className="relative flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-[#002b6b] to-[#1a428a] text-white shadow-[0_10px_25px_rgba(0,43,107,0.35)] transition-transform duration-200 hover:scale-110 active:scale-95"
            >
              <MoreHorizontal aria-hidden="true" className="size-7" />
              {stats.mandatoryCount > 0 && (
                <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-[#ba1a1a] text-[10px] font-extrabold text-white shadow-xs">
                  {stats.mandatoryCount}
                </span>
              )}
            </button>

            {/* Hover Tooltip */}
            <div className="pointer-events-none absolute right-0 bottom-full mb-2 hidden w-max rounded-md bg-[#191c1e] px-2.5 py-1 text-[11px] font-medium text-white shadow-md group-hover:block">
              Nhấp xem Tóm tắt / Kéo di chuyển
            </div>
          </div>
        </div>
      )}

      {/* Backdrop overlay when modal/popover is open */}
      {isModalOpen && (
        <div
          className="animate-in fade-in fixed inset-0 z-50 bg-black/25 backdrop-blur-xs duration-200"
          onClick={() => setIsModalOpen(false)}
        />
      )}

      {/* Summary Popover Card emerging directly from the bubble position */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={popoverStyle}
          className="animate-in zoom-in-75 fade-in z-50 overflow-y-auto rounded-2xl border border-[#002b6b]/20 bg-white/95 p-5 shadow-[0_20px_50px_rgba(0,43,107,0.25)] backdrop-blur-md duration-200 ease-out"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between border-b border-[#e0e3e6] pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-[#002b6b]/10 text-[#002b6b]">
                <Sparkles aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-[#002b6b]">Tóm tắt thông số tiêu chí</h3>
                <p className="text-[11px] text-[#5d5f68]">
                  Tổng hợp {stats.totalCriteria} tiêu chí ({stats.totalRulesCount} quy tắc)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="grid size-8 place-items-center rounded-full text-[#5d5f68] transition hover:bg-[#e0e3e6] hover:text-[#191c1e]"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {/* Điểm tối đa */}
            <div className="flex items-center justify-between rounded-xl border border-[#395ca5]/20 bg-[#f4f7ff] p-3.5">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-[#395ca5]/15 text-[#002b6b]">
                  <Award aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-[#395ca5] uppercase">Điểm tối đa</h4>
                  <p className="text-[11px] text-[#5d5f68]">Tổng tối đa từ các tiêu chí</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-[#002b6b]">{stats.maxTotalScore}</span>
                <span className="ml-1 text-xs font-semibold text-[#395ca5]">điểm</span>
              </div>
            </div>

            {/* Điểm tối thiểu */}
            <div className="flex items-center justify-between rounded-xl border border-[#0b6b3e]/20 bg-[#e4f4e8]/70 p-3.5">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-[#0b6b3e]/15 text-[#0b6b3e]">
                  <Calculator aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h4 className="text-xs font-semibold text-[#0b6b3e] uppercase">
                    Điểm tối thiểu đạt được
                  </h4>
                  <p className="text-[11px] text-[#5d5f68]">Mức ít nhất của 1 tiêu chí đạt chuẩn</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-[#0b6b3e]">{stats.minTotalScore}</span>
                <span className="ml-1 text-xs font-semibold text-[#0b6b3e]">điểm</span>
              </div>
            </div>

            {/* Tiêu chí bắt buộc */}
            <div className="rounded-xl border border-[#ba1a1a]/25 bg-[#ffdad6]/40 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-[#ba1a1a]/15 text-[#ba1a1a]">
                    <ShieldAlert aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <h4 className="text-xs font-semibold text-[#93000a] uppercase">
                      Tiêu chí bắt buộc ({stats.mandatoryCount})
                    </h4>
                    <p className="text-[11px] text-[#93000a]">Loại nếu không đạt chuẩn tối thiểu</p>
                  </div>
                </div>
              </div>
              {stats.mandatoryList.length > 0 && (
                <ul className="mt-2.5 max-h-36 divide-y divide-[#ba1a1a]/15 overflow-y-auto rounded-lg border border-[#ba1a1a]/20 bg-white/80 text-xs text-[#191c1e]">
                  {stats.mandatoryList.map((name, idx) => (
                    <li key={idx} className="flex items-center gap-2 px-3 py-1.5 font-medium">
                      <span className="size-1.5 shrink-0 rounded-full bg-[#ba1a1a]" />
                      <span className="truncate">{name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="h-9 rounded-lg bg-[#002b6b] px-4 text-xs font-semibold text-white transition hover:bg-[#1a428a]"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </>
  );
}
