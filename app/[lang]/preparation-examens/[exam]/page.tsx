import { notFound } from 'next/navigation';
import { LandingPage, landingMetadata, examStaticParams } from '@/components/packs/pages/ExamPages';

type P = { params: Promise<{ lang: string; exam: string }> };

export const dynamicParams = false;
// Full param sets for this language only. Next merges them over the parent's {lang} and dedupes, so the
// other language gets no pages here (dynamicParams = false makes those 404).
export async function generateStaticParams() {
    return examStaticParams('fr').map((p) => ({ lang: 'fr', ...p }));
}

export async function generateMetadata({ params }: P) {
    const { lang, exam } = await params;
    return lang === 'fr' ? landingMetadata('fr', exam, false) : {};
}

export default async function Page({ params }: P) {
    const { lang, exam } = await params;
    if (lang !== 'fr') notFound();
    return <LandingPage lang="fr" slug={exam} keyword={false} />;
}
