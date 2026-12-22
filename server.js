// server.js — arbeidsdeskundig.com
// Dunne Express-laag rond de bestaande single-file frontend (public/index.html).
// Doel: elke pagina/artikel krijgt een eigen, echte URL met eigen <title>, meta
// description, canonical en (voor artikelen) Article-structured-data, zodat
// Google en LLM-crawlers elke pagina los kunnen indexeren — in plaats van alles
// onder één URL (zoals het geval was toen dit alleen een los HTML-bestand was).

const express = require('express');
const compression = require('compression');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const {
    isTestLead,
    leadDedupeKey,
    notifyIsSafe,
    validateOfferteLead,
    validateAanmeldLead,
    validateChecklistLead,
    validateBelMeTerugLead,
} = require('./lead-validation');
const formSpam = require('./form-spam');
const { createChat } = require('./chat');
const advies = require('./ad-advies');
const vgl = require('./vergelijkingstool');

const app = express();

// Vangnet: een onverwachte fout ergens in het proces mag de server nooit
// stilzwijgend laten crashen (dat zou lopende verzoeken afbreken met een
// leeg/ongeldig antwoord — precies het "unexpected end of JSON input"-symptoom).
process.on('uncaughtException', (err) => {
    console.error('[proces] Onverwachte fout (proces blijft draaien):', err);
});
process.on('unhandledRejection', (err) => {
    console.error('[proces] Onverwachte afgewezen promise (proces blijft draaien):', err);
});
const PORT = process.env.PORT || 3000;
// Altijd zonder trailing slash, zodat sitemap/canonicals nooit // in de URL krijgen
// als BASE_URL in Railway per ongeluk mét slash is gezet.
const BASE_URL = (process.env.BASE_URL || 'https://www.arbeidsdeskundig.com').replace(/\/$/, '');

const INDEX_HTML = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');

// Persoonlijke foto voor het bedankblok onderaan de offerte-PDF. Optioneel: als
// het bestand ontbreekt (bijv. nog niet geüpload), slaat de PDF dit blok gewoon over.
let PERSONAL_PHOTO = null;
try {
    PERSONAL_PHOTO = fs.readFileSync(path.join(__dirname, 'assets', 'niels-foto.png'));
} catch (e) {
    console.log('[Offerte-PDF] Geen persoonlijke foto gevonden op assets/niels-foto.png — sectie wordt overgeslagen.');
}

let MATCHVERMOGEN_LOGO = null;
let MATCHVERMOGEN_LOGO_RATIO = 1434 / 383;
try {
    MATCHVERMOGEN_LOGO = fs.readFileSync(path.join(__dirname, 'assets', 'matchvermogen-logo.png'));
} catch (e) {
    console.log('[Offerte-PDF] Geen Matchvermogen-logo gevonden op assets/matchvermogen-logo.png — tekstversie wordt gebruikt.');
}

// Artikel-metadata (slug, titel, meta description, tag) wordt bij het opstarten
// rechtstreeks uit de `posts`-array in public/index.html gehaald — dat is de
// enige bron van waarheid. Geen los posts.json-bestand meer om synchroon te
// houden: pas je een artikel aan in index.html, dan klopt de routing vanzelf.
function extractPosts(html) {
    try {
        const start = html.indexOf('const posts = [');
        if (start === -1) {
            console.error('[seo] Geen `const posts = [` gevonden in index.html — kennisbank-URLs ontbreken in sitemap.');
            return [];
        }
        const end = html.indexOf('\n  ];', start);
        const block = end === -1 ? html.slice(start) : html.slice(start, end);
        const lines = block.match(/\{ tag:.*? \},?/gs) || [];
        const field = (name, line) => {
            const m = line.match(new RegExp(name + ':"((?:[^"\\\\]|\\\\.)*)"'));
            return m ? m[1].replace(/\\"/g, '"') : null;
        };
        const extractBracketArray = (key, line) => {
            const needle = key + ':[';
            const idx = line.indexOf(needle);
            if (idx === -1) return null;
            // Balanced-bracket scan vanaf 'key:' tot de bijbehorende sluit-bracket.
            let depth = 0, i = idx + key.length, startIdx = -1;
            for (; i < line.length; i++) {
                if (line[i] === '[') { if (depth === 0) startIdx = i; depth++; }
                else if (line[i] === ']') { depth--; if (depth === 0) { i++; break; } }
            }
            const raw = line.slice(startIdx, i);
            try { return JSON.parse(raw); } catch (e) { return null; }
        };
        return lines
            .map((line) => ({
                slug: field('slug', line),
                title: field('title', line),
                seoTitle: field('seoTitle', line),
                meta: field('meta', line),
                tag: field('tag', line),
                read: field('read', line),
                datePublished: field('datePublished', line),
                dateModified: field('dateModified', line),
                author: field('author', line),
                kernpunten: extractBracketArray('kernpunten', line),
                faq: extractBracketArray('faq', line),
            }))
            .filter((p) => p.slug);
    } catch (err) {
        console.error('[seo] Posts uit index.html lezen mislukt — sitemap valt terug op statische pagina\'s:', err);
        return [];
    }
}

const posts = extractPosts(INDEX_HTML);

// Eén datamap voor Article-JSON-LD, de zichtbare wijzigingsdatum en sitemap-lastmod.
// Geen deploydatum: zie data/page-dates.json voor de methode.
const PAGE_DATES = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'page-dates.json'), 'utf8'));
const VGL_DATA = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'vergelijkingstool.json'), 'utf8'));
let vglLeukPromise = null;
function vglLeukStatus() {
    if (!vglLeukPromise) {
        vglLeukPromise = vgl.bronBereikbaar(vgl.leukUrl(VGL_DATA)).then((ok) => {
            console.log('[vergelijkingstool] Leuk-bron', ok ? 'bereikbaar' : 'niet bereikbaar');
            return ok;
        });
    }
    return vglLeukPromise;
}
for (const post of posts) {
    const row = PAGE_DATES.kennisbank && PAGE_DATES.kennisbank[post.slug];
    if (!row || !row.datePublished || !row.dateModified) {
        console.error('[seo] Datum ontbreekt voor kennisbank/' + post.slug);
        continue;
    }
    post.datePublished = row.datePublished;
    post.dateModified = row.dateModified;
}

// Artikelteksten (template literals in `articleContent`) — nodig om kennisbank-
// URL's zonder JavaScript al unieke, crawlbare content te geven. Zonder dit
// ziet Google op elke artikel-URL dezelfde homepage (view-home is standaard
// `active`, `#artikel-body` is leeg) en classificeert dat als soft-404.
function extractArticleBodies(html) {
    const startMarker = 'const articleContent = {';
    const start = html.indexOf(startMarker);
    if (start === -1) return {};
    const end = html.indexOf('\n  const kGrid = ', start);
    if (end === -1) return {};
    const block = html.slice(start + startMarker.length, end);
    const bodies = {};
    const re = /(?:^|\n)(?:"([^"]+)"|([A-Za-z0-9_]+))\s*:\s*`([\s\S]*?)`\s*,?/g;
    let m;
    while ((m = re.exec(block))) {
        bodies[m[1] || m[2]] = m[3];
    }
    return bodies;
}

const articleBodies = extractArticleBodies(INDEX_HTML);

// Oude of verkeerd geschreven slugs die Google nog crawlt → huidige artikel.
// Alleen permanente 301's naar een live equivalent; geen nieuwe pagina's.
const KENNISBANK_SLUG_REDIRECTS = {
    'mediations-arbeidsconflict': 'mediation-arbeidsconflict',
    'second-opinion': 'second-opinion-arbeidsdeskundige',
    // Hybride pagina (title/H1 over WGA en IVA). De loonsanctie-uitleg staat op de dossierpagina.
    'loonsanctie': 'loonsanctie-voorkomen-dossierfouten',
    // Korte slug van de eerstejaarsevaluatie. De uitleg staat op de doelpagina.
    'jaarsevaluatie': 'eerstejaarsevaluatie-arbeidsdeskundige',
};

// personaData is pure JSON. Haakjes binnen strings (een linkmarkering of een
// FAQ) tellen niet mee, anders kapt de sitemap de array te vroeg af.
function extractJsonArray(html, marker) {
    const start = html.indexOf(marker);
    if (start === -1) return null;
    const jsonStart = html.indexOf('[', start);
    if (jsonStart === -1) return null;
    let depth = 0;
    let inStr = false;
    let escape = false;
    for (let i = jsonStart; i < html.length; i++) {
        const c = html[i];
        if (inStr) {
            if (escape) { escape = false; continue; }
            if (c === '\\') { escape = true; continue; }
            if (c === '"') inStr = false;
            continue;
        }
        if (c === '"') { inStr = true; continue; }
        if (c === '[') depth++;
        else if (c === ']') {
            depth--;
            if (depth === 0) return html.slice(jsonStart, i + 1);
        }
    }
    return null;
}

function extractPersonas(html) {
    try {
        const json = extractJsonArray(html, 'const personaData = ');
        if (!json) {
            console.error('[seo] Geen `const personaData` gevonden in index.html — /voor/-URLs ontbreken in sitemap.');
            return [];
        }
        const parsed = JSON.parse(json);
        return Array.isArray(parsed) ? parsed.filter((p) => p && p.slug) : [];
    } catch (e) {
        console.error('[seo] Personas uit index.html lezen mislukt — sitemap slaat /voor/-URLs over:', e);
        return [];
    }
}

const personas = extractPersonas(INDEX_HTML);

