/**
 * Local check for the tabbed newsreel page. Fixture data only.
 *   node scripts/reel-nofilters-check.mjs
 *
 * Serves the repo root plus a fixture reel API, drives both tabs, every link
 * form, search with the other-reel line, and the new-post dot. Writes
 * docs/reel-v2/tabs/*.png and report.json.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(root, 'docs', 'reel-v2', 'tabs');
const requireFromApi = createRequire('C:/Users/tgaut/eod-api/package.json');
const playwright = requireFromApi('playwright-core');
const CHROME = 'C:/Users/tgaut/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';

const TODAY = '2026-12-14';

function at(day, hour, minute) {
  // Pacific wall clock on a December 2026 day, returned as an ISO instant.
  return new Date(Date.UTC(2026, 11, day, hour + 8, minute || 0)).toISOString();
}

const pageSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000">
  <rect width="100%" height="100%" fill="#f7f4ea"/>
  <text x="40" y="80" font-size="28" font-family="sans-serif">Vendor planogram</text>
  <text x="40" y="140" font-size="20" font-family="sans-serif">Store 23 - Bay 4 - 12 feet</text>
  <text x="40" y="190" font-size="20" font-family="sans-serif">UPC 0004151200123</text>
</svg>`;

function fixture(over) {
  return {
    summary: '',
    summaryShort: '',
    html: '',
    periodWeeks: [],
    appliesFrom: null,
    appliesTo: null,
    updatedAt: null,
    changeLine: '',
    documents: [],
    tables: [],
    tracking: [],
    images: [],
    whatChanged: [],
    earlierVersions: [],
    translations: null,
    ...over,
  };
}

const explicit = [
  fixture({
    slug: 'store-19-wufers-shipper',
    reel: 'cp',
    title: 'Store 19 Wufers shipper and endcap clip strips',
    summary: 'Set the Wufers shipper at the endcap and clip the strips.',
    summaryShort: 'Store 19 endcap: Wufers shipper plus clip strips.',
    html: '<p>Build the Wufers shipper on the pet endcap at store 19. Clip the strips to the shelf edge.</p>',
    stores: ['19'],
    periodWeek: 'P12W2',
    periodWeeks: ['P12W2'],
    appliesFrom: '2026-12-14',
    appliesTo: '2026-12-24',
    sentAt: at(14, 7, 10),
  }),
  fixture({
    slug: 'wing-panel-shipment',
    reel: 'cp',
    title: 'Wing panel shipment',
    summary: 'Wing panel cases ship to the stores below.',
    summaryShort: 'Wing panels shipped. Tracking is on the post.',
    html: '<p>The wing panel cases ship to the stores below. Check the count against the table.</p>',
    stores: ['23', '28'],
    periodWeek: 'P12W2',
    periodWeeks: ['P12W2'],
    appliesFrom: '2026-12-09',
    appliesTo: '2026-12-20',
    sentAt: at(13, 9, 5),
    tables: [{
      title: 'Cases',
      columns: ['Item', 'Qty'],
      rows: [
        { store: '23', cells: ['Wing panel', '4'] },
        { store: '28', cells: ['Wing panel', '2'] },
      ],
    }],
    tracking: [{
      store: '23', carrier: 'UPS', number: '1Z999AA10123456784',
      url: 'https://www.ups.com/track?tracknum=1Z999AA10123456784', status: 'In transit',
    }],
  }),
  fixture({
    slug: 'bread-bay-store-23',
    reel: 'kompass',
    title: 'Bread bay at store 23',
    summary: 'The bread bay is 16 feet.',
    summaryShort: 'Store 23 bread bay is 16 feet.',
    html: '<p>Set the bread bay at store 23 to 16 feet. Add UPC 0004151200123.</p>',
    stores: ['23'],
    periodWeek: 'P12W2',
    periodWeeks: ['P12W2'],
    appliesFrom: '2026-12-07',
    appliesTo: '2026-12-18',
    sentAt: at(9, 14, 14),
    updatedAt: at(12, 10, 42),
    changeLine: 'Bread bay: 12 feet -> 16 feet',
    documents: [{
      id: 1, kind: 'source', title: 'Bread planogram', downloadUrl: '/preview/notice.pdf',
      pages: [{ page: 1, imageUrl: '/preview/page.svg', text: 'Store 23 Bay 4 12 feet' }],
    }],
    whatChanged: [{
      at: at(12, 10, 42), open: true,
      lines: [
        { text: 'Bread bay: 12 feet -> 16 feet' },
        { text: 'Added UPC: 0004151200123' },
      ],
      previous: [{ label: 'Bread bay', value: '12 feet' }],
    }],
    earlierVersions: [{ rev: 1, at: at(9, 14, 14), title: 'Bread bay at store 23', html: '<p>Set the bay to 12 feet.</p>' }],
    translations: { pt: { title: 'Baia de pao na loja 23', summaryShort: 'A baia tem 16 pes.', htmlBody: '<p>Ajuste a baia para 16 pes.</p>' } },
  }),
  fixture({
    slug: 'kompass-reset-store-53',
    reel: 'kompass',
    title: 'Store 53 reset walk',
    summary: 'Walk the reset at store 53 with the lead.',
    summaryShort: 'Store 53 reset walk with the lead.',
    html: '<p>Walk the reset at store 53 before the store opens.</p>',
    stores: ['53'],
    periodWeek: 'P12W2',
    periodWeeks: ['P12W2'],
    appliesFrom: '2026-12-10',
    appliesTo: '2026-12-19',
    sentAt: at(12, 8, 0),
  }),
  fixture({
    slug: 'cp-checklist-store-31',
    reel: 'cp',
    title: 'Central Pet checklist for store 31',
    summary: 'Run the checklist at store 31 on Tuesday.',
    summaryShort: 'Store 31 checklist runs Tuesday.',
    html: '<p>Run the Central Pet checklist at store 31 on Tuesday.</p>',
    stores: ['31'],
    periodWeek: 'P12W2',
    periodWeeks: ['P12W2'],
    appliesFrom: '2026-12-08',
    appliesTo: '2026-12-18',
    sentAt: at(11, 19, 0),
  }),
];


// Filler so each reel pages, and the archive is reachable by scrolling.
const filler = [];
for (let i = 0; i < 30; i += 1) {
  const day = 13 - (i % 6);
  const store = String([23, 28, 49, 215, 391, 459][i % 6]);
  filler.push(fixture({
    slug: `notice-${i + 1}`,
    reel: i % 3 === 0 ? 'cp' : 'kompass',
    title: `Notice ${i + 1} for store ${store}`,
    summary: `Follow the direction for store ${store}.`,
    summaryShort: `Direction ${i + 1} for the store.`,
    html: `<p>Direction ${i + 1}. Work the reset and send the after photos.</p>`,
    stores: [store],
    periodWeek: i % 2 ? 'P12W2' : 'P12W1',
    periodWeeks: [i % 2 ? 'P12W2' : 'P12W1'],
    appliesFrom: `2026-12-${String(day).padStart(2, '0')}`,
    appliesTo: '2026-12-20',
    sentAt: at(day, 8 + (i % 8), (i * 7) % 60),
  }));
}
for (let i = 0; i < 10; i += 1) {
  filler.push(fixture({
    slug: `archived-notice-${i + 1}`,
    reel: i % 2 ? 'cp' : 'kompass',
    title: `Archived notice ${i + 1}`,
    summary: 'This notice has expired.',
    summaryShort: `Expired direction ${i + 1}.`,
    html: `<p>Expired direction ${i + 1}.</p>`,
    stores: [String([19, 31, 53, 163][i % 4])],
    periodWeek: 'P11W4',
    periodWeeks: ['P11W4'],
    appliesFrom: `2026-11-${String(20 + i).padStart(2, '0')}`,
    appliesTo: `2026-12-${String(2 + i).padStart(2, '0')}`,
    sentAt: at(1 + i, 9, 30),
  }));
}

const posts = explicit.concat(filler);

function activity(post) {
  const posted = Date.parse(post.sentAt || '') || 0;
  const updated = Date.parse(post.updatedAt || '') || 0;
  return Math.max(posted, updated);
}

function statusOf(post) {
  if (post.appliesTo && post.appliesTo < TODAY) return 'expired';
  if (post.updatedAt) return 'updated';
  return 'active';
}

function blob(post) {
  return [post.title, post.summary, post.summaryShort, post.html, (post.stores || []).join(' ')]
    .join(' ').replace(/<[^>]+>/g, ' ').toLowerCase();
}

function matchesText(post, q) {
  return blob(post).includes(String(q || '').toLowerCase());
}

function reelPosts(reel) {
  return posts.filter((post) => post.reel === reel);
}

function card(post, q) {
  const status = statusOf(post);
  const text = q ? blob(post) : '';
  const rank = q ? 200 + (String(post.title).toLowerCase().includes(q) ? 200 : 0) : 0;
  const hitAt = q ? text.indexOf(q) : -1;
  return {
    slug: post.slug,
    reel: post.reel,
    program: post.reel,
    subject: post.title,
    title: post.title,
    summary: post.summary,
    summaryShort: post.summaryShort,
    stores: post.stores,
    appliesFrom: post.appliesFrom,
    appliesTo: post.appliesTo,
    periodWeek: post.periodWeek,
    periodWeeks: post.periodWeeks,
    sentAt: post.sentAt,
    updatedAt: post.updatedAt,
    status,
    changeLine: status === 'updated' ? post.changeLine : '',
    filedPath: '',
    textRank: rank,
    snippet: hitAt >= 0 ? text.slice(Math.max(0, hitAt - 20), hitAt + 60) : '',
    matchWhere: hitAt >= 0 ? 'body' : '',
    previousMatch: false,
  };
}

function feed(params) {
  const scope = params.get('scope') === 'older' ? 'older' : 'active';
  const program = params.get('program') || '';
  const q = String(params.get('q') || '').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(params.get('limit')) || 20, 1), 50);
  const offset = Math.max(Number(params.get('offset')) || 0, 0);
  let rows = posts.filter((post) => (scope === 'older'
    ? statusOf(post) === 'expired'
    : statusOf(post) !== 'expired'));
  if (program) rows = rows.filter((post) => post.reel === program);
  if (q) rows = rows.filter((post) => matchesText(post, q));
  rows = rows.slice().sort((a, b) => {
    if (q) {
      const diff = (Number(card(b, q).textRank) || 0) - (Number(card(a, q).textRank) || 0);
      if (diff) return diff;
    }
    return activity(b) - activity(a);
  });
  return {
    ok: true,
    posts: rows.slice(offset, offset + limit).map((post) => card(post, q)),
    total: rows.length,
    scope,
    query: q,
  };
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      const json = (body, code) => {
        res.statusCode = code || 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
      };
      if (url.pathname === '/api/reel/meta') {
        return json({
          ok: true,
          programs: [{ id: 'kompass', label: 'Kompass' }, { id: 'cp', label: 'Central Pet' }],
          stores: [{ number: '23', city: 'Bellevue', district: '8' }],
          districts: [{ id: '8', label: 'District 8' }],
          weeks: ['P12W2', 'P12W1'],
          today: TODAY,
        });
      }
      if (url.pathname === '/api/reel/viewer') return json({ ok: true, stores: [] });
      if (url.pathname === '/api/reel/feed') return json(feed(url.searchParams));
      const postMatch = url.pathname.match(/^\/api\/reel\/post\/([^/]+)$/);
      if (postMatch) {
        const slug = decodeURIComponent(postMatch[1]);
        const post = posts.find((row) => row.slug === slug);
        if (!post) return json({ ok: false }, 404);
        return json({ ok: true, post: { ...post, status: statusOf(post) } });
      }
      if (url.pathname === '/preview/page.svg') {
        res.setHeader('Content-Type', 'image/svg+xml');
        return res.end(pageSvg);
      }
      if (url.pathname === '/auth-gate.js') {
        res.setHeader('Content-Type', 'text/javascript');
        return res.end('window.dumpBinAuthFetch=function(u,o){return fetch(u,o)};');
      }
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, rel.replace(/^\/+/, ''));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.statusCode = 404;
        return res.end('missing');
      }
      res.end(fs.readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}



const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail: detail === undefined ? '' : String(detail) });
  if (!pass) console.log(`FAIL ${name}${detail ? ' :: ' + detail : ''}`);
}

const STAMP = /^(Posted|Updated) [A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}(, \d{4})?, \d{1,2}:\d{2} (AM|PM)$/;
const AGO = /\b(ago|today|yesterday|just now)\b/i;
const OTHER_LINE = /^(\d+) more in (Kompass|Central Pet)$/;

const expected = { kompass: reelPosts('kompass').length, cp: reelPosts('cp').length };
const slugSet = {
  kompass: new Set(reelPosts('kompass').map((post) => post.slug)),
  cp: new Set(reelPosts('cp').map((post) => post.slug)),
};

async function open(browser, base, route, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(base + route, { waitUntil: 'networkidle' });
  if (/[?&]p=/.test(route)) {
    await page.waitForSelector('#post h2');
  } else {
    await page.waitForSelector('#cards-kompass .card, #cards-cp .card, #cards-kompass .empty, #cards-cp .empty');
  }
  await page.waitForTimeout(250);
  return page;
}

async function tabState(page) {
  return page.evaluate(() => {
    const on = document.querySelector('.tab.is-on');
    const dotOn = (reel) => {
      const node = document.querySelector('.tab[data-reel="' + reel + '"] .dot');
      return Boolean(node) && !node.hidden && getComputedStyle(node).display !== 'none';
    };
    const other = document.getElementById('otherReel');
    return {
      reel: on ? on.getAttribute('data-reel') : '',
      kompassHidden: document.getElementById('feed-kompass').hidden,
      cpHidden: document.getElementById('feed-cp').hidden,
      dots: { kompass: dotOn('kompass'), cp: dotOn('cp') },
      q: document.getElementById('q').value,
      other: other.hidden ? '' : other.textContent.trim(),
      otherReel: other.hidden ? '' : other.getAttribute('data-reel'),
      search: location.search,
      scrollY: Math.round(window.scrollY),
    };
  });
}

async function slugs(page, reel) {
  return page.$$eval('#cards-' + reel + ' .card', (nodes) => nodes.map((node) => node.getAttribute('data-slug')));
}

async function loadReel(page, reel, total) {
  for (let i = 0; i < 20; i += 1) {
    const before = (await page.$$('#cards-' + reel + ' .card')).length;
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(320);
    const after = (await page.$$('#cards-' + reel + ' .card')).length;
    if (after === before || after >= total) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
}


const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;
console.log(base);
const browser = await playwright.chromium.launch({
  headless: true,
  executablePath: fs.existsSync(CHROME) ? CHROME : undefined,
});

// Every old link form lands on the right reel, or on that post's reel.
const linkForms = [
  { route: '/newsreel/?reel=kompass', reel: 'kompass', slug: '' },
  { route: '/newsreel/?reel=cp', reel: 'cp', slug: '' },
  { route: '/newsreel/?reel=kompass&p=bread-bay-store-23', reel: 'kompass', slug: 'bread-bay-store-23' },
  { route: '/newsreel/?reel=cp&p=wing-panel-shipment', reel: 'cp', slug: 'wing-panel-shipment' },
  { route: '/newsreel/?p=bread-bay-store-23', reel: 'kompass', slug: 'bread-bay-store-23' },
  { route: '/central-pet/updates/?p=wing-panel-shipment', reel: 'cp', slug: 'wing-panel-shipment' },
  { route: '/newsreel-preview/?reel=cp', reel: 'cp', slug: '' },
];
for (const form of linkForms) {
  const formPage = await open(browser, base, form.route, 360, 740);
  const tab = await tabState(formPage);
  check(`${form.route} opens the ${form.reel} reel`, tab.reel === form.reel, tab.reel);
  check(`${form.route} keeps the reel in the address`,
    new URLSearchParams(tab.search).get('reel') === form.reel, tab.search);
  if (form.slug) {
    const postOpen = await formPage.$eval('#post', (node) => !node.hidden);
    const title = await formPage.$eval('#post h2', (node) => node.textContent.trim());
    const p = new URLSearchParams(formPage.url().split('?').slice(1).join('?')).get('p');
    check(`${form.route} opens the post`, postOpen && title.length > 0, title);
    check(`${form.route} keeps p in the address`, p === form.slug, String(p));
  } else {
    const list = await slugs(formPage, form.reel);
    const otherReelId = form.reel === 'kompass' ? 'cp' : 'kompass';
    const other = await slugs(formPage, otherReelId);
    check(`${form.route} shows only ${form.reel} posts`,
      list.length > 0 && list.every((slug) => slugSet[form.reel].has(slug)), list.slice(0, 3).join(','));
    check(`${form.route} keeps the other reel out of view`, other.length === 0, String(other.length));
  }
  await formPage.close();
}

// Tabs: two, half the width on a phone, the current one marked, nothing else.
const page = await open(browser, base, '/newsreel/?reel=kompass', 360, 740);
const tabBoxes = await page.evaluate(() => Array.from(document.querySelectorAll('.tab')).map((tab) => {
  const box = tab.getBoundingClientRect();
  return {
    reel: tab.getAttribute('data-reel'),
    width: Math.round(box.width),
    on: tab.classList.contains('is-on'),
    selected: tab.getAttribute('aria-selected'),
  };
}));
check('there are two tabs', tabBoxes.length === 2 && tabBoxes[0].reel === 'kompass' && tabBoxes[1].reel === 'cp',
  tabBoxes.map((tab) => tab.reel).join(','));
check('each tab is half the width on a phone',
  Math.abs(tabBoxes[0].width - tabBoxes[1].width) <= 2 && tabBoxes[0].width >= 140,
  tabBoxes.map((tab) => tab.width).join('/'));
check('the current tab is marked',
  tabBoxes[0].on && tabBoxes[0].selected === 'true' && !tabBoxes[1].on && tabBoxes[1].selected === 'false',
  JSON.stringify(tabBoxes));
const topControls = await page.evaluate(() => Array.from(document.querySelectorAll('.top button, .top input, .top select, .top a'))
  .map((node) => node.id || node.getAttribute('data-reel') || node.className));
check('the tabs and the search are the only controls', topControls.length === 4, topControls.join('|'));
const filterNodes = await page.$$eval(
  '#chips, #sheet, #filterBtn, #mineBtn, #allBtn, #olderBtn, #week, #storeList, .chips, .sheet, .store-list',
  (nodes) => nodes.length,
);
check('no filter control is left', filterNodes === 0, String(filterNodes));

// Each reel is its own feed: only its posts, newest first, expired kept.
const byslug = new Map(posts.map((post) => [post.slug, post]));
function orderedByActivity(list) {
  for (let i = 1; i < list.length; i += 1) {
    const prev = byslug.get(list[i - 1]);
    const next = byslug.get(list[i]);
    if (prev && next && activity(next) > activity(prev)) return false;
  }
  return true;
}
function cardsOf(selector) {
  return page.$$eval(selector, (nodes) => nodes.map((node) => ({
    slug: node.getAttribute('data-slug'),
    stamp: node.querySelector('.stamp') ? node.querySelector('.stamp').textContent.trim() : '',
    expired: node.classList.contains('is-expired'),
    badges: Array.from(node.querySelectorAll('.badge')).map((badge) => badge.textContent),
    opacity: Number(getComputedStyle(node).opacity),
    chips: Array.from(node.querySelectorAll('.store-chip')).map((chip) => chip.textContent),
  })));
}

await loadReel(page, 'kompass', expected.kompass);
const kompassSlugs = await slugs(page, 'kompass');
const kompassCards = await cardsOf('#cards-kompass .card');
check('the Kompass reel loads every post on scroll',
  kompassSlugs.length === expected.kompass, `${kompassSlugs.length}/${expected.kompass}`);
check('the Kompass reel shows only Kompass posts',
  kompassSlugs.every((slug) => slugSet.kompass.has(slug)));
check('every Kompass card carries a full date and time',
  kompassCards.every((row) => STAMP.test(row.stamp)),
  (kompassCards.find((row) => !STAMP.test(row.stamp)) || {}).stamp);
check('no card uses a relative time', kompassCards.every((row) => !AGO.test(row.stamp)));
check('cards do not repeat the program', (await page.$$eval('.card .program', (nodes) => nodes.length)) === 0);
check('expired posts stay in the Kompass reel, dimmed and badged',
  kompassCards.some((row) => row.expired)
    && kompassCards.filter((row) => row.expired).every((row) => row.opacity < 1 && row.badges.includes('Expired')),
  String(kompassCards.filter((row) => row.expired).length));
check('the Kompass reel is newest activity first', orderedByActivity(kompassSlugs));

await page.click('.tab[data-reel="cp"]');
await page.waitForTimeout(600);
const cpTabState = await tabState(page);
check('the Central Pet tab opens its own feed',
  cpTabState.cpHidden === false && cpTabState.kompassHidden === true && (await slugs(page, 'cp')).length > 0,
  `${cpTabState.cpHidden}/${cpTabState.kompassHidden}`);
await loadReel(page, 'cp', expected.cp);
const cpSlugs = await slugs(page, 'cp');
const cpCards = await cardsOf('#cards-cp .card');
check('the Central Pet reel loads every post on scroll',
  cpSlugs.length === expected.cp, `${cpSlugs.length}/${expected.cp}`);
check('the Central Pet reel shows only Central Pet posts',
  cpSlugs.every((slug) => slugSet.cp.has(slug)));
check('every Central Pet card carries a full date and time',
  cpCards.every((row) => STAMP.test(row.stamp)),
  (cpCards.find((row) => !STAMP.test(row.stamp)) || {}).stamp);
check('expired posts stay in the Central Pet reel, dimmed and badged',
  cpCards.some((row) => row.expired)
    && cpCards.filter((row) => row.expired).every((row) => row.opacity < 1 && row.badges.includes('Expired')),
  String(cpCards.filter((row) => row.expired).length));
check('the Central Pet reel is newest activity first', orderedByActivity(cpSlugs));

// Switching tabs keeps each feed's scroll.
await page.evaluate(() => window.scrollTo(0, 520));
await page.waitForTimeout(150);
const cpScroll = (await tabState(page)).scrollY;
await page.click('.tab[data-reel="kompass"]');
await page.waitForTimeout(600);
const kompassAtTop = (await tabState(page)).scrollY;
check('a tab opens where it was left (Kompass at the top)', kompassAtTop <= 24, String(kompassAtTop));
await page.evaluate(() => window.scrollTo(0, 620));
await page.waitForTimeout(150);
const kompassScroll = (await tabState(page)).scrollY;
await page.click('.tab[data-reel="cp"]');
await page.waitForTimeout(600);
const cpBack = (await tabState(page)).scrollY;
check('the Central Pet scroll survives the switch', Math.abs(cpBack - cpScroll) <= 24, `${cpScroll} -> ${cpBack}`);
await page.click('.tab[data-reel="kompass"]');
await page.waitForTimeout(600);
const kompassBack = (await tabState(page)).scrollY;
check('the Kompass scroll survives the switch', Math.abs(kompassBack - kompassScroll) <= 24, `${kompassScroll} -> ${kompassBack}`);

// The back button walks the tab history.
const backPage = await open(browser, base, '/newsreel/?reel=kompass', 360, 740);
await backPage.click('.tab[data-reel="cp"]');
await backPage.waitForTimeout(600);
const afterClick = (await tabState(backPage)).reel;
await backPage.goBack();
await backPage.waitForTimeout(800);
const afterBack = (await tabState(backPage)).reel;
check('the back button returns to the previous reel',
  afterClick === 'cp' && afterBack === 'kompass', `${afterClick} -> ${afterBack}`);
await backPage.close();

// Which tab opens.
const storedPage = await browser.newPage({ viewport: { width: 360, height: 740 } });
await storedPage.addInitScript(() => localStorage.setItem('reelTab', 'cp'));
await storedPage.goto(base + '/newsreel/', { waitUntil: 'networkidle' });
await storedPage.waitForSelector('#cards-cp .card');
const storedTab = await tabState(storedPage);
check('a device that used Central Pet last opens Central Pet',
  storedTab.reel === 'cp' && /reel=cp/.test(storedTab.search), `${storedTab.reel} ${storedTab.search}`);
await storedPage.close();

const freshPage = await browser.newPage({ viewport: { width: 360, height: 740 } });
await freshPage.goto(base + '/newsreel/', { waitUntil: 'networkidle' });
await freshPage.waitForSelector('#cards-kompass .card');
const freshTab = await tabState(freshPage);
check('a first visit opens Kompass and writes it to the address',
  freshTab.reel === 'kompass' && /reel=kompass/.test(freshTab.search), `${freshTab.reel} ${freshTab.search}`);
await freshPage.close();


// Search stays in the current reel, with one line to the other reel.
const searchPage = await open(browser, base, '/newsreel/?reel=kompass', 360, 740);
const kompassHits = reelPosts('kompass').filter((post) => matchesText(post, '23')).length;
const cpHits = reelPosts('cp').filter((post) => matchesText(post, '23')).length;
await searchPage.fill('#q', '23');
await searchPage.waitForTimeout(900);
let searchState = await tabState(searchPage);
const hitSlugs = await slugs(searchPage, 'kompass');
check('search narrows the current reel',
  hitSlugs.length === kompassHits && hitSlugs.length < expected.kompass, `${hitSlugs.length}/${kompassHits}`);
check('every hit belongs to the current reel', hitSlugs.every((slug) => slugSet.kompass.has(slug)));
const line = OTHER_LINE.exec(searchState.other || '');
check('the other reel is offered with its count',
  Boolean(line) && line[2] === 'Central Pet' && Number(line[1]) === cpHits, searchState.other);
check('clear is offered with a search', await searchPage.$eval('#clearQ', (node) => !node.hidden));

await searchPage.click('#otherReel');
await searchPage.waitForTimeout(900);
searchState = await tabState(searchPage);
const cpHitSlugs = await slugs(searchPage, 'cp');
check('the line switches to the other reel',
  searchState.reel === 'cp' && /reel=cp/.test(searchState.search), searchState.reel);
check('the line keeps the search',
  searchState.q === '23' && cpHitSlugs.length === cpHits, `${searchState.q}/${cpHitSlugs.length}`);
check('the switched reel shows only its own hits', cpHitSlugs.every((slug) => slugSet.cp.has(slug)));
const lineBack = OTHER_LINE.exec(searchState.other || '');
check('the line now points back at the first reel',
  Boolean(lineBack) && lineBack[2] === 'Kompass' && Number(lineBack[1]) === kompassHits, searchState.other);

await searchPage.click('#clearQ');
await searchPage.waitForTimeout(900);
searchState = await tabState(searchPage);
const clearedCount = (await slugs(searchPage, 'cp')).length;
check('clearing search returns the current reel feed',
  searchState.q === '' && searchState.other === '' && clearedCount > cpHits, String(clearedCount));

await searchPage.fill('#q', 'bread');
await searchPage.waitForTimeout(900);
searchState = await tabState(searchPage);
const noneHere = (await slugs(searchPage, 'cp')).length;
const lineOnly = OTHER_LINE.exec(searchState.other || '');
check('a search with no hits here still offers the other reel',
  noneHere === 0 && Boolean(lineOnly) && lineOnly[2] === 'Kompass', searchState.other);
await searchPage.close();

// A program name is plain text now; it must not switch tabs on its own.
const mappingPage = await open(browser, base, '/newsreel/?reel=kompass', 360, 740);
await mappingPage.fill('#q', 'central pet');
await mappingPage.waitForTimeout(900);
const mappingState = await tabState(mappingPage);
const mappingSlugs = await slugs(mappingPage, 'kompass');
check('a program name is a text search, not a tab switch',
  mappingState.reel === 'kompass' && mappingSlugs.length === 0 && /q=central/.test(mappingState.search),
  `${mappingState.reel} ${mappingSlugs.length} ${mappingState.search}`);
await mappingPage.close();

// The dot: newer activity in the reel that is not on screen.
const dotPage = await browser.newPage({ viewport: { width: 360, height: 740 } });
await dotPage.goto(base + '/newsreel/?reel=kompass', { waitUntil: 'networkidle' });
await dotPage.waitForSelector('#cards-kompass .card');
await dotPage.evaluate(() => {
  const old = '2026-12-01T00:00:00.000Z';
  localStorage.setItem('reelSeen', JSON.stringify({ kompass: old, cp: old }));
});
await dotPage.reload({ waitUntil: 'networkidle' });
await dotPage.waitForSelector('#cards-kompass .card');
await dotPage.waitForTimeout(900);
let dotState = await tabState(dotPage);
check('the other tab shows a dot for newer posts',
  dotState.dots.cp === true && dotState.dots.kompass === false, JSON.stringify(dotState.dots));
await dotPage.click('.tab[data-reel="cp"]');
await dotPage.waitForTimeout(900);
dotState = await tabState(dotPage);
check('opening that reel clears its dot', dotState.dots.cp === false, JSON.stringify(dotState.dots));
await dotPage.reload({ waitUntil: 'networkidle' });
await dotPage.waitForSelector('#cards-cp .card');
await dotPage.waitForTimeout(900);
dotState = await tabState(dotPage);
check('the dot stays clear after a reload',
  dotState.reel === 'cp' && dotState.dots.cp === false, JSON.stringify(dotState));
await dotPage.close();

const freshDot = await browser.newPage({ viewport: { width: 360, height: 740 } });
await freshDot.goto(base + '/newsreel/?reel=kompass', { waitUntil: 'networkidle' });
await freshDot.waitForSelector('#cards-kompass .card');
await freshDot.waitForTimeout(900);
const freshDotState = await tabState(freshDot);
check('no dot on a first visit',
  freshDotState.dots.cp === false && freshDotState.dots.kompass === false, JSON.stringify(freshDotState.dots));
await freshDot.close();


// A post keeps its dates, its store chip, and its reel.
const updatedPage = await open(browser, base, '/newsreel/?reel=kompass&p=bread-bay-store-23', 360, 740);
const updatedStamp = await updatedPage.$eval('#post .stamp', (node) => node.textContent.trim());
const postedUnder = await updatedPage.$$eval('#post .posted-under', (nodes) => nodes.map((node) => node.textContent.trim()));
check('an updated post shows the updated date and time', /^Updated /.test(updatedStamp) && STAMP.test(updatedStamp), updatedStamp);
check('an updated post shows the original posted time under it',
  postedUnder.length === 1 && /^Posted /.test(postedUnder[0]) && STAMP.test(postedUnder[0]), postedUnder.join('|'));
await updatedPage.click('#post .store-chip');
await updatedPage.waitForTimeout(900);
check('a post store chip runs a search', (await updatedPage.$eval('#q', (node) => node.value)) === '23');
check('a post store chip closes the post', await updatedPage.$eval('#post', (node) => node.hidden));
await updatedPage.close();

const plainPage = await open(browser, base, '/newsreel/?reel=cp&p=wing-panel-shipment', 360, 740);
const plainStamp = await plainPage.$eval('#post .stamp', (node) => node.textContent.trim());
check('a post that was never updated shows its posted time', /^Posted /.test(plainStamp) && STAMP.test(plainStamp), plainStamp);
check('no posted line when the post was never updated', (await plainPage.$$('#post .posted-under')).length === 0);
await plainPage.close();

const closePage = await open(browser, base, '/newsreel/?p=bread-bay-store-23', 360, 740);
await closePage.click('#back');
await closePage.waitForTimeout(600);
const closedState = await tabState(closePage);
check('closing a post returns to its reel',
  closedState.reel === 'kompass' && closedState.kompassHidden === false, `${closedState.reel} ${closedState.search}`);
check('closing a post drops p from the address', !/p=/.test(closedState.search), closedState.search);
await closePage.close();

// No filter is stored on the device.
const filterPage = await open(browser, base, '/newsreel/?reel=kompass', 360, 740);
await filterPage.evaluate(() => localStorage.setItem('reelFilters', JSON.stringify({ stores: ['23'], useMine: true })));
await filterPage.reload({ waitUntil: 'networkidle' });
await filterPage.waitForSelector('#cards-kompass .card');
await filterPage.waitForTimeout(500);
check('a stored filter is cleared', await filterPage.evaluate(() => localStorage.getItem('reelFilters')) === null);
check('a stored filter leaves no control behind',
  (await filterPage.$$eval('#chips, #sheet, .chips, .sheet', (nodes) => nodes.length)) === 0);
await filterPage.close();

// The old page and the redirects stay in place.
const oldRes = await fetch(base + '/newsreel-old/');
const oldHtml = await oldRes.text();
check('/newsreel-old/ answers', oldRes.status === 200, String(oldRes.status));
check('/newsreel-old/ is marked not to be indexed', /noindex/i.test(oldHtml));
check('/newsreel-old/ keeps its own scripts', /newsreel-old\/\?reel=/.test(oldHtml));
const legacyRes = await fetch(base + '/central-pet/updates/?p=wing-panel-shipment');
const legacyHtml = await legacyRes.text();
check('/central-pet/updates/ still forwards to the reel', /\/newsreel\/\?reel=cp/.test(legacyHtml));


// Layout and screenshots at the three sizes.
fs.mkdirSync(outDir, { recursive: true });
const viewports = [
  { name: '360x740', width: 360, height: 740 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1440x900', width: 1440, height: 900 },
];
const shots = [
  { name: 'feed', route: '/newsreel/?reel=kompass' },
  { name: 'reel-cp', route: '/newsreel/?reel=cp' },
  { name: 'search', route: '/newsreel/?reel=kompass&q=23' },
  { name: 'dot', route: '/newsreel/?reel=cp', seed: { kompass: '2026-12-01T00:00:00.000Z', cp: '2026-12-01T00:00:00.000Z' } },
  { name: 'post', route: '/newsreel/?reel=cp&p=wing-panel-shipment' },
  { name: 'post-updated', route: '/newsreel/?reel=kompass&p=bread-bay-store-23' },
];
const layoutRows = [];
for (const viewport of viewports) {
  for (const shot of shots) {
    const shotPage = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    if (shot.seed) {
      await shotPage.addInitScript((seed) => {
        localStorage.setItem('reelSeen', JSON.stringify(seed));
      }, shot.seed);
    }
    await shotPage.goto(base + shot.route, { waitUntil: 'networkidle' });
    if (/[?&]p=/.test(shot.route)) {
      await shotPage.waitForSelector('#post h2');
    } else {
      await shotPage.waitForSelector('#cards-kompass .card, #cards-cp .card, #cards-kompass .empty, #cards-cp .empty');
    }
    await shotPage.waitForTimeout(500);
    const layout = await shotPage.evaluate(() => {
      const header = document.querySelector('.top').getBoundingClientRect();
      const search = document.getElementById('q').getBoundingClientRect();
      const reel = document.querySelector('.tab.is-on').getAttribute('data-reel');
      const postOpen = !document.getElementById('post').hidden;
      const first = postOpen
        ? document.querySelector('#post h2')
        : document.querySelector('#cards-' + reel + ' .card');
      const firstBox = first ? first.getBoundingClientRect() : null;
      const cards = Array.from(document.querySelectorAll('#cards-' + reel + ' .card'))
        .map((node) => node.getBoundingClientRect());
      let cardOverlap = false;
      for (let i = 1; i < cards.length; i += 1) {
        if (cards[i].top < cards[i - 1].bottom - 1) cardOverlap = true;
      }
      const tabs = Array.from(document.querySelectorAll('.tab')).map((tab) => tab.getBoundingClientRect());
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        headerBottom: Math.round(header.bottom),
        searchRight: Math.round(search.right),
        firstTop: firstBox ? Math.round(firstBox.top) : null,
        cardOverlap,
        tabOverflow: tabs.some((box) => box.right > window.innerWidth + 1 || box.left < -1),
      };
    });
    layoutRows.push({ viewport: viewport.name, shot: shot.name, ...layout });
    check(`${shot.name} ${viewport.name} has no sideways overflow`,
      layout.scrollWidth <= layout.innerWidth + 1, `${layout.scrollWidth} > ${layout.innerWidth}`);
    check(`${shot.name} ${viewport.name} keeps both tabs inside the page`, !layout.tabOverflow);
    check(`${shot.name} ${viewport.name} keeps the search inside the page`,
      layout.searchRight <= layout.innerWidth + 1, `${layout.searchRight} of ${layout.innerWidth}`);
    check(`${shot.name} ${viewport.name} starts content below the tabs`,
      layout.firstTop === null || layout.firstTop >= layout.headerBottom - 1,
      `${layout.firstTop} vs ${layout.headerBottom}`);
    check(`${shot.name} ${viewport.name} keeps the cards from overlapping`, !layout.cardOverlap);
    if (shot.seed) {
      const dotVisible = await shotPage.$eval('.tab[data-reel="kompass"] .dot', (node) => (
        !node.hidden && getComputedStyle(node).display !== 'none'
      ));
      check(`the dot shows on the other tab at ${viewport.name}`, dotVisible);
    }
    await shotPage.screenshot({ path: path.join(outDir, `${shot.name}-${viewport.name}.png`), fullPage: true });
    await shotPage.close();
  }
}

await page.close();
await browser.close();
server.close();

const failed = results.filter((row) => !row.pass);
const report = {
  at: new Date().toISOString(),
  page: '/newsreel/ (Kompass and Central Pet tabs)',
  fixtures: {
    posts: posts.length,
    kompass: expected.kompass,
    cp: expected.cp,
    expired: posts.filter((post) => statusOf(post) === 'expired').length,
  },
  passed: results.length - failed.length,
  failed: failed.length,
  checks: results,
  layout: layoutRows,
  screenshots: shots.flatMap((shot) => viewports.map((viewport) => `${shot.name}-${viewport.name}.png`)),
};
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ passed: report.passed, failed: report.failed, folder: outDir }));
for (const row of failed) console.log(`FAILED: ${row.name} :: ${row.detail}`);
if (failed.length) process.exitCode = 1;

