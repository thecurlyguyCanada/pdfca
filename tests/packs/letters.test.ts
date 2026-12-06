import { describe, it, expect } from 'vitest';
import { buildStatdec, statdecErrors, type StatdecData } from '@/lib/letters/statdec';
import { buildTravel, travelErrors, type TravelData } from '@/lib/letters/travel';
import { provCaption } from '@/lib/letters/model';
import { renderPdf, renderDocx } from '@/lib/letters/render';
import type { Block } from '@/lib/letters/model';

const text = (bs: Block[]) => bs.map((b) => ('text' in b ? b.text : 'rows' in b ? b.rows.flat().join(' ') : 'lines' in b ? b.lines.join(' ') : 'left' in b ? [...b.left, ...('right' in b && Array.isArray(b.right) ? b.right : [b.right ?? ''])].join(' ') : '')).join('\n');

const sd: StatdecData = { lang: 'en', name: 'Alex Martin', city: 'Ottawa', prov: 'ON', matter: '', facts: ['I lost my passport on May 3, 2026.'], juratCity: '', juratProv: '' };

describe('statutory declaration', () => {
    it('uses the s. 41 Canada Evidence Act wording, EN and FR', () => {
        expect(text(buildStatdec(sd))).toContain('And I make this solemn declaration conscientiously believing it to be true, and knowing that it is of the same force and effect as if made under oath.');
        expect(text(buildStatdec(sd))).toContain('I, Alex Martin, of Ottawa, Ontario, solemnly declare that:');
        const fr = text(buildStatdec({ ...sd, lang: 'fr' }));
        expect(fr).toContain('Et je fais cette déclaration solennelle, la croyant consciencieusement vraie et sachant qu’elle a la même force et le même effet que si elle était faite sous serment.');
        expect(fr).toContain('Je, Alex Martin, d’Ottawa, Ontario, déclare solennellement que :');
    });
    it('numbers several facts and leaves the jurat date blank', () => {
        const b = buildStatdec({ ...sd, facts: ['One.', ' ', 'Two.'] });
        expect(b.filter((x) => x.t === 'num')).toHaveLength(2);
        expect(text(b)).toMatch(/this _+ day of _+, 20____/);
    });
    it('flags missing answers', () => {
        expect(statdecErrors({ ...sd, name: ' ', facts: [''] })).toEqual(['name', 'facts']);
    });
    it('captions provinces and territories', () => {
        expect(provCaption('ON', 'en')).toBe('PROVINCE OF ONTARIO');
        expect(provCaption('YT', 'en')).toBe('YUKON');
        expect(provCaption('ON', 'fr')).toBe('PROVINCE DE L’ONTARIO');
        expect(provCaption('QC', 'fr')).toBe('PROVINCE DU QUÉBEC');
        expect(provCaption('BC', 'fr')).toBe('PROVINCE DE LA COLOMBIE-BRITANNIQUE');
    });
});

const parent = { name: 'Sam Lee', address: '1 Main St, Toronto ON M1M 1M1', phone: '416-555-0100', email: '', role: 'parent' as const };
const td: TravelData = {
    lang: 'en', date: '2026-12-06', parents: [parent], children: [{ name: 'Mia Lee', dob: '2016-04-02', passport: 'AB123456', country: 'Canada' }],
    mode: 'adult', adult: { name: 'Jo Lee', address: '2 Main St', phone: '416-555-0101', email: '', relationship: 'Aunt', passport: '' },
    group: { name: '', contact: '', phone: '' }, destinations: 'France', depart: '2027-03-10', return: '2027-03-20', medical: true, notes: '',
};

describe('travel consent letter', () => {
    it('includes every parent’s name, address and phone (CBSA) and the trip', () => {
        const t = text(buildTravel(td));
        for (const s of [parent.name, parent.address, parent.phone, 'Mia Lee', 'Jo Lee', 'Aunt', 'France', 'March 10, 2027']) expect(t).toContain(s);
        expect(t).toContain('I, Sam Lee, am the parent or person with decision-making responsibility for the following child:');
        expect(t).toContain('emergency medical treatment');
    });
    it('switches to plural and builds both languages', () => {
        const b = buildTravel({ ...td, lang: 'both', parents: [parent, { ...parent, name: 'Kim Lee' }] });
        const t = text(b);
        expect(t).toContain('We, Sam Lee and Kim Lee, are the parents');
        expect(t).toContain('Nous, Sam Lee et Kim Lee, sommes les parents');
        expect(b.filter((x) => x.t === 'break')).toHaveLength(1);
    });
    it('validates', () => {
        expect(travelErrors(td)).toEqual([]);
        expect(travelErrors({ ...td, return: '2027-03-01' })).toEqual(['dates']);
        expect(travelErrors({ ...td, mode: 'group' })).toEqual(['group']);
    });
});

describe('renderers', () => {
    it('produce a PDF and a Word file', async () => {
        const blocks = [...buildStatdec({ ...sd, facts: ['A “quoted” fact — with a dash.', 'Second.'] }), { t: 'break' } as Block, ...buildTravel({ ...td, lang: 'fr' })];
        const pdf = await renderPdf(blocks, { title: 'Test' });
        expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
        const docx = await renderDocx(blocks, { title: 'Test' });
        const head = new Uint8Array(await docx.arrayBuffer()).slice(0, 2);
        expect(String.fromCharCode(...head)).toBe('PK');
    });
});
