'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { app } = require('../server');

const OUDE = '/kennisbank/jaarsevaluatie';
const DOEL = '/kennisbank/eerstejaarsevaluatie-arbeidsdeskundige';
const GRENS = '/kennisbank/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte';
const UWV = 'https://www.uwv.nl/assets-kai/files/70c51464-322e-45e7-8ec2-e6b073cd784d/werkwijzer-poortwachter.pdf';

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

function articleBody(html) {
    const marker = 'id="artikel-body">';
    const start = html.indexOf(marker);
    assert.notEqual(start, -1);
    const after = html.slice(start + marker.length);
    return after.slice(0, after.indexOf('</div>'));
}

describe('samenvoegen eerstejaarsevaluatie', () => {
    for (const pad of [OUDE, OUDE + '/']) {
        it('301t ' + pad + ' naar de doelpagina', async () => {
            const res = await fetch(base + pad, { redirect: 'manual' });
            assert.equal(res.status, 301);
            const loc = res.headers.get('location') || '';
            assert.match(loc, /\/kennisbank\/eerstejaarsevaluatie-arbeidsdeskundige$/);
            assert.doesNotMatch(loc, /\/kennisbank\/jaarsevaluatie\/?$/);
        });
    }

    it('zet de oude slug niet in sitemap.xml of llms.txt', async () => {
        const xml = await (await fetch(base + '/sitemap.xml')).text();
        const llms = await (await fetch(base + '/llms.txt')).text();
        assert.doesNotMatch(xml, /\/kennisbank\/jaarsevaluatie(?!-)/);
        assert.doesNotMatch(llms, /\/kennisbank\/jaarsevaluatie(?!-)/);
        assert.match(xml, /\/kennisbank\/eerstejaarsevaluatie-arbeidsdeskundige</);
        assert.match(llms, /\/kennisbank\/eerstejaarsevaluatie-arbeidsdeskundige/);
        assert.match(xml, new RegExp('/kennisbank/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte</loc><lastmod>2026-12-01</lastmod>'));
        assert.match(xml, new RegExp('/kennisbank/eerstejaarsevaluatie-arbeidsdeskundige</loc><lastmod>2026-12-01</lastmod>'));
    });

    it('heeft geen interne links meer naar de oude slug', async () => {
        const bron = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
        assert.equal(bron.includes('href="/kennisbank/jaarsevaluatie"'), false);
        assert.equal(bron.includes("openArtikel('jaarsevaluatie')"), false);
        assert.equal(bron.includes('slug:"jaarsevaluatie"'), false);

        const xml = await (await fetch(base + '/sitemap.xml')).text();
        const paden = [...xml.matchAll(/<loc>https:\/\/www\.arbeidsdeskundig\.com([^<]+)<\/loc>/g)].map((m) => m[1]);
        assert.ok(paden.length > 80);
        const queue = paden.slice();
        const gevonden = [];
        const workers = Array.from({ length: 8 }, async () => {
            for (;;) {
                const pad = queue.pop();
                if (!pad) return;
                const html = await (await fetch(base + pad)).text();
                if (html.includes('href="/kennisbank/jaarsevaluatie"') || html.includes("openArtikel('jaarsevaluatie')")) {
                    gevonden.push(pad);
                }
            }
        });
        await Promise.all(workers);
        assert.deepEqual(gevonden, []);

        const hub = await (await fetch(base + '/kennisbank')).text();
        assert.equal(hub.includes('slug:"jaarsevaluatie"'), false);
    });

    it('zet op B het omslagpunt en op C een answer-first met UWV-bron en kruislink', async () => {
        const b = await (await fetch(base + DOEL)).text();
        const c = await (await fetch(base + GRENS)).text();
        assert.equal((b.match(/<h1/g) || []).length, 1);
        assert.equal((c.match(/<h1/g) || []).length, 1);
        assert.match(b, /<title>Eerstejaarsevaluatie: 1e jaars evaluatie \| Arbeidsdeskundig\.com<\/title>/);

        const bodyB = articleBody(b);
        const bodyC = articleBody(c);
        assert.match(bodyB, /<h2>Waarom dit het omslagpunt is in de Wet Poortwachter<\/h2>/);
        assert.match(bodyB, /href="\/rekentool"/);
        assert.match(bodyB, /href="\/kennisbank\/wia-aanvraag"/);
        const eersteB = bodyB.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        assert.match(eersteB.slice(0, 280), /wanneer je een arbeidsdeskundig onderzoek na 1 jaar ziekte inzet/i);
        assert.match(bodyB, /href="\/kennisbank\/arbeidsdeskundig-onderzoek-na-1-jaar-ziekte"/);
        assert.doesNotMatch(bodyB, /href="\/kennisbank\/jaarsevaluatie"/);
        assert.equal(bodyB.includes('\u2014'), false);
        assert.equal(bodyB.includes('\u2013'), false);

        const leadC = bodyC.split('<h2>')[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const zinnen = leadC.split(/(?<=[.!?])\s+/).filter(Boolean);
        assert.ok(zinnen.length >= 2 && zinnen.length <= 4, zinnen.length + ': ' + leadC);
        assert.match(leadC, /rond week 52/);
        assert.match(bodyC, new RegExp('href="' + UWV.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'));
        assert.match(leadC, /wat je bespreekt bij de eerstejaarsevaluatie en wanneer de arbeidsdeskundige aansluit/);
        assert.match(bodyC, /href="\/kennisbank\/eerstejaarsevaluatie-arbeidsdeskundige"/);
        assert.equal(bodyC.includes('\u2014'), false);
        assert.equal((c.match(/<h1/g) || []).length, 1);

        const articleC = [...c.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((m) => JSON.parse(m[1]))
            .find((blok) => blok['@type'] === 'Article');
        assert.equal(articleC.dateModified, '2026-12-01');
        assert.match(c, /Laatst bijgewerkt: 2026-12-01/);
    });
});
