'use strict';

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { issueFormToken, resetForTests } = require('../form-spam');
const { getCapturedMails, resetCapturedMails } = require('./mail-capture');
const { mapAanmeldingFields } = require('../airtable');

const TOKEN = 'pat-test-airtable-token-not-real';
const LEADS_TABLE = 'tblLeadsTestTable01';
const AANMELD_TABLE = 'tblGjeB2bX1evb81B';
const BASE_ID = 'apppQqSDwByqtKDeS';

process.env.AIRTABLE_API_TOKEN = TOKEN;
process.env.AIRTABLE_BASE_ID = BASE_ID;
process.env.AIRTABLE_AANMELDINGEN_TABLE_ID = AANMELD_TABLE;
process.env.AIRTABLE_LEADS_TABLE_ID = LEADS_TABLE;
process.env.AIRTABLE_TEST_WRITE = '1';
process.env.CHAT_WIDGET_ENABLED = 'true';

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

const origFetch = globalThis.fetch;
let airtableCalls = [];
let airtableMode = 'ok';

globalThis.fetch = async (url, opts) => {
    const href = String(url);
    if (href.startsWith('https://api.airtable.com/')) {
        const body = opts && opts.body ? JSON.parse(opts.body) : {};
        airtableCalls.push({
            url: href,
            method: opts && opts.method,
            headers: opts && opts.headers,
            body,
            signal: opts && opts.signal,
        });
        if (airtableMode === '500') {
            return {
                ok: false,
                status: 500,
                json: async () => ({ error: { type: 'SERVER_ERROR', message: 'Pia Geheim pia.geheim@bedrijf.nl' } }),
            };
        }
        if (airtableMode === 'timeout') {
            return new Promise((_, reject) => {
                const signal = opts && opts.signal;
                if (!signal) return;
                if (signal.aborted) {
                    const err = new Error('aborted');
                    err.name = 'AbortError';
                    reject(err);
                    return;
                }
                signal.addEventListener('abort', () => {
                    const err = new Error('aborted');
                    err.name = 'AbortError';
                    reject(err);
                });
            });
        }
        return {
            ok: true,
            status: 200,
            json: async () => ({ id: 'recTESTONLY000001' }),
        };
    }
    return origFetch(url, opts);
};

const { app } = require('../server');

let server;
let base;

function stamped(body) {
    return Object.assign({}, body, { form_ts: issueFormToken(Date.now() - 5000) });
}

