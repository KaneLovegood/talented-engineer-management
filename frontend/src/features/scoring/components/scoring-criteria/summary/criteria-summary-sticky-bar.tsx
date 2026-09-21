'use client';

import { Award, Calculator, MoreHorizontal, ShieldAlert, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

function getCriterionMinScore(item: EvaluationCriterion): number {
  return (item.fallbackScore || 0) * (item.weight ?? 1);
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
      const weight = item.weight ?? 1;
      maxTotalScore += (item.maxScore || 0) * weight;
      minTotalScore += getCriterionMinScore(item);
      totalRulesCount += item.scoring?.groups?.length || 0;
      if (item.isMandatory) {
        mandatoryCount += 1;
        mandatoryList.push(item.name);
      }
    });

    return {
      mandatoryCount,
      mandatoryList,
      maxTotalScore: Math.round(maxTotalScore * 10_000) / 10_000,
      minTotalScore: Math.round(minTotalScore * 10_000) / 10_000,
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
              className="from-accent to-accent-strong shadow-accent relative flex size-14 items-center justify-center rounded-full bg-gradient-to-br text-white transition-transform duration-200 hover:scale-110 active:scale-95"
            >
              <MoreHorizontal aria-hidden="true" className="size-7" />
              {stats.mandatoryCount > 0 && (
                <span className="bg-danger absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full text-[10px] font-extrabold text-white shadow-xs">
                  {stats.mandatoryCount}
                </span>
              )}
            </button>

            {/* Hover Tooltip */}
            <div className="bg-fg pointer-events-none absolute right-0 bottom-full mb-2 hidden w-max rounded-md px-2.5 py-1 text-[11px] font-medium text-white shadow-md group-hover:block">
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
          className="animate-in zoom-in-75 fade-in border-accent/20 z-50 overflow-y-auto rounded-2xl border bg-white/95 p-5 shadow-lg backdrop-blur-md duration-200 ease-out"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="border-line flex items-start justify-between border-b pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="bg-accent/10 text-accent grid size-9 place-items-center rounded-xl">
                <Sparkles aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h3 className="text-accent text-base font-bold">Tóm tắt thông số tiêu chí</h3>
                <p className="text-fg-subtle text-[11px]">
                  Tổng hợp {stats.totalCriteria} tiêu chí ({stats.totalRulesCount} quy tắc)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="text-fg-subtle hover:bg-line hover:text-fg grid size-8 place-items-center rounded-full transition"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {/* Điểm tối đa */}
            <div className="border-accent/20 bg-accent-soft flex items-center justify-between rounded-xl border p-3.5">
              <div className="flex items-center gap-3">
                <span className="bg-accent/15 text-accent grid size-9 place-items-center rounded-lg">
                  <Award aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h4 className="text-accent text-xs font-semibold uppercase">Điểm tối đa</h4>
                  <p className="text-fg-subtle text-[11px]">Tổng tối đa từ các tiêu chí</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-accent text-2xl font-black">{stats.maxTotalScore}</span>
                <span className="text-accent ml-1 text-xs font-semibold">điểm</span>
              </div>
            </div>

            {/* Điểm tối thiểu */}
            <div className="border-ok/20 bg-ok-soft/70 flex items-center justify-between rounded-xl border p-3.5">
              <div className="flex items-center gap-3">
                <span className="bg-ok/15 text-ok grid size-9 place-items-center rounded-lg">
                  <Calculator aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h4 className="text-ok text-xs font-semibold uppercase">
                    Điểm tối thiểu đạt được
                  </h4>
                  <p className="text-fg-subtle text-[11px]">Mức ít nhất của 1 tiêu chí đạt chuẩn</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-ok text-2xl font-black">{stats.minTotalScore}</span>
                <span className="text-ok ml-1 text-xs font-semibold">điểm</span>
              </div>
            </div>

            {/* Tiêu chí bắt buộc */}
            <div className="border-danger/25 bg-danger-soft/40 rounded-xl border p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="bg-danger/15 text-danger grid size-9 place-items-center rounded-lg">
                    <ShieldAlert aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <h4 className="text-danger text-xs font-semibold uppercase">
                      Tiêu chí bắt buộc ({stats.mandatoryCount})
                    </h4>
                    <p className="text-danger text-[11px]">Loại nếu không đạt chuẩn tối thiểu</p>
                  </div>
                </div>
              </div>
              {stats.mandatoryList.length > 0 && (
                <ul className="border-danger/20 text-fg divide-danger/15 mt-2.5 max-h-36 divide-y overflow-y-auto rounded-lg border bg-white/80 text-xs">
                  {stats.mandatoryList.map((name, idx) => (
                    <li key={idx} className="flex items-center gap-2 px-3 py-1.5 font-medium">
                      <span className="bg-danger size-1.5 shrink-0 rounded-full" />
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
              className="bg-accent hover:bg-accent-strong h-9 rounded-lg px-4 text-xs font-semibold text-white transition"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </>
  );
}