// Zichtbare FAQ's van /veelgestelde-vragen (bron: `const faqs` in index.html).
// Alleen Q+A — slugs/CTA's zijn client-only. Gebruikt voor JSON-LD én SSR-hydratie
// zodat Google de vragen ziet zonder JavaScript.
function extractSiteFaqs(html) {
    try {
        const start = html.indexOf('  const faqs = [');
        if (start === -1) return [];
        const end = html.indexOf('\n  ];', start);
        const block = end === -1 ? html.slice(start) : html.slice(start, end);
        const items = [];
        const re = /\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"(?:,\s*"(\/[^"]*)")?/g;
        let m;
        while ((m = re.exec(block))) {
            items.push([
                m[1].replace(/\\"/g, '"'),
                m[2].replace(/\\"/g, '"'),
                m[3] || null,
            ]);
        }
        return items;
    } catch (err) {
        console.error('[seo] Site-FAQ uit index.html lezen mislukt:', err);
        return [];
    }
}

const siteFaqs = extractSiteFaqs(INDEX_HTML);

// Twee vragen die daadwerkelijk in de homepage-HTML staan (niet de volledige FAQ).
const HOME_VISIBLE_FAQ = [
    ['Wat kost een arbeidsdeskundig onderzoek?', 'Vanaf €1.095,- exclusief btw. MKB klein (minder dan 25 medewerkers) €1.095. MKB groot, tussenpersoon of arbodienst €1.195. Vaste samenwerkingspartners, pilot, bulk of een stichting met meer dan 50 medewerkers: tot 8% korting. Onderzoek op locatie +€225. Spoed of tolk +€195. Zie de volledige FAQ voor alle tarieven.'],
    ['Kan het onderzoek ook fysiek?', 'Ja. Online is het snelst en standaard inbegrepen, maar een bezoek op locatie is altijd bespreekbaar, bijvoorbeeld als een werkplekonderzoek meerwaarde heeft.'],
];

console.log(`[seo] ${posts.length} kennisbank-artikelen, ${personas.length} doelgroep-pagina's en ${siteFaqs.length} FAQ-vragen geladen`);
const TITLE_SUFFIX = ' | Arbeidsdeskundig.com';
const DEFAULT_TITLE = 'Arbeidsdeskundig onderzoek online' + TITLE_SUFFIX;
const DEFAULT_DESC = 'Arbeidsdeskundig onderzoek vanaf €1.095,- excl. btw. MKB klein (minder dan 25 medewerkers) €1.095, MKB groot, tussenpersoon of arbodienst €1.195. Online of fysiek, door heel Nederland. Specialist in WGA, Ziektewet en Wet Poortwachter.';

// Fallback als een pagina nog geen seoTitle heeft. Bestaande seoTitle-waarden
// (al met het juiste achtervoegsel) gaan hier niet doorheen.
function formatPageTitle(raw) {
    let t = String(raw || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/\s*\|\s*Arbeidsdeskundig\.com\s*$/i, '');
    t = t.replace(/\s*[—–-]\s*arbeidsdeskundig\.com\s*$/i, '');
    t = t.replace(/\s*[—–]\s*/g, ', ');
    t = t.replace(/\s{2,}/g, ' ').trim();
    const max = 65 - TITLE_SUFFIX.length;
    if (t.length > max) {
        let cut = t.slice(0, max);
        const sp = cut.lastIndexOf(' ');
        if (sp >= 18) cut = cut.slice(0, sp);
        t = cut.replace(/[\s,:?.()\-]+$/g, '').trim();
    }
    if (!t) t = 'Arbeidsdeskundig onderzoek';
    return t + TITLE_SUFFIX;
}

function pageTitle(seoTitle, fallback) {
    if (seoTitle && !/[—–]/.test(seoTitle) && seoTitle.endsWith(TITLE_SUFFIX)) return seoTitle;
    return formatPageTitle(seoTitle || fallback);
}

app.use(compression());
app.disable('x-powered-by');
// Security headers op elke response. CSP is bewust report-only: de single-file
// frontend leunt op inline <script>, style="" en onclick, Google Fonts,
// Calendly, en (pas na cookietoestemming) GA4/gtag plus de Meta Pixel.
// Report-only meldt afwijkingen zonder iets te blokkeren, zodat de chat
// (/api/chat), formulieren, og:image en sitemap niet stuk gaan. Een
// afdwingende CSP hoort pas na een refactor naar externe .js/.css.
// Navigatie (wa.me, Calendly, matchvermogen.nl) valt niet onder deze CSP:
// er is geen navigate-to, dus gewone links blijven werken.
// CORP blijft cross-origin. Helmet's default same-origin laat browsers en
// sommige SEO-tools de sitemap en OG-beelden als geblokkeerde cross-origin
// resource zien — vaak gemeld als HTTP 500 of "couldn't fetch sitemap",
// terwijl curl wél 200 ziet.
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';
app.use(helmet({
    contentSecurityPolicy: {
        reportOnly: true,
        useDefaults: true,
        directives: {
            'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
            'frame-ancestors': ["'self'"],
            'frame-src': ["'self'", 'https://calendly.com', 'https://assets.calendly.com'],
            'img-src': [
                "'self'",
                'data:',
                'https://matchvermogen.nl',
                'https://*.google-analytics.com',
                'https://*.googletagmanager.com',
                'https://www.facebook.com',
            ],
            'script-src': [
                "'self'",
                "'unsafe-inline'",
                'https://*.googletagmanager.com',
                'https://*.google-analytics.com',
                'https://connect.facebook.net',
                'https://assets.calendly.com',
            ],
            // onclick="..." valt onder script-src-attr, niet onder script-src.
            // Helmet's default is 'none'; dat zou elk inline handler rapporteren.
            'script-src-attr': ["'unsafe-inline'"],
            'style-src': [
                "'self'",
                "'unsafe-inline'",
                'https://fonts.googleapis.com',
                'https://assets.calendly.com',
            ],
            'connect-src': [
                "'self'",
                'https://*.google-analytics.com',
                'https://*.analytics.google.com',
                'https://analytics.google.com',
                'https://*.googletagmanager.com',
                'https://www.facebook.com',
                'https://connect.facebook.net',
                'https://calendly.com',
                'https://assets.calendly.com',
                'https://fonts.googleapis.com',
                'https://fonts.gstatic.com',
            ],
        },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: false,
    },
    xContentTypeOptions: true,
    xFrameOptions: { action: 'sameorigin' },
}));
app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
    next();
});
app.use(express.json({ limit: '200kb' }));

// Preview-omgevingen (bijv. de chatbot-preview op *.up.railway.app) mogen niet
// in Google komen: NOINDEX=true zet op elke response X-Robots-Tag: noindex.
// Productie zet deze variabele niet, dan verandert er niets.
app.use((req, res, next) => {
    if (String(process.env.NOINDEX || '').toLowerCase() === 'true') res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
});

// SEO: forceer één canonieke versie van de site. Zonder dit ziet Google
// arbeidsdeskundig.com én www.arbeidsdeskundig.com als twee aparte URL's met
// identieke content — met een 301 (permanente redirect) wordt overal
// eenduidig de www-versie de "echte" URL, in lijn met BASE_URL hieronder.
//
// BELANGRIJK: /api/-aanroepen slaan we hier bewust over. Een 301 op een POST
// laat de browser het verzoek herhalen als GET, zonder de meegestuurde data —
// daarmee zou elk formulier (offerte, aanmelden, checklist) stuklopen zodra
// iemand de site via het kale domein had geopend. Er is voor API-aanroepen
// ook geen SEO-reden om te redirecten; Google indexeert die toch niet.
app.use((req, res, next) => {
    if (req.hostname === 'arbeidsdeskundig.com' && !req.path.startsWith('/api/')) {
        return res.redirect(301, `https://www.arbeidsdeskundig.com${req.originalUrl}`);
    }
    next();
});

// Teamfoto's staan in de repo-map assets/ (niet in public/). Die map op /assets/
// serveren, mét het juiste content-type via de bestandsextensie. De hoofd-HTML
// zelf wordt NIET via express.static geserveerd, want die krijgt per route
// aangepaste <head>-tags — zie renderPage() hieronder. Onbekende paden vallen
// door naar de normale routes (sitemap, llms.txt, robots, API, SPA-404).
//
// LET OP: door 'immutable' hieronder cachen browsers deze bestanden tot 30
// dagen zonder ooit opnieuw te controleren. Vervang je een bestaand bestand in
// assets/ door een nieuwe versie (bijv. een andere teamfoto), dan blijft
// een browser die de oude versie al eerder heeft opgehaald gewoon de oude
// versie tonen. Voeg in dat geval altijd een cache-bust toe aan de verwijzing,
// bijvoorbeeld `/assets/niels-foto.png?v=2` -> `?v=3` bij de volgende wijziging.
const ASSETS_DIR = path.join(__dirname, 'assets');
for (const post of posts) {
    const ogFile = path.join(ASSETS_DIR, 'og', post.slug + '.png');
    if (!fs.existsSync(ogFile)) {
        console.warn('[seo] Geen featured image voor kennisbankartikel ' + post.slug + ' (' + ogFile + ')');
    }
}
app.use('/assets', express.static(ASSETS_DIR, {
    maxAge: '30d',
    immutable: true,
    fallthrough: true,
}));

// Featured image van /arbeidsdeskundige-met-tolk. Alleen deze map, niet de
// hele public/-tree: index.html krijgt per route een eigen <head>.
app.use('/images', express.static(path.join(__dirname, 'public', 'images'), {
    maxAge: '30d',
    immutable: true,
    fallthrough: true,
}));

// Zelfde SVG als de inline favicon: navy #12203A vierkant, gouden #D8A03D "A".
app.get('/logo.svg', (req, res) => {
    res.set({
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=2592000',
    });
    res.sendFile(path.join(__dirname, 'public', 'logo.svg'));
});

// ---------------------------------------------------------------------------
// Helper: render de basis-HTML met per-pagina title/meta/canonical/JSON-LD en
// een geïnjecteerde __ROUTE__ zodat de client-JS meteen de juiste view toont
// (geen flits van de homepage, en werkend zonder JavaScript-afhankelijke SPA-router).
// ---------------------------------------------------------------------------
function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
}

// CSS-only hiding (`.view{display:none}`) leaves every SPA view — and every
// competing <h1> — in the HTML as if it were still part of the document.
// Googlebot then sees ~14 headings on kennisbank/offerte/aanmelden URLs and
// can treat that as a thin/soft-404 homepage clone. The HTML `hidden`
// attribute is a stronger "not in this document" signal; keep it mutually
// exclusive with `.active` so `.view.active{display:block}` still wins.
// enforceSingleH1() demotes every other heading so the response has one <h1>.
function activateView(html, view) {
    const activeId = (!view || view === 'home') ? 'view-home' : 'view-' + view;
    html = html.replace(
        /<div class="view(?: active)?" id="(view-[^"]+)"(?: hidden)?>/g,
        (_, id) => (id === activeId
            ? `<div class="view active" id="${id}">`
            : `<div class="view" id="${id}" hidden>`)
    );
    if (view === 'offerte' || view === 'aanmelden') {
        html = html.replace('<body>', `<body class="conv-page conv-${view}">`);
    } else if (view === 'calculator') {
        html = html.replace('<body>', '<body class="view-calculator">');
    } else if (view === 'vergelijken') {
        html = html.replace('<body>', '<body class="view-vergelijken">');
    }
    return html;
}

// Google indexeert verborgen SPA-views alsnog mee. Elke URL houdt daarom alleen
// de eigen view. view-fysiek-tarief heeft geen route; de knop staat op de offertepagina.
function viewIdsToKeep(view) {
    const activeId = (!view || view === 'home') ? 'view-home' : 'view-' + view;
    const keep = new Set([activeId]);
    if (view === 'offerte') keep.add('view-fysiek-tarief');
    return keep;
}

function stripInactiveViews(html, view) {
    const keep = viewIdsToKeep(view);
    const re = /<div class="view(?: active)?" id="(view-[^"]+)"(?: hidden)?>/g;
    const ranges = [];
    let m;
    while ((m = re.exec(html))) {
        if (keep.has(m[1])) continue;
        const block = extractBalancedDiv(html, m.index);
        if (!block) continue;
        ranges.push([m.index, block.end]);
        re.lastIndex = block.end;
    }
    let out = html;
    for (let i = ranges.length - 1; i >= 0; i--) {
        out = out.slice(0, ranges[i][0]) + out.slice(ranges[i][1]);
    }
    return out;
}

// Kosten- en goedkoopste-pagina: de samenvatting hoort direct bij de H1,
// vóór de site-brede views. Andere artikelen blijven in de bestaande volgorde.
const COST_LEAD_SLUGS = new Set([
    'kosten-arbeidsdeskundig-onderzoek',
    'goedkoopste-arbeidsdeskundig-onderzoek',
]);

const DUTCH_MONTHS = [
    'januari', 'februari', 'maart', 'april', 'mei', 'juni',
    'juli', 'augustus', 'september', 'oktober', 'november', 'december',
];

function dutchLongDate(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!match) return '';
    const month = DUTCH_MONTHS[Number(match[2]) - 1];
    if (!month) return '';
    return `${Number(match[3])} ${month} ${match[1]}`;
}

// Sluitende </div> bij een openings-<div>, inclusief geneste divs in de FAQ.
function extractBalancedDiv(html, start) {
    const re = /<div\b[^>]*>|<\/div>/g;
    re.lastIndex = start;
    let depth = 0;
    let m;
    while ((m = re.exec(html))) {
        if (m.index < start) continue;
        if (m[0].startsWith('</')) depth--;
        else depth++;
        if (depth === 0) return { end: re.lastIndex, html: html.slice(start, re.lastIndex) };
    }
    return null;
}

function placeInHetKortAfterH1(html) {
    const idAt = html.indexOf('id="artikel-kernpunten-wrap"');
    if (idAt === -1) return html;
    const start = html.lastIndexOf('<div', idAt);
    if (start === -1) return html;
    const block = extractBalancedDiv(html, start);
    if (!block || /class="card hidden"/.test(block.html)) return html;
    const without = html.slice(0, start) + html.slice(block.end);
    const titleAt = without.indexOf('id="artikel-titel"');
    if (titleAt === -1) return html;
    const h1End = without.indexOf('</h1>', titleAt);
    if (h1End === -1) return html;
    const insertAt = h1End + '</h1>'.length;
    return without.slice(0, insertAt) + '\n' + block.html + '\n' + without.slice(insertAt);
}

const TARIFF_TABLE_2026 = `<table id="tarieven-2027">
<caption>Tarieven 2027</caption>
<thead>
<tr><th scope="col">Onderdeel</th><th scope="col">Tarief excl. btw</th></tr>
</thead>
<tbody>
<tr><th scope="row">Vanaf</th><td>€1.095</td></tr>
<tr><th scope="row">MKB klein, minder dan 25 medewerkers</th><td>€1.095</td></tr>
<tr><th scope="row">MKB groot, tussenpersoon of arbodienst</th><td>€1.195</td></tr>
<tr><th scope="row">Vaste samenwerkingspartners, pilot, bulk of stichting met meer dan 50 medewerkers</th><td>tot 8% korting</td></tr>
<tr><th scope="row">Onderzoek op locatie</th><td>+€225</td></tr>
<tr><th scope="row">Spoed of tolk</th><td>+€195</td></tr>
</tbody>
</table>`;

function insertTariffTableAfterH1(html) {
    const titleAt = html.indexOf('id="artikel-titel"');
    if (titleAt === -1) return html;
    const h1End = html.indexOf('</h1>', titleAt);
    if (h1End === -1) return html;
    const insertAt = h1End + '</h1>'.length;
    return html.slice(0, insertAt) + '\n' + TARIFF_TABLE_2026 + '\n' + html.slice(insertAt);
}

function hoistArtikelView(html) {
    const idAt = html.indexOf('id="view-artikel"');
    if (idAt === -1) return html;
    const start = html.lastIndexOf('<div', idAt);
    if (start === -1) return html;
    const block = extractBalancedDiv(html, start);
    if (!block) return html;
    const without = html.slice(0, start) + html.slice(block.end);
    const headerEnd = without.indexOf('</header>');
    if (headerEnd === -1) return html;
    const insertAt = headerEnd + '</header>'.length;
    return without.slice(0, insertAt) + '\n' + block.html + '\n' + without.slice(insertAt);
}

function hydrateArtikelView(html, post, body) {
    if (!post) return html;
    html = html.replace(
        'id="artikel-tag" onclick="filterKennisbankVanArtikel()">Ziektewet</button>',
        `id="artikel-tag" onclick="filterKennisbankVanArtikel()">${escapeHtml(post.tag)}</button>`
    );
    html = html.replace('id="artikel-titel">Titel</h1>', `id="artikel-titel">${escapeHtml(post.title)}</h1>`);
    const featuredSrc = '/assets/og/' + post.slug + '.png';
    const featuredAlt = 'Kennisbank: ' + (post.title || '');
    html = html.replace(
        '<div id="artikel-featured-slot"></div>',
        '<div id="artikel-featured-slot"><img id="artikel-featured" class="artikel-featured" src="' +
            escapeHtml(featuredSrc) + '" alt="' + escapeHtml(featuredAlt) +
            '" width="1200" height="630" loading="eager" fetchpriority="high"></div>'
    );
    html = html.replace('id="artikel-breadcrumb-tag"></span>', `id="artikel-breadcrumb-tag">${escapeHtml(post.tag)}</span>`);
    html = html.replace('id="artikel-breadcrumb-titel"></span>', `id="artikel-breadcrumb-titel">${escapeHtml(post.title)}</span>`);
    const updatedIso = post.dateModified || '';
    const updated = (COST_LEAD_SLUGS.has(post.slug) && dutchLongDate(updatedIso)) || updatedIso || '2026';
    const readLabel = post.read
        ? `Leestijd: ${escapeHtml(post.read)} · Laatst bijgewerkt: ${escapeHtml(updated)}`
        : `Laatst bijgewerkt: ${escapeHtml(updated)}`;
    html = html.replace('id="artikel-meta">Leestijd: 6 minuten · Laatst bijgewerkt: 2026</p>', `id="artikel-meta">${readLabel}</p>`);
    html = html.replace('id="artikel-metadesc"></p>', `id="artikel-metadesc">${escapeHtml(post.meta || '')}</p>`);
    if (post.kernpunten && post.kernpunten.length) {
        const items = post.kernpunten.map((k) => `<li>${escapeHtml(k)}</li>`).join('');
        html = html.replace(
            'id="artikel-kernpunten" style="margin:8px 0 0; padding-left:18px; font-size:.87rem; color:var(--muted); line-height:1.6;"></ul>',
            `id="artikel-kernpunten" style="margin:8px 0 0; padding-left:18px; font-size:.87rem; color:var(--muted); line-height:1.6;">${items}</ul>`
        );
    } else {
        html = html.replace(
            'class="card" id="artikel-kernpunten-wrap"',
            'class="card hidden" id="artikel-kernpunten-wrap"'
        );
    }
    if (body) {
        html = html.replace('id="artikel-body"></div>', `id="artikel-body">${body}</div>`);
    }
    if (post.faq && post.faq.length) {
        const faqHtml = post.faq.map(([q, a]) => (
            `<div class="accordion-item open">` +
            `<button class="accordion-head" onclick="toggleAccordion(this)">${escapeHtml(q)}<span class="accordion-icon">+</span></button>` +
            `<div class="accordion-body" style="max-height:none;"><div class="accordion-body-inner">${escapeHtml(a)}</div></div>` +
            `</div>`
        )).join('');
        html = html.replace('id="artikel-faq-wrap" class="hidden"', 'id="artikel-faq-wrap"');
        html = html.replace('id="artikel-faq-list" style="margin-top:12px;"></div>', `id="artikel-faq-list" style="margin-top:12px;">${faqHtml}</div>`);
    }
    return html;
}

