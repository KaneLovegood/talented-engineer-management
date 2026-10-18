'use client';

import React from 'react';

import { cn } from '@/lib/utils';

interface MarkdownViewerProps {
  content: string;
  className?: string;
}

export function MarkdownViewer({ content, className }: MarkdownViewerProps) {
  if (!content) {
    return <p className="text-xs text-slate-400 italic">Chưa có nội dung hướng dẫn.</p>;
  }

  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let currentList: string[] = [];

  const flushList = (key: string | number) => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`ul-${key}`} className="my-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
          {currentList.map((item, idx) => (
            <li key={idx} dangerouslySetInnerHTML={{ __html: formatInline(item) }} />
          ))}
        </ul>,
      );
      currentList = [];
    }
  };

  const formatInline = (text: string): string => {
    // Escape HTML tags to prevent XSS
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Bold: **text**
    return escaped.replace(
      /\*\*(.*?)\*\*/g,
      '<strong class="font-semibold text-slate-900">$1</strong>',
    );
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      currentList.push(trimmed.slice(2));
      return;
    }

    // Flush any pending list before rendering non-list elements
    flushList(index);

    if (trimmed.startsWith('# ')) {
      elements.push(
        <h1
          key={index}
          className="mt-4 mb-2 text-base font-bold text-slate-900 first:mt-0"
          dangerouslySetInnerHTML={{ __html: formatInline(trimmed.slice(2)) }}
        />,
      );
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h2
          key={index}
          className="text-accent mt-3.5 mb-1.5 text-sm font-bold first:mt-0"
          dangerouslySetInnerHTML={{ __html: formatInline(trimmed.slice(3)) }}
        />,
      );
    } else if (trimmed.startsWith('### ')) {
      elements.push(
        <h3
          key={index}
          className="mt-3 mb-1 text-xs font-bold text-slate-800 first:mt-0"
          dangerouslySetInnerHTML={{ __html: formatInline(trimmed.slice(4)) }}
        />,
      );
    } else if (trimmed.length > 0) {
      elements.push(
        <p
          key={index}
          className="my-1.5 text-xs leading-relaxed text-slate-700"
          dangerouslySetInnerHTML={{ __html: formatInline(trimmed) }}
        />,
      );
    } else {
      // Empty line / paragraph break
      elements.push(<div key={index} className="h-1.5" />);
    }
  });

  flushList('final');

  return (
    <div className={cn('prose-sm max-w-none text-xs leading-relaxed', className)}>{elements}</div>
  );
}
