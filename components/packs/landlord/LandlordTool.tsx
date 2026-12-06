'use client';
import React from 'react';
import type { FormId } from '@/lib/landlord/forms';
import type { Lang } from '@/lib/packs/routes';
import type { CheckoutChoice } from '@/components/packs/CheckoutBox';
import { N4Wizard } from './N4Wizard';
import { N12Wizard } from './N12Wizard';
import { N9Wizard } from './N9Wizard';
import { LeaseWizard } from './LeaseWizard';

export function LandlordTool(p: { form: FormId; lang: Lang; choices: CheckoutChoice[]; monthlyEnabled: boolean; returnPath: string }) {
    const { form, ...rest } = p;
    if (form === 'n4') return <N4Wizard {...rest} />;
    if (form === 'n12') return <N12Wizard {...rest} />;
    if (form === 'n9') return <N9Wizard {...rest} />;
    return <LeaseWizard {...rest} />;
}
