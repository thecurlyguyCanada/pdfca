import { notFound } from 'next/navigation';
import { SubPage, subMetadata, subStaticParams } from '@/components/packs/pages/ExamPages';

type P = { params: Promise<{ lang: string; exam: string; sub: string }> };

export const dynamicParams = false;
// Full param sets for this language only. Next merges them over the parent's {lang} and dedupes, so the
// other language gets no pages here (dynamicParams = false makes those 404).
export async function generateStaticParams() {
    return subStaticParams('en').map((p) => ({ lang: 'en', ...p }));
}

export async function generateMetadata({ params }: P) {
    const { lang, exam, sub } = await params;
    return lang === 'en' ? subMetadata('en', exam, sub) : {};
}

export default async function Page({ params }: P) {
    const { lang, exam, sub } = await params;
    if (lang !== 'en') notFound();
    return <SubPage lang="en" slug={exam} subSlug={sub} />;
}