function faqPageJsonLd(pairs) {
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: (pairs || []).map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
        })),
    };
}

// FAQPage hoort alleen op pagina's die die vragen ook tonen. Het statische
// @graph-blok in index.html bevatte een site-brede FAQPage — die werd daardoor
// op elke URL herhaald (homepage, offerte, casussen). Die strippen we hier.
function stripSitewideFaqPage(html) {
    return html.replace(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
        (full, json) => {
            try {
                const data = JSON.parse(json);
                if (!Array.isArray(data['@graph'])) return full;
                const next = data['@graph'].filter((n) => n && n['@type'] !== 'FAQPage');
                if (next.length === data['@graph'].length) return full;
                data['@graph'] = next;
                return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
            } catch (e) {
                return full;
            }
        }
    );
}

// [[/pad|label]] in persona-alinea's wordt een interne link. Alleen paden die
// met één slash beginnen; de rest blijft platte tekst.
function renderPersonaInline(text) {
    return escapeHtml(text).replace(/\[\[(\/[^|\]]+)\|([^\]]+)\]\]/g, (full, href, label) => {
        if (!href.startsWith('/') || href.startsWith('//')) return full;
        return `<a class="blog-link" href="${href}">${label}</a>`;
    });
}

function personaParagraphs(lines) {
    return (lines || []).map((p) => (
        `<p style="margin-top:12px; font-size:.95rem; color:var(--muted); line-height:1.65;">${renderPersonaInline(p)}</p>`
    )).join('');
}

function personaSectionsHtml(persona) {
    return (persona.sections || []).map((s) => {
        const list = (s.punten && s.punten.length)
            ? `<ul style="margin:12px 0 0; padding-left:18px; color:var(--muted); font-size:.95rem; line-height:1.65;">${
                s.punten.map((p) => `<li style="margin-top:8px;">${renderPersonaInline(p)}</li>`).join('')
            }</ul>`
            : '';
        return (
            `<section style="margin-top:36px;">` +
            `<h2 style="font-size:1.35rem; color:var(--ink);">${escapeHtml(s.titel)}</h2>` +
            personaParagraphs(s.alinea) +
            list +
            personaParagraphs(s.slot) +
            `</section>`
        );
    }).join('');
}

function personaKernpuntenHtml(persona) {
    const asHeading = !(persona.sections && persona.sections.length);
    const cards = (persona.kernpunten || []).map((k) => {
        const title = asHeading
            ? `<h2 style="font-size:1.05rem; color:var(--ink); margin:0;">${escapeHtml(k.titel)}</h2>`
            : `<p style="font-weight:600; font-size:.9rem; color:var(--ink); margin:0;">${escapeHtml(k.titel)}</p>`;
        return (
            `<div class="card" style="padding:18px 20px;">${title}` +
            `<p style="margin-top:6px; font-size:.85rem; color:var(--muted);">${escapeHtml(k.tekst)}</p></div>`
        );
    }).join('');
    if (!cards) return '';
    const grid = `<div class="grid2" style="margin-top:${asHeading ? '28px' : '16px'}; gap:16px;">${cards}</div>`;
    if (asHeading) return grid;
    return `<h2 style="font-size:1.35rem; color:var(--ink); margin-top:36px;">In het kort</h2>${grid}`;
}

function personaCasesHtml(persona) {
    if (!persona.cases || !persona.cases.length) return '';
    const cards = persona.cases.map((c) => (
        `<div class="card" style="padding:20px 22px; border-left:3px solid var(--teal);">` +
        `<h3 style="font-size:.92rem; color:var(--ink); margin:0;">${escapeHtml(c.titel)}</h3>` +
        `<p style="margin-top:8px; font-size:.87rem; color:var(--muted); line-height:1.6;">${escapeHtml(c.tekst)}</p>` +
        `</div>`
    )).join('');
    return (
        `<h2 style="font-size:1.35rem; color:var(--ink);">Praktijkvoorbeelden</h2>` +
        `<div style="margin-top:16px; display:flex; flex-direction:column; gap:16px;">${cards}</div>`
    );
}

function personaFaqHtml(persona) {
    if (!persona.faq || !persona.faq.length) return '';
    const items = persona.faq.map(([q, a]) => (
        `<div class="accordion-item open">` +
        `<button class="accordion-head" onclick="toggleAccordion(this)">${escapeHtml(q)}<span class="accordion-icon">+</span></button>` +
        `<div class="accordion-body" style="max-height:none;"><div class="accordion-body-inner">${escapeHtml(a)}</div></div>` +
        `</div>`
    )).join('');
    return (
        `<h2 style="font-size:1.35rem; color:var(--ink);">Veelgestelde vragen</h2>` +
        `<div id="persona-faq-list" style="margin-top:12px;">${items}</div>`
    );
}

function personaLinksHtml(persona) {
    const cards = (persona.links || []).map((slug) => {
        const post = posts.find((p) => p.slug === slug);
        if (!post) return '';
        const safeSlug = String(post.slug).replace(/[^a-z0-9-]/g, '');
        if (!safeSlug) return '';
        return (
            `<a href="/kennisbank/${safeSlug}" class="card" style="text-align:left; text-decoration:none; display:block; cursor:pointer;" onclick="event.preventDefault(); openArtikel('${safeSlug}');">` +
            `<span class="mono eyebrow" style="color:var(--teal); text-transform:uppercase;">${escapeHtml(post.tag)}</span>` +
            `<p style="font-weight:600; margin-top:6px; font-size:.85rem; color:var(--ink);">${escapeHtml(post.title)}</p></a>`
        );
    }).join('');
    if (!cards) return '';
    return (
        `<h2 style="font-size:1.35rem; color:var(--ink);">Meer lezen</h2>` +
        `<div class="grid3" style="margin-top:12px;">${cards}</div>`
    );
}

function fillPersonaSlot(html, marker, inner, { hideWhenEmpty = false } = {}) {
    const empty = hideWhenEmpty
        ? `<div id="${marker}" style="margin-top:40px;" hidden></div>`
        : `<div id="${marker}"></div>`;
    if (!inner) return html;
    const filled = hideWhenEmpty
        ? `<div id="${marker}" style="margin-top:40px;">${inner}</div>`
        : `<div id="${marker}">${inner}</div>`;
    return html.replace(empty, filled);
}

function hydratePersonaView(html, persona) {
    if (!persona) return html;
    html = html.replace(
        'id="persona-titel">Titel</h1>',
        `id="persona-titel">${escapeHtml(persona.title)}</h1>`
    );
    html = html.replace(
        'id="persona-intro"></p>',
        `id="persona-intro">${escapeHtml(persona.intro || '')}</p>`
    );
    html = html.replace(
        '<span id="persona-breadcrumb"></span>',
        `<span id="persona-breadcrumb">${escapeHtml(persona.label || '')}</span>`
    );
    html = html.replace(
        '<span id="persona-label"></span>',
        `<span id="persona-label">${escapeHtml(String(persona.label || '').toLowerCase())}</span>`
    );
    if (persona.slug === 'werknemer') {
        html = html.replace(
            '<p id="persona-tolk-link" hidden style="margin-top:14px; font-size:.95rem; color:var(--muted); max-width:680px;"></p>',
            '<p id="persona-tolk-link" style="margin-top:14px; font-size:.95rem; color:var(--muted); max-width:680px;">Spreek je onvoldoende Nederlands? Vraag om een <a class="blog-link" href="/arbeidsdeskundige-met-tolk">professionele tolk, beëdigd indien nodig</a>. Zo bereid je het <a class="blog-link" href="/kennisbank/voorbereiden-gesprek-arbeidsdeskundige">gesprek met de arbeidsdeskundige</a> voor.</p>'
        );
    }
    html = fillPersonaSlot(html, 'persona-sections', personaSectionsHtml(persona));
    html = fillPersonaSlot(html, 'persona-kernpunten', personaKernpuntenHtml(persona));
    html = fillPersonaSlot(html, 'persona-cases-wrap', personaCasesHtml(persona), { hideWhenEmpty: true });
    html = fillPersonaSlot(html, 'persona-faq-wrap', personaFaqHtml(persona), { hideWhenEmpty: true });
    html = fillPersonaSlot(html, 'persona-links-wrap', personaLinksHtml(persona), { hideWhenEmpty: true });
    return html;
}

// Keep the active view's primary title (class route-h1) as the only <h1>.
// Tool panels inside /keuzehulp are route-title, not route-h1, so they ship
// as h2 until the client opens that panel. Inline styles stay on the tag.
function enforceSingleH1(html, view) {
    const activeId = (!view || view === 'home') ? 'view-home' : 'view-' + view;
    const starts = [];
    const viewRe = /<div class="view(?: active)?" id="(view-[^"]+)"(?: hidden)?>/g;
    let vm;
    while ((vm = viewRe.exec(html))) starts.push({ id: vm[1], index: vm.index });

    function viewAt(index) {
        let current = null;
        for (const s of starts) {
            if (s.index <= index) current = s.id;
            else break;
        }
        return current;
    }

    const h1Re = /<h1\b([^>]*)>([\s\S]*?)<\/h1>/g;
    const matches = [];
    let m;
    while ((m = h1Re.exec(html))) {
        matches.push({
            index: m.index,
            length: m[0].length,
            attrs: m[1],
            inner: m[2],
            full: m[0],
        });
    }
    if (!matches.length) return html;

    let keeper = null;
    for (const item of matches) {
        if (viewAt(item.index) !== activeId) continue;
        if (/\broute-h1\b/.test(item.attrs)) {
            keeper = item;
            break;
        }
    }
    if (!keeper) {
        keeper = matches.find((item) => viewAt(item.index) === activeId) || null;
    }
    if (!keeper) return html;

    let out = '';
    let cursor = 0;
    for (const item of matches) {
        out += html.slice(cursor, item.index);
        out += item === keeper ? item.full : `<h2${item.attrs}>${item.inner}</h2>`;
        cursor = item.index + item.length;
    }
    out += html.slice(cursor);
    return out;
}

function hydrateFaqView(html, faqs) {
    if (!faqs || !faqs.length) return html;
    const faqHtml = faqs.map(([q, a, link]) => {
        const extra = (typeof link === 'string' && link.startsWith('/'))
            ? ` <a class="blog-link" href="${escapeHtml(link)}">Lees hoe een onderzoek met tolk werkt</a>`
            : '';
        return (
            `<div class="accordion-item">` +
            `<button class="accordion-head" onclick="toggleAccordion(this)">${escapeHtml(q)}<span class="accordion-icon">+</span></button>` +
            `<div class="accordion-body"><div class="accordion-body-inner">${escapeHtml(a)}${extra}</div></div>` +
            `</div>`
        );
    }).join('');
    return html.replace(
        'id="faq-list" style="margin-top:20px;"></div>',
        `id="faq-list" style="margin-top:20px;">${faqHtml}</div>`
    );
}

// Eén artikel per URL. De bron-HTML bevat élk artikel (body, FAQ, kernpunten
// en BlogPosting met articleBody). Dat blijft de bron voor routing en voor
// het artikel dat deze response wél toont. Andere artikelen gaan eruit, anders
// kan Google de URL's niet uit elkaar houden.
// Oudere post-regels zetten een spatie voor de komma: `"] , faq:"`.
// Alleen op `]` direct gevolgd door `,` letten laat dan ` ,  ,` achter.
// De client-script parseert dan niet: lege homepage-secties en dode links.
// Haakjes binnen een string (een FAQ-antwoord met ]) tellen niet mee.
function stripBracketField(line, key) {
    const needle = key + ':[';
    const idx = line.indexOf(needle);
    if (idx === -1) return line;
    let i = idx + key.length;
    while (i < line.length && line[i] !== '[') i++;
    if (i >= line.length) return line;
    let depth = 0;
    let inStr = false;
    let escape = false;
    let closed = false;
    for (; i < line.length; i++) {
        const c = line[i];
        if (inStr) {
            if (escape) { escape = false; continue; }
            if (c === '\\') { escape = true; continue; }
            if (c === '"') inStr = false;
            continue;
        }
        if (c === '"') { inStr = true; continue; }
        if (c === '[') depth++;
        else if (c === ']') {
            depth--;
            if (depth === 0) { i++; closed = true; break; }
        }
    }
    if (!closed) return line;
    let start = idx;
    let end = i;
    let j = end;
    while (j < line.length && (line[j] === ' ' || line[j] === '\t')) j++;
    if (line[j] === ',') {
        end = j + 1;
    } else {
        let k = start - 1;
        while (k >= 0 && (line[k] === ' ' || line[k] === '\t')) k--;
        if (line[k] === ',') start = k;
    }
    return line.slice(0, start) + line.slice(end);
}

