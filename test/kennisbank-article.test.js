'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../server');

const SLUG = 'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte';
const PATH = '/kennisbank/' + SLUG;

let server;
let base;

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    base = `http://127.0.0.1:${port}`;
});

after(async () => {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('kennisbank article: wanneer AD na 1 jaar ziekte', () => {
    it('serves unique article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Arbeidsdeskundig onderzoek na 1 jaar \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Wanneer een arbeidsdeskundig onderzoek na 1 jaar ziekte\? Week 42 tot 52 vs eerder inzetten, valkuilen bij wachten\. Vraag een offerte of kennismaking\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Wanneer een arbeidsdeskundig onderzoek na 1 jaar ziekte\?<\/h2>/);
        assert.match(body, /ijkpunt, geen startsein/);
        assert.match(body, /kennisbank\/poortwachter-tijdlijn/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);

        assert.match(html, /kennisbank\/kosten-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/fml-izp-lezen-belastbaarheid/);
        assert.match(html, /kennisbank\/voorbereiden-gesprek-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/wat-doet-arbeidsdeskundige/);
    });

    it('is listed in sitemap.xml', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${PATH}`));
    });
});

const VERPLICHT_SLUG = 'verplicht-arbeidsdeskundig-onderzoek';
const VERPLICHT_PATH = '/kennisbank/' + VERPLICHT_SLUG;

describe('kennisbank article: is AD onderzoek verplicht', () => {
    it('serves unique article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + VERPLICHT_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Is arbeidsdeskundig onderzoek verplicht\? \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Is een arbeidsdeskundig onderzoek verplicht\? Wet Poortwachter vs UWV-praktijk, mythes en risico van overslaan\. Vraag een offerte of kennismaking\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${VERPLICHT_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Is een arbeidsdeskundig onderzoek verplicht\?<\/h2>/);
        assert.match(body, /verplicht arbeidsdeskundig onderzoek/);
        assert.match(body, /niet in elk dossier letterlijk/);
        assert.match(body, /kennisbank\/poortwachter-tijdlijn/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);

        assert.match(html, /kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte/);
        assert.match(html, /kennisbank\/kosten-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/wat-doet-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/voorbereiden-gesprek-arbeidsdeskundige/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
    });

    it('is listed in sitemap.xml and unique from sibling slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${VERPLICHT_PATH}`));
        assert.equal((xml.match(new RegExp(VERPLICHT_SLUG, 'g')) || []).length, 1);
    });
});

const WERKNEMER_SLUG = 'tips-werknemer-arbeidsdeskundig-onderzoek';
const WERKNEMER_PATH = '/kennisbank/' + WERKNEMER_SLUG;
const RESERVED_SLUGS = [
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'kosten-arbeidsdeskundig-onderzoek',
    'fml-izp-lezen-belastbaarheid',
    'wat-doet-arbeidsdeskundige',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
    'psychische-klachten-werkhervatting',
    'werkplekaanpassingen-subsidie',
    'mediation-arbeidsconflict',
];

