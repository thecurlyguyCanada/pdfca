import { notFound } from 'next/navigation';
import { HubPage, hubMetadata } from '@/components/packs/pages/ExamPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'fr' ? hubMetadata('fr') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'fr') notFound();
    return <HubPage lang="fr" />;
}
