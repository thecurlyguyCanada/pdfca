/** Page copy for Pack B (Ontario landlord and tenant forms). Facts here mirror lib/landlord/dates.ts and its sources. */
import type { Lang } from '@/lib/packs/routes';
import type { FormId } from './forms';

export const OFFICIAL = {
    ltb: { en: 'https://tribunalsontario.ca/ltb/forms/', fr: 'https://tribunalsontario.ca/fr/cli/formulaires/' },
    lease: 'https://forms.mgcs.gov.on.ca/en/dataset/047-2229',
};

interface FormCopy {
    short: string; h1: string; title: string; description: string; lede: string; who: string;
    officialName: string; fileHint: string;
    rules: string[]; faqs: { q: string; a: string }[];
}

const en: Record<FormId, FormCopy> = {
    n4: {
        short: 'N4', h1: 'Fill in an Ontario N4 with the right termination date',
        title: 'Ontario N4 Notice: Termination Date Calculator and Form Filler | pdfcanada.ca',
        description: 'Work out the earliest valid N4 termination date (7 days, plus 5 for mail or 1 business day for courier), build the rent-owing table, and fill your own copy of the LTB form. Free preview.',
        lede: 'An N4 with a wrong date or a wrong total is void, and you start over. Answer a few questions; we work out the dates and the math, then fill your own copy of the official form.',
        who: 'For Ontario landlords whose tenant has not paid rent.',
        officialName: 'N4 Notice to End your Tenancy Early For Non-payment of Rent', fileHint: 'N4.pdf (English) or Fr_N4.pdf (French)',
        rules: [
            'Give the notice no earlier than the day after the rent was due.',
            'The termination date must be at least 7 days after the notice is given. The day you give it does not count.',
            'Mailing (or Xpresspost) adds 5 days. Courier adds 1 business day. Handing it over, or leaving it in the mailbox or mail slot, adds nothing.',
            'Claim rent only: no late fees, NSF charges or damage.',
            'Never post it on the tenant’s door: that is not a valid way to give it.',
        ],
        faqs: [
            { q: 'Is 14 days still the rule for monthly tenancies?', a: 'No. The current N4 (2026/09) and the LTB’s instructions (updated September 21, 2026) say at least 7 days for every tenancy, plus mailing or courier days. Older guides that say 14 days are out of date.' },
            { q: 'Do you send or store my form?', a: 'No. You download the official form from the LTB yourself; it is filled inside your browser and never uploaded. Only payment touches our server.' },
            { q: 'Can I see the result before paying?', a: 'Yes. Fill every step and see the whole form, watermarked. You pay only to download the clean, filled copy.' },
            { q: 'Is this legal advice?', a: 'No. This tool applies the rules printed on the LTB’s forms and instructions to your dates. For anything unusual, ask a lawyer or paralegal, or call the LTB at 1-888-332-3234.' },
        ],
    },
    n12: {
        short: 'N12', h1: 'Fill in an Ontario N12 with the right date and compensation',
        title: 'Ontario N12 Notice: 60-Day Date, Compensation and Form Filler | pdfcanada.ca',
        description: 'Find the earliest valid N12 termination date (60 days, last day of a rental period, end of a fixed term), see whether one month’s compensation is owed, and fill your own copy of the LTB form.',
        lede: 'The N12 date has to clear 60 days and land on the last day of a rental period, and the compensation rules changed in 2026. We work it out and fill your own copy of the official form.',
        who: 'For Ontario landlords who, or whose family or buyer, will move into the unit.',
        officialName: 'N12 Notice to End your Tenancy Because the Landlord, a Purchaser or a Family Member Requires the Rental Unit', fileHint: 'N12.pdf (English) or Fr_N12.pdf (French)',
        rules: [
            'The termination date must be at least 60 days after the notice is given, and the last day of a rental period.',
            'In a fixed-term lease it cannot be before the end of the term.',
            'You must pay one month’s rent (or offer another acceptable unit) by the termination date.',
            'Exception: for your own use (Reason 1) with at least 120 days’ notice, no compensation is owed.',
            'Mailing adds 5 days; courier adds 1 business day.',
        ],
        faqs: [
            { q: 'When is compensation not owed?', a: 'The current N12 (2026/10) says no compensation is needed when the notice is for the landlord’s own use (Reason 1) and the termination date is at least 120 days after the notice is given. For a purchaser (Reason 2) it is always owed.' },
            { q: 'Who can be the person moving in?', a: 'Reason 1: you, your spouse, or a child or parent of you or your spouse, or a caregiver for one of them. Reason 2 is for a buyer who signed an agreement of purchase and sale, or their family or caregiver.' },
            { q: 'Do you send or store my form?', a: 'No. You download the official form from the LTB yourself; it is filled inside your browser and never uploaded.' },
            { q: 'Is this legal advice?', a: 'No. Bad-faith N12s carry large fines. If you are unsure the person will really move in for a year, get legal advice first.' },
        ],
    },
    n9: {
        short: 'N9', h1: 'Give your landlord an N9 with a date that works',
        title: 'Ontario N9 Tenant’s Notice: 60-Day Date Calculator and Form Filler | pdfcanada.ca',
        description: 'Tenants: find the earliest N9 termination date (60 days, or 28 for weekly), including the February and March rule and the 10-day rule after an N12, and fill your own copy of the LTB form.',
        lede: 'Moving out? The date on your N9 must be at least 60 days away and the last day of a rental period. There are special rules for February, March and after an N12. We work it out and fill your own copy of the form.',
        who: 'For Ontario tenants ending their tenancy.',
        officialName: 'N9 Tenant’s Notice to End the Tenancy', fileHint: 'N9.pdf (English) or Fr_N9.pdf (French)',
        rules: [
            'At least 60 days’ notice, or 28 days for a daily or weekly tenancy.',
            'The date must be the last day of a rental period, and not before the end of a fixed term.',
            'End of February: give notice by January 1. End of March: give notice by February 1.',
            'If your landlord gave you an N12 or N13, 10 days’ notice is enough, on any day.',
            'Mailing adds 5 days; courier adds 1 business day.',
        ],
        faqs: [
            { q: 'My lease ended. Do I still need 60 days?', a: 'Yes. When a fixed term ends, the tenancy continues month to month, so the usual 60 days (28 for weekly) apply.' },
            { q: 'Can my landlord make me sign an N9 when I move in?', a: 'Generally no; a signed-in-advance N9 is not enforceable, with narrow exceptions for some student and care-home housing. See page 2 of the N9.' },
            { q: 'Do you send or store my form?', a: 'No. You download the official form from the LTB yourself; it is filled inside your browser and never uploaded.' },
            { q: 'Is this legal advice?', a: 'No. For anything unusual, contact the LTB or a legal clinic.' },
        ],
    },
    lease: {
        short: 'Standard Lease', h1: 'Fill in the Ontario Standard Lease, step by step',
        title: 'Ontario Standard Lease (Form 2229E) Filler, Step by Step | pdfcanada.ca',
        description: 'Fill the official Ontario Residential Tenancy Agreement (2229E) in plain-language steps: rent table, services and utilities, deposits with the legal limit checked. Your file stays on your device.',
        lede: 'Most private residential tenancies in Ontario must use the government’s Standard Lease. We walk you through it in plain language, check the deposit limit and the totals, and fill your own copy of the official form.',
        who: 'For Ontario landlords and tenants starting a tenancy.',
        officialName: 'Residential Tenancy Agreement (Standard Form of Lease), 2229E', fileHint: '2229e_standard-lease_static.pdf, the version labelled “static” on the Ontario forms site',
        rules: [
            'Required for most private residential tenancies that started on or after March 1, 2021.',
            'All sections are mandatory and cannot be changed; extra terms go in an attachment.',
            'A rent deposit cannot be more than one period’s rent, or one month’s rent if the period is longer.',
            'A key deposit must be refundable.',
        ],
        faqs: [
            { q: 'Why the “static” version?', a: 'Ontario publishes three English versions. The default one is a dynamic form that only Adobe Reader can fill; the “static” one has normal form fields that a browser can fill. Its content is the same form.' },
            { q: 'Can you fill the French lease?', a: 'Not yet: Ontario publishes the French lease (2229F) only as a dynamic form, which browsers cannot fill. You can fill the English static version, or use our summary to fill 2229F in Adobe Reader.' },
            { q: 'Do you send or store my lease?', a: 'No. The file is filled inside your browser and never uploaded.' },
            { q: 'Is this legal advice?', a: 'No. Additional terms and unusual situations deserve legal advice.' },
        ],
    },
};