async function post(pathname, body) {
    const res = await origFetch(base + pathname, {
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

function notifyMails() {
    return getCapturedMails().filter((mail) => mail.to === 'info@matchvermogen.nl');
}

function logsText() {
    return capturedLogs.join('\n');
}

function assertNoPii(text, values) {
    for (const value of values) {
        assert.equal(text.includes(value), false, 'log bevat persoonsgegeven');
    }
    assert.equal(text.includes(TOKEN), false);
}

function lastAirtable() {
    return airtableCalls[airtableCalls.length - 1];
}

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    globalThis.fetch = origFetch;
    console.log = origLog;
    console.error = origError;
    delete process.env.AIRTABLE_API_TOKEN;
    delete process.env.AIRTABLE_LEADS_TABLE_ID;
    delete process.env.AIRTABLE_TEST_WRITE;
    delete process.env.CHAT_WIDGET_ENABLED;
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
});

beforeEach(() => {
    resetForTests();
    resetCapturedMails();
    capturedLogs.length = 0;
    airtableCalls = [];
    airtableMode = 'ok';
    process.env.AIRTABLE_API_TOKEN = TOKEN;
    process.env.AIRTABLE_LEADS_TABLE_ID = LEADS_TABLE;
    process.env.AIRTABLE_TEST_WRITE = '1';
    delete process.env.AIRTABLE_TIMEOUT_MS;
});

describe('Airtable mapping aanmelding', () => {
    it('stuurt geen lege datum- of e-mailvelden mee', () => {
        const fields = mapAanmeldingFields({
            naam: 'Omar Contract',
            email: 'omar.contract@bedrijf.nl',
            telefoon: '0687555666',
            dienst: 'Regulier onderzoek',
            wet: 'WGA',
            vorm: 'Fysiek',
            grootte: 'mkb-klein',
            spoor2: false,
        }, {
            'inp-aanvrager-naam': 'Omar Contract',
            'inp-aanvrager-email': 'omar.contract@bedrijf.nl',
            'inp-aanvrager-tel': '0687555666',
            'inp-geboortedatum': '',
            'inp-eerste-ziektedag': '',
            'inp-betrokkene-email': '',
            'inp-fact-email': 'geen-email',
            'inp-cp-email': '',
            dienst: 'Regulier onderzoek',
            wet: 'WGA',
            vorm: 'Fysiek',
            grootte: 'mkb-klein',
        });
        assert.equal(fields['Geboortedatum betrokkene'], undefined);
        assert.equal(fields['Eerste ziektedag betrokkene'], undefined);
        assert.equal(fields['Email betrokkene'], undefined);
        assert.equal(fields['Email factuur'], undefined);
        assert.equal(fields['Email contactpersoon'], undefined);
        assert.equal(fields['Naam opdrachtgever'], 'Omar Contract');
        assert.equal(fields['Type onderzoek'], 'Arbeidsdeskundig onderzoek');
        assert.equal(fields['Om welke wet gaat het?'], 'WIA');
        assert.match(fields['CRM Backoffice'], /Bron: arbeidsdeskundig.com/);
        assert.match(fields['CRM Backoffice'], /Onderzoeksvorm: Fysiek/);
    });
});

describe('Airtable sync naast mail', () => {
    it('stuurt /api/aanmelden naar mail en naar tblGjeB2bX1evb81B met typecast', async () => {
        const body = stamped({
            'inp-aanvrager-naam': 'Omar Contract',
            'inp-aanvrager-email': 'omar.contract@bedrijf.nl',
            'inp-aanvrager-tel': '0687555666',
            'inp-aanvrager-werkgever': 'ContractBV',
            'inp-betrokkene-naam': 'Betrokkene Voorbeeld',
            'inp-betrokkene-email': 'betrokkene@voorbeeld.nl',
            'inp-betrokkene-tel': '0687000111',
            'inp-geboortedatum': '1980-01-02',
            'inp-eerste-ziektedag': '',
            'inp-functienaam': 'Magazijnmedewerker',
            'inp-adres': '1234 AB Uden',
            dienst: 'Regulier onderzoek',
            wet: 'Wet Verbetering Poortwachter',
            vorm: 'Online',
            grootte: 'mkb-klein',
        });
        const { status, json } = await post('/api/aanmelden', body);
        assert.equal(status, 200);
        assert.equal(json.ok, true);
        assert.equal(notifyMails().length, 1);
        assert.equal(airtableCalls.length, 1);
        const call = lastAirtable();
        assert.equal(call.url, `https://api.airtable.com/v0/${BASE_ID}/${AANMELD_TABLE}`);
        assert.equal(call.method, 'POST');
        assert.equal(call.headers.Authorization, 'Bearer ' + TOKEN);
        assert.equal(call.body.typecast, true);
        assert.equal(call.body.fields['Naam opdrachtgever'], 'Omar Contract');
        assert.equal(call.body.fields['Email opdrachtgever'], 'omar.contract@bedrijf.nl');
        assert.equal(call.body.fields['Geboortedatum betrokkene'], '1980-01-02');
        assert.equal(call.body.fields['Eerste ziektedag betrokkene'], undefined);
        assert.equal(call.body.fields['Type onderzoek'], 'Arbeidsdeskundig onderzoek');
        assert.equal(call.body.fields['Om welke wet gaat het?'], 'Wet Verbetering Poortwachter (Eerste 104 weken)');
        assert.match(call.body.fields['CRM Backoffice'], /Bron: arbeidsdeskundig.com/);
        assertNoPii(logsText(), ['Omar Contract', 'omar.contract@bedrijf.nl', '0687555666', 'Betrokkene Voorbeeld']);
    });

    const leadCases = [
        {
            path: '/api/offerte',
            type: 'Offerte',
            body: {
                naam: 'Pia Geheim',
                email: 'pia.geheim@bedrijf.nl',
                telefoon: '0687333444',
                bedrijf: 'GeheimBV',
                grootte: 'mkb-groot',
                vorm: 'Online',
            },
        },
        {
            path: '/api/offerte-pdf',
            type: 'Offerte PDF',
            body: {
                naam: 'Noor de Wit',
                email: 'noor.dew@bedrijf.nl',
                telefoon: '0687111222',
                bedrijf: 'WitOpslagBV',
                grootte: 'mkb-klein',
                vorm: 'Online',
            },
        },
        {
            path: '/api/checklist',
            type: 'Checklist',
            body: {
                'cl-naam': 'Chris Mol',
                'cl-email': 'chris@bedrijf.nl',
            },
        },
        {
            path: '/api/bel-me-terug',
            type: 'Bel-me-terug',
            body: {
                'bt-naam': 'Anna Bakker',
                'bt-telefoon': '0611223344',
                'bt-moment': 'Morgen',
            },
        },
        {
            path: '/api/ad-advies',
            type: 'AD-advies',
            body: {
                website: '',
                functie: 'Magazijnmedewerker',
                taken: 'Orderpicken, dozen tot 15 kg tillen, lopen door het magazijn en staand werken.',
                beperkingen: 'Kan niet lang staan en niet zwaar tillen. Lichte taken zittend gaan wel.',
                rubrieken: { dynamisch: ['tillen'], statisch: ['staan'] },
                eersteZiektedag: '2026-01-06',
                werkpercentage: 40,
                duurzaamheid: 'onbekend',
                email: 'advies@bedrijf.nl',
                telefoon: '',
                avg: true,
            },
        },
    ];

    for (const leadCase of leadCases) {
        it(`stuurt ${leadCase.path} naar mail en naar AIRTABLE_LEADS_TABLE_ID`, async () => {
            const { status } = await post(leadCase.path, stamped(leadCase.body));
            assert.equal(status, 200);
            assert.equal(notifyMails().length >= 1, true);
            assert.equal(airtableCalls.length, 1);
            const call = lastAirtable();
            assert.equal(call.url, `https://api.airtable.com/v0/${BASE_ID}/${LEADS_TABLE}`);
            assert.equal(call.body.typecast, true);
            assert.equal(call.body.fields.Bron, 'arbeidsdeskundig.com');
            assert.equal(call.body.fields['Type aanvraag'], leadCase.type);
            assert.ok(call.body.fields['Ingediend op']);
            assert.match(call.body.fields['Ingediend op'], /^\d{4}-\d{2}-\d{2}T/);
            if (leadCase.body.email || leadCase.body['cl-email']) {
                assert.equal(call.body.fields['E-mail'], leadCase.body.email || leadCase.body['cl-email']);
            }
        });
    }

    it('stuurt een chatlead naar mail en naar AIRTABLE_LEADS_TABLE_ID', async () => {
        const session = 'testsessionairtable01';
        const messages = [
            { role: 'user', content: 'Wat kost een arbeidsdeskundig onderzoek?' },
            { role: 'assistant', content: 'Voor welk soort vraag?' },
            { role: 'user', content: 'Poortwachter, week 40' },
            { role: 'assistant', content: 'Hoeveel medewerkers?' },
            { role: 'user', content: '60 medewerkers' },
            { role: 'assistant', content: 'Wil je je e-mailadres of telefoonnummer delen?' },
            { role: 'user', content: 'chatlead@voorbeeldbedrijf.nl' },
        ];
        const res = await origFetch(base + '/api/chat/message', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session, messages, page: { path: '/offerte-aanvragen', title: 'Offerte' } }),
        });
        const json = await res.json();
        assert.equal(res.status, 200);
        assert.equal(json.lead, true);
        assert.equal(notifyMails().length, 1);
        assert.equal(airtableCalls.length, 1);
        const call = lastAirtable();
        assert.equal(call.url, `https://api.airtable.com/v0/${BASE_ID}/${LEADS_TABLE}`);
        assert.equal(call.body.fields['Type aanvraag'], 'Chatlead');
        assert.equal(call.body.fields['E-mail'], 'chatlead@voorbeeldbedrijf.nl');
        assert.equal(call.body.fields.Pagina, '/offerte-aanvragen');
        assert.equal(call.body.fields.Bron, 'arbeidsdeskundig.com');
    });
});

