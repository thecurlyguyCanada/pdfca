import { notFound } from 'next/navigation';
import { AccountPage, accountMetadata } from '@/components/packs/pages/AccountPages';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
    const { lang } = await params;
    return lang === 'en' ? accountMetadata('en', 'success') : {};
}

export default async function Page({ params }: P) {
    const { lang } = await params;
    if (lang !== 'en') notFound();
    return <AccountPage lang="en" kind="success" />;
}
