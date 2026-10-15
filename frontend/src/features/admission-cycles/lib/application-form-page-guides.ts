const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const PAGE_MARGIN_MM = 18;

/** Positions of printable-area page cuts on the scaled A4 canvas, in CSS pixels. */
export function getApplicationFormPageGuides(paperWidth: number, paperHeight: number): number[] {
  if (paperWidth <= 0 || paperHeight <= 0) {
    return [];
  }

  const pixelsPerMillimeter = paperWidth / PAGE_WIDTH_MM;
  const firstCut = (PAGE_HEIGHT_MM - PAGE_MARGIN_MM) * pixelsPerMillimeter;
  const printableHeight = (PAGE_HEIGHT_MM - 2 * PAGE_MARGIN_MM) * pixelsPerMillimeter;
  const positions: number[] = [];

  for (let cut = firstCut; cut < paperHeight; cut += printableHeight) {
    positions.push(Math.round(cut * 10) / 10);
  }

  return positions;
}
