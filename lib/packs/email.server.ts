/**
 * Transactional email for Packs through Resend (REST, no SDK). Every message is bilingual: the buyer's language
 * first, the other language below. Idempotency keys stop duplicates when Stripe retries a webhook.
 */
import 'server-only';
import { PLANS, PRODUCTS, type PlanId, type ProductId, type Scope } from './catalog';
import { fmtDate, money } from './stripe.server';
import { SITE_URL, pagePath, examPath, landlordPath, letterPath, type Lang } from './routes';

const FROM = process.env.PACKS_EMAIL_FROM || 'pdfcanada.ca <receipts@pdfcanada.ca>';
const REPLY_TO = process.env.PACKS_REPLY_TO || 'support@pdfcanada.ca';

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(opts: { to: string; subject: string; html: string; text: string; idempotencyKey?: string }): Promise<boolean> {
    const key = process.env.RESEND_API_KEY;
    if (!key) { console.warn('[packs] RESEND_API_KEY not set; email not sent:', opts.subject); return false; }
    const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey.slice(0, 256) } : {}),
        },
        body: JSON.stringify({ from: FROM, to: [opts.to], reply_to: REPLY_TO, subject: opts.subject, html: opts.html, text: opts.text }),
    });
    if (!res.ok && res.status !== 409) {
        console.error('[packs] Resend error', res.status, await res.text().catch(() => ''));
        return false;
    }
    return true;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

type Block = { p: string } | { button: { label: string; url: string } } | { small: string } | { list: string[] };