const fr: Record<FormId, FormCopy> = {
    n4: {
        short: 'N4', h1: 'Remplir un avis N4 de l’Ontario avec la bonne date de résiliation',
        title: 'Avis N4 (Ontario) : calcul de la date de résiliation et remplissage | pdfcanada.ca',
        description: 'Calculez la date de résiliation la plus proche possible sur un N4 (7 jours, plus 5 par la poste ou 1 jour ouvrable par messager), préparez le tableau des loyers dus et remplissez votre propre copie du formulaire de la CLI. Aperçu gratuit.',
        lede: 'Un N4 avec une mauvaise date ou un mauvais total est nul, et tout est à refaire. Répondez à quelques questions : nous calculons les dates et les montants, puis remplissons votre propre copie du formulaire officiel.',
        who: 'Pour les locateurs de l’Ontario dont le locataire n’a pas payé le loyer.',
        officialName: 'N4 Avis de résiliation de la location avant terme pour non-paiement du loyer', fileHint: 'Fr_N4.pdf (français) ou N4.pdf (anglais)',
        rules: [
            'Remettez l’avis au plus tôt le lendemain du jour où le loyer était dû.',
            'La date de résiliation doit tomber au moins 7 jours après la remise de l’avis. Le jour de la remise ne compte pas.',
            'Par la poste (ou Xpresspost) : 5 jours de plus. Par messager : 1 jour ouvrable de plus. En main propre, dans la boîte aux lettres ou par la fente : rien de plus.',
            'Réclamez seulement le loyer : pas de frais de retard, de frais pour chèque sans provision ni de dommages.',
            'N’affichez jamais l’avis sur la porte : ce n’est pas une façon valide de le remettre.',
        ],
        faqs: [
            { q: 'Le délai est-il encore de 14 jours pour une location au mois?', a: 'Non. Le N4 actuel (2026/09) et les directives de la CLI (mises à jour le 21 septembre 2026) prévoient au moins 7 jours pour toute location, plus les jours de poste ou de messager. Les guides qui parlent de 14 jours sont périmés.' },
            { q: 'Envoyez-vous ou conservez-vous mon formulaire?', a: 'Non. Vous téléchargez vous-même le formulaire officiel sur le site de la CLI; il est rempli dans votre navigateur et n’est jamais téléversé. Seul le paiement passe par notre serveur.' },
            { q: 'Puis-je voir le résultat avant de payer?', a: 'Oui. Remplissez toutes les étapes et voyez le formulaire complet, avec un filigrane. Vous payez seulement pour télécharger la copie remplie, sans filigrane.' },
            { q: 'Est-ce un avis juridique?', a: 'Non. L’outil applique à vos dates les règles imprimées sur les formulaires et directives de la CLI. Pour un cas inhabituel, consultez un avocat ou un parajuriste, ou appelez la CLI au 1 888 332-3234.' },
        ],
    },
    n12: {
        short: 'N12', h1: 'Remplir un avis N12 de l’Ontario avec la bonne date et l’indemnité',
        title: 'Avis N12 (Ontario) : date de 60 jours, indemnité et remplissage | pdfcanada.ca',
        description: 'Trouvez la date de résiliation la plus proche possible sur un N12 (60 jours, dernier jour d’une période de location, fin d’un bail à durée fixe), voyez si l’indemnité d’un mois est due et remplissez votre propre copie du formulaire de la CLI.',
        lede: 'La date du N12 doit respecter 60 jours et tomber le dernier jour d’une période de location, et les règles d’indemnité ont changé en 2026. Nous faisons le calcul et remplissons votre propre copie du formulaire officiel.',
        who: 'Pour les locateurs de l’Ontario qui, ou dont un proche ou l’acheteur, vont habiter le logement.',
        officialName: 'N12 Avis de résiliation de la location parce que le locateur, un acheteur ou un membre de la famille a besoin du logement locatif', fileHint: 'Fr_N12.pdf (français) ou N12.pdf (anglais)',
        rules: [
            'La date de résiliation doit tomber au moins 60 jours après la remise de l’avis, le dernier jour d’une période de location.',
            'Pour un bail à durée fixe, pas avant la fin du bail.',
            'Vous devez verser un mois de loyer (ou offrir un autre logement acceptable) au plus tard à la date de résiliation.',
            'Exception : pour votre propre usage (motif 1) avec au moins 120 jours de préavis, aucune indemnité n’est due.',
            'Par la poste : 5 jours de plus; par messager : 1 jour ouvrable de plus.',
        ],
        faqs: [
            { q: 'Quand l’indemnité n’est-elle pas due?', a: 'Le N12 actuel (2026/10) indique qu’aucune indemnité n’est requise si l’avis vise l’usage du locateur (motif 1) et que la date de résiliation tombe au moins 120 jours après la remise de l’avis. Pour un acheteur (motif 2), elle est toujours due.' },
            { q: 'Qui peut emménager?', a: 'Motif 1 : vous, votre conjoint, ou un enfant ou un parent de vous ou de votre conjoint, ou une personne qui leur fournit des soins. Le motif 2 vise un acheteur qui a signé une convention d’achat-vente, ou sa famille ou son aidant.' },
            { q: 'Envoyez-vous ou conservez-vous mon formulaire?', a: 'Non. Vous téléchargez vous-même le formulaire officiel; il est rempli dans votre navigateur et n’est jamais téléversé.' },
            { q: 'Est-ce un avis juridique?', a: 'Non. Un N12 de mauvaise foi expose à de lourdes amendes. Si vous n’êtes pas certain que la personne habitera le logement pendant un an, consultez d’abord un juriste.' },
        ],
    },
    n9: {
        short: 'N9', h1: 'Remettre un avis N9 à votre locateur, avec une date valide',
        title: 'Avis N9 du locataire (Ontario) : calcul du préavis de 60 jours et remplissage | pdfcanada.ca',
        description: 'Locataires : trouvez la date la plus proche possible sur un N9 (60 jours, ou 28 à la semaine), y compris la règle de février et mars et la règle des 10 jours après un N12, et remplissez votre propre copie du formulaire de la CLI.',
        lede: 'Vous déménagez? La date de votre N9 doit tomber au moins 60 jours plus tard, le dernier jour d’une période de location. Il existe des règles spéciales pour février, mars et après un N12. Nous faisons le calcul et remplissons votre propre copie du formulaire.',
        who: 'Pour les locataires de l’Ontario qui mettent fin à leur location.',
        officialName: 'N9 Avis du locataire de son intention de résilier la location', fileHint: 'Fr_N9.pdf (français) ou N9.pdf (anglais)',
        rules: [
            'Au moins 60 jours de préavis, ou 28 jours pour une location à la journée ou à la semaine.',
            'La date doit être le dernier jour d’une période de location, et pas avant la fin d’un bail à durée fixe.',
            'Fin février : avis remis au plus tard le 1er janvier. Fin mars : au plus tard le 1er février.',
            'Si votre locateur vous a remis un N12 ou un N13, 10 jours suffisent, n’importe quel jour.',
            'Par la poste : 5 jours de plus; par messager : 1 jour ouvrable de plus.',
        ],
        faqs: [
            { q: 'Mon bail est terminé. Faut-il quand même 60 jours?', a: 'Oui. À la fin d’un bail à durée fixe, la location continue au mois; les 60 jours habituels (28 à la semaine) s’appliquent.' },
            { q: 'Mon locateur peut-il m’obliger à signer un N9 à l’emménagement?', a: 'En général non : un N9 signé d’avance n’est pas exécutoire, sauf exceptions limitées pour certains logements étudiants et maisons de soins. Voir la page 2 du N9.' },
            { q: 'Envoyez-vous ou conservez-vous mon formulaire?', a: 'Non. Vous téléchargez vous-même le formulaire officiel; il est rempli dans votre navigateur et n’est jamais téléversé.' },
            { q: 'Est-ce un avis juridique?', a: 'Non. Pour un cas inhabituel, communiquez avec la CLI ou une clinique juridique.' },
        ],
    },
    lease: {
        short: 'Bail type', h1: 'Remplir le bail type de l’Ontario, étape par étape',
        title: 'Bail type de l’Ontario (formulaire 2229E) : remplissage guidé | pdfcanada.ca',
        description: 'Remplissez le bail type officiel de l’Ontario (2229E) en étapes claires : tableau du loyer, services et services publics, dépôts avec la limite légale vérifiée. Votre fichier reste sur votre appareil.',
        lede: 'La plupart des locations résidentielles privées en Ontario doivent utiliser le bail type du gouvernement. Nous vous guidons en langage clair, vérifions la limite du dépôt et les totaux, puis remplissons votre propre copie du formulaire officiel.',
        who: 'Pour les locateurs et locataires de l’Ontario qui commencent une location.',
        officialName: 'Convention de location à usage d’habitation (bail type), 2229E', fileHint: '2229e_standard-lease_static.pdf, la version « static » du site des formulaires de l’Ontario',
        rules: [
            'Obligatoire pour la plupart des locations résidentielles privées commencées le 1er mars 2021 ou après.',
            'Toutes les sections sont obligatoires et ne peuvent pas être modifiées; les conditions supplémentaires vont dans une annexe.',
            'Le dépôt de loyer ne peut pas dépasser le loyer d’une période, ou d’un mois si la période est plus longue.',
            'Le dépôt pour les clés doit être remboursable.',
        ],
        faqs: [
            { q: 'Pourquoi le formulaire anglais?', a: 'L’Ontario publie le bail en français (2229F) seulement sous forme dynamique, qu’un navigateur ne peut pas remplir. La version anglaise « static » a des champs normaux. Vous pouvez aussi utiliser notre résumé pour remplir le 2229F dans Adobe Reader.' },
            { q: 'Pourquoi la version « static »?', a: 'La version par défaut est un formulaire dynamique que seul Adobe Reader peut remplir; la version « static » a des champs ordinaires. Le contenu est le même.' },
            { q: 'Envoyez-vous ou conservez-vous mon bail?', a: 'Non. Le fichier est rempli dans votre navigateur et n’est jamais téléversé.' },
            { q: 'Est-ce un avis juridique?', a: 'Non. Les conditions supplémentaires et les situations inhabituelles méritent un avis juridique.' },
        ],
    },
};

