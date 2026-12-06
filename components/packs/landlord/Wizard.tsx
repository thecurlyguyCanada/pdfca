'use client';
/**
 * Shared shell for the Pack B wizards: steps, persistence on this device, the date ledger, the "your official PDF"
 * step, and the watermarked preview with pay-to-download. The user's PDF and answers never leave the browser:
 * answers are kept in localStorage and the PDF in IndexedDB so a checkout round-trip does not lose them.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { get, set, del } from 'idb-keyval';
import { CheckCircle2, Download, ExternalLink, FileUp, Lock, RotateCcw } from 'lucide-react';
import { inspectForm, fillForm, FormFillError } from '@/utils/pdfFormFill';
import { renderWatermarked, saveBytes } from '@/lib/packs/client/preview';
import { detectForm, resolve, type FormId, type Value } from '@/lib/landlord/forms';
import { SERVICES, type Service, type Iso } from '@/lib/landlord/dates';
import { OFFICIAL } from '@/lib/landlord/copy';
import { tokenFor, refreshTokens, setResume } from '@/lib/packs/client/tokens';
import { CheckoutBox, type CheckoutChoice } from '@/components/packs/CheckoutBox';
import type { Lang } from '@/lib/packs/routes';
import { Choice, Check, DateField } from './Fields';

// ---------- persistence ----------

export function useStored<T>(key: string, initial: () => T): [T, (v: T | ((p: T) => T)) => void, () => void] {
    const [v, setV] = useState<T>(initial);
    const loaded = useRef(false);
    useEffect(() => {
        try { const raw = localStorage.getItem(key); if (raw) setV({ ...initial(), ...JSON.parse(raw) }); } catch { /* ignore */ }
        loaded.current = true;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
    useEffect(() => { if (loaded.current) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* full */ } } }, [key, v]);
    const reset = useCallback(() => { try { localStorage.removeItem(key); } catch { /* ignore */ } setV(initial()); }, [key, initial]);
    return [v, setV, reset];
}

export const fmtDay = (d: Iso, lang: Lang) => new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
export const fmtMoney = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);
export const today = (): Iso => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- service ----------

export interface ServiceState { sent: Iso | ''; how: Service | ''; late: boolean; consent: boolean }
export const emptyService = (): ServiceState => ({ sent: today(), how: '', late: false, consent: false });

export const serviceLabel = (how: Service | '', lang: Lang) => {
    const fr = lang === 'fr';
    const m: Record<Service, string> = fr
        ? { hand: 'en main propre', mailbox: 'dans la boîte aux lettres ou la fente', mail: 'par la poste', courier: 'par messager', email: 'par courriel', fax: 'par télécopieur' }
        : { hand: 'by hand', mailbox: 'in the mailbox or mail slot', mail: 'by mail', courier: 'by courier', email: 'by email', fax: 'by fax' };
    return how ? m[how] : '';
};

export function ServiceFields({ lang, value, onChange, giver }: { lang: Lang; value: ServiceState; onChange: (s: ServiceState) => void; giver: 'landlord' | 'tenant' }) {
    const fr = lang === 'fr';
    const L: Record<Service, [string, string]> = {
        hand: fr ? ['En main propre', 'Au locataire ou à un adulte du logement.'] : ['By hand', 'To the tenant or an adult in the unit.'],
        mailbox: fr ? ['Boîte aux lettres, fente ou sous la porte', 'Là où le courrier est normalement livré.'] : ['Mailbox, mail slot or under the door', 'Where mail is normally delivered.'],
        mail: fr ? ['Par la poste ou Xpresspost', '5 jours de plus.'] : ['Mail or Xpresspost', 'Adds 5 days.'],
        courier: fr ? ['Par messager', '1 jour ouvrable de plus.'] : ['Courier', 'Adds 1 business day.'],
        email: fr ? ['Par courriel', 'Seulement si l’autre partie a accepté par écrit les avis par courriel.'] : ['Email', 'Only if the other side agreed in writing to get notices by email.'],
        fax: fr ? ['Par télécopieur', 'Date imprimée par le télécopieur.'] : ['Fax', 'The date the fax prints.'],
    };
    const other = giver === 'landlord' ? (fr ? 'le locataire' : 'the tenant') : (fr ? 'le locateur' : 'the landlord');
    return (
        <div className="grid gap-4">
            <DateField label={fr ? 'Date à laquelle vous remettez ou envoyez l’avis' : 'Date you will give or send the notice'} value={value.sent} onChange={(v) => onChange({ ...value, sent: v as Iso })} />
            <Choice legend={fr ? 'Comment' : 'How'} value={value.how} onChange={(how) => onChange({ ...value, how })} options={SERVICES.map((s) => ({ value: s, label: L[s][0], hint: L[s][1] }))}
                hint={fr ? 'Pas permis : afficher l’avis sur la porte.' : 'Not allowed: posting it on the door.'} />
            {value.how === 'email' && (
                <div className="grid gap-3 rounded-md border border-pack-rule bg-pack-paper p-3">
                    <Check label={fr ? `J’ai l’accord écrit de ${other} pour les avis par courriel (p. ex. section 3 du bail type).` : `I have ${other}’s written agreement to get notices by email (e.g. section 3 of the Standard Lease).`} checked={value.consent} onChange={(consent) => onChange({ ...value, consent })} />
                    <Check label={fr ? 'Je l’enverrai après 17 h' : 'I will send it after 5 p.m.'} hint={fr ? 'Par prudence, nous comptons alors à partir du lendemain.' : 'To be safe, we then count from the next day.'} checked={value.late} onChange={(late) => onChange({ ...value, late })} />
                </div>
            )}
        </div>
    );
}

