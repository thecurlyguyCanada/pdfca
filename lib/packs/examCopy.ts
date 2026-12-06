/**
 * Landing-page copy per exam, English and French. Claims are about this product only; exam facts are limited to
 * what the exam owners publish, and every page says plainly that this is an independent resource.
 */
import type { ExamId } from './catalog';
import type { Lang } from './routes';

export interface ExamCopy {
    short: string;
    h1: string;
    keywordH1: string;
    title: string;
    keywordTitle: string;
    description: string;
    keywordDescription: string;
    lede: string;
    audience: string;
    includes: string[];
    faqs: { q: string; a: string }[];
}

const commonFaqEn = (name: string, mockItems: number, mockMinutes: number): { q: string; a: string }[] => [
    { q: 'Who writes and checks the questions?', a: `Every ${name} question is original, written from public sources such as provincial practice standards, open nursing textbooks and public health guidance. Each one shows its rationale and the source it is based on. A licensed nurse reviews every question before it is published; questions that have not passed review are never sold.` },
    { q: 'Are these real exam questions?', a: 'No. They are original practice questions written to match the published competencies. We never use recalled questions, official samples or questions from other prep companies.' },
    { q: 'How does access work without an account?', a: 'After you pay, this browser unlocks right away and you get an email with a restore link. Open that link on any other phone or computer to unlock it too. Your progress syncs anonymously; we never store your answers with your name or email.' },
    { q: 'What does it cost, and does it renew?', a: 'One payment gives you 90 days. Nothing renews unless you tick the optional monthly box at checkout. If you need more time later you can add 60 days with a one-time payment. You can get a full refund within 14 days, no questions asked.' },
    { q: 'Can this tell me if I will pass?', a: `No. The readiness report shows how you are doing on practice questions in each area of the exam and where to focus. No practice tool can predict a pass. The timed mock has ${mockItems} questions in ${mockMinutes} minutes.` },
    { q: 'Is this affiliated with the exam owner or a regulator?', a: 'No. This is an independent practice resource from pdfcanada.ca. It is not affiliated with or endorsed by any exam owner, nursing regulator or school.' },
];

const commonFaqFr = (name: string, mockItems: number, mockMinutes: number): { q: string; a: string }[] => [
    { q: 'Qui rédige et vérifie les questions?', a: `Chaque question ${name} est originale, rédigée à partir de sources publiques comme les normes d’exercice provinciales, des manuels de soins infirmiers libres et des conseils de santé publique. Chacune affiche son explication et sa source. Une infirmière ou un infirmier autorisé révise chaque question avant sa publication; les questions non révisées ne sont jamais vendues.` },
    { q: 'S’agit-il de vraies questions d’examen?', a: 'Non. Ce sont des questions de pratique originales, rédigées selon les compétences publiées. Nous n’utilisons jamais de questions mémorisées, d’exemples officiels ni de questions d’autres entreprises de préparation.' },
    { q: 'Comment fonctionne l’accès sans compte?', a: 'Après le paiement, ce navigateur est débloqué immédiatement et vous recevez un courriel avec un lien de restauration. Ouvrez ce lien sur un autre téléphone ou ordinateur pour le débloquer aussi. Vos progrès se synchronisent anonymement; nous ne conservons jamais vos réponses avec votre nom ou votre courriel.' },
    { q: 'Combien ça coûte et est-ce que ça se renouvelle?', a: 'Un seul paiement vous donne 90 jours. Rien ne se renouvelle sauf si vous cochez la case mensuelle facultative au paiement. Si vous avez besoin de plus de temps, ajoutez 60 jours par un paiement unique. Remboursement complet dans les 14 jours, sans questions.' },
    { q: 'Est-ce que cela peut me dire si je vais réussir?', a: `Non. Le bilan montre vos résultats aux questions de pratique dans chaque domaine de l’examen et où concentrer vos efforts. Aucun outil de pratique ne peut prédire une réussite. L’examen simulé compte ${mockItems} questions en ${mockMinutes} minutes.` },
    { q: 'Est-ce affilié au propriétaire de l’examen ou à un ordre professionnel?', a: 'Non. Il s’agit d’une ressource de pratique indépendante de pdfcanada.ca, non affiliée à un propriétaire d’examen, à un ordre infirmier ou à une école, et non approuvée par eux.' },
];

