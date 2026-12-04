'use client';

import { Check, Copy } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';

import { cn } from '@/lib/utils';

interface AiMarkdownContentProps {
  className?: string;
  content: string;
  onNavigate?: () => void;
}

interface ParsedListItem {
  indent: number;
  ordered: boolean;
  text: string;
}

const TOKEN_PATTERN =
  /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|~~[^~]+~~|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;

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
          className="bg-surface-2 text-fg rounded-md border border-black/8 px-1.5 py-0.5 font-mono text-[11px] dark:border-white/10"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={index} className="text-fg-subtle line-through">
          {part.slice(2, -2)}
        </del>
      );
    }

    if (
      ((part.startsWith('_') && part.endsWith('_')) ||
        (part.startsWith('*') && part.endsWith('*'))) &&
      part.length > 2
    ) {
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

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="bg-surface my-2 overflow-hidden rounded-xl border border-black/8 dark:border-white/10">
      <div className="bg-surface-2/80 flex items-center justify-between border-b border-black/6 px-2.5 py-1 dark:border-white/8">
        <span className="text-fg-subtle font-mono text-[10px] uppercase">{lang || 'text'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="text-fg-subtle hover:text-fg inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors"
        >
          {copied ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
          <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
        </button>
      </div>
      <pre className="text-fg overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed);
}

export function AiMarkdownContent({ content, className, onNavigate }: AiMarkdownContentProps) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: ParsedListItem[] = [];

  const flushList = (key: string) => {
    if (listItems.length === 0) {
      return;
    }
    const items = listItems;
    listItems = [];
    const rootOrdered = items[0].ordered;
    const Tag = rootOrdered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={`list-${key}`}
        className={cn(
          'marker:text-fg-subtle/75 my-2 space-y-1.5 pl-4.5 text-[13.5px] leading-[1.65] first:mt-0 last:mb-0',
          rootOrdered ? 'list-decimal' : 'list-disc',
        )}
      >
        {items.map((item, idx) => {
          const depth = Math.min(2, Math.floor(item.indent / 2));
          return (
            <li
              key={idx}
              className={cn(
                depth === 1 && 'ml-4 list-[circle]',
                depth === 2 && 'ml-8 list-[square]',
              )}
            >
              {renderInlineTokens(item.text, onNavigate)}
            </li>
          );
        })}
      </Tag>,
    );
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Fenced code blocks
    if (trimmed.startsWith('```')) {
      flushList(`code-${i}`);
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith('```')) {
        codeLines.push(lines[j]);
        j += 1;
      }
      blocks.push(<CodeBlock key={`code-${i}`} code={codeLines.join('\n')} lang={lang} />);
      i = j;
      continue;
    }

    // Markdown Tables
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushList(`table-${i}`);
      const headers = parseTableRow(trimmed);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().includes('|') && lines[j].trim().length > 0) {
        rows.push(parseTableRow(lines[j]));
        j += 1;
      }
      blocks.push(
        <div
          key={`table-${i}`}
          className="bg-surface my-2 overflow-x-auto rounded-xl border border-black/8 dark:border-white/10"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-surface-2/80 border-b border-black/6 dark:border-white/8">
                {headers.map((header, hIdx) => (
                  <th key={hIdx} className="text-fg px-2.5 py-1.5 font-semibold whitespace-nowrap">
                    {renderInlineTokens(header, onNavigate)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/8">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-surface-2/40">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="text-fg-muted px-2.5 py-1.5 align-top">
                      {renderInlineTokens(row[cIdx] ?? '', onNavigate)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      i = j - 1;
      continue;
    }

    // Lists with indentation preserved
    const indentMatch = /^(\s*)/.exec(rawLine);
    const indent = indentMatch ? indentMatch[1].replaceAll('\t', '  ').length : 0;
    const bulletMatch = /^[-*•]\s+(.*)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.*)$/.exec(trimmed);

    if (bulletMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      const text = (bulletMatch ? bulletMatch[1] : orderedMatch?.[1]) ?? '';
      if (listItems.length > 0 && indent === 0 && listItems[0].ordered !== ordered) {
        flushList(`switch-${i}`);
      }
      listItems.push({ indent, ordered, text });
      continue;
    }

    flushList(String(i));

    if (/^-{3,}$/.test(trimmed)) {
      blocks.push(<hr key={i} className="my-2.5 border-black/8 dark:border-white/10" />);
    } else if (trimmed.startsWith('### ')) {
      blocks.push(
        <h4 key={i} className="text-fg mt-2.5 mb-1 text-[13px] font-bold first:mt-0">
          {renderInlineTokens(trimmed.slice(4), onNavigate)}
        </h4>,
      );
    } else if (trimmed.startsWith('## ')) {
      blocks.push(
        <h3 key={i} className="text-drive-blue mt-3 mb-1 text-sm font-bold first:mt-0">
          {renderInlineTokens(trimmed.slice(3), onNavigate)}
        </h3>,
      );
    } else if (trimmed.startsWith('# ')) {
      blocks.push(
        <h2 key={i} className="text-fg mt-3 mb-1.5 text-sm font-bold first:mt-0">
          {renderInlineTokens(trimmed.slice(2), onNavigate)}
        </h2>,
      );
    } else if (trimmed.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={i}
          className="border-drive-blue/35 bg-surface-2/65 text-fg-muted my-2 rounded-r-xl border-l-2 px-3 py-2 text-xs leading-relaxed"
        >
          {renderInlineTokens(trimmed.slice(2), onNavigate)}
        </blockquote>,
      );
    } else if (trimmed.length > 0) {
      blocks.push(
        <p key={i} className="my-1.5 text-[13.5px] leading-[1.68] first:mt-0 last:mb-0">
          {renderInlineTokens(trimmed, onNavigate)}
        </p>,
      );
    }
  }

  flushList('end');

  return <div className={cn('text-fg space-y-0.5 break-words', className)}>{blocks}</div>;
}
