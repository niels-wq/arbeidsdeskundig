'use strict';

// Directe Airtable-sync voor formulier- en leadinzendingen van arbeidsdeskundig.com.
// Geen extra npm-packages: native fetch, 5 seconden timeout.
// Token alleen uit AIRTABLE_API_TOKEN. Nooit loggen, nooit naar de browser.

const { firstString, isValidEmail } = require('./lead-validation');

const DEFAULT_BASE_ID = 'apppQqSDwByqtKDeS';
const DEFAULT_AANMELDINGEN_TABLE_ID = 'tblGjeB2bX1evb81B';
const AIRTABLE_API_ROOT = 'https://api.airtable.com/v0';
const DEFAULT_TIMEOUT_MS = 5000;
const BRON = 'arbeidsdeskundig.com';

const TYPE_ONDERZOEK_MAP = {
    'Regulier onderzoek': 'Arbeidsdeskundig onderzoek',
    Spoedonderzoek: 'Spoedonderzoek',
    'Bezwaar / herbeoordeling': 'Pro-forma bezwaar',
};

const WET_MAP = {
    'Wet Verbetering Poortwachter': 'Wet Verbetering Poortwachter (Eerste 104 weken)',
    WGA: 'WIA',
    Ziektewet: 'Ziektewet (uit dienst)',
};

const GROOTTE_LABELS = {
    'mkb-klein': 'MKB klein (minder dan 25 medewerkers)',
    'mkb-groot': 'MKB groot, tussenpersoon of arbodienst',
};

const PRICE_TIERS = { 'mkb-klein': 1095, 'mkb-groot': 1195 };

const AANMELD_MAPPED_KEYS = new Set([
    'inp-aanvrager-naam', 'naam',
    'inp-aanvrager-email', 'email',
    'inp-aanvrager-tel', 'inp-aanvrager-telefoon', 'telefoon',
    'inp-aanvrager-werkgever',
    'inp-betrokkene-naam',
    'inp-betrokkene-email',
    'inp-betrokkene-tel',
    'inp-geboortedatum',
    'inp-eerste-ziektedag',
    'inp-functienaam',
    'inp-betrokkene-werkgever',
    'inp-contracturen',
    'dienst', 'type', 'inp-dienst',
    'wet', 'inp-wet',
    'inp-aanvrager-opmerkingen',
    'inp-fact-email',
    'inp-fact-tav',
    'inp-fact-kostenplaats',
    'inp-cp-naam',
    'inp-cp-email',
    'inp-cp-tel',
    'inp-ba-naam',
    'inp-ba-email',
    'inp-ba-tel',
    'inp-adres',
    'vorm', 'inp-vorm',
    'grootte', 'inp-grootte',
    'spoor2', 'chk-spoor2',
    'bron', 'aanvraagtype',
    'form_ts', 'website',
]);

function isTestRuntime() {
    return process.env.NODE_ENV === 'test' || Boolean(process.env.NODE_TEST_CONTEXT);
}

function timeoutMs() {
    const n = parseInt(process.env.AIRTABLE_TIMEOUT_MS, 10);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_MS;
}

function token() {
    return String(process.env.AIRTABLE_API_TOKEN || '').trim();
}

function baseId() {
    return String(process.env.AIRTABLE_BASE_ID || DEFAULT_BASE_ID).trim() || DEFAULT_BASE_ID;
}

function aanmeldingenTableId() {
    return String(process.env.AIRTABLE_AANMELDINGEN_TABLE_ID || DEFAULT_AANMELDINGEN_TABLE_ID).trim()
        || DEFAULT_AANMELDINGEN_TABLE_ID;
}

function leadsTableId() {
    return String(process.env.AIRTABLE_LEADS_TABLE_ID || '').trim();
}

function filled(value) {
    if (value === undefined || value === null || value === false) return false;
    if (typeof value === 'string' && !value.trim()) return false;
    return true;
}

function asText(value) {
    if (!filled(value)) return '';
    if (typeof value === 'boolean') return value ? 'Ja' : '';
    return String(value).trim();
}

