import { readCap } from '@/lib/packs/links.server';
import { kvSet } from '@/lib/packs/kv.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const page = (body: string) => new Response(`<!doctype html><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><body style="font-family:system-ui;max-width:520px;margin:48px auto;padding:0 16px;line-height:1.5">${body}</body>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

/** GET shows a button (so link scanners can't unsubscribe anyone); POST turns reminders off. */
export async function GET(req: Request) {
    const c = new URL(req.url).searchParams.get('c') || '';
    if (!readCap(c, 'remind')) return page('<p>This link has expired. / Ce lien a expiré.</p>');
    const esc = c.replace(/[^A-Za-z0-9_-]/g, '');
    return page(`<form method="post"><input type="hidden" name="c" value="${esc}"><p>Stop "access ending" reminders for this purchase?<br>Arrêter les rappels de fin d'accès pour cet achat?</p><button style="padding:10px 16px;font-size:16px">Stop reminders / Arrêter les rappels</button></form>`);
}

export async function POST(req: Request) {
    const form = await req.formData();
    const cap = readCap(String(form.get('c') || ''), 'remind');
    if (!cap) return page('<p>This link has expired. / Ce lien a expiré.</p>');
    await kvSet(`noremind:${cap.eh}`, '1', 400 * 86400);
    return page('<p>Done: no more reminders. / C\'est fait : plus de rappels.</p>');
}
