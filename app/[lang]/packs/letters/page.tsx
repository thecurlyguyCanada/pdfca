import { notFound } from 'next/navigation';
import { LettersHub, lettersHubMetadata } from '@/components/packs/pages/LettersPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'en' ? lettersHubMetadata('en') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'en') notFound();
    return <LettersHub lang="en" />;
}
