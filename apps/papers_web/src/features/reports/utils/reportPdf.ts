// Render the report with the browser's Korean fonts and preserve SVG charts.
export async function downloadReport(
  title: string,
  landscape: boolean,
  sections: HTMLElement[],
  filename = title + '.pdf',
  signal?: AbortSignal,
) {
  await document.fonts.ready;
  signal?.throwIfAborted();
  const width = landscape ? 842 : 595,
    height = landscape ? 595 : 842;
  const pages: HTMLCanvasElement[] = [];
  let ctx: CanvasRenderingContext2D;
  let y = 80;
  function newPage() {
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    ctx = context;
    pages.push(canvas);
    ctx.scale(2, 2);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(title, 32, 48, width - 64);
    y = 80;
  }
  function room(size: number) {
    if (y + size > height - 32) newPage();
  }
  newPage();
  for (const section of sections) {
    const chart = section.querySelector('svg[data-export-chart]');
    const chartHeight = landscape ? 115 : 160;
    room(chart ? chartHeight + 42 : 60);
    ctx!.font = 'bold 14px sans-serif';
    ctx!.fillText(section.dataset.print || '', 32, y);
    y += 20;
    if (chart) {
      const copy = chart.cloneNode(true) as SVGElement;
      copy.setAttribute('width', '640');
      copy.setAttribute('height', '220');
      const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(copy)], {
          type: 'image/svg+xml',
        }),
      );
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        signal?.throwIfAborted();
        ctx!.drawImage(img, 32, y, (chartHeight * 640) / 220, chartHeight);
        y += chartHeight + 18;
      } finally {
        URL.revokeObjectURL(url);
      }
      continue;
    }
    ctx!.font = '12px sans-serif';
    // Wrap by grapheme as well as whitespace so long Korean text cannot overflow.
    const paragraphs = section.innerText.trim().split(/\n+/);
    for (const paragraph of paragraphs) {
      let line = '';
      for (const character of Array.from(paragraph)) {
        if (ctx!.measureText(line + character).width > width - 64) {
          room(17);
          ctx!.font = '12px sans-serif';
          ctx!.fillText(line, 32, y);
          y += 17;
          line = '';
        }
        line += character;
      }
      if (line) {
        room(17);
        ctx!.font = '12px sans-serif';
        ctx!.fillText(line, 32, y);
        y += 17;
      }
    }
    y += 18;
  }
  const jpegs = await Promise.all(
    pages.map(
      (canvas) =>
        new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('encode'))),
            'image/jpeg',
            0.94,
          ),
        ),
    ),
  );
  signal?.throwIfAborted();
  const enc = new TextEncoder(),
    parts: BlobPart[] = [],
    offsets = [0];
  let bytes = 0;
  const append = (data: string | Blob) => {
    const part = typeof data === 'string' ? new Blob([enc.encode(data)]) : data;
    parts.push(part);
    bytes += part.size;
  };
  function object(id: number, body: string) {
    offsets[id] = bytes;
    append(id + ' 0 obj\n' + body + '\nendobj\n');
  }
  append('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(
    2,
    '<< /Type /Pages /Kids [' +
      pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') +
      '] /Count ' +
      pages.length +
      ' >>',
  );
  for (const [i, jpeg] of jpegs.entries()) {
    const pageId = 3 + i * 3,
      imageId = pageId + 1,
      drawId = pageId + 2;
    object(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /PageImage ${imageId} 0 R >> >> /Contents ${drawId} 0 R >>`,
    );
    offsets[imageId] = bytes;
    append(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width * 2} /Height ${height * 2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`,
    );
    append(jpeg);
    append('\nendstream\nendobj\n');
    const draw = `q ${width} 0 0 ${height} 0 0 cm /PageImage Do Q`;
    object(drawId, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  }
  const xref = bytes,
    size = 3 + pages.length * 3;
  append(
    `xref\n0 ${size}\n0000000000 65535 f \n` +
      offsets
        .slice(1)
        .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
        .join('') +
      `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`,
  );
  const url = URL.createObjectURL(new Blob(parts, { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download =
    filename
      .trim()
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\.pdf$/i, '') + '.pdf';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
