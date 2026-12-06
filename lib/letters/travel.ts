/**
 * Consent letter for a child travelling abroad. Not legally required in Canada, but recommended (travel.gc.ca,
 * page dated 2026-09-02). Content follows the items travel.gc.ca lists (child's name; names and contact details
 * of the parents or persons with decision-making responsibility; the accompanying adult's full name, address,
 * contact details and relationship; destination, duration and dates) and CBSA's note that the letter must
 * include each custodial parent's or guardian's full name, address and telephone number. Both recommend that a
 * witness (ideally a notary) sign it; the letter carries witness and notary blocks.
 */
import { BLANK, longDate, type Block } from './model';

export interface Person { name: string; address: string; phone: string; email: string }
export interface Child { name: string; dob: string; passport: string; country: string }
export interface TravelData {
    lang: 'en' | 'fr' | 'both';
    date: string; // ISO date of the letter
    parents: (Person & { role: 'parent' | 'guardian' })[];
    children: Child[];
    mode: 'adult' | 'alone' | 'group';
    adult: Person & { relationship: string; passport: string };
    group: { name: string; contact: string; phone: string };
    destinations: string; depart: string; return: string;
    medical: boolean; notes: string;
}

export function travelErrors(d: TravelData): string[] {
    const e: string[] = [];
    if (!d.parents.length || d.parents.some((p) => !p.name.trim() || !p.address.trim() || !p.phone.trim())) e.push('parents');
    if (!d.children.length || d.children.some((c) => !c.name.trim() || !c.dob)) e.push('children');
    if (d.mode === 'adult' && (!d.adult.name.trim() || !d.adult.relationship.trim())) e.push('adult');
    if (d.mode === 'group' && !d.group.name.trim()) e.push('group');
    if (!d.destinations.trim() || !d.depart || !d.return) e.push('trip');
    if (d.depart && d.return && d.return < d.depart) e.push('dates');
    return e;
}

