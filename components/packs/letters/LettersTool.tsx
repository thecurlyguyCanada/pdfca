'use client';
import React from 'react';
import type { LetterDoc, Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { StatdecWizard } from './StatdecWizard';
import { TravelWizard } from './TravelWizard';

export function LettersTool({ doc, ...rest }: { doc: LetterDoc; lang: Lang; choices: CheckoutChoice[]; returnPath: string }) {
    return doc === 'statdec' ? <StatdecWizard {...rest} /> : <TravelWizard {...rest} />;
}