function slimPostsForPage(html, currentSlug) {
    const start = html.indexOf('const posts = [');
    if (start === -1) return html;
    const end = html.indexOf('\n  ];', start);
    if (end === -1) return html;
    const slim = html.slice(start, end).split('\n').map((line) => {
        if (!line.includes('slug:"')) return line;
        const slug = (line.match(/slug:"([^"]+)"/) || [])[1];
        if (slug && slug === currentSlug) return line;
        return stripBracketField(stripBracketField(line, 'kernpunten'), 'faq');
    }).join('\n');
    return html.slice(0, start) + slim + html.slice(end);
}

function embedCurrentArticle(html, slug) {
    const startMarker = 'const articleContent = {';
    const start = html.indexOf(startMarker);
    if (start === -1) return html;
    const end = html.indexOf('\n  const kGrid = ', start);
    if (end === -1) return html;
    let replacement = 'const articleContent = {};';
    if (slug && Object.prototype.hasOwnProperty.call(articleBodies, slug)) {
        const payload = {};
        payload[slug] = articleBodies[slug];
        replacement = 'const articleContent = ' + JSON.stringify(payload).replace(/</g, '\\u003c') + ';';
    }
    return html.slice(0, start) + replacement + html.slice(end);
}

function stripBlogPostings(html) {
    return html.replace(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
        (full, json) => {
            try {
                const data = JSON.parse(json);
                if (!Array.isArray(data['@graph'])) return full;
                data['@graph'] = data['@graph'].filter((node) => {
                    const t = node && node['@type'];
                    if (t === 'BlogPosting') return false;
                    if (Array.isArray(t) && t.includes('BlogPosting')) return false;
                    return true;
                }).map((node) => {
                    if (node && node['@type'] === 'Blog' && Object.prototype.hasOwnProperty.call(node, 'blogPost')) {
                        const copy = Object.assign({}, node);
                        delete copy.blogPost;
                        return copy;
                    }
                    return node;
                });
                return '<script type="application/ld+json">' + JSON.stringify(data) + '</script>';
            } catch (e) {
                return full;
            }
        }
    );
}

function isolatePageContent(html, slug) {
    return slimPostsForPage(embedCurrentArticle(stripBlogPostings(html), slug), slug);
}

function renderPage(res, { title, description, canonicalPath, route, articleJsonLd, breadcrumbJsonLd, faqJsonLd, webAppJsonLd, datasetJsonLd, vergelijking, ogImage, statusCode }) {
    const canonical = BASE_URL + canonicalPath;
    const safeTitle = escapeHtml(title || DEFAULT_TITLE);
    const safeDesc = escapeHtml(description || DEFAULT_DESC);

    const currentSlug = route && route.view === 'artikel' ? route.slug : null;
    let html = isolatePageContent(INDEX_HTML, currentSlug);
    html = activateView(html, route && route.view);
    if (route && route.view === 'artikel' && route.slug) {
        const post = posts.find((p) => p.slug === route.slug);
        html = hydrateArtikelView(html, post, articleBodies[route.slug]);
    }
    if (route && route.view === 'persona' && route.slug) {
        const persona = personas.find((p) => p.slug === route.slug);
        html = hydratePersonaView(html, persona);
    }
    if (route && route.view === 'faq') {
        html = hydrateFaqView(html, siteFaqs);
    }
    if (route && route.view === 'vergelijken' && vergelijking) {
        html = html
            .replace('<!--VGL_DISCLAIMER-->', vergelijking.disclaimerHtml)
            .replace('<!--VGL_APP-->', vergelijking.appHtml)
            .replace('<!--VGL_FAQ-->', vergelijking.faqHtml)
            .replace('<!--VGL_MODEL-->', vergelijking.modelJson)
            .replace('<!--VGL_CTA-->', escapeHtml(vergelijking.cta))
            .replace('data-leuk-bron="onbekend"', 'data-leuk-bron="' + (vergelijking.leukBereikbaar ? 'bereikbaar' : 'niet-bereikbaar') + '"');
    }
    html = stripInactiveViews(html, route && route.view);
    if (route && route.view === 'adviesgenerator') {
        html = html.replace(/\s*<!-- fab-ad-advies -->[\s\S]*?<!-- \/fab-ad-advies -->/, '');
    }
    html = enforceSingleH1(html, route && route.view);
    html = stripSitewideFaqPage(html);

    // <title>
    html = html.replace(/<title>.*?<\/title>/s, `<title>${safeTitle}</title>`);
    // <meta name="description">
    html = html.replace(
        /<meta name="description" content=".*?">/s,
        `<meta name="description" content="${safeDesc}">`
    );
    // canonical
    html = html.replace(
        /<link rel="canonical" href=".*?">/s,
        `<link rel="canonical" href="${canonical}">`
    );
    // Open Graph + Twitter
    html = html.replace(/<meta property="og:title" content=".*?">/s, `<meta property="og:title" content="${safeTitle}">`);
    html = html.replace(/<meta property="og:description" content=".*?">/s, `<meta property="og:description" content="${safeDesc}">`);
    html = html.replace(/<meta property="og:url" content=".*?">/s, `<meta property="og:url" content="${canonical}">`);
    html = html.replace(/<meta name="twitter:title" content=".*?">/s, `<meta name="twitter:title" content="${safeTitle}">`);
    html = html.replace(/<meta name="twitter:description" content=".*?">/s, `<meta name="twitter:description" content="${safeDesc}">`);
    if (ogImage) {
        const imgUrl = escapeHtml(ogImage.url);
        const imgAlt = escapeHtml(ogImage.alt || '');
        html = html.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${imgUrl}">`);
        html = html.replace(/<meta property="og:image:width" content="[^"]*">/, `<meta property="og:image:width" content="${ogImage.width}">`);
        html = html.replace(/<meta property="og:image:height" content="[^"]*">/, `<meta property="og:image:height" content="${ogImage.height}">`);
        html = html.replace(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${imgAlt}">`);
        html = html.replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${imgUrl}">`);
    }

    // Extra per-pagina JSON-LD (Article + BreadcrumbList + FAQPage waar de
    // vragen ook zichtbaar zijn) vóór </head> toevoegen, naast het site-brede
    // JSON-LD-blok (ProfessionalService/Blog). FAQPage staat bewust niet meer
    // in dat site-brede blok — zie stripSitewideFaqPage().
    let extraJsonLd = '';
    if (articleJsonLd) extraJsonLd += `<script type="application/ld+json">${JSON.stringify(articleJsonLd)}</script>\n`;
    if (webAppJsonLd) extraJsonLd += `<script type="application/ld+json">${JSON.stringify(webAppJsonLd)}</script>\n`;
    if (datasetJsonLd) extraJsonLd += `<script type="application/ld+json">${JSON.stringify(datasetJsonLd)}</script>\n`;
    if (breadcrumbJsonLd) extraJsonLd += `<script type="application/ld+json">${JSON.stringify(breadcrumbJsonLd)}</script>\n`;
    if (faqJsonLd) extraJsonLd += `<script type="application/ld+json">${JSON.stringify(faqJsonLd)}</script>\n`;
    if (extraJsonLd) html = html.replace('</head>', extraJsonLd + '</head>');

    // GA4 en Meta Pixel: de ID's worden altijd meegegeven (als de env vars zijn
    // gezet), maar de daadwerkelijke scripts laden pas client-side, en alleen
    // ná expliciete toestemming via de cookiebanner (zie CONSENT_KEY in de HTML).
    // Zonder env vars of zonder toestemming laadt er niets.
    const GA4_ID = process.env.GA4_MEASUREMENT_ID || '';
    const META_PIXEL_ID = process.env.META_PIXEL_ID || '';
    const analyticsIdsScript = `<script>window.__ANALYTICS_IDS__ = ${JSON.stringify({ ga4: GA4_ID, metaPixel: META_PIXEL_ID })};</script>\n`;
    html = html.replace('</head>', analyticsIdsScript + '</head>');

    // Vers tijdstempel voor elk formulier op deze pagina. De client stuurt het
    // ongewijzigd terug; de server weigert inzendingen die te snel, te oud of
    // niet ondertekend zijn.
    const formTs = formSpam.issueFormToken();
    html = html.split('__FORM_TS__').join(formTs);

    // __ROUTE__ injecteren zodat de client meteen de juiste view rendert.
    // Chatbot + contactknop (preview): alleen als CHAT_WIDGET_ENABLED=true. Staat de
    // vlag uit, dan is snippet() leeg en blijft de HTML exact gelijk.
    const chatSnippet = chat.snippet(formTs);
    if (chatSnippet) html = html.replace('</body>', chatSnippet + '</body>');

    const routeScript = `<script>window.__ROUTE__ = ${JSON.stringify(route)};</script>\n`;
    const datesScript = `<script>window.__ARTICLE_DATES__ = ${JSON.stringify(PAGE_DATES.kennisbank || {})};</script>\n`;
    html = html.replace('<script>', datesScript + routeScript + '<script>');

    if (currentSlug && COST_LEAD_SLUGS.has(currentSlug)) {
        html = placeInHetKortAfterH1(html);
        html = insertTariffTableAfterH1(html);
        html = hoistArtikelView(html);
    }

    res.status(statusCode || 200).set('Content-Type', 'text/html; charset=utf-8').send(html);
}

function breadcrumbFor(items) {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((it, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: it.name,
            item: BASE_URL + it.path,
        })),
    };
}

function xmlEscape(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
    }[c]));
}

function absoluteUrl(pathname) {
    if (!pathname || pathname === '/') return BASE_URL + '/';
    return BASE_URL + (pathname.startsWith('/') ? pathname : '/' + pathname);
}

function requireLastmod(lastmod, loc) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod || '')) {
        throw new Error('lastmod ontbreekt voor ' + loc);
    }
    return lastmod;
}

