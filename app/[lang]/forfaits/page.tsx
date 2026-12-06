import { notFound } from 'next/navigation';
import { PacksHub, accountMetadata } from '@/components/packs/pages/AccountPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'fr' ? accountMetadata('fr', 'packs') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'fr') notFound();
    return <PacksHub lang="fr" />;
}