describe('kennisbank article: tips werknemer arbeidsdeskundig onderzoek', () => {
    it('serves unique employee-facing article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + WERKNEMER_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Tips werknemer: arbeidsdeskundig onderzoek \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Tips voor werknemers bij een arbeidsdeskundig onderzoek: voorbereiding, rechten, beperkingen zonder medische oversharing. Vraag een kennismaking.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${WERKNEMER_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Tips voor werknemers bij een arbeidsdeskundig onderzoek');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Tips voor werknemers bij een arbeidsdeskundig onderzoek<\/h2>/);
        assert.match(body, /tips voor werknemers bij een arbeidsdeskundig onderzoek/);
        assert.match(body, /expliciet voor jou als werknemer/);
        assert.match(body, /zonder medisch te overdelen/);
        assert.match(body, /Arbeidsdeskundige versus bedrijfsarts/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /De onmisbare checklist/);
        assert.doesNotMatch(body, /\bBram\b/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /tips voor werknemers bij een arbeidsdeskundig onderzoek/i);

        assert.match(html, /kennisbank\/voorbereiden-gesprek-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/wat-doet-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/fml-izp-lezen-belastbaarheid/);
        assert.match(html, /kennisbank\/passende-arbeid/);
        assert.match(html, /kennisbank\/kosten-arbeidsdeskundig-onderzoek/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
        assert.match(html, /\/voor\/werknemer/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${WERKNEMER_PATH}`));
        assert.equal((xml.match(new RegExp(WERKNEMER_SLUG, 'g')) || []).length, 1);
        for (const slug of RESERVED_SLUGS) {
            assert.notEqual(slug, WERKNEMER_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const NADELEN_SLUG = 'nadelen-arbeidsdeskundig-onderzoek';
const NADELEN_PATH = '/kennisbank/' + NADELEN_SLUG;
const NADELEN_RESERVED = [
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'kosten-arbeidsdeskundig-onderzoek',
    'fml-izp-lezen-belastbaarheid',
    'wat-doet-arbeidsdeskundige',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
    'psychische-klachten-werkhervatting',
    'werkplekaanpassingen-subsidie',
    'mediation-arbeidsconflict',
];

describe('kennisbank article: nadelen arbeidsdeskundig onderzoek', () => {
    it('serves the employee and lawyer angle with FAQ schema and CTAs', async () => {
        const res = await fetch(base + NADELEN_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = 'Nadelen arbeidsdeskundig onderzoek: werknemer en jurist | Arbeidsdeskundig.com';
        const meta = 'Nadelen arbeidsdeskundig onderzoek: wat kan tegenvallen voor werknemer en jurist. Grenzen, voorbereiden, concept, deskundigenoordeel of second opinion.';
        assert.match(html, new RegExp('<title>' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</title>'));
        assert.ok(title.toLowerCase().includes('nadelen arbeidsdeskundig onderzoek'));
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.match(html, new RegExp('<meta name="description" content="' + meta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">'));
        assert.ok(meta.length >= 140 && meta.length <= 155, String(meta.length));
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${NADELEN_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);
        assert.match(html, /Laatst bijgewerkt: 2026-11-23/);
        assert.equal(html.includes('\u2014'), false);
        assert.equal((html.match(/<h1/g) || []).length, 1);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Nadelen arbeidsdeskundig onderzoek: wat kan tegenvallen, en wat je er zelf aan doet');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        for (const heading of [
            'Wat kan tegenvallen',
            'Welke beperkingen het onderzoek heeft',
            'Wat je zelf doet: het gesprek voorbereiden',
            'Reageren op het concept',
            'Deskundigenoordeel of second opinion',
            'De werkgeversafweging staat elders',
            'Offerte of aanmelden',
        ]) {
            assert.match(body, new RegExp('<h2>' + heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</h2>'));
        }
        assert.match(body, /nadelen arbeidsdeskundig onderzoek/);
        assert.match(body, /binnen het onderzoek zelf/);
        assert.match(body, /7:658a lid 4 BW/);
        assert.match(body, /https:\/\/www\.matchvermogen\.nl\/nadelen-van-arbeidsdeskundig-onderzoek\//);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /papieren werkelijkheid/);
        assert.doesNotMatch(body, /kille keuring/);
        assert.doesNotMatch(body, /mokerslag/);
        assert.doesNotMatch(body, /verplicht nummertje/);
        assert.doesNotMatch(body, /onmisbare waarde van de échte expert/);
        assert.equal(body.includes('\u2014'), false);
        assert.equal(body.includes('\u2013'), false);
        assert.doesNotMatch(body, /€/);
        assert.match(body, /setView\('aanmelden'\)/);
        assert.match(body, /openArtikel\('voorbereiden-gesprek-arbeidsdeskundige'\)/);

        const words = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length > 1500, String(words.length));
        const firstWords = words.slice(0, 100).join(' ');
        assert.match(firstWords, /nadelen arbeidsdeskundig onderzoek/i);
        assert.match(firstWords, /nadelen van een arbeidsdeskundig onderzoek/i);

        assert.match(body, /href="\/kennisbank\/voorbereiden-gesprek-arbeidsdeskundige"/);
        assert.match(body, /href="\/kennisbank\/second-opinion-arbeidsdeskundige"/);
        assert.match(body, /href="\/kennisbank\/deskundigenoordeel"/);
        assert.match(body, /href="\/kennisbank\/deskundigenoordeel-vs-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/passende-arbeid"/);
        assert.match(body, /href="\/kennisbank\/fml-izp-lezen-belastbaarheid"/);
        assert.match(body, /href="\/kennisbank\/tips-werknemer-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/kosten-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/wat-doet-arbeidsdeskundige"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.match(body, /href="\/aanmelden"/);
        assert.match(body, /calendly\.com\/matchvermogen\/call-15-min/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].dateModified, '2026-11-23');
        assert.equal(articles[0].headline, h1Match[1]);

        const faqStart = html.indexOf('id="artikel-faq-list"');
        assert.notEqual(faqStart, -1);
        const faqSlice = html.slice(faqStart, html.indexOf('id="artikel-gerelateerd"', faqStart));
        const questions = [...faqSlice.matchAll(/<button class="accordion-head"[^>]*>([^<]+)<span/g)].map((x) => x[1]);
        const answers = [...faqSlice.matchAll(/<div class="accordion-body-inner">([^<]*)<\/div>/g)].map((x) => x[1]);
        assert.equal(questions.length, answers.length);
        assert.ok(questions.length >= 5 && questions.length <= 7, String(questions.length));
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        assert.equal(faqs.length, 1);
        assert.equal(faqs[0].mainEntity.length, questions.length);
        faqs[0].mainEntity.forEach((item, i) => {
            assert.equal(item.name, questions[i]);
            assert.equal(item.acceptedAnswer.text, answers[i]);
        });
        assert.match(questions.join('\n'), /conceptrapport/);
        assert.match(questions.join('\n'), /deskundigenoordeel/);
        assert.match(questions.join('\n'), /second opinion/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${NADELEN_PATH}`));
        assert.equal((xml.match(new RegExp(NADELEN_SLUG, 'g')) || []).length, 1);
        for (const slug of NADELEN_RESERVED) {
            assert.notEqual(slug, NADELEN_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const RIV_BA_SLUG = 'riv-toets-bedrijfsarts-leidend';
const RIV_BA_PATH = '/kennisbank/' + RIV_BA_SLUG;
const RIV_BA_RESERVED = [
    'nadelen-arbeidsdeskundig-onderzoek',
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'kosten-arbeidsdeskundig-onderzoek',
    'fml-izp-lezen-belastbaarheid',
    'wat-doet-arbeidsdeskundige',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
    'psychische-klachten-werkhervatting',
    'werkplekaanpassingen-subsidie',
    'mediation-arbeidsconflict',
];

describe('kennisbank article: RIV-toets bedrijfsarts leidend', () => {
    it('serves unique actualiteit article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + RIV_BA_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>RIV-toets: bedrijfsarts leidend \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="RIV-toets: bedrijfsarts leidend \(wetsvoorstel 27 maart 2026\)\. Wat verandert voor het re-integratieverslag, wat AD nog onderbouwt\. Plan een onderzoek\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${RIV_BA_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'RIV-toets: bedrijfsarts leidend, wat betekent dat voor een arbeidsdeskundig onderzoek?');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>RIV-toets: bedrijfsarts leidend, wat betekent dat voor een arbeidsdeskundig onderzoek\?<\/h2>/);
        assert.match(body, /RIV-toets/);
        assert.match(body, /bedrijfsarts leidend/);
        assert.match(body, /wetsvoorstel/);
        assert.match(body, /voorgestelde wetgeving/);
        assert.match(body, /geen geldend recht/);
        assert.match(body, /re-integratieverslag/);
        assert.match(body, /27 maart 2026/);
        assert.match(body, /1 januari 2028/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /online of fysiek/i);
        assert.doesNotMatch(body, /keuzehulp/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /RIV-toets/);
        assert.match(firstWords, /bedrijfsarts leidend/);

        assert.match(html, /kennisbank\/verplicht-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte/);
        assert.match(html, /kennisbank\/kosten-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/wat-doet-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/fml-izp-lezen-belastbaarheid/);
        assert.match(html, /kennisbank\/riv-toets/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${RIV_BA_PATH}`));
        assert.equal((xml.match(new RegExp(RIV_BA_SLUG, 'g')) || []).length, 1);
        for (const slug of RIV_BA_RESERVED) {
            assert.notEqual(slug, RIV_BA_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const BESLISTERMIJN_SLUG = 'beslistermijn-wia-16-weken';
const BESLISTERMIJN_PATH = '/kennisbank/' + BESLISTERMIJN_SLUG;
const BESLISTERMIJN_RESERVED = [
    'riv-toets-bedrijfsarts-leidend',
    'nadelen-arbeidsdeskundig-onderzoek',
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'kosten-arbeidsdeskundig-onderzoek',
    'fml-izp-lezen-belastbaarheid',
    'wat-doet-arbeidsdeskundige',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
    'psychische-klachten-werkhervatting',
    'werkplekaanpassingen-subsidie',
    'mediation-arbeidsconflict',
];

describe('kennisbank article: beslistermijn WIA 16 weken', () => {
    it('serves unique actualiteit article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + BESLISTERMIJN_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Beslistermijn WIA: 16 weken \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Beslistermijn WIA 16 weken: wat de wacht na de aanvraag betekent, hoe je het dossier UWV-proof houdt, en waarom een snel AD-rapport helpt. Offerte.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${BESLISTERMIJN_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Beslistermijn WIA 16 weken: dossier UWV-proof terwijl je wacht');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Beslistermijn WIA 16 weken: dossier UWV-proof terwijl je wacht<\/h2>/);
        assert.match(body, /beslistermijn WIA 16 weken/);
        assert.match(body, /ná ontvangst van de WIA-aanvraag/);
        assert.match(body, /1 januari 2026/);
        assert.match(body, /tijdelijk 16 weken/);
        assert.match(body, /ontvangstbevestiging/);
        assert.match(body, /voorschot/);
        assert.match(body, /2 tot 5 weken/);
        assert.match(body, /verkort de beslistermijn van UWV niet/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /online of fysiek/i);
        assert.doesNotMatch(body, /keuzehulp/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /beslistermijn WIA 16 weken/i);

        assert.match(html, /kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte/);
        assert.match(html, /kennisbank\/verplicht-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/kosten-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/riv-toets/);
        assert.match(html, /kennisbank\/wat-doet-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/fml-izp-lezen-belastbaarheid/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${BESLISTERMIJN_PATH}`));
        assert.equal((xml.match(new RegExp(BESLISTERMIJN_SLUG, 'g')) || []).length, 1);
        for (const slug of BESLISTERMIJN_RESERVED) {
            assert.notEqual(slug, BESLISTERMIJN_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const SECOND_OPINION_SLUG = 'second-opinion-arbeidsdeskundige';
const SECOND_OPINION_PATH = '/kennisbank/' + SECOND_OPINION_SLUG;
const SECOND_OPINION_RESERVED = [
    'beslistermijn-wia-16-weken',
    'riv-toets-bedrijfsarts-leidend',
    'nadelen-arbeidsdeskundig-onderzoek',
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'kosten-arbeidsdeskundig-onderzoek',
    'fml-izp-lezen-belastbaarheid',
    'wat-doet-arbeidsdeskundige',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
    'psychische-klachten-werkhervatting',
    'werkplekaanpassingen-subsidie',
    'mediation-arbeidsconflict',
];

describe('kennisbank article: second opinion arbeidsdeskundige', () => {
    it('serves unique commercial article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + SECOND_OPINION_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Second opinion arbeidsdeskundige \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Second opinion arbeidsdeskundige: wanneer twijfel terecht is, wat het wel en niet is, proces en relatie tot UWV. Vraag een offerte of kennismaking.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${SECOND_OPINION_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Second opinion arbeidsdeskundige: wanneer twijfel terecht is');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Second opinion arbeidsdeskundige: wanneer twijfel terecht is<\/h2>/);
        assert.match(body, /second opinion arbeidsdeskundige/);
        assert.match(body, /Wanneer twijfel terecht is/);
        assert.match(body, /Wat een second opinion wel en niet is/);
        assert.match(body, /deskundigenoordeel/);
        assert.match(body, /eerste arbeidsdeskundig onderzoek/);
        assert.match(body, /Hoe het proces loopt/);
        assert.match(body, /Relatie tot UWV/);
        assert.match(body, /aanvullend bewijs/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /online of fysiek/i);
        assert.doesNotMatch(body, /keuzehulp/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /second opinion arbeidsdeskundige/i);

        assert.match(html, /kennisbank\/wat-doet-arbeidsdeskundige/);
        assert.match(html, /kennisbank\/nadelen-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/verplicht-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/kosten-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/tips-werknemer-arbeidsdeskundig-onderzoek/);
        assert.match(html, /kennisbank\/voorbereiden-gesprek-arbeidsdeskundige/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${SECOND_OPINION_PATH}`));
        assert.equal((xml.match(new RegExp(SECOND_OPINION_SLUG, 'g')) || []).length, 1);
        for (const slug of SECOND_OPINION_RESERVED) {
            assert.notEqual(slug, SECOND_OPINION_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const GIDS_SLUG = 'arbeidsdeskundig-onderzoek-gids';
const GIDS_PATH = '/kennisbank/' + GIDS_SLUG;
const GIDS_CLUSTER = [
    'wat-doet-arbeidsdeskundige',
    'fml-izp-lezen-belastbaarheid',
    'fml-izp-hr-beslissen-actualiseren',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
    'arbeidsdeskundig-rapport-voorbeeld',
    'arbeidsdeskundig-rapport-checklist',
    'loonsanctie-voorkomen-dossierfouten',
    'kosten-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'verplicht-arbeidsdeskundig-onderzoek',
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'nadelen-arbeidsdeskundig-onderzoek',
    'riv-toets-bedrijfsarts-leidend',
    'beslistermijn-wia-16-weken',
    'wia-aanvraag-parallel-spoor-2',
    'spoor-2-zonder-spoor-1-afgerond',
    'second-opinion-arbeidsdeskundige',
    'deskundigenoordeel-vs-arbeidsdeskundig-onderzoek',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
];

describe('kennisbank hub: gids arbeidsdeskundig onderzoek', () => {
    it('serves a unique pillar page with SEO tags and crawlable cluster links', async () => {
        const res = await fetch(base + GIDS_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        const TITLE = 'Arbeidsdeskundig onderzoek: wat het is en hoe het werkt | Arbeidsdeskundig.com';
        const META = 'Arbeidsdeskundig onderzoek: de vier kernvragen, timing en de stappen. Zo weet je of eigen werk nog past. Vraag een offerte aan of meld je aan.';
        const H1 = 'Arbeidsdeskundig onderzoek: wat het is, wanneer en hoe het werkt';
        const titleCore = TITLE.replace(/ \| Arbeidsdeskundig\.com$/, '');
        assert.ok(titleCore.length >= 50 && titleCore.length <= 60, titleCore + ' (' + titleCore.length + ')');
        assert.ok(META.length >= 140 && META.length <= 155, String(META.length));

        assert.match(html, new RegExp('<title>' + TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</title>'));
        assert.match(html, new RegExp('<meta name="description" content="' + META.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">'));
        assert.match(html, new RegExp('<meta property="og:title" content="' + TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">'));
        assert.match(html, new RegExp('<meta property="og:description" content="' + META.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">'));
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${GIDS_PATH}">`));
        assert.equal((html.match(/<h1\b/g) || []).length, 1);
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);
        assert.match(html, /"@type":"BreadcrumbList"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], H1);
        assert.notEqual(h1Match[1], 'Arbeidsdeskundig onderzoek. Vanaf €999,-.');
        assert.notEqual(h1Match[1], 'Alles over arbeidsdeskundig onderzoek');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        for (const heading of [
            'Wat is een arbeidsdeskundig onderzoek?',
            'Welke vier vragen beantwoordt het onderzoek?',
            'Wanneer laat je een arbeidsdeskundig onderzoek doen?',
            'Is een arbeidsdeskundig onderzoek verplicht?',
            'Hoe verloopt een arbeidsdeskundig onderzoek?',
            'Wie vraagt een arbeidsdeskundig onderzoek aan, en wie voert het uit?',
            'Hoe lang duurt een arbeidsdeskundig onderzoek?',
            'Wat kost een arbeidsdeskundig onderzoek?',
            'Wat staat er in het rapport, en wat doe je ermee?',
            'Welke rechten heeft de werknemer?',
            'Wat is het verschil met de arbeidsdeskundige van UWV?',
            'Wat als je het niet eens bent?',
        ]) {
            assert.match(body, new RegExp('<h2 id="gids-[^"]+">' + heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</h2>'));
        }
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        assert.match(body, /matchvermogen\.nl/);
        assert.match(body, /vanaf €1\.095,- excl\. btw/);
        assert.doesNotMatch(body, /€1\.149|€1\.179|€1\.449|\+€295|\+€300/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /–/);
        assert.equal((body.match(/href="\/kennisbank\/voorbereiden-gesprek-arbeidsdeskundige"/g) || []).length, 1);

        const words = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 2000 && words.length <= 2800, 'word count ' + words.length);
        const firstWords = words.slice(0, 40).join(' ');
        assert.match(firstWords, /^Een arbeidsdeskundig onderzoek is /);
        assert.doesNotMatch(firstWords, /Binnen 24 uur opgepakt/);

        assert.equal((body.match(/<a class="btn-primary" href="\/offerte-aanvragen"/g) || []).length, 3);
        assert.equal((body.match(/<a class="btn-ghost" href="\/aanmelden"/g) || []).length, 3);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let match;
        while ((match = re.exec(html))) blocks.push(JSON.parse(match[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, H1);
        assert.equal(articles[0].dateModified, '2026-12-29');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        assert.equal(faqs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 5 && faqs[0].mainEntity.length <= 6);
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(crumbs.length, 1);

        for (const slug of GIDS_CLUSTER) {
            const hrefRe = new RegExp(`<a[^>]+href="/kennisbank/${slug}"`);
            assert.match(body, hrefRe, `hub missing crawlable href to ${slug}`);
        }

        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
    });

    it('is listed once in sitemap.xml and does not collide with cluster slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${GIDS_PATH}`));
        assert.match(xml, /<loc>https:\/\/www\.arbeidsdeskundig\.com\/kennisbank\/arbeidsdeskundig-onderzoek-gids<\/loc><lastmod>2026-12-29<\/lastmod>/);
        assert.equal((xml.match(new RegExp(GIDS_SLUG, 'g')) || []).length, 1);
        for (const slug of GIDS_CLUSTER) {
            assert.notEqual(slug, GIDS_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });

    it('is linked lightly from homepage and kennisbank listing', async () => {
        const home = await fetch(base + '/');
        assert.equal(home.status, 200);
        const homeHtml = await home.text();
        assert.match(homeHtml, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(homeHtml, /<a class="blog-link" href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"[^>]*>arbeidsdeskundig onderzoek<\/a>/);

        const linkedFrom = [
            '/kennisbank/verplicht-arbeidsdeskundig-onderzoek',
            '/kennisbank/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
            '/kennisbank/wat-doet-arbeidsdeskundige',
        ];
        for (const source of linkedFrom) {
            const sourceHtml = await (await fetch(base + source)).text();
            const sourceBodyStart = sourceHtml.indexOf('id="artikel-body">');
            const sourceBody = sourceHtml.slice(sourceBodyStart, sourceHtml.indexOf('</div>', sourceBodyStart));
            assert.match(
                sourceBody,
                /<a class="blog-link" href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"[^>]*>arbeidsdeskundig onderzoek<\/a>/,
                source
            );
        }

        const listing = await fetch(base + '/kennisbank');
        assert.equal(listing.status, 200);
        const listingHtml = await listing.text();
        assert.match(listingHtml, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(listingHtml, /<h1[^>]*>Alles over arbeidsdeskundig onderzoek<\/h1>/);
    });
});

const RAPPORT_SLUG = 'arbeidsdeskundig-rapport-voorbeeld';
const RAPPORT_PATH = '/kennisbank/' + RAPPORT_SLUG;
const RAPPORT_RESERVED = [
    'arbeidsdeskundig-onderzoek-gids',
    'wat-doet-arbeidsdeskundige',
    'fml-izp-lezen-belastbaarheid',
    'kosten-arbeidsdeskundig-onderzoek',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'nadelen-arbeidsdeskundig-onderzoek',
    'riv-toets-bedrijfsarts-leidend',
    'beslistermijn-wia-16-weken',
    'second-opinion-arbeidsdeskundige',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'passende-arbeid',
    'arbeidsdeskundige-vs-bedrijfsarts-casemanager',
];

describe('kennisbank article: wat zit er in een arbeidsdeskundig rapport', () => {
    it('expands the rapport stub into a unique asset article with SEO tags and schema', async () => {
        const res = await fetch(base + RAPPORT_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Wat staat in een arbeidsdeskundig rapport \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Wat zit er in een arbeidsdeskundig rapport\? Sectie voor sectie, wat UWV verwacht, en wat er níet in staat \(geen diagnose\)\. Offerte of kennismaking\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${RAPPORT_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Wat zit er in een arbeidsdeskundig rapport? Sectie voor sectie, wat UWV verwacht');
        assert.notEqual(h1Match[1], 'Wat staat er in een arbeidsdeskundig rapport? Opbouw en onderdelen');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Wat zit er in een arbeidsdeskundig rapport\? Sectie voor sectie, wat UWV verwacht<\/h2>/);
        assert.match(body, /wat zit er in een arbeidsdeskundig rapport/i);
        assert.match(body, /zonder echte cliëntgegevens/);
        assert.match(body, /Sectie 1: Vraagstelling/);
        assert.match(body, /Sectie 2: Geraadpleegde bronnen/);
        assert.match(body, /Sectie 3: Analyse/);
        assert.match(body, /Sectie 4: Conclusie/);
        assert.match(body, /Sectie 5: Advies/);
        assert.match(body, /Wat UWV verwacht te zien/);
        assert.match(body, /Wat er níet in het rapport staat/);
        assert.match(body, /Geen diagnose/);
        assert.match(body, /matchvermogen\.nl/);
        assert.match(body, /<table/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /online of fysiek/i);
        assert.doesNotMatch(body, /Bram/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /wat zit er in een arbeidsdeskundig rapport/i);

        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/fml-izp-lezen-belastbaarheid"/);
        assert.match(body, /href="\/kennisbank\/wat-doet-arbeidsdeskundige"/);
        assert.match(body, /href="\/kennisbank\/kosten-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/verplicht-arbeidsdeskundig-onderzoek"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);

        const pages = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) {
            const block = JSON.parse(m[1]);
            if (block['@type'] === 'FAQPage') pages.push(block);
        }
        assert.equal(pages.length, 1);
        const names = pages[0].mainEntity.map((q) => q.name);
        assert.ok(names.some((q) => /Wat zit er in een arbeidsdeskundig rapport/.test(q)));
        assert.ok(names.some((q) => /diagnose/i.test(q)));
        assert.ok(names.some((q) => /voorbeeldrapport|cliëntgegevens/.test(q)));
        assert.ok(!names.some((q) => q === 'Kan het onderzoek ook fysiek?'));
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${RAPPORT_PATH}`));
        assert.equal((xml.match(new RegExp(RAPPORT_SLUG, 'g')) || []).length, 1);
        for (const slug of RAPPORT_RESERVED) {
            assert.notEqual(slug, RAPPORT_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const VEROUDERD_SLUG = 'belastbaarheid-verouderd-nieuwe-fml-izp';
const VEROUDERD_PATH = '/kennisbank/' + VEROUDERD_SLUG;
const VEROUDERD_RESERVED = [
    'arbeidsdeskundig-rapport-voorbeeld',
    'arbeidsdeskundig-onderzoek-gids',
    'fml-izp-lezen-belastbaarheid',
    'fml-uitleg',
    'voorbereiden-gesprek-arbeidsdeskundige',
    'wat-doet-arbeidsdeskundige',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'verplicht-arbeidsdeskundig-onderzoek',
    'kosten-arbeidsdeskundig-onderzoek',
    'nadelen-arbeidsdeskundig-onderzoek',
    'second-opinion-arbeidsdeskundige',
    'riv-toets',
    'passende-arbeid',
    'arbeidsdeskundige-vs-bedrijfsarts-casemanager',
];

describe('kennisbank article: belastbaarheid verouderd nieuwe FML/IZP', () => {
    it('serves unique article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + VEROUDERD_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Belastbaarheid verouderd: nieuwe FML \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Belastbaarheid verouderd\? Wanneer een FML of IZP te oud is om een arbeidsdeskundig onderzoek te starten\. Wie een nieuwe vraagt\. Offerte of aanmelden\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${VEROUDERD_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Belastbaarheid verouderd: wanneer start je geen arbeidsdeskundig onderzoek zonder nieuwe FML/IZP?');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Belastbaarheid verouderd: wanneer start je geen arbeidsdeskundig onderzoek zonder nieuwe FML\/IZP\?<\/h2>/);
        assert.match(body, /belastbaarheid verouderd/);
        assert.match(body, /geen arbeidsdeskundig onderzoek zonder nieuwe FML/);
        assert.match(body, /Wat actueel in de praktijk betekent/);
        assert.match(body, /geen vaste wettelijke geldigheidsduur/);
        assert.match(body, /Wanneer je wel even wacht/);
        assert.match(body, /Wie vraagt een nieuwe FML of IZP/);
        assert.match(body, /bedrijfsarts/);
        assert.match(body, /Wat je riskeert als je toch start/);
        assert.match(body, /RIV-toets/);
        assert.match(body, /matchvermogen\.nl/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /wettelijke houdbaarheid van \d+ (weken|maanden)/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /belastbaarheid verouderd/i);
        assert.match(firstWords, /arbeidsdeskundig onderzoek/i);
        assert.match(firstWords, /FML of IZP/i);

        assert.match(body, /href="\/kennisbank\/fml-izp-lezen-belastbaarheid"/);
        assert.match(body, /href="\/kennisbank\/voorbereiden-gesprek-arbeidsdeskundige"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);

        const pages = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) {
            const block = JSON.parse(m[1]);
            if (block['@type'] === 'FAQPage') pages.push(block);
        }
        assert.equal(pages.length, 1);
        const names = pages[0].mainEntity.map((q) => q.name);
        assert.ok(names.some((q) => /te oud voor een arbeidsdeskundig onderzoek/.test(q)));
        assert.ok(names.some((q) => /actuele FML of IZP/.test(q)));
        assert.ok(names.some((q) => /Wie vraagt een nieuwe FML/.test(q)));
        assert.ok(!names.some((q) => q === 'Kan het onderzoek ook fysiek?'));
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${VEROUDERD_PATH}`));
        assert.equal((xml.match(new RegExp(VEROUDERD_SLUG, 'g')) || []).length, 1);
        for (const slug of VEROUDERD_RESERVED) {
            assert.notEqual(slug, VEROUDERD_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const PARALLEL_SLUG = 'wia-aanvraag-parallel-spoor-2';
const PARALLEL_PATH = '/kennisbank/' + PARALLEL_SLUG;
const PARALLEL_RESERVED = [
    'wia-aanvraag',
    'spoor2',
    'spoor2-kosten',
    'beslistermijn-wia-16-weken',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'arbeidsdeskundig-onderzoek-gids',
    'arbeidsdeskundig-rapport-voorbeeld',
    'riv-toets',
    'riv-toets-bedrijfsarts-leidend',
    'wat-doet-arbeidsdeskundige',
    'kosten-arbeidsdeskundig-onderzoek',
];

describe('kennisbank article: WIA-aanvraag parallel aan spoor 2', () => {
    it('serves unique article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + PARALLEL_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>WIA-aanvraag parallel aan spoor 2 \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="WIA-aanvraag parallel aan spoor 2: wie doet wat \(werkgever, werknemer, AD, UWV, coach\), valkuilen, en hoe je het dossier bij elkaar houdt\. Offerte\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${PARALLEL_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'WIA-aanvraag parallel aan spoor 2: wie coördineert wat?');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>WIA-aanvraag parallel aan spoor 2: wie coördineert wat\?<\/h2>/);
        assert.match(body, /WIA-aanvraag/);
        assert.match(body, /spoor 2/);
        assert.match(body, /wie coördineert wat/);
        assert.match(body, /Waarom ze vaak tegelijk lopen/);
        assert.match(body, /Wie doet wat/);
        assert.match(body, /Coördinatievalkuilen/);
        assert.match(body, /Wat HR en casemanagers wél doen/);
        assert.match(body, /werkgever/i);
        assert.match(body, /werknemer/i);
        assert.match(body, /arbeidsdeskundige/i);
        assert.match(body, /UWV/);
        assert.match(body, /coach/i);
        assert.match(body, /104 weken/);
        assert.match(body, /week 88/);
        assert.match(body, /<table/);
        assert.match(body, /matchvermogen\.nl/);
        assert.match(body, /bestmatchbv\.nl/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /online of fysiek/i);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /WIA-aanvraag/i);
        assert.match(firstWords, /spoor 2/i);
        assert.match(firstWords, /wie coördineert wat/i);

        assert.match(body, /href="\/kennisbank\/beslistermijn-wia-16-weken"/);
        assert.match(body, /href="\/kennisbank\/spoor2"/);
        assert.match(body, /href="\/kennisbank\/verplicht-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-rapport-voorbeeld"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);

        const pages = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) {
            const block = JSON.parse(m[1]);
            if (block['@type'] === 'FAQPage') pages.push(block);
        }
        assert.equal(pages.length, 1);
        const names = pages[0].mainEntity.map((q) => q.name);
        assert.ok(names.some((q) => /parallel lopen/.test(q)));
        assert.ok(names.some((q) => /Wie coördineert wat/.test(q)));
        assert.ok(names.some((q) => /spoor 2 stoppen/.test(q)));
        assert.ok(!names.some((q) => q === 'Kan het onderzoek ook fysiek?'));
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${PARALLEL_PATH}`));
        assert.equal((xml.match(new RegExp(PARALLEL_SLUG, 'g')) || []).length, 1);
        for (const slug of PARALLEL_RESERVED) {
            assert.notEqual(slug, PARALLEL_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const EARLY_SPOOR2_SLUG = 'spoor-2-zonder-spoor-1-afgerond';
const EARLY_SPOOR2_PATH = '/kennisbank/' + EARLY_SPOOR2_SLUG;
const EARLY_SPOOR2_RESERVED = [
    'wia-aanvraag-parallel-spoor-2',
    'spoor2',
    'spoor2-kosten',
    'spoor1a-spoor1b',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'arbeidsdeskundig-onderzoek-gids',
    'wat-doet-arbeidsdeskundige',
    'wia-aanvraag',
    'poortwachter-tijdlijn',
    'eerstejaarsevaluatie-arbeidsdeskundige',
    'kosten-arbeidsdeskundig-onderzoek',
];

describe('kennisbank article: spoor 2 zonder spoor 1 afgerond', () => {
    it('serves unique article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + EARLY_SPOOR2_PATH);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Spoor 2 zonder spoor 1 afgerond \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Spoor 2 starten zonder spoor 1 afgerond: wanneer dat mag, de mythe van eerst afsluiten, 1 jaar plus 6 weken, en welke documentatie blijft. Offerte.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${EARLY_SPOOR2_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Spoor 2 starten zonder spoor 1 afgerond: wanneer mag dat wél?');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Spoor 2 starten zonder spoor 1 afgerond: wanneer mag dat wél\?<\/h2>/);
        assert.match(body, /spoor 2/);
        assert.match(body, /spoor 1 afgerond/);
        assert.match(body, /wanneer mag dat wél/i);
        assert.match(body, /De mythe: eerst spoor 1 afgerond/);
        assert.match(body, /Wanneer het wél mag/);
        assert.match(body, /1 jaar plus 6 weken/);
        assert.match(body, /Documentatie die je wél nodig hebt/);
        assert.match(body, /Valkuilen/);
        assert.match(body, /Wat HR en casemanagers wél doen/);
        assert.match(body, /eerstejaars-evaluatie/);
        assert.match(body, /<table/);
        assert.match(body, /bestmatchbv\.nl/);
        assert.doesNotMatch(body, /matchvermogen\.nl/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /online of fysiek/i);
        assert.doesNotMatch(body, /—/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /Spoor 2 starten/i);
        assert.match(firstWords, /spoor 1 afgerond/i);
        assert.match(firstWords, /wanneer mag dat wél/i);

        assert.match(body, /href="\/kennisbank\/spoor2"/);
        assert.match(body, /href="\/kennisbank\/wia-aanvraag-parallel-spoor-2"/);
        assert.match(body, /href="\/kennisbank\/verplicht-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/wat-doet-arbeidsdeskundige"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);

        const pages = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) {
            const block = JSON.parse(m[1]);
            if (block['@type'] === 'FAQPage') pages.push(block);
        }
        assert.equal(pages.length, 1);
        const names = pages[0].mainEntity.map((q) => q.name);
        assert.ok(names.some((q) => /zonder dat spoor 1 is afgerond/.test(q)));
        assert.ok(names.some((q) => /1 jaar plus 6 weken/.test(q)));
        assert.ok(names.some((q) => /documentatie/.test(q)));
        assert.ok(names.some((q) => /mythe/.test(q)));
        assert.ok(names.some((q) => /valkuilen/.test(q)));
        assert.ok(!names.some((q) => q === 'Kan het onderzoek ook fysiek?'));
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${EARLY_SPOOR2_PATH}`));
        assert.equal((xml.match(new RegExp(EARLY_SPOOR2_SLUG, 'g')) || []).length, 1);
        for (const slug of EARLY_SPOOR2_RESERVED) {
            assert.notEqual(slug, EARLY_SPOOR2_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const GOOGLEBOT = { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' } };

describe('kennisbank redirect: /kennisbank/second-opinion', () => {
    it('301s the short slug to second-opinion-arbeidsdeskundige', async () => {
        const res = await fetch(base + '/kennisbank/second-opinion', { redirect: 'manual' });
        assert.equal(res.status, 301);
        const location = res.headers.get('location') || '';
        assert.match(location, /\/kennisbank\/second-opinion-arbeidsdeskundige$/);
    });

    it('does not list the short slug in sitemap.xml', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.doesNotMatch(xml, /kennisbank\/second-opinion</);
        assert.match(xml, /kennisbank\/second-opinion-arbeidsdeskundige</);
    });
});

const VS_SLUG = 'deskundigenoordeel-vs-arbeidsdeskundig-onderzoek';
const VS_PATH = '/kennisbank/' + VS_SLUG;
const VS_RESERVED = [
    'deskundigenoordeel',
    'second-opinion-arbeidsdeskundige',
    'arbeidsdeskundig-onderzoek-gids',
    'riv-toets',
    'wat-doet-arbeidsdeskundige',
    'verplicht-arbeidsdeskundig-onderzoek',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
    'fml-izp-hr-beslissen-actualiseren',
];

describe('kennisbank article: deskundigenoordeel vs arbeidsdeskundig onderzoek', () => {
    it('serves unique comparative article HTML with SEO tags and schema', async () => {
        const res = await fetch(base + VS_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Deskundigenoordeel of eigen onderzoek \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Deskundigenoordeel vs arbeidsdeskundig onderzoek: wanneer kies je welk instrument, wanneer beide, wanneer geen\. Voor HR en casemanagers\. Offerte of sparren\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${VS_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Deskundigenoordeel vs arbeidsdeskundig onderzoek: wanneer welk instrument?');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Deskundigenoordeel vs arbeidsdeskundig onderzoek: wanneer welk instrument\?<\/h2>/);
        assert.match(body, /deskundigenoordeel vs arbeidsdeskundig onderzoek/i);
        assert.match(body, /Twee instrumenten, twee vragen/);
        assert.match(body, /Wanneer kies je een arbeidsdeskundig onderzoek/);
        assert.match(body, /Wanneer kies je een deskundigenoordeel/);
        assert.match(body, /Wanneer beide, en in welke volgorde/);
        assert.match(body, /Wanneer geen van beide/);
        assert.match(body, /Mythes die de keuze vertroebelen/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /—/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 100).join(' ');
        assert.match(firstWords, /deskundigenoordeel vs arbeidsdeskundig onderzoek/i);

        assert.match(body, /href="\/kennisbank\/deskundigenoordeel"/);
        assert.match(body, /href="\/kennisbank\/second-opinion-arbeidsdeskundige"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/riv-toets"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
        assert.match(html, /<div class="view active" id="view-artikel">/);
        assert.doesNotMatch(html, /id="view-home"/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${VS_PATH}`));
        assert.equal((xml.match(new RegExp(VS_SLUG, 'g')) || []).length, 1);
        for (const slug of VS_RESERVED) {
            assert.notEqual(slug, VS_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const FML_HR_SLUG = 'fml-izp-hr-beslissen-actualiseren';
const FML_HR_PATH = '/kennisbank/' + FML_HR_SLUG;
const FML_HR_RESERVED = [
    'fml-izp-lezen-belastbaarheid',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
    'fml-uitleg',
    'wat-doet-arbeidsdeskundige',
    'arbeidsdeskundig-onderzoek-gids',
    'arbeidsdeskundige-vs-bedrijfsarts-casemanager',
    'deskundigenoordeel-vs-arbeidsdeskundig-onderzoek',
    'riv-toets',
    'voorbereiden-gesprek-arbeidsdeskundige',
];

describe('kennisbank article: FML/IZP HR beslissen actualiseren', () => {
    it('serves complementary HR decision article with SEO tags and schema', async () => {
        const res = await fetch(base + FML_HR_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>FML of IZP: wat mag HR beslissen\? \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="FML of IZP binnen\? Wat HR mag afleiden voor vervolgstappen, wanneer actualiseren, en wanneer je start, wacht of de bedrijfsarts vraagt\. Sparren of offerte\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${FML_HR_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'FML of IZP binnen: wat mag HR beslissen, en wanneer actualiseren?');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>FML of IZP binnen: wat mag HR beslissen, en wanneer actualiseren\?<\/h2>/);
        assert.match(body, /Wat HR wél mag afleiden/);
        assert.match(body, /Wat HR niet mag afleiden/);
        assert.match(body, /Drie beslismomenten: starten, wachten, bedrijfsarts/);
        assert.match(body, /Wanneer de FML of het IZP te oud is/);
        assert.match(body, /Van document naar volgende stap/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /—/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 80).join(' ');
        assert.match(firstWords, /FML of het IZP ligt op je bureau/);

        assert.match(body, /href="\/kennisbank\/fml-izp-lezen-belastbaarheid"/);
        assert.match(body, /href="\/kennisbank\/belastbaarheid-verouderd-nieuwe-fml-izp"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /calendly\.com\/matchvermogen\/call-15-min/);
        assert.match(html, /<div class="view active" id="view-artikel">/);
        assert.doesNotMatch(html, /id="view-home"/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${FML_HR_PATH}`));
        assert.equal((xml.match(new RegExp(FML_HR_SLUG, 'g')) || []).length, 1);
        for (const slug of FML_HR_RESERVED) {
            assert.notEqual(slug, FML_HR_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const CHECKLIST_SLUG = 'arbeidsdeskundig-rapport-checklist';
const CHECKLIST_PATH = '/kennisbank/' + CHECKLIST_SLUG;
const CHECKLIST_RESERVED = [
    'arbeidsdeskundig-rapport-voorbeeld',
    'riv-toets',
    'riv-toets-bedrijfsarts-leidend',
    'spoor-2-zonder-spoor-1-afgerond',
    'wia-aanvraag-parallel-spoor-2',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
    'arbeidsdeskundig-onderzoek-gids',
    'fml-izp-hr-beslissen-actualiseren',
    'deskundigenoordeel-vs-arbeidsdeskundig-onderzoek',
];

describe('kennisbank article: arbeidsdeskundig rapport checklist rechtspraak', () => {
    it('serves complementary checklist article with SEO tags, case law and schema', async () => {
        const res = await fetch(base + CHECKLIST_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Rapport-checklist uit rechtspraak \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Checklist arbeidsdeskundig rapport: aansluiting op de bedrijfsarts, documenteer afwijking, onderbouw start spoor 2\. Recente rechtspraak 2026\. Offerte of aanmelden\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${CHECKLIST_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);

        const h1Match = html.match(/id="artikel-titel">([^<]+)<\/h1>/);
        assert.ok(h1Match, 'SSR H1 missing');
        assert.equal(h1Match[1], 'Arbeidsdeskundig rapport: checklist uit recente rechtspraak');

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Arbeidsdeskundig rapport: checklist uit recente rechtspraak<\/h2>/);
        assert.match(body, /Drie kwaliteitspoorten|drie kwaliteitspoorten/);
        assert.match(body, /Aansluiting op (het oordeel van )?de bedrijfsarts/);
        assert.match(body, /Documenteer wanneer de arbeidsdeskundige afwijkt/);
        assert.match(body, /Onderbouw de start van spoor 2/);
        assert.match(body, /ECLI:NL:CRVB:2026:834/);
        assert.match(body, /ECLI:NL:RBGEL:2026:6466/);
        assert.match(body, /deeplink\.rechtspraak\.nl\/uitspraak\?id=ECLI:NL:CRVB:2026:834/);
        assert.match(body, /deeplink\.rechtspraak\.nl\/uitspraak\?id=ECLI:NL:RBGEL:2026:6466/);
        assert.match(body, /[Ee]erste aanleg/);
        assert.match(body, /geen juridisch advies/);
        assert.match(body, /faalpuntenlijst/);
        assert.doesNotMatch(body, /Sectie 1/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /Doe de gratis keuzehulp/);
        assert.doesNotMatch(body, /—/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 80).join(' ');
        assert.match(firstWords, /arbeidsdeskundig rapport/i);

        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-rapport-voorbeeld"/);
        assert.match(body, /href="\/kennisbank\/riv-toets"/);
        assert.match(body, /href="\/kennisbank\/spoor-2-zonder-spoor-1-afgerond"/);
        assert.match(html, /\/offerte-aanvragen/);
        assert.match(html, /\/aanmelden/);
        assert.match(html, /<div class="view active" id="view-artikel">/);
        assert.doesNotMatch(html, /id="view-home"/);

        const pages = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) {
            const block = JSON.parse(m[1]);
            if (block['@type'] === 'FAQPage') pages.push(block);
        }
        assert.equal(pages.length, 1);
        const names = pages[0].mainEntity.map((q) => q.name);
        assert.ok(names.some((q) => /checklist voor een arbeidsdeskundig rapport/.test(q)));
        assert.ok(names.some((q) => /afwijken van de bedrijfsarts/.test(q)));
        assert.ok(names.some((q) => /spoor 2/.test(q)));
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${CHECKLIST_PATH}`));
        assert.equal((xml.match(new RegExp(CHECKLIST_SLUG, 'g')) || []).length, 1);
        for (const slug of CHECKLIST_RESERVED) {
            assert.notEqual(slug, CHECKLIST_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const DOSSIER_SLUG = 'loonsanctie-voorkomen-dossierfouten';
const DOSSIER_PATH = '/kennisbank/' + DOSSIER_SLUG;
const DOSSIER_RESERVED = [
    'arbeidsdeskundig-rapport-checklist',
    'arbeidsdeskundig-onderzoek-gids',
    'poortwachter-tijdlijn',
    'riv-toets-bedrijfsarts-leidend',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'riv-toets',
    'spoor-2-zonder-spoor-1-afgerond',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
];

describe('kennisbank article: loonsanctie voorkomen dossierfouten', () => {
    it('serves a prevention checklist with SEO tags, schema and one h1', async () => {
        const res = await fetch(base + DOSSIER_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<title>Loonsanctie voorkomen: dossierfouten \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<meta name="description" content="Loonsanctie voorkomen: dicht de dossiergaten die UWV bij de RIV-toets ziet\. Tien fouten, en waar een tijdig onderzoek helpt\. Vraag een offerte\.">/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${DOSSIER_PATH}">`));
        assert.match(html, /"@type":"Article"/);
        assert.match(html, /"@type":"FAQPage"/);
        assert.match(html, /"datePublished":"2026-09-29"/);
        assert.match(html, /"dateModified":"2026-11-17"/);
        assert.match(html, /"name":"Niels Alderding"/);
        assert.match(html, /geregistreerd arbeidsdeskundige/);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        assert.match(html, /<div class="view active" id="view-artikel">/);
        assert.doesNotMatch(html, /id="view-home"/);

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1, `expected 1 <h1>, got ${h1s.length}`);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.match(h1s[0], /Loonsanctie voorkomen: 10 dossierfouten die UWV wél ziet/);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Loonsanctie voorkomen: 10 dossierfouten die UWV wél ziet<\/h2>/);
        assert.match(body, /<h3>1\. Geen of te late eerstejaarsevaluatie/);
        assert.match(body, /<h3>10\. Het RIV-dossier pas vlak voor de WIA/);
        assert.match(body, /maximaal 52 weken/);
        assert.match(body, /ECLI:NL:CRVB:2026:834/);
        assert.match(body, /ECLI:NL:RBGEL:2026:6466/);
        assert.match(body, /eerste aanleg/);
        assert.match(body, /geen juridisch advies/);
        assert.match(body, /zes weken na de eerstejaarsevaluatie/);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /bekorten/i);
        assert.doesNotMatch(body, /sanctierisicoscan/i);
        assert.doesNotMatch(body, /<h1/i);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 80).join(' ');
        assert.match(firstWords, /loonsanctie voorkom je/i);
        assert.match(firstWords, /RIV-toets/);

        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-rapport-checklist"/);
        assert.match(body, /href="\/kennisbank\/poortwachter-tijdlijn"/);
        assert.match(body, /href="\/kennisbank\/riv-toets-bedrijfsarts-leidend"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.match(body, /href="\/aanmelden"/);

        const pages = [];
        const articles = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) {
            const block = JSON.parse(m[1]);
            if (block['@type'] === 'FAQPage') pages.push(block);
            if (block['@type'] === 'Article') articles.push(block);
        }
        assert.equal(pages.length, 1);
        assert.equal(articles.length, 1);
        assert.equal(articles[0].datePublished, '2026-09-29');
        assert.equal(articles[0].dateModified, '2026-11-17');
        assert.equal(articles[0].author['@type'], 'Person');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        const names = pages[0].mainEntity.map((q) => q.name);
        assert.ok(names.length >= 4 && names.length <= 6, `expected 4-6 FAQs, got ${names.length}`);
        assert.ok(names.some((q) => /Hoe voorkom je een loonsanctie/.test(q)));
        assert.ok(names.some((q) => /checklist voor het arbeidsdeskundig rapport/.test(q)));
        assert.ok(!names.some((q) => /bekorten/i.test(q)));

        const checklist = await fetch(base + '/kennisbank/arbeidsdeskundig-rapport-checklist', GOOGLEBOT);
        assert.equal(checklist.status, 200);
        assert.match(await checklist.text(), /href="\/kennisbank\/loonsanctie-voorkomen-dossierfouten"/);
        const gids = await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT);
        assert.equal(gids.status, 200);
        assert.match(await gids.text(), /href="\/kennisbank\/loonsanctie-voorkomen-dossierfouten"/);
        const tijdlijn = await fetch(base + '/kennisbank/poortwachter-tijdlijn');
        assert.equal(tijdlijn.status, 200);
        assert.match(await tijdlijn.text(), /href="\/kennisbank\/loonsanctie-voorkomen-dossierfouten"/);
    });

    it('is listed once in sitemap.xml and does not collide with reserved slugs', async () => {
        const res = await fetch(base + '/sitemap.xml');
        assert.equal(res.status, 200);
        const xml = await res.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${DOSSIER_PATH}`));
        assert.equal((xml.match(new RegExp(DOSSIER_SLUG, 'g')) || []).length, 1);
        for (const slug of DOSSIER_RESERVED) {
            assert.notEqual(slug, DOSSIER_SLUG);
            assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com/kennisbank/${slug}`));
        }
    });
});

const UREN_SLUG = 'urenopbouw-stagneert-arbeidsdeskundig-onderzoek';
const UREN_PATH = '/kennisbank/' + UREN_SLUG;
const UREN_TITLE = 'Urenopbouw stagneert: onderzoek | Arbeidsdeskundig.com';
const UREN_H1 = 'Urenopbouw stagneert: wanneer zet je een arbeidsdeskundig onderzoek in?';
const UREN_META = 'Urenopbouw blijft hangen? Zie wanneer je een arbeidsdeskundig onderzoek inzet bij een stagnerende opbouw. Vraag vrijblijvend een offerte aan.';

describe('kennisbank article: urenopbouw stagneert', () => {
    it('serves 200 with one h1, SEO title, schema and sitemap presence', async () => {
        const res = await fetch(base + UREN_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, UREN_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.ok(title.length >= 50 && title.length <= 60, `title length ${title.length}`);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, UREN_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, `meta length ${desc.length}`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${UREN_PATH}">`));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1, `expected 1 <h1>, got ${h1s.length}`);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.match(h1s[0], new RegExp(UREN_H1.replace(/[?]/g, '\\?')));

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Welke signalen laten zien dat de urenopbouw echt stagneert\?<\/h2>/);
        assert.match(body, /<h2>Wat toetst de arbeidsdeskundige als de opbouw blijft hangen\?<\/h2>/);
        assert.match(body, /<h2>Hoe hangen week 42 en week 52 hieraan vast\?<\/h2>/);
        assert.match(body, /<h2>Nu inzetten of nog even monitoren\?<\/h2>/);
        assert.match(body, /<h2>Wat leg je als casemanager of HR klaar\?<\/h2>/);
        assert.match(body, /<h2>Waar vraag je het onderzoek aan\?<\/h2>/);
        assert.match(body, /50 tot 60 procent/);
        assert.match(body, /praktijkbeeld/);
        assert.match(body, /42e-weeksmelding/);
        assert.match(body, /maximaal 52 weken/);
        assert.match(body, /geen juridisch advies/);
        assert.match(body, /href="\/kennisbank\/spoor1a-spoor1b"/);
        assert.match(body, /href="\/kennisbank\/poortwachter-tijdlijn"/);
        assert.match(body, /href="\/kennisbank\/eerstejaarsevaluatie-arbeidsdeskundige"/);
        assert.doesNotMatch(body, /href="\/kennisbank\/jaarsevaluatie"/);
        assert.match(body, /href="\/kennisbank\/loonsanctie-voorkomen-dossierfouten"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/keuzehulp"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.match(body, /href="\/voor\/casemanager"/);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /–/);
        assert.doesNotMatch(body, /<h1/i);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 80).join(' ');
        assert.match(firstWords, /50 tot 60 procent/);
        assert.match(firstWords, /arbeidsdeskundig onderzoek/i);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, UREN_H1);
        assert.equal(articles[0].datePublished, '2026-10-06');
        assert.equal(articles[0].dateModified, '2026-10-06');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.ok(crumbs[0].itemListElement.some((it) => it.item === 'https://www.arbeidsdeskundig.com' + UREN_PATH));

        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtmlEnd = html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart);
        const faqHtml = html.slice(faqHtmlStart, faqHtmlEnd);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        assert.ok(visible.length >= 4 && visible.length <= 6);
        faqs[0].mainEntity.forEach((q, i) => {
            assert.equal(visible[i][1], q.name);
            assert.equal(visible[i][2], q.acceptedAnswer.text);
        });

        const map = await fetch(base + '/sitemap.xml');
        assert.equal(map.status, 200);
        const xml = await map.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${UREN_PATH}`));
        assert.equal((xml.match(new RegExp(UREN_SLUG, 'g')) || []).length, 1);

        const llms = await fetch(base + '/llms.txt');
        assert.equal(llms.status, 200);
        assert.match(await llms.text(), new RegExp(`https://www\\.arbeidsdeskundig\\.com${UREN_PATH}`));

        for (const related of ['/kennisbank/spoor1a-spoor1b', '/kennisbank/eerstejaarsevaluatie-arbeidsdeskundige', '/kennisbank/poortwachter-tijdlijn']) {
            const rel = await fetch(base + related, GOOGLEBOT);
            assert.equal(rel.status, 200);
            assert.match(await rel.text(), new RegExp(`href="${UREN_PATH}"`));
        }
    });
});

const GOEDKOOP_SLUG = 'goedkoopste-arbeidsdeskundig-onderzoek';
const GOEDKOOP_PATH = '/kennisbank/' + GOEDKOOP_SLUG;
const GOEDKOOP_TITLE = 'Goedkoopste arbeidsdeskundig onderzoek | Arbeidsdeskundig.com';
const GOEDKOOP_H1 = 'Goedkoopste arbeidsdeskundig onderzoek: waar je op let (2026)';
const GOEDKOOP_META = 'Goedkoopste arbeidsdeskundig onderzoek: vanaf €1.095. MKB klein €1.095, MKB groot €1.195. Tot 8% korting. Locatie +€225, spoed of tolk +€195 (excl. btw).';
const GOEDKOOP_STEEKPROEF = 'steekproef van 9 openbare tarieflijsten (oktober 2026): laagste ca. € 1.049, hoogste ca. € 1.625 excl. btw, middengebied ca. € 1.250-1.400';

describe('kennisbank article: goedkoopste arbeidsdeskundig onderzoek', () => {
    it('serves 200 with one h1, schema, sourced ranges and listing', async () => {
        const res = await fetch(base + GOEDKOOP_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, GOEDKOOP_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, GOEDKOOP_META);
        assert.ok(desc.length >= 140 && desc.length <= 220, `meta length ${desc.length}`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${GOEDKOOP_PATH}">`));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1, `expected 1 <h1>, got ${h1s.length}`);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.match(h1s[0], /Goedkoopste arbeidsdeskundig onderzoek: waar je op let \(2026\)/);
        assert.doesNotMatch(h1s[0], /onafhankelijke gids/i);
        assert.doesNotMatch(title + ' ' + desc, /vergelijk|onafhankelijke gids/i);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>In het kort<\/h2>/);
        assert.match(body, /<h2>Wanneer de laagste prijs een voordeel is<\/h2>/);
        assert.match(body, /<h2>Wanneer de laagste prijs een nadeel is<\/h2>/);
        assert.match(body, /<h2>Checklist voor de offerte<\/h2>/);
        assert.match(body, /<h2>Openbare tarieven, oktober 2026<\/h2>/);
        assert.match(body, /<h2>Cijfers zonder bruikbare openbare bron<\/h2>/);
        assert.match(body, /<h2>Hoe wij het doen<\/h2>/);
        assert.match(body, new RegExp(GOEDKOOP_STEEKPROEF.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.match(body, /stemmen de prijs af op de organisatie/);
        assert.match(body, /onder het middengebied/);
        assert.match(body, /vanaf €1\.095/);
        assert.match(body, /€1\.195/);
        assert.match(body, /tot 8% korting/);
        assert.doesNotMatch(body, /in sommige gevallen bij een vroegtijdig onderzoek/);
        const tariffAt = html.indexOf('</h1>', html.indexOf('id="artikel-titel"'));
        const tariffLead = html.slice(tariffAt, tariffAt + 1400);
        assert.match(tariffLead, /^<\/h1>\s*<table id="tarieven-2027">/);
        assert.match(tariffLead, /<caption>Tarieven 2027<\/caption>/);
        assert.doesNotMatch(body, /<table/i);
        assert.doesNotMatch(body, /vergelijk/i);
        assert.doesNotMatch(body, /onafhankelijke gids/i);
        for (const name of ['Arbeidskenners', 'Mieke Zwenger', 'Comens', 'FIT Verzuimbeheer', 'Elabo', 'Arbo Werkt', 'Capability', 'Leuk Personeel', 'Amplooi', 'arbeidskenners.nl', 'miekezwenger.nl', 'comens.nl', 'fitverzuimbeheer.nl', 'elabo.nl', 'arbowerkt.nl', 'capability.nl', 'leukpersoneel.nl', 'amplooi.nl']) {
            assert.doesNotMatch(body, new RegExp(name, 'i'));
        }
        assert.match(body, /geen openbare bron/i);
        assert.match(body, /een rechtbank oordeelde|Beleidsregel kosten aanvraag deskundigenoordeel/);
        assert.match(body, /maximaal 52 weken/);
        assert.match(body, /11%/);
        assert.match(body, /2018/);
        assert.doesNotMatch(body, /TODO MV-URL/);
        assert.match(body, /href="https:\/\/matchvermogen\.nl\/goedkoop-arbeidsdeskundig-onderzoek\/"/);
        assert.match(body, /goedkoop arbeidsdeskundig onderzoek: waar je als werkgever echt op bespaart/);
        assert.match(body, /href="\/kennisbank\/kosten-arbeidsdeskundig-onderzoek"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/loonsanctie-voorkomen-dossierfouten"/);
        assert.match(body, /href="\/kennisbank\/second-opinion-arbeidsdeskundige"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.match(body, /href="\/keuzehulp"/);
        assert.match(body, /goedkoop arbeidsdeskundig onderzoek/i);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /–/);
        assert.doesNotMatch(body, /<h1/i);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 80).join(' ');
        assert.match(firstWords, /goedkoopste arbeidsdeskundig onderzoek/i);
        assert.match(firstWords, /ca\. € 1\.049/);
        const inHetKortAt = body.indexOf('In het kort');
        const firstPEnd = body.indexOf('</p>');
        assert.ok(inHetKortAt > firstPEnd, 'In het kort should follow the opening answer');

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, GOEDKOOP_H1);
        assert.equal(articles[0].datePublished, '2026-10-12');
        assert.equal(articles[0].dateModified, '2026-12-01');
        assert.match(html, /Laatst bijgewerkt: 1 december 2026/);
        assert.doesNotMatch(html, /vanaf €999|€1\.149|€1\.179|€1\.449/);
        const leadH1 = html.indexOf('id="artikel-titel"');
        const leadKort = html.indexOf('>In het kort<');
        const leadH2 = html.search(/<h2\b/);
        assert.equal(html.includes('id="view-home"'), false);
        assert.ok(leadH1 > 0 && leadKort > leadH1, 'H1 en In het kort horen in het artikel');
        assert.ok(leadH2 === -1 || leadH1 < leadH2, 'H1 hoort vóór template-h2s');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        assert.doesNotMatch(articles[0].headline + ' ' + articles[0].description + ' ' + (articles[0].keywords || ''), /vergelijk|onafhankelijke gids/i);
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 5);
        const faqJoined = faqs[0].mainEntity.map((q) => q.name + ' ' + q.acceptedAnswer.text).join('\n');
        assert.match(faqJoined, new RegExp(GOEDKOOP_STEEKPROEF.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
        assert.doesNotMatch(faqJoined, /vergelijk|onafhankelijke gids/i);

        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtmlEnd = html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart);
        const faqHtml = html.slice(faqHtmlStart, faqHtmlEnd);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        faqs[0].mainEntity.forEach((q, i) => {
            assert.equal(visible[i][1], q.name);
            assert.equal(visible[i][2], q.acceptedAnswer.text);
        });

        const map = await fetch(base + '/sitemap.xml');
        assert.equal(map.status, 200);
        const xml = await map.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${GOEDKOOP_PATH}`));
        assert.equal((xml.match(new RegExp(GOEDKOOP_SLUG, 'g')) || []).length, 1);

        const llms = await fetch(base + '/llms.txt');
        assert.equal(llms.status, 200);
        assert.match(await llms.text(), new RegExp(`https://www\\.arbeidsdeskundig\\.com${GOEDKOOP_PATH}`));

        for (const related of [
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/loonsanctie-voorkomen-dossierfouten',
            '/kennisbank/second-opinion-arbeidsdeskundige',
        ]) {
            const rel = await fetch(base + related, GOOGLEBOT);
            assert.equal(rel.status, 200);
            assert.match(await rel.text(), new RegExp(`href="${GOEDKOOP_PATH}"`));
        }
    });
});

const TAAL_SLUG = 'taalbeheersing-passende-functies-arbeidsdeskundige';
const TAAL_PATH = '/kennisbank/' + TAAL_SLUG;
const TAAL_TITLE = 'Taalbeheersing en passende functies | Arbeidsdeskundig.com';
const TAAL_H1 = 'Matige taalbeheersing: hoe weegt de arbeidsdeskundige dit mee bij passende functies?';
const TAAL_META = 'Matige taalbeheersing weegt mee bij passende functies. Zo legt de arbeidsdeskundige lezen, schrijven en spreken vast, ook bij functieduiding door UWV.';

describe('kennisbank article: taalbeheersing en passende functies', () => {
    it('serves 200 with one h1, schema, court facts and listings', async () => {
        const res = await fetch(base + TAAL_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, TAAL_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.ok(title.length >= 50 && title.length <= 60, `title length ${title.length}`);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, TAAL_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, `meta length ${desc.length}`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${TAAL_PATH}">`));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1, `expected 1 <h1>, got ${h1s.length}`);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.match(h1s[0], /Matige taalbeheersing: hoe weegt de arbeidsdeskundige dit mee bij passende functies\?/);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Wat legt de arbeidsdeskundige vast over taalniveau\?<\/h2>/);
        assert.match(body, /<h2>Hoe weegt taal mee bij passende arbeid\?<\/h2>/);
        assert.match(body, /<h2>Hoe weegt taal mee bij functieduiding door UWV\?<\/h2>/);
        assert.match(body, /<h2>Wat oordeelde een rechtbank op 14 september 2026\?<\/h2>/);
        assert.match(body, /<h2>Welke vragen stel je als HR, casemanager of jurist\?<\/h2>/);
        assert.match(body, /<h2>Waar leg je deze vraag neer\?<\/h2>/);
        assert.match(body, /art\. 7:658a lid 4 BW/);
        assert.match(body, /Schattingsbesluit arbeidsongeschiktheidswetten/);
        assert.match(body, /ECLI:NL:RBGEL:2026:7022/);
        assert.match(body, /SBC-code 315133/);
        assert.match(body, /een rechtbank oordeelde/i);
        assert.match(body, /eerste aanleg/);
        assert.match(body, /geen juridisch advies/);
        assert.match(body, /href="\/kennisbank\/passende-arbeid"/);
        assert.match(body, /href="\/kennisbank\/casus-deskundigenoordeel-taalbarriere"/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/deskundigenoordeel"/);
        assert.match(body, /href="\/kennisbank\/second-opinion-arbeidsdeskundige"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /–/);
        assert.doesNotMatch(body, /<h1/i);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /€/);
        for (const name of ['Arbeidskenners', 'Mieke Zwenger', 'Comens', 'FIT Verzuimbeheer', 'Elabo', 'Arbo Werkt', 'Capability', 'Leuk Personeel', 'Amplooi']) {
            assert.doesNotMatch(body, new RegExp(name, 'i'));
        }

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 90).join(' ');
        assert.match(firstWords, /Taalbeheersing weegt mee/);
        assert.match(firstWords, /passende arbeid/i);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, TAAL_H1);
        assert.equal(articles[0].datePublished, '2026-10-14');
        assert.equal(articles[0].dateModified, '2026-10-22');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 3 && faqs[0].mainEntity.length <= 6);
        assert.ok(crumbs[0].itemListElement.some((it) => it.item === 'https://www.arbeidsdeskundig.com' + TAAL_PATH));

        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtmlEnd = html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart);
        const faqHtml = html.slice(faqHtmlStart, faqHtmlEnd);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        faqs[0].mainEntity.forEach((q, i) => {
            assert.equal(visible[i][1], q.name);
            assert.equal(visible[i][2], q.acceptedAnswer.text);
        });

        const map = await fetch(base + '/sitemap.xml');
        assert.equal(map.status, 200);
        const xml = await map.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${TAAL_PATH}`));
        assert.equal((xml.match(new RegExp(TAAL_SLUG, 'g')) || []).length, 1);

        const llms = await fetch(base + '/llms.txt');
        assert.equal(llms.status, 200);
        assert.match(await llms.text(), new RegExp(`https://www\\.arbeidsdeskundig\\.com${TAAL_PATH}`));

        for (const related of [
            '/kennisbank/casus-deskundigenoordeel-taalbarriere',
            '/kennisbank/passende-arbeid',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
        ]) {
            const rel = await fetch(base + related, GOOGLEBOT);
            assert.equal(rel.status, 200);
            assert.match(await rel.text(), new RegExp(`href="${TAAL_PATH}"`));
        }
    });
});

const MAATMAN_SLUG = 'maatmanloon-arbeidsdeskundige';
const MAATMAN_PATH = '/kennisbank/' + MAATMAN_SLUG;
const MAATMAN_TITLE = 'Maatmanloon vaststellen in de WIA | Arbeidsdeskundig.com';
const MAATMAN_H1 = 'Maatmanloon: hoe de arbeidsdeskundige het vaststelt en waar het vaak misgaat';
const MAATMAN_META = 'Maatmanloon in de WIA: welke looncomponenten meetellen, waar de peildatum misgaat en welke loongegevens de werkgever aanlevert om fouten te voorkomen.';

describe('kennisbank article: maatmanloon', () => {
    it('serves 200 with one h1, schema, sources and listings', async () => {
        const res = await fetch(base + MAATMAN_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, MAATMAN_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.ok(title.length >= 50 && title.length <= 60, `title length ${title.length}`);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, MAATMAN_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, `meta length ${desc.length}`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${MAATMAN_PATH}">`));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1, `expected 1 <h1>, got ${h1s.length}`);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.match(h1s[0], /Maatmanloon: hoe de arbeidsdeskundige het vaststelt en waar het vaak misgaat/);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Wat is het maatmaninkomen in de WIA-beoordeling\?<\/h2>/);
        assert.match(body, /<h2>Hoe stelt de arbeidsdeskundige het maatmaninkomen vast\?<\/h2>/);
        assert.match(body, /<h2>Welke looncomponenten tellen mee\?<\/h2>/);
        assert.match(body, /<h2>Waar gaat de vaststelling vaak mis\?<\/h2>/);
        assert.match(body, /<h2>Wat kan de werkgever aanleveren\?<\/h2>/);
        assert.match(body, /<h2>Wat heb je eraan bij de aanvraag of in bezwaar\?<\/h2>/);
        assert.match(body, /Het maatmaninkomen is hetgeen gezonde personen/);
        assert.match(body, /artikel 7a/);
        assert.match(body, /Artikel 11a/);
        assert.match(body, /ten hoogste 20%/);
        assert.match(body, /ten hoogste 65%/);
        assert.match(body, /ECLI:NL:CRVB:2025:1079/);
        assert.match(body, /ECLI:NL:CRVB:2012:BW3706/);
        assert.match(body, /de Centrale Raad van Beroep oordeelde/i);
        assert.match(body, /tussenuitspraak/);
        assert.match(body, /geen juridisch advies/);
        assert.match(body, /geen afvinklijst/);
        assert.match(body, /href="\/kennisbank\/loonwaardeonderzoek"/);
        assert.match(body, /href="\/kennisbank\/bezwaar-wia"/);
        assert.match(body, /href="\/kennisbank\/wia-aanvraag"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.match(body, /BWBR0011478/);
        assert.match(body, /BWBR0019057/);
        assert.match(body, /BWBR0033471/);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /–/);
        assert.doesNotMatch(body, /<h1/i);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /€/);
        for (const name of ['Arbeidskenners', 'Mieke Zwenger', 'Comens', 'FIT Verzuimbeheer', 'Elabo', 'Arbo Werkt', 'Capability', 'Leuk Personeel', 'Amplooi']) {
            assert.doesNotMatch(body, new RegExp(name, 'i'));
        }

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 90).join(' ');
        assert.match(firstWords, /maatmanloon/i);
        assert.match(firstWords, /maatmaninkomen/i);
        assert.match(firstWords, /refertejaar/i);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, MAATMAN_H1);
        assert.equal(articles[0].datePublished, '2026-10-20');
        assert.equal(articles[0].dateModified, '2026-10-20');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 3 && faqs[0].mainEntity.length <= 6);
        assert.ok(crumbs[0].itemListElement.some((it) => it.item === 'https://www.arbeidsdeskundig.com' + MAATMAN_PATH));

        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtmlEnd = html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart);
        const faqHtml = html.slice(faqHtmlStart, faqHtmlEnd);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        faqs[0].mainEntity.forEach((q, i) => {
            assert.equal(visible[i][1], q.name);
            assert.equal(visible[i][2], q.acceptedAnswer.text);
        });

        const map = await fetch(base + '/sitemap.xml');
        assert.equal(map.status, 200);
        const xml = await map.text();
        assert.match(xml, new RegExp(`https://www\\.arbeidsdeskundig\\.com${MAATMAN_PATH}`));
        assert.equal((xml.match(new RegExp(MAATMAN_SLUG, 'g')) || []).length, 1);

        const llms = await fetch(base + '/llms.txt');
        assert.equal(llms.status, 200);
        assert.match(await llms.text(), new RegExp(`https://www\\.arbeidsdeskundig\\.com${MAATMAN_PATH}`));

        for (const related of [
            '/kennisbank/loonwaardeonderzoek',
            '/kennisbank/bezwaar-wia',
            '/kennisbank/wia-aanvraag',
        ]) {
            const rel = await fetch(base + related, GOOGLEBOT);
            assert.equal(rel.status, 200);
            assert.match(await rel.text(), new RegExp(`href="${MAATMAN_PATH}"`));
        }
    });
});

const VVL_SLUG = 'vrijwillige-verlenging-loondoorbetaling-arbeidsdeskundige';
const VVL_PATH = '/kennisbank/' + VVL_SLUG;
const VVL_TITLE = 'VVL: wanneer loon langer doorbetalen | Arbeidsdeskundig.com';
const VVL_H1 = 'Vrijwillige verlenging van de loondoorbetaling (VVL): wanneer is het zinvol en wat doet de arbeidsdeskundige?';
const VVL_META = 'Vrijwillige verlenging van de loondoorbetaling: wanneer herstel in zicht is, hoe je het bij UWV aanvraagt en wat de arbeidsdeskundige onderbouwt.';

describe('kennisbank article: vrijwillige verlenging loondoorbetaling', () => {
    it('serves 200 with one h1, schema, sources and listings', async () => {
        const res = await fetch(base + VVL_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, VVL_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.ok(title.length >= 50 && title.length <= 60, `title length ${title.length}`);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, VVL_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, `meta length ${desc.length}`);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${VVL_PATH}">`));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1, `expected 1 <h1>, got ${h1s.length}`);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.match(h1s[0], /Vrijwillige verlenging van de loondoorbetaling \(VVL\)/);

        const marker = 'id="artikel-body">';
        const bodyStart = html.indexOf(marker);
        assert.notEqual(bodyStart, -1);
        const after = html.slice(bodyStart + marker.length);
        const bodyEnd = after.indexOf('</div>');
        const body = after.slice(0, bodyEnd);
        assert.match(body, /<h2>Wanneer is een vrijwillige verlenging zinvol\?<\/h2>/);
        assert.match(body, /<h2>Hoe vraag je de verlenging aan bij UWV\?<\/h2>/);
        assert.match(body, /<h2>Wat doet de arbeidsdeskundige\?<\/h2>/);
        assert.match(body, /<h2>Wat is het verschil met een loonsanctie\?<\/h2>/);
        assert.match(body, /artikel 24/);
        assert.match(body, /13 weken/);
        assert.match(body, /11 weken/);
        assert.match(body, /104 weken/);
        assert.match(body, /maximaal een jaar/);
        assert.match(body, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(body, /href="\/kennisbank\/loonsanctie-voorkomen-dossierfouten"/);
        assert.match(body, /href="\/offerte-aanvragen"/);
        assert.match(body, /href="\/aanmelden"/);
        assert.match(body, /zes-scenarios-loondoorbetaling-bij-ziekte/);
        assert.match(body, /wetten\.overheid\.nl\/BWBR0019057/);
        assert.match(body, /uwv\.nl/);
        assert.match(body, /rijksoverheid\.nl/);
        assert.match(body, /geen juridisch advies/);
        assert.match(body, /geen arbeidsdeskundig onderzoek als voorwaarde/);
        assert.match(body, /geen checklist/);
        assert.match(body, /communicatie tussen werkgever en werknemer/);
        assert.doesNotMatch(body, /—/);
        assert.doesNotMatch(body, /–/);
        assert.doesNotMatch(body, /<h1/i);
        assert.doesNotMatch(body, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(body, /€/);
        assert.doesNotMatch(body, /06[\s-]*5021/);
        assert.doesNotMatch(body, /loonsanctie voorkomen/i);
        assert.doesNotMatch(body, /eerstejaarsevaluatie/i);
        assert.doesNotMatch(body, /goedkoop/i);
        for (const name of ['Arbeidskenners', 'Mieke Zwenger', 'Comens', 'FIT Verzuimbeheer', 'Elabo', 'Arbo Werkt', 'Capability', 'Leuk Personeel', 'Amplooi']) {
            assert.doesNotMatch(body, new RegExp(name, 'i'));
        }

        const firstWords = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 80).join(' ');
        assert.match(firstWords, /vrijwillige verlenging van de loondoorbetaling/i);
        assert.match(firstWords, /WIA-aanvraag/i);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, VVL_H1);
        assert.equal(articles[0].datePublished, '2026-10-26');
        assert.equal(articles[0].dateModified, '2026-11-17');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        assert.equal(articles[0].image['@type'], 'ImageObject');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + VVL_SLUG + '.png');
        assert.equal(articles[0].image.width, 1200);
        assert.equal(articles[0].image.height, 630);
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 4 && faqs[0].mainEntity.length <= 6);
        assert.ok(crumbs[0].itemListElement.some((it) => it.item === 'https://www.arbeidsdeskundig.com' + VVL_PATH));

        const og = html.match(/<meta property="og:image" content="([^"]*)">/);
        assert.ok(og);
        assert.equal(og[1], articles[0].image.url);
        assert.match(html, /og:image:alt" content="Kennisbank: Vrijwillige verlenging/);
        assert.match(html, /id="artikel-featured"/);

        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtmlEnd = html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart);
        const faqHtml = html.slice(faqHtmlStart, faqHtmlEnd);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        faqs[0].mainEntity.forEach((q, i) => {
            assert.equal(visible[i][1], q.name);
            assert.equal(visible[i][2], q.acceptedAnswer.text);
        });

        const map = await fetch(base + '/sitemap.xml');
        assert.equal(map.status, 200);
        const xml = await map.text();
        assert.match(xml, new RegExp(`<loc>https://www\\.arbeidsdeskundig\\.com${VVL_PATH}</loc><lastmod>2026-11-17</lastmod>`));
        assert.equal((xml.match(new RegExp(VVL_SLUG, 'g')) || []).length, 1);

        const llms = await fetch(base + '/llms.txt');
        assert.equal(llms.status, 200);
        assert.match(await llms.text(), new RegExp(`https://www\\.arbeidsdeskundig\\.com${VVL_PATH}`));

        const kb = await fetch(base + '/kennisbank', GOOGLEBOT);
        assert.equal(kb.status, 200);
        assert.match(await kb.text(), new RegExp(VVL_SLUG));

        for (const related of [
            '/kennisbank/wia-aanvraag',
            '/kennisbank/tweede-ziektejaar',
        ]) {
            const rel = await fetch(base + related, GOOGLEBOT);
            assert.equal(rel.status, 200);
            assert.match(await rel.text(), new RegExp(`href="${VVL_PATH}"`));
        }
    });
});