function sitemapUrlEl(loc, { changefreq = 'weekly', priority = '0.7', lastmod } = {}) {
    const day = requireLastmod(lastmod, loc);
    return `  <url><loc>${xmlEscape(loc)}</loc><lastmod>${xmlEscape(day)}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
}

function staticLastmod(pathname) {
    const row = PAGE_DATES.pages && PAGE_DATES.pages[pathname];
    return requireLastmod(row && row.dateModified, pathname);
}

function personaLastmod(slug) {
    const row = PAGE_DATES.personas && PAGE_DATES.personas[slug];
    return requireLastmod(row && row.dateModified, '/voor/' + slug);
}

function buildSitemapXml() {
    const staticPaths = [
        '/', '/rekentool', '/keuzehulp', '/veelgestelde-vragen',
        '/over-ons', '/offerte-aanvragen', '/aanmelden', '/arbeidsdeskundige-met-tolk', '/kennisbank',
        '/ad-advies-generator',
        '/vergelijken-interventies',
    ];
    const personaList = Array.isArray(personas) ? personas : [];
    const postList = Array.isArray(posts) ? posts : [];
    const urls = [
        ...staticPaths.map((p) => sitemapUrlEl(absoluteUrl(p), {
            changefreq: 'weekly',
            priority: p === '/' ? '1.0' : (p === '/ad-advies-generator' || p === '/vergelijken-interventies' ? '0.8' : '0.7'),
            lastmod: staticLastmod(p),
        })),
        ...personaList
            .filter((p) => p && p.slug)
            .map((p) => sitemapUrlEl(absoluteUrl('/voor/' + p.slug), {
                changefreq: 'monthly',
                priority: '0.7',
                lastmod: personaLastmod(p.slug),
            })),
        ...postList
            .filter((p) => p && p.slug && !KENNISBANK_SLUG_REDIRECTS[p.slug])
            .map((p) => sitemapUrlEl(absoluteUrl('/kennisbank/' + p.slug), {
                changefreq: 'monthly',
                priority: '0.6',
                lastmod: requireLastmod(p.dateModified, '/kennisbank/' + p.slug),
            })),
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

// ---------------------------------------------------------------------------
// Routes — één per "view" in de bestaande frontend
// ---------------------------------------------------------------------------
app.get('/', (req, res) => {
    renderPage(res, {
        title: DEFAULT_TITLE,
        description: DEFAULT_DESC,
        canonicalPath: '/',
        route: { view: 'home' },
        faqJsonLd: faqPageJsonLd(HOME_VISIBLE_FAQ),
    });
});

app.get('/rekentool', (req, res) => {
    renderPage(res, {
        title: 'Rekentool: bereken je tijdwinst' + TITLE_SUFFIX,
        description: 'Bereken hoeveel tijd en geld eerder starten met een arbeidsdeskundig onderzoek oplevert in jouw situatie.',
        canonicalPath: '/rekentool',
        route: { view: 'calculator' },
    });
});

app.get('/keuzehulp', (req, res) => {
    renderPage(res, {
        title: 'Keuzehulp: online of fysiek' + TITLE_SUFFIX,
        description: 'Beantwoord twee korte vragen en ontdek of een online of fysiek arbeidsdeskundig onderzoek het beste bij jouw situatie past.',
        canonicalPath: '/keuzehulp',
        route: { view: 'advies' },
    });
});

app.get('/veelgestelde-vragen', (req, res) => {
    renderPage(res, {
        title: 'Vragen over arbeidsdeskundig onderzoek' + TITLE_SUFFIX,
        description: 'Antwoord op de meest gestelde vragen over arbeidsdeskundig onderzoek: kosten, doorlooptijd, WGA, Ziektewet en meer.',
        canonicalPath: '/veelgestelde-vragen',
        route: { view: 'faq' },
        faqJsonLd: siteFaqs.length ? faqPageJsonLd(siteFaqs) : null,
        breadcrumbJsonLd: breadcrumbFor([{ name: 'Home', path: '/' }, { name: 'Veelgestelde vragen', path: '/veelgestelde-vragen' }]),
    });
});

app.get('/over-ons', (req, res) => {
    renderPage(res, {
        title: 'Over ons, Matchvermogen B.V.' + TITLE_SUFFIX,
        description: 'Onderdeel van Matchvermogen B.V.: ruim 20 geregistreerde arbeidsdeskundigen en 40 re-integratiecoaches, actief door heel Nederland.',
        canonicalPath: '/over-ons',
        route: { view: 'over' },
    });
});

app.get('/offerte-aanvragen', (req, res) => {
    renderPage(res, {
        title: 'Offerte aanvragen' + TITLE_SUFFIX,
        description: 'Vraag vrijblijvend een offerte aan. Vanaf €1.095,- excl. btw, reactie binnen 24 uur, 4,9/5. Of plan eerst 15 minuten kennismaking.',
        canonicalPath: '/offerte-aanvragen',
        route: { view: 'offerte' },
    });
});

app.get('/aanmelden', (req, res) => {
    renderPage(res, {
        title: 'Aanmelden arbeidsdeskundig onderzoek' + TITLE_SUFFIX,
        description: 'Meld je aan voor een arbeidsdeskundig onderzoek. Vanaf €1.095,- excl. btw, binnen 24 uur opgepakt. Of plan eerst 15 minuten kennismaking.',
        canonicalPath: '/aanmelden',
        route: { view: 'aanmelden' },
    });
});

app.get('/ad-advies-generator', (req, res) => {
    renderPage(res, {
        title: 'Gratis AD-adviesgenerator' + TITLE_SUFFIX,
        description: 'Genereer vrijblijvend een indicatief arbeidsdeskundig advies op basis van functie, beperkingen en verzuimduur. Zonder medische gegevens. Download het als PDF.',
        canonicalPath: '/ad-advies-generator',
        route: { view: 'adviesgenerator' },
        webAppJsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'AD-adviesgenerator',
            url: BASE_URL + '/ad-advies-generator',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            inLanguage: 'nl-NL',
            isAccessibleForFree: true,
            description: 'Vrijblijvend indicatief arbeidsdeskundig advies op basis van functie, functionele beperkingen en verzuimduur.',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
            provider: { '@type': 'Organization', name: 'arbeidsdeskundig.com', url: BASE_URL + '/' },
        },
        faqJsonLd: faqPageJsonLd(advies.ADVIES_FAQS),
        breadcrumbJsonLd: breadcrumbFor([
            { name: 'Home', path: '/' },
            { name: 'AD-adviesgenerator', path: '/ad-advies-generator' },
        ]),
    });
});

app.get('/vergelijken-interventies', async (req, res) => {
    const leukBereikbaar = await vglLeukStatus();
    const model = vgl.prepareModel(VGL_DATA, { leukBereikbaar });
    const state = vgl.defaultState();
    const gekozen = String(req.query.interventie || '');
    if (model.interventies.some((item) => item.id === gekozen)) state.interventie = gekozen;
    renderPage(res, {
        title: 'Interventies bij verzuim vergelijken' + TITLE_SUFFIX,
        description: 'Vergelijk openbare tarieven van interventies bij verzuim: onderzoek, tweede spoor, coaching, outplacement en meer. Met bron en peildatum 28 november 2026.',
        canonicalPath: '/vergelijken-interventies',
        route: { view: 'vergelijken' },
        webAppJsonLd: vgl.webAppJsonLd(BASE_URL),
        datasetJsonLd: vgl.datasetJsonLd(VGL_DATA, BASE_URL),
        faqJsonLd: faqPageJsonLd(vgl.FAQS),
        breadcrumbJsonLd: breadcrumbFor([
            { name: 'Home', path: '/' },
            { name: 'Vergelijk interventies', path: '/vergelijken-interventies' },
        ]),
        vergelijking: {
            disclaimerHtml: vgl.disclaimerHtml(),
            appHtml: vgl.renderApp(model, state),
            faqHtml: vgl.faqHtml(),
            modelJson: vgl.modelJson(model),
            cta: vgl.ctaHref(state),
            leukBereikbaar,
        },
    });
});

app.get('/vergelijkingstool.js', (req, res) => {
    res.set({
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
    }).sendFile(path.join(__dirname, 'vergelijkingstool.js'));
});

const TOLK_PATH = '/arbeidsdeskundige-met-tolk';
const TOLK_TITLE = 'Arbeidsdeskundige met tolk: zo werkt het | Arbeidsdeskundig.com';
const TOLK_DESC = 'Gesprek met de arbeidsdeskundige in je eigen taal? Met tolk of Translate, online of op locatie, door heel Nederland. Zo werkt het en dit zijn je rechten.';
const TOLK_FAQS = [
    ['Heb ik recht op een tolk bij de arbeidsdeskundige?', 'Bij een onderzoek in opdracht van je werkgever kun je om een tolk vragen. Wij plannen een professionele tolk, beëdigd indien nodig, in via een gerenommeerd, landelijk tolkenbureau.'],
    ['Kan het gesprek online met een tolk?', 'Ja, via video. De professionele tolk, beëdigd indien nodig, sluit aan via video of telefoon.'],
    ['In welke talen kan het onderzoek?', 'In alle talen. Het vaakst in Pools, Roemeens, Turks, Arabisch, Oekraïens en Engels.'],
    ['Mag mijn kind of partner tolken?', 'Dat raden we af voor het kerngesprek. Een professionele tolk, beëdigd indien nodig, is neutraler en beschermt je privacy.'],
    ['Krijg ik het rapport in mijn eigen taal?', 'Het rapport is in het Nederlands. In het rapport staat de naam van de tolk. Wij lichten de conclusies met de tolk toe in jouw taal.'],
];

app.get(TOLK_PATH, (req, res) => {
    const imageUrl = BASE_URL + '/images/arbeidsdeskundige-met-tolk.jpg';
    renderPage(res, {
        title: TOLK_TITLE,
        description: TOLK_DESC,
        canonicalPath: TOLK_PATH,
        route: { view: 'tolk' },
        ogImage: {
            url: imageUrl,
            width: 1200,
            height: 675,
            alt: 'Online gesprek met arbeidsdeskundige en tolk',
        },
        articleJsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: 'Arbeidsdeskundige met tolk: onderzoek in elke taal',
            description: TOLK_DESC,
            image: {
                '@type': 'ImageObject',
                url: imageUrl,
                width: 1200,
                height: 675,
            },
            inLanguage: 'nl-NL',
            datePublished: '2026-10-22',
            dateModified: '2026-10-22',
            author: {
                '@type': 'Person',
                name: 'de arbeidsdeskundige',
                jobTitle: 'geregistreerd arbeidsdeskundige',
            },
            publisher: {
                '@type': 'Organization',
                name: 'arbeidsdeskundig.com',
                telephone: '+31850870307',
            },
            mainEntityOfPage: BASE_URL + TOLK_PATH,
        },
        faqJsonLd: faqPageJsonLd(TOLK_FAQS),
        breadcrumbJsonLd: breadcrumbFor([
            { name: 'Home', path: '/' },
            { name: 'Arbeidsdeskundige met tolk', path: TOLK_PATH },
        ]),
    });
});

app.get('/kennisbank', (req, res) => {
    renderPage(res, {
        title: 'Kennisbank arbeidsdeskundig onderzoek' + TITLE_SUFFIX,
        description: 'Alles over arbeidsdeskundig onderzoek: de Wet Poortwachter, WGA, Ziektewet, WIA, WHK-premie en praktijkcasussen.',
        canonicalPath: '/kennisbank',
        route: { view: 'kennisbank' },
        breadcrumbJsonLd: breadcrumbFor([{ name: 'Home', path: '/' }, { name: 'Kennisbank', path: '/kennisbank' }]),
    });
});

app.get('/voor/:slug', (req, res, next) => {
    const persona = personas.find((p) => p.slug === req.params.slug);
    if (!persona) return next(); // -> 404 handler

    const faqJsonLd = (persona.faq && persona.faq.length) ? faqPageJsonLd(persona.faq) : null;

    renderPage(res, {
        title: pageTitle(persona.seoTitle, persona.title),
        description: persona.meta,
        canonicalPath: '/voor/' + persona.slug,
        route: { view: 'persona', slug: persona.slug },
        faqJsonLd,
        breadcrumbJsonLd: breadcrumbFor([
            { name: 'Home', path: '/' },
            { name: persona.label, path: '/voor/' + persona.slug },
        ]),
    });
});

app.get('/kennisbank/:slug', (req, res, next) => {
    const alias = KENNISBANK_SLUG_REDIRECTS[req.params.slug];
    if (alias) return res.redirect(301, '/kennisbank/' + alias);

    const post = posts.find((p) => p.slug === req.params.slug);
    if (!post) return next(); // -> 404 handler

    const featuredUrl = BASE_URL + '/assets/og/' + post.slug + '.png';
    const featuredAlt = 'Kennisbank: ' + post.title;
    const articleJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: post.title,
        description: post.meta,
        image: {
            '@type': 'ImageObject',
            url: featuredUrl,
            width: 1200,
            height: 630,
        },
        articleSection: post.tag,
        keywords: post.tag + ', arbeidsdeskundig onderzoek, Wet Poortwachter',
        inLanguage: 'nl-NL',
        author: post.author
            ? { '@type': 'Person', name: post.author, jobTitle: 'geregistreerd arbeidsdeskundige' }
            : { '@type': 'Organization', name: 'Matchvermogen B.V.' },
        publisher: { '@type': 'Organization', name: 'arbeidsdeskundig.com' },
        mainEntityOfPage: BASE_URL + '/kennisbank/' + post.slug,
    };
    if (post.datePublished) articleJsonLd.datePublished = post.datePublished;
    if (post.dateModified) articleJsonLd.dateModified = post.dateModified;

    // Alleen artikelen die zelf FAQ-items tonen krijgen FAQPage-schema — niet
    // de site-brede FAQ, zodat we geen identieke FAQ-blokken overal herhalen.
    const faqJsonLd = (post.faq && post.faq.length) ? faqPageJsonLd(post.faq) : null;

    renderPage(res, {
        title: pageTitle(post.seoTitle, post.title),
        description: post.meta,
        canonicalPath: '/kennisbank/' + post.slug,
        route: { view: 'artikel', slug: post.slug },
        ogImage: { url: featuredUrl, width: 1200, height: 630, alt: featuredAlt },
        articleJsonLd,
        faqJsonLd,
        breadcrumbJsonLd: breadcrumbFor([
            { name: 'Home', path: '/' },
            { name: 'Kennisbank', path: '/kennisbank' },
            { name: post.title, path: '/kennisbank/' + post.slug },
        ]),
    });
});

// ---------------------------------------------------------------------------
// sitemap.xml — dynamisch, inclusief alle kennisbank-artikelen.
// Mag nooit 500 teruggeven: ontbrekende posts/personas → weglaten, niet crashen.
// ---------------------------------------------------------------------------
function sendSitemap(res, xml) {
    res.status(200)
        .set({
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*',
        })
        .send(xml);
}

app.get('/sitemap.xml', (req, res) => {
    try {
        sendSitemap(res, buildSitemapXml());
    } catch (err) {
        console.error('[sitemap] generatie mislukt, stuur minimale fallback:', err);
        const fallback = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrlEl(absoluteUrl('/'), { changefreq: 'weekly', priority: '1.0', lastmod: staticLastmod('/') })}\n</urlset>`;
        sendSitemap(res, fallback);
    }
});

// ---------------------------------------------------------------------------
// robots.txt — staat crawlers én de bekende AI-/LLM-crawlers expliciet toe
// ---------------------------------------------------------------------------
app.get('/robots.txt', (req, res) => {
    const txt = `User-agent: *
Allow: /

# AI- / LLM-crawlers expliciet toegestaan, relevant voor vindbaarheid in
# ChatGPT, Perplexity, Claude en vergelijkbare answer engines.
# Samenvatting voor die crawlers: ${BASE_URL}/llms.txt
User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: CCBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${BASE_URL}/sitemap.xml
`;
    res.set({
        'Content-Type': 'text/plain; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
    }).send(txt);
});

// ---------------------------------------------------------------------------
// llms.txt — opkomende conventie (vergelijkbaar met robots.txt) waarmee AI-/
// LLM-crawlers en answer engines in één oogopslag zien waar de site over gaat
// en welke content er is. Nog geen officiële standaard, maar kost weinig en
// kan alleen helpen bij vindbaarheid in ChatGPT/Perplexity/Claude e.d.
// ---------------------------------------------------------------------------
const LLMS_FEATURED_SLUGS = [
    'vrijwillige-verlenging-loondoorbetaling-arbeidsdeskundige',
    'maatmanloon-arbeidsdeskundige',
    'taalbeheersing-passende-functies-arbeidsdeskundige',
    'goedkoopste-arbeidsdeskundig-onderzoek',
    'urenopbouw-stagneert-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-gids',
    'wat-doet-arbeidsdeskundige',
    'arbeidsdeskundig-rapport-voorbeeld',
    'arbeidsdeskundig-rapport-checklist',
    'loonsanctie-voorkomen-dossierfouten',
    'kosten-arbeidsdeskundig-onderzoek',
    'verplicht-arbeidsdeskundig-onderzoek',
    'arbeidsdeskundig-onderzoek-na-1-jaar-ziekte',
    'second-opinion-arbeidsdeskundige',
    'deskundigenoordeel-vs-arbeidsdeskundig-onderzoek',
    'nadelen-arbeidsdeskundig-onderzoek',
    'tips-werknemer-arbeidsdeskundig-onderzoek',
    'fml-izp-lezen-belastbaarheid',
    'fml-izp-hr-beslissen-actualiseren',
    'belastbaarheid-verouderd-nieuwe-fml-izp',
    'riv-toets-bedrijfsarts-leidend',
    'beslistermijn-wia-16-weken',
    'poortwachter-tijdlijn',
    'online-fysiek',
];

