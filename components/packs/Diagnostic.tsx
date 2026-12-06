'use client';
/**
 * Free diagnostic: 25 questions across the blueprint, answer and reason after each. Then: where you stand by area,
 * a 14-day study plan built from those answers, and the option to keep going. Answers stay in this browser and
 * carry into the full app after purchase. The price is visible from the first screen; nothing is hidden until the end.
 */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Attempt, Blueprint, CaseStudy, ExamConfig, Item } from '@/lib/quiz/types';
import { t } from '@/lib/quiz/types';
import { readiness } from '@/lib/quiz/readiness';
import type { ExamId } from '@/lib/packs/catalog';
import { href, examPath, type Lang } from '@/lib/packs/routes';
import { STR } from '@/lib/packs/strings';
import { loadDiag, saveDiag } from '@/lib/packs/client/progress';
import { tokenFor } from '@/lib/packs/client/tokens';
import { track } from '@/lib/packs/client/analytics';
import { QuizRunner } from './quiz/QuizRunner';
import { Flowsheet } from './Flowsheet';
import { CheckoutBox, type CheckoutChoice } from './CheckoutBox';
import { studyPlan } from '@/lib/packs/studyPlan';

export function pseudoItems(totals: Record<string, number>) {
    return Object.entries(totals).flatMap(([category, n]) => Array.from({ length: n }, (_, i) => ({ id: `${category}#${i}`, category })));
}