export const serviceErrors = (s: ServiceState, lang: Lang): string[] => {
    const fr = lang === 'fr';
    const e: string[] = [];
    if (!s.sent) e.push(fr ? 'Indiquez la date de remise.' : 'Enter the date you will give the notice.');
    if (!s.how) e.push(fr ? 'Choisissez comment vous remettrez l’avis.' : 'Choose how you will give the notice.');
    if (s.how === 'email' && !s.consent) e.push(fr ? 'Le courriel n’est valide qu’avec un accord écrit. Choisissez une autre méthode ou confirmez l’accord.' : 'Email is valid only with written agreement. Choose another method or confirm the agreement.');
    return e;
};

// ---------- ledger (signature element: a chart-paper record of how the date was reached) ----------

export interface LedgerRow { label: string; value: string; note?: string; strong?: boolean; tone?: 'ok' | 'warn' }

export function Ledger({ caption, rows }: { caption: string; rows: LedgerRow[] }) {
    return (
        <table className="w-full border-collapse text-left text-[0.98rem]" style={{ backgroundImage: 'linear-gradient(#D3DEDB 1px, transparent 1px)', backgroundSize: '100% 2.6rem' }}>
            <caption className="mb-2 text-left text-[0.8rem] font-bold uppercase tracking-[0.12em] text-pack-muted">{caption}</caption>
            <tbody>
                {rows.map((r, i) => (
                    <tr key={i} className={`border-b border-pack-rule align-top ${r.strong ? 'bg-pack-tealWash' : ''}`}>
                        <th scope="row" className="w-[42%] py-2 pr-3 font-normal text-pack-muted">{r.label}</th>
                        <td className={`py-2 ${r.strong ? 'text-[1.08rem] font-bold text-pack-tealDark' : ''} ${r.tone === 'warn' ? 'text-pack-amber' : ''} ${r.tone === 'ok' ? 'text-pack-ok' : ''}`}>
                            {r.value}{r.note && <span className="block text-[0.88rem] font-normal text-pack-muted">{r.note}</span>}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

// ---------- shell ----------

export interface Step { id: string; title: string; render: () => React.ReactNode; errors?: () => string[] }

export function WizardShell({ lang, steps, aside, onReset, storageKey }: { lang: Lang; steps: Step[]; aside?: React.ReactNode; onReset: () => void; storageKey: string }) {
    const fr = lang === 'fr';
    const [i, setI] = useStored<{ i: number }>(`${storageKey}.step`, () => ({ i: 0 }));
    const idx = Math.min(i.i, steps.length - 1);
    const step = steps[idx];
    const [tried, setTried] = useState(false);
    const errs = step.errors?.() ?? [];
    const head = useRef<HTMLHeadingElement>(null);
    const go = (n: number) => { setTried(false); setI({ i: n }); requestAnimationFrame(() => head.current?.focus()); };
    const next = () => { if (errs.length) { setTried(true); return; } go(idx + 1); };
    return (
        <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)_20rem]">
            <nav aria-label={fr ? 'Étapes' : 'Steps'} className="lg:sticky lg:top-6 lg:self-start">
                <ol className="flex gap-2 overflow-x-auto lg:block lg:space-y-1">
                    {steps.map((s, n) => (
                        <li key={s.id} className="shrink-0">
                            <button type="button" onClick={() => (n <= idx ? go(n) : undefined)} disabled={n > idx} aria-current={n === idx ? 'step' : undefined}
                                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[0.95rem] ${n === idx ? 'bg-pack-tealWash font-bold text-pack-tealDark' : n < idx ? 'text-pack-ink underline-offset-2 hover:underline' : 'text-pack-muted'}`}>
                                <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[0.8rem] ${n < idx ? 'border-pack-ok bg-pack-ok text-white' : 'border-current'}`}>{n < idx ? '✓' : n + 1}</span>
                                {s.title}
                            </button>
                        </li>
                    ))}
                </ol>
                <button type="button" onClick={() => { if (window.confirm(fr ? 'Effacer toutes vos réponses sur cet appareil?' : 'Clear all your answers on this device?')) { onReset(); go(0); } }}
                    className="mt-4 hidden items-center gap-1 text-[0.9rem] text-pack-muted underline lg:inline-flex"><RotateCcw aria-hidden className="h-3.5 w-3.5" />{fr ? 'Recommencer' : 'Start over'}</button>
            </nav>
            <section aria-labelledby={`${storageKey}-h`} className="min-w-0">
                <p className="text-[0.9rem] text-pack-muted">{fr ? `Étape ${idx + 1} sur ${steps.length}` : `Step ${idx + 1} of ${steps.length}`}</p>
                <h2 id={`${storageKey}-h`} ref={head} tabIndex={-1} className="mb-5 text-[1.6rem] font-bold leading-tight outline-none">{step.title}</h2>
                <div className="grid gap-6">{step.render()}</div>
                {tried && errs.length > 0 && (
                    <div role="alert" className="mt-6 rounded-md border border-pack-bad bg-pack-badWash p-3 text-pack-bad">
                        <p className="font-bold">{fr ? 'À corriger avant de continuer :' : 'Fix before continuing:'}</p>
                        <ul className="ml-5 list-disc">{errs.map((e) => <li key={e}>{e}</li>)}</ul>
                    </div>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
                    {idx > 0 && <button type="button" className="pack-btn-quiet" onClick={() => go(idx - 1)}>{fr ? 'Retour' : 'Back'}</button>}
                    {idx < steps.length - 1 && <button type="button" className="pack-btn" onClick={next}>{fr ? 'Continuer' : 'Continue'}</button>}
                </div>
            </section>
            {aside && <aside className="lg:sticky lg:top-6 lg:self-start">{aside}</aside>}
        </div>
    );
}

// ---------- official PDF ----------

const pdfKey = (form: FormId) => `pdfca.landlord.pdf.${form}`;
export interface StoredPdf { name: string; bytes: Uint8Array; names: string[] }

export function useOfficialPdf(form: FormId) {
    const [pdf, setPdf] = useState<StoredPdf | null>(null);
    useEffect(() => { get(pdfKey(form)).then((v) => v && setPdf(v as StoredPdf)).catch(() => undefined); }, [form]);
    const save = async (p: StoredPdf | null) => { setPdf(p); try { if (p) await set(pdfKey(form), p); else await del(pdfKey(form)); } catch { /* storage off */ } };
    return [pdf, save] as const;
}

export function OfficialPdfStep({ lang, form, officialName, fileHint, pdf, onPdf }: { lang: Lang; form: FormId; officialName: string; fileHint: string; pdf: StoredPdf | null; onPdf: (p: StoredPdf | null) => void }) {
    const fr = lang === 'fr';
    const [err, setErr] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const isLease = form === 'lease';
    const pick = async (file: File | undefined) => {
        if (!file) return;
        setErr(null); setBusy(true);
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const ins = await inspectForm(bytes);
            if (ins.xfa === 'only') {
                setErr(isLease
                    ? (fr ? 'Ce fichier est la version dynamique du bail (ou le 2229F), qu’un navigateur ne peut pas remplir. Téléchargez la version anglaise « static » (2229e_standard-lease_static.pdf).' : 'This is the dynamic version of the lease (or 2229F), which browsers cannot fill. Download the English “static” version (2229e_standard-lease_static.pdf).')
                    : (fr ? 'Ce fichier ne contient que des champs XFA, que les navigateurs ne peuvent pas remplir. Téléchargez de nouveau le formulaire sur le site de la CLI.' : 'This file only has XFA fields, which browsers cannot fill. Download the form again from the LTB website.'));
                return;
            }
            const names = ins.fields.map((f) => f.name);
            const got = detectForm(names);
            if (got !== form) {
                setErr(got
                    ? (fr ? `Ce fichier est un ${got.toUpperCase()}, pas le formulaire de cette page.` : `This file is an ${got === 'lease' ? 'Ontario Standard Lease' : got.toUpperCase()}, not the form on this page.`)
                    : (fr ? 'Nous ne reconnaissons pas ce fichier. Utilisez la version actuelle téléchargée du site officiel.' : 'We do not recognize this file. Use the current version from the official website.'));
                return;
            }
            onPdf({ name: file.name, bytes, names });
        } catch (e) {
            setErr(e instanceof FormFillError && e.kind === 'password'
                ? (fr ? 'Ce fichier est protégé par un mot de passe.' : 'This file is password-protected.')
                : (fr ? 'Ce fichier n’a pas pu être lu comme PDF.' : 'This file could not be read as a PDF.'));
        } finally { setBusy(false); }
    };
    return (
        <div className="grid gap-5">
            <ol className="ml-5 list-decimal space-y-2 text-[1.05rem]">
                <li>
                    {fr ? 'Téléchargez le formulaire officiel sur le site du gouvernement : ' : 'Download the official form from the government website: '}
                    <a className="inline-flex items-center gap-1 font-bold text-pack-teal underline" href={isLease ? OFFICIAL.lease : OFFICIAL.ltb[lang]} target="_blank" rel="noopener noreferrer">
                        {isLease ? (fr ? 'Répertoire central des formulaires de l’Ontario' : 'Ontario Central Forms Repository') : (fr ? 'formulaires de la CLI' : 'LTB forms')}<ExternalLink aria-hidden className="h-4 w-4" />
                    </a>
                    <span className="block text-[0.95rem] text-pack-muted">{officialName}. {fr ? 'Fichier : ' : 'File: '}{fileHint}.</span>
                </li>
                <li>{fr ? 'Choisissez ce fichier ci-dessous. Il est lu dans votre navigateur et n’est jamais téléversé.' : 'Choose that file below. It is read in your browser and never uploaded.'}</li>
            </ol>
            <p className="text-[0.95rem] text-pack-muted">{fr ? 'Nous ne fournissons pas le formulaire : vous utilisez toujours la version officielle actuelle, directement de la source.' : 'We do not supply the form: you always use the current official version, straight from the source.'}</p>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-pack-rule bg-white p-6 text-center hover:border-pack-teal focus-within:border-pack-teal">
                <FileUp aria-hidden className="h-8 w-8 text-pack-teal" />
                <span className="font-bold">{busy ? (fr ? 'Lecture…' : 'Reading…') : (fr ? 'Choisir le PDF officiel' : 'Choose the official PDF')}</span>
                <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
            {err && <p role="alert" className="rounded-md bg-pack-badWash p-3 font-bold text-pack-bad">{err}</p>}
            {pdf && !err && <p role="status" className="flex items-center gap-2 rounded-md bg-pack-okWash p-3 text-pack-ok"><CheckCircle2 aria-hidden className="h-5 w-5" />{fr ? `Formulaire reconnu : ${pdf.name}` : `Form recognized: ${pdf.name}`}</p>}
        </div>
    );
}

// ---------- preview + download ----------

export function PreviewStep({ lang, form, pdf, values, unlock, summary, choices, monthlyEnabled, returnPath, fileName, after }: {
    lang: Lang; form: FormId; pdf: StoredPdf | null; values: Record<string, Value>; unlock?: string[]; summary: { label: string; value: string }[];
    choices: CheckoutChoice[]; monthlyEnabled: boolean; returnPath: string; fileName: string; after: React.ReactNode;
}) {
    const fr = lang === 'fr';
    const [pages, setPages] = useState<string[]>([]);
    const [filled, setFilled] = useState<Uint8Array | null>(null);
    const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
    const [entitled, setEntitled] = useState(false);
    const [downloaded, setDownloaded] = useState(false);
    const resolved = useMemo(() => (pdf ? resolve(pdf.names, values) : null), [pdf, values]);

    useEffect(() => {
        if (tokenFor('landlord')) refreshTokens(true).then(() => setEntitled(!!tokenFor('landlord'))).catch(() => setEntitled(!!tokenFor('landlord')));
    }, []);

    useEffect(() => {
        if (!pdf || !resolved) return;
        let cancelled = false;
        setState('busy');
        (async () => {
            try {
                const out = await fillForm(pdf.bytes, resolved.values, { flatten: false, unlock });
                if (cancelled) return;
                setFilled(out.bytes);
                const urls = await renderWatermarked(out.bytes, fr ? 'APERÇU · pdfcanada.ca' : 'PREVIEW · pdfcanada.ca');
                if (!cancelled) { setPages(urls); setState('idle'); }
            } catch { if (!cancelled) setState('error'); }
        })();
        return () => { cancelled = true; };
    }, [pdf, resolved, unlock, fr]);

    const download = () => {
        if (!filled) return;
        saveBytes(filled, fileName);
        setDownloaded(true);
    };

    if (!pdf) return <p className="rounded-md bg-pack-amberWash p-3 text-pack-amber">{fr ? 'Revenez à l’étape précédente pour choisir le PDF officiel.' : 'Go back one step to choose the official PDF.'}</p>;
    return (
        <div className="grid gap-6">
            <div className="rounded-lg border border-pack-rule bg-white p-4">
                <h3 className="mb-2 text-[1.15rem] font-bold">{fr ? 'Ce qui sera inscrit' : 'What will be written'}</h3>
                <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,14rem)_1fr]">
                    {summary.filter((s) => s.value).map((s) => <React.Fragment key={s.label}><dt className="text-pack-muted">{s.label}</dt><dd className="whitespace-pre-line font-bold">{s.value}</dd></React.Fragment>)}
                </dl>
                {resolved && resolved.missing.length > 0 && <p className="mt-3 text-[0.92rem] text-pack-amber">{fr ? `${resolved.missing.length} champ(s) introuvable(s) dans ce fichier; vérifiez l’aperçu.` : `${resolved.missing.length} field(s) not found in this file; check the preview.`}</p>}
            </div>

            {entitled ? (
                <div className="rounded-lg border-2 border-pack-teal bg-pack-tealWash p-5">
                    <button type="button" className="pack-btn inline-flex items-center gap-2" onClick={download} disabled={!filled}><Download aria-hidden className="h-5 w-5" />{fr ? 'Télécharger le formulaire rempli' : 'Download the filled form'}</button>
                    <p className="mt-2 text-[0.95rem]">{fr ? 'Le fichier reste modifiable : vous pouvez corriger un champ dans n’importe quel lecteur PDF.' : 'The file stays editable: you can correct any field in any PDF reader.'}</p>
                    {downloaded && <div className="mt-4">{after}</div>}
                </div>
            ) : (
                <div className="grid gap-3">
                    <p className="flex items-center gap-2 font-bold"><Lock aria-hidden className="h-4 w-4 text-pack-teal" />{fr ? 'L’aperçu est gratuit. Payez seulement pour télécharger la copie sans filigrane.' : 'The preview is free. Pay only to download the clean copy.'}</p>
                    <div onClickCapture={() => setResume(returnPath)}>
                        <CheckoutBox lang={lang} choices={choices} monthlyEnabled={monthlyEnabled} launched returnPath={returnPath} />
                    </div>
                    <p className="text-[0.95rem] text-pack-muted">{fr ? 'Vos réponses et votre PDF restent sur cet appareil pendant le paiement; vous revenez ici ensuite.' : 'Your answers and PDF stay on this device during checkout; you come back here afterwards.'} <Link className="text-pack-teal underline" href={`/${lang}/${lang === 'fr' ? 'restaurer' : 'restore'}`}>{fr ? 'Déjà payé?' : 'Already paid?'}</Link></p>
                </div>
            )}

            <div aria-live="polite">
                {state === 'busy' && <p>{fr ? 'Préparation de l’aperçu…' : 'Preparing the preview…'}</p>}
                {state === 'error' && <p role="alert" className="font-bold text-pack-bad">{fr ? 'L’aperçu n’a pas pu être créé. Essayez de télécharger de nouveau le formulaire officiel.' : 'The preview could not be made. Try downloading the official form again.'}</p>}
            </div>
            <div className="grid gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {pages.map((u, n) => <img key={n} src={u} alt={fr ? `Aperçu, page ${n + 1} sur ${pages.length} (${form.toUpperCase()})` : `Preview, page ${n + 1} of ${pages.length} (${form.toUpperCase()})`} className="w-full rounded border border-pack-rule shadow-sm" />)}
            </div>
        </div>
    );
}
