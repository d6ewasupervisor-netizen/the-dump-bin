'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { createLoader } = require('../js/lib/script-loader');
const workflow = require('../js/lib/workflow-progress');
const { createClient } = require('../js/lib/field-set-job-client');
const {
  bayScale,
  isPegBay,
  packPegItems,
  pegColumns,
  pegFrame,
  localPegColumn,
  bayHeadHtml,
  facingPhrase,
  itemHtml,
} = require('../js/lib/si-planogram-board');

function fakeDocument() {
  const appended = [];
  const elements = [];
  return {
    appended,
    head: {
      appendChild(el) {
        elements.push(el);
        appended.push(el.src || el.href);
        queueMicrotask(() => el.onload());
      },
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), dataset: {}, set async(value) { this._async = value; } };
    },
    querySelector(selector) {
      const match = selector.match(/data-eod-asset="([^"]+)"\]\[(?:src|href)="([^"]+)"/);
      if (!match) return null;
      return elements.find((el) => el.dataset.eodAsset === match[1] && (el.src === match[2] || el.href === match[2])) || null;
    },
  };
}

test('route dependency loader preserves order and deduplicates requests', async () => {
  const doc = fakeDocument();
  const loader = createLoader(doc);
  await loader.loadSequential(['/pdf.js', '/pdf-lib.js', '/viewer.js']);
  assert.deepEqual(doc.appended, ['/pdf.js', '/pdf-lib.js', '/viewer.js']);
  const one = loader.loadScript('/scanner.js');
  const two = loader.loadScript('/scanner.js');
  assert.equal(one, two);
  await Promise.all([one, two]);
  assert.equal(doc.appended.filter((url) => url === '/scanner.js').length, 1);
});

test('durable field-set client submits once and polls to completion', async () => {
  const calls = [];
  const replies = [
    { status: 202, body: { accepted: true, statusUrl: '/api/field-set/jobs/job-1' } },
    { status: 200, body: { job: { status: 'pending' } } },
    { status: 200, body: { job: { status: 'completed', result: { prod: { status: 'ok' } } } } },
  ];
  const client = createClient({
    async authFetch(url, init) {
      calls.push({ url, init });
      const next = replies.shift();
      return {
        ok: next.status >= 200 && next.status < 300,
        status: next.status,
        async json() { return next.body; },
      };
    },
  }, { sleep: async () => {} });
  const result = await client.submit('photo', {
    body: '{}',
    headers: { 'Content-Type': 'application/json' },
    idempotencyKey: 'eod-photo:one',
  });
  assert.equal(result.prod.status, 'ok');
  assert.equal(calls.length, 3);
  assert.equal(calls[0].init.headers.Prefer, 'respond-async');
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'eod-photo:one');
  assert.match(calls[1].url, /\/api\/field-set\/jobs\/job-1$/);
});

test('workflow progress exposes four stages and one next gate', () => {
  const gates = [
    { id: 'visit', ok: true, label: 'Confirm', page: 'visit' },
    { id: 'name', ok: true, label: 'Name', page: 'visit' },
    { id: 'cartBefore', ok: true, label: 'Cart before', page: 'visit' },
    { id: 'checkin', ok: false, label: 'Check in', page: 'visit' },
    { id: 'sheet', ok: false, label: 'Mark sets', page: 'signoff' },
    { id: 'checkout', ok: false, label: 'Checkout', page: 'signatures' },
    { id: 'signature', ok: false, label: 'Sign', page: 'send' },
  ];
  const result = workflow.derive({}, { items: () => gates });
  assert.deepEqual(result.stages.map((stage) => stage.label), ['Visit', 'Categories', 'Signatures', 'Send']);
  assert.equal(result.stages[0].status, 'current');
  assert.equal(result.next.label, 'Check in');
  assert.equal(result.next.page, 'visit');
});

