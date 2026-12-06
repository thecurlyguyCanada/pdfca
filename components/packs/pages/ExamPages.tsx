/** Server-rendered pages for Pack A (exam prep), shared by the English and French route folders. */
import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClipboardList, Timer, LineChart, Printer, WifiOff, Repeat } from 'lucide-react';
import type { Metadata } from 'next';
import { EXAM_IDS, PRODUCTS, PLANS, type ExamId, type ProductId } from '@/lib/packs/catalog';
import { blueprint, diagnosticItems, sampleItems } from '@/lib/packs/bank.server';
import { examChoices, examFacts, isMonthlyOn, packMetadata, printableContent } from '@/lib/packs/pages.server';
import { examCopy } from '@/lib/packs/examCopy';
import { DISCLAIMER_A, STR } from '@/lib/packs/strings';
import { EXAM_SLUGS, examFromSlug, examPath, href, pagePath, subFromSlug, absolute, type ExamSub, type Lang } from '@/lib/packs/routes';
import { t } from '@/lib/quiz/types';
import type { Item } from '@/lib/quiz/types';
import reviewers from '@/content/packs/reviewers.json';
import { PackFrame, breadcrumbLd, faqLd } from '../PackFrame';
import { Flowsheet } from '../Flowsheet';
import { CheckoutBox } from '../CheckoutBox';
import { SampleTry } from '../SampleTry';
import { Diagnostic } from '../Diagnostic';
import { LearnerApp } from '../LearnerApp';
import { Printables, type SkillsDoc, type CheatDoc } from '../Printables';

const money = (c: number, lang: Lang) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'currency', currency: 'CAD' }).format(c / 100);
const hubPath = (lang: Lang) => pagePath(lang, 'examHub');

export const examStaticParams = (lang: Lang) => EXAM_IDS.map((e) => ({ exam: EXAM_SLUGS[e][lang] }));
export const subStaticParams = (lang: Lang) => EXAM_IDS.flatMap((e) => (['diagnostic', 'app', 'printable', 'practice-questions'] as ExamSub[]).map((sub) => ({ exam: EXAM_SLUGS[e][lang], sub: examPath(lang, e, sub).split('/').pop()! })));

function resolve(lang: Lang, slug: string): ExamId {
    const exam = examFromSlug(lang, slug);
    if (!exam) notFound();
    return exam;
}

const crumbs = (lang: Lang, extra: { name: string; href?: string }[] = []) => [
    { name: STR[lang].home, href: `/${lang}` },
    { name: STR[lang].examPrep, href: href(lang, hubPath(lang)) },
    ...extra,
];

// ---------- Hub ----------
export function hubMetadata(lang: Lang): Metadata {
    const fr = lang === 'fr';
    return packMetadata({
        lang, en: pagePath('en', 'examHub'), fr: pagePath('fr', 'examHub'),
        title: fr ? 'Préparation aux examens PSSP, REx-PN et NCLEX-RN | pdfcanada.ca' : 'PSW, REx-PN and NCLEX-RN Exam Prep for Canada | pdfcanada.ca',
        description: fr ? 'Questions de pratique originales avec explications et sources pour l’examen PSSP de la NACC, le REx-PN et le NCLEX-RN. Diagnostic gratuit, paiement unique, sans compte.' : 'Original practice questions with rationales and sources for the NACC PSW exam, REx-PN and NCLEX-RN. Free diagnostic, one-time price, no account.',
    });
}

