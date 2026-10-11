'use client';

export function DropIndicator({ position = 'top' }: { position?: 'top' | 'bottom' }) {
  return (
    <div className="pointer-events-none relative z-30 h-0 w-full select-none">
      <div
        className={`absolute inset-x-0 flex items-center transition-all duration-150 ${
          position === 'top' ? '-top-[5px]' : 'top-[11px]'
        }`}
      >
        <div className="z-10 size-2.5 shrink-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3)] ring-1 ring-slate-500/80" />
        <div className="-ml-0.5 h-[2.5px] w-full rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3)] ring-1 ring-slate-500/80" />
      </div>
    </div>
  );
}
