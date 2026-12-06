import type { Lang } from '@/lib/packs/routes';

/** 14 days, weakest areas first. Pure function of the per-area scores. */
export function studyPlan(lang: Lang, cats: { id: string; name: string; score: number | null; weight: number }[], mock: { items: number; minutes: number }) {
    const fr = lang === 'fr';
    const order = [...cats].sort((a, b) => (a.score ?? -1) - (b.score ?? -1) || b.weight - a.weight);
    const [w1, w2, w3, w4] = order;
    const names = (xs: (typeof order[number] | undefined)[]) => xs.filter(Boolean).map((x) => x!.name).join(fr ? ' et ' : ' and ');
    return [
        { days: '1–3', text: fr ? `Pratique ciblée : ${names([w1, w2])}. 25 questions par jour, lisez chaque explication.` : `Focused practice: ${names([w1, w2])}. 25 questions a day; read every explanation.` },
        { days: '4–6', text: fr ? `Pratique ciblée : ${names([w3, w4])}. Revoyez chaque jour les questions manquées la veille.` : `Focused practice: ${names([w3, w4])}. Each day, redo yesterday’s missed questions.` },
        { days: '7–9', text: fr ? 'Pratique mixte pondérée comme l’examen, 40 questions par jour.' : 'Mixed practice weighted like the exam, 40 questions a day.' },
        { days: '10', text: fr ? `Examen simulé chronométré : ${mock.items} questions, ${mock.minutes} minutes.` : `Timed mock exam: ${mock.items} questions, ${mock.minutes} minutes.` },
        { days: '11–13', text: fr ? 'Reprenez les domaines les plus faibles de l’examen simulé, puis la file de révision.' : 'Work through the weakest areas from the mock, then your review queue.' },
        { days: '14', text: fr ? 'Lisez votre bilan. Refaites les questions marquées. Reposez-vous.' : 'Read your report. Redo flagged questions. Rest.' },
    ];
}
