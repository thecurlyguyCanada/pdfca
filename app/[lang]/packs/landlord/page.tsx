import { notFound } from 'next/navigation';
import { LandlordHub, landlordHubMetadata } from '@/components/packs/pages/LandlordPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'en' ? landlordHubMetadata('en') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'en') notFound();
    return <LandlordHub lang="en" />;
}
