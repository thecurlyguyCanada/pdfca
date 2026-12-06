import { notFound } from 'next/navigation';
import { PacksHub, accountMetadata } from '@/components/packs/pages/AccountPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'en' ? accountMetadata('en', 'packs') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'en') notFound();
    return <PacksHub lang="en" />;
}
