'use client';
/**
 * Timed mock exam. Answers are not revealed until the end, like the real exam. The difficulty of the next question
 * follows your answers (an adaptive-style ramp, not the real exam's algorithm). The timer can be paused
 * (WCAG 2.2.1); it is a study aid, never a sales device.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Attempt, Blueprint, CaseStudy, ExamConfig, Item, Response } from '@/lib/quiz/types';
import { t } from '@/lib/quiz/types';
import { isAnswered, scoreItem, type Score } from '@/lib/quiz/scoring';
import { planMock, startMock, recordMock, nextMockItems, type MockState } from '@/lib/quiz/selection';
import type { Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';
import { ItemView } from './quiz/ItemView';
import { startResponse, toAttempt } from './quiz/QuizRunner';
import { Flowsheet } from './Flowsheet';
import { track } from '@/lib/packs/client/analytics';

interface Answered { item: Item; response: Response; score: Score }

export function MockExam({ lang, items, cases, config, blueprint, onAttempts, onExit }: {
    lang: Lang; items: Item[]; cases: CaseStudy[]; config: ExamConfig; blueprint: Blueprint; onAttempts: (a: Attempt[]) => void; onExit: () => void;
}) {
    const s = STR[lang];
    const [state, setState] = useState<MockState | null>(null);
    const [queue, setQueue] = useState<Item[]>([]);
    const [response, setResponse] = useState<Response | null>(null);
    const [answered, setAnswered] = useState<Answered[]>([]);
    const [secondsLeft, setSecondsLeft] = useState(config.mock.minutes * 60);
    const [paused, setPaused] = useState(false);
    const [done, setDone] = useState(false);
    const [review, setReview] = useState<number | null>(null);
    const headRef = useRef<HTMLHeadingElement>(null);
    const current = queue[0];

    const begin = () => {
        const plan = planMock(items, cases, config, blueprint, `mock:${Date.now()}`);
        const st = startMock(plan);
        const first = nextMockItems(st, items);
        setState(st); setQueue(first); setResponse(first[0] ? startResponse(first[0]) : null);
    };

    useEffect(() => {
        if (!state || done || paused) return;
        const id = setInterval(() => setSecondsLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
        return () => clearInterval(id);
    }, [state, done, paused]);

    useEffect(() => { if (state && !done && secondsLeft === 0) finish(); }); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!state || done) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [state, done]);

    const finish = (list = answered) => {
        setDone(true);
        onAttempts(list.map((a) => ({ ...toAttempt(a.item, a.score, 'mock') })));
        track('mock_completed', { exam: config.id, answered: list.length });
        window.scrollTo({ top: 0 });
    };

    const submit = () => {
        if (!state || !current || !response) return;
        const sc = scoreItem(current, response, config);
        const list = [...answered, { item: current, response, score: sc }];
        setAnswered(list);
        let st = recordMock(state, current.id, sc.correct);
        let q = queue.slice(1);
        if (!q.length) q = nextMockItems(st, items);
        if (!q.length) { setState(st); finish(list); return; }
        // Case items arrive as a block of 6: mark the whole block served so it is not picked again.
        for (const it of q) if (!st.served.includes(it.id)) st = { ...st, served: [...st.served, it.id] };
        setState(st); setQueue(q); setResponse(startResponse(q[0]));
        requestAnimationFrame(() => headRef.current?.focus());
    };

    const mm = Math.floor(secondsLeft / 60); const ss = secondsLeft % 60;
    const clock = `${String(Math.floor(mm / 60))}:${String(mm % 60).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    const byCat = useMemo(() => {
        const m = new Map<string, { e: number; x: number; n: number }>();
        for (const a of answered) { const c = m.get(a.item.category) || { e: 0, x: 0, n: 0 }; c.e += a.score.earned; c.x += a.score.max; c.n++; m.set(a.item.category, c); }
        return m;
    }, [answered]);

    if (!state) {
        return (
            <div className="max-w-[68ch]">
                <p className="text-[1.15rem]">{s.mockIntro(Math.min(config.mock.items, items.length), config.mock.minutes)}</p>
                <p className="mt-2 text-[0.95rem] text-pack-muted">{t(config.mock.note, lang)}</p>
                <button type="button" className="pack-btn mt-5" onClick={begin}>{s.mockStart}</button>
            </div>
        );
    }

    if (done) {
        const correct = answered.filter((a) => a.score.correct).length;
        const rows = blueprint.categories.map((c) => { const v = byCat.get(c.id); return { id: c.id, name: t(c.name, lang), weight: c.weight, score: v && v.x ? v.e / v.x : null, seen: v?.n || 0 }; });
        if (review !== null) {
            const a = answered[review];
            return (
                <div className="max-w-3xl">
                    <button type="button" className="mb-4 text-pack-teal underline" onClick={() => setReview(null)}>{lang === 'fr' ? 'Retour aux résultats' : 'Back to results'}</button>
                    <ItemView item={a.item} lang={lang} response={a.response} onChange={() => undefined} revealed score={a.score} caseStudy={a.item.caseId ? cases.find((c) => c.id === a.item.caseId) : null} position={s.question(review + 1, answered.length)} />
                    <div className="mt-6 flex gap-3">
                        <button type="button" className="pack-btn-quiet" disabled={review === 0} onClick={() => setReview(review - 1)}>{lang === 'fr' ? 'Précédente' : 'Previous'}</button>
                        <button type="button" className="pack-btn" disabled={review === answered.length - 1} onClick={() => setReview(review + 1)}>{s.next}</button>
                    </div>
                </div>
            );
        }
        return (
            <div>
                <h2 className="text-[1.6rem] font-bold">{s.mockDone}</h2>
                <p className="mt-2 text-[1.15rem]">{lang === 'fr' ? `${correct} bonnes réponses sur ${answered.length}.` : `${correct} of ${answered.length} fully correct.`}</p>
                <p className="mt-1 max-w-[68ch] text-[0.95rem] text-pack-muted">{s.levelNote}</p>
                <div className="mt-6 max-w-3xl"><Flowsheet rows={rows} lang={lang} mode="scores" caption={s.mockDone} /></div>
                <h3 className="mt-8 text-[1.2rem] font-bold">{lang === 'fr' ? 'Revoir chaque question' : 'Review each question'}</h3>
                <ol className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
                    {answered.map((a, i) => (
                        <li key={a.item.id}>
                            <button type="button" onClick={() => setReview(i)} aria-label={`${s.question(i + 1, answered.length)}: ${a.score.correct ? s.correct : s.incorrect}`}
                                className={`h-11 w-full rounded-md border-2 font-bold tabular-nums ${a.score.correct ? 'border-pack-ok text-pack-ok' : 'border-pack-bad text-pack-bad'}`}>
                                {i + 1}<span aria-hidden>{a.score.correct ? '✓' : '✗'}</span>
                            </button>
                        </li>
                    ))}
                </ol>
                <button type="button" className="pack-btn-quiet mt-8" onClick={onExit}>{lang === 'fr' ? 'Terminer' : 'Done'}</button>
            </div>
        );
    }

    const cs = current?.caseId ? cases.find((c) => c.id === current.caseId) ?? null : null;
    return (
        <div className="max-w-3xl">
            <div className="sticky top-0 z-20 -mx-4 mb-5 flex items-center justify-between gap-3 border-b border-pack-rule bg-white px-4 py-2">
                <h2 ref={headRef} tabIndex={-1} className="text-[1rem] font-bold outline-none">{s.question(answered.length + 1, state.plan.total)}</h2>
                <div className="flex items-center gap-2">
                    <span className="tabular-nums" role="timer" aria-label={s.timeLeft}>{paused ? `${s.pause} · ` : ''}{clock}</span>
                    <button type="button" className="min-h-[44px] rounded-md px-3 text-pack-teal underline" onClick={() => setPaused(!paused)}>{paused ? s.resume : s.pause}</button>
                </div>
            </div>
            {paused ? (
                <p className="py-16 text-center text-[1.2rem]">{s.pause}</p>
            ) : current && response ? (
                <>
                    <ItemView key={current.id} item={current} lang={lang} response={response} onChange={setResponse} revealed={false} caseStudy={cs} />
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                        <button type="button" className="pack-btn" disabled={!isAnswered(current, response)} onClick={submit}>{s.next}</button>
                        <button type="button" className="text-[0.95rem] text-pack-muted underline" onClick={() => finish()}>{s.endMock}</button>
                    </div>
                </>
            ) : null}
        </div>
    );
}
