import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';

export const PAGE_WIDTH_MM = 210;
export const PAGE_HEIGHT_MM = 297;
export const PAGE_MARGIN_MM = 18;
export const PRINTABLE_HEIGHT_MM = PAGE_HEIGHT_MM - 2 * PAGE_MARGIN_MM; // 261mm

export function estimateBlockHeight(block: CanvasDocumentBlock): number {
  if (block.type === 'SIGNATURE') {
    return 130;
  }
  if (block.type === 'TWO_COLUMNS') {
    return 75;
  }
  if (block.type === 'TITLE') {
    return 60;
  }
  if (block.type === 'RECIPIENT') {
    return 50;
  }
  if (block.type === 'COMMITMENT') {
    return 80;
  }
  if (block.type.startsWith('ACHIEVEMENT')) {
    return 90;
  }
  if (block.type === 'CUSTOM_LINE_2COL' || block.type === 'CUSTOM_LINE_1COL') {
    return 40;
  }
  return 45;
}

export function partitionBlocks(
  blocks: CanvasDocumentBlock[],
  heightMap: Map<string, number>,
  printableHeightPx: number,
): CanvasDocumentBlock[][] {
  if (blocks.length === 0) {
    return [[]];
  }

  const pages: CanvasDocumentBlock[][] = [];
  let currentPage: CanvasDocumentBlock[] = [];
  let currentPageHeight = 0;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const measuredHeight = heightMap.get(block.id);
    const height = measuredHeight ?? estimateBlockHeight(block);
    const margin = (block.style.marginTop ?? 0) + (block.style.marginBottom ?? 0);
    const totalBlockHeight = height + margin;

    // Giữ ngày tháng và chữ ký cùng 1 trang (keep-with-next) để không bị xé lẻ chữ ký
    if (
      block.type === 'LOCATION_DATE' &&
      i + 1 < blocks.length &&
      blocks[i + 1].type === 'SIGNATURE'
    ) {
      const nextBlock = blocks[i + 1];
      const nextHeight =
        (heightMap.get(nextBlock.id) ?? estimateBlockHeight(nextBlock)) +
        (nextBlock.style.marginTop ?? 0) +
        (nextBlock.style.marginBottom ?? 0);

      if (
        currentPage.length > 0 &&
        currentPageHeight + totalBlockHeight + nextHeight > printableHeightPx
      ) {
        pages.push(currentPage);
        currentPage = [block];
        currentPageHeight = totalBlockHeight;
        continue;
      }
    }

    if (currentPage.length > 0 && currentPageHeight + totalBlockHeight > printableHeightPx) {
      pages.push(currentPage);
      currentPage = [block];
      currentPageHeight = totalBlockHeight;
    } else {
      currentPage.push(block);
      currentPageHeight += totalBlockHeight;
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages.length > 0 ? pages : [[]];
}
