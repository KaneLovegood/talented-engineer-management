'use client';

export function DropIndicator({ position = 'top' }: { position?: 'top' | 'bottom' }) {
  return (
    <div className="pointer-events-none relative z-30 h-0 w-full select-none">
      <div
        className={`absolute inset-x-0 flex items-center transition-all duration-150 ${
          position === 'top' ? '-top-[7px]' : 'top-[7px]'
        }`}
      >
        <div className="bg-accent z-10 size-2.5 shrink-0 rounded-full shadow-xs" />
        <div className="bg-accent -ml-0.5 h-[2.5px] w-full rounded-full shadow-xs" />
      </div>
    </div>
  );
}