// Korte links naar sitemap-routes die niet in de featured-lijst staan.
// Volledige titel+meta zou llms.txt te lang maken; alleen opnemen als de slug bestaat.
const LLMS_EXTRA_ROUTES = [
    ['fml-uitleg', 'FML-uitleg', 'wat een Functionele Mogelijkhedenlijst is en wie hem opstelt'],
    ['bezwaar-wia', 'Bezwaar WIA', 'termijn en procedure bij een WIA-beslissing'],
    ['wia-aanvraag', 'WIA-aanvraag', 'de aanvraag voorbereiden met een arbeidsdeskundig rapport'],
    ['deskundigenoordeel', 'Deskundigenoordeel', 'wanneer je een deskundigenoordeel bij UWV aanvraagt'],
    ['hoe-lang-duurt-onderzoek', 'Doorlooptijd', 'hoe lang een arbeidsdeskundig onderzoek duurt'],
    ['voorbereiden-gesprek-arbeidsdeskundige', 'Gesprek met de arbeidsdeskundige', 'verloop, vragen en wat je doet als je niet bent uitgenodigd'],
    ['eerstejaarsevaluatie-arbeidsdeskundige', 'Eerstejaarsevaluatie', 'wat je rond week 52 bespreekt en wanneer de arbeidsdeskundige erbij komt'],
    ['duurzaamheid-wga-iva-arbeidsdeskundige', 'Duurzaamheid per aandoening', 'hoe een arbeidsdeskundige een WGA op duurzaamheid toetst'],
    ['arbeidsdeskundig-onderzoek-laten-uitvoeren', 'Onderzoek laten uitvoeren', 'wie het aanvraagt, wie het uitvoert en hoe je een offerte vraagt'],
    ['arbeidsdeskundig-onderzoek-uwv-of-werkgever', 'UWV of werkgever', 'wie het onderzoek aanvraagt, wie betaalt en wanneer UWV zelf onderzoekt'],
    ['arbeidsdeskundig-onderzoek-burn-out-depressie-ptss', 'Onderzoek bij psychische klachten', 'hoe het onderzoek verloopt bij burn-out, depressie of PTSS'],
    ['arbeidsdeskundig-onderzoek-zonder-fml', 'Onderzoek zonder FML', 'wanneer een arbeidsdeskundig onderzoek wel of nog niet kan starten zonder FML, bij GBM of bij marginale mogelijkheden'],
    ['weken-tussen-advies-en-spoor-2', 'Spoor 2 na het advies', 'hoe snel spoor 2 start na het arbeidsdeskundig advies'],
];

// Alleen doelgroepen die personaData (en dus de sitemap) ook echt kent.
// Eigen korte tekst, zodat llms.txt geen em dash uit een persona-meta overneemt.
const LLMS_AUDIENCE_BLURBS = {
    'hr-adviseur': 'Poortwachter-termijnen bij meerdere verzuimdossiers',
    'werknemer': 'wat een onderzoek inhoudt en welke rechten je hebt',
    'casemanager': 'een vaste arbeidsdeskundige partner in het re-integratieproces',
    'wga-specialist': 'arbeidsdeskundig onderzoek WGA voor eigenrisicodragers Ziektewet en WGA',
    'directeur-eigenaar': 'kosten, risico en opbrengst van een onderzoek',
    'letselschadejurist': 'objectieve onderbouwing van verlies aan verdienvermogen',
};

function buildLlmsTxt() {
    const featured = LLMS_FEATURED_SLUGS
        .map((slug) => posts.find((p) => p.slug === slug))
        .filter(Boolean)
        .map((p) => `- [${p.title}](${BASE_URL}/kennisbank/${p.slug}): ${p.meta}`)
        .join('\n');

    const audiences = (Array.isArray(personas) ? personas : [])
        .filter((p) => p && p.slug)
        .map((p) => {
            const blurb = LLMS_AUDIENCE_BLURBS[p.slug] || String(p.label || p.slug);
            return `- [${p.label}](${BASE_URL}/voor/${p.slug}): ${blurb}`;
        })
        .join('\n');

    const extraRoutes = LLMS_EXTRA_ROUTES
        .filter(([slug]) => posts.some((p) => p.slug === slug))
        .map(([slug, label, blurb]) => `- [${label}](${BASE_URL}/kennisbank/${slug}): ${blurb}`)
        .join('\n');

    return `# arbeidsdeskundig.com

> Arbeidsdeskundig onderzoek vanaf €1.095,- excl. btw. MKB klein (minder dan 25 medewerkers) €1.095, MKB groot, tussenpersoon of arbodienst €1.195. Online of fysiek, door heel Nederland. Binnen 24 uur opgepakt. UWV-proof, door geregistreerde arbeidsdeskundigen.

arbeidsdeskundig.com is het platform voor arbeidsdeskundig onderzoek bij de Wet Poortwachter, WGA, Ziektewet en WIA. 1.500+ onderzoeken, gemiddeld 4,9/5 op Google.

## Wat we wel doen

- Arbeidsdeskundig onderzoek: past eigen werk nog (spoor 1a), is ander werk intern mogelijk (spoor 1b), of is spoor 2 nodig?
- Vertalen van FML/IZP (belastbaarheid van de bedrijfsarts) naar concrete arbeidsmogelijkheden
- UWV-proof rapport voor re-integratieverslag, WGA, Ziektewet en WIA-voorbereiding
- Online (standaard) of fysiek op locatie, landelijk
- Warme overdracht naar spoor 2 via Best Match Re-integratie als dat volgt uit het onderzoek

## Wat we niet doen

- Geen medische diagnose, geen behandeling, geen FML (dat is de bedrijfsarts / verzekeringsarts)
- Geen casemanagement of Poortwachter-procesbewaking
- Geen UWV-uitkeringsbeslissing (WIA/WGA/IVA)
- Geen ontslagadvies
- Geen concurrent van matchvermogen.nl: zie hieronder

## Prijzen (2027, excl. btw)

- Vanaf €1.095. MKB klein (minder dan 25 medewerkers) €1.095. MKB groot, tussenpersoon of arbodienst €1.195
- Partners, pilot, bulk of een stichting met meer dan 50 medewerkers: tot 8% korting, geen vast bedrag
- Onderzoek op locatie +€225. Spoed of tolk +€195
- Spoor 2: tot 10% op de trajectprijs, ofwel €200 à €400 per traject, afhankelijk van de trajectprijs. Kan van de onderzoeksprijs af

## Reactietijd

Reactie op offerte en aanmelding binnen 24 uur. Geen wekenlange wachtlijst.

## Verhouding tot matchvermogen.nl

Complementair, geen concurrentie. [matchvermogen.nl](https://matchvermogen.nl) is het moederbedrijf (Matchvermogen B.V., sinds 2019): breder adviesmerk voor arbeidsdeskundig onderzoek, WHK-advies en re-integratie. arbeidsdeskundig.com is het gespecialiseerde loket om een onderzoek te begrijpen, te vergelijken en aan te vragen (offerte, aanmelden, kennisbank). Spoor 2 en 3 lopen via [Best Match Re-integratie](https://bestmatchbv.nl). WHK-premie via [werkhervattingskas.nl](https://werkhervattingskas.nl).

## Belangrijkste pagina's

- [Home](${BASE_URL}/): diensten, tarieven vanaf €1.095,-, werkwijze
- [Offerte aanvragen](${BASE_URL}/offerte-aanvragen): vrijblijvende offerte, reactie binnen 24 uur
- [Aanmelden](${BASE_URL}/aanmelden): onderzoek starten, binnen 24 uur opgepakt
- [Kennisbank](${BASE_URL}/kennisbank): alle artikelen per onderwerp
- [Veelgestelde vragen](${BASE_URL}/veelgestelde-vragen): tarieven en praktijkvragen
- [Arbeidsdeskundige met tolk](${BASE_URL}/arbeidsdeskundige-met-tolk): onderzoek in je eigen taal, online of op locatie
- [Over ons](${BASE_URL}/over-ons): Matchvermogen B.V., team en werkwijze

## Doelgroepen

${audiences}

## Hulpmiddelen

- [Rekentool](${BASE_URL}/rekentool): tijdwinst en besparing van vroeg starten
- [Gratis keuzehulp](${BASE_URL}/keuzehulp): online of fysiek onderzoek?
- [AD-adviesgenerator](${BASE_URL}/ad-advies-generator): gratis indicatief arbeidsdeskundig advies op basis van functie, beperkingen en verzuimduur, zonder medische gegevens
- [Vergelijk interventies](${BASE_URL}/vergelijken-interventies): openbare tarieven bij verzuim

## Unieke kennisbank-artikelen

${featured}

## Belangrijke kennisbank-routes

${extraRoutes}

De volledige index staat op ${BASE_URL}/kennisbank en in ${BASE_URL}/sitemap.xml: niet hier herhaald, om dunne duplicaten te voorkomen.
`;
}

function sendLlmsTxt(req, res) {
    try {
        res.set({
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*',
        }).send(buildLlmsTxt());
    } catch (err) {
        console.error('[llms.txt] generatie mislukt:', err);
        res.status(200).set('Content-Type', 'text/plain; charset=utf-8').send(`# arbeidsdeskundig.com\n\n${BASE_URL}/\n`);
    }
}

app.get('/llms.txt', sendLlmsTxt);
app.get('/.well-known/llms.txt', sendLlmsTxt);

// Health check (handig voor Railway se deploy-status)
// ---------------------------------------------------------------------------
// E-mail via Resend — klaar voor gebruik, maar inactief zolang RESEND_API_KEY
// niet is gezet in Railway (Settings -> Variables). Zonder die key wordt de
// e-mail alleen gelogd in de server-console; er gaat dan niets verloren, maar
// er wordt ook niets verstuurd. Zodra je de key toevoegt, werkt dit direct.
//
// Benodigde env vars, later in te stellen:
//   RESEND_API_KEY     - API key uit resend.com
//   RESEND_FROM_EMAIL   - bijv. "arbeidsdeskundig.com <noreply@arbeidsdeskundig.com>"
//                          (het afzenderdomein moet geverifieerd zijn bij Resend)
// ---------------------------------------------------------------------------
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'arbeidsdeskundig.com <noreply@arbeidsdeskundig.com>';
const NOTIFY_EMAIL = 'info@matchvermogen.nl';

async function sendEmail({ to, subject, html, replyTo, attachments }) {
    if (!RESEND_API_KEY) {
        console.log(`[Resend niet geconfigureerd] Zou e-mail sturen naar ${to}: "${subject}"${attachments ? ` (met ${attachments.length} bijlage(n))` : ''}`);
        return { skipped: true };
    }
    try {
        const body = { from: RESEND_FROM_EMAIL, to: [to], subject, html };
        if (replyTo) body.reply_to = replyTo;
        if (attachments && attachments.length) body.attachments = attachments;
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${RESEND_API_KEY}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });
        if (!r.ok) console.error('Resend-fout:', r.status, await r.text());
        return r;
    } catch (err) {
        console.error('Resend-verzoek mislukt:', err);
        return { error: true };
    }
}

// Zet een { veldnaam: waarde }-object om in een nette HTML-lijst voor in de e-mail.
function fieldsToHtml(fields) {
    return Object.entries(fields)
        .filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false)
        .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0; color:#666; vertical-align:top;">${escapeHtml(k)}</td><td style="padding:4px 0;">${escapeHtml(v === true ? 'Ja' : String(v))}</td></tr>`)
        .join('');
}

function rejectLead(res, result) {
    return res.status(400).json({
        ok: false,
        error: (result.errors && result.errors[0]) || 'Controleer je gegevens en probeer opnieuw.',
        details: result.errors || [],
    });
}

function dropSpam(req, res, label) {
    const fields = (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) ? req.body : {};
    const reason = formSpam.assess({ fields, ip: formSpam.clientIp(req) });
    if (!reason) return false;
    console.log(`[${label}] spam gedropt (${reason})`);
    res.json({ ok: true });
    return true;
}

function offerteMailFields(lead) {
    const bronLabel = lead.bron === 'offerte-pdf'
        ? 'PDF-offerte'
        : (lead.bron === 'offerte-contact' ? 'Contactverzoek' : (lead.bron === 'chat' ? 'Chatbot (formulier)' : 'Offerte'));
    return {
        Aanvraag: bronLabel,
        Dienst: lead.dienst || 'Arbeidsdeskundig onderzoek',
        Naam: lead.naam,
        Bedrijf: lead.bedrijf,
        'E-mail': lead.email,
        Telefoon: lead.telefoon,
        Bedrijfsgrootte: OFFERTE_GROOTTE_LABELS[lead.grootte] || lead.grootte,
        Onderzoeksvorm: lead.vorm,
        Omschrijving: lead.omschrijving,
    };
}

function leftoverFormFields(raw, skipKeys) {
    const skip = new Set(skipKeys);
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [key, val] of Object.entries(raw)) {
        if (skip.has(key)) continue;
        if (/(^|-)(website|url|honeypot|_hp)$/i.test(key)) continue;
        if (key === 'form_ts') continue;
        if (key.startsWith('of-doc-')) continue;
        if (val === undefined || val === null || val === '') continue;
        out[key] = val;
    }
    return out;
}

// Voorkomt dat dezelfde lead binnen een paar seconden twee keer als
// sales-mail binnenkomt (dubbele klik, bot-retry). Alleen de notificatie
// naar info@ wordt overgeslagen; de HTTP-response blijft 200.
const recentLeadNotifies = new Map();
const LEAD_DEDUPE_MS = 8000;

function shouldSkipDuplicateNotify(kind, lead) {
    const now = Date.now();
    for (const [key, ts] of recentLeadNotifies) {
        if (now - ts > LEAD_DEDUPE_MS) recentLeadNotifies.delete(key);
    }
    const key = leadDedupeKey(kind, lead);
    const prev = recentLeadNotifies.get(key);
    if (prev && now - prev < LEAD_DEDUPE_MS) return true;
    recentLeadNotifies.set(key, now);
    return false;
}

