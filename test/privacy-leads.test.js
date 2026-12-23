'use strict';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { issueFormToken, resetForTests } = require('../form-spam');
const { app, getCapturedMails, resetCapturedMails } = require('../server');

const COUNTER_FILE = path.join(__dirname, '..', 'data', 'offerte-counter.json');
const capturedLogs = [];
const origLog = console.log;
const origError = console.error;
console.log = (...args) => {
    capturedLogs.push(args.map(String).join(' '));
    origLog(...args);
};
console.error = (...args) => {
    capturedLogs.push(args.map(String).join(' '));
    origError(...args);
};

let server;
let base;

function stamped(body) {
    return Object.assign({}, body, { form_ts: issueFormToken(Date.now() - 5000) });
}

async function post(pathname, body) {
    const res = await fetch(base + pathname, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const contentType = res.headers.get('content-type') || '';
    let json = null;
    if (contentType.includes('json')) {
        try { json = await res.json(); } catch (e) { json = null; }
    }
    return { status: res.status, json, contentType };
}

beforeEach(() => {
    resetForTests();
    resetCapturedMails();
    capturedLogs.length = 0;
});

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    console.log = origLog;
    console.error = origError;
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

describe('geen lokale lead- of contractopslag', () => {
    it('schrijft geen offerteteller met klantgegevens naar schijf', async () => {
        const body = stamped({
            naam: 'Noor de Wit',
            email: 'noor.dew@bedrijf.nl',
            telefoon: '0687111222',
            bedrijf: 'WitOpslagBV',
            grootte: 'mkb-klein',
            vorm: 'Online',
        });
        const { status, contentType } = await post('/api/offerte-pdf', body);
        assert.equal(status, 200);
        assert.match(contentType, /pdf/);
        assert.equal(fs.existsSync(COUNTER_FILE), false);
        const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
        assert.equal(src.includes('fs.writeFileSync(COUNTER_FILE'), false);
        assert.equal(src.includes('fs.writeFileSync'), false);
    });

    it('zet formuliergegevens niet in sessionStorage', () => {
        const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
        const chat = fs.readFileSync(path.join(__dirname, '..', 'public', 'chat', 'chat-widget.js'), 'utf8');
        assert.equal(html.includes('offerteNaarAanmelden'), false);
        assert.equal(html.includes('sessionStorage.setItem(\'offerteNaarAanmelden\''), false);
        assert.equal(chat.includes('state.msgs = state.msgs.slice'), false);
        assert.match(chat, /session: state\.session/);
    });

    it('logt geen naam, e-mail of telefoon bij een geslaagde lead', async () => {
        const body = stamped({
            naam: 'Pia Geheim',
            email: 'pia.geheim@bedrijf.nl',
            telefoon: '0687333444',
            grootte: 'mkb-groot',
            vorm: 'Online',
        });
        const beforeLogs = capturedLogs.length;
        const { status, json } = await post('/api/offerte', body);
        assert.equal(status, 200);
        assert.equal(json.ok, true);
        const fresh = capturedLogs.slice(beforeLogs).join('\n');
        assert.equal(fresh.includes('Pia Geheim'), false);
        assert.equal(fresh.includes('pia.geheim@bedrijf.nl'), false);
        assert.equal(fresh.includes('0687333444'), false);
        const notify = getCapturedMails().filter((mail) => mail.to === 'info@matchvermogen.nl');
        assert.equal(notify.length, 1);
        assert.match(notify[0].subject, /Pia Geheim/);
        assert.equal(getCapturedMails().some((mail) => mail.to === 'pia.geheim@bedrijf.nl'), true);
    });

    it('stuurt een aanmelding met contractvelden alleen per mail naar info@', async () => {
        const { status, json } = await post('/api/aanmelden', stamped({
            'inp-aanvrager-naam': 'Omar Contract',
            'inp-aanvrager-email': 'omar.contract@bedrijf.nl',
            'inp-aanvrager-tel': '0687555666',
            'inp-betrokkene-naam': 'Betrokkene Voorbeeld',
            'inp-geboortedatum': '1980-01-02',
            dienst: 'Regulier onderzoek',
            wet: 'WGA',
            vorm: 'Fysiek',
            grootte: 'mkb-klein',
        }));
        assert.equal(status, 200);
        assert.equal(json.ok, true);
        const notify = getCapturedMails().find((mail) => mail.to === 'info@matchvermogen.nl');
        assert.ok(notify);
        assert.match(notify.subject, /Omar Contract/);
        assert.match(notify.html, /Betrokkene Voorbeeld/);
        const logs = capturedLogs.join('\n');
        assert.equal(logs.includes('Omar Contract'), false);
        assert.equal(logs.includes('Betrokkene Voorbeeld'), false);
        assert.equal(fs.existsSync(COUNTER_FILE), false);
    });
});
