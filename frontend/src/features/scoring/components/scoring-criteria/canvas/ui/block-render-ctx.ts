'use client';

import type { HTMLAttributes, ReactNode } from 'react';

import type { CriterionPreviewItem } from '@/features/admission-cycles/lib/application-form-criterion-preview';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';

/** Context render dùng chung cho mọi khối canvas (tránh prop-drilling). */
export interface BlockRenderCtx {
  criteriaMode: boolean;
  getAssignedSample: (blockId: string) => CriterionPreviewItem[];
  getDropProps: (blockId: string) => HTMLAttributes<HTMLDivElement>;
  getHighlight: (blockId: string) => string;
  isDraft: boolean;
  isPreviewWithSample: boolean;
  renderAssignedChips: (blockId: string) => ReactNode;
  updateBlockContent: (id: string, partial: Partial<CanvasDocumentBlock>) => void;
}