const join = (xs: string[], lang: 'en' | 'fr') => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${lang === 'fr' ? 'et' : 'and'} ${xs[xs.length - 1]}`);

function one(d: TravelData, lang: 'en' | 'fr'): Block[] {
    const fr = lang === 'fr';
    const we = d.parents.length > 1;
    const kids = d.children.length > 1;
    const names = join(d.parents.map((p) => p.name.trim()), lang);
    const allGuardians = d.parents.every((p) => p.role === 'guardian');
    const roleEn = allGuardians ? (we ? 'persons with decision-making responsibility for' : 'person with decision-making responsibility for') : (we ? 'parents or persons with decision-making responsibility for' : 'parent or person with decision-making responsibility for');
    const roleFr = allGuardians ? (we ? 'les personnes ayant les responsabilités décisionnelles à l’égard' : 'la personne ayant les responsabilités décisionnelles à l’égard') : (we ? 'les parents ou les personnes ayant les responsabilités décisionnelles à l’égard' : 'le parent ou la personne ayant les responsabilités décisionnelles à l’égard');
    const date = (iso: string) => (iso ? longDate(iso, lang) : BLANK);
    const b: Block[] = [
        { t: 'title', text: fr ? 'LETTRE DE CONSENTEMENT POUR UN ENFANT QUI VOYAGE À L’ÉTRANGER' : 'CONSENT LETTER FOR A CHILD TRAVELLING ABROAD' },
        { t: 'p', text: fr ? `Date : ${date(d.date)}` : `Date: ${date(d.date)}` },
        {
            t: 'p',
            text: fr
                ? `${we ? 'Nous' : 'Je'}, ${names}, ${we ? 'sommes' : 'suis'} ${roleFr} ${kids ? 'des enfants suivants' : 'de l’enfant suivant'} :`
                : `${we ? 'We' : 'I'}, ${names}, ${we ? 'are the' : 'am the'} ${roleEn} the following ${kids ? 'children' : 'child'}:`,
        },
    ];
    d.children.forEach((c) => b.push({
        t: 'kv', rows: [
            [fr ? 'Nom' : 'Name', c.name.trim()],
            [fr ? 'Date de naissance' : 'Date of birth', date(c.dob)],
            ...(c.passport.trim() ? [[fr ? 'Passeport' : 'Passport', `${c.passport.trim()}${c.country.trim() ? ` (${c.country.trim()})` : ''}`] as [string, string]] : []),
        ],
    }));
    const pl = (one: string, many: string) => (kids ? many : one);
    b.push({ t: 'p', text: fr
        ? `${we ? 'Nous consentons' : 'Je consens'} à ce que ${pl('cet enfant voyage', 'ces enfants voyagent')} à l’extérieur du Canada aux conditions suivantes :`
        : `${we ? 'We consent' : 'I consent'} to ${pl('this child', 'these children')} travelling outside Canada as follows:` });
    b.push({ t: 'kv', rows: [
        [fr ? 'Destination(s)' : 'Destination(s)', d.destinations.trim()],
        [fr ? 'Départ' : 'Departure', date(d.depart)],
        [fr ? 'Retour' : 'Return', date(d.return)],
    ] });
    if (d.mode === 'adult') {
        b.push({ t: 'p', text: fr ? 'En compagnie de :' : 'Accompanied by:' });
        b.push({
            t: 'kv', rows: [
                [fr ? 'Nom' : 'Name', d.adult.name.trim()],
                [fr ? 'Lien avec l’enfant' : 'Relationship to the child', d.adult.relationship.trim()],
                [fr ? 'Adresse' : 'Address', d.adult.address.trim()],
                [fr ? 'Téléphone' : 'Phone', d.adult.phone.trim()],
                ...(d.adult.email.trim() ? [[fr ? 'Courriel' : 'Email', d.adult.email.trim()] as [string, string]] : []),
                ...(d.adult.passport.trim() ? [[fr ? 'Passeport' : 'Passport', d.adult.passport.trim()] as [string, string]] : []),
            ].filter((r) => r[1]) as [string, string][],
        });
    } else if (d.mode === 'group') {
        b.push({ t: 'p', text: fr ? 'Avec le groupe ou l’organisme suivant :' : 'With the following group or organization:' });
        b.push({ t: 'kv', rows: [[fr ? 'Groupe' : 'Group', d.group.name.trim()], [fr ? 'Responsable' : 'Person in charge', d.group.contact.trim()], [fr ? 'Téléphone' : 'Phone', d.group.phone.trim()]].filter((r) => r[1]) as [string, string][] });
    } else {
        b.push({ t: 'p', text: fr ? `${pl('L’enfant voyagera', 'Les enfants voyageront')} sans être ${pl('accompagné', 'accompagnés')} d’un adulte.` : `${pl('The child', 'The children')} will travel without an accompanying adult.` });
    }
    if (d.medical && d.mode !== 'alone') {
        const who = d.mode === 'adult' ? d.adult.name.trim() : d.group.contact.trim() || d.group.name.trim();
        b.push({ t: 'p', text: fr
            ? `${we ? 'Nous autorisons' : 'J’autorise'} ${who} à consentir à des soins médicaux urgents pour ${kids ? 'les enfants' : 'l’enfant'} pendant le voyage si ${we ? 'nous ne pouvons pas être joints' : 'je ne peux pas être joint(e)'}.`
            : `${we ? 'We authorize' : 'I authorize'} ${who} to consent to emergency medical treatment for the ${kids ? 'children' : 'child'} during the trip if ${we ? 'we cannot' : 'I cannot'} be reached.` });
    }
    if (d.notes.trim()) b.push({ t: 'p', text: d.notes.trim() });
    b.push({ t: 'p', text: fr ? `Pour toute question, ${we ? 'veuillez nous joindre' : 'veuillez me joindre'} :` : `For any questions, please contact ${we ? 'us' : 'me'}:` });
    d.parents.forEach((p) => b.push({
        t: 'kv', rows: [
            [fr ? 'Nom' : 'Name', p.name.trim()], [fr ? 'Adresse' : 'Address', p.address.trim()], [fr ? 'Téléphone' : 'Phone', p.phone.trim()],
            ...(p.email.trim() ? [[fr ? 'Courriel' : 'Email', p.email.trim()] as [string, string]] : []),
        ],
    }));
    b.push({ t: 'space' });
    d.parents.forEach((p) => b.push({ t: 'sig', lines: [fr ? `Signature de ${p.name.trim()}` : `Signature of ${p.name.trim()}`, fr ? 'Date :' : 'Date:'] }));
    b.push({ t: 'h', text: fr ? 'Signé en présence de' : 'Signed in the presence of' });
    b.push({ t: 'sig', lines: [fr ? 'Signature du témoin' : 'Signature of witness', fr ? 'Nom du témoin, en lettres moulées' : 'Witness name, printed', fr ? 'Date :' : 'Date:'] });
    b.push({ t: 'sig', lines: [fr ? 'Notaire ou commissaire (recommandé) : signature, nom et sceau' : 'Notary public or commissioner (recommended): signature, name and seal'] });
    return b;
}

export function buildTravel(d: TravelData): Block[] {
    if (d.lang === 'both') return [...one(d, 'en'), { t: 'break' }, ...one(d, 'fr')];
    return one(d, d.lang);
}