export function Diagnostic({ lang, exam, examName, config, blueprint, items, cases, catTotals, choices, monthlyEnabled, launched, drafts }: {
    lang: Lang; exam: ExamId; examName: string; config: Pick<ExamConfig, 'scoring' | 'mock'>; blueprint: Blueprint; items: Item[]; cases: CaseStudy[];
    catTotals: Record<string, number>; choices: CheckoutChoice[]; monthlyEnabled: boolean; launched: boolean; drafts: boolean;
}) {
    const s = STR[lang];
    const [attempts, setAttempts] = useState<Attempt[] | null>(null);
    const [phase, setPhase] = useState<'intro' | 'quiz' | 'results'>('intro');
    const [hasAccess, setHasAccess] = useState(false);

    useEffect(() => {
        loadDiag(exam).then((d) => {
            const a = (d?.attempts || []).filter((x) => items.some((i) => i.id === x.id));
            setAttempts(a);
            if (d?.finished && a.length >= items.length) setPhase('results');
        });
        setHasAccess(!!tokenFor(`exam:${exam}`));
    }, [exam, items]);

    const record = (a: Attempt) => {
        setAttempts((prev) => {
            const next = [...(prev || []).filter((x) => x.id !== a.id), a];
            saveDiag(exam, { attempts: next, finished: 0 });
            return next;
        });
    };
    const finish = () => {
        setAttempts((prev) => { saveDiag(exam, { attempts: prev || [], finished: Date.now() }); return prev; });
        track('diagnostic_completed', { exam, answered: attempts?.length || 0 });
        setPhase('results');
        window.scrollTo({ top: 0 });
    };

    const report = useMemo(() => (attempts ? readiness(attempts, blueprint, pseudoItems(catTotals)) : null), [attempts, blueprint, catTotals]);
    const catName = (id: string) => t(blueprint.categories.find((c) => c.id === id)?.name, lang);

    if (!items.length) return <p className="max-w-[68ch] text-[1.1rem]">{s.diagEmpty}</p>;
    if (!attempts) return <p aria-live="polite" className="text-pack-muted">{s.loadingBank}</p>;

    if (phase === 'intro') {
        const done = attempts.length;
        const startAt = items.findIndex((i) => !attempts.some((a) => a.id === i.id));
        return (
            <div className="max-w-[68ch]">
                {drafts && <p className="mb-5 rounded-md bg-pack-amberWash px-4 py-3 text-pack-amber">{s.draftBanner}</p>}
                <p className="text-[1.15rem] leading-relaxed">{s.diagIntro(items.length)}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                    {done > 0 && startAt >= 0 ? (
                        <>
                            <button type="button" className="pack-btn" onClick={() => setPhase('quiz')}>{s.diagResume} ({done}/{items.length})</button>
                            <button type="button" className="pack-btn-quiet" onClick={() => { setAttempts([]); saveDiag(exam, { attempts: [], finished: 0 }); setPhase('quiz'); }}>{s.diagRestart}</button>
                        </>
                    ) : (
                        <button type="button" className="pack-btn" onClick={() => { track('diagnostic_started', { exam }); setPhase('quiz'); }}>{s.diagStart}</button>
                    )}
                </div>
            </div>
        );
    }

    if (phase === 'quiz') {
        const startAt = Math.max(0, items.findIndex((i) => !attempts.some((a) => a.id === i.id)));
        return (
            <div className="max-w-3xl">
                {drafts && <p className="mb-5 rounded-md bg-pack-amberWash px-4 py-3 text-pack-amber">{s.draftBanner}</p>}
                <QuizRunner items={items} cases={cases} lang={lang} exam={config} mode="diag" startAt={startAt} onAnswer={record} onFinish={finish} />
            </div>
        );
    }

    // Results
    const r = report!;
    const rows = r.categories.map((c) => ({ id: c.id, name: catName(c.id), weight: c.weight, score: c.score, seen: c.seen }));
    const plan = studyPlan(lang, rows, config.mock);
    const correct = attempts.filter((a) => a.ok).length;
    return (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div>
                <h2 className="text-[1.6rem] font-bold">{s.resultsTitle}</h2>
                <p className="mt-2 text-[1.15rem]">
                    {lang === 'fr' ? `${correct} bonnes réponses sur ${attempts.length}.` : `${correct} of ${attempts.length} fully correct.`}{' '}
                    <strong>{s.levelLabel[r.level]}</strong>
                </p>
                <p className="mt-1 max-w-[68ch] text-[0.95rem] text-pack-muted">{s.levelNote}</p>
                <div className="mt-6"><Flowsheet rows={rows} lang={lang} mode="scores" caption={s.resultsTitle} /></div>

                <h2 className="mt-10 text-[1.4rem] font-bold">{s.planTitle}</h2>
                <p className="mt-1 max-w-[68ch] text-pack-muted">{s.planIntro}</p>
                <ol className="mt-4 border-l-2 border-pack-teal">
                    {plan.map((p) => (
                        <li key={p.days} className="relative pb-4 pl-5 last:pb-0">
                            <span aria-hidden className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-pack-teal bg-white" />
                            <span className="block font-bold">{s.planDay(p.days)}</span>
                            <span className="block max-w-[64ch]">{p.text}</span>
                        </li>
                    ))}
                </ol>
                <button type="button" className="mt-6 text-[0.95rem] text-pack-muted underline underline-offset-2" onClick={() => { setAttempts([]); saveDiag(exam, { attempts: [], finished: 0 }); setPhase('intro'); }}>{s.diagRestart}</button>
            </div>
            <div className="lg:sticky lg:top-24 lg:self-start">
                {hasAccess ? (
                    <div className="rounded-lg border-2 border-pack-teal p-5">
                        <p className="font-bold">{examName}</p>
                        <Link href={href(lang, examPath(lang, exam, 'app'))} className="pack-btn mt-3 w-full">{s.tabs.today}</Link>
                    </div>
                ) : (
                    <>
                        <p className="mb-3 font-bold">{s.unlockTitle}</p>
                        <p className="mb-4 text-[0.95rem] text-pack-muted">{s.unlockCarry}</p>
                        <CheckoutBox lang={lang} choices={choices} monthlyEnabled={monthlyEnabled} launched={launched} returnPath={`/${lang}/${examPath(lang, exam, 'diagnostic')}`} />
                    </>
                )}
            </div>
        </div>
    );
}