function render(blocks: Block[]): { html: string; text: string } {
    const html = blocks.map((b) => {
        if ('p' in b) return `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#111827">${esc(b.p)}</p>`;
        if ('small' in b) return `<p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#6b7280">${esc(b.small)}</p>`;
        if ('list' in b) return `<ul style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.55;color:#111827">${b.list.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
        return `<p style="margin:18px 0"><a href="${esc(b.button.url)}" style="background:#b91c1c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;font-size:15px;display:inline-block">${esc(b.button.label)}</a></p>`;
    }).join('\n');
    const text = blocks.map((b) => ('p' in b ? b.p : 'small' in b ? b.small : 'list' in b ? b.list.map((i) => `- ${i}`).join('\n') : `${b.button.label}: ${b.button.url}`)).join('\n\n');
    return { html, text };
}

/** Wrap one block list per language: primary language first. */
function bilingual(lang: Lang, byLang: Record<Lang, Block[]>): { html: string; text: string } {
    const other: Lang = lang === 'en' ? 'fr' : 'en';
    const a = render(byLang[lang]);
    const b = render(byLang[other]);
    const html = `<!doctype html><html><body style="margin:0;background:#f9fafb;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px">
<p style="margin:0 0 20px;font-weight:800;font-size:18px;color:#111827">pdfcanada<span style="color:#b91c1c">.ca</span></p>
${a.html}
<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
<div lang="${other}">${b.html}</div>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0">
<p style="margin:0;font-size:12px;color:#6b7280">pdfcanada.ca · ${esc(REPLY_TO)}</p>
</div></body></html>`;
    return { html, text: `${a.text}\n\n----\n\n${b.text}\n\npdfcanada.ca · ${REPLY_TO}` };
}

export const restoreUrl = (lang: Lang, sealed: string) => `${SITE_URL}/${lang}/${pagePath(lang, 'restore')}?t=${encodeURIComponent(sealed)}`;
export const manageUrl = (lang: Lang, sealed: string) => `${SITE_URL}/${lang}/${pagePath(lang, 'manage')}?c=${encodeURIComponent(sealed)}`;

export function scopeUrl(lang: Lang, scope: Scope): string {
    if (scope.startsWith('exam:')) return `${SITE_URL}/${lang}/${examPath(lang, scope.slice(5) as never, 'app')}`;
    if (scope === 'landlord') return `${SITE_URL}/${lang}/${landlordPath(lang)}`;
    return `${SITE_URL}/${lang}/${letterPath(lang, scope === 'letters:statdec' ? 'statdec' : 'travel')}`;
}

const L = (lang: Lang, en: string, fr: string) => (lang === 'fr' ? fr : en);

export function purchaseEmail(o: {
    lang: Lang; product: ProductId | null; plan: PlanId | null; accessEnds: number | null; firstCharge: number | null;
    restoreSealed: string; cancelSealed: string | null; startScope: Scope | null;
}) {
    const blocks = (l: Lang): Block[] => {
        const name = o.product ? PRODUCTS[o.product].name[l] : o.plan ? PLANS[o.plan].name[l] : '';
        const out: Block[] = [
            { p: L(l, `Thank you. Your purchase is confirmed: ${name}.`, `Merci. Votre achat est confirmé : ${name}.`) },
        ];
        if (o.accessEnds) out.push({ p: L(l, `Your access runs until ${fmtDate(o.accessEnds, l)}.`, `Votre accès est valide jusqu'au ${fmtDate(o.accessEnds, l)}.`) });
        if (o.startScope) out.push({ button: { label: L(l, 'Start now', 'Commencer'), url: scopeUrl(l, o.startScope) } });
        out.push({ p: L(l, 'No account needed. To use it on another device or browser, open this link there (keep it private, it unlocks your purchase):', 'Aucun compte requis. Pour l\'utiliser sur un autre appareil ou navigateur, ouvrez ce lien (gardez-le privé : il déverrouille votre achat) :') });
        out.push({ button: { label: L(l, 'Restore my access', 'Restaurer mon accès'), url: restoreUrl(l, o.restoreSealed) } });
        if (o.plan && o.firstCharge) {
            out.push({ p: L(l,
                `You chose to continue monthly after your paid period: ${money(PLANS[o.plan].priceCents, l)}/month + tax, first charge on ${fmtDate(o.firstCharge, l)}. We will email you 7 days before that charge. The plan cancels itself if you don't use it for 30 days.`,
                `Vous avez choisi de continuer au mois après votre période payée : ${money(PLANS[o.plan].priceCents, l)}/mois + taxes, premier prélèvement le ${fmtDate(o.firstCharge, l)}. Nous vous écrirons 7 jours avant ce prélèvement. Le forfait s'annule tout seul après 30 jours sans utilisation.`) });
            if (o.cancelSealed) out.push({ button: { label: L(l, 'Cancel the monthly plan (one click)', 'Annuler le forfait mensuel (un clic)'), url: manageUrl(l, o.cancelSealed) } });
        } else if (o.product) {
            out.push({ p: L(l, 'This was a one-time payment. Nothing renews and there is nothing to cancel.', 'C\'était un paiement unique. Rien ne se renouvelle et il n\'y a rien à annuler.') });
        }
        out.push({ small: L(l, 'Changed your mind? Reply within 14 days for a full refund, no questions asked. Your receipt with GST/HST comes from Stripe in a separate email.', 'Vous avez changé d\'avis? Répondez dans les 14 jours pour un remboursement complet, sans questions. Votre reçu avec la TPS/TVH arrive de Stripe dans un courriel séparé.') });
        return out;
    };
    const subject = o.lang === 'fr' ? 'Votre achat pdfcanada.ca / Your pdfcanada.ca purchase' : 'Your pdfcanada.ca purchase / Votre achat pdfcanada.ca';
    return { subject, ...bilingual(o.lang, { en: blocks('en'), fr: blocks('fr') }) };
}

export function restoreEmail(lang: Lang, sealed: string) {
    const blocks = (l: Lang): Block[] => [
        { p: L(l, 'Here is your link to restore your pdfcanada.ca purchases on this device. It works on any device; keep it private.', 'Voici votre lien pour restaurer vos achats pdfcanada.ca sur cet appareil. Il fonctionne sur tout appareil; gardez-le privé.') },
        { button: { label: L(l, 'Restore my access', 'Restaurer mon accès'), url: restoreUrl(l, sealed) } },
        { small: L(l, 'Didn\'t ask for this? You can ignore this email; nothing changes.', 'Vous n\'avez rien demandé? Ignorez ce courriel; rien ne change.') },
    ];
    return { subject: lang === 'fr' ? 'Restaurer votre accès / Restore your access' : 'Restore your access / Restaurer votre accès', ...bilingual(lang, { en: blocks('en'), fr: blocks('fr') }) };
}

/** Day 75 / day 85 reminder. Nothing is charged unless the buyer clicks and pays. */
export function expiryReminderEmail(o: { lang: Lang; scope: Scope; exp: number; daysLeft: number; extendUrl: string | null; monthlyUrl: string | null; monthlyCents: number | null; unsubscribeUrl: string }) {
    const blocks = (l: Lang): Block[] => {
        const out: Block[] = [
            { p: L(l, `Your access ends on ${fmtDate(o.exp, l)} (${o.daysLeft} days left). Nothing will be charged: when it ends, it simply stops.`, `Votre accès se termine le ${fmtDate(o.exp, l)} (il reste ${o.daysLeft} jours). Rien ne sera facturé : à la fin, il s'arrête simplement.`) },
            { p: L(l, 'Still studying? Two ways to keep going, only if you want to:', 'Vous étudiez encore? Deux façons de continuer, seulement si vous le voulez :') },
        ];
        if (o.extendUrl) out.push({ button: { label: L(l, `+60 days, one-time ${money(1499, l)}`, `+60 jours, paiement unique de ${money(1499, l)}`), url: o.extendUrl } });
        if (o.monthlyUrl && o.monthlyCents) out.push({ button: { label: L(l, `Continue monthly: ${money(o.monthlyCents, l)}/month, cancel any time`, `Continuer au mois : ${money(o.monthlyCents, l)}/mois, annulable en tout temps`), url: o.monthlyUrl } });
        out.push({ small: L(l, `Prices before tax. Don't want these reminders? Turn them off: ${o.unsubscribeUrl}`, `Prix avant taxes. Vous ne voulez plus ces rappels? Désactivez-les : ${o.unsubscribeUrl}`) });
        return out;
    };
    return { subject: o.lang === 'fr' ? `Votre accès se termine dans ${o.daysLeft} jours` : `Your access ends in ${o.daysLeft} days`, ...bilingual(o.lang, { en: blocks('en'), fr: blocks('fr') }) };
}

/** Sent 7 days before the first monthly charge. */
export function firstChargeNoticeEmail(o: { lang: Lang; plan: PlanId; chargeOn: number; cancelSealed: string }) {
    const blocks = (l: Lang): Block[] => [
        { p: L(l, `Heads-up: your monthly plan (${PLANS[o.plan].name[l]}) starts on ${fmtDate(o.chargeOn, l)}. You will be charged ${money(PLANS[o.plan].priceCents, l)} + tax that day, then monthly until you cancel.`, `Rappel : votre forfait mensuel (${PLANS[o.plan].name[l]}) commence le ${fmtDate(o.chargeOn, l)}. Vous serez facturé ${money(PLANS[o.plan].priceCents, l)} + taxes ce jour-là, puis chaque mois jusqu'à l'annulation.`) },
        { p: L(l, 'Don\'t need it any more (or passed your exam)? Cancel in one click. You keep access until the end of what you already paid for.', 'Vous n\'en avez plus besoin (ou vous avez réussi votre examen)? Annulez en un clic. Vous gardez l\'accès jusqu\'à la fin de ce que vous avez déjà payé.') },
        { button: { label: L(l, 'Cancel the monthly plan', 'Annuler le forfait mensuel'), url: manageUrl(l, o.cancelSealed) } },
        { small: L(l, 'If you don\'t use it for 30 days, we cancel it for you. You can ask for the latest monthly charge to be refunded, no questions asked.', 'Si vous ne l\'utilisez pas pendant 30 jours, nous l\'annulons pour vous. Vous pouvez demander le remboursement du dernier prélèvement mensuel, sans questions.') },
    ];
    return { subject: o.lang === 'fr' ? 'Votre forfait mensuel commence dans 7 jours' : 'Your monthly plan starts in 7 days', ...bilingual(o.lang, { en: blocks('en'), fr: blocks('fr') }) };
}

export function inactivityWarningEmail(o: { lang: Lang; plan: PlanId; openUrl: string; cancelSealed: string }) {
    const blocks = (l: Lang): Block[] => [
        { p: L(l, `You haven't opened ${PLANS[o.plan].name[l]} for 30 days. If you don't use it in the next 7 days, we'll cancel the monthly plan for you, so you're never billed for something you don't use.`, `Vous n'avez pas ouvert ${PLANS[o.plan].name[l]} depuis 30 jours. Si vous ne l'utilisez pas dans les 7 prochains jours, nous annulerons le forfait mensuel pour vous : vous ne payez jamais pour un service inutilisé.`) },
        { button: { label: L(l, 'Keep it: open the app', 'Le garder : ouvrir l\'application'), url: o.openUrl } },
        { button: { label: L(l, 'Cancel now', 'Annuler maintenant'), url: manageUrl(l, o.cancelSealed) } },
    ];
    return { subject: o.lang === 'fr' ? 'Toujours besoin de votre forfait mensuel?' : 'Still need your monthly plan?', ...bilingual(o.lang, { en: blocks('en'), fr: blocks('fr') }) };
}

export function inactivityCancelledEmail(o: { lang: Lang; plan: PlanId; accessUntil: number }) {
    const blocks = (l: Lang): Block[] => [
        { p: L(l, `You haven't used ${PLANS[o.plan].name[l]} for 30 days, so we cancelled the monthly plan. There will be no further charges. You keep access until ${fmtDate(o.accessUntil, l)}.`, `Vous n'avez pas utilisé ${PLANS[o.plan].name[l]} depuis 30 jours; nous avons donc annulé le forfait mensuel. Aucun autre prélèvement. Vous gardez l'accès jusqu'au ${fmtDate(o.accessUntil, l)}.`) },
    ];
    return { subject: o.lang === 'fr' ? 'Forfait mensuel annulé (inutilisé)' : 'Monthly plan cancelled (not in use)', ...bilingual(o.lang, { en: blocks('en'), fr: blocks('fr') }) };
}

export function ownerReportEmail(lines: string[]) {
    const r = render([{ p: 'Packs billing health (last 30 days)' }, { list: lines }]);
    return { subject: 'pdfcanada Packs: billing health', ...r };
}
