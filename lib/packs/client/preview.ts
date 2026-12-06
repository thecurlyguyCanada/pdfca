'use client';
/** Shared by Pack B and C: render a PDF to watermarked page images (the free preview) and save bytes as a file. */
import { getPdfJsDocument } from '@/utils/pdfUtils';

export async function renderWatermarked(bytes: Uint8Array, mark: string, scale = 1.4): Promise<string[]> {
    const doc = await getPdfJsDocument(new File([bytes.slice()], 'preview.pdf', { type: 'application/pdf' }));
    const urls: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale });
        const c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height;
        const ctx = c.getContext('2d')!;
        // annotationMode 1 = ENABLE: draw form-field appearances onto the canvas.
        await page.render({ canvasContext: ctx, viewport: vp, annotationMode: 1 }).promise;
        ctx.save();
        ctx.translate(c.width / 2, c.height / 2); ctx.rotate(-Math.PI / 5);
        ctx.fillStyle = 'rgba(180, 35, 24, 0.16)'; ctx.font = `bold ${Math.round(c.width / 11)}px sans-serif`; ctx.textAlign = 'center';
        for (let k = -2; k <= 2; k++) ctx.fillText(mark, 0, (k * c.height) / 4.2);
        ctx.restore();
        urls.push(c.toDataURL('image/jpeg', 0.72));
    }
    return urls;
}

export function saveBytes(bytes: Uint8Array | Blob, name: string, type = 'application/pdf') {
    const blob = bytes instanceof Blob ? bytes : new Blob([bytes.slice()], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
