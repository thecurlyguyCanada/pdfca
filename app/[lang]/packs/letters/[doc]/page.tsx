import { notFound } from 'next/navigation';
import { LetterDocPage, letterDocMetadata, docStaticParams } from '@/components/packs/pages/LettersPages';

type P = { params: Promise<{ lang: string; doc: string }> };

export const dynamicParams = false;
// Full param sets for this language only (see app/[lang]/exam-prep/[exam]/page.tsx).
export async function generateStaticParams() {
    return docStaticParams('en').map((p) => ({ lang: 'en', ...p }));
}

export async function generateMetadata({ params }: P) {
    const { lang, doc } = await params;
    return lang === 'en' ? letterDocMetadata('en', doc) : {};
}

export default async function Page({ params }: P) {
    const { lang, doc } = await params;
    if (lang !== 'en') notFound();
    return <LetterDocPage lang="en" slug={doc} />;
}