function asDate(value) {
    const text = asText(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    return '';
}

function asEmail(value) {
    const text = asText(value);
    return isValidEmail(text) ? text : '';
}

function put(fields, name, value) {
    if (!filled(value)) return;
    fields[name] = typeof value === 'string' ? value.trim() : value;
}

function prijsindicatie(grootte, vorm, dienst) {
    const basis = PRICE_TIERS[grootte] || PRICE_TIERS['mkb-klein'];
    const fysiek = vorm === 'Fysiek' ? 225 : 0;
    const spoed = dienst === 'Spoedonderzoek' ? 195 : 0;
    const totaal = basis + fysiek + spoed;
    return '€ ' + totaal.toLocaleString('nl-NL') + ' excl. btw';
}

function leftoverAanmeldLines(raw) {
    const lines = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return lines;
    for (const [key, val] of Object.entries(raw)) {
        if (AANMELD_MAPPED_KEYS.has(key)) continue;
        if (/(^|-)(website|url|honeypot|_hp)$/i.test(key)) continue;
        if (key === 'form_ts') continue;
        if (key.startsWith('of-doc-') || key.startsWith('file-')) continue;
        if (!filled(val)) continue;
        const text = asText(val);
        if (!text) continue;
        lines.push(key + ': ' + text);
    }
    return lines;
}

function mapAanmeldingFields(lead, rawFields) {
    const raw = (rawFields && typeof rawFields === 'object' && !Array.isArray(rawFields)) ? rawFields : {};
    const src = lead || {};
    const fields = {};

    put(fields, 'Naam opdrachtgever', firstString(raw, ['inp-aanvrager-naam', 'naam']) || src.naam);
    put(fields, 'Email opdrachtgever', asEmail(firstString(raw, ['inp-aanvrager-email', 'email']) || src.email));
    put(fields, 'Telefoonnummer opdrachtgever', firstString(raw, ['inp-aanvrager-tel', 'inp-aanvrager-telefoon', 'telefoon']) || src.telefoon);
    put(fields, 'Werkgever opdrachtgever', firstString(raw, ['inp-aanvrager-werkgever']));
    put(fields, 'Naam betrokkene', firstString(raw, ['inp-betrokkene-naam']));
    put(fields, 'Email betrokkene', asEmail(firstString(raw, ['inp-betrokkene-email'])));
    put(fields, 'Telefoon betrokkene', firstString(raw, ['inp-betrokkene-tel']));
    put(fields, 'Geboortedatum betrokkene', asDate(firstString(raw, ['inp-geboortedatum'])));
    put(fields, 'Eerste ziektedag betrokkene', asDate(firstString(raw, ['inp-eerste-ziektedag'])));
    put(fields, 'Functienaam van betrokkene', firstString(raw, ['inp-functienaam']));
    put(fields, 'Werkgever betrokkene', firstString(raw, ['inp-betrokkene-werkgever']));
    put(fields, 'Contracturen betrokkene', firstString(raw, ['inp-contracturen']));

    const dienst = src.dienst || firstString(raw, ['dienst', 'type', 'inp-dienst']);
    put(fields, 'Type onderzoek', TYPE_ONDERZOEK_MAP[dienst] || '');
    const wet = src.wet || firstString(raw, ['wet', 'inp-wet']);
    put(fields, 'Om welke wet gaat het?', WET_MAP[wet] || '');

    put(fields, 'Opmerkingen opdrachtgever', firstString(raw, ['inp-aanvrager-opmerkingen']));
    put(fields, 'Email factuur', asEmail(firstString(raw, ['inp-fact-email'])));
    put(fields, 'Factuur ter attentie van', firstString(raw, ['inp-fact-tav']));
    put(fields, 'Kostenplaats en overige informatie', firstString(raw, ['inp-fact-kostenplaats']));
    put(fields, 'Naam contactpersoon', firstString(raw, ['inp-cp-naam']));
    put(fields, 'Email contactpersoon', asEmail(firstString(raw, ['inp-cp-email'])));
    put(fields, 'Telefoonnummer contactpersoon', firstString(raw, ['inp-cp-tel']));
    put(fields, 'Naam bedrijfsarts', firstString(raw, ['inp-ba-naam']));
    put(fields, 'Email bedrijfsarts', asEmail(firstString(raw, ['inp-ba-email'])));
    put(fields, 'Telefoonnummer bedrijfsarts', firstString(raw, ['inp-ba-tel']));
    put(fields, 'Woonplaats en postcode betrokkene', firstString(raw, ['inp-adres']));
    put(fields, 'Vraag aan de arbeidsdeskundige', firstString(raw, ['inp-vraag', 'vraag']));

    const vorm = src.vorm || firstString(raw, ['vorm', 'inp-vorm']);
    const grootte = src.grootte || firstString(raw, ['grootte', 'inp-grootte']);
    const crm = ['Bron: ' + BRON, 'Type aanvraag: Aanmelding'];
    if (dienst) crm.push('Dienst (formulier): ' + dienst);
    if (wet) crm.push('Wet (formulier): ' + wet);
    if (vorm) crm.push('Onderzoeksvorm: ' + vorm);
    if (grootte) crm.push('Bedrijfsgrootte: ' + (GROOTTE_LABELS[grootte] || grootte));
    if (grootte || vorm || dienst) crm.push('Prijsindicatie: ' + prijsindicatie(grootte, vorm, dienst));
    crm.push('Spoor 2: ' + (src.spoor2 ? 'Ja' : 'Nee'));
    crm.push(...leftoverAanmeldLines(raw));
    put(fields, 'CRM Backoffice', crm.join('\n'));

    return fields;
}

function typeAanvraagFor(kind, lead) {
    if (kind === 'offerte-pdf') return 'Offerte PDF';
    if (kind === 'checklist') return 'Checklist';
    if (kind === 'bel-me-terug') return 'Bel-me-terug';
    if (kind === 'ad-advies-generator' || kind === 'ad-advies') return 'AD-advies';
    if (kind === 'chat') return 'Chatlead';
    if (kind === 'offerte' && lead && lead.bron === 'chat') return 'Chatlead';
    return 'Offerte';
}

function detailLines(kind, lead, rawFields) {
    const raw = (rawFields && typeof rawFields === 'object' && !Array.isArray(rawFields)) ? rawFields : {};
    const src = lead || {};
    const lines = [];
    const add = (label, value) => {
        const text = asText(value);
        if (text) lines.push(label + ': ' + text);
    };

    add('Bron intern', src.bron || raw.bron);
    add('Bedrijfsgrootte', GROOTTE_LABELS[src.grootte] || src.grootte);
    add('Onderzoeksvorm', src.vorm);
    add('Omschrijving', src.omschrijving);
    add('Moment', src.moment);
    add('Functie', src.functie);
    add('Taakomschrijving', src.taken);
    add('Functionele beperkingen', src.beperkingen);
    add('FML-rubrieken', src.rubriekenTekst);
    add('Eerste ziektedag', src.eersteZiektedagNl || src.eersteZiektedag);
    add('Verzuimduur', src.verzuimduur);
    if (src.werkpercentage != null && src.werkpercentage !== '') add('Werkpercentage', src.werkpercentage);
    add('Duurzaamheid', src.duurzaamheid);
    add('Soort vraag', raw.soort);
    add('Verzuimweek', raw.verzuimweek);
    add('Medewerkers', raw.medewerkers);
    add('Berichten bezoeker', raw.berichten);

    const skip = new Set([
        'naam', 'of-naam', 'email', 'of-email', 'telefoon', 'of-telefoon',
        'bedrijf', 'of-bedrijf', 'dienst', 'of-dienst', 'bron', 'aanvraagtype',
        'grootte', 'of-grootte', 'vorm', 'of-vorm', 'omschrijving', 'of-omschrijving',
        'cl-naam', 'cl-email', 'cl-telefoon',
        'bt-naam', 'bt-telefoon', 'bt-email', 'bt-moment', 'moment',
        'form_ts', 'website', 'pagina', 'page',
        'soort', 'verzuimweek', 'medewerkers', 'berichten',
        'avg', 'ad-email', 'ad-telefoon', 'ad-naam',
    ]);
    for (const [key, val] of Object.entries(raw)) {
        if (skip.has(key)) continue;
        if (/(^|-)(website|url|honeypot|_hp)$/i.test(key)) continue;
        if (key.startsWith('of-doc-')) continue;
        if (!filled(val)) continue;
        add(key, val);
    }
    if (kind === 'offerte-pdf' && (src.grootte || src.vorm)) {
        add('Prijsindicatie', prijsindicatie(src.grootte, src.vorm, src.dienst));
    }
    return lines;
}

function mapLeadFields({ kind, lead, rawFields }) {
    const src = lead || {};
    const raw = (rawFields && typeof rawFields === 'object' && !Array.isArray(rawFields)) ? rawFields : {};
    const fields = {};
    put(fields, 'Bron', BRON);
    put(fields, 'Type aanvraag', typeAanvraagFor(kind, src));
    put(fields, 'Dienst', src.dienst);
    put(fields, 'Naam', src.naam);
    put(fields, 'Bedrijf', src.bedrijf);
    put(fields, 'E-mail', asEmail(src.email));
    put(fields, 'Telefoon', src.telefoon);
    put(fields, 'Pagina', src.pagina || firstString(raw, ['pagina', 'page']));
    const details = detailLines(kind, src, raw);
    if (details.length) put(fields, 'Details', details.join('\n'));
    put(fields, 'Ingediend op', new Date().toISOString());
    return fields;
}

function tableIdForKind(kind) {
    if (kind === 'aanmelden') return aanmeldingenTableId();
    return leadsTableId();
}

function canSync(kind) {
    if (!token()) return false;
    if (isTestRuntime() && process.env.AIRTABLE_TEST_WRITE !== '1') return false;
    const tableId = tableIdForKind(kind);
    return Boolean(tableId);
}

function anonymousErrorCode(payload) {
    if (!payload || typeof payload !== 'object') return '';
    const err = payload.error;
    const type = err && typeof err === 'object' ? err.type : (typeof err === 'string' ? err : '');
    if (typeof type === 'string' && /^[A-Z0-9_]{2,80}$/.test(type)) return type;
    return '';
}

async function createRecord({ tableId, fields, fetchImpl } = {}) {
    const apiToken = token();
    if (!apiToken || !tableId) return { skipped: true };
    const doFetch = fetchImpl || globalThis.fetch;
    const url = AIRTABLE_API_ROOT + '/' + encodeURIComponent(baseId()) + '/' + encodeURIComponent(tableId);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs());
    try {
        const res = await doFetch(url, {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + apiToken,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ fields: fields || {}, typecast: true }),
            signal: ctrl.signal,
        });
        if (!res || !res.ok) {
            let code = '';
            try {
                const json = res && typeof res.json === 'function' ? await res.json() : null;
                code = anonymousErrorCode(json);
            } catch (e) { code = ''; }
            console.error('[airtable] schrijven mislukt, status', res && res.status ? res.status : 'onbekend', code);
            return { ok: false, status: res && res.status };
        }
        return { ok: true, status: res.status };
    } catch (err) {
        const aborted = err && (err.name === 'AbortError' || err.code === 'ABORT_ERR');
        console.error(aborted ? '[airtable] timeout' : '[airtable] verzoek mislukt');
        return { ok: false, timeout: aborted };
    } finally {
        clearTimeout(timer);
    }
}

async function syncDeliveredLead({ kind, lead, rawFields, fetchImpl } = {}) {
    try {
        if (!canSync(kind)) return { skipped: true };
        const tableId = tableIdForKind(kind);
        const fields = kind === 'aanmelden'
            ? mapAanmeldingFields(lead, rawFields)
            : mapLeadFields({ kind, lead, rawFields });
        return await createRecord({ tableId, fields, fetchImpl });
    } catch (err) {
        console.error('[airtable] sync mislukt');
        return { ok: false };
    }
}

module.exports = {
    DEFAULT_BASE_ID,
    DEFAULT_AANMELDINGEN_TABLE_ID,
    AIRTABLE_API_ROOT,
    mapAanmeldingFields,
    mapLeadFields,
    createRecord,
    syncDeliveredLead,
    canSync,
    typeAanvraagFor,
};
