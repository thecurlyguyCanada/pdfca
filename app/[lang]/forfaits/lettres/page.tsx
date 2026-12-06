import { notFound } from 'next/navigation';
import { LettersHub, lettersHubMetadata } from '@/components/packs/pages/LettersPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'fr' ? lettersHubMetadata('fr') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'fr') notFound();
    return <LettersHub lang="fr" />;
}