test('workflow next prefers cart before over lead signature', () => {
  const gates = [
    { id: 'visit', ok: true, label: 'Confirm', page: 'visit' },
    { id: 'name', ok: true, label: 'Name', page: 'visit' },
    { id: 'cartBefore', ok: false, label: 'Add a Kompass cart before photo', page: 'visit' },
    { id: 'checkin', ok: false, label: 'Check in', page: 'visit' },
    { id: 'signature', ok: false, label: 'Add your lead signature', page: 'send' },
  ];
  const result = workflow.derive({}, { items: () => gates });
  assert.equal(result.next.label, 'Add a Kompass cart before photo');
});

test('heavy scanner and materials dependencies are lazy and ordered', () => {
  const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const scanner = fs.readFileSync(path.join(__dirname, '../js/lib/barcode-scanner.js'), 'utf8');
  const materials = fs.readFileSync(path.join(__dirname, '../js/features/materials-browser.js'), 'utf8');
  assert.doesNotMatch(index, /<script[^>]+html5-qrcode/);
  assert.doesNotMatch(index, /<script[^>]+(?:pdf-lib|pdf\.min|materials-pdf-viewer)/);
  assert.match(scanner, /loadScript\(HTML5_SRC/);
  assert.match(materials, /await ensurePdfJs\(\);[\s\S]*loadSequential\(\[[\s\S]*PDFLIB_SRC[\s\S]*VIEWER_SRC/);
});

test('photo metadata prefetch uses the batch route with legacy fallback', () => {
  const prefetch = fs.readFileSync(path.join(__dirname, '../js/lib/set-media-prefetch.js'), 'utf8');
  assert.match(prefetch, /\/photos\/batch/);
  assert.match(prefetch, /offset \+= 50/);
  assert.match(prefetch, /older API: per-row fallback/);
});

test('feedback hub exposes persisted report history and review status', () => {
  const feedback = fs.readFileSync(path.join(__dirname, '../js/features/feedback-hub.js'), 'utf8');
  assert.match(feedback, /\/api\/app-feedback\/mine\?limit=10/);
  assert.match(feedback, /item\.reviewStatus/);
  assert.match(feedback, /id="eodFbHistoryBtn"/);
});

test('shelf planogram repeats the product once per facing', () => {
  if (!globalThis.EodApi) {
    globalThis.EodApi = {
      escapeHtml: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
    };
  }
  const wide = itemHtml({
    name: 'Planters Deluxe Mixed Nuts',
    upc: '0002900002388',
    h: 2,
    shelf: 1,
    position: 1,
    imageUrl: '/api/field-set/planogram-image?productId=1',
  }, 1, '', 1, null);
  assert.equal((wide.match(/data-pog-src=/g) || []).length, 2);
  assert.match(wide, /data-facings="2"/);
  assert.match(wide, /flex:2 1 0/);
  assert.match(wide, /2 facings/);
  const single = itemHtml({
    name: 'Kroger Freeze Dried Strawberries',
    upc: '011110159748',
    h: 1,
    shelf: 10,
    position: 1,
    imageUrl: '/api/field-set/planogram-image?productId=2',
  }, 1, '', 1, null);
  assert.equal((single.match(/data-pog-src=/g) || []).length, 1);
  assert.match(single, /data-facings="1"/);
  assert.equal(facingPhrase('1'), '1 facing');
  assert.equal(facingPhrase('4'), '4 facings');
  const scaled = itemHtml({ name: 'Solo', h: 1, upc: '1', shelf: 2, position: 1, imageUrl: '/x' }, 1, '', 2, null);
  assert.match(scaled, /flex:2 1 0/);
  const peg = itemHtml({
    name: 'Brush',
    h: 2,
    upc: '3',
    shelf: 1,
    position: 1,
    imageUrl: '/peg',
  }, 1, '', 1, { col: 1, row: 1, span: 2 });
  assert.equal((peg.match(/data-pog-src=/g) || []).length, 2);
  assert.match(peg, /grid-column:1\/span 2/);
  const inch = itemHtml({
    name: 'Planters Dry Roasted Peanuts',
    h: 4,
    upc: '4',
    shelf: 1,
    position: 3,
    imageUrl: '/inch',
  }, 1, '', 1, { inch: true, left: 0, top: 0, width: 10, height: 20 });
  assert.equal((inch.match(/data-pog-src=/g) || []).length, 1);
  assert.match(inch, /data-facings="4"/);
});

test('planogram normalizes every shelf to the widest shelf without gaps', () => {
  const layout = bayScale([
    { shelf: 1, items: [{ h: 1 }, { h: 2 }, { h: 1 }] },
    { shelf: 2, items: [{ h: 1 }, { h: 1 }] },
  ]);
  assert.equal(layout.widestUnits, 4);
  assert.equal(layout.rows[0].scale, 1);
  assert.equal(layout.rows[1].scale, 2);
  assert.equal(layout.rows[1].units * layout.rows[1].scale, layout.widestUnits);
});

test('dense one-fixture planograms pack as a portrait peg grid without collisions', () => {
  const items = Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    itemPosition: i + 1,
    position: i + 1,
    h: i < 5 ? 2 : 1,
  }));
  assert.equal(isPegBay({ shelves: [{ shelf: 1, items }] }), true);
  assert.equal(isPegBay({ layoutMode: 'peg', shelves: [] }), true);
  assert.equal(pegColumns(items), 7);
  const packed = packPegItems(items);
  assert.equal(packed.columns, 7);
  assert.equal(packed.rows, 10);
  assert.deepEqual(
    { item: packed.placements[0].item.itemPosition, row: packed.placements[0].row, col: packed.placements[0].col },
    { item: 1, row: 1, col: 1 }
  );
  const occupied = new Set();
  packed.placements.forEach((placement) => {
    for (let col = placement.col; col < placement.col + placement.span; col += 1) {
      const key = `${placement.row}:${col}`;
      assert.equal(occupied.has(key), false);
      occupied.add(key);
    }
  });
  assert.equal(occupied.size, 65);
});

