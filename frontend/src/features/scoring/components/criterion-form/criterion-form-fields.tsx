"use client";

import { Info } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

export function Field({
  children,
  explanation,
  helper,
  label,
}: {
  children: React.ReactNode;
  explanation: string;
  helper?: string;
  label: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex min-h-4 items-center gap-1.5">
        <span className="text-[12px] leading-4 font-semibold tracking-[0.04em] text-[#434651]">
          {label}
        </span>
        <InfoTooltip description={explanation} />
      </span>
      {children}
      {helper ? (
        <span className="mt-1.5 block text-xs leading-4 text-[#62656f]">{helper}</span>
      ) : null}
    </label>
  );
}

function InfoTooltip({ description }: { description: string }) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ left: 8, top: 8 });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) {return;}

    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 288;
    const tooltipHeight = 112;
    const gutter = 8;
    const left = Math.min(
      Math.max(gutter, rect.left),
      window.innerWidth - tooltipWidth - gutter,
    );
    const top = rect.bottom + gutter + tooltipHeight > window.innerHeight
      ? Math.max(gutter, rect.top - tooltipHeight - gutter)
      : rect.bottom + gutter;

    setPosition({ left, top });
  }, []);

  useEffect(() => {
    if (!isOpen) {return;}

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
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
      {isOpen && typeof document !== "undefined"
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

export function NumberInput({
  id,
  onChange,
  placeholder,
  step,
  value,
}: {
  id?: string;
  onChange: (value: number) => void;
  placeholder?: string;
  step?: string;
  value: number | undefined;
}) {
  return (
    <input
      id={id}
      type="number"
      step={step ?? "any"}
      value={value !== undefined && Number.isFinite(value) ? value : ""}
      onChange={(event) =>
        onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))
      }
      placeholder={placeholder}
      className={fieldClass}
    />
  );
}

export function WeightField({
  onChange,
  value,
}: {
  onChange: (weight: number) => void;
  value: number;
}) {
  return (
    <Field
      label={<>TRỌNG SỐ <span className="font-normal tracking-normal normal-case">(Tuỳ chọn)</span></>}
      explanation="Là đơn vị thể hiện độ quan trọng của tiêu chí và sẽ nhân với điểm quy đổi. Để trống, hệ thống dùng trọng số 1."
      helper="Tổng điểm quy đổi x trọng số = ĐIỂM CUỐI CÙNG CỦA TIÊU CHÍ NÀY."
    >
      <NumberInput
        id="criterion-weight"
        value={value}
        onChange={onChange}
        placeholder="Để trống: 1"
        step="0.1"
      />
    </Field>
  );
}
