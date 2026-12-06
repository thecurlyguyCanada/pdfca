'use client';
/**
 * The paid study app for one exam. Works without an account: the entitlement token on this device unlocks the
 * question bank, which is cached for offline use; progress lives in IndexedDB and syncs anonymously.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Printer, PartyPopper } from 'lucide-react';
import type { Attempt, Blueprint, ExamConfig, Item } from '@/lib/quiz/types';
import { t } from '@/lib/quiz/types';
import { readiness, suggestNext } from '@/lib/quiz/readiness';
import { updateSrs, dueItems, missedItems } from '@/lib/quiz/srs';
import { pickPractice } from '@/lib/quiz/selection';
import type { ExamId } from '@/lib/packs/catalog';
import { href, examPath, pagePath, type Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';
import { tokenFor, refreshTokens, expiredTokenFor, allTokens, type StoredToken } from '@/lib/packs/client/tokens';
import { loadProgress, saveProgress, syncProgress, loadDiag, loadCachedBank, type Progress, type CachedBank } from '@/lib/packs/client/progress';
import { fetchBank } from '@/lib/packs/client/bank';
import { track } from '@/lib/packs/client/analytics';
import { QuizRunner } from './quiz/QuizRunner';
import { MockExam } from './MockExam';
import { Flowsheet } from './Flowsheet';

type Tab = 'today' | 'practice' | 'mock' | 'review' | 'report';
const DAY = 86400;
const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);
const fmtDate = (sec: number, lang: Lang) => new Date(sec * 1000).toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { year: 'numeric', month: 'long', day: 'numeric' });

export function LearnerApp({ lang, exam, examName, config, blueprint, prices, monthlyEnabled }: {
    lang: Lang; exam: ExamId; examName: string; config: ExamConfig; blueprint: Blueprint;
    prices: { extensionCents: number; monthlyCents: number }; monthlyEnabled: boolean;
}) {
    const s = STR[lang];
    const scope = `exam:${exam}` as const;
    const [token, setToken] = useState<StoredToken | null | undefined>(undefined);
    const [bank, setBank] = useState<CachedBank | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<Progress | null>(null);
    const [synced, setSynced] = useState(false);
    const [tab, setTab] = useState<Tab>('today');
    const [session, setSession] = useState<{ items: Item[]; mode: Attempt['mode'] } | null>(null);
    const [mock, setMock] = useState(false);
    const [setSize, setSetSize] = useState(20);
    const [passed, setPassed] = useState<{ cancelled: number; reviewUrl: string | null } | null>(null);
    const [banner, setBanner] = useState<{ busy?: boolean; err?: string }>({});

    // 1. Token (refresh picks up renewals and extensions).
    useEffect(() => {
        (async () => {
            await refreshTokens();
            setToken(tokenFor(scope));
            fetch('/api/activity', { method: 'POST', headers: { authorization: `Bearer ${tokenFor(scope)?.token || ''}` } }).catch(() => undefined);
        })();
    }, [scope]);

    // 2. Bank (cache first, then network) and progress (local, diagnostic carried over, then sync).
    useEffect(() => {
        if (!token) return;
        let live = true;
        (async () => {
            const cached = await loadCachedBank(exam);
            if (cached && live) setBank(cached);
            if (!cached || Date.now() - cached.fetched > 12 * 3600_000) {
                const b = await fetchBank(exam, token.token).catch(() => null);
                if (!live) return;
                if (b === 'unauthorized') { setToken(null); return; }
                if (b) setBank(b); else if (!cached) setError(lang === 'fr' ? 'Impossible de charger les questions. Vérifiez votre connexion et réessayez.' : 'Questions could not load. Check your connection and try again.');
            }
            let p = await loadProgress(exam);
            const diag = await loadDiag(exam);
            if (diag?.attempts.length && !p.attempts.some((a) => a.mode === 'diag')) {
                p = { ...p, attempts: [...diag.attempts, ...p.attempts] };
                for (const a of diag.attempts) p.srs = updateSrs(p.srs, a.id, !!a.ok, a.t);
                p = await saveProgress(exam, p);
            }
            if (live) setProgress(p);
            const merged = await syncProgress(exam, token.token, p);
            if (live) { setProgress(merged); setSynced(merged !== p || merged.updated !== p.updated); }
        })();
        return () => { live = false; };
    }, [token, exam, lang]);

    const commit = useCallback((fn: (p: Progress) => Progress) => {
        setProgress((prev) => {
            if (!prev) return prev;
            const next = fn(prev);
            saveProgress(exam, next);
            return next;
        });
    }, [exam]);

    const record = useCallback((a: Attempt) => commit((p) => ({ ...p, attempts: [...p.attempts, a], srs: updateSrs(p.srs, a.id, !!a.ok, a.t) })), [commit]);
    const recordMany = useCallback((list: Attempt[]) => commit((p) => {
        let srs = p.srs;
        for (const a of list) srs = updateSrs(srs, a.id, !!a.ok, a.t);
        return { ...p, attempts: [...p.attempts, ...list], srs };
    }), [commit]);
    const toggleFlag = useCallback((id: string) => commit((p) => ({ ...p, flags: p.flags.includes(id) ? p.flags.filter((f) => f !== id) : [...p.flags, id] })), [commit]);

    const endSession = useCallback(() => {
        setSession(null);
        if (token && progress) syncProgress(exam, token.token, progress).then(setProgress);
        window.scrollTo({ top: 0 });
    }, [token, progress, exam]);

    const report = useMemo(() => (bank && progress ? readiness(progress.attempts, blueprint, bank.items) : null), [bank, progress, blueprint]);
    const suggested = useMemo(() => (bank && progress && report ? suggestNext(bank.items.filter((i) => !i.caseId), report, progress.attempts, progress.srs, 20, `next:${progress.attempts.length}`) : []), [bank, progress, report]);
    const byId = useMemo(() => new Map((bank?.items || []).map((i) => [i.id, i])), [bank]);
    const due = useMemo(() => (progress ? dueItems(progress.srs).map((id) => byId.get(id)).filter(Boolean) as Item[] : []), [progress, byId]);
    const missed = useMemo(() => (progress ? missedItems(progress.srs).map((id) => byId.get(id)).filter(Boolean) as Item[] : []), [progress, byId]);
    const flagged = useMemo(() => (progress ? progress.flags.map((id) => byId.get(id)).filter(Boolean) as Item[] : []), [progress, byId]);
    const catName = (id: string) => t(blueprint.categories.find((c) => c.id === id)?.name, lang);

    // Case items are practised as whole cases, in step order.
    const withCases = (list: Item[]) => {
        if (!bank) return list;
        const out: Item[] = []; const seen = new Set<string>();
        for (const it of list) {
            if (seen.has(it.id)) continue;
            if (it.caseId) for (const c of bank.items.filter((x) => x.caseId === it.caseId)) { if (!seen.has(c.id)) { seen.add(c.id); out.push(c); } }
            else { seen.add(it.id); out.push(it); }
        }
        return out;
    };

    const daysLeft = token ? Math.ceil((token.exp - Date.now() / 1000) / DAY) : 0;

    const continueAccess = async (kind: 'extension' | 'monthly') => {
        setBanner({ busy: true });
        try {
            const r = await fetch('/api/continue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, scope, tokens: allTokens().map((x) => x.token), lang }) });
            const j = await r.json();
            if (!r.ok || !j.url) throw new Error();
            window.location.assign(j.url);
        } catch { setBanner({ err: s.checkoutFailed }); }
    };

    const markPassed = async () => {
        track('passed_clicked', { exam });
        try {
            const r = await fetch('/api/subscription', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'passed', scope, tokens: allTokens().map((x) => x.token), lang }) });
            const j = await r.json().catch(() => ({}));
            setPassed({ cancelled: j.cancelled || 0, reviewUrl: j.reviewUrl || null });
        } catch { setPassed({ cancelled: 0, reviewUrl: null }); }
    };

    // ----- states without access -----
    if (token === undefined) return <p aria-live="polite" className="text-pack-muted">{s.loadingBank}</p>;
    if (token === null) {
        const old = expiredTokenFor(scope);
        return (
            <div className="max-w-[60ch] rounded-lg border-2 border-pack-ink p-6">
                <h2 className="text-[1.35rem] font-bold">{old ? (lang === 'fr' ? 'Votre accès est terminé' : 'Your access has ended') : s.noAccess}</h2>
                <p className="mt-2">{old ? (lang === 'fr' ? 'Vos progrès restent dans ce navigateur. Prolongez de 60 jours ou reprenez l’accès pour continuer là où vous étiez.' : 'Your progress stays in this browser. Extend by 60 days or buy access again to pick up where you were.') : s.noAccessHelp}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                    {old && <button type="button" className="pack-btn" onClick={() => continueAccess('extension')}>{s.extend60(money(prices.extensionCents, lang))}</button>}
                    <Link href={href(lang, pagePath(lang, 'restore'))} className={old ? 'pack-btn-quiet' : 'pack-btn'}>{s.restoreCta}</Link>
                    <Link href={href(lang, examPath(lang, exam))} className="pack-btn-quiet">{lang === 'fr' ? 'Voir les prix' : 'See prices'}</Link>
                </div>
                {banner.err && <p role="alert" className="mt-3 font-bold text-pack-bad">{banner.err}</p>}
            </div>
        );
    }
    if (error && !bank) return <p role="alert" className="font-bold text-pack-bad">{error}</p>;
    if (!bank || !progress || !report) return <p aria-live="polite" className="text-pack-muted">{s.loadingBank}</p>;

    // ----- an active session -----
    if (mock) return <MockExam lang={lang} items={bank.items} cases={bank.cases} config={config} blueprint={blueprint} onAttempts={recordMany} onExit={() => { setMock(false); endSession(); }} />;
    if (session) {
        return (
            <div className="max-w-3xl">
                <button type="button" className="mb-4 text-[0.95rem] text-pack-teal underline" onClick={endSession}>{lang === 'fr' ? 'Arrêter la série' : 'Stop this set'}</button>
                <QuizRunner items={session.items} cases={bank.cases} lang={lang} exam={config} mode={session.mode} onAnswer={record} onFinish={endSession} flags={progress.flags} onFlag={toggleFlag} finishLabel={lang === 'fr' ? 'Terminer la série' : 'Finish this set'} />
            </div>
        );
    }

    const start = (items: Item[], mode: Attempt['mode'] = 'practice') => { if (items.length) { setSession({ items: withCases(items), mode }); window.scrollTo({ top: 0 }); } };
    const tabs: Tab[] = ['today', 'practice', 'mock', 'review', 'report'];

    return (
        <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-[0.95rem] text-pack-muted">
                <span>{s.accessUntil(fmtDate(token.exp, lang))}</span>
                <span>{synced ? s.syncOn : s.syncOff}</span>
            </div>

            {daysLeft <= 15 && (
                <section aria-label={lang === 'fr' ? 'Fin de l’accès' : 'Access ending'} className="mb-8 rounded-lg border-2 border-pack-amber bg-pack-amberWash p-5">
                    <p className="font-bold text-pack-ink">{s.expiryBanner(daysLeft)}</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                        <button type="button" disabled={banner.busy} className="pack-btn" onClick={() => continueAccess('extension')}>{s.extend60(money(prices.extensionCents, lang))}</button>
                        {monthlyEnabled && <button type="button" disabled={banner.busy} className="pack-btn-quiet" onClick={() => continueAccess('monthly')}>{s.goMonthly(money(prices.monthlyCents, lang))}</button>}
                    </div>
                    {monthlyEnabled && <p className="mt-2 text-[0.9rem] text-pack-ink">{s.monthlyTerms}</p>}
                    {banner.err && <p role="alert" className="mt-2 font-bold text-pack-bad">{banner.err}</p>}
                </section>
            )}

            <div role="tablist" aria-label={s.appTitle} className="mb-8 flex gap-1 overflow-x-auto border-b-2 border-pack-rule">
                {tabs.map((k, i) => (
                    <button key={k} id={`tab-${k}`} role="tab" type="button" aria-selected={tab === k} aria-controls={`panel-${k}`} tabIndex={tab === k ? 0 : -1}
                        onClick={() => setTab(k)}
                        onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; setTab(n); document.getElementById(`tab-${n}`)?.focus(); } }}
                        className={`-mb-0.5 min-h-[48px] whitespace-nowrap border-b-[3px] px-4 text-[1.02rem] ${tab === k ? 'border-pack-teal font-bold text-pack-ink' : 'border-transparent text-pack-muted hover:text-pack-ink'}`}>
                        {s.tabs[k]}
                    </button>
                ))}
                <Link href={href(lang, examPath(lang, exam, 'printable'))} className="-mb-0.5 ml-auto inline-flex min-h-[48px] items-center gap-1.5 whitespace-nowrap border-b-[3px] border-transparent px-4 text-pack-muted hover:text-pack-ink">
                    <Printer aria-hidden className="h-4 w-4" />{s.tabs.print}
                </Link>
            </div>

            <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
                {tab === 'today' && (
                    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
                        <div>
                            <h2 className="text-[1.5rem] font-bold">{s.suggested(suggested.length)}</h2>
                            <p className="mt-1 max-w-[64ch] text-pack-muted">{s.suggestedHelp}</p>
                            <ul className="mt-4 divide-y divide-pack-rule border-y border-pack-rule">
                                {Object.entries(suggested.reduce<Record<string, number>>((m, it) => ({ ...m, [it.category]: (m[it.category] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
                                    <li key={c} className="flex justify-between py-2"><span>{catName(c)}</span><span className="tabular-nums text-pack-muted">{s.questions(n)}</span></li>
                                ))}
                            </ul>
                            <button type="button" className="pack-btn mt-5" onClick={() => start(suggested)}>{s.startSet}</button>
                            {due.length > 0 && (
                                <p className="mt-6">
                                    <button type="button" className="pack-btn-quiet" onClick={() => start(due.slice(0, 40), 'review')}>{s.dueToday(due.length)}</button>
                                </p>
                            )}
                        </div>
                        <aside>
                            <p className="font-bold">{s.levelLabel[report.level]}</p>
                            <p className="mt-1 text-[0.9rem] text-pack-muted">{s.levelNote}</p>
                            <p className="mt-4 text-[0.95rem]">{lang === 'fr' ? `${report.answered} questions différentes répondues sur ${bank.items.length}.` : `${report.answered} of ${bank.items.length} questions answered.`}</p>
                            <PassedBox lang={lang} passed={passed} onPassed={markPassed} />
                        </aside>
                    </div>
                )}

                {tab === 'practice' && (
                    <div>
                        <div className="mb-5 flex flex-wrap items-center gap-3">
                            <label htmlFor="set-size" className="font-bold">{s.setSize}</label>
                            <select id="set-size" value={setSize} onChange={(e) => setSetSize(Number(e.target.value))} className="min-h-[44px] rounded-md border-2 border-pack-rule bg-white px-3">
                                {[10, 20, 40, 75].map((n) => <option key={n} value={n}>{n}</option>)}
                            </select>
                        </div>
                        <h2 className="mb-3 text-[1.3rem] font-bold">{s.byArea}</h2>
                        <ul className="divide-y divide-pack-rule border-y border-pack-rule">
                            {report.categories.map((c) => (
                                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                    <span>
                                        <span className="block">{catName(c.id)}</span>
                                        <span className="block text-[0.88rem] text-pack-muted">{lang === 'fr' ? `${c.seen} sur ${c.total} répondues` : `${c.seen} of ${c.total} answered`}{c.score !== null ? ` · ${Math.round(c.score * 100)}%` : ''}</span>
                                    </span>
                                    <button type="button" className="pack-btn-quiet" disabled={!c.total}
                                        onClick={() => start(pickPractice(bank.items.filter((i) => !i.caseId || i.ncjmm === 'recognize-cues'), { category: c.id, count: setSize, exclude: new Set(progress.attempts.map((a) => a.id)), seed: `p:${c.id}:${Date.now()}` }))}>
                                        {s.startSet}
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <button type="button" className="pack-btn mt-6" onClick={() => start(pickPractice(bank.items.filter((i) => !i.caseId), { count: setSize, exclude: new Set(progress.attempts.map((a) => a.id)), seed: `mix:${Date.now()}` }))}>
                            {lang === 'fr' ? 'Série mixte' : 'Mixed set'}
                        </button>
                    </div>
                )}

                {tab === 'mock' && <MockIntro lang={lang} config={config} onStart={() => { setMock(true); window.scrollTo({ top: 0 }); }} total={bank.items.length} />}

                {tab === 'review' && (
                    <div className="space-y-8">
                        {[{ label: s.reviewDue, list: due, mode: 'review' as const }, { label: s.reviewMissed, list: missed, mode: 'review' as const }, { label: s.reviewFlagged, list: flagged, mode: 'practice' as const }].map((g) => (
                            <section key={g.label}>
                                <h2 className="text-[1.25rem] font-bold">{g.label} <span className="font-normal text-pack-muted">({g.list.length})</span></h2>
                                {g.list.length ? <button type="button" className="pack-btn-quiet mt-3" onClick={() => start(g.list.slice(0, 50), g.mode)}>{s.startSet}</button> : <p className="mt-2 text-pack-muted">{s.nothingHere}</p>}
                            </section>
                        ))}
                    </div>
                )}

                {tab === 'report' && (
                    <div className="max-w-4xl">
                        <h2 className="text-[1.5rem] font-bold">{s.levelLabel[report.level]}</h2>
                        <p className="mt-1 max-w-[68ch] text-[0.95rem] text-pack-muted">{s.levelNote}</p>
                        <div className="mt-6"><Flowsheet rows={report.categories.map((c) => ({ id: c.id, name: catName(c.id), weight: c.weight, score: c.score, seen: c.seen, total: c.total }))} lang={lang} mode="scores" caption={s.tabs.report} /></div>
                        {report.trend.length > 1 && (
                            <>
                                <h3 className="mt-8 text-[1.2rem] font-bold">{lang === 'fr' ? 'Exactitude par jour' : 'Accuracy by day'}</h3>
                                <table className="mt-3 w-full max-w-xl border-collapse text-[0.95rem]">
                                    <caption className="sr-only">{lang === 'fr' ? 'Exactitude par jour' : 'Accuracy by day'}</caption>
                                    <thead><tr className="border-b-2 border-pack-ink text-left"><th scope="col" className="py-1">{lang === 'fr' ? 'Jour' : 'Day'}</th><th scope="col">{lang === 'fr' ? 'Réponses' : 'Answers'}</th><th scope="col" className="text-right">%</th></tr></thead>
                                    <tbody>{report.trend.slice(-14).map((d) => <tr key={d.day} className="border-b border-pack-rule"><th scope="row" className="py-1 text-left font-normal">{d.day}</th><td className="tabular-nums">{d.n}</td><td className="text-right tabular-nums">{Math.round(d.score * 100)}%</td></tr>)}</tbody>
                                </table>
                            </>
                        )}
                        {report.weakest.length > 0 && (
                            <>
                                <h3 className="mt-8 text-[1.2rem] font-bold">{s.weakest}</h3>
                                <ul className="mt-2 list-disc pl-6">{report.weakest.map((c) => <li key={c}>{catName(c)}</li>)}</ul>
                            </>
                        )}
                        <button type="button" className="pack-btn mt-6" onClick={() => start(suggested)}>{s.suggested(suggested.length)}</button>
                    </div>
                )}
            </div>
        </div>
    );
}

function MockIntro({ lang, config, onStart, total }: { lang: Lang; config: ExamConfig; onStart: () => void; total: number }) {
    const s = STR[lang];
    return (
        <div className="max-w-[68ch]">
            <p className="text-[1.15rem]">{s.mockIntro(Math.min(config.mock.items, total), config.mock.minutes)}</p>
            <p className="mt-2 text-[0.95rem] text-pack-muted">{t(config.mock.note, lang)}</p>
            <button type="button" className="pack-btn mt-5" onClick={onStart}>{s.mockStart}</button>
        </div>
    );
}

function PassedBox({ lang, passed, onPassed }: { lang: Lang; passed: { cancelled: number; reviewUrl: string | null } | null; onPassed: () => void }) {
    const s = STR[lang];
    if (passed) {
        return (
            <div role="status" className="mt-8 rounded-lg border-2 border-pack-ok bg-pack-okWash p-4">
                <p className="flex items-center gap-2 font-bold text-pack-ok"><PartyPopper aria-hidden className="h-5 w-5" />{passed.cancelled ? s.passedConfirm : s.passedNoPlan}</p>
                {passed.reviewUrl && <p className="mt-2">{s.passedReview} <a href={passed.reviewUrl} target="_blank" rel="noopener noreferrer" className="text-pack-teal underline">{lang === 'fr' ? 'Laisser un avis' : 'Leave a review'}</a></p>}
            </div>
        );
    }
    return <button type="button" className="pack-btn-quiet mt-8 w-full" onClick={onPassed}>{s.passedBtn}</button>;
}
