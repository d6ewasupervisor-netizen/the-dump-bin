/**
 * Local check for the newsreel page with no filters. Fixture data only.
 *   node scripts/reel-nofilters-check.mjs
 *
 * Serves the repo root plus a fixture reel API, drives every link form, checks
 * the feed, search, and post rules, and writes docs/reel-v2/no-filters/*.png.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(root, 'docs', 'reel-v2', 'no-filters');
const requireFromApi = createRequire('C:/Users/tgaut/eod-api/package.json');
const playwright = requireFromApi('playwright-core');
const CHROME = 'C:/Users/tgaut/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';

const TODAY = '2026-12-14';
const DAY = 24 * 60 * 60 * 1000;

function at(day, hour, minute) {
  // Pacific wall clock on a December 2026 day, returned as an ISO instant.
  const stamp = Date.UTC(2026, 11, day, hour + 8, minute || 0);
  return new Date(stamp).toISOString();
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


// Filler posts so the feed pages and the archive is reachable by scrolling.
const filler = [];
for (let i = 0; i < 18; i += 1) {
  const day = 13 - (i % 6);
  const store = String([23, 28, 49, 215, 391, 459][i % 6]);
  filler.push(fixture({
    slug: `kompass-note-${i + 1}`,
    reel: i % 3 === 0 ? 'cp' : 'kompass',
    title: `Notice ${i + 1} for store ${store}`,
    summary: `Follow the ${i % 3 === 0 ? 'Central Pet' : 'Kompass'} direction for store ${store}.`,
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
for (let i = 0; i < 8; i += 1) {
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
  if (q) rows = rows.filter((post) => blob(post).includes(q));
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
  results.push({ name, pass: Boolean(pass), detail: detail === undefined ? '' : detail });
  if (!pass) console.log(`FAIL ${name}${detail ? ' :: ' + detail : ''}`);
}

const STAMP = /^(Posted|Updated) [A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}(, \d{4})?, \d{1,2}:\d{2} (AM|PM)$/;
const AGO = /\b(ago|today|yesterday|just now)\b/i;

async function cardsText(page) {
  return page.$$eval('#cards .card', (nodes) => nodes.map((node) => ({
    slug: node.getAttribute('data-slug'),
    text: node.textContent,
    program: node.querySelector('.program') ? node.querySelector('.program').textContent : '',
    stamp: node.querySelector('.stamp') ? node.querySelector('.stamp').textContent : '',
    expired: node.classList.contains('is-expired'),
    badge: node.querySelector('.badge') ? node.querySelector('.badge').textContent : '',
    opacity: Number(getComputedStyle(node).opacity),
    chips: Array.from(node.querySelectorAll('.store-chip')).map((chip) => chip.textContent),
    sentAt: null,
  })));
}

async function loadAll(page, limit) {
  for (let i = 0; i < 12; i += 1) {
    const before = (await page.$$('#cards .card')).length;
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(350);
    const after = (await page.$$('#cards .card')).length;
    if (after === before || after >= limit) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function open(browser, base, route, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(base + route, { waitUntil: 'networkidle' });
  const selector = /[?&]p=/.test(route) ? '#post h2' : '#cards .card, #cards .empty';
  await page.waitForSelector(selector);
  return page;
}

const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;
console.log(base);
const browser = await playwright.chromium.launch({
  headless: true,
  executablePath: fs.existsSync(CHROME) ? CHROME : undefined,
});

// Part 1 step 7: every old link form opens the full feed, and p= opens the post.
const linkForms = [
  { route: '/newsreel/?reel=kompass', slug: '' },
  { route: '/newsreel/?reel=cp', slug: '' },
  { route: '/newsreel/?reel=kompass&p=bread-bay-store-23', slug: 'bread-bay-store-23' },
  { route: '/newsreel/?reel=cp&p=wing-panel-shipment', slug: 'wing-panel-shipment' },
  { route: '/newsreel/?p=bread-bay-store-23', slug: 'bread-bay-store-23' },
  { route: '/central-pet/updates/?p=wing-panel-shipment', slug: 'wing-panel-shipment' },
];
for (const form of linkForms) {
  const page = await open(browser, base, form.route, 360, 740);
  const postOpen = await page.$eval('#post', (node) => !node.hidden);
  const programs = await page.$$eval('#cards .card .program', (nodes) => nodes.map((n) => n.textContent));
  const url = new URL(page.url());
  const kinds = [...new Set(programs)];
  if (form.slug) {
    const title = await page.$eval('#post h2', (n) => n.textContent);
    check(`${form.route} opens the post`, postOpen && title.length > 0, title);
    check(`${form.route} keeps p in the address`, url.searchParams.get('p') === form.slug, url.search);
  } else {
    check(`${form.route} opens the full feed`, programs.length > 0 && !postOpen, `${programs.length} cards`);
    check(`${form.route} drops the reel filter`, !url.searchParams.has('reel') && kinds.length > 1, `${url.search} / ${kinds.join('+')}`);
  }
  await page.close();
}

const page = await open(browser, base, '/newsreel/', 360, 740);
const feedRequests = [];
page.on('request', (req) => {
  if (req.url().includes('/api/reel/feed')) feedRequests.push(req.url());
});

await page.evaluate(() => localStorage.setItem('reelFilters', JSON.stringify({ stores: ['23'], useMine: true })));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForSelector('#cards .card');
check('a stored filter is cleared', await page.evaluate(() => localStorage.getItem('reelFilters')) === null);
const filterNodes = await page.$$eval(
  '#chips, #sheet, #filterBtn, #mineBtn, #allBtn, #olderBtn, #week, #storeList, .chips, .sheet, .store-list',
  (nodes) => nodes.length,
);
check('the filter controls are gone', filterNodes === 0, String(filterNodes));

const total = posts.length;
await loadAll(page, total);
const cards = await page.$$eval('#cards .card', (nodes) => nodes.map((node) => ({
  slug: node.getAttribute('data-slug'),
  program: node.querySelector('.program') ? node.querySelector('.program').textContent : '',
  stamp: node.querySelector('.stamp') ? node.querySelector('.stamp').textContent.trim() : '',
  expired: node.classList.contains('is-expired'),
  badges: Array.from(node.querySelectorAll('.badge')).map((b) => b.textContent),
  opacity: Number(getComputedStyle(node).opacity),
  chips: Array.from(node.querySelectorAll('.store-chip')).map((chip) => chip.textContent),
})));
const byslug = new Map(posts.map((post) => [post.slug, post]));

check('scrolling loads everything', cards.length === total, `${cards.length}/${total}`);
check('every card carries a program label', cards.every((row) => row.program === 'Kompass' || row.program === 'Central Pet'));
check('every card carries a full date and time', cards.every((row) => STAMP.test(row.stamp)),
  (cards.find((row) => !STAMP.test(row.stamp)) || {}).stamp);
check('no card uses a relative time', cards.every((row) => !AGO.test(row.stamp)));
check('expired posts stay in the list with the badge', cards.some((row) => row.expired && row.badges.includes('Expired')),
  String(cards.filter((row) => row.expired).length));
check('expired posts are dimmed', cards.filter((row) => row.expired).every((row) => row.opacity < 1));
let monotonic = true;
for (let i = 1; i < cards.length; i += 1) {
  const prev = byslug.get(cards[i - 1].slug);
  const next = byslug.get(cards[i].slug);
  if (prev && next && activity(next) > activity(prev)) monotonic = false;
}
check('newest activity is first', monotonic);



// Search is the only narrowing.
await page.fill('#q', '23');
await page.waitForTimeout(700);
const storeCards = await page.$$eval('#cards .card', (nodes) => nodes.map((node) => ({
  chips: Array.from(node.querySelectorAll('.store-chip')).map((chip) => chip.textContent),
  text: node.textContent,
})));
check('a store number narrows the feed', storeCards.length > 0 && storeCards.length < total, `${storeCards.length}/${total}`);
check('clear is offered with a search', await page.$eval('#clearQ', (node) => !node.hidden));
await page.click('#clearQ');
await page.waitForTimeout(700);
const cleared = (await page.$$('#cards .card')).length;
check('clear returns the full feed', cleared > storeCards.length && (await page.$eval('#q', (node) => node.value)) === '', String(cleared));

await page.fill('#q', 'kompass');
await page.waitForTimeout(800);
const kompassCards = await page.$$eval('#cards .card .program', (nodes) => nodes.map((n) => n.textContent));
check('"kompass" finds the Kompass posts', kompassCards.length > 0 && kompassCards.every((label) => label === 'Kompass'), `${kompassCards.length} cards`);
check('"kompass" is sent as the program lookup', feedRequests.some((url) => url.includes('program=kompass')));

await page.fill('#q', 'central pet');
await page.waitForTimeout(800);
const cpCards = await page.$$eval('#cards .card .program', (nodes) => nodes.map((n) => n.textContent));
check('"central pet" finds the Central Pet posts', cpCards.length > 0 && cpCards.every((label) => label === 'Central Pet'), `${cpCards.length} cards`);

await page.fill('#q', '');
await page.waitForTimeout(700);
const chipStore = await page.$eval('#cards .card .store-chip', (node) => node.textContent);
await page.click('#cards .card .store-chip');
await page.waitForTimeout(700);
check('a card store chip runs a search', (await page.$eval('#q', (node) => node.value)) === chipStore, chipStore);
check('the chip search does not open the post', await page.$eval('#post', (node) => node.hidden));
const chipCards = await page.$$eval('#cards .card', (nodes) => nodes.map((node) => (
  Array.from(node.querySelectorAll('.store-chip')).map((chip) => chip.textContent)
)));
check('the chip results carry that store', chipCards.length > 0 && chipCards.every((chips) => chips.includes(chipStore)), String(chipCards.length));

// Post page timestamps.
const updatedPage = await open(browser, base, '/newsreel/?p=bread-bay-store-23', 360, 740);
const updatedStamp = await updatedPage.$eval('#post .stamp', (node) => node.textContent.trim());
const postedUnder = await updatedPage.$$eval('#post .posted-under', (nodes) => nodes.map((n) => n.textContent.trim()));
check('an updated post shows the updated date and time', /^Updated /.test(updatedStamp) && STAMP.test(updatedStamp), updatedStamp);
check('an updated post shows the original posted time under it', postedUnder.length === 1 && /^Posted /.test(postedUnder[0]) && STAMP.test(postedUnder[0]), postedUnder.join('|'));
await updatedPage.click('#post .store-chip');
await updatedPage.waitForTimeout(700);
check('a post store chip runs a search', (await updatedPage.$eval('#q', (node) => node.value)) === '23');
check('a post store chip closes the post', await updatedPage.$eval('#post', (node) => node.hidden));
await updatedPage.close();

const plainPage = await open(browser, base, '/newsreel/?p=wing-panel-shipment', 360, 740);
const plainStamp = await plainPage.$eval('#post .stamp', (node) => node.textContent.trim());
check('a post that was never updated shows its posted time', /^Posted /.test(plainStamp) && STAMP.test(plainStamp), plainStamp);
check('no posted line when the post was never updated', (await plainPage.$$('#post .posted-under')).length === 0);
await plainPage.close();



// Part 2 steps 4 and 5: the archive page and the preview redirect.
const oldRes = await fetch(base + '/newsreel-old/');
const oldHtml = await oldRes.text();
check('/newsreel-old/ answers', oldRes.status === 200, String(oldRes.status));
check('/newsreel-old/ is marked not to be indexed', /noindex/i.test(oldHtml));
check('/newsreel-old/ keeps its own scripts', /newsreel-old\/\?reel=/.test(oldHtml));
const oldCss = await fetch(base + '/newsreel-old/newsreel.css');
check('/newsreel-old/ keeps its own styles', oldCss.status === 200, String(oldCss.status));
const oldJs = await fetch(base + '/newsreel-old/newsreel.js');
check('/newsreel-old/ keeps its own script', oldJs.status === 200, String(oldJs.status));

const previewPage = await open(browser, base, '/newsreel-preview/?p=bread-bay-store-23', 360, 740);
const previewUrl = previewPage.url();
check('/newsreel-preview/ redirects to /newsreel/', /\/newsreel\/\?/.test(previewUrl) && !previewUrl.includes('-preview'), previewUrl);
check('/newsreel-preview/ keeps the post link', (await previewPage.$eval('#post h2', (node) => node.textContent)).length > 0);
await previewPage.close();

// Layout and screenshots at the three sizes.
fs.mkdirSync(outDir, { recursive: true });
const viewports = [
  { name: '360x740', width: 360, height: 740 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1440x900', width: 1440, height: 900 },
];
const shots = [
  { name: 'feed', route: '/newsreel/' },
  { name: 'search', route: '/newsreel/?q=23' },
  { name: 'post', route: '/newsreel/?p=wing-panel-shipment' },
  { name: 'post-updated', route: '/newsreel/?p=bread-bay-store-23' },
];
const layoutRows = [];
for (const viewport of viewports) {
  for (const shot of shots) {
    const shotPage = await open(browser, base, shot.route, viewport.width, viewport.height);
    await shotPage.waitForTimeout(450);
    const layout = await shotPage.evaluate(() => {
      const header = document.querySelector('.top').getBoundingClientRect();
      const search = document.getElementById('q').getBoundingClientRect();
      const clear = document.getElementById('clearQ').getBoundingClientRect();
      const first = document.getElementById('post').hidden
        ? document.querySelector('#cards .card')
        : document.querySelector('#post h2');
      const firstBox = first ? first.getBoundingClientRect() : null;
      const cards = Array.from(document.querySelectorAll('#cards .card'))
        .map((node) => node.getBoundingClientRect());
      let cardOverlap = false;
      for (let i = 1; i < cards.length; i += 1) {
        if (cards[i].top < cards[i - 1].bottom - 1) cardOverlap = true;
      }
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        headerBottom: Math.round(header.bottom),
        searchRight: Math.round(search.right),
        clearRight: Math.round(clear.right),
        firstTop: firstBox ? Math.round(firstBox.top) : null,
        cardOverlap,
      };
    });
    layoutRows.push({ viewport: viewport.name, shot: shot.name, ...layout });
    check(`${shot.name} ${viewport.name} has no sideways overflow`,
      layout.scrollWidth <= layout.innerWidth + 1, `${layout.scrollWidth} > ${layout.innerWidth}`);
    check(`${shot.name} ${viewport.name} keeps the search bar inside the page`,
      layout.searchRight <= layout.innerWidth + 1 && layout.clearRight <= layout.innerWidth + 1,
      `${layout.searchRight}/${layout.clearRight} of ${layout.innerWidth}`);
    check(`${shot.name} ${viewport.name} starts content below the search bar`,
      layout.firstTop === null || layout.firstTop >= layout.headerBottom - 1,
      `${layout.firstTop} vs ${layout.headerBottom}`);
    check(`${shot.name} ${viewport.name} keeps the cards from overlapping`, !layout.cardOverlap);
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
  page: '/newsreel/ (no filters)',
  fixtures: {
    posts: posts.length,
    active: posts.filter((post) => statusOf(post) !== 'expired').length,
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
