'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../server');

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

describe('homepage hero blijft vrij van zwevende knoppen op mobiel', () => {
    it('verbergt checklist, chat en belknop zolang de intro in beeld is, zonder teksten te wijzigen', async () => {
        const res = await fetch(base + '/');
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /<h1 class="hero-title route-h1">Arbeidsdeskundig onderzoek\. Vanaf €1\.095,-\.<\/h1>/);
        assert.match(html, /<p class="hero-sub">Binnen 24 uur opgepakt\./);
        assert.match(html, /class="fab-checklist"/);
        assert.match(html, /Gratis checklist/);

        assert.match(html, /@media\(max-width:1023px\)\{\s*body\.hero-intro-in-view \.fab-checklist,/);
        assert.match(html, /body\.hero-intro-in-view \.fab-whatsapp,/);
        assert.match(html, /body\.hero-intro-in-view #adc-fab,/);
        assert.match(html, /body\.hero-intro-in-view #adc-chat\{/);
        assert.match(html, /visibility:hidden !important;/);
        assert.match(html, /function updateHeroIntroFabGate\(/);
        assert.match(html, /home\.querySelector\('\.hero-sub'\)/);
        assert.match(html, /classList\.toggle\('hero-intro-in-view', inView\)/);
        assert.match(html, /window\.addEventListener\('scroll', updateHeroIntroFabGate/);
        assert.match(html, /max-width: 1023px/);

        const cssStart = html.indexOf('@media(max-width:1023px){');
        const cssEnd = html.indexOf('/* Modal */', cssStart);
        const block = html.slice(cssStart, cssEnd);
        assert.match(block, /body\.hero-intro-in-view #adc-chat/);
        assert.doesNotMatch(block, /min-width:\s*1024px/);
        assert.equal(block.includes('\u2014'), false);
        assert.equal(block.includes('\u2013'), false);
    });

    it('laat de desktopweergave van de zwevende knoppen buiten de mobiele regel', async () => {
        const html = await (await fetch(base + '/')).text();
        assert.match(html, /\.fab-checklist\{position:fixed; left:0; top:60%;/);
        assert.match(html, /\.fab-ad-advies\{/);
        assert.doesNotMatch(html, /@media\(min-width:1024px\)\{\s*body\.hero-intro-in-view/);
    });
});
