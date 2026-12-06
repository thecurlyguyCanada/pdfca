import { notFound } from 'next/navigation';
import { LandingPage, landingMetadata, examStaticParams } from '@/components/packs/pages/ExamPages';

type P = { params: Promise<{ lang: string; exam: string }> };

export const dynamicParams = false;
// Full param sets for this language only. Next merges them over the parent's {lang} and dedupes, so the
// other language gets no pages here (dynamicParams = false makes those 404).
export async function generateStaticParams() {
    return examStaticParams('en').map((p) => ({ lang: 'en', ...p }));
}

export async function generateMetadata({ params }: P) {
    const { lang, exam } = await params;
    return lang === 'en' ? landingMetadata('en', exam, false) : {};
}

export default async function Page({ params }: P) {
    const { lang, exam } = await params;
    if (lang !== 'en') notFound();
    return <LandingPage lang="en" slug={exam} keyword={false} />;
}