export function examCopy(exam: ExamId, lang: Lang, counts: { items: number; mockItems: number; mockMinutes: number }): ExamCopy {
    const fr = lang === 'fr';
    const n = counts.items.toLocaleString(fr ? 'fr-CA' : 'en-CA');
    switch (exam) {
        case 'nacc-psw': return fr ? {
            short: 'PSSP de la NACC',
            h1: 'Préparation à l’examen PSSP de la NACC',
            keywordH1: 'Questions pratiques pour l’examen PSSP de la NACC',
            title: 'Préparation à l’examen PSSP de la NACC : diagnostic gratuit | pdfcanada.ca',
            keywordTitle: 'Questions pratiques examen PSSP NACC, avec explications | pdfcanada.ca',
            description: `Préparez l’examen de préposé aux services de soutien à la personne de la NACC : ${n} questions originales avec explications et sources, examen simulé chronométré, diagnostic gratuit.`,
            keywordDescription: 'Questions pratiques originales pour l’examen PSSP de la NACC, avec réponses, explications et sources. Commencez par un diagnostic gratuit de 25 questions.',
            lede: 'Des questions originales sur les 14 domaines de la norme de formation PSSP de l’Ontario, chacune avec son explication et sa source. Commencez gratuitement, voyez où vous en êtes, puis étudiez ce qui compte.',
            audience: 'Pour les étudiantes et étudiants PSSP en Ontario qui se préparent à l’examen provincial de la NACC.',
            includes: [`${n} questions avec explication pour chaque option`, 'Pratique par domaine, avec répétition espacée des questions manquées', `Examen simulé chronométré de ${counts.mockItems} questions`, 'Bilan par domaine et 20 prochaines questions suggérées', 'Examen de pratique imprimable et listes de vérification des habiletés', 'Fonctionne hors ligne une fois chargé'],
            faqs: commonFaqFr('PSSP', counts.mockItems, counts.mockMinutes),
        } : {
            short: 'NACC PSW',
            h1: 'NACC PSW exam prep',
            keywordH1: 'NACC PSW exam practice questions',
            title: 'NACC PSW Exam Prep: Free Diagnostic Test | pdfcanada.ca',
            keywordTitle: 'NACC PSW Exam Practice Questions with Rationales | pdfcanada.ca',
            description: `Prepare for the NACC personal support worker exam: ${n} original questions with rationales and sources, a timed mock exam and a free 25-question diagnostic.`,
            keywordDescription: 'Original NACC PSW exam practice questions with answers, rationales and sources. Start with a free 25-question diagnostic; no account needed.',
            lede: 'Original questions across all 14 areas of Ontario’s PSW training standard, each with its rationale and source. Start free, see where you stand, then study what matters.',
            audience: 'For PSW students in Ontario preparing for the provincial NACC exam.',
            includes: [`${n} questions with a rationale for every option`, 'Practice by area, with spaced review of the ones you miss', `A ${counts.mockItems}-question timed mock exam`, 'Readiness report by area and your next 20 questions', 'Printable practice exam and skills checklists', 'Works offline once loaded'],
            faqs: commonFaqEn('PSW', counts.mockItems, counts.mockMinutes),
        };
        case 'rex-pn': return fr ? {
            short: 'REx-PN',
            h1: 'Préparation à l’examen REx-PN',
            keywordH1: 'Questions pratiques REx-PN',
            title: 'Préparation REx-PN en français et en anglais : diagnostic gratuit | pdfcanada.ca',
            keywordTitle: 'Questions pratiques REx-PN avec explications, en français | pdfcanada.ca',
            description: `Préparez le REx-PN (infirmière ou infirmier auxiliaire autorisé) : ${n} questions originales en français et en anglais, avec explications et sources, et un examen simulé chronométré.`,
            keywordDescription: 'Questions pratiques REx-PN originales en français, avec réponses, explications et sources. Diagnostic gratuit de 25 questions, sans compte.',
            lede: 'Chaque question existe en français et en anglais, avec une explication pour chaque option et une source publique. Couvre les domaines du plan d’examen publié pour les IAA.',
            audience: 'Pour les candidates et candidats IAA en Ontario et en Colombie-Britannique, y compris les infirmières et infirmiers formés à l’étranger.',
            includes: [`${n} questions en français et en anglais`, 'Questions à choix multiple, à réponses multiples et de calcul de doses', `Examen simulé chronométré de ${counts.mockItems} questions`, 'Bilan par domaine du plan d’examen', 'Répétition espacée et questions marquées', 'Examen de pratique imprimable avec corrigé'],
            faqs: commonFaqFr('REx-PN', counts.mockItems, counts.mockMinutes),
        } : {
            short: 'REx-PN',
            h1: 'REx-PN exam prep',
            keywordH1: 'REx-PN practice questions',
            title: 'REx-PN Exam Prep in English and French: Free Diagnostic | pdfcanada.ca',
            keywordTitle: 'REx-PN Practice Questions with Rationales | pdfcanada.ca',
            description: `Prepare for the REx-PN (practical nurse exam): ${n} original questions in English and French with rationales and sources, dosage calculations and a timed mock exam.`,
            keywordDescription: 'Original REx-PN practice questions with answers, rationales and sources, in English and French. Free 25-question diagnostic; no account needed.',
            lede: 'Every question is in English and French, with a rationale for every option and a public source. Covers the areas of the published practical nurse test plan.',
            audience: 'For practical nurse candidates in Ontario and British Columbia, including internationally educated nurses.',
            includes: [`${n} questions in English and French`, 'Multiple choice, select-all-that-apply and dosage calculation', `A ${counts.mockItems}-question timed mock exam`, 'Readiness report by test-plan area', 'Spaced review and flagged questions', 'Printable practice exam with answer key'],
            faqs: commonFaqEn('REx-PN', counts.mockItems, counts.mockMinutes),
        };
        case 'nclex-rn': return fr ? {
            short: 'NCLEX-RN',
            h1: 'Préparation au NCLEX-RN pour le Canada',
            keywordH1: 'Questions pratiques NCLEX-RN',
            title: 'Préparation NCLEX-RN au Canada : études de cas et diagnostic gratuit | pdfcanada.ca',
            keywordTitle: 'Questions pratiques NCLEX-RN de type nouvelle génération | pdfcanada.ca',
            description: `Préparez le NCLEX-RN au Canada : ${n} questions originales, dont des études de cas évolutives, des grilles, des textes à trous, des surlignages et des nœuds papillon, avec explications et sources.`,
            keywordDescription: 'Questions pratiques NCLEX-RN originales de type nouvelle génération avec explications et sources canadiennes. Diagnostic gratuit de 25 questions.',
            lede: 'Des études de cas évolutives et tous les formats de questions de nouvelle génération, rédigés avec des unités SI et des normes canadiennes. L’interface est en français; les questions sont pour l’instant en anglais, et la traduction est prévue.',
            audience: 'Pour les diplômées et diplômés en soins infirmiers et les infirmières et infirmiers formés à l’étranger qui passent le NCLEX-RN au Canada.',
            includes: [`${n} questions, dont 20 études de cas de 6 questions`, 'Grilles, textes à trous, surlignage, mise en ordre, nœuds papillon et calculs', `Examen simulé chronométré de ${counts.mockItems} questions avec difficulté adaptée`, 'Bilan par domaine du plan d’examen', 'Répétition espacée et questions marquées', 'Aide-mémoire imprimable : valeurs de laboratoire et sécurité des médicaments'],
            faqs: commonFaqFr('NCLEX-RN', counts.mockItems, counts.mockMinutes),
        } : {
            short: 'NCLEX-RN',
            h1: 'NCLEX-RN prep for Canada',
            keywordH1: 'NCLEX-RN practice questions',
            title: 'NCLEX-RN Prep for Canada: Case Studies and Free Diagnostic | pdfcanada.ca',
            keywordTitle: 'NCLEX-RN Practice Questions (Next Generation Formats) | pdfcanada.ca',
            description: `Prepare for the NCLEX-RN in Canada: ${n} original questions, including unfolding case studies, matrix, cloze, highlight and bowtie items, each with a rationale and source.`,
            keywordDescription: 'Original NCLEX-RN practice questions in Next Generation formats, with rationales and Canadian sources. Free 25-question diagnostic; no account needed.',
            lede: 'Unfolding case studies and every Next Generation item format, written with SI units and Canadian practice standards. Each question shows its rationale and a public source.',
            audience: 'For nursing graduates and internationally educated nurses writing the NCLEX-RN in Canada.',
            includes: [`${n} questions, including 20 six-question case studies`, 'Matrix, cloze, highlight, ordering, bowtie and calculation items', `A ${counts.mockItems}-question timed mock with an adaptive-style difficulty ramp`, 'Readiness report by test-plan area', 'Spaced review and flagged questions', 'Printable lab values and medication safety cheat sheet'],
            faqs: commonFaqEn('NCLEX-RN', counts.mockItems, counts.mockMinutes),
        };
    }
}
