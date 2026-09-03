'use client';

import { Info } from 'lucide-react';
import * as React from 'react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

export interface InfoTooltipProps {
  description: string;
}

export function InfoTooltip({ description }: InfoTooltipProps) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ left: 8, top: 8 });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) {
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 288;
    const tooltipHeight = 112;
    const gutter = 8;
    const left = Math.min(Math.max(gutter, rect.left), window.innerWidth - tooltipWidth - gutter);
    const top =
      rect.bottom + gutter + tooltipHeight > window.innerHeight
        ? Math.max(gutter, rect.top - tooltipHeight - gutter)
        : rect.bottom + gutter;

    setPosition({ left, top });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  return (
    <>
      <span
        ref={triggerRef}
        tabIndex={0}
        role="img"
        aria-label={`Giải thích: ${description}`}
        aria-describedby={isOpen ? tooltipId : undefined}
        onBlur={() => setIsOpen(false)}
        onFocus={() => {
          updatePosition();
          setIsOpen(true);
        }}
        onPointerEnter={() => {
          updatePosition();
          setIsOpen(true);
        }}
        onPointerLeave={() => setIsOpen(false)}
        className="inline-flex shrink-0 items-center rounded-full text-[#4f5665] outline-none hover:text-[#002b6b] focus-visible:ring-2 focus-visible:ring-[#395ca5]/35"
      >
        <Info aria-hidden="true" className="block size-4" />
      </span>
      {isOpen && typeof document !== 'undefined'
        ? createPortal(
            <span
              id={tooltipId}
              role="tooltip"
              style={{ left: position.left, top: position.top }}
              className="pointer-events-none fixed z-[100] w-72 rounded-lg bg-[#1f2937] px-3 py-2 text-left text-xs leading-5 font-normal tracking-normal text-white normal-case shadow-lg"
            >
              {description}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}

export interface FormFieldProps {
  label?: React.ReactNode;
  required?: boolean;
  explanation?: string;
  helper?: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}

export function FormField({
  label,
  required,
  explanation,
  helper,
  error,
  children,
  className,
  htmlFor,
}: FormFieldProps) {
  return (
    <div className={cn('block', className)}>
      {label ? (
        <label
          htmlFor={htmlFor}
          className="mb-1.5 flex min-h-4 items-center gap-1.5 text-[12px] font-semibold tracking-[0.04em] text-[#434651] uppercase"
        >
          <span>{label}</span>
          {required ? <span className="text-[#ba1a1a]">*</span> : null}
          {explanation ? <InfoTooltip description={explanation} /> : null}
        </label>
      ) : null}
      {children}
      {helper && !error ? (
        <span className="mt-1.5 block text-xs leading-4 text-[#747782]">{helper}</span>
      ) : null}
      {error ? (
        <span role="alert" className="mt-1.5 block text-xs font-medium text-[#ba1a1a]">
          {error}
        </span>
      ) : null}
    </div>
  );
}

// Alias for backwards compatibility with scoring criterion-form
export { FormField as Field };