const DOET_PATH = '/kennisbank/wat-doet-arbeidsdeskundige';
const DOET_TITLE = 'Wat doet een arbeidsdeskundige? | Arbeidsdeskundig.com';
const DOET_H1 = 'Wat doet een arbeidsdeskundige?';
const DOET_META = 'Wat doet een arbeidsdeskundige? Je krijgt een rapport over welk werk nog past, spoor 1 of 2. Geen diagnose. Voor werknemer en HR bij de eerste kennismaking.';

describe('kennisbank article: wat doet een arbeidsdeskundige', () => {
    it('opent answer-first, met FAQ, bron en datum van vandaag', async () => {
        const res = await fetch(base + DOET_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();
        assert.equal(html.match(/<title>([^<]+)<\/title>/)[1], DOET_TITLE);
        assert.equal(html.match(/<meta name="description" content="([^"]*)">/)[1], DOET_META);
        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.match(h1s[0], /Wat doet een arbeidsdeskundige\?/);

        const marker = 'id="artikel-body">';
        const body = html.slice(html.indexOf(marker) + marker.length);
        const article = body.slice(0, body.indexOf('</div>'));
        const first = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 70).join(' ');
        assert.match(first, /^Een arbeidsdeskundige bekijkt welk werk nog past/);
        assert.match(article, /week 42 tot 52/);
        assert.match(article, /geen afvinklijst/);
        assert.match(article, /luistert echt/);
        assert.match(article, /makkelijk in de omgang/);
        assert.match(article, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(article, /href="\/kennisbank\/voorbereiden-gesprek-arbeidsdeskundige"/);
        assert.match(article, /href="\/aanmelden"/);
        assert.match(article, /mailto:info@arbeidsdeskundig\.com/);
        assert.match(article, /https:\/\/matchvermogen\.nl\/arbeidsdeskundig-onderzoek\//);
        assert.match(article, /https:\/\/www\.uwv\.nl\/nl\/wia\/wia-beoordeling/);
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /€/);
        assert.doesNotMatch(article, /loonsanctie voorkomen/i);
        assert.doesNotMatch(article, /eerstejaarsevaluatie/i);
        assert.doesNotMatch(article, /loonkostensubsidie berekenen/i);
        assert.doesNotMatch(article, /goedkoop/i);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, DOET_H1);
        assert.equal(articles[0].datePublished, '2026-09-01');
        assert.equal(articles[0].dateModified, '2026-11-17');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/wat-doet-arbeidsdeskundige.png');
        assert.equal(faqs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 4 && faqs[0].mainEntity.length <= 6);
        assert.ok(faqs[0].mainEntity.some((q) => /diagnose/i.test(q.name)));

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, /<loc>https:\/\/www\.arbeidsdeskundig\.com\/kennisbank\/wat-doet-arbeidsdeskundige<\/loc><lastmod>2026-11-17<\/lastmod>/);
        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, /https:\/\/www\.arbeidsdeskundig\.com\/kennisbank\/wat-doet-arbeidsdeskundige/);
    });
});

