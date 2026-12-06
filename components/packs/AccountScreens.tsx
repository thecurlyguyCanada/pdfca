'use client';
/** Success (after Stripe), Restore (magic link) and Manage (monthly plans) screens. No login anywhere. */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Mail } from 'lucide-react';
import type { Scope } from '@/lib/packs/catalog';
import { examPath, href, landlordPath, letterPath, pagePath, type Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';
import { saveTokens, saveManage, takeResume, manageCap, allTokens, type StoredToken } from '@/lib/packs/client/tokens';
import { trackPurchase } from '@/lib/packs/client/analytics';

const fmtDate = (sec: number, lang: Lang) => new Date(sec * 1000).toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);

export function scopeLink(lang: Lang, scope: Scope): { label: string; href: string } {
    const fr = lang === 'fr';
    if (scope.startsWith('exam:')) {
        const e = scope.slice(5) as 'nacc-psw' | 'rex-pn' | 'nclex-rn';
        const names = { 'nacc-psw': fr ? 'PSSP de la NACC' : 'NACC PSW', 'rex-pn': 'REx-PN', 'nclex-rn': 'NCLEX-RN' };
        return { label: fr ? `Étudier : ${names[e]}` : `Study ${names[e]}`, href: href(lang, examPath(lang, e, 'app')) };
    }
    if (scope === 'landlord') return { label: fr ? 'Formulaires locateur-locataire' : 'Landlord & tenant forms', href: href(lang, landlordPath(lang)) };
    if (scope === 'letters:statdec') return { label: fr ? 'Déclaration solennelle' : 'Statutory declaration', href: href(lang, letterPath(lang, 'statdec')) };
    return { label: fr ? 'Lettre de consentement au voyage' : 'Travel consent letter', href: href(lang, letterPath(lang, 'travel')) };
}

function Unlocked({ lang, tokens }: { lang: Lang; tokens: StoredToken[] }) {
    return (
        <ul className="mt-4 divide-y divide-pack-rule border-y border-pack-rule">
            {tokens.map((tk) => {
                const l = scopeLink(lang, tk.scope);
                return (
                    <li key={tk.scope} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <span><span className="block font-bold">{l.label}</span><span className="block text-[0.9rem] text-pack-muted">{STR[lang].accessUntil(fmtDate(tk.exp, lang))}</span></span>
                        <Link href={l.href} className="pack-btn">{lang === 'fr' ? 'Ouvrir' : 'Open'}</Link>
                    </li>
                );
            })}
        </ul>
    );
}

interface Claim { tokens: StoredToken[]; product: string | null; plan: string | null; accessEnds: number | null; firstCharge: number | null; email: string; valueCents: number }