export function HubPage({ lang }: { lang: Lang }) {
    const fr = lang === 'fr';
    const s = STR[lang];
    return (
        <PackFrame lang={lang} crumbs={crumbs(lang)} disclaimer={DISCLAIMER_A[lang]} jsonLd={[breadcrumbLd([{ name: s.home, url: `${absolute(lang, '')}` }, { name: s.examPrep, url: absolute(lang, hubPath(lang)) }])]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                <h1 className="max-w-[20ch] text-[2.4rem] font-bold leading-[1.1] sm:text-[3rem]">{fr ? 'Préparation aux examens de soins, sans compte' : 'Nursing and care exam prep, no account needed'}</h1>
                <p className="mt-4 max-w-[60ch] text-[1.2rem] leading-relaxed text-pack-muted">{fr ? 'Commencez par un diagnostic gratuit de 25 questions. Payez une seule fois si vous voulez continuer. Chaque question est originale, avec son explication et sa source.' : 'Start with a free 25-question diagnostic. Pay once if you want to keep going. Every question is original, with its rationale and source.'}</p>
                <ul className="mt-10 divide-y divide-pack-rule border-y-2 border-pack-ink">
                    {EXAM_IDS.map((e) => {
                        const { counts, status } = examFacts(e);
                        const c = examCopy(e, lang, counts);
                        return (
                            <li key={e} className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-center">
                                <div>
                                    <h2 className="text-[1.5rem] font-bold"><Link href={href(lang, examPath(lang, e))} className="hover:underline">{c.h1}</Link></h2>
                                    <p className="mt-1 max-w-[60ch] text-pack-muted">{c.audience}</p>
                                    <p className="mt-2 text-[0.95rem]">{money(PRODUCTS[`exam:${e}` as ProductId].priceCents, lang)} · {s.days90}{!status.ready && <> · <span className="text-pack-amber">{s.notLaunchedShort}</span></>}</p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <Link href={href(lang, examPath(lang, e, 'diagnostic'))} className="pack-btn">{fr ? 'Diagnostic gratuit' : 'Free diagnostic'}</Link>
                                    <Link href={href(lang, examPath(lang, e))} className="pack-btn-quiet">{fr ? 'Détails' : 'Details'}</Link>
                                </div>
                            </li>
                        );
                    })}
                </ul>
                <p className="mt-6 text-[1.05rem]">{s.bundleLine(money(PRODUCTS['exam:all'].priceCents, lang))} {s.refund14}</p>
                <p className="mt-2 text-[0.95rem] text-pack-muted">
                    <Link href={href(lang, pagePath(lang, 'restore'))} className="underline">{s.restoreCta}</Link>
                </p>
            </div>
        </PackFrame>
    );
}

// ---------- Landing and keyword landing ----------
export function landingMetadata(lang: Lang, slug: string, keyword: boolean): Metadata {
    const exam = resolve(lang, slug);
    const { counts } = examFacts(exam);
    const c = examCopy(exam, lang, counts);
    return packMetadata({
        lang, en: examPath('en', exam, keyword ? 'practice-questions' : undefined), fr: examPath('fr', exam, keyword ? 'practice-questions' : undefined),
        title: keyword ? c.keywordTitle : c.title, description: keyword ? c.keywordDescription : c.description,
    });
}

function Includes({ lang, items }: { lang: Lang; items: string[] }) {
    const icons = [ClipboardList, Repeat, Timer, LineChart, Printer, WifiOff];
    return (
        <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {items.map((x, i) => {
                const Icon = icons[i % icons.length];
                return <li key={i} className="flex gap-3"><Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-pack-teal" /><span>{x}</span></li>;
            })}
        </ul>
    );
}

function StaticSample({ item, lang, n }: { item: Item; lang: Lang; n: number }) {
    const s = STR[lang];
    const opts = 'options' in item ? item.options : [];
    const key = item.type === 'mcq' ? [item.answer] : item.type === 'sata' ? item.answer : [];
    return (
        <li className="border-b border-pack-rule py-6">
            <h3 className="sr-only">{s.question(n, 5)}</h3>
            <div className="max-w-[68ch] text-[1.1rem] leading-relaxed">{t(item.stem, lang)}</div>
            {item.type === 'sata' && <p className="mt-1 text-[0.95rem] text-pack-muted">{s.selectAll}</p>}
            <ol className="mt-3 list-[upper-alpha] space-y-1 pl-7">{opts.map((o) => <li key={o.id}>{t(o.text, lang)}</li>)}</ol>
            <details className="mt-3 rounded-md bg-pack-paper px-4 py-3">
                <summary className="cursor-pointer font-bold text-pack-teal">{s.showAnswer}</summary>
                <p className="mt-2 font-bold">{s.rightAnswer}: {opts.filter((o) => key.includes(o.id)).map((o) => t(o.text, lang)).join('; ')}</p>
                <p className="mt-2 max-w-[68ch] leading-relaxed">{t(item.rationale, lang)}</p>
                {item.references[0] && <p className="mt-2 text-[0.92rem]"><a href={item.references[0].url} rel="noopener noreferrer" target="_blank" className="text-pack-teal underline">{item.references[0].title}</a></p>}
            </details>
        </li>
    );
}

function Reviewers({ lang }: { lang: Lang }) {
    const s = STR[lang];
    const list = reviewers as { id: string; name: string; credential: string; registration?: string; regulator?: string; active?: boolean }[];
    return (
        <section aria-labelledby="reviewers" className="mt-16">
            <h2 id="reviewers" className="text-[1.6rem] font-bold">{s.reviewers}</h2>
            {list.filter((r) => r.active !== false).length ? (
                <ul className="mt-4 space-y-2">{list.filter((r) => r.active !== false).map((r) => <li key={r.id}><strong>{r.name}</strong>, {r.credential}{r.regulator ? ` (${r.regulator}${r.registration ? ` #${r.registration}` : ''})` : ''}</li>)}</ul>
            ) : (
                <p className="mt-3 max-w-[68ch] text-[1.05rem] leading-relaxed">{s.reviewersNone}</p>
            )}
        </section>
    );
}

export function LandingPage({ lang, slug, keyword }: { lang: Lang; slug: string; keyword: boolean }) {
    const exam = resolve(lang, slug);
    const s = STR[lang];
    const fr = lang === 'fr';
    const { cfg, status, counts, bank } = examFacts(exam);
    const c = examCopy(exam, lang, counts);
    const bp = blueprint(exam);
    const samples = sampleItems(exam, 5);
    const one = PRODUCTS[`exam:${exam}` as ProductId];
    const ext = PRODUCTS[`ext:${exam}` as ProductId];
    const rows = bp.categories.map((x) => ({ id: x.id, name: t(x.name, lang), weight: x.weight }));
    const extraCrumbs = keyword ? [{ name: c.short, href: href(lang, examPath(lang, exam)) }, { name: c.keywordH1 }] : [{ name: c.short }];
    const self = absolute(lang, examPath(lang, exam, keyword ? 'practice-questions' : undefined));
    const diagHref = href(lang, examPath(lang, exam, 'diagnostic'));

    return (
        <PackFrame lang={lang} crumbs={crumbs(lang, extraCrumbs)} disclaimer={DISCLAIMER_A[lang]}
            jsonLd={[faqLd(c.faqs), breadcrumbLd([{ name: s.home, url: absolute(lang, '') }, { name: s.examPrep, url: absolute(lang, hubPath(lang)) }, { name: keyword ? c.keywordH1 : c.h1, url: self }])]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                {status.drafts && <p className="mb-6 rounded-md bg-pack-amberWash px-4 py-3 text-pack-amber">{s.draftBanner}</p>}
                <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
                    <div className="lg:pt-4">
                        <h1 className="text-[2.4rem] font-bold leading-[1.08] sm:text-[3.1rem]">{keyword ? c.keywordH1 : c.h1}</h1>
                        <p className="mt-5 max-w-[56ch] text-[1.2rem] leading-relaxed">{c.lede}</p>
                        <p className="mt-3 max-w-[56ch] text-pack-muted">{c.audience}</p>
                        <div className="mt-7 flex flex-wrap items-center gap-4">
                            <Link href={diagHref} className="pack-btn">{s.startDiagnostic}</Link>
                            <span className="text-[1.05rem]"><strong className="tabular-nums">{money(one.priceCents, lang)}</strong> {s.oneTime}, {s.days90}</span>
                        </div>
                        <p className="mt-3 text-[0.95rem] text-pack-muted">{s.diagnosticBlurb(cfg.diagnostic.items)} {s.noAccount}</p>
                    </div>
                    {samples[0] ? (
                        <SampleTry item={samples[0]} lang={lang} scoring={cfg.scoring} label={fr ? 'Essayez une question maintenant' : 'Try a question now'} />
                    ) : (
                        <p className="rounded-lg border border-pack-rule bg-pack-paper p-6 text-[1.05rem]">{s.diagEmpty}</p>
                    )}
                </div>

                <section aria-labelledby="blueprint" className="mt-20 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
                    <div>
                        <h2 id="blueprint" className="text-[1.6rem] font-bold leading-tight">{s.blueprintTitle}</h2>
                        <p className="mt-3 text-[0.95rem] text-pack-muted">{bp.weightSource === 'published' ? s.blueprintPublished : s.blueprintOurs}</p>
                        <p className="mt-3 text-[0.95rem] text-pack-muted">{fr ? `Plan en vigueur : ${bp.effective}.` : `Plan in effect: ${bp.effective}.`}</p>
                    </div>
                    <Flowsheet rows={rows} lang={lang} mode="weights" caption={s.blueprintTitle} />
                </section>

                {keyword && samples.length > 0 && (
                    <section aria-labelledby="samples" className="mt-20">
                        <h2 id="samples" className="text-[1.6rem] font-bold">{s.samplesTitle}</h2>
                        <ol className="mt-2 border-t-2 border-pack-ink">{samples.map((it, i) => <StaticSample key={it.id} item={it} lang={lang} n={i + 1} />)}</ol>
                        <p className="mt-6"><Link href={diagHref} className="pack-btn">{s.startDiagnostic}</Link></p>
                    </section>
                )}

                <section aria-labelledby="includes" className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
                    <div>
                        <h2 id="includes" className="text-[1.6rem] font-bold">{s.whatYouGet}</h2>
                        <div className="mt-6"><Includes lang={lang} items={c.includes} /></div>
                        <p className="mt-8 max-w-[60ch] text-pack-muted">{s.extensionLine(money(ext.priceCents, lang))}</p>
                        {!keyword && <p className="mt-4"><Link className="text-pack-teal underline underline-offset-2" href={href(lang, examPath(lang, exam, 'practice-questions'))}>{c.keywordH1}</Link></p>}
                    </div>
                    <CheckoutBox lang={lang} choices={examChoices(exam, lang)} monthlyEnabled={isMonthlyOn()} launched={status.ready} returnPath={`/${lang}/${examPath(lang, exam, keyword ? 'practice-questions' : undefined)}`} />
                </section>

                <Reviewers lang={lang} />

                <section aria-labelledby="faq" className="mt-16">
                    <h2 id="faq" className="text-[1.6rem] font-bold">{s.faq}</h2>
                    <div className="mt-4 max-w-[72ch] divide-y divide-pack-rule border-y border-pack-rule">
                        {c.faqs.map((f) => (
                            <details key={f.q} className="group py-4">
                                <summary className="cursor-pointer list-none text-[1.1rem] font-bold marker:hidden"><span aria-hidden className="mr-2 inline-block text-pack-teal transition-transform group-open:rotate-90">›</span>{f.q}</summary>
                                <p className="mt-2 pl-5 leading-relaxed">{f.a}</p>
                            </details>
                        ))}
                    </div>
                </section>
                <p className="mt-8 text-[0.9rem] text-pack-muted">{fr ? `${bank.items.length} questions publiées.` : `${bank.items.length} questions published.`} <a className="underline" href={bp.sources[0]?.url} rel="noopener noreferrer" target="_blank">{fr ? 'Plan d’examen publié' : 'Published test plan'}</a></p>
            </div>
        </PackFrame>
    );
}

// ---------- Sub pages ----------
export function subMetadata(lang: Lang, slug: string, subSlug: string): Metadata {
    const exam = resolve(lang, slug);
    const sub = subFromSlug(lang, subSlug);
    if (!sub) notFound();
    if (sub === 'practice-questions') return landingMetadata(lang, slug, true);
    const { counts } = examFacts(exam);
    const c = examCopy(exam, lang, counts);
    const fr = lang === 'fr';
    const titles: Record<Exclude<ExamSub, 'practice-questions'>, string> = {
        diagnostic: fr ? `Diagnostic gratuit ${c.short} : 25 questions avec explications | pdfcanada.ca` : `Free ${c.short} Diagnostic Test: 25 Questions with Rationales | pdfcanada.ca`,
        app: fr ? `${c.short} : étude | pdfcanada.ca` : `${c.short}: study | pdfcanada.ca`,
        printable: fr ? `${c.short} : pratique à imprimer | pdfcanada.ca` : `${c.short}: printable practice | pdfcanada.ca`,
    };
    return packMetadata({
        lang, en: examPath('en', exam, sub), fr: examPath('fr', exam, sub), title: titles[sub],
        description: sub === 'diagnostic' ? STR[lang].diagnosticBlurb(25) + ' ' + c.lede : c.description,
        index: sub === 'diagnostic',
    });
}

export function SubPage({ lang, slug, subSlug }: { lang: Lang; slug: string; subSlug: string }) {
    const exam = resolve(lang, slug);
    const sub = subFromSlug(lang, subSlug);
    if (!sub) notFound();
    if (sub === 'practice-questions') return <LandingPage lang={lang} slug={slug} keyword />;
    const s = STR[lang];
    const { cfg, status, counts, bank } = examFacts(exam);
    const c = examCopy(exam, lang, counts);
    const bp = blueprint(exam);
    const name = c.short;
    const catTotals = bank.items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.category]: (m[i.category] || 0) + 1 }), {});
    const head = (title: string) => <h1 className="mb-6 text-[2rem] font-bold leading-tight sm:text-[2.4rem]">{title}</h1>;
    const extra = [{ name, href: href(lang, examPath(lang, exam)) }];

    if (sub === 'diagnostic') {
        const items = diagnosticItems(exam);
        const caseIds = new Set(items.map((i) => i.caseId).filter(Boolean));
        return (
            <PackFrame lang={lang} crumbs={crumbs(lang, [...extra, { name: s.diagTitle }])} disclaimer={DISCLAIMER_A[lang]}>
                <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                    {head(`${s.diagTitle}: ${name}`)}
                    <Diagnostic lang={lang} exam={exam} examName={name} config={{ scoring: cfg.scoring, mock: cfg.mock }} blueprint={bp} items={items} cases={bank.cases.filter((x) => caseIds.has(x.id))}
                        catTotals={catTotals} choices={examChoices(exam, lang)} monthlyEnabled={isMonthlyOn()} launched={status.ready} drafts={status.drafts} />
                </div>
            </PackFrame>
        );
    }
    if (sub === 'app') {
        return (
            <PackFrame lang={lang} crumbs={crumbs(lang, [...extra, { name: s.appTitle }])} disclaimer={DISCLAIMER_A[lang]}>
                <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                    {head(`${name}: ${s.appTitle.toLowerCase()}`)}
                    <LearnerApp lang={lang} exam={exam} examName={name} config={cfg} blueprint={bp}
                        prices={{ extensionCents: PRODUCTS[`ext:${exam}` as ProductId].priceCents, monthlyCents: PLANS[`sub:exam:${exam}`].priceCents }} monthlyEnabled={isMonthlyOn()} />
                </div>
            </PackFrame>
        );
    }
    return (
        <PackFrame lang={lang} crumbs={crumbs(lang, [...extra, { name: s.printTitle }])} disclaimer={DISCLAIMER_A[lang]}>
            <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
                {head(`${name}: ${s.printTitle.toLowerCase()}`)}
                <Printables lang={lang} exam={exam} examName={name} blueprint={bp} skills={!!cfg.skillsChecklists}
                    skillsDoc={cfg.skillsChecklists ? (printableContent('nacc-psw-skills') as unknown as SkillsDoc | null) : null} cheatDoc={exam === 'nacc-psw' ? null : (printableContent('lab-cheatsheet') as unknown as CheatDoc | null)} />
            </div>
        </PackFrame>
    );
}