const EJ_SLUG = 'eerstejaarsevaluatie-arbeidsdeskundige';
const EJ_PATH = '/kennisbank/' + EJ_SLUG;
const EJ_TITLE = 'Eerstejaarsevaluatie: 1e jaars evaluatie | Arbeidsdeskundig.com';
const EJ_H1 = 'Eerstejaarsevaluatie: wat bespreek je en wanneer komt de arbeidsdeskundige erbij?';
const EJ_META = 'Eerstejaarsevaluatie (1e jaars evaluatie): wat je rond week 52 bespreekt, wie erbij zit en wanneer de arbeidsdeskundige aansluit. Offerte of aanmelden.';

describe('kennisbank article: eerstejaarsevaluatie en de arbeidsdeskundige', () => {
    it('opent met een kort antwoord, schema, checklist en live-paden', async () => {
        const res = await fetch(base + EJ_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, EJ_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.match(title, /eerstejaarsevaluatie/i);
        assert.match(title, /1e jaars evaluatie/i);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, EJ_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, String(desc.length));
        assert.match(desc, /eerstejaarsevaluatie/i);
        assert.match(desc, /1e jaars evaluatie/);
        assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com${EJ_PATH}">`));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.equal(h1s[0].replace(/<[^>]+>/g, ''), EJ_H1);

        const marker = 'id="artikel-body">';
        const body = html.slice(html.indexOf(marker) + marker.length);
        const article = body.slice(0, body.indexOf('</div>'));
        for (const heading of [
            'Wat hoort er in de eerstejaarsevaluatie',
            'Waarom dit het omslagpunt is in de Wet Poortwachter',
            'Wie zijn erbij',
            'Wanneer de arbeidsdeskundige erbij komt',
            'Het verschil met het latere UWV-oordeel',
            'Checklist rond week 52',
            'Offerte of een vraag stellen',
        ]) {
            assert.match(article, new RegExp('<h2>' + heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</h2>'));
        }
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 1500 && words.length <= 2500, String(words.length));
        const lead = words.slice(0, 80).join(' ');
        assert.match(lead, /eerstejaarsevaluatie/i);
        assert.match(lead, /1e jaars evaluatie/);
        assert.match(article, /week 91/);
        assert.match(article, /RIV-toets/);
        assert.match(article, /spoor 1/);
        assert.match(article, /spoor 2/);
        assert.match(article, /href="\/kennisbank\/voorbereiden-gesprek-arbeidsdeskundige"/);
        assert.match(article, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-gids"/);
        assert.match(article, /href="\/aanmelden"/);
        assert.match(article, /href="\/offerte-aanvragen"/);
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /\$\{/);
        assert.doesNotMatch(article, /€/);
        assert.doesNotMatch(article, /<h1/i);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, EJ_H1);
        assert.equal(articles[0].datePublished, '2026-11-23');
        assert.equal(articles[0].dateModified, '2026-12-01');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + EJ_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 4 && faqs[0].mainEntity.length <= 6);
        assert.match(html, /id="artikel-featured"/);
        assert.match(html, /Laatst bijgewerkt: 2026-12-01/);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp(`<loc>https://www\\.arbeidsdeskundig\\.com${EJ_PATH}</loc><lastmod>2026-12-01</lastmod>`));
        assert.equal((xml.match(new RegExp(EJ_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('https://www\\.arbeidsdeskundig\\.com' + EJ_PATH));
        assert.equal(llms.includes('\u2014'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(EJ_SLUG));

        for (const related of [
            '/kennisbank/urenopbouw-stagneert-arbeidsdeskundig-onderzoek',
            '/kennisbank/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/verplicht-arbeidsdeskundig-onderzoek',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + EJ_PATH + '"'), related);
        }
    });
});

const DUURZAAM_SLUG = 'duurzaamheid-wga-iva-arbeidsdeskundige';
const DUURZAAM_PATH = '/kennisbank/' + DUURZAAM_SLUG;
const DUURZAAM_TITLE = 'Duurzaamheid per aandoening toetsen | Arbeidsdeskundig.com';
const DUURZAAM_H1 = 'Duurzaamheid per aandoening: zo toetst een arbeidsdeskundige een WGA';
const DUURZAAM_META = 'Zo toetst een arbeidsdeskundige een WGA op duurzaamheid, per aandoening: of herstel zorgvuldig is onderbouwd of op een hypothetische ingreep rust.';

describe('kennisbank article: duurzaamheid per aandoening', () => {
    it('toetst een anonieme WGA-casus, met schema, bronnen en listings', async () => {
        const res = await fetch(base + DUURZAAM_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, DUURZAAM_TITLE);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));
        assert.equal(html.match(/<meta name="description" content="([^"]*)">/)[1], DUURZAAM_META);

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.match(h1s[0], /id="artikel-titel"/);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], DUURZAAM_H1);

        const marker = 'id="artikel-body">';
        const body = html.slice(html.indexOf(marker) + marker.length);
        const article = body.slice(0, body.indexOf('</div>'));
        assert.match(article, /<h2>De knie: een ingreep die misschien ooit komt<\/h2>/);
        assert.match(article, /<h2>De rug: onderhoud, geen herstel<\/h2>/);
        assert.match(article, /<h2>De handen: een medische eindtoestand<\/h2>/);
        assert.match(article, /<h2>Cumulatie en het medisch plafond<\/h2>/);
        assert.match(article, /<h2>Twee FML's: mét en zonder de niet-duurzame beperkingen<\/h2>/);
        assert.match(article, /20 procent of minder/);
        assert.match(article, /80 tot 100 procent/);
        assert.match(article, /120 maandfacturen/);
        assert.match(article, /artikel 6:7/);
        assert.match(article, /artikel 4:17/);
        assert.match(article, /1\.442 euro/);
        assert.match(article, /href="\/kennisbank\/iva-uitkering"/);
        assert.match(article, /href="\/kennisbank\/bezwaar-wia"/);
        assert.match(article, /href="\/kennisbank\/second-opinion-arbeidsdeskundige"/);
        assert.match(article, /href="\/kennisbank\/deskundigenoordeel"/);
        assert.match(article, /href="\/kennisbank\/fml-izp-lezen-belastbaarheid"/);
        assert.match(article, /href="\/kennisbank\/voorbereiden-gesprek-arbeidsdeskundige"/);
        assert.match(article, /href="\/offerte-aanvragen"/);
        assert.match(article, /href="\/aanmelden"/);
        assert.match(article, /https:\/\/www\.uwv\.nl\/nl\/wia\/iva/);
        assert.match(article, /https:\/\/www\.uwv\.nl\/nl\/eigenrisicodrager\/eigenrisicodrager-wga/);
        assert.match(article, /BWBR0005537/);
        assert.match(article, /geen juridisch advies/);
        assert.doesNotMatch(article, /pensioenleeftijd/);
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /\$\{/);
        assert.doesNotMatch(article, /<h1/i);
        assert.doesNotMatch(article, /Dit artikel wordt binnenkort toegevoegd/);
        assert.doesNotMatch(article, /€/);

        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 1300 && words.length <= 1900, 'woorden ' + words.length);
        const first = words.slice(0, 40).join(' ');
        assert.match(first, /^Een arbeidsdeskundige toetst duurzaamheid/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, DUURZAAM_H1);
        assert.equal(articles[0].datePublished, '2026-11-26');
        assert.equal(articles[0].dateModified, '2026-11-26');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].author.jobTitle, 'geregistreerd arbeidsdeskundige');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + DUURZAAM_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.ok(faqs[0].mainEntity.length >= 4 && faqs[0].mainEntity.length <= 6);
        assert.ok(crumbs[0].itemListElement.some((it) => it.item === 'https://www.arbeidsdeskundig.com' + DUURZAAM_PATH));

        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtmlEnd = html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart);
        const faqHtml = html.slice(faqHtmlStart, faqHtmlEnd);
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp(`<loc>https://www\\.arbeidsdeskundig\\.com${DUURZAAM_PATH}</loc><lastmod>2026-11-26</lastmod>`));
        assert.equal((xml.match(new RegExp(DUURZAAM_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('https://www\\.arbeidsdeskundig\\.com' + DUURZAAM_PATH));
        assert.equal(llms.includes('\u2014'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(DUURZAAM_SLUG));

        for (const related of ['/kennisbank/iva-uitkering', '/kennisbank/bezwaar-wia']) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + DUURZAAM_PATH + '"'), related);
        }
    });
});

