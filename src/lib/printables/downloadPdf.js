// « Télécharger le PDF » of a printable (PrintSheet): the paper as shown on
// screen is drawn into images, cut into A4 pages between its blocks
// (pdfPages.js), then saved as a PDF. The pages are pictures, so the
// Chinese fonts (about 20 MB) never go into the file. Both libraries load
// only when a PDF is asked for.

import { PDF_CONTENT, PDF_PAGE, paginateBlocks, pdfFileName } from './pdfPages.js';

const SCALE = 2; // about 200 dpi on A4: sharp on paper, a few MB at most
const BOTTOM_PAD_PX = 4;

export async function downloadPaperPdf(paper, title) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  try {
    await document.fonts?.ready;
  } catch {
    // Draw anyway.
  }

  const paperBox = paper.getBoundingClientRect();
  const style = window.getComputedStyle(paper);
  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const contentWidth = paperBox.width - padLeft - padRight;
  const pxPerMm = contentWidth / PDF_CONTENT.widthMm;

  // The blocks of the paper (header, rows), in its own pixels.
  const blocks = [...paper.children].map((child) => {
    const box = child.getBoundingClientRect();
    return { top: box.top - paperBox.top, bottom: box.bottom - paperBox.top };
  });
  const pages = paginateBlocks(blocks, PDF_CONTENT.heightMm * pxPerMm);

  const canvas = await html2canvas(paper, {
    scale: SCALE,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    // The paper sits in a scrolled panel: draw it whole.
    windowWidth: document.documentElement.clientWidth,
    scrollX: 0,
    scrollY: -window.scrollY,
  });

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  // A few pixels under each page's last row: cut right at its bottom, the
  // grid's last line (1 px, rounded) could fall out (Anna, 2026-12-16:
  // « le dernier trait de la grille n'existe pas »). Rows are 4 mm apart.
  const paperHeight = paperBox.height;
  pages.forEach((rawPage, index) => {
    const page = { top: rawPage.top, bottom: Math.min(paperHeight, rawPage.bottom + BOTTOM_PAD_PX) };
    const sliceHeight = Math.ceil((page.bottom - page.top) * SCALE);
    const slice = document.createElement('canvas');
    slice.width = Math.round(contentWidth * SCALE);
    slice.height = Math.max(1, sliceHeight);
    const context = slice.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, slice.width, slice.height);
    context.drawImage(canvas, Math.round(padLeft * SCALE), Math.round(page.top * SCALE), slice.width, slice.height, 0, 0, slice.width, slice.height);
    if (index > 0) pdf.addPage('a4', 'portrait');
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', PDF_PAGE.marginMm, PDF_PAGE.marginMm, PDF_CONTENT.widthMm, (page.bottom - page.top) / pxPerMm);
  });
  pdf.save(pdfFileName(title));
}
