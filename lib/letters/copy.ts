/**
 * Copy for the Pack C pages. Sources (checked 2026-12-06):
 *  - Canada Evidence Act, s. 41 (form of solemn declaration): laws-lois.justice.gc.ca/eng/acts/C-5/page-9.html
 *  - travel.gc.ca/travelling/children/consent-letter (recommended, not required; contents; witness/notary; free template)
 *  - CBSA, children travelling: letter should include each custodial parent's or guardian's name, address and phone.
 */
import type { LetterDoc, Lang } from '@/lib/packs/routes';

export const GC_TEMPLATE: Record<Lang, string> = {
    en: 'https://travel.gc.ca/travelling/children/consent-letter',
    fr: 'https://voyage.gc.ca/fr/voyager/enfant/lettre-consentement',
};
export const EVIDENCE_ACT: Record<Lang, string> = {
    en: 'https://laws-lois.justice.gc.ca/eng/acts/C-5/page-9.html',
    fr: 'https://laws-lois.justice.gc.ca/fra/lois/C-5/page-9.html',
};

export interface DocCopy { short: string; h1: string; title: string; description: string; lede: string; who: string; points: string[]; faqs: { q: string; a: string }[] }

const C: Record<LetterDoc, Record<Lang, DocCopy>> = {
    statdec: {
        en: {
            short: 'Statutory declaration',
            h1: 'Write a statutory declaration, ready to sign',
            title: 'Statutory Declaration Template Canada: Fill In Online, PDF & Word',
            description: 'Build a statutory declaration in the Canada Evidence Act form, in English or French. Free preview; download PDF and Word for $12.99. Nothing is uploaded.',
            lede: 'Answer a few questions and get a clean declaration in the form set out in the Canada Evidence Act: caption, your facts as numbered paragraphs, the exact closing words and a blank jurat for the commissioner.',
            who: 'For a lost document, a name or address confirmation, a small estate, proof of a relationship or any time someone asks for “a statutory declaration”.',
            points: [
                'The closing sentence is the wording of s. 41 of the Canada Evidence Act, word for word.',
                'Facts become numbered paragraphs; the date of the jurat stays blank for the day you sign.',
                'English or French. PDF to print, Word to adjust a sentence.',
                'Built in your browser. What you type is never uploaded.',
            ],
            faqs: [
                { q: 'What is a statutory declaration?', a: 'A written statement of facts that you solemnly declare to be true in front of a person authorized to take it. It has the same force and effect as a statement made under oath, and knowingly making a false one is a criminal offence.' },
                { q: 'Who can witness it?', a: 'A commissioner for taking affidavits, a notary public, a lawyer, a justice of the peace or another person the law authorizes. Who qualifies, and what they charge, varies by province: call ahead and bring photo ID.' },
                { q: 'Can I sign it before I go?', a: 'No. You sign in front of the person taking the declaration, after they confirm who you are. Print it unsigned.' },
                { q: 'Which form does this use?', a: 'The form in section 41 of the federal Canada Evidence Act, widely used across Canada. Provinces have their own versions with very similar wording. If the organization asking for the declaration has its own form or names a specific law, use what they ask for.' },
                { q: 'Is this legal advice?', a: 'No. The tool lays out your facts in the standard form. It does not tell you what to declare or whether a declaration is the right document for your situation.' },
                { q: 'What do I get for $12.99?', a: 'Unlimited PDF and Word downloads of your declarations for 90 days. Filling in and the watermarked preview are free. Refund within 14 days if it did not work for you.' },
            ],
        },
        fr: {
            short: 'Déclaration solennelle',
            h1: 'Rédigez une déclaration solennelle prête à signer',
            title: 'Modèle de déclaration solennelle (Canada) : à remplir en ligne, PDF et Word',
            description: 'Créez une déclaration solennelle selon la formule de la Loi sur la preuve au Canada, en français ou en anglais. Aperçu gratuit; PDF et Word pour 12,99 $. Rien n’est téléversé.',
            lede: 'Répondez à quelques questions et obtenez une déclaration selon la formule de la Loi sur la preuve au Canada : en-tête, vos faits en paragraphes numérotés, la formule de clôture exacte et un espace vierge pour le commissaire.',
            who: 'Pour un document perdu, une confirmation de nom ou d’adresse, une petite succession, la preuve d’une relation, ou chaque fois qu’on vous demande « une déclaration solennelle ».',
            points: [
                'La phrase de clôture reprend mot pour mot l’article 41 de la Loi sur la preuve au Canada.',
                'Les faits deviennent des paragraphes numérotés; la date reste en blanc jusqu’au jour de la signature.',
                'En français ou en anglais. PDF à imprimer, Word pour ajuster une phrase.',
                'Créée dans votre navigateur. Ce que vous tapez n’est jamais téléversé.',
            ],
            faqs: [
                { q: 'Qu’est-ce qu’une déclaration solennelle?', a: 'Un énoncé écrit de faits que vous déclarez solennellement vrais devant une personne autorisée à le recevoir. Elle a la même force qu’une déclaration sous serment, et faire sciemment une fausse déclaration est une infraction criminelle.' },
                { q: 'Qui peut la recevoir?', a: 'Un commissaire aux affidavits, un notaire, un avocat, un juge de paix ou une autre personne que la loi autorise. Qui est admissible, et les frais, varient selon la province : appelez d’abord et apportez une pièce d’identité avec photo.' },
                { q: 'Puis-je la signer avant d’y aller?', a: 'Non. Vous signez devant la personne qui reçoit la déclaration, après qu’elle a vérifié votre identité. Imprimez-la sans la signer.' },
                { q: 'Quelle formule est utilisée?', a: 'Celle de l’article 41 de la Loi sur la preuve au Canada, utilisée partout au pays. Les provinces ont leurs propres versions, au libellé très semblable. Si l’organisme qui la demande a son propre formulaire ou cite une loi précise, suivez ses consignes.' },
                { q: 'Est-ce un avis juridique?', a: 'Non. L’outil met vos faits en forme selon la formule habituelle. Il ne vous dit pas quoi déclarer ni si une déclaration est le bon document dans votre situation.' },
                { q: 'Qu’est-ce que j’obtiens pour 12,99 $?', a: 'Des téléchargements PDF et Word illimités de vos déclarations pendant 90 jours. Le remplissage et l’aperçu avec filigrane sont gratuits. Remboursement dans les 14 jours si l’outil ne vous a pas convenu.' },
            ],
        },
    },
    travel: {
        en: {
            short: 'Child travel consent letter',
            h1: 'Consent letter for a child travelling abroad',
            title: 'Child Travel Consent Letter Canada: Bilingual, PDF & Word',
            description: 'Write a consent letter for a child travelling without one or both parents, in English, French or both. Includes what CBSA and travel.gc.ca list. Free preview; $12.99 to download.',
            lede: 'Answer questions about the parents, the children and the trip. You get a letter with every detail the Government of Canada lists, signature lines for each parent, a witness block and space for a notary.',
            who: 'For a child travelling with one parent, grandparents, a relative, a friend, a school or team group, or alone.',
            points: [
                'Each parent’s or guardian’s full name, address and phone, as CBSA asks.',
                'The accompanying adult, destinations and dates, as travel.gc.ca lists.',
                'English, French, or both in one file. Several children in one letter.',
                'Optional permission for emergency medical care during the trip.',
            ],
            faqs: [
                { q: 'Is a consent letter mandatory?', a: 'No Canadian law requires one, but the Government of Canada recommends it for any child travelling abroad without both parents, and border officers or airlines may ask for it, on the way out or on the way back.' },
                { q: 'Who should sign it?', a: 'Each parent or person with decision-making responsibility who is not travelling with the child. If both parents are travelling separately, or neither is, both should sign.' },
                { q: 'Does it need to be notarized?', a: 'It is not required. The government recommends having it signed in front of a witness, ideally a notary or commissioner, so its authenticity is not questioned.' },
                { q: 'Isn’t there a free template?', a: 'Yes. The Government of Canada offers a free template to fill in by hand on travel.gc.ca, and it works. This tool writes the letter from your answers instead, handles several children and parents, gives you English, French or both, and lets you redo it for 90 days.' },
                { q: 'What else should we carry?', a: 'The child’s passport, a copy of the letter, and copies of any custody order or other legal document about who makes decisions for the child. Also check the destination country’s own rules for minors.' },
                { q: 'Is anything uploaded?', a: 'No. The letter is written in your browser. Names, addresses and passport numbers stay on your device.' },
            ],
        },
        fr: {
            short: 'Lettre de consentement au voyage',
            h1: 'Lettre de consentement pour un enfant qui voyage à l’étranger',
            title: 'Lettre de consentement voyage enfant (Canada) : bilingue, PDF et Word',
            description: 'Rédigez une lettre de consentement pour un enfant qui voyage sans l’un de ses parents ou sans les deux, en français, en anglais ou les deux. Aperçu gratuit; 12,99 $ pour télécharger.',
            lede: 'Répondez aux questions sur les parents, les enfants et le voyage. Vous obtenez une lettre avec chaque élément que le gouvernement du Canada énumère, une ligne de signature pour chaque parent, un bloc témoin et un espace pour un notaire.',
            who: 'Pour un enfant qui voyage avec un seul parent, ses grands-parents, un proche, un ami, un groupe scolaire ou sportif, ou seul.',
            points: [
                'Nom complet, adresse et téléphone de chaque parent ou tuteur, comme le demande l’ASFC.',
                'L’adulte accompagnateur, les destinations et les dates, comme l’indique voyage.gc.ca.',
                'En français, en anglais ou les deux dans un seul fichier. Plusieurs enfants dans une même lettre.',
                'Autorisation facultative pour des soins médicaux urgents pendant le voyage.',
            ],
            faqs: [
                { q: 'La lettre de consentement est-elle obligatoire?', a: 'Aucune loi canadienne ne l’exige, mais le gouvernement du Canada la recommande pour tout enfant qui voyage à l’étranger sans ses deux parents, et des agents frontaliers ou des transporteurs peuvent la demander, au départ ou au retour.' },
                { q: 'Qui doit la signer?', a: 'Chaque parent ou personne ayant les responsabilités décisionnelles qui ne voyage pas avec l’enfant. Si les deux parents voyagent séparément, ou si aucun ne voyage, les deux devraient signer.' },
                { q: 'Faut-il la faire notarier?', a: 'Ce n’est pas obligatoire. Le gouvernement recommande de la signer devant un témoin, idéalement un notaire ou un commissaire, pour que son authenticité ne soit pas mise en doute.' },
                { q: 'N’existe-t-il pas un modèle gratuit?', a: 'Oui. Le gouvernement du Canada offre un modèle gratuit à remplir à la main sur voyage.gc.ca, et il fonctionne. Cet outil rédige plutôt la lettre à partir de vos réponses, gère plusieurs enfants et parents, la produit en français, en anglais ou les deux, et vous permet de la refaire pendant 90 jours.' },
                { q: 'Quoi apporter d’autre?', a: 'Le passeport de l’enfant, une copie de la lettre et des copies de toute ordonnance de garde ou autre document juridique sur les décisions concernant l’enfant. Vérifiez aussi les règles du pays de destination pour les mineurs.' },
                { q: 'Quelque chose est-il téléversé?', a: 'Non. La lettre est rédigée dans votre navigateur. Les noms, adresses et numéros de passeport restent sur votre appareil.' },
            ],
        },
    },
};

export const docCopy = (d: LetterDoc, lang: Lang) => C[d][lang];

export const lettersHubCopy: Record<Lang, { h1: string; title: string; description: string; lede: string }> = {
    en: {
        h1: 'Declarations & letters, ready to sign',
        title: 'Statutory Declaration & Child Travel Consent Letter (Canada)',
        description: 'Two documents Canadians are often asked for: a statutory declaration and a child travel consent letter. English or French, PDF and Word. Free preview.',
        lede: 'Two documents people are often asked for at short notice. Fill them in free, see the full preview, and pay only to download.',
    },
    fr: {
        h1: 'Déclarations et lettres prêtes à signer',
        title: 'Déclaration solennelle et lettre de consentement au voyage (Canada)',
        description: 'Deux documents souvent demandés : la déclaration solennelle et la lettre de consentement au voyage d’un enfant. Français ou anglais, PDF et Word. Aperçu gratuit.',
        lede: 'Deux documents qu’on vous demande souvent à court préavis. Remplissez-les gratuitement, voyez l’aperçu complet, et payez seulement pour télécharger.',
    },
};
