import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

/**
 * Renders the paper element to a real PDF file and downloads it.
 * Long documents are paginated across A4 pages.
 */
export async function exportPdf(el: HTMLElement | null, filename: string) {
  if (!el) throw new Error('Nothing to export');

  // The paper animates its blocks in. Settle them first, or the capture catches
  // half-faded blocks and the PDF comes out missing whole sections.
  el.classList.add('pdf-export');
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await new Promise((r) => setTimeout(r, 140));

  let canvas: HTMLCanvasElement;
  try {
    canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: '#FFFDFA',
      useCORS: true,
      logging: false,
      windowWidth: el.scrollWidth,
    });
  } finally {
    el.classList.remove('pdf-export');
  }

  const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;
  const imgW = usableW;
  const imgH = (canvas.height * imgW) / canvas.width;

  if (imgH <= usableH) {
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', margin, margin, imgW, imgH);
  } else {
    const sliceH = Math.floor((canvas.width * usableH) / usableW);
    let y = 0;
    let page = 0;
    while (y < canvas.height) {
      const h = Math.min(sliceH, canvas.height - y);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = h;
      const ctx = slice.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#FFFDFA';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      if (page > 0) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/jpeg', 0.94), 'JPEG', margin, margin, imgW, (h * imgW) / canvas.width);
      y += h;
      page += 1;
    }
  }
  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