const AANVRAAG_SLUG = 'arbeidsdeskundig-onderzoek-laten-uitvoeren';
const AANVRAAG_PATH = '/kennisbank/' + AANVRAAG_SLUG;
const AANVRAAG_TITLE = 'Onderzoek laten uitvoeren: aanvragen | Arbeidsdeskundig.com';
const AANVRAAG_H1 = 'Arbeidsdeskundig onderzoek laten uitvoeren: zo vraag je het aan en wie doet het';
const AANVRAAG_META = 'Arbeidsdeskundig onderzoek laten uitvoeren: wie vraagt aan, wie het doet en wat het kost vanaf €1.095. Offerte binnen 24 uur, of meld je aan.';

describe('kennisbank article: arbeidsdeskundig onderzoek laten uitvoeren', () => {
    it('opent met het antwoord, de aanvraagroute en live-paden', async () => {
        const res = await fetch(base + AANVRAAG_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, AANVRAAG_TITLE);
        assert.ok(title.length >= 50 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, AANVRAAG_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + AANVRAAG_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], AANVRAAG_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 1400 && words.length <= 1900, 'woorden ' + words.length);
        const lead = words.slice(0, 90).join(' ');
        assert.match(lead, /Meestal vraagt de werkgever/);
        assert.match(lead, /geregistreerd arbeidsdeskundige/);
        assert.match(lead, /binnen 24 uur/);
        assert.match(lead, /vanaf €1\.095 excl\. btw/);
        assert.match(article, /<h2>Van aanvraag tot rapport<\/h2>/);
        assert.match(article, /<h2>Wat je klaarlegt<\/h2>/);
        assert.match(article, /<h2>Wie voert het onderzoek uit<\/h2>/);
        assert.match(article, /<h2>Via de arbodienst of een onafhankelijk arbeidsdeskundige<\/h2>/);
        assert.match(article, /<h2>Geen afvinklijst<\/h2>/);
        assert.match(article, /geen checklist en geen afvinklijst/);
        assert.match(article, /verbetert de communicatie tussen werkgever en werknemer/);
        assert.match(article, /Er zit vaak meer achter iemand/);
        assert.match(article, /niet alleen wie makkelijk in de omgang is/);
        assert.match(article, /artikel 7:658a/i);
        assert.match(article, /BWBR0005290/);
        assert.match(article, /BWBR0010346/);
        assert.match(article, /BWBR0013540/);
        assert.match(article, /vanaf €1\.095/);
        assert.match(article, /€1\.195/);
        assert.match(article, /\+€225/);
        assert.match(article, /\+€195/);
        assert.match(article, /2 tot 3 weken/);
        for (const href of [
            '/offerte-aanvragen',
            '/aanmelden',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/werknemer-zelf-aanvragen',
            '/keuzehulp',
            '/kennisbank/online-fysiek',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /loonsanctie voorkomen/i);
        assert.doesNotMatch(article, /eerstejaarsevaluatie/i);
        assert.doesNotMatch(article, /WIA-herbeoordeling werkgever/i);
        assert.doesNotMatch(article, /loonkostensubsidie berekenen/i);
        assert.doesNotMatch(article, /goedkoop/i);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak/i);
        assert.doesNotMatch(article, /<h1/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, AANVRAAG_H1);
        assert.equal(articles[0].datePublished, '2026-12-01');
        assert.equal(articles[0].dateModified, '2026-12-08');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].publisher.name, 'arbeidsdeskundig.com');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + AANVRAAG_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 6);
        const names = faqs[0].mainEntity.map((q) => q.name);
        assert.ok(names.includes('Wie voert een arbeidsdeskundig onderzoek uit?'));
        assert.ok(names.includes('Kan ik het onderzoek via de arbodienst laten doen?'));
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-onderzoek-laten-uitvoeren\.png"/);
        const img = await fetch(base + '/assets/og/' + AANVRAAG_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + AANVRAAG_PATH + '</loc><lastmod>2026-12-08</lastmod>'));
        assert.equal((xml.match(new RegExp(AANVRAAG_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[Onderzoek laten uitvoeren\\]\\(https://www\\.arbeidsdeskundig\\.com' + AANVRAAG_PATH + '\\): wie het aanvraagt'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(AANVRAAG_SLUG));

        for (const related of [
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/werknemer-zelf-aanvragen',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + AANVRAAG_PATH + '"'), related);
        }
    });
});

const UWV_WG_SLUG = 'arbeidsdeskundig-onderzoek-uwv-of-werkgever';
const UWV_WG_PATH = '/kennisbank/' + UWV_WG_SLUG;
const UWV_WG_TITLE = 'UWV of werkgever: wie vraagt aan | Arbeidsdeskundig.com';
const UWV_WG_H1 = 'Arbeidsdeskundig onderzoek: UWV of werkgever? Wie vraagt aan, wie betaalt en wanneer';
const UWV_WG_META = 'Arbeidsdeskundig onderzoek door UWV of door de werkgever: wie vraagt aan, wie de kosten betaalt en wanneer UWV zelf onderzoekt. Offerte binnen 24 uur.';

describe('kennisbank article: UWV of werkgever', () => {
    it('opent met wie aanvraagt en betaalt, en koppelt de bestaande routes', async () => {
        const res = await fetch(base + UWV_WG_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, UWV_WG_TITLE);
        assert.ok(title.length >= 50 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, UWV_WG_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + UWV_WG_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], UWV_WG_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 1600 && words.length <= 2000, 'woorden ' + words.length);
        const lead = words.slice(0, 90).join(' ');
        assert.match(lead, /eerste twee ziektejaren/);
        assert.match(lead, /werkgever het arbeidsdeskundig onderzoek doen en betaalt hij het/);
        assert.match(lead, /WIA-beoordeling/);
        assert.match(lead, /deskundigenoordeel/);
        assert.match(article, /<h2>Overzicht: wie doet het en wie betaalt<\/h2>/);
        assert.match(article, /week 88 tot 93/);
        assert.doesNotMatch(article, /88-93/);
        assert.match(article, /<caption>Wie het arbeidsdeskundig onderzoek laat doen, en wie betaalt<\/caption>/);
        assert.match(article, /€ 100/);
        assert.match(article, /€ 400/);
        assert.match(article, /vanaf €1\.095/);
        assert.match(article, /€1\.195/);
        assert.match(article, /\+€225/);
        assert.match(article, /\+€195/);
        assert.match(article, /minder dan 25 medewerkers/);
        assert.match(article, /artikel 7:658a/i);
        assert.match(article, /BWBR0019057/);
        assert.match(article, /artikel 65/);
        assert.match(article, /geen lijst met vakjes/);
        assert.match(article, /langere geschiedenis/);
        assert.match(article, /lastig laat spreken/);
        assert.doesNotMatch(article, /geen checklist en geen afvinklijst/);
        assert.doesNotMatch(article, /niet alleen wie makkelijk in de omgang is/);
        for (const href of [
            '/offerte-aanvragen',
            '/aanmelden',
            '/kennisbank/wia-aanvraag',
            '/kennisbank/verplicht-arbeidsdeskundig-onderzoek',
            '/kennisbank/arbeidsdeskundig-onderzoek-laten-uitvoeren',
            '/kennisbank/werknemer-zelf-aanvragen',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /loonsanctie voorkomen/i);
        assert.doesNotMatch(article, /eerstejaarsevaluatie/i);
        assert.doesNotMatch(article, /WIA-herbeoordeling werkgever/i);
        assert.doesNotMatch(article, /loonkostensubsidie berekenen/i);
        assert.doesNotMatch(article, /goedkoop/i);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak|Arbeidskenners|Capability/i);
        assert.doesNotMatch(article, /href="tel:/);
        assert.doesNotMatch(article, /<h1/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, UWV_WG_H1);
        assert.equal(articles[0].datePublished, '2026-12-08');
        assert.equal(articles[0].dateModified, '2026-12-08');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].publisher.name, 'arbeidsdeskundig.com');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + UWV_WG_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 6);
        const names = faqs[0].mainEntity.map((q) => q.name);
        assert.ok(names.includes('Betaalt UWV het arbeidsdeskundig onderzoek?'));
        assert.ok(names.includes('Kan ik een arbeidsdeskundig onderzoek bij UWV aanvragen?'));
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-onderzoek-uwv-of-werkgever\.png"/);
        assert.match(html, /id="artikel-featured"[^>]*alt="Kennisbank: Arbeidsdeskundig onderzoek: UWV of werkgever\? Wie vraagt aan, wie betaalt en wanneer"/);
        const img = await fetch(base + '/assets/og/' + UWV_WG_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + UWV_WG_PATH + '</loc><lastmod>2026-12-08</lastmod>'));
        assert.equal((xml.match(new RegExp(UWV_WG_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[UWV of werkgever\\]\\(https://www\\.arbeidsdeskundig\\.com' + UWV_WG_PATH + '\\): wie het onderzoek aanvraagt'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(UWV_WG_SLUG));

        const gids = await (await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT)).text();
        assert.match(gids, /aria-label="Inhoudsopgave"[\s\S]*href="\/kennisbank\/arbeidsdeskundig-onderzoek-uwv-of-werkgever"/);
        for (const related of [
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
            '/kennisbank/arbeidsdeskundig-onderzoek-laten-uitvoeren',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + UWV_WG_PATH + '"'), related);
        }
    });
});

const PSYCH_SLUG = 'arbeidsdeskundig-onderzoek-burn-out-depressie-ptss';
const PSYCH_PATH = '/kennisbank/' + PSYCH_SLUG;
const PSYCH_TITLE = 'Onderzoek bij burn-out en PTSS | Arbeidsdeskundig.com';
const PSYCH_H1 = 'Arbeidsdeskundig onderzoek bij burn-out, depressie of PTSS';
const PSYCH_META = 'Arbeidsdeskundig onderzoek bij burn-out, depressie of PTSS: verloop, FML of IZP met psychische beperkingen, en wat je van het gesprek kunt verwachten.';

describe('kennisbank article: onderzoek bij burn-out, depressie of PTSS', () => {
    it('beschrijft het onderzoek bij psychische belastbaarheid en koppelt de bestaande routes', async () => {
        const res = await fetch(base + PSYCH_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, PSYCH_TITLE);
        assert.ok(title.length >= 50 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, PSYCH_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + PSYCH_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], PSYCH_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 1900 && words.length <= 2400, 'woorden ' + words.length);
        const lead = words.slice(0, 90).join(' ');
        assert.match(lead, /psychische belastbaarheid/);
        assert.match(lead, /geen diagnose/);
        assert.match(lead, /FML of het IZP/);
        assert.match(lead, /werk elders/);
        assert.match(article, /<h2>Hoe verloopt het onderzoek\?<\/h2>/);
        assert.match(article, /<h2>Wat de arbeidsdeskundige leest in de FML of het IZP<\/h2>/);
        assert.match(article, /<h2>Wat je in het gesprek kunt verwachten<\/h2>/);
        assert.match(article, /<h2>Wat de uitkomst betekent voor spoor 1 en spoor 2<\/h2>/);
        assert.match(article, /<caption>Welke rubrieken bij psychische belastbaarheid vaak de doorslag geven<\/caption>/);
        assert.match(article, /geen checklist of afvinklijst/);
        assert.match(article, /verbetert het de communicatie tussen werkgever en werknemer/);
        assert.match(article, /dossier dat is vastgelopen/);
        assert.match(article, /Er zit vaak meer achter iemand/);
        assert.match(article, /niet alleen de mensen die makkelijk in de omgang zijn/);
        assert.match(article, /vanaf €1\.095/);
        assert.doesNotMatch(article, /€1\.195/);
        assert.doesNotMatch(article, /\+€225/);
        assert.doesNotMatch(article, /\+€195/);
        assert.match(article, /artikel 7:658a/i);
        assert.match(article, /BWBR0005290/);
        assert.match(article, /BWBR0019057/);
        assert.match(article, /maart 2024/);
        assert.match(article, /104 weken/);
        for (const href of [
            '/offerte-aanvragen',
            '/aanmelden',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
            '/kennisbank/burn-out-re-integratie',
            '/kennisbank/psychische-klachten-werkhervatting',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/online-fysiek',
            '/keuzehulp',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /loonsanctie voorkomen/i);
        assert.doesNotMatch(article, /eerstejaarsevaluatie/i);
        assert.doesNotMatch(article, /WIA-herbeoordeling werkgever/i);
        assert.doesNotMatch(article, /loonkostensubsidie berekenen/i);
        assert.doesNotMatch(article, /goedkoop/i);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak|Arbeidskenners|Capability/i);
        assert.doesNotMatch(article, /href="tel:/);
        assert.doesNotMatch(article, /<h1/i);
        assert.doesNotMatch(article, /vier fases van burn-outherstel/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, PSYCH_H1);
        assert.equal(articles[0].datePublished, '2026-12-15');
        assert.equal(articles[0].dateModified, '2026-12-15');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].publisher.name, 'arbeidsdeskundig.com');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + PSYCH_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 6);
        const names = faqs[0].mainEntity.map((q) => q.name);
        assert.ok(names.includes('Wat is een arbeidsdeskundig onderzoek bij burn-out, depressie of PTSS?'));
        assert.ok(names.includes('Betekent de uitkomst meteen spoor 2?'));
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-onderzoek-burn-out-depressie-ptss\.png"/);
        assert.match(html, /name="twitter:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-onderzoek-burn-out-depressie-ptss\.png"/);
        assert.match(html, /id="artikel-featured"[^>]*alt="Kennisbank: Arbeidsdeskundig onderzoek bij burn-out, depressie of PTSS"/);
        const img = await fetch(base + '/assets/og/' + PSYCH_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + PSYCH_PATH + '</loc><lastmod>2026-12-15</lastmod>'));
        assert.equal((xml.match(new RegExp(PSYCH_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[Onderzoek bij psychische klachten\\]\\(https://www\\.arbeidsdeskundig\\.com' + PSYCH_PATH + '\\): hoe het onderzoek verloopt'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(PSYCH_SLUG));

        const gids = await (await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT)).text();
        assert.match(gids, /aria-label="Inhoudsopgave"[\s\S]*href="\/kennisbank\/arbeidsdeskundig-onderzoek-burn-out-depressie-ptss"/);
        for (const related of [
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/burn-out-re-integratie',
            '/kennisbank/psychische-klachten-werkhervatting',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + PSYCH_PATH + '"'), related);
        }
    });
});