export const formCopy = (form: FormId, lang: Lang) => (lang === 'fr' ? fr : en)[form];

export const hubCopy = {
    en: {
        title: 'Ontario Landlord & Tenant Forms: N4, N12, N9 and Standard Lease | pdfcanada.ca',
        description: 'Guided, date-checked filling of the LTB N4, N12 and N9 notices and the Ontario Standard Lease. Free preview, $19.99 for 90 days, all four forms. Your files never leave your device.',
        h1: 'Ontario landlord and tenant forms, with the dates worked out',
        lede: 'Most notices that fail at the LTB fail on a date or a total. These step-by-step fillers do the date math from the rules printed on the forms, then fill your own copy of the official PDF.',
    },
    fr: {
        title: 'Formulaires locateur-locataire de l’Ontario : N4, N12, N9 et bail type | pdfcanada.ca',
        description: 'Remplissage guidé et vérification des dates pour les avis N4, N12 et N9 de la CLI et le bail type de l’Ontario. Aperçu gratuit, 19,99 $ pour 90 jours, les quatre formulaires. Vos fichiers restent sur votre appareil.',
        h1: 'Formulaires locateur-locataire de l’Ontario, avec les dates calculées',
        lede: 'La plupart des avis rejetés à la CLI le sont pour une date ou un total. Ces outils guidés calculent les dates selon les règles imprimées sur les formulaires, puis remplissent votre propre copie du PDF officiel.',
    },
};
