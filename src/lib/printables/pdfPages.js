// Splits a printable into A4 pages for « Télécharger le PDF » (PrintSheet):
// the paper is drawn as one tall image, then cut between its blocks (the
// header, each row), never through one, like the browser does when it
// prints (break-inside: avoid). Pure functions, tested with `node --test`.

// A4 with the 12 mm margins of print-sheet.css: 186 x 273 mm to draw in.
export const PDF_PAGE = { widthMm: 210, heightMm: 297, marginMm: 12 };
export const PDF_CONTENT = {
  widthMm: PDF_PAGE.widthMm - 2 * PDF_PAGE.marginMm,
  heightMm: PDF_PAGE.heightMm - 2 * PDF_PAGE.marginMm,
};

/**
 * blocks: [{ top, bottom }] in the paper's pixels, top to bottom.
 * pageHeight: what one page holds, in the same pixels.
 * Returns the pages as [{ top, bottom }]: each starts at its first block
 * and ends at its last; a block taller than a page is cut where it must.
 */
export function paginateBlocks(blocks, pageHeight) {
  const pages = [];
  let page = null;
  blocks
    .filter((block) => block.bottom > block.top)
    .forEach((block) => {
      if (page && block.bottom - page.top <= pageHeight) {
        page.bottom = block.bottom;
        return;
      }
      if (page) pages.push(page);
      let top = block.top;
      while (block.bottom - top > pageHeight) {
        pages.push({ top, bottom: top + pageHeight });
        top += pageHeight;
      }
      page = { top, bottom: block.bottom };
    });
  if (page) pages.push(page);
  return pages;
}

// A file name the systems accept: « Feuille d'écriture - Leçon 15 ».
export function pdfFileName(title) {
  const clean = String(title || 'WenGarden').replace(/[\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
  return `${clean || 'WenGarden'}.pdf`;
}
