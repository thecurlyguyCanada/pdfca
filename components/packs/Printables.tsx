'use client';
/**
 * Printable practice, built in the browser with jsPDF: a 100-question practice exam with answer key, skills
 * checklists (PSW) and a lab values and medication safety sheet. Needs access on this device.
 */
import type { jsPDF as JsPDFClass } from 'jspdf';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileDown } from 'lucide-react';
import type { Blueprint, Item, Loc } from '@/lib/quiz/types';
import { t } from '@/lib/quiz/types';
import { allocate, rng, shuffle } from '@/lib/quiz/rng';
import type { ExamId } from '@/lib/packs/catalog';
import { href, pagePath, examPath, type Lang } from '@/lib/packs/routes';
import { STR, DISCLAIMER_A } from '@/lib/packs/strings';
import { tokenFor, refreshTokens } from '@/lib/packs/client/tokens';
import { loadCachedBank } from '@/lib/packs/client/progress';
import { fetchBank } from '@/lib/packs/client/bank';

type L = Loc | string;
const tx = (v: L, lang: Lang) => (typeof v === 'string' ? v : t(v, lang));

export interface SkillsDoc { note: Loc; sources: { title: string; url: string }[]; skills: { title: Loc; steps: Loc[] }[] }
export interface CheatDoc { note: Loc; sources: { title: string; url: string }[]; sections: { title: Loc; rows: [L, L][] }[] }

async function pdfDoc() {
    const mod = await import('jspdf');
    const JsPDF = ((mod as unknown as { jsPDF?: typeof JsPDFClass }).jsPDF ?? mod.default) as typeof JsPDFClass;
    const doc = new JsPDF({ unit: 'pt', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight(); const M = 54;
    let y = M;
    const ensure = (h: number) => { if (y + h > H - M) { doc.addPage(); y = M; } };
    const text = (s: string, o: { size?: number; bold?: boolean; indent?: number; gap?: number; color?: number } = {}) => {
        doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size ?? 10.5); doc.setTextColor(o.color ?? 23);
        const lines = doc.splitTextToSize(s, W - M * 2 - (o.indent ?? 0)) as string[];
        const lh = (o.size ?? 10.5) * 1.35;
        for (const line of lines) { ensure(lh); doc.text(line, M + (o.indent ?? 0), y); y += lh; }
        y += o.gap ?? 4;
    };
    const footer = (label: string) => {
        const n = doc.getNumberOfPages();
        for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90); doc.text(`${label} · ${i}/${n}`, M, H - 28); }
    };
    return { doc, text, ensure, footer, get y() { return y; }, set y(v: number) { y = v; }, M, W };
}

function printableItems(bank: Item[], bp: Blueprint, n: number): Item[] {
    const pool = bank.filter((i) => (i.type === 'mcq' || i.type === 'sata') && !i.caseId);
    const quota = allocate(Math.min(n, pool.length), Object.fromEntries(bp.categories.map((c) => [c.id, c.weight])), { caps: Object.fromEntries(bp.categories.map((c) => [c.id, pool.filter((i) => i.category === c.id).length])) });
    const rand = rng(`print:${new Date().toISOString().slice(0, 10)}`);
    return shuffle(bp.categories.flatMap((c) => shuffle(pool.filter((i) => i.category === c.id), rand).slice(0, quota[c.id] || 0)), rand);
}