test('peg frame hangs merch coordinates instead of one row', () => {
  const frame = pegFrame([
    { name: 'brush', pegR: 2, pegC: 2, heightIn: 10.5, widthIn: 2.8, position: 1 },
    { name: 'book', pegR: 29, pegC: 42, heightIn: 7.74, widthIn: 8.25, position: 36 },
  ]);
  assert.ok(frame);
  assert.ok(frame.spanIn > 20);
  const brush = frame.placements.find((row) => row.item.name === 'brush');
  const book = frame.placements.find((row) => row.item.name === 'book');
  assert.ok(book.top > brush.top);
  assert.ok(book.left > brush.left);
  assert.equal(book.inch, true);
});

test('a 12 inch bay folds planogram-wide peg columns back into 12 holes', () => {
  assert.equal(localPegColumn(20, 12), 8);
  assert.equal(localPegColumn(18, 12), 6);
  assert.equal(localPegColumn(10, 12), 10);
  assert.equal(localPegColumn(36, 12), 12);
});

test('checklane pegs hang from explicit inches across the real board width', () => {
  const frame = pegFrame([
    { name: 'a', pegX: 0, pegY: 0, pegW: 5, pegH: 8 },
    { name: 'b', pegX: 12, pegY: 9, pegW: 5, pegH: 8 },
  ], 17);
  assert.equal(frame.spanIn, 17);
  const a = frame.placements.find((row) => row.item.name === 'a');
  const b = frame.placements.find((row) => row.item.name === 'b');
  assert.equal(a.left, 0);
  assert.equal(a.top, 0);
  assert.ok(Math.abs(b.left - (12 / 17) * 100) < 0.01);
  assert.ok(Math.abs(b.width - (5 / 17) * 100) < 0.01);
  assert.ok(Math.abs(b.top - (9 / 17) * 100) < 0.01);
});

