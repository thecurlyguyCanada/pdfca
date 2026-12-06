/**
 * Statutory (solemn) declaration in the form set out in s. 41 of the Canada Evidence Act, R.S.C. 1985, c. C-5
 * (read 2026-12-06: https://laws-lois.justice.gc.ca/eng/acts/C-5/page-9.html and /fra/lois/C-5/page-9.html):
 *   "I, ……, solemnly declare that (state the fact or facts declared to), and I make this solemn declaration
 *    conscientiously believing it to be true, and knowing that it is of the same force and effect as if made
 *    under oath. Declared before me …… at …… this …… day of …… 19……"
 * The declaration must be made before a commissioner for taking affidavits, notary public or other person the
 * section lists, so the declarant signs in front of them; the date and place of the jurat are left blank unless
 * the user chooses to fill the place in advance. The year line reads "20" instead of the statute's "19".
 */
import { BLANK, SHORT, provCaption, PROVS, type Block, type Prov } from './model';

export interface StatdecData {
    lang: 'en' | 'fr';
    name: string; city: string; prov: Prov;
    matter: string; // optional "In the matter of …"
    facts: string[];
    juratCity: string; juratProv: Prov | ''; // optional: where it will be declared
}

export function statdecErrors(d: StatdecData): string[] {
    const e: string[] = [];
    if (!d.name.trim()) e.push('name');
    if (!d.city.trim()) e.push('city');
    if (!d.facts.some((f) => f.trim())) e.push('facts');
    return e;
}

export function buildStatdec(d: StatdecData): Block[] {
    const fr = d.lang === 'fr';
    const facts = d.facts.map((f) => f.trim()).filter(Boolean);
    const where = d.juratCity.trim() || BLANK;
    const wprov = d.juratProv ? PROVS[d.juratProv][d.lang] : SHORT;
    const blocks: Block[] = [
        { t: 'title', text: fr ? 'DÉCLARATION SOLENNELLE' : 'STATUTORY DECLARATION' },
        { t: 'caption', left: ['CANADA', provCaption(d.prov, d.lang)], right: fr ? '' : 'TO WIT:' },
    ];
    if (d.matter.trim()) blocks.push({ t: 'p', bold: true, text: fr ? `DANS L’AFFAIRE DE ${d.matter.trim()}` : `IN THE MATTER OF ${d.matter.trim()}` });
    const intro = fr
        ? `Je, ${d.name.trim()}, ${/^[aeiouyhâéèêîôûAEIOUYHÂÉÈÊÎÔÛ]/.test(d.city.trim()) ? 'd’' : 'de '}${d.city.trim()}, ${PROVS[d.prov].fr}, déclare solennellement que :`
        : `I, ${d.name.trim()}, of ${d.city.trim()}, ${PROVS[d.prov].en}, solemnly declare that:`;
    blocks.push({ t: 'p', text: intro });
    if (facts.length === 1) blocks.push({ t: 'p', text: facts[0] });
    else facts.forEach((f, i) => blocks.push({ t: 'num', n: i + 1, text: f }));
    blocks.push({
        t: 'p',
        text: fr
            ? 'Et je fais cette déclaration solennelle, la croyant consciencieusement vraie et sachant qu’elle a la même force et le même effet que si elle était faite sous serment.'
            : 'And I make this solemn declaration conscientiously believing it to be true, and knowing that it is of the same force and effect as if made under oath.',
    });
    blocks.push({ t: 'space' });
    blocks.push({
        t: 'jurat',
        left: fr
            ? [`Déclaré devant moi à ${where}, ${wprov}, ce ${SHORT} jour de ${SHORT} 20____.`, '', '', '______________________________', 'Commissaire aux affidavits, notaire ou autre personne autorisée', 'Nom, titre et sceau ou tampon']
            : [`Declared before me at ${where}, ${wprov}, this ${SHORT} day of ${SHORT}, 20____.`, '', '', '______________________________', 'Commissioner for taking affidavits, notary public or other authorized person', 'Name, title and seal or stamp'],
        right: ['', '', '', '______________________________', fr ? 'Signature du déclarant' : 'Signature of declarant', d.name.trim()],
    });
    blocks.push({ t: 'space' });
    blocks.push({
        t: 'small',
        text: fr
            ? 'Ne signez pas avant d’être devant la personne qui reçoit la déclaration. Formule prévue à l’article 41 de la Loi sur la preuve au Canada.'
            : 'Do not sign until you are in front of the person taking the declaration. Form set out in section 41 of the Canada Evidence Act.',
    });
    return blocks;
}
