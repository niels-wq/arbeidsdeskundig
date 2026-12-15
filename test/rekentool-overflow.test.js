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

describe('rekentool mobiele breedte', () => {
    it('zet de toelichting in het investeringsblok onder de prijs, zonder de bedragen te wijzigen', async () => {
        const res = await fetch(base + '/rekentool');
        assert.equal(res.status, 200);
        const html = await res.text();

        assert.match(html, /#calc-investering\.price-hook\{display:flex; flex-wrap:wrap; width:100%; max-width:100%; box-sizing:border-box;\}/);
        assert.match(html, /#calc-investering\.price-hook > p\{flex:1 1 100%; min-width:0; max-width:100%;\}/);
        assert.match(html, /@media\(max-width:639px\)\{[\s\S]*#calc-investering\.price-hook\{display:flex; flex-wrap:wrap;/);
        assert.doesNotMatch(html, /(?:^|[\s{};])body\{[^}]*overflow-x:\s*hidden/);
        assert.doesNotMatch(html, /(?:^|[\s{};])html\{[^}]*overflow-x:\s*hidden/);

        const start = html.indexOf('id="calc-investering"');
        assert.notEqual(start, -1);
        const block = html.slice(start, start + 1800);
        assert.match(block, /vanaf €1\.095/);
        assert.match(block, /MKB klein \(minder dan 25 medewerkers\) €1\.095/);
        assert.match(block, /MKB groot, tussenpersoon of arbodienst €1\.195/);
        assert.match(block, /Onderzoek op locatie \+€225\. Spoed of tolk \+€195/);
        assert.match(block, /€200 à €400 per traject/);
        assert.doesNotMatch(block, /[—–]/);
    });
});
