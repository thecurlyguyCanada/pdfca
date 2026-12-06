'use client';
/**
 * Buy box. The price is visible before any click; the monthly continuation is an unticked checkbox with the exact
 * wording from the brief; the plain-text terms sit right under the button. No timers, no scarcity, no pre-ticks.
 */
import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ProductId } from '@/lib/packs/catalog';
import type { Lang } from '@/lib/packs/routes';
import { STR, monthlyOptIn } from '@/lib/packs/strings';
import { track } from '@/lib/packs/client/analytics';

export interface CheckoutChoice { product: ProductId; label: string; priceCents: number; monthlyCents: number | null; note?: string }

const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);

export function CheckoutBox({ lang, choices, monthlyEnabled, launched, returnPath, heading }: {
    lang: Lang; choices: CheckoutChoice[]; monthlyEnabled: boolean; launched: boolean; returnPath: string; heading?: string;
}) {
    const s = STR[lang];
    const [pick, setPick] = useState(choices[0].product);
    const [monthly, setMonthly] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const choice = choices.find((c) => c.product === pick) ?? choices[0];
    const canMonthly = monthlyEnabled && choice.monthlyCents !== null;

    const go = async () => {
        setBusy(true); setError(null);
        track('begin_checkout', { item_id: choice.product, value: choice.priceCents / 100, currency: 'CAD', monthly: canMonthly && monthly });
        try {
            const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ product: choice.product, monthly: canMonthly && monthly, lang, returnPath }) });
            const j = await r.json().catch(() => ({}));
            if (!r.ok || !j.url) throw new Error(j.error || 'failed');
            window.location.assign(j.url);
        } catch {
            setError(s.checkoutFailed);
            setBusy(false);
        }
    };

    return (
        <section aria-labelledby="buy-heading" className="rounded-lg border-2 border-pack-ink bg-white p-5 font-pack text-pack-ink sm:p-6">
            <h2 id="buy-heading" className="text-[1.35rem] font-bold">{heading || s.priceTitle}</h2>
            {choices.length > 1 ? (
                <fieldset className="mt-3">
                    <legend className="sr-only">{s.priceTitle}</legend>
                    <ul className="space-y-2">
                        {choices.map((c) => (
                            <li key={c.product}>
                                <label className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-md border-2 px-4 py-3 ${pick === c.product ? 'border-pack-teal bg-pack-tealWash' : 'border-pack-rule'}`}>
                                    <input type="radio" name="pack-product" checked={pick === c.product} onChange={() => setPick(c.product)} className="h-5 w-5 accent-[#0B6B61]" />
                                    <span className="flex-1">
                                        <span className="block font-bold">{c.label}</span>
                                        {c.note && <span className="block text-[0.9rem] text-pack-muted">{c.note}</span>}
                                    </span>
                                    <span className="text-[1.15rem] font-bold tabular-nums">{money(c.priceCents, lang)}</span>
                                </label>
                            </li>
                        ))}
                    </ul>
                </fieldset>
            ) : (
                <p className="mt-2 text-[2rem] font-bold leading-none tabular-nums">{money(choice.priceCents, lang)} <span className="text-[1rem] font-normal text-pack-muted">{s.oneTime}, {s.days90}</span></p>
            )}

            {canMonthly && (
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-md bg-pack-paper px-4 py-3">
                    <input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#0B6B61]" />
                    <span className="text-[0.98rem] leading-snug">{monthlyOptIn(lang, money(choice.monthlyCents!, lang))}</span>
                </label>
            )}

            {launched ? (
                <button type="button" onClick={go} disabled={busy} className="pack-btn mt-4 w-full">{busy ? s.redirecting : s.buy(money(choice.priceCents, lang))}</button>
            ) : (
                <p className="mt-4 rounded-md bg-pack-amberWash px-4 py-3 text-[0.98rem] text-pack-amber">{s.notLaunched}</p>
            )}
            {error && <p role="alert" className="mt-3 text-[0.95rem] font-bold text-pack-bad">{error}</p>}

            <ul className="mt-4 space-y-1.5 text-[0.92rem] text-pack-muted">
                <li className="flex gap-2"><ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-pack-teal" />{s.refund14}</li>
                <li>{lang === 'fr'
                    ? `Paiement unique de ${money(choice.priceCents, lang)} + taxes pour ${choice.product.startsWith('letters') ? '90 jours' : '90 jours d’accès'}. Rien ne se renouvelle${canMonthly ? ', sauf si vous cochez la case ci-dessus' : ''}.`
                    : `One payment of ${money(choice.priceCents, lang)} + tax for 90 days of access. Nothing renews${canMonthly ? ' unless you tick the box above' : ''}.`}</li>
                {canMonthly && monthly && <li>{lang === 'fr'
                    ? `Forfait mensuel : ${money(choice.monthlyCents!, lang)}/mois + taxes, à partir du jour 91 seulement. Rappel 7 jours avant. Annulez en un clic depuis n’importe quel courriel, sans connexion.`
                    : `Monthly plan: ${money(choice.monthlyCents!, lang)}/month + tax, starting on day 91 only. Reminder 7 days before. Cancel in one click from any email, no login.`}</li>}
                <li>{s.buyNote}</li>
            </ul>
        </section>
    );
}