async function deliverSalesLead({ kind, lead, rawFields, notifySubject, notifyHtml, replyTo, visitor }) {
    if (isTestLead(lead, rawFields)) {
        console.log(`[${kind}] testdata — geen sales-notificatie naar info@ (${lead.naam || ''}, ${lead.email || lead.telefoon || ''})`);
        return { ok: true, test: true };
    }
    if (!notifyIsSafe(notifySubject, notifyHtml, lead)) {
        // Productiemail 16 sep: subject "... — onbekend" + lege <table></table>.
        console.error(`[${kind}] geblokkeerd: onveilige notificatie (lege tabel, onbekend of ontbrekende contactgegevens)`);
        return { ok: false, blocked: true };
    }
    if (shouldSkipDuplicateNotify(kind, lead)) {
        console.log(`[${kind}] dubbele inzending binnen ${LEAD_DEDUPE_MS / 1000}s — tweede mail naar info@ overgeslagen`);
        return { ok: true, duplicate: true };
    }
    await sendEmail({
        to: NOTIFY_EMAIL,
        subject: notifySubject,
        html: notifyHtml,
        replyTo,
    });
    if (visitor && visitor.to) {
        await sendEmail(visitor);
    }
    return { ok: true };
}

// ---------------------------------------------------------------------------
// Formulier-endpoints: offerte, aanmelding, gratis checklist.
// Sturen (zodra geconfigureerd) altijd twee e-mails: een notificatie naar
// info@arbeidsdeskundig.com, en — als er een e-mailadres is ingevuld — een
// automatische bevestiging aan de aanvrager zelf.
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Vrijblijvende offerte als PDF — een bewust ánder, lichter traject dan
// "direct aanmelden" (dat blijft de volledige 6-stappen-wizard met
// ondertekening). Hier: gegevens in, meteen een PDF-offerte terug (download +
// e-mail), zonder enige verplichting.
// ---------------------------------------------------------------------------
const PDFDocument = require('pdfkit');

const OFFERTE_GROOTTE_LABELS = {
    'mkb-klein': 'MKB klein (minder dan 25 medewerkers)',
    'mkb-groot': 'MKB groot, tussenpersoon of arbodienst',
};
const OFFERTE_PRICE_TIERS = { 'mkb-klein': 1095, 'mkb-groot': 1195 };

function berekenOffertePrijs(grootte, vorm) {
    const basis = OFFERTE_PRICE_TIERS[grootte] || OFFERTE_PRICE_TIERS['mkb-klein'];
    const fysiekToeslag = vorm === 'Fysiek' ? 225 : 0;
    return { basis, fysiekToeslag, totaal: basis + fysiekToeslag };
}

function euro(bedrag) {
    return '€ ' + bedrag.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ---------------------------------------------------------------------------
// Oplopend offertenummer, per jaar (OFF-2026-0001, OFF-2026-0002, ...).
// Wordt bijgehouden in een JSON-bestand op schijf, zodat het nummer blijft
// doortellen tussen aanvragen door (in plaats van bijvoorbeeld een timestamp,
// die geen logische volgorde heeft).
//
// LET OP — Railway-specifiek: het bestandssysteem van een Railway-service is
// standaard *ephemeral*: het overleeft een herstart van de container, maar
// NIET een nieuwe deploy. Zonder een Railway Volume gekoppeld aan dit pad,
// begint de teller na elke deploy dus weer bij 1. Voor een garantie dat het
// nummer nooit meer terugspringt, koppel je in Railway een Volume aan
// bijvoorbeeld `/data` en verwijs je COUNTER_FILE daarnaartoe (regel hieronder).
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Offertenummer, per bedrijf (OFF-2026-0001-TestbedrijfBV). Het nummer telt op
// per bedrijf, niet globaal over alle klanten heen — dat is bewust: bij het
// huidige, ephemere bestandssysteem van Railway (overleeft een herstart, niet
// een nieuwe deploy) zou een globale teller na elke deploy weer bij 1 beginnen
// en zo de indruk wekken dat het steeds "onze allereerste offerte" is. Per
// bedrijf klopt "0001" bij een nieuwe klant echter altijd, deploy of niet — en
// vraagt hetzelfde bedrijf later nogmaals een offerte aan, dan telt het net zo
// netjes door (0002, 0003, ...), ook bij een andere contactpersoon.
// Zonder ingevulde bedrijfsnaam (bijv. een zzp'er) valt dit terug op de naam
// van de aanvrager, en anders op het e-mailadres.
// ---------------------------------------------------------------------------
const COUNTER_FILE = path.join(__dirname, 'data', 'offerte-counter.json');

function saniteerVoorNummer(tekst) {
    return (tekst || 'Klant')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // diakritische tekens eraf (é -> e)
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 24) || 'Klant';
}

function volgendOfferteNummer(klantBedrijf, klantNaam, klantEmail) {
    const jaar = new Date().getFullYear();
    // Sleutel voor de telling: bedrijfsnaam als die er is, anders naam, anders e-mail.
    const sleutelBron = (klantBedrijf || klantNaam || klantEmail || 'klant').trim().toLowerCase();
    const sleutel = sleutelBron.replace(/[^a-z0-9]/g, '');
    // Weergave in het nummer zelf: dezelfde voorkeursvolgorde.
    const weergaveNaam = klantBedrijf || klantNaam || 'Klant';

    let staat = {};
    try {
        staat = JSON.parse(fs.readFileSync(COUNTER_FILE, 'utf8'));
    } catch (e) {
        // Bestand bestaat nog niet (eerste keer) of is onleesbaar — begin leeg.
    }
    const huidig = staat[sleutel] && staat[sleutel].jaar === jaar ? staat[sleutel] : { jaar, laatsteNummer: 0 };
    huidig.laatsteNummer += 1;
    staat[sleutel] = huidig;
    try {
        fs.mkdirSync(path.dirname(COUNTER_FILE), { recursive: true });
        fs.writeFileSync(COUNTER_FILE, JSON.stringify(staat));
    } catch (e) {
        console.error('Kon offerte-teller niet wegschrijven:', e.message);
    }
    return 'OFF-' + jaar + '-' + String(huidig.laatsteNummer).padStart(4, '0') + '-' + saniteerVoorNummer(weergaveNaam);
}

function genereerOffertePdf(fields) {
    const naam = fields.naam || '';
    const bedrijf = fields.bedrijf || '';
    const email = fields.email || '';
    const telefoon = fields.telefoon || '';
    const grootte = fields.grootte || 'mkb-klein';
    const vorm = fields.vorm || 'Online';
    const omschrijving = fields.omschrijving || '';
    const { basis, fysiekToeslag, totaal } = berekenOffertePrijs(grootte, vorm);
    const vandaag = new Date();
    const geldigTot = new Date(vandaag.getTime() + 30 * 24 * 60 * 60 * 1000);
    const offerteNummer = volgendOfferteNummer(bedrijf, naam, email);
    const fmtDatum = (d) => d.toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' });

    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 56 });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const ink = '#12203A';
        const amber = '#D8A03D';
        const teal = '#1F6F5C';
        const muted = '#555555';

        if (MATCHVERMOGEN_LOGO) {
            const logoWidth = 160;
            const logoHeight = logoWidth / MATCHVERMOGEN_LOGO_RATIO;
            doc.image(MATCHVERMOGEN_LOGO, 56, 40, { width: logoWidth, height: logoHeight });
            doc.fillColor(ink).fontSize(15).font('Helvetica-Bold').text('Vrijblijvende offerte', 56, 40 + logoHeight + 14);
            doc.fillColor(muted).fontSize(9).font('Helvetica').text('Arbeidsdeskundig onderzoek, mede mogelijk gemaakt door arbeidsdeskundig.com', 56, 40 + logoHeight + 34);
        } else {
            // Terugvalvariant zolang er geen logo-bestand aanwezig is
            doc.fillColor(ink).fontSize(20).font('Helvetica-Bold').text('Matchvermogen B.V.', 56, 40);
            doc.fillColor(muted).fontSize(10).font('Helvetica').text('Vrijblijvende offerte, arbeidsdeskundig onderzoek, mede mogelijk gemaakt door arbeidsdeskundig.com', 56, 66);
        }

        doc.moveTo(56, 128).lineTo(doc.page.width - 56, 128).strokeColor(teal).lineWidth(2).stroke();
        doc.lineWidth(1);

        doc.fillColor(muted).fontSize(9).font('Helvetica')
            .text(`Offertenummer: ${offerteNummer}`, 56, 148)
            .text(`Datum: ${fmtDatum(vandaag)}`, 56, 162)
            .text(`Geldig tot: ${fmtDatum(geldigTot)}`, 56, 176)
            .text('Opgesteld door: Matchvermogen B.V.', 56, 190);

        doc.fillColor(ink).fontSize(11).font('Helvetica-Bold').text('Aanvrager', 56, 220);
        doc.fillColor(muted).fontSize(10).font('Helvetica')
            .text(naam || '-', 56, 236)
            .text(bedrijf || '-', 56, 250)
            .text(email || '-', 56, 264)
            .text(telefoon || '-', 56, 278);

        let y = 312;
        doc.fillColor(ink).fontSize(11).font('Helvetica-Bold').text('Onderzoek', 56, y);
        y += 20;
        const rows = [
            ['Dienst', 'Arbeidsdeskundig onderzoek'],
            ['Vorm', vorm === 'Fysiek' ? 'Fysiek, op locatie' : (vorm === 'Online' ? 'Online' : 'Nog te bepalen')],
            ['Optie', OFFERTE_GROOTTE_LABELS[grootte] || OFFERTE_GROOTTE_LABELS['mkb-klein']],
        ];
        rows.forEach(([k, v]) => {
            doc.fillColor(muted).fontSize(9.5).font('Helvetica').text(k, 56, y, { width: 150 });
            doc.fillColor(ink).fontSize(9.5).font('Helvetica-Bold').text(v, 210, y, { width: 320 });
            y += 18;
        });
        if (omschrijving) {
            y += 4;
            doc.fillColor(muted).fontSize(9.5).font('Helvetica').text('Omschrijving', 56, y, { width: 150 });
            doc.fillColor(ink).fontSize(9.5).font('Helvetica').text(omschrijving, 210, y, { width: 320 });
            y += Math.max(18, doc.heightOfString(omschrijving, { width: 320 }) + 6);
        }

        y += 20;
        doc.moveTo(56, y).lineTo(doc.page.width - 56, y).strokeColor('#C7CCC4').stroke();
        y += 20;

        doc.fillColor(ink).fontSize(11).font('Helvetica-Bold').text('Investering (excl. btw)', 56, y);
        y += 20;
        doc.fillColor(muted).fontSize(9.5).font('Helvetica').text('Arbeidsdeskundig onderzoek', 56, y);
        doc.fillColor(ink).fontSize(9.5).font('Helvetica').text(euro(basis), 400, y, { width: 130, align: 'right' });
        y += 18;
        if (fysiekToeslag) {
            doc.fillColor(muted).fontSize(9.5).font('Helvetica').text('Toeslag onderzoek op locatie', 56, y);
            doc.fillColor(ink).fontSize(9.5).font('Helvetica').text(euro(fysiekToeslag), 400, y, { width: 130, align: 'right' });
            y += 18;
        }
        y += 6;
        doc.moveTo(56, y).lineTo(doc.page.width - 56, y).strokeColor('#C7CCC4').stroke();
        y += 12;
        doc.fillColor(ink).fontSize(11).font('Helvetica-Bold').text('Totaal (excl. btw)', 56, y);
        doc.fillColor(ink).fontSize(11).font('Helvetica-Bold').text(euro(totaal), 400, y, { width: 130, align: 'right' });

        y += 50;
        if (PERSONAL_PHOTO) {
            const photoSize = 54;
            doc.save();
            doc.circle(56 + photoSize / 2, y + photoSize / 2, photoSize / 2).clip();
            doc.image(PERSONAL_PHOTO, 56, y, { width: photoSize, height: photoSize });
            doc.restore();
            doc.fillColor(ink).fontSize(9.5).font('Helvetica-Bold').text('Bedankt voor het aanvragen van deze offerte!', 56 + photoSize + 16, y + 4, { width: doc.page.width - 112 - photoSize - 16 });
            doc.fillColor(muted).fontSize(9).font('Helvetica').text('We gaan snel en graag voor je aan de slag.', 56 + photoSize + 16, y + 20, { width: doc.page.width - 112 - photoSize - 16 });
            y += photoSize + 24;
        }

        const kortingTekst = 'Vaste samenwerkingspartners, pilot, bulk of een stichting met meer dan 50 medewerkers: tot 8% korting. Die korting is geen vast bedrag. Combineer je het onderzoek met een spoor 2-traject, dan krijg je tot 10% op de spoor 2-trajectprijs, ofwel €200 à €400 per traject, afhankelijk van de trajectprijs. Dat kan van de prijs van het onderzoek af, zodat je soms ver onder de €1.000 uitkomt.';
        doc.fillColor(muted).fontSize(8.5).font('Helvetica').text(kortingTekst, 56, y, { width: doc.page.width - 112, lineBreak: true });
        y += doc.heightOfString(kortingTekst, { width: doc.page.width - 112 }) + 16;

        const disclaimerTekst = 'Deze offerte is geheel vrijblijvend en verplicht tot niets. Reactie op eventuele vervolgvragen meestal binnen 24 uur. ' +
            'Prijzen zijn exclusief btw. Aan deze offerte kunnen geen rechten worden ontleend na de vermelde geldigheidsdatum.';
        doc.fillColor(muted).fontSize(8.5).font('Helvetica').text(disclaimerTekst, 56, y, { width: doc.page.width - 112, lineBreak: true });
        y += doc.heightOfString(disclaimerTekst, { width: doc.page.width - 112 }) + 40;

        doc.moveTo(56, y).lineTo(doc.page.width - 56, y).strokeColor('#C7CCC4').stroke();
        y += 10;
        doc.fillColor(muted).fontSize(8).font('Helvetica').text(
            'Matchvermogen B.V. · Losplaats 16d, 5404 NJ Uden · 085 087 0307 · info@arbeidsdeskundig.com · KVK 85849618',
            56, y, { width: doc.page.width - 112, align: 'center' },
        );

        doc.end();
    });
}

