'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('../server');
const vgl = require('../vergelijkingstool');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'vergelijkingstool.json'), 'utf8'));

const H1 = 'Interventies bij verzuim vergelijken: kosten en kwaliteit';
const DISCLAIMER = 'Vergelijking op basis van openbare informatie van aanbieders, peildatum 28 november 2026. Prijzen zijn exclusief btw tenzij anders vermeld en kunnen afwijken; controleer actuele tarieven bij de aanbieder. Bandbreedtes zijn berekend uit openbare tarieven van derden, zonder Matchvermogen en zonder Best Match. Ziet u een onjuistheid? Laat het ons weten.';

let server;
let base;

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

function h1Tags(html) {
    return [...html.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/g)];
}

function cardsIn(html) {
    return html.match(/<article class="vgl-card">[\s\S]*?<\/article>/g) || [];
}

function cardByName(html, name) {
    return cardsIn(html).find((card) => card.includes('>' + name + '</a>')) || '';
}

function appHtmlOf(html) {
    const appStart = html.indexOf('id="vgl-app"');
    const appEnd = html.indexOf('id="vgl-model"');
    return html.slice(appStart, appEnd);
}

describe('vergelijkingstool data', () => {
    it('elke prijs heeft een bron-URL', () => {
        let prijzen = 0;
        for (const iv of data.interventies) {
            for (const aanbieder of iv.aanbieders) {
                for (const prijs of aanbieder.prijzen || []) {
                    prijzen += 1;
                    assert.equal(typeof prijs.bedrag, 'number', iv.id + ' ' + aanbieder.aanbieder_id);
                    const bron = data.bronnen[prijs.bron];
                    assert.ok(bron, 'bron ontbreekt: ' + prijs.bron);
                    assert.match(bron.url, /^https:\/\//, prijs.bron);
                }
            }
            for (const band of (iv.marktbandbreedte && iv.marktbandbreedte.banden) || []) {
                assert.equal(typeof band.laag, 'number', iv.id + ' ' + band.id);
                assert.equal(typeof band.hoog, 'number', iv.id + ' ' + band.id);
                assert.equal(typeof band.n, 'number', iv.id + ' ' + band.id);
            }
        }
        assert.ok(prijzen > 20, 'te weinig prijzen in de brondata');
        assert.equal(data.interventies.length, 9);
    });
});

describe('vergelijkingstool pagina', () => {
    it('geeft 200, één H1, geen streepjes, en prijs niet openbaar', async () => {
        const res = await fetch(base + '/vergelijken-interventies');
        assert.equal(res.status, 200);
        const html = await res.text();
        const viewStart = html.indexOf('id="view-vergelijken"');
        const viewEnd = html.indexOf('<footer class="site">', viewStart);
        const view = html.slice(viewStart, viewEnd);
        const tags = h1Tags(html);
        assert.equal(tags.length, 1, tags.map((tag) => tag[0]).join(' | '));
        assert.match(tags[0][0], /class="[^"]*route-h1/);
        assert.equal(tags[0][0].replace(/<[^>]+>/g, '').trim(), H1);
        assert.match(html, /<title>Interventies bij verzuim vergelijken \| Arbeidsdeskundig\.com<\/title>/);
        assert.match(html, /<link rel="canonical" href="https:\/\/www\.arbeidsdeskundig\.com\/vergelijken-interventies">/);
        assert.match(html, /name="description"/);
        assert.doesNotMatch(html, /—/);
        assert.doesNotMatch(html, /–/);
        assert.match(html, /prijs niet openbaar/);
        assert.ok(html.includes(DISCLAIMER.replace(
            'Laat het ons weten.',
            '<a href="mailto:info@arbeidsdeskundig.com?subject=Onjuistheid%20in%20de%20vergelijkingstool">Laat het ons weten</a>.'
        )), 'disclaimer wijkt af');
        assert.match(html, /Vraag een offerte aan bij Matchvermogen/);
        assert.doesNotMatch(html, /Vraag een offerte aan bij Best Match/);
        assert.match(html, /Vraag een offerte op maat aan/);
        assert.match(html, /\/aanmelden\?bron=vergelijkingstool/);
        assert.match(html, /id="vgl-sticky"/);
        assert.doesNotMatch(view, /€1\.149/);
        assert.doesNotMatch(view, /€1\.179/);
        assert.doesNotMatch(view, /€1\.449/);
        assert.doesNotMatch(view, /€295/);
        assert.doesNotMatch(view, /€300/);
        assert.doesNotMatch(view, /niet in register/i);
        assert.doesNotMatch(view, /vervolg_kandidaten/);
        assert.doesNotMatch(view, /5\/5 sterren/);

        const blocks = html.match(/<div class="vgl-prijs">[\s\S]*?<\/div>/g) || [];
        assert.ok(blocks.length > 0, 'geen gepubliceerde prijzen in de HTML');
        for (const block of blocks) {
            assert.match(block, /class="vgl-bedrag"/);
            assert.match(block, /<a href="https:\/\//);
            assert.match(block, /peildatum 28-11-2026/);
            assert.match(block, /Jaarkosten: (?:niet te berekenen|€)/);
        }

        const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
        const appLd = scripts.find((block) => block['@type'] === 'WebApplication');
        const dataset = scripts.find((block) => block['@type'] === 'Dataset');
        const faq = scripts.find((block) => block['@type'] === 'FAQPage');
        assert.ok(appLd, 'WebApplication ontbreekt');
        assert.equal(appLd.name, 'Interventies bij verzuim vergelijken');
        assert.ok(dataset, 'Dataset ontbreekt');
        assert.ok(Array.isArray(dataset.citation) && dataset.citation.length > 10);
        dataset.citation.forEach((item) => assert.match(item.url, /^https:\/\//));
        assert.ok(faq, 'FAQPage ontbreekt');
        assert.equal(faq.mainEntity.length, 4);
        faq.mainEntity.forEach((item) => {
            assert.equal(item.name.includes('—'), false);
            assert.equal(item.name.includes('–'), false);
            assert.equal(item.acceptedAnswer.text.includes('—'), false);
            assert.equal(item.acceptedAnswer.text.includes('–'), false);
        });

        assert.match(html, /data-leuk-bron="(bereikbaar|niet-bereikbaar)"/);
        const appHtml = appHtmlOf(html);
        const mv = cardByName(appHtml, 'Matchvermogen');
        const bm = cardByName(appHtml, 'Best Match Re-integratie');
        assert.ok(mv, 'Matchvermogen ontbreekt bij arbeidsdeskundig onderzoek');
        assert.ok(bm, 'Best Match ontbreekt bij arbeidsdeskundig onderzoek');
        assert.equal(mv.includes('Best Match'), false);
        assert.equal(bm.includes('Matchvermogen'), false);
        assert.match(mv, /href="https:\/\/matchvermogen\.nl"/);
        assert.match(mv, /Tarieven 2027 Matchvermogen, excl\. btw/);
        assert.match(mv, /vanaf/);
        assert.match(mv, /€1\.095/);
        assert.match(mv, /€1\.195/);
        assert.match(mv, /tot 8% korting/);
        assert.match(mv, /€225/);
        assert.match(mv, /€195/);
        assert.match(mv, /€1\.599/);
        assert.doesNotMatch(mv, /€999|€1\.000|€500|€1\.200/);
        assert.match(bm, /href="https:\/\/bestmatchbv\.nl"/);
        assert.match(bm, /prijs niet openbaar/);
        assert.doesNotMatch(bm, /€/);
        if (html.includes('data-leuk-bron="niet-bereikbaar"')) {
            assert.doesNotMatch(appHtml, /2026-Tarievenlijst\.pdf/);
        } else {
            assert.match(appHtml, /2026-Tarievenlijst\.pdf/);
        }
    });

    it('toont Matchvermogen en Best Match apart, met alleen een openbare prijs', async () => {
        const spoor = await (await fetch(base + '/vergelijken-interventies?interventie=tweede-spoor')).text();
        const spoorApp = appHtmlOf(spoor);
        const mv = cardByName(spoorApp, 'Matchvermogen');
        const bm = cardByName(spoorApp, 'Best Match Re-integratie');
        assert.ok(mv, 'Matchvermogen ontbreekt bij tweede spoor');
        assert.ok(bm, 'Best Match ontbreekt bij tweede spoor');
        assert.equal(mv.includes('Best Match'), false);
        assert.equal(bm.includes('Matchvermogen'), false);
        assert.match(mv, /href="https:\/\/matchvermogen\.nl"/);
        assert.match(mv, /https:\/\/matchvermogen\.nl\/2e-spoor-kosten\//);
        assert.match(mv, /€1\.895 tot €2\.600/);
        assert.match(mv, /€8\.000 tot €12\.000/);
        assert.match(bm, /href="https:\/\/bestmatchbv\.nl"/);
        assert.match(bm, /prijs niet openbaar/);
        assert.doesNotMatch(bm, /€/);
        assert.match(spoorApp, /Vraag een offerte aan bij Best Match/);
        assert.doesNotMatch(spoorApp, /bij Matchvermogen/);
        assert.match(spoor, /Vraag een offerte op maat aan/);

        const arbo = await (await fetch(base + '/vergelijken-interventies?interventie=arbodienstverlening')).text();
        const arboApp = appHtmlOf(arbo);
        assert.equal(cardByName(arboApp, 'Matchvermogen'), '');
        const bmArbo = cardByName(arboApp, 'Best Match Re-integratie');
        assert.match(bmArbo, /€5,95/);
        assert.match(bmArbo, /€14,95/);
        assert.match(bmArbo, /€39,95/);
        assert.match(bmArbo, /https:\/\/bestmatchbv\.nl\/arbodienstverlening\//);
        assert.doesNotMatch(arboApp, /bij Matchvermogen|bij Best Match/);

        const casus = await (await fetch(base + '/vergelijken-interventies?interventie=casemanagement')).text();
        const casusApp = appHtmlOf(casus);
        assert.equal(cardByName(casusApp, 'Matchvermogen'), '');
        const bmCasus = cardByName(casusApp, 'Best Match Re-integratie');
        assert.match(bmCasus, /€129,95/);
        assert.match(bmCasus, /€109,95/);
        assert.match(bmCasus, /https:\/\/bestmatchbv\.nl\/casemanagement\//);

        const ncnp = await (await fetch(base + '/vergelijken-interventies?interventie=no-cure-no-pay-bezwaar')).text();
        const ncnpApp = appHtmlOf(ncnp);
        assert.equal(cardByName(ncnpApp, 'Matchvermogen'), '');
        assert.equal(cardByName(ncnpApp, 'Best Match Re-integratie'), '');
        assert.doesNotMatch(ncnpApp, /€395/);
    });

    it('staat in de sitemap, in llms.txt, op home, in de kennisbank, het kostenartikel en de footer', async () => {
        const xml = await (await fetch(base + '/sitemap.xml')).text();
        assert.match(xml, /<loc>https:\/\/www\.arbeidsdeskundig\.com\/vergelijken-interventies<\/loc><lastmod>2026-12-01<\/lastmod>/);
        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.match(llms, /https:\/\/www\.arbeidsdeskundig\.com\/vergelijken-interventies/);
        assert.ok(llms.length < 13200, 'llms.txt te lang: ' + llms.length);
        assert.doesNotMatch(llms, /—/);

        const home = await (await fetch(base + '/')).text();
        assert.match(home, /href="\/vergelijken-interventies"/);
        assert.match(home, /class="footer-grid"[\s\S]*href="\/vergelijken-interventies"/);
        assert.equal(home.includes('id="view-vergelijken"'), false);

        const kennis = await (await fetch(base + '/kennisbank')).text();
        assert.match(kennis, /href="\/vergelijken-interventies"/);

        const kosten = await (await fetch(base + '/kennisbank/kosten-arbeidsdeskundig-onderzoek')).text();
        assert.match(kosten, /vergelijking van interventies/);
        assert.match(kosten, /€1\.095/);
        assert.match(kosten, /€1\.195/);
        assert.match(kosten, /tot 8% korting/);
        assert.doesNotMatch(kosten, /€1\.149|€1\.179|€1\.449|vanaf €999/);
    });
});

describe('vergelijkingstool berekening', () => {
    const model = vgl.prepareModel(data, { leukBereikbaar: true });

    it('rekent alleen bij per medewerker of per traject en laat de rest open', () => {
        const ad = model.interventies.find((item) => item.id === 'arbeidsdeskundig-onderzoek');
        const fit = ad.aanbieders.find((item) => item.id === 'fit');
        const onderzoek = fit.prijzen.find((prijs) => /per onderzoek/.test(prijs.eenheid));
        assert.equal(vgl.jaarTekst(onderzoek, 10, 4), null);

        const arbo = model.interventies.find((item) => item.id === 'arbodienstverlening');
        const jaarprijs = arbo.aanbieders.flatMap((item) => item.prijzen).find((prijs) => /per medewerker per jaar/.test(prijs.eenheid));
        assert.ok(jaarprijs);
        const jaar = vgl.jaarTekst(jaarprijs, 10, 2);
        assert.match(jaar, new RegExp(vgl.formatEuro(jaarprijs.bedrag).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.match(jaar, /× 10 medewerkers = /);
        assert.match(jaar, /per jaar/);
        assert.equal(vgl.jaarTekst(jaarprijs, null, 2), null);

        const spoor = model.interventies.find((item) => item.id === 'tweede-spoor');
        const traject = spoor.aanbieders.find((item) => item.id === 'yna').prijzen.find((prijs) => /per traject/.test(prijs.eenheid));
        const totaal = vgl.jaarTekst(traject, 8, 3);
        assert.match(totaal, /× 3 dossiers per jaar = /);
        assert.ok(totaal.includes(vgl.formatEuro(traject.bedrag * 3)), totaal);

        const systeem = model.interventies.find((item) => item.id === 'verzuimsysteem');
        const maand = systeem.aanbieders.flatMap((item) => item.prijzen).find((prijs) => /per maand/.test(prijs.eenheid));
        const omgerekend = vgl.jaarTekst(maand, 4, 1);
        assert.match(omgerekend, /× 12 × 4 medewerkers/);
    });

    it('houdt Matchvermogen en Best Match uit elkaar en telt ze niet in de bandbreedte', () => {
        for (const iv of data.interventies) {
            const ids = iv.aanbieders.map((item) => item.aanbieder_id);
            assert.equal(new Set(ids).size, ids.length, 'dubbele aanbieder in ' + iv.id);
            for (const band of (iv.marktbandbreedte && iv.marktbandbreedte.banden) || []) {
                assert.notEqual(band.eigen_aanbod_meegeteld, true, iv.id + ' ' + band.id);
                for (const basis of band.basis || []) {
                    assert.notEqual(basis.aanbieder_id, 'mv', iv.id);
                    assert.notEqual(basis.aanbieder_id, 'bm', iv.id);
                }
            }
        }

        const ad = model.interventies.find((item) => item.id === 'arbeidsdeskundig-onderzoek');
        const mv = ad.aanbieders.find((item) => item.id === 'mv');
        const bm = ad.aanbieders.find((item) => item.id === 'bm');
        assert.equal(mv.naam, 'Matchvermogen');
        assert.equal(mv.website, 'https://matchvermogen.nl');
        assert.ok(mv.prijzen.length > 0);
        assert.ok(mv.prijzen.every((prijs) => /kosten-arbeidsdeskundig-onderzoek/.test(prijs.bronUrl)));
        assert.ok(mv.prijzen.every((prijs) => prijs.bronTitel === 'Tarieven 2027 Matchvermogen, excl. btw'));
        assert.equal(bm.naam, 'Best Match Re-integratie');
        assert.equal(bm.website, 'https://bestmatchbv.nl');
        assert.equal(bm.prijzen.length, 0);
        assert.equal(bm.nietOpenbaar, true);

        const spoor = model.interventies.find((item) => item.id === 'tweede-spoor');
        const mvSpoor = spoor.aanbieders.find((item) => item.id === 'mv');
        const bmSpoor = spoor.aanbieders.find((item) => item.id === 'bm');
        assert.equal(mvSpoor.website, 'https://matchvermogen.nl');
        assert.ok(mvSpoor.prijzen.every((prijs) => /matchvermogen\.nl\/2e-spoor-kosten\//.test(prijs.bronUrl)));
        assert.equal(bmSpoor.prijzen.length, 0);
        assert.equal(bmSpoor.nietOpenbaar, true);
        const bmBedragen = new Set(bmSpoor.prijzen.map((prijs) => prijs.bedrag));
        for (const prijs of mvSpoor.prijzen) assert.equal(bmBedragen.has(prijs.bedrag), false);

        const ncnp = model.interventies.find((item) => item.id === 'no-cure-no-pay-bezwaar');
        assert.equal(ncnp.aanbieders.some((item) => item.id === 'mv' || item.id === 'bm'), false);

        const adBand = ad.banden.find((band) => band.id === 'per_onderzoek');
        assert.equal(adBand.laag, 1257);
        assert.equal(adBand.midden, 1395);
        assert.equal(adBand.hoog, 1625);
        assert.equal(adBand.n, 9);

        for (const iv of model.interventies) {
            const rendered = vgl.renderApp(model, Object.assign(vgl.defaultState(), {
                interventie: iv.id,
                medewerkers: '12',
                dossiers: '3',
            }));
            assert.doesNotMatch(rendered, /—/);
            assert.doesNotMatch(rendered, /–/);
            assert.doesNotMatch(rendered, /niet in register/i);
            assert.doesNotMatch(rendered, /5\/5/);
            assert.match(rendered, /Vraag een offerte op maat aan/);
            for (const card of cardsIn(rendered)) {
                const noemtMv = card.includes('>Matchvermogen</a>');
                const noemtBm = card.includes('>Best Match Re-integratie</a>');
                assert.equal(noemtMv && noemtBm, false, iv.id);
            }
            const wkk = iv.aanbieders.find((item) => item.id === 'wkk');
            if (wkk) assert.equal(wkk.prijzen.length, 0);
        }
    });

    it('laat een onbereikbare Leuk-prijs weg en houdt de bandbreedte', () => {
        const zonder = vgl.prepareModel(data, { leukBereikbaar: false });
        const met = vgl.prepareModel(data, { leukBereikbaar: true });
        const adZonder = zonder.interventies.find((item) => item.id === 'arbeidsdeskundig-onderzoek');
        const adMet = met.interventies.find((item) => item.id === 'arbeidsdeskundig-onderzoek');
        assert.equal(adZonder.leukWeggelaten, true);
        assert.equal(adZonder.banden[0].laag, adMet.banden[0].laag);
        assert.equal(adZonder.banden[0].hoog, adMet.banden[0].hoog);
        assert.equal(adZonder.banden[0].n, adMet.banden[0].n);
        const leukZonder = adZonder.aanbieders.find((item) => item.id === 'leuk');
        const leukMet = adMet.aanbieders.find((item) => item.id === 'leuk');
        assert.equal(leukZonder.prijzen.length, 0);
        assert.ok(leukMet.prijzen.length > 0);
        assert.ok(leukMet.prijzen.every((prijs) => /Tarievenlijst\.pdf/.test(prijs.bronUrl)));
    });
});
