'use client';

import { type ClipboardEvent, type CSSProperties, useEffect, useRef } from 'react';

interface RichEditableBlockProps {
  html: string;
  onChange: (newHtml: string) => void;
  className?: string;
  style?: CSSProperties;
  placeholder?: string;
  as?: 'div' | 'p' | 'span' | 'h1' | 'h2';
}

/**
 * Component RichEditableBlock: Hỗ trợ gõ trực tiếp và bôi đen từng chữ để định dạng (B, I, U, Size).
 * Tắt hoàn toàn kiểm tra chính tả để mặt giấy luôn sạch bong, không có vệt đỏ ziczac.
 */
export function RichEditableBlock({
  html,
  onChange,
  className = '',
  style,
  placeholder,
  as: Component = 'div',
}: RichEditableBlockProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (ref.current && !isFocusedRef.current) {
      const currentInner = ref.current.innerHTML;
      const targetHtml = html ?? '';
      if (currentInner !== targetHtml) {
        ref.current.innerHTML = targetHtml;
      }
    }
  }, [html]);

  const handleInput = () => {
    if (ref.current) {
      onChange(ref.current.innerHTML);
    }
  };

  const handlePaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  };

  return (
    <Component
      ref={ref as any}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      onFocus={() => {
        isFocusedRef.current = true;
      }}
      onBlur={() => {
        isFocusedRef.current = false;
        if (ref.current) {
          onChange(ref.current.innerHTML);
        }
      }}
      onInput={handleInput}
      onPaste={handlePaste}
      data-placeholder={placeholder}
      className={`focus:ring-accent/40 -mx-1 min-h-[1.25em] rounded px-1 transition-all outline-none focus:bg-blue-50/30 focus:ring-1 ${className}`}
      style={style}
    />
  );
}