const ZONDER_FML_SLUG = 'arbeidsdeskundig-onderzoek-zonder-fml';
const ZONDER_FML_PATH = '/kennisbank/' + ZONDER_FML_SLUG;
const ZONDER_FML_TITLE = 'Arbeidsdeskundig onderzoek zonder FML | Arbeidsdeskundig.com';
const ZONDER_FML_H1 = 'Arbeidsdeskundig onderzoek zonder FML: wanneer kan het wel of nog niet starten?';
const ZONDER_FML_META = 'Zonder FML of IZP, bij geen benutbare mogelijkheden of marginale mogelijkheden: wanneer een arbeidsdeskundig onderzoek wel of nog niet kan starten.';

describe('kennisbank article: onderzoek zonder FML', () => {
    it('opent met de startvraag en koppelt de bestaande FML- en GBM-routes', async () => {
        const res = await fetch(base + ZONDER_FML_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, ZONDER_FML_TITLE);
        assert.ok(title.length >= 50 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, ZONDER_FML_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + ZONDER_FML_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], ZONDER_FML_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 2400 && words.length <= 3200, 'woorden ' + words.length);
        const lead = words.slice(0, 90).join(' ');
        assert.match(lead, /actueel belastbaarheidsprofiel/);
        assert.match(lead, /FML of IZP/);
        assert.match(lead, /geen benutbare mogelijkheden/);
        assert.match(lead, /marginale mogelijkheden/);
        assert.match(article, /<h2>Beslisoverzicht: kan het onderzoek starten\?<\/h2>/);
        assert.match(article, /<caption>Kan het arbeidsdeskundig onderzoek starten, en wat is de vervolgstap\?<\/caption>/);
        assert.match(article, /<h2>FML, IZP en AML: welk document is het startpunt\?<\/h2>/);
        assert.match(article, /<h3>De vier situaties uit het Schattingsbesluit<\/h3>/);
        assert.match(article, /geen checklist of afvinklijst/);
        assert.match(article, /verbetert het de communicatie tussen werkgever en werknemer/);
        assert.match(article, /dossier dat is vastgelopen/);
        assert.match(article, /Er zit vaak veel meer achter iemands situatie/);
        assert.match(article, /zorgvuldige begeleiding/);
        assert.match(article, /vanaf €1\.095/);
        assert.match(article, /artikel 7:658a/i);
        assert.match(article, /BWBR0005290/);
        assert.match(article, /BWBR0011478/);
        assert.match(article, /BWBR0013063/);
        assert.match(article, /Werkwijzer Poortwachter/);
        for (const href of [
            '/offerte-aanvragen',
            '/aanmelden',
            '/kennisbank/belastbaarheid-verouderd-nieuwe-fml-izp',
            '/kennisbank/benutbare-marginale-mogelijkheden',
            '/kennisbank/fml-uitleg',
            '/kennisbank/fml-izp-hr-beslissen-actualiseren',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /loonsanctie voorkomen/i);
        assert.doesNotMatch(article, /eerstejaarsevaluatie/i);
        assert.doesNotMatch(article, /WIA-herbeoordeling werkgever/i);
        assert.doesNotMatch(article, /loonkostensubsidie berekenen/i);
        assert.doesNotMatch(article, /goedkoop/i);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak|Arbeidskenners|Capability/i);
        assert.doesNotMatch(article, /href="tel:/);
        assert.doesNotMatch(article, /<h1/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, ZONDER_FML_H1);
        assert.equal(articles[0].datePublished, '2026-12-22');
        assert.equal(articles[0].dateModified, '2026-12-22');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].publisher.name, 'arbeidsdeskundig.com');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + ZONDER_FML_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 6);
        const names = faqs[0].mainEntity.map((q) => q.name);
        assert.ok(names.includes('Kan een arbeidsdeskundig onderzoek starten zonder FML?'));
        assert.ok(names.includes('Wat is het verschil tussen FML, IZP en AML?'));
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-onderzoek-zonder-fml\.png"/);
        assert.match(html, /name="twitter:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-onderzoek-zonder-fml\.png"/);
        assert.match(html, /id="artikel-featured"[^>]*alt="Kennisbank: Arbeidsdeskundig onderzoek zonder FML: wanneer kan het wel of nog niet starten\?"/);
        const img = await fetch(base + '/assets/og/' + ZONDER_FML_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + ZONDER_FML_PATH + '</loc><lastmod>2026-12-22</lastmod>'));
        assert.equal((xml.match(new RegExp(ZONDER_FML_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[Onderzoek zonder FML\\]\\(https://www\\.arbeidsdeskundig\\.com' + ZONDER_FML_PATH + '\\): wanneer een arbeidsdeskundig onderzoek wel of nog niet kan starten'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(ZONDER_FML_SLUG));

        const gids = await (await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT)).text();
        assert.match(gids, /aria-label="Inhoudsopgave"[\s\S]*href="\/kennisbank\/arbeidsdeskundig-onderzoek-zonder-fml"/);
        for (const related of [
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/belastbaarheid-verouderd-nieuwe-fml-izp',
            '/kennisbank/benutbare-marginale-mogelijkheden',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + ZONDER_FML_PATH + '"'), related);
        }
    });
});

