/**
 * Page frame for every pack page: site header and footer, the pack typeface (Atkinson Hyperlegible, made for
 * low-vision readability), breadcrumbs, the disclaimer and the optional GA4/Ads tag. No AdSense on pack pages.
 */
import React from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { Atkinson_Hyperlegible } from 'next/font/google';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import type { Lang } from '@/lib/packs/routes';

const atkinson = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], display: 'swap', variable: '--font-pack' });

export function PackAnalytics() {
    const ga = process.env.NEXT_PUBLIC_GA4_ID;
    const ads = process.env.NEXT_PUBLIC_GADS_ID;
    const first = ga || ads;
    if (!first) return null;
    return (
        <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${first}`} strategy="afterInteractive" />
            <Script id="pack-gtag" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${ga ? `gtag('config','${ga}',{anonymize_ip:true});` : ''}${ads ? `gtag('config','${ads}');` : ''}`}</Script>
        </>
    );
}

export function PackFrame({ lang, crumbs, disclaimer, children, jsonLd }: {
    lang: Lang;
    crumbs: { name: string; href?: string }[];
    disclaimer: string;
    children: React.ReactNode;
    jsonLd?: object[];
}) {
    return (
        <div className={`${atkinson.variable} min-h-screen flex flex-col bg-white`}>
            {jsonLd?.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j).replace(/</g, '\\u003c') }} />)}
            <Header lang={lang} />
            <main id="main-content" className="flex-grow font-pack text-pack-ink">
                <nav aria-label={lang === 'fr' ? 'Fil d’Ariane' : 'Breadcrumb'} className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
                    <ol className="flex flex-wrap items-center gap-x-2 text-[0.92rem] text-pack-muted">
                        {crumbs.map((c, i) => (
                            <li key={i} className="flex items-center gap-2">
                                {i > 0 && <span aria-hidden>/</span>}
                                {c.href && i < crumbs.length - 1 ? <Link href={c.href} className="underline-offset-2 hover:text-pack-ink hover:underline">{c.name}</Link> : <span aria-current={i === crumbs.length - 1 ? 'page' : undefined} className={i === crumbs.length - 1 ? 'text-pack-ink' : ''}>{c.name}</span>}
                            </li>
                        ))}
                    </ol>
                </nav>
                {children}
                <aside className="mx-auto mt-16 max-w-6xl px-4 pb-10 sm:px-6">
                    <p className="max-w-[80ch] border-t border-pack-rule pt-5 text-[0.88rem] leading-relaxed text-pack-muted">{disclaimer}</p>
                </aside>
            </main>
            <Footer lang={lang} paidPage />
            <PackAnalytics />
        </div>
    );
}

export const breadcrumbLd = (items: { name: string; url: string }[]) => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
});

export const faqLd = (faqs: { q: string; a: string }[]) => ({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
