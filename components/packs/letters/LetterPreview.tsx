'use client';
/**
 * Pack C preview + download. The letter is built and rendered in the browser from the user's answers; the preview is
 * a watermarked image, and the clean PDF and Word files are created only after an entitlement check. Nothing typed
 * here is sent to the server: only the checkout call (product id, language, return path) leaves the device.
 */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, FileText, Lock } from 'lucide-react';
import type { Block } from '@/lib/letters/model';
import type { Scope } from '@/lib/packs/catalog';
import { renderPdf, renderDocx } from '@/lib/letters/render';
import { renderWatermarked, saveBytes } from '@/lib/packs/client/preview';
import { tokenFor, refreshTokens, setResume } from '@/lib/packs/client/tokens';
import { track } from '@/lib/packs/client/analytics';
import { CheckoutBox, type CheckoutChoice } from '@/components/packs/CheckoutBox';
import type { Lang } from '@/lib/packs/routes';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function LetterPreview({ lang, scope, blocks, title, fileBase, choices, returnPath, after }: {
    lang: Lang; scope: Scope; blocks: Block[]; title: string; fileBase: string; choices: CheckoutChoice[]; returnPath: string; after: React.ReactNode;
}) {
    const fr = lang === 'fr';
    const [pages, setPages] = useState<string[]>([]);
    const [state, setState] = useState<'busy' | 'idle' | 'error'>('busy');
    const [entitled, setEntitled] = useState(false);
    const [downloaded, setDownloaded] = useState(false);
    const [wordBusy, setWordBusy] = useState(false);
    const pdf = useRef<Uint8Array | null>(null);

    useEffect(() => {
        if (tokenFor(scope)) refreshTokens(true).then(() => setEntitled(!!tokenFor(scope))).catch(() => setEntitled(!!tokenFor(scope)));
    }, [scope]);

    useEffect(() => {
        let cancelled = false;
        setState('busy');
        const t = setTimeout(async () => {
            try {
                const bytes = await renderPdf(blocks, { title });
                if (cancelled) return;
                pdf.current = bytes;
                const urls = await renderWatermarked(bytes.slice(), fr ? 'APERÇU · pdfcanada.ca' : 'PREVIEW · pdfcanada.ca', 1.3);
                if (!cancelled) { setPages(urls); setState('idle'); }
            } catch { if (!cancelled) setState('error'); }
        }, 250);
        return () => { cancelled = true; clearTimeout(t); };
    }, [blocks, title, fr]);

    const done = (kind: 'pdf' | 'docx') => { setDownloaded(true); track('pack_download', { item_id: scope, kind }); };
    const getPdf = () => { if (pdf.current) { saveBytes(pdf.current, `${fileBase}.pdf`); done('pdf'); } };
    const getWord = async () => {
        setWordBusy(true);
        try { saveBytes(await renderDocx(blocks, { title }), `${fileBase}.docx`, DOCX); done('docx'); } finally { setWordBusy(false); }
    };

    return (
        <div className="grid gap-6">
            {entitled ? (
                <div className="rounded-lg border-2 border-pack-teal bg-pack-tealWash p-5">
                    <div className="flex flex-wrap gap-3">
                        <button type="button" className="pack-btn inline-flex items-center gap-2" onClick={getPdf} disabled={state !== 'idle'}><Download aria-hidden className="h-5 w-5" />{fr ? 'Télécharger le PDF' : 'Download PDF'}</button>
                        <button type="button" className="pack-btn-quiet inline-flex items-center gap-2" onClick={getWord} disabled={wordBusy}><FileText aria-hidden className="h-5 w-5" />{wordBusy ? (fr ? 'Préparation…' : 'Preparing…') : (fr ? 'Télécharger en Word' : 'Download Word')}</button>
                    </div>
                    <p className="mt-2 text-[0.95rem]">{fr ? 'Le fichier Word est modifiable si vous devez ajuster une phrase. Revenez ici pour le refaire autant de fois que nécessaire pendant 90 jours.' : 'The Word file is editable if you need to adjust a sentence. Come back to redo it as many times as you need for 90 days.'}</p>
                    {downloaded && <div className="mt-4">{after}</div>}
                </div>
            ) : (
                <div className="grid gap-3">
                    <p className="flex items-center gap-2 font-bold"><Lock aria-hidden className="h-4 w-4 text-pack-teal" />{fr ? 'L’aperçu est gratuit. Payez seulement pour télécharger le PDF et le fichier Word sans filigrane.' : 'The preview is free. Pay only to download the clean PDF and Word file.'}</p>
                    <div onClickCapture={() => setResume(returnPath)}>
                        <CheckoutBox lang={lang} choices={choices} monthlyEnabled={false} launched returnPath={returnPath} />
                    </div>
                    <p className="text-[0.95rem] text-pack-muted">{fr ? 'Vos réponses restent sur cet appareil pendant le paiement; vous revenez ici ensuite.' : 'Your answers stay on this device during checkout; you come back here afterwards.'} <Link className="text-pack-teal underline" href={`/${lang}/${fr ? 'restaurer' : 'restore'}`}>{fr ? 'Déjà payé?' : 'Already paid?'}</Link></p>
                </div>
            )}
            <div aria-live="polite">
                {state === 'busy' && <p>{fr ? 'Préparation de l’aperçu…' : 'Preparing the preview…'}</p>}
                {state === 'error' && <p role="alert" className="font-bold text-pack-bad">{fr ? 'L’aperçu n’a pas pu être créé. Rechargez la page et réessayez.' : 'The preview could not be made. Reload the page and try again.'}</p>}
            </div>
            <div className="grid gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {pages.map((u, n) => <img key={n} src={u} alt={fr ? `Aperçu, page ${n + 1} sur ${pages.length}` : `Preview, page ${n + 1} of ${pages.length}`} className="w-full rounded border border-pack-rule shadow-sm" />)}
            </div>
        </div>
    );
}
