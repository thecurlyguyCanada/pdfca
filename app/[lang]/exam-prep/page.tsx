import { notFound } from 'next/navigation';
import { HubPage, hubMetadata } from '@/components/packs/pages/ExamPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'en' ? hubMetadata('en') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'en') notFound();
    return <HubPage lang="en" />;
}
