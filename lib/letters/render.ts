/**
 * Render a Block[] document to PDF (jsPDF) or Word (docx). Runs in the browser; also works in Node for tests.
 * jsPDF's built-in Helvetica covers Latin-1 (French accents, « »); typographic quotes and dashes outside it are
 * mapped to plain equivalents in the PDF only. The Word file keeps the original characters.
 */
import type { jsPDF as JsPDFClass } from 'jspdf';
import type { Block } from './model';

const latin1 = (s: string) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/ | /g, ' ');

export async function renderPdf(blocks: Block[], meta: { title: string }): Promise<Uint8Array> {
    const mod = await import('jspdf');
    const JsPDF = ((mod as unknown as { jsPDF?: typeof JsPDFClass }).jsPDF ?? mod.default) as typeof JsPDFClass;
    const doc = new JsPDF({ unit: 'pt', format: 'letter' });
    doc.setProperties({ title: meta.title, creator: 'pdfcanada.ca' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 64, CW = W - 2 * M;
    let y = M;
    const ensure = (h: number) => { if (y + h > H - M) { doc.addPage(); y = M; } };
    const text = (s: string, x: number, width: number, size = 11.5, style: 'normal' | 'bold' = 'normal', lh = 1.45) => {
        doc.setFont('helvetica', style); doc.setFontSize(size);
        const lines = doc.splitTextToSize(latin1(s), width) as string[];
        for (const ln of lines) { ensure(size * lh); doc.text(ln, x, y + size); y += size * lh; }
    };
    for (const b of blocks) {
        switch (b.t) {
            case 'title': text(b.text, M, CW, 15, 'bold'); y += 10; break;
            case 'h': y += 6; text(b.text, M, CW, 12, 'bold'); y += 2; break;
            case 'p': text(b.text, M, CW, 11.5, b.bold ? 'bold' : 'normal'); y += 8; break;
            case 'small': text(b.text, M, CW, 9, 'normal'); y += 4; break;
            case 'num': { ensure(17); const y0 = y; doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5); doc.text(`${b.n}.`, M, y0 + 11.5); text(b.text, M + 22, CW - 22); y += 6; break; }
            case 'caption': {
                ensure(60);
                const y0 = y;
                b.left.forEach((l) => text(l, M, CW / 2, 11.5, 'bold', 1.4));
                const y1 = y;
                doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5);
                b.left.forEach((_, i) => doc.text(')', M + CW / 2, y0 + i * 11.5 * 1.4 + 11.5));
                if (b.right) { doc.setFont('helvetica', 'bold'); doc.text(latin1(b.right), M + CW / 2 + 18, y0 + (y1 - y0) / 2 + 6); }
                y = y1 + 14; break;
            }
            case 'kv': {
                ensure(16 * b.rows.length + 6);
                for (const [k, v] of b.rows) {
                    const y0 = y;
                    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(latin1(k), M + 14, y0 + 11);
                    text(v, M + 170, CW - 170, 11);
                    if (y < y0 + 16) y = y0 + 16;
                }
                y += 8; break;
            }
            case 'sig': {
                ensure(30 + 14 * b.lines.length); y += 24;
                doc.setLineWidth(0.7); doc.line(M, y, M + 260, y); y += 4;
                b.lines.forEach((l) => text(l, M, 300, 9.5));
                y += 8; break;
            }
            case 'jurat': {
                ensure(150);
                const y0 = y, colW = CW / 2 - 16;
                const col = (lines: string[], x: number) => {
                    y = y0;
                    for (const l of lines) {
                        if (!l) { y += 14; continue; }
                        if (/^_+$/.test(l)) { y += 10; doc.setLineWidth(0.7); doc.line(x, y, x + colW, y); y += 4; continue; }
                        text(l, x, colW, l.length > 60 ? 11 : 9.5);
                    }
                    return y;
                };
                const a = col(b.left, M), c = col(b.right, M + CW / 2 + 16);
                doc.setLineWidth(0.4); doc.line(M + CW / 2, y0, M + CW / 2, Math.max(a, c));
                y = Math.max(a, c) + 10; break;
            }
            case 'space': y += 14; break;
            case 'break': doc.addPage(); y = M; break;
        }
    }
    return new Uint8Array(doc.output('arraybuffer'));
}

export async function renderDocx(blocks: Block[], meta: { title: string }): Promise<Blob> {
    const d = await import('docx');
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, PageBreak } = d;
    const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noBorders = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
    const P = (text: string, o: { bold?: boolean; size?: number; after?: number; indent?: number } = {}) =>
        new Paragraph({ spacing: { after: o.after ?? 160, line: 300 }, indent: o.indent ? { left: o.indent } : undefined, children: [new TextRun({ text, bold: o.bold, size: o.size ?? 23, font: 'Arial' })] });
    const line = () => new Paragraph({ spacing: { before: 480, after: 40 }, children: [new TextRun({ text: '______________________________', font: 'Arial', size: 23 })] });
    const cell = (children: InstanceType<typeof Paragraph>[], pct: number) => new TableCell({ width: { size: pct, type: WidthType.PERCENTAGE }, borders: { top: none, bottom: none, left: none, right: none }, children });
    const out: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
    for (const b of blocks) {
        switch (b.t) {
            case 'title': out.push(P(b.text, { bold: true, size: 30, after: 240 })); break;
            case 'h': out.push(P(b.text, { bold: true, size: 24, after: 100 })); break;
            case 'p': out.push(P(b.text, { bold: b.bold })); break;
            case 'small': out.push(P(b.text, { size: 18 })); break;
            case 'num': out.push(new Paragraph({ spacing: { after: 140, line: 300 }, indent: { left: 440, hanging: 440 }, children: [new TextRun({ text: `${b.n}.\t${b.text}`, font: 'Arial', size: 23 })] })); break;
            case 'caption': out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: noBorders, rows: [new TableRow({ children: [
                cell(b.left.map((l) => P(`${l}   )`, { bold: true, after: 40 })), 55), cell([P(b.right || '', { bold: true })], 45),
            ] })] }), P('', { after: 120 })); break;
            case 'kv': out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: noBorders, rows: b.rows.map(([k, v]) => new TableRow({ children: [cell([P(k, { bold: true, after: 40 })], 32), cell([P(v, { after: 40 })], 68)] })) }), P('', { after: 80 })); break;
            case 'sig': out.push(line(), ...b.lines.map((l) => P(l, { size: 19, after: 40 }))); break;
            case 'jurat': {
                const col = (lines: string[]) => lines.filter((l, i) => l || i === 0).map((l) => (/^_+$/.test(l) ? line() : P(l, { size: l.length > 60 ? 22 : 19, after: 60 })));
                out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: noBorders, rows: [new TableRow({ children: [cell(col(b.left), 50), cell(col(b.right), 50)] })] }));
                break;
            }
            case 'space': out.push(P('', { after: 120 })); break;
            case 'break': out.push(new Paragraph({ children: [new PageBreak()] })); break;
        }
    }
    const doc = new Document({ creator: 'pdfcanada.ca', title: meta.title, sections: [{ properties: { page: { margin: { top: 1080, bottom: 1080, left: 1200, right: 1200 } } }, children: out }] });
    return Packer.toBlob(doc);
}