test('bay header counts each kind of change and offers the pull list', () => {
  if (!globalThis.EodApi) {
    globalThis.EodApi = {
      escapeHtml: (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
    };
  }
  const html = bayHeadHtml({
    bay: 3,
    pogRemoved: [{ upc: '1', name: 'Gone' }],
    shelves: [{
      items: [
        { pogAction: 'new' }, { pogAction: 'new' }, { pogAction: 'shift' },
        { pogAction: 'move' }, { pogAction: 'facings' }, { pogAction: 'upc' }, {},
      ],
    }],
  }, 'Bay 3');
  assert.match(html, /NEW 2/);
  assert.match(html, /MOVED 2/);
  assert.match(html, /FACINGS 1/);
  assert.match(html, /NEW UPC 1/);
  assert.match(html, /data-pull-bay="3">PULL 1/);
  assert.doesNotMatch(bayHeadHtml({ bay: 1, shelves: [{ items: [{}] }] }, 'Bay 1'), /si-pog-chip/);
});

test('peg pack uses planogram shelf and position when those fields exist', () => {
  const items = [
    { name: 'top-left', shelf: 6, position: 1 },
    { name: 'top-right', shelf: 6, position: 4 },
    { name: 'bottom', shelf: 1, position: 2 },
  ];
  assert.equal(isPegBay({ layoutMode: 'peg', shelves: [{ items: [{}] }, { items: [{}] }] }), false);
  const packed = packPegItems(items);
  assert.equal(packed.columns, 4);
  assert.equal(packed.rows, 2);
  assert.deepEqual(
    packed.placements.map(({ item, row, col }) => ({ name: item.name, row, col })),
    [
      { name: 'top-left', row: 1, col: 1 },
      { name: 'top-right', row: 1, col: 4 },
      { name: 'bottom', row: 2, col: 2 },
    ]
  );
});

test('compact planogram stays image-first and grab-swipes between bays', () => {
  const board = fs.readFileSync(path.join(__dirname, '../js/lib/si-planogram-board.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../css/app.css'), 'utf8');
  assert.match(board, /COMPACT_QUERY = '\(max-width: 560px\)'/);
  assert.match(board, /addEventListener\('pointerdown'/);
  assert.match(board, /addEventListener\('pointermove'/);
  assert.match(board, /_pogSuppressClickUntil/);
  assert.match(board, /scroll\.scrollLeft = drag\.left - dx/);
  assert.match(board, /goToBay\(scroll, bay\)/);
  assert.match(board, /class="si-pog-bay is-peg"/);
  assert.doesNotMatch(board, /pogRowsBtn|Set rows|togglePegBreak/);
  assert.match(board, /id="pogTextBtn">Text</);
  assert.match(board, /applyTextMode\(host, next, true\)/);
  const compact = css.match(/@media \(max-width: 560px\) \{\s*\.set-media-overlay\.si-pog-live[\s\S]*?\n\}/)?.[0] || '';
  assert.ok(compact.includes('.si-pog-live:not(.is-text) .si-pog-meta'));
  assert.doesNotMatch(compact, /#pogTextBtn/);
  assert.match(css, /\.si-pog-bay \{[\s\S]*width: min\(100%, 72dvh\)/);
  assert.match(css, /\.si-pog-slots \{[\s\S]*gap: 0;[\s\S]*padding: 0/);
  assert.match(css, /\.si-pog-peg-board \{[\s\S]*radial-gradient/);
  assert.doesNotMatch(css, /is-setting-peg-rows|is-row-end::after/);
  assert.match(css, /scroll-snap-type: x mandatory/);
});

test('router and shell accessibility contracts are present', () => {
  const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const router = fs.readFileSync(path.join(__dirname, '../js/router.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../css/app.css'), 'utf8');
  assert.doesNotMatch(index, /id="appMount"[^>]+aria-live/);
  assert.match(index, /id="eodStatusLive"[^>]+aria-live="polite"/);
  assert.match(router, /aria-current/);
  assert.match(router, /routeState/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /@media \(max-width: 420px\)[\s\S]{0,180}\.nav-label \{ display: none/);
});

test('Gray Matter theme and mobile wrap primitives are defined', () => {
  const css = fs.readFileSync(path.join(__dirname, '../css/app.css'), 'utf8');
  const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.match(css, /\[data-theme="gray-matter"\][\s\S]*--bg:\s*#12151a/);
  assert.match(css, /\[data-theme="gray-matter"\][\s\S]*--accent:\s*#d7b07a/);
  assert.match(css, /\[data-theme="gray"\][\s\S]*--bg:\s*#2a3038/);
  assert.match(css, /\[data-theme="holiday"\][\s\S]*--accent:\s*#ff7a18/);
  assert.match(css, /\[data-theme="holiday"\][\s\S]*--bg:\s*#0c0704/);
  assert.match(css, /\[data-theme="inverse"\][\s\S]*--text:\s*#ffffff/);
  assert.match(css, /\[data-theme="inverse"\][\s\S]*--btn-secondary:\s*#d6f6ff/);
  assert.match(css, /\[data-theme="inverse"\] \.bottom-nav \{/);
  assert.match(css, /\[data-theme="inverse"\] \.pill\.ok/);
  assert.match(css, /\[data-theme="inverse"\] \.btn-success/);
  assert.doesNotMatch(css, /\[data-theme="gray"\][\s\S]{0,80}--bg:\s*#eceff2/);
  assert.match(css, /--touch:\s*44px/);
  assert.match(css, /\.button-group \{[\s\S]*flex-wrap:\s*wrap/);
  assert.match(css, /\.dept-sig-role-actions \{[\s\S]*flex-wrap:\s*wrap/);
  assert.match(index, /t !== 'gray-matter'/);
});

test('phone nav is in the column, tracked to the visual viewport', () => {
  const css = fs.readFileSync(path.join(__dirname, '../css/app.css'), 'utf8');
  const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.match(css, /@media \(max-width: 767px\) \{[\s\S]*\.bottom-nav \{[\s\S]*position: relative/);
  assert.match(css, /#appMount \{[\s\S]*overflow-y: auto/);
  assert.match(index, /function pinPhoneFrame/);
  assert.match(index, /visualViewport/);
  assert.match(index, /--vvh/);
});

test('SW claim does not reload an uncontrolled first load', () => {
  const boot = fs.readFileSync(path.join(__dirname, '../js/boot.js'), 'utf8');
  assert.match(boot, /const hadController = !!navigator\.serviceWorker\.controller/);
  assert.match(boot, /if \(hadController && !navigator\.serviceWorker\._eodControllerBound\)/);
  assert.match(boot, /sessionStorage\.getItem\('eodSwReloaded'\)/);
});

test('service worker discovers the full local shell and keeps APIs network-only', () => {
  const sw = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
  assert.match(sw, /shellAssetsFromHtml/);
  assert.match(sw, /Promise\.all\(shellAssetsFromHtml\(html\)/);
  assert.match(sw, /function isNetworkOnly/);
  assert.match(sw, /\\\/api\\\//);
  assert.match(sw, /optionalRemote/);
  assert.match(sw, /keys\.filter\(\(k\) => k\.startsWith\('eod-field-'\) && k !== CACHE\)/);
});

test('prior-day draft requires an explicit resume or start-today choice', () => {
  const session = fs.readFileSync(path.join(__dirname, '../js/session.js'), 'utf8');
  const visit = fs.readFileSync(path.join(__dirname, '../js/features/visit.js'), 'utf8');
  assert.match(session, /priorDayDraft = \{/);
  assert.doesNotMatch(session, /if \(state\.workDate && state\.workDate !== today\) \{[\s\S]{0,500}clearDayConfirm\(\)/);
  assert.match(visit, /id="priorDayResume"/);
  assert.match(visit, /id="priorDayStart"/);
  assert.match(visit, /Fresh start/);
  assert.match(visit, /Resume at store \$\{esc\(store\)\} for \$\{esc\(date\)\}/);
  assert.match(visit, /initialStore: prior\.storeNumber, initialDate: prior\.workDate/);
});
