'use client';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { BlockRenderCtx } from '@/features/scoring/components/scoring-criteria/canvas/ui/block-render-ctx';
import { RichEditableBlock } from '@/features/scoring/components/scoring-criteria/canvas/ui/rich-editable-block';

interface EditableBlockLabelProps {
  block: CanvasDocumentBlock;
  className?: string;
  ctx: BlockRenderCtx;
  fallback: string;
  labelKey: string;
}

function toPlainText(html: string): string {
  const document = new DOMParser().parseFromString(html, 'text/html');
  return document.body.textContent?.replace(/\u00a0/g, ' ') ?? '';
}

export function getBlockLabel(
  block: CanvasDocumentBlock,
  labelKey: string,
  fallback: string,
): string {
  const customLabel = block.labels?.[labelKey]?.trim();
  if (customLabel) {
    return customLabel;
  }
  return fallback;
}

export function EditableBlockLabel({
  block,
  className,
  ctx,
  fallback,
  labelKey,
}: EditableBlockLabelProps) {
  return (
    <RichEditableBlock
      as="span"
      html={getBlockLabel(block, labelKey, fallback)}
      onChange={(html) =>
        ctx.updateBlockContent(block.id, {
          labels: {
            ...block.labels,
            [labelKey]: toPlainText(html),
          },
        })
      }
      className={className}
    />
  );
}