export function Printables({ lang, exam, examName, blueprint, skills, skillsDoc, cheatDoc }: {
    lang: Lang; exam: ExamId; examName: string; blueprint: Blueprint; skills: boolean; skillsDoc?: SkillsDoc | null; cheatDoc?: CheatDoc | null;
}) {
    const s = STR[lang];
    const fr = lang === 'fr';
    const [ok, setOk] = useState<boolean | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [err, setErr] = useState<string | null>(null);

    useEffect(() => { refreshTokens().then(() => setOk(!!tokenFor(`exam:${exam}`))); }, [exam]);

    const save = (doc: { save: (n: string) => void }, name: string) => doc.save(`${name}.pdf`);

    const makeExam = async () => {
        setBusy('exam'); setErr(null);
        try {
            const tok = tokenFor(`exam:${exam}`)!;
            let bank = await loadCachedBank(exam);
            if (!bank) { const b = await fetchBank(exam, tok.token); if (!b || b === 'unauthorized') throw new Error(); bank = b; }
            const items = printableItems(bank.items, blueprint, 100);
            const p = await pdfDoc();
            p.text(`${examName}: ${fr ? 'examen de pratique' : 'practice exam'}`, { size: 18, bold: true, gap: 6 });
            p.text(fr ? `${items.length} questions. Encerclez une réponse (ou toutes celles qui s’appliquent lorsque c’est indiqué). Corrigé à la fin.` : `${items.length} questions. Circle one answer (or all that apply where stated). Answer key at the end.`, { gap: 14 });
            items.forEach((it, i) => {
                p.ensure(80);
                p.text(`${i + 1}. ${t(it.stem, lang)}`, { bold: true, gap: 2 });
                if (it.type === 'sata') p.text(fr ? '(Sélectionnez toutes les réponses qui s’appliquent.)' : '(Select all that apply.)', { size: 9.5, indent: 14, gap: 2 });
                const opts = 'options' in it ? it.options : [];
                opts.forEach((o, j) => p.text(`${String.fromCharCode(65 + j)}.  ${t(o.text, lang)}`, { indent: 14, gap: 1 }));
                p.y += 8;
            });
            p.doc.addPage(); p.y = p.M;
            p.text(fr ? 'Corrigé et explications' : 'Answer key and rationales', { size: 16, bold: true, gap: 10 });
            items.forEach((it, i) => {
                const opts = 'options' in it ? it.options : [];
                const key = it.type === 'mcq' ? [it.answer] : it.type === 'sata' ? it.answer : [];
                const letters = opts.map((o, j) => (key.includes(o.id) ? String.fromCharCode(65 + j) : null)).filter(Boolean).join(', ');
                p.text(`${i + 1}. ${letters}`, { bold: true, gap: 1 });
                p.text(t(it.rationale, lang), { size: 9.5, indent: 14, gap: 1 });
                if (it.references[0]) p.text(`${it.references[0].title} – ${it.references[0].url}`, { size: 8, indent: 14, gap: 6, color: 80 });
            });
            p.text(DISCLAIMER_A[lang], { size: 8, gap: 0, color: 80 });
            p.footer(`pdfcanada.ca · ${examName}`);
            save(p.doc, `${exam}-practice-exam`);
        } catch { setErr(fr ? 'Le PDF n’a pas pu être créé. Réessayez.' : 'The PDF could not be made. Try again.'); }
        setBusy(null);
    };

    const makeSkills = async () => {
        if (!skillsDoc) return;
        setBusy('skills');
        const p = await pdfDoc();
        p.text(`${examName}: ${fr ? 'listes de vérification des habiletés' : 'skills checklists'}`, { size: 18, bold: true, gap: 6 });
        p.text(t(skillsDoc.note, lang), { size: 9.5, gap: 12 });
        for (const sk of skillsDoc.skills) {
            p.ensure(60);
            p.text(t(sk.title, lang), { size: 13, bold: true, gap: 4 });
            sk.steps.forEach((st) => { p.text(`[  ]  ${t(st, lang)}`, { indent: 6, gap: 2 }); });
            p.y += 10;
        }
        p.text(fr ? 'Sources' : 'Sources', { bold: true, gap: 2 });
        skillsDoc.sources.forEach((x) => p.text(`${x.title} – ${x.url}`, { size: 8.5, gap: 1 }));
        p.text(DISCLAIMER_A[lang], { size: 8, color: 80 });
        p.footer(`pdfcanada.ca · ${examName}`);
        save(p.doc, `${exam}-skills-checklists`);
        setBusy(null);
    };

    const makeCheat = async () => {
        if (!cheatDoc) return;
        setBusy('cheat');
        const p = await pdfDoc();
        p.text(fr ? 'Aide-mémoire : valeurs de laboratoire et sécurité des médicaments' : 'Lab values and medication safety cheat sheet', { size: 16, bold: true, gap: 6 });
        p.text(t(cheatDoc.note, lang), { size: 9.5, gap: 10 });
        for (const sec of cheatDoc.sections) {
            p.ensure(50);
            p.text(t(sec.title, lang), { size: 12.5, bold: true, gap: 3 });
            for (const [k, v] of sec.rows) p.text(`${tx(k, lang)}:  ${tx(v, lang)}`, { indent: 8, gap: 1 });
            p.y += 8;
        }
        p.text('Sources', { bold: true, gap: 2 });
        cheatDoc.sources.forEach((x) => p.text(`${x.title} – ${x.url}`, { size: 8.5, gap: 1 }));
        p.footer('pdfcanada.ca');
        save(p.doc, 'lab-values-med-safety');
        setBusy(null);
    };

    if (ok === null) return <p aria-live="polite" className="text-pack-muted">{s.loadingBank}</p>;
    if (!ok) {
        return (
            <div className="max-w-[60ch]">
                <p>{s.noAccess} {s.noAccessHelp}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                    <Link href={href(lang, pagePath(lang, 'restore'))} className="pack-btn">{s.restoreCta}</Link>
                    <Link href={href(lang, examPath(lang, exam))} className="pack-btn-quiet">{fr ? 'Voir les prix' : 'See prices'}</Link>
                </div>
            </div>
        );
    }
    const rows: { key: string; label: string; on: boolean; go: () => void }[] = [
        { key: 'exam', label: s.printExam, on: true, go: makeExam },
        { key: 'skills', label: s.printSkills, on: skills && !!skillsDoc, go: makeSkills },
        { key: 'cheat', label: s.printCheat, on: !!cheatDoc, go: makeCheat },
    ];
    return (
        <div className="max-w-3xl">
            <p className="text-pack-muted">{s.printNote}</p>
            <ul className="mt-5 divide-y divide-pack-rule border-y-2 border-pack-ink">
                {rows.filter((r) => r.on).map((r) => (
                    <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <span className="text-[1.1rem]">{r.label}</span>
                        <button type="button" className="pack-btn-quiet" onClick={r.go} disabled={!!busy}><FileDown aria-hidden className="h-4 w-4" />{busy === r.key ? s.printMaking : s.printMake}</button>
                    </li>
                ))}
            </ul>
            {err && <p role="alert" className="mt-3 font-bold text-pack-bad">{err}</p>}
        </div>
    );
}