const SPOOR2_TERMIJN_SLUG = 'weken-tussen-advies-en-spoor-2';
const SPOOR2_TERMIJN_PATH = '/kennisbank/' + SPOOR2_TERMIJN_SLUG;
const SPOOR2_TERMIJN_TITLE = 'Weken tussen advies en spoor 2 | Arbeidsdeskundig.com';
const SPOOR2_TERMIJN_H1 = 'Hoeveel weken mag er zitten tussen het arbeidsdeskundig advies en de start van spoor 2?';
const SPOOR2_TERMIJN_META = 'Na een arbeidsdeskundig advies laat je spoor 2 niet liggen. Lees het tempo, de termijn van zes weken en wat een rechtbank woog. Stel een vraag.';

describe('kennisbank article: weken tussen advies en spoor 2', () => {
    it('opent met het tempo na het advies en koppelt de bestaande spoor-2-routes', async () => {
        const res = await fetch(base + SPOOR2_TERMIJN_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, SPOOR2_TERMIJN_TITLE);
        assert.ok(title.length >= 50 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, SPOOR2_TERMIJN_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + SPOOR2_TERMIJN_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], SPOOR2_TERMIJN_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 2200 && words.length <= 3200, 'woorden ' + words.length);
        const lead = words.slice(0, 90).join(' ');
        assert.match(lead, /arbeidsdeskundig advies om spoor 2 te starten/);
        assert.match(lead, /Werkwijzer Poortwachter/);
        assert.match(lead, /6 weken na de eerstejaarsevaluatie/);
        assert.match(article, /<h2>Hoeveel weken mag er zitten tussen het advies en de start\?<\/h2>/);
        assert.match(article, /<h2>Wat zegt de Werkwijzer Poortwachter over het tempo\?<\/h2>/);
        assert.match(article, /<caption>Van ontvangst van het arbeidsdeskundig rapport tot de start van spoor 2<\/caption>/);
        assert.match(article, /<h2>Wat oordeelde een rechtbank over elf weken vertraging\?<\/h2>/);
        assert.match(article, /Een rechtbank oordeelde/);
        assert.match(article, /ECLI:NL:RBGEL:2026:6466/);
        assert.match(article, /ruim elf weken/);
        assert.match(article, /52 weken/);
        assert.match(article, /geen algemene wet/);
        assert.match(article, /vanaf €1\.095/);
        assert.doesNotMatch(article, /€1\.195/);
        assert.match(article, /artikel 7:658a/i);
        assert.match(article, /BWBR0005290/);
        assert.match(article, /BWBR0019057/);
        assert.match(article, /BWBR0013063/);
        for (const href of [
            '/offerte-aanvragen',
            '/kennisbank/eerstejaarsevaluatie-arbeidsdeskundige',
            '/kennisbank/spoor-2-zonder-spoor-1-afgerond',
            '/kennisbank/loonsanctie-voorkomen-dossierfouten',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.match(article, /Twijfelt u over de timing van uw spoor 2-start/);
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak|Arbeidskenners|Capability/i);
        assert.doesNotMatch(article, /href="tel:/);
        assert.doesNotMatch(article, /<h1/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, SPOOR2_TERMIJN_H1);
        assert.equal(articles[0].datePublished, '2026-12-22');
        assert.equal(articles[0].dateModified, '2026-12-22');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].publisher.name, 'arbeidsdeskundig.com');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + SPOOR2_TERMIJN_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 6);
        const names = faqs[0].mainEntity.map((q) => q.name);
        assert.ok(names.includes('Hoeveel weken mag er zitten tussen het arbeidsdeskundig advies en de start van spoor 2?'));
        assert.ok(names.includes('Telt een aanmelding al als start van spoor 2?'));
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/weken-tussen-advies-en-spoor-2\.png"/);
        assert.match(html, /name="twitter:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/weken-tussen-advies-en-spoor-2\.png"/);
        assert.match(html, /id="artikel-featured"[^>]*alt="Kennisbank: Hoeveel weken mag er zitten tussen het arbeidsdeskundig advies en de start van spoor 2\?"/);
        const img = await fetch(base + '/assets/og/' + SPOOR2_TERMIJN_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + SPOOR2_TERMIJN_PATH + '</loc><lastmod>2026-12-22</lastmod>'));
        assert.equal((xml.match(new RegExp(SPOOR2_TERMIJN_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[Spoor 2 na het advies\\]\\(https://www\\.arbeidsdeskundig\\.com' + SPOOR2_TERMIJN_PATH + '\\): hoe snel spoor 2 start na het arbeidsdeskundig advies'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(SPOOR2_TERMIJN_SLUG));

        const gids = await (await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT)).text();
        assert.match(gids, /aria-label="Inhoudsopgave"[\s\S]*href="\/kennisbank\/weken-tussen-advies-en-spoor-2"/);
        for (const related of [
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/eerstejaarsevaluatie-arbeidsdeskundige',
            '/kennisbank/spoor-2-zonder-spoor-1-afgerond',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + SPOOR2_TERMIJN_PATH + '"'), related);
        }
    });
});