export function SuccessScreen({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const [state, setState] = useState<{ claim?: Claim; error?: string; waiting?: boolean }>({ waiting: true });
    const [resume, setResumePath] = useState<string | null>(null);
    useEffect(() => {
        const id = new URLSearchParams(window.location.search).get('session_id');
        if (!id) { setState({ error: fr ? 'Lien de confirmation incomplet. Votre courriel de reçu contient un lien de restauration.' : 'This confirmation link is incomplete. Your receipt email has a restore link.' }); return; }
        let tries = 0;
        const run = async () => {
            const r = await fetch(`/api/checkout/claim?session_id=${encodeURIComponent(id)}`).catch(() => null);
            if (r?.ok) {
                const claim = (await r.json()) as Claim;
                saveTokens(claim.tokens);
                const key = `pdfca.packs.tracked.${id}`;
                if (!sessionStorage.getItem(key) && claim.product) { trackPurchase({ transactionId: id, valueCents: claim.valueCents, item: claim.product }); sessionStorage.setItem(key, '1'); }
                setResumePath(takeResume());
                setState({ claim });
                return;
            }
            if (r?.status === 402 && tries++ < 10) { setTimeout(run, 2500); return; }
            setState({ error: fr ? 'Nous n’avons pas encore pu confirmer le paiement. Si vous avez payé, votre courriel de reçu contient un lien qui débloque l’accès.' : 'We could not confirm the payment yet. If you paid, your receipt email has a link that unlocks access.' });
        };
        run();
    }, [fr]);

    if (state.waiting && !state.claim && !state.error) return <p aria-live="polite" className="text-[1.1rem]">{fr ? 'Confirmation de votre paiement…' : 'Confirming your payment…'}</p>;
    if (state.error) return <p role="alert" className="max-w-[60ch] text-[1.1rem]">{state.error} <Link className="text-pack-teal underline" href={href(lang, pagePath(lang, 'restore'))}>{STR[lang].restoreCta}</Link></p>;
    const c = state.claim!;
    return (
        <div className="max-w-3xl">
            <h1 className="flex items-center gap-3 text-[2.2rem] font-bold leading-tight"><CheckCircle2 aria-hidden className="h-9 w-9 text-pack-ok" />{fr ? 'C’est débloqué' : 'You’re all set'}</h1>
            <p className="mt-3 text-[1.15rem]">{fr ? `Un reçu et un lien de restauration ont été envoyés à ${c.email}.` : `A receipt and a restore link are on their way to ${c.email}.`}</p>
            {resume && <p className="mt-6"><Link href={resume} className="pack-btn">{fr ? 'Retour à votre document' : 'Back to your document'}</Link></p>}
            <Unlocked lang={lang} tokens={c.tokens} />
            <ul className="mt-6 space-y-2 text-[1rem]">
                {c.accessEnds && <li>{fr ? `Accès jusqu’au ${fmtDate(c.accessEnds, lang)}. Rien ne se renouvelle automatiquement${c.firstCharge ? ' sauf le forfait mensuel que vous avez choisi' : ''}.` : `Access until ${fmtDate(c.accessEnds, lang)}. Nothing renews automatically${c.firstCharge ? ' except the monthly plan you chose' : ''}.`}</li>}
                {c.firstCharge && <li>{fr ? `Premier prélèvement mensuel : ${fmtDate(c.firstCharge, lang)}. Rappel par courriel 7 jours avant. Le lien d’annulation est dans chaque courriel.` : `First monthly charge: ${fmtDate(c.firstCharge, lang)}. Email reminder 7 days before. Every email has a one-click cancel link.`}</li>}
                <li>{STR[lang].refund14}</li>
                <li className="flex gap-2"><Mail aria-hidden className="mt-1 h-4 w-4 shrink-0 text-pack-teal" />{fr ? 'Sur un autre appareil, ouvrez le lien de restauration du courriel.' : 'On another device, open the restore link in the email.'}</li>
            </ul>
        </div>
    );
}

export function RestoreScreen({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const s = STR[lang];
    const [email, setEmail] = useState('');
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const [restored, setRestored] = useState<StoredToken[] | null>(null);
    const [hasManage, setHasManage] = useState(false);

    useEffect(() => {
        const tk = new URLSearchParams(window.location.search).get('t');
        if (!tk) { const cur = allTokens().filter((x) => x.exp > Date.now() / 1000); if (cur.length) setRestored(cur); return; }
        fetch(`/api/restore?t=${encodeURIComponent(tk)}`).then(async (r) => {
            if (!r.ok) { setErr(fr ? 'Ce lien a expiré ou n’est pas valide. Demandez-en un nouveau ci-dessous.' : 'This link has expired or is not valid. Ask for a new one below.'); return; }
            const j = await r.json();
            saveTokens(j.tokens); saveManage(j.manage); setHasManage(!!j.manage);
            setRestored(j.tokens);
            window.history.replaceState(null, '', window.location.pathname);
        });
    }, [fr]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault(); setBusy(true); setErr(null);
        const r = await fetch('/api/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, lang }) }).catch(() => null);
        setBusy(false);
        if (r?.ok) setSent(true);
        else if (r?.status === 429) setErr(fr ? 'Trop de demandes. Réessayez dans une heure.' : 'Too many requests. Try again in an hour.');
        else setErr(fr ? 'Entrez une adresse courriel valide.' : 'Enter a valid email address.');
    };

    return (
        <div className="max-w-2xl">
            <h1 className="text-[2.2rem] font-bold leading-tight">{s.restoreCta}</h1>
            {restored && restored.length > 0 && (
                <section className="mt-6">
                    <h2 className="text-[1.3rem] font-bold">{fr ? 'Débloqué sur cet appareil' : 'Unlocked on this device'}</h2>
                    <Unlocked lang={lang} tokens={restored} />
                    {(hasManage || manageCap()) && <p className="mt-4"><Link className="text-pack-teal underline" href={href(lang, pagePath(lang, 'manage'))}>{s.manage}</Link></p>}
                </section>
            )}
            {restored && restored.length === 0 && <p className="mt-4">{fr ? 'Aucun accès actif pour ce courriel.' : 'No active access for this email.'}</p>}
            <section className="mt-8">
                <p className="max-w-[60ch]">{fr ? 'Entrez le courriel utilisé au paiement. Si un achat y correspond, nous envoyons un lien qui débloque cet appareil. Pas de mot de passe.' : 'Enter the email you used at checkout. If it matches a purchase, we send a link that unlocks this device. No password.'}</p>
                {sent ? (
                    <p role="status" className="mt-4 rounded-md bg-pack-okWash px-4 py-3 text-pack-ok">{fr ? 'Si ce courriel correspond à un achat, le lien arrive dans quelques minutes. Vérifiez vos indésirables.' : 'If that email matches a purchase, the link arrives in a few minutes. Check your spam folder.'}</p>
                ) : (
                    <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3">
                        <label className="flex-1">
                            <span className="mb-1 block font-bold">{fr ? 'Courriel' : 'Email'}</span>
                            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[48px] w-full rounded-md border-2 border-pack-rule px-3 focus:border-pack-teal" />
                        </label>
                        <button type="submit" disabled={busy} className="pack-btn">{fr ? 'Envoyer le lien' : 'Send the link'}</button>
                    </form>
                )}
                {err && <p role="alert" className="mt-3 font-bold text-pack-bad">{err}</p>}
            </section>
        </div>
    );
}

interface Sub { id: string; plan: string; name: string; status: string; trialEnd: number | null; currentPeriodEnd: number | null; cancelAtPeriodEnd: boolean; priceCents: number }

export function ManageScreen({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const s = STR[lang];
    const [cap, setCap] = useState<string | null>(null);
    const [subs, setSubs] = useState<Sub[] | null>(null);
    const [msg, setMsg] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);

    const call = async (action: string, extra: Record<string, unknown> = {}, c = cap) => {
        const r = await fetch('/api/subscription', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, c, tokens: allTokens().map((x) => x.token), lang, ...extra }) });
        return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
    };
    const load = async (c = cap) => {
        const r = await call('list', {}, c);
        if (!r.ok) { setSubs([]); if (r.status === 401) setMsg(fr ? 'Ouvrez le lien « Gérer » ou « Annuler » d’un de nos courriels, ou restaurez l’accès sur cet appareil.' : 'Open the "Manage" or "Cancel" link from one of our emails, or restore access on this device.'); return; }
        setSubs(r.j.subscriptions);
    };
    useEffect(() => {
        const q = new URLSearchParams(window.location.search).get('c');
        if (q) { saveManage(q); window.history.replaceState(null, '', window.location.pathname); }
        const c = q || manageCap();
        setCap(c);
        load(c);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const act = async (action: string, subId: string) => {
        setBusy(`${action}:${subId}`); setMsg(null);
        const r = await call(action, { subId });
        setBusy(null);
        if (action === 'portal' && r.j.url) { window.location.assign(r.j.url); return; }
        if (action === 'refund-latest') setMsg(r.j.result === 'refunded' ? (fr ? 'Le dernier paiement mensuel est remboursé et le forfait est annulé.' : 'Your latest monthly payment is refunded and the plan is cancelled.') : r.j.result === 'too-old' ? (fr ? 'Le dernier paiement date de plus de 14 jours. Le forfait est annulé à la fin de la période.' : 'The latest payment is more than 14 days old. The plan is set to cancel at the end of the period.') : (fr ? 'Aucun paiement mensuel à rembourser.' : 'There is no monthly payment to refund.'));
        else if (action === 'cancel') setMsg(fr ? 'Annulé. Aucun autre prélèvement; vous gardez l’accès jusqu’à la fin de la période payée.' : 'Cancelled. No further charges; you keep access until the end of the paid period.');
        else if (action === 'resume') setMsg(fr ? 'Le forfait continue.' : 'Your plan will continue.');
        load();
    };

    return (
        <div className="max-w-3xl">
            <h1 className="text-[2.2rem] font-bold leading-tight">{s.manage}</h1>
            <p className="mt-2 max-w-[60ch] text-pack-muted">{fr ? 'Forfaits mensuels liés à votre courriel. Annulez en un clic, sans connexion.' : 'Monthly plans linked to your email. Cancel in one click, no login.'}</p>
            {msg && <p role="status" className="mt-4 rounded-md bg-pack-paper px-4 py-3">{msg}</p>}
            {subs === null ? <p className="mt-6 text-pack-muted">{s.loadingBank}</p> : subs.length === 0 ? (
                <p className="mt-6">{fr ? 'Aucun forfait mensuel. Vos achats uniques ne se renouvellent pas.' : 'No monthly plans. One-time purchases never renew.'} <Link className="text-pack-teal underline" href={href(lang, pagePath(lang, 'restore'))}>{s.restoreCta}</Link></p>
            ) : (
                <ul className="mt-6 divide-y divide-pack-rule border-y-2 border-pack-ink">
                    {subs.map((x) => {
                        const live = x.status === 'trialing' || x.status === 'active' || x.status === 'past_due';
                        const when = x.status === 'trialing' ? x.trialEnd : x.currentPeriodEnd;
                        return (
                            <li key={x.id} className="py-5">
                                <p className="text-[1.15rem] font-bold">{x.name}</p>
                                <p className="mt-1">
                                    {money(x.priceCents, lang)}/{fr ? 'mois' : 'month'} ·{' '}
                                    {!live ? (fr ? 'Terminé' : 'Ended')
                                        : x.cancelAtPeriodEnd ? (fr ? `Annulé : se termine le ${when ? fmtDate(when, lang) : ''}, aucun autre prélèvement` : `Cancelled: ends ${when ? fmtDate(when, lang) : ''}, no further charges`)
                                            : x.status === 'trialing' ? (fr ? `Premier prélèvement le ${when ? fmtDate(when, lang) : ''}` : `First charge on ${when ? fmtDate(when, lang) : ''}`)
                                                : (fr ? `Prochain prélèvement le ${when ? fmtDate(when, lang) : ''}` : `Next charge on ${when ? fmtDate(when, lang) : ''}`)}
                                </p>
                                {live && (
                                    <div className="mt-3 flex flex-wrap gap-3">
                                        {!x.cancelAtPeriodEnd ? <button type="button" className="pack-btn" disabled={!!busy} onClick={() => act('cancel', x.id)}>{fr ? 'Annuler le forfait' : 'Cancel plan'}</button>
                                            : <button type="button" className="pack-btn-quiet" disabled={!!busy} onClick={() => act('resume', x.id)}>{fr ? 'Garder le forfait' : 'Keep the plan'}</button>}
                                        {x.status === 'active' && <button type="button" className="pack-btn-quiet" disabled={!!busy} onClick={() => act('refund-latest', x.id)}>{fr ? 'Rembourser le dernier mois et annuler' : 'Refund my latest month and cancel'}</button>}
                                        <button type="button" className="min-h-[48px] px-2 text-pack-teal underline" disabled={!!busy} onClick={() => act('portal', x.id)}>{fr ? 'Carte et factures (Stripe)' : 'Card and invoices (Stripe)'}</button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            <p className="mt-6 text-[0.95rem] text-pack-muted">{fr ? 'Remboursement du dernier paiement mensuel sur demande dans les 14 jours.' : 'Your latest monthly payment can be refunded on request within 14 days.'}</p>
        </div>
    );
}
