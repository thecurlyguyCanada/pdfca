import { notFound } from 'next/navigation';
import { LandlordFormPage, landlordFormMetadata, formStaticParams } from '@/components/packs/pages/LandlordPages';

type P = { params: Promise<{ lang: string; form: string }> };

export const dynamicParams = false;
// Full param sets for this language only (see app/[lang]/exam-prep/[exam]/page.tsx).
export async function generateStaticParams() {
    return formStaticParams('en').map((p) => ({ lang: 'en', ...p }));
}

export async function generateMetadata({ params }: P) {
    const { lang, form } = await params;
    return lang === 'en' ? landlordFormMetadata('en', form) : {};
}

export default async function Page({ params }: P) {
    const { lang, form } = await params;
    if (lang !== 'en') notFound();
    return <LandlordFormPage lang="en" slug={form} />;
}