const LOONSTOP_SLUG = 'aangepast-werk-geweigerd-loonstop';
const LOONSTOP_PATH = '/kennisbank/' + LOONSTOP_SLUG;
const LOONSTOP_TITLE = 'Aangepast werk geweigerd en loonstop | Arbeidsdeskundig.com';
const LOONSTOP_H1 = 'Aangepast werk geweigerd: wanneer mag de werkgever het loon stoppen en wat legt de arbeidsdeskundige vast?';
const LOONSTOP_META = 'Aangepast werk geweigerd? Lees wanneer loonstop mag, het verschil met loonopschorting en wat de arbeidsdeskundige vastlegt. Vraag een onderzoek aan.';

describe('kennisbank article: aangepast werk geweigerd en loonstop', () => {
    it('opent met loonstop bij geweigerd passend werk en koppelt de bestaande weigerroutes', async () => {
        const res = await fetch(base + LOONSTOP_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, LOONSTOP_TITLE);
        assert.ok(title.length >= 55 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);
        assert.ok(title.startsWith('Aangepast werk geweigerd'));
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, LOONSTOP_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + LOONSTOP_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], LOONSTOP_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 2200 && words.length <= 3200, 'woorden ' + words.length);
        const lead = words.slice(0, 120).join(' ');
        assert.match(lead, /artikel 7:629 lid 3/);
        assert.match(lead, /artikel 7:629 lid 7/);
        assert.match(lead, /schriftelijk heeft gewaarschuwd/);
        assert.match(article, /<h2>Wanneer mag de werkgever het loon stoppen\?<\/h2>/);
        assert.match(article, /<h2>Wat is het verschil tussen loonstop en loonopschorting\?<\/h2>/);
        assert.match(article, /<caption>Loonstop en loonopschorting bij ziekte: grond, gevolg en waarschuwing<\/caption>/);
        assert.match(article, /artikel 7:629 lid 3 BW/i);
        assert.match(article, /artikel 7:629 lid 6 BW/i);
        assert.match(article, /artikel 7:629 lid 7 BW/i);
        assert.match(article, /<h2>Welke stappen zet je als werkgever, HR of casemanager\?<\/h2>/);
        assert.match(article, /<caption>Stappenplan bij weigering van passend of aangepast werk<\/caption>/);
        assert.match(article, /deskundigenoordeel/);
        assert.match(article, /<h2>Wat legt de arbeidsdeskundige vast als passendheid ter discussie staat\?<\/h2>/);
        assert.match(article, /FML of het IZP/);
        assert.match(article, /<h2>Wat oordeelde een rechtbank over geweigerd aangepast werk\?<\/h2>/);
        assert.match(article, /Een rechtbank oordeelde/);
        assert.match(article, /ECLI:NL:RBROT:2026:13920/);
        assert.match(article, /Rechtbank Rotterdam/);
        assert.match(article, /1 oktober 2026/);
        assert.match(article, /eerste aanleg/);
        assert.match(article, /geen vaste lijn/);
        assert.match(article, /verkoopadviseur/);
        assert.match(article, /rugklachten/);
        assert.match(article, /nog geen FML/);
        assert.match(article, /adviserende taken/);
        assert.match(article, /tegels voor klanten/);
        assert.doesNotMatch(article, /€/);
        for (const href of [
            '/offerte-aanvragen',
            '/kennisbank/onderzoek-weigert-medewerking',
            '/kennisbank/weken-tussen-advies-en-spoor-2',
            '/kennisbank/passende-arbeid',
            '/kennisbank/deskundigenoordeel',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.match(article, /Twijfelt u of het werk passend is\? Vraag een arbeidsdeskundig onderzoek aan/);
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak|Arbeidskenners|Capability/i);
        assert.doesNotMatch(article, /href="tel:/);
        assert.doesNotMatch(article, /<h1/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, LOONSTOP_H1);
        assert.equal(articles[0].datePublished, '2026-12-28');
        assert.equal(articles[0].dateModified, '2026-12-28');
        assert.equal(articles[0].author.name, 'Niels Alderding');
        assert.equal(articles[0].publisher.name, 'arbeidsdeskundig.com');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + LOONSTOP_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 5);
        const names = faqs[0].mainEntity.map((q) => q.name);
        assert.ok(names.includes('Wanneer mag de werkgever het loon stoppen als aangepast werk wordt geweigerd?'));
        assert.ok(names.includes('Wat is het verschil tussen loonstop en loonopschorting?'));
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/aangepast-werk-geweigerd-loonstop\.png"/);
        assert.match(html, /name="twitter:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/aangepast-werk-geweigerd-loonstop\.png"/);
        assert.match(html, /id="artikel-featured"[^>]*alt="Kennisbank: Aangepast werk geweigerd: wanneer mag de werkgever het loon stoppen en wat legt de arbeidsdeskundige vast\?"/);
        const img = await fetch(base + '/assets/og/' + LOONSTOP_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + LOONSTOP_PATH + '</loc><lastmod>2026-12-28</lastmod>'));
        assert.equal((xml.match(new RegExp(LOONSTOP_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[Aangepast werk geweigerd\\]\\(https://www\\.arbeidsdeskundig\\.com' + LOONSTOP_PATH + '\\): wanneer loonstop mag bij weigering van passend of aangepast werk'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(LOONSTOP_SLUG));

        const gids = await (await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT)).text();
        assert.match(gids, /aria-label="Inhoudsopgave"[\s\S]*href="\/kennisbank\/aangepast-werk-geweigerd-loonstop"/);
        for (const related of [
            '/kennisbank/onderzoek-weigert-medewerking',
            '/kennisbank/passende-arbeid',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + LOONSTOP_PATH + '"'), related);
        }
    });
});

const BINDEND_SLUG = 'arbeidsdeskundig-rapport-bindend-klopt-niet';
const BINDEND_PATH = '/kennisbank/' + BINDEND_SLUG;
const BINDEND_TITLE = 'Arbeidsdeskundig rapport bindend? | Arbeidsdeskundig.com';
const BINDEND_H1 = 'Is een arbeidsdeskundig rapport bindend, en wat doe je als het niet klopt?';
const BINDEND_META = 'Is een arbeidsdeskundig rapport bindend? Lees wat leidend is bij de RIV-toets, wat je doet als het rapport niet klopt, en hoe je een UWV-rapport opvraagt.';

describe('kennisbank article: arbeidsdeskundig rapport bindend', () => {
    it('opent met bindend of leidend en koppelt de bestaande routes bij onenigheid', async () => {
        const res = await fetch(base + BINDEND_PATH, GOOGLEBOT);
        assert.equal(res.status, 200);
        const html = await res.text();

        const title = html.match(/<title>([^<]+)<\/title>/)[1];
        assert.equal(title, BINDEND_TITLE);
        assert.ok(title.length >= 50 && title.length <= 60, 'title ' + title.length);
        assert.equal(title.includes('\u2014'), false);
        assert.equal(title.includes('\u2013'), false);
        assert.ok(title.endsWith(' | Arbeidsdeskundig.com'));

        const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
        assert.equal(desc, BINDEND_META);
        assert.ok(desc.length >= 140 && desc.length <= 155, 'meta ' + desc.length);
        assert.match(html, new RegExp('<link rel="canonical" href="https://www\\.arbeidsdeskundig\\.com' + BINDEND_PATH + '">'));

        const h1s = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) || [];
        assert.equal(h1s.length, 1);
        assert.equal((html.match(/<h1/g) || []).length, 1);
        assert.equal(html.match(/id="artikel-titel">([^<]+)<\/h1>/)[1], BINDEND_H1);

        const marker = 'id="artikel-body">';
        const article = html.slice(html.indexOf(marker) + marker.length).split('</div>')[0];
        const words = article.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
        assert.ok(words.length >= 2400 && words.length <= 3600, 'woorden ' + words.length);
        const lead = words.slice(0, 90).join(' ');
        assert.match(lead, /niet juridisch bindend/);
        assert.match(lead, /RIV|re-integratieverslag/);
        assert.match(article, /<h2>Is een arbeidsdeskundig rapport juridisch bindend\?<\/h2>/);
        assert.match(article, /<h2>Wat betekent leidend, en wat toetst UWV bij de RIV-toets\?<\/h2>/);
        assert.match(article, /<h2>Rapport klopt niet: 5 stappen<\/h2>/);
        assert.match(article, /<caption>Rapport klopt niet: 5 stappen<\/caption>/);
        assert.match(article, /artikel 7:629a/i);
        assert.match(article, /artikel 32 van de Wet SUWI/i);
        assert.match(article, /wetten\.overheid\.nl\/BWBR0005290/);
        assert.match(article, /wetten\.overheid\.nl\/BWBR0013060/);
        assert.match(article, /uwv\.nl\/nl\/ziek\/re-integratie\/deskundigenoordeel/);
        assert.match(article, /geen checklist/);
        assert.match(article, /echt luisteren/);
        assert.match(article, /vanaf €1\.095 excl\. btw/);
        for (const href of [
            '/offerte-aanvragen',
            '/kennisbank/oneens-met-arbeidsdeskundige',
            '/kennisbank/bedrijfsarts-arbeidsdeskundige-oneens',
            '/kennisbank/riv-toets-bedrijfsarts-leidend',
            '/kennisbank/deskundigenoordeel',
            '/kennisbank/second-opinion-arbeidsdeskundige',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
            '/kennisbank/kosten-arbeidsdeskundig-onderzoek',
        ]) {
            assert.match(article, new RegExp('href="' + href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        }
        assert.doesNotMatch(article, /loonsanctie voorkomen|eerstejaarsevaluatie|WIA-herbeoordeling werkgever|loonkostensubsidie berekenen|goedkoop/i);
        assert.doesNotMatch(article, /—/);
        assert.doesNotMatch(article, /–/);
        assert.doesNotMatch(article, /ArboNed|Arbo Unie|Arbounie|Matchvermogen|Best Match|Zorg van de Zaak|Arbeidskenners|Capability/i);
        assert.doesNotMatch(article, /href="tel:/);
        assert.doesNotMatch(article, /<h1/i);
        assert.match(html, /<h2[^>]*>Veelgestelde vragen<\/h2>/);

        const blocks = [];
        const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
        let m;
        while ((m = re.exec(html))) blocks.push(JSON.parse(m[1]));
        const articles = blocks.filter((b) => b['@type'] === 'Article');
        const faqs = blocks.filter((b) => b['@type'] === 'FAQPage');
        const crumbs = blocks.filter((b) => b['@type'] === 'BreadcrumbList');
        assert.equal(articles.length, 1);
        assert.equal(articles[0].headline, BINDEND_H1);
        assert.equal(articles[0].datePublished, '2026-12-29');
        assert.equal(articles[0].dateModified, '2026-12-29');
        assert.equal(articles[0].image.url, 'https://www.arbeidsdeskundig.com/assets/og/' + BINDEND_SLUG + '.png');
        assert.equal(faqs.length, 1);
        assert.equal(crumbs.length, 1);
        assert.equal(faqs[0].mainEntity.length, 6);
        const faqHtmlStart = html.indexOf('id="artikel-faq-list"');
        const faqHtml = html.slice(faqHtmlStart, html.indexOf('Nog een vraag over jouw specifieke dossier', faqHtmlStart));
        const visible = [...faqHtml.matchAll(/<button class="accordion-head"[^>]*>([\s\S]*?)<span class="accordion-icon">\+<\/span><\/button>\s*<div class="accordion-body"[^>]*><div class="accordion-body-inner">([\s\S]*?)<\/div>/g)];
        assert.equal(visible.length, faqs[0].mainEntity.length);
        visible.forEach((row, i) => {
            assert.equal(row[1], faqs[0].mainEntity[i].name);
            assert.equal(row[2], faqs[0].mainEntity[i].acceptedAnswer.text);
            assert.equal(row[1].includes('\u2014') || row[2].includes('\u2014'), false);
            assert.equal(row[1].includes('\u2013') || row[2].includes('\u2013'), false);
        });

        assert.match(html, /property="og:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-rapport-bindend-klopt-niet\.png"/);
        assert.match(html, /name="twitter:image" content="https:\/\/www\.arbeidsdeskundig\.com\/assets\/og\/arbeidsdeskundig-rapport-bindend-klopt-niet\.png"/);
        assert.match(html, /id="artikel-featured"[^>]*alt="Kennisbank: Is een arbeidsdeskundig rapport bindend, en wat doe je als het niet klopt\?"/);
        const img = await fetch(base + '/assets/og/' + BINDEND_SLUG + '.png');
        assert.equal(img.status, 200);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, new RegExp('<loc>https://www\\.arbeidsdeskundig\\.com' + BINDEND_PATH + '</loc><lastmod>2026-12-29</lastmod>'));
        assert.equal((xml.match(new RegExp(BINDEND_SLUG, 'g')) || []).length, 1);

        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, new RegExp('\\[Rapport bindend of niet\\]\\(https://www\\.arbeidsdeskundig\\.com' + BINDEND_PATH + '\\): of een arbeidsdeskundig rapport bindend is en wat je doet als het niet klopt'));
        assert.equal(llms.includes('\u2014'), false);
        assert.equal(llms.includes('\u2013'), false);

        const kb = await (await fetch(base + '/kennisbank', GOOGLEBOT)).text();
        assert.match(kb, new RegExp(BINDEND_SLUG));

        const gids = await (await fetch(base + '/kennisbank/arbeidsdeskundig-onderzoek-gids', GOOGLEBOT)).text();
        assert.match(gids, /aria-label="Inhoudsopgave"[\s\S]*href="\/kennisbank\/arbeidsdeskundig-rapport-bindend-klopt-niet"/);
        for (const related of [
            '/kennisbank/oneens-met-arbeidsdeskundige',
            '/kennisbank/riv-toets-bedrijfsarts-leidend',
            '/kennisbank/arbeidsdeskundig-onderzoek-gids',
        ]) {
            const rel = await (await fetch(base + related, GOOGLEBOT)).text();
            assert.match(rel, new RegExp('href="' + BINDEND_PATH + '"'), related);
        }
    });
});