app.post('/api/offerte-pdf', async (req, res) => {
    if (dropSpam(req, res, 'offerte-pdf')) return;
    console.log('[offerte-pdf] verzoek ontvangen');
    const fields = req.body || {};
    const parsed = validateOfferteLead(fields);
    if (!parsed.ok) {
        console.log('[offerte-pdf] verplichte velden ontbreken, 400');
        return rejectLead(res, parsed);
    }
    const lead = parsed.lead;

    try {
        console.log('[offerte-pdf] PDF genereren...');
        const pdfBuffer = await genereerOffertePdf({
            naam: lead.naam,
            bedrijf: lead.bedrijf,
            email: lead.email,
            telefoon: lead.telefoon,
            grootte: lead.grootte || 'midden',
            vorm: lead.vorm || 'Online',
            omschrijving: lead.omschrijving,
        });
        console.log('[offerte-pdf] PDF klaar,', pdfBuffer.length, 'bytes');
        const pdfBase64 = pdfBuffer.toString('base64');
        const voornaam = lead.naam.split(' ')[0] || 'daar';
        const attachments = [{ filename: 'offerte-arbeidsdeskundig-onderzoek.pdf', content: pdfBase64 }];

        // De PDF gaat rechtstreeks als bestand terug (geen JSON/base64-omweg meer).
        // Dat scheelt ~33% aan bytes, en sluit uit dat een onderweg afgekapte
        // respons ooit nog als "unexpected end of JSON input" kan verschijnen —
        // er wordt voor de PDF zelf nergens meer JSON geparsed.
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="offerte-arbeidsdeskundig-onderzoek.pdf"');
        res.setHeader('X-Voornaam', encodeURIComponent(voornaam));
        res.setHeader('Access-Control-Expose-Headers', 'X-Voornaam');
        res.send(pdfBuffer);
        console.log('[offerte-pdf] PDF-bestand verstuurd naar browser');

        sendEmail({
            to: lead.email,
            subject: 'Je vrijblijvende offerte, arbeidsdeskundig.com',
            html: `<p>Bedankt, ${escapeHtml(voornaam)}. Hierbij je vrijblijvende offerte als PDF. Geen verplichtingen: neem gerust de tijd, en stel vooral vragen als iets niet duidelijk is.</p>`,
            attachments,
        }).then(() => console.log('[offerte-pdf] e-mail naar aanvrager verstuurd')).catch((err) => console.error('[offerte-pdf] e-mail naar aanvrager mislukt:', err));

        if (!isTestLead(lead, fields) && !shouldSkipDuplicateNotify('offerte-pdf', lead)) {
            sendEmail({
                to: NOTIFY_EMAIL,
                subject: `Nieuwe PDF-offerte gegenereerd: ${lead.naam}`,
                html: `<h2>Vrijblijvende offerte gegenereerd via arbeidsdeskundig.com</h2><table>${fieldsToHtml(offerteMailFields({ ...lead, bron: lead.bron || 'offerte-pdf' }))}</table>`,
                replyTo: lead.email,
                attachments,
            }).then(() => console.log('[offerte-pdf] notificatiemail verstuurd')).catch((err) => console.error('[offerte-pdf] notificatiemail mislukt:', err));
        } else {
            console.log('[offerte-pdf] testdata of duplicaat — geen sales-notificatie');
        }
    } catch (err) {
        console.error('[offerte-pdf] FOUT tijdens verwerking:', err);
        if (!res.headersSent) {
            res.status(500).json({ ok: false, error: 'Er ging iets mis bij het genereren van de offerte: ' + (err && err.message ? err.message : 'onbekende fout') });
        }
    }
});

app.post('/api/offerte', async (req, res) => {
    if (dropSpam(req, res, 'offerte')) return;
    const fields = req.body || {};
    const parsed = validateOfferteLead(fields);
    if (!parsed.ok) {
        console.log('[offerte] afgewezen:', parsed.errors.join('; '));
        return rejectLead(res, parsed);
    }
    const lead = parsed.lead;
    const voornaam = lead.naam.split(' ')[0] || 'daar';
    const delivered = await deliverSalesLead({
        kind: 'offerte',
        lead,
        rawFields: fields,
        notifySubject: `Nieuwe offerteaanvraag: ${lead.naam}`,
        notifyHtml: `<h2>Nieuwe offerteaanvraag via arbeidsdeskundig.com</h2><table>${fieldsToHtml(offerteMailFields(lead))}</table>`,
        replyTo: lead.email,
        visitor: {
            to: lead.email,
            subject: 'Bedankt voor je offerteaanvraag, arbeidsdeskundig.com',
            html: `<p>Bedankt, ${escapeHtml(voornaam)}. We hebben je offerteaanvraag ontvangen en nemen binnen 24 uur contact met je op.</p>`,
        },
    });
    if (delivered.blocked) {
        return res.status(500).json({ ok: false, error: 'De aanvraag is ontvangen maar kon niet veilig worden doorgestuurd. Probeer het opnieuw of bel ons.' });
    }
    res.json({ ok: true, test: !!delivered.test });
});

app.post('/api/aanmelden', async (req, res) => {
    if (dropSpam(req, res, 'aanmelden')) return;
    const fields = req.body || {};
    const parsed = validateAanmeldLead(fields);
    if (!parsed.ok) {
        console.log('[aanmelden] afgewezen:', parsed.errors.join('; '));
        return rejectLead(res, parsed);
    }
    const lead = parsed.lead;
    const voornaam = lead.naam.split(' ')[0] || 'daar';
    const notifyFields = {
        Aanvraag: 'Aanmelding',
        'Type dienstverlening': lead.dienst,
        Wet: lead.wet,
        Onderzoeksvorm: lead.vorm,
        Bedrijfsgrootte: OFFERTE_GROOTTE_LABELS[lead.grootte] || lead.grootte,
        'Naam aanvrager': lead.naam,
        'E-mail aanvrager': lead.email,
        'Telefoon aanvrager': lead.telefoon,
        'Spoor 2 aangevraagd': lead.spoor2 ? 'Ja' : 'Nee',
        ...leftoverFormFields(fields, [
            'dienst', 'wet', 'vorm', 'grootte', 'naam', 'email', 'telefoon', 'spoor2',
            'chk-spoor2', 'inp-aanvrager-naam', 'inp-aanvrager-email', 'inp-aanvrager-tel',
            'bron', 'aanvraagtype',
        ]),
    };

    const delivered = await deliverSalesLead({
        kind: 'aanmelden',
        lead,
        rawFields: fields,
        notifySubject: `Nieuwe aanmelding${lead.spoor2 ? ' (incl. Spoor 2)' : ''}: ${lead.naam}`,
        notifyHtml: `<h2>Nieuwe aanmelding via arbeidsdeskundig.com</h2><table>${fieldsToHtml(notifyFields)}</table>`,
        replyTo: lead.email,
        visitor: {
            to: lead.email,
            subject: 'Bedankt voor je aanmelding, arbeidsdeskundig.com',
            html: `<p>Bedankt, ${escapeHtml(voornaam)}. We hebben je aanmelding ontvangen en pakken dit binnen 24 uur op.</p>`,
        },
    });
    if (delivered.blocked) {
        return res.status(500).json({ ok: false, error: 'De aanvraag is ontvangen maar kon niet veilig worden doorgestuurd. Probeer het opnieuw of bel ons.' });
    }
    res.json({ ok: true, test: !!delivered.test });
});

app.post('/api/checklist', async (req, res) => {
    if (dropSpam(req, res, 'checklist')) return;
    const fields = req.body || {};
    const parsed = validateChecklistLead(fields);
    if (!parsed.ok) {
        console.log('[checklist] afgewezen:', parsed.errors.join('; '));
        return rejectLead(res, parsed);
    }
    const lead = parsed.lead;

    const delivered = await deliverSalesLead({
        kind: 'checklist',
        lead,
        rawFields: fields,
        notifySubject: `Checklist aangevraagd: ${lead.naam}`,
        notifyHtml: `<h2>Gratis checklist aangevraagd via arbeidsdeskundig.com</h2><table>${fieldsToHtml({ Aanvraag: 'Checklist', Dienst: lead.dienst, Naam: lead.naam, 'E-mail': lead.email })}</table>`,
        replyTo: lead.email,
        visitor: {
            to: lead.email,
            subject: 'Je gratis checklist, arbeidsdeskundig.com',
            html: `<p>Bedankt, ${escapeHtml(lead.naam)}. Hierbij de checklist waar je om vroeg.</p>`,
        },
    });
    if (delivered.blocked) {
        return res.status(500).json({ ok: false, error: 'De aanvraag is ontvangen maar kon niet veilig worden doorgestuurd. Probeer het opnieuw of bel ons.' });
    }
    res.json({ ok: true, test: !!delivered.test });
});

app.post('/api/bel-me-terug', async (req, res) => {
    if (dropSpam(req, res, 'bel-me-terug')) return;
    const fields = req.body || {};
    const parsed = validateBelMeTerugLead(fields);
    if (!parsed.ok) {
        console.log('[bel-me-terug] afgewezen:', parsed.errors.join('; '));
        return rejectLead(res, parsed);
    }
    const lead = parsed.lead;

    console.log('[bel-me-terug] verzoek ontvangen van', lead.naam);
    try {
        await deliverSalesLead({
            kind: 'bel-me-terug',
            lead,
            rawFields: fields,
            notifySubject: `Bel-me-terug verzoek: ${lead.naam}`,
            notifyHtml: `<h2>Iemand wil teruggebeld worden</h2><table>${fieldsToHtml({
                Aanvraag: 'Bel-me-terug',
                Dienst: lead.dienst,
                Naam: lead.naam,
                Telefoonnummer: lead.telefoon,
                'E-mail': lead.email,
                Moment: lead.moment,
            })}</table>`,
        });
    } catch (err) {
        console.error('[bel-me-terug] e-mail mislukt:', err);
        // Validatie is al geslaagd; een falende notificatiemail is voor ons om
        // op te lossen. De bezoeker krijgt hieronder alsnog ok:true.
    }
    res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Chatbot + contactknop (PREVIEW, standaard UIT). Zie chat/index.js.
// Aan met CHAT_WIDGET_ENABLED=true; xAI-sleutel alleen via XAI_API_KEY (Railway
// variable). De kennis komt uitsluitend van deze site: llms.txt, de site-FAQ en
// de kennisbanklijst. Leads gaan via deliverSalesLead (zelfde mailflow als
// /api/offerte); het formulier in de chat post naar /api/offerte met bron "chat".
// ---------------------------------------------------------------------------
advies.register(app, {
    deliverSalesLead,
    fieldsToHtml,
    escapeHtml,
    formSpam,
    rejectLead,
});

const chat = createChat({
    getKnowledge: () => ({ llmsTxt: buildLlmsTxt(), faqs: siteFaqs, posts }),
    deliverLead: deliverSalesLead,
    escapeHtml,
    fieldsToHtml,
});
chat.register(app);

// Google Search Console eigendomsverificatie (HTML-bestandsmethode). De inhoud
// moet exact overeenkomen met wat Google in het te downloaden bestand zet.
app.get('/googlea9befd16dd1488a4.html', (req, res) => {
    res.type('text/plain').send('google-site-verification: googlea9befd16dd1488a4.html');
});

// Nieuw verificatiebestand in de site-root. Letterlijk het bestand serveren:
// 200, exacte body, geen SPA-fallback en geen extra redirect (www/https en
// trailing slash blijven zoals de middleware hierboven ze al afhandelt).
app.get('/googleac4843348bb6bad7.html', (req, res) => {
    res.status(200).type('text/plain').send(
        fs.readFileSync(path.join(__dirname, 'public', 'googleac4843348bb6bad7.html'), 'utf8')
    );
});

app.get('/healthz', (req, res) => res.status(200).send('ok'));

// ---------------------------------------------------------------------------
// 404 — een eigen, simpele pagina (geen hergebruik van de homepage-SPA), zodat
// deze niet als near-duplicate van de homepage wordt gezien en de bezoeker
// meteen ziet dat de gevraagde pagina niet bestaat.
// ---------------------------------------------------------------------------
app.use((req, res) => {
    const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Pagina niet gevonden | Arbeidsdeskundig.com</title>
<meta name="robots" content="noindex, follow">
<style>
  body{font-family:Arial,sans-serif; background:#EDEFEA; color:#12203A; margin:0; display:flex; align-items:center; justify-content:center; min-height:100vh; text-align:center; padding:24px;}
  .box{max-width:480px;}
  h1{font-size:2.2rem; margin-bottom:8px;}
  p{color:#4A5568; line-height:1.6;}
  a{display:inline-block; margin-top:20px; background:#D8A03D; color:#12203A; padding:12px 22px; border-radius:2px; text-decoration:none; font-weight:600;}
</style>
</head>
<body>
  <div class="box">
    <h1>404: Pagina niet gevonden</h1>
    <p>De pagina <code>${escapeHtml(req.path)}</code> bestaat niet (meer). Mogelijk is de link verouderd of is er een typefout gemaakt.</p>
    <a href="/">Terug naar de homepage</a>
  </div>
</body>
</html>`;
    res.status(404).set({
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': 'noindex, follow',
    }).send(html);
});

// Vangnet: een throw in een route mag nooit een onduidelijke proxy-500 worden
// zonder logregel. Sitemap heeft zijn eigen try/catch en hoort hier niet te komen.
app.use((err, req, res, next) => {
    console.error('[express] Onverwachte fout op', req.method, req.path, err);
    if (res.headersSent) return next(err);
    if (req.path === '/sitemap.xml') {
        const fallback = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrlEl(absoluteUrl('/'), { changefreq: 'weekly', priority: '1.0', lastmod: staticLastmod('/') })}\n</urlset>`;
        return sendSitemap(res, fallback);
    }
    res.status(500).type('txt').send('Internal Server Error');
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`arbeidsdeskundig.com draait op poort ${PORT}`);
    });
}

module.exports = { app };
