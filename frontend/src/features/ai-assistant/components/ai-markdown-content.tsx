'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface AiMarkdownContentProps {
  className?: string;
  content: string;
  onNavigate?: () => void;
}

const TOKEN_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|_[^_]+_)/g;

function renderInlineTokens(text: string, onNavigate?: () => void): ReactNode[] {
  const parts = text.split(TOKEN_PATTERN);

  return parts.map((part, index) => {
    if (!part) {
      return null;
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="text-fg font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={index}
          className="bg-surface-2 text-fg rounded-md px-1.5 py-0.5 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <em key={index} className="text-fg-muted italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (href.startsWith('/dashboard')) {
        return (
          <Link
            key={index}
            href={href}
            onClick={onNavigate}
            className="text-drive-blue font-medium underline underline-offset-2 hover:opacity-80"
          >
            {label}
          </Link>
        );
      }
      if (href.startsWith('https://')) {
        return (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-drive-blue font-medium underline underline-offset-2 hover:opacity-80"
          >
            {label}
          </a>
        );
      }
      return label;
    }

    return part;
  });
}

export function AiMarkdownContent({ content, className, onNavigate }: AiMarkdownContentProps) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let orderedMode = false;

  const flushList = (key: string) => {
    if (listItems.length === 0) {
      return;
    }
    const items = listItems;
    listItems = [];
    const Tag = orderedMode ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`list-${key}`}
        className={cn(
          'my-1.5 space-y-1 pl-4.5 text-[13px] leading-relaxed',
          orderedMode ? 'list-decimal' : 'list-disc',
        )}
      >
        {items.map((item, idx) => (
          <li key={idx}>{renderInlineTokens(item, onNavigate)}</li>
        ))}
      </Tag>,
    );
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    const bulletMatch = /^[-*]\s+(.*)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.*)$/.exec(trimmed);

    if (bulletMatch) {
      if (orderedMode && listItems.length > 0) {
        flushList(`switch-${index}`);
      }
      orderedMode = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    if (orderedMatch) {
      if (!orderedMode && listItems.length > 0) {
        flushList(`switch-${index}`);
      }
      orderedMode = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(String(index));

    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4 key={index} className="text-fg mt-2.5 mb-1 text-[13px] font-bold first:mt-0">
          {renderInlineTokens(trimmed.slice(4), onNavigate)}
        </h4>,
      );
    } else if (trimmed.startsWith('## ')) {
      blocks.push(
        <h3 key={index} className="text-drive-blue mt-3 mb-1 text-sm font-bold first:mt-0">
          {renderInlineTokens(trimmed.slice(3), onNavigate)}
        </h3>,
      );
    } else if (trimmed.startsWith('# ')) {
      blocks.push(
        <h2 key={index} className="text-fg mt-3 mb-1.5 text-sm font-bold first:mt-0">
          {renderInlineTokens(trimmed.slice(2), onNavigate)}
        </h2>,
      );
    } else if (trimmed.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={index}
          className="border-drive-blue/30 bg-surface-2/70 text-fg-muted my-2 rounded-r-lg border-l-2 px-2.5 py-1.5 text-[11px] leading-relaxed"
        >
          {renderInlineTokens(trimmed.slice(2), onNavigate)}
        </blockquote>,
      );
    } else if (trimmed.length > 0) {
      blocks.push(
        <p key={index} className="my-1 text-[13px] leading-relaxed">
          {renderInlineTokens(trimmed, onNavigate)}
        </p>,
      );
    }
  });

  flushList('end');

  return <div className={cn('text-fg space-y-0.5 break-words', className)}>{blocks}</div>;
}