describe('Airtable fouten breken de mail niet', () => {
    it('houdt mail en HTTP 200 bij Airtable 500 en logt geen PII', async () => {
        airtableMode = '500';
        const body = stamped({
            naam: 'Pia Fout',
            email: 'pia.fout@bedrijf.nl',
            telefoon: '0687333555',
            grootte: 'mkb-groot',
            vorm: 'Online',
        });
        const { status, json } = await post('/api/offerte', body);
        assert.equal(status, 200);
        assert.equal(json.ok, true);
        assert.equal(notifyMails().length, 1);
        assert.equal(airtableCalls.length, 1);
        const logs = logsText();
        assert.match(logs, /\[airtable\] schrijven mislukt, status 500/);
        assert.match(logs, /SERVER_ERROR/);
        assertNoPii(logs, ['Pia Fout', 'pia.fout@bedrijf.nl', '0687333555']);
    });

    it('houdt mail en HTTP 200 bij Airtable-timeout en logt geen PII', async () => {
        airtableMode = 'timeout';
        process.env.AIRTABLE_TIMEOUT_MS = '40';
        const body = stamped({
            naam: 'Pia Timeout',
            email: 'pia.timeout@bedrijf.nl',
            telefoon: '0687333666',
            grootte: 'mkb-groot',
            vorm: 'Online',
        });
        const { status, json } = await post('/api/offerte', body);
        assert.equal(status, 200);
        assert.equal(json.ok, true);
        assert.equal(notifyMails().length, 1);
        const logs = logsText();
        assert.match(logs, /\[airtable\] timeout/);
        assertNoPii(logs, ['Pia Timeout', 'pia.timeout@bedrijf.nl', '0687333666']);
    });

    it('slaat Airtable over zonder AIRTABLE_API_TOKEN', async () => {
        delete process.env.AIRTABLE_API_TOKEN;
        const body = stamped({
            naam: 'Pia ZonderToken',
            email: 'pia.zondertoken@bedrijf.nl',
            telefoon: '0687333777',
            grootte: 'mkb-groot',
            vorm: 'Online',
        });
        const { status, json } = await post('/api/offerte', body);
        assert.equal(status, 200);
        assert.equal(json.ok, true);
        assert.equal(notifyMails().length, 1);
        assert.equal(airtableCalls.length, 0);
    });

    it('schrijft niet naar Airtable bij honeypot, testdata of spam', async () => {
        const honeypot = await post('/api/offerte', stamped({
            naam: 'Jan Jansen',
            email: 'jan@bedrijf.nl',
            telefoon: '0687123456',
            website: 'http://spam.test',
        }));
        assert.equal(honeypot.status, 200);
        const testdata = await post('/api/offerte', stamped({
            naam: 'Piet Tester',
            email: 'piet.tester@example.com',
            telefoon: '0687123456',
        }));
        assert.equal(testdata.status, 200);
        const kaal = await origFetch(base + '/api/offerte', { method: 'POST' });
        assert.equal(kaal.status, 200);
        assert.equal(airtableCalls.length, 0);
        assert.equal(notifyMails().length, 0);
    });
});
