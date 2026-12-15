import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import {
  ROUTES,
  VIEWPORTS,
  fakeJwt,
  todayIso,
  measureLayout,
  openPage,
  probeAlert,
  startStaticServer,
} from './smoke-blank.mjs';

const LOCAL_CHROME = 'C:\\Users\\tgaut\\AppData\\Local\\ms-playwright\\chromium-1243\\chrome-win64\\chrome.exe';
const failures = [];

function fail(label, detail) {
  failures.push({ label, detail });
  console.error(`FAIL ${label}`, detail);
}

const PHONE_WIDTHS = [320, 360, 390, 430, 560];
const PHONE_ROUTES = ['#/visit', '#/signoff', '#/signatures', '#/send'];
const SHOT_DIR = 'C:\\Users\\tgaut\\Downloads\\eod-phone-layout';

async function installStore215(page) {
  const date = todayIso();
  await page.addInitScript(({ tok, date }) => {
    localStorage.setItem('dumpBinSession', tok);
    localStorage.setItem('eodFieldTheme', 'gray-matter');
    localStorage.setItem('kompassDayConfirm', JSON.stringify({
      token: 'smoke',
      store: '215',
      date,
      expiresAt: Date.now() + 36 * 60 * 60 * 1000,
    }));
    localStorage.setItem('kompassEOD', JSON.stringify({
      storeNumber: '215',
      workDate: date,
      profileName: 'Smoke Tester',
      profileEmail: 't.test@example.com',
      leadName: 'Smoke Tester',
      visitStep: 'done',
      fiscalWeek: 'P12W2',
      selectedShift: {
        visitId: 'smoke-215',
        storeNumber: '215',
        projectId: 1,
        projectName: 'Kompass ISE',
        visitLead: 'Smoke Tester',
      },
      savedAt: Date.now(),
      app: 'eod-field-app',
    }));
  }, { tok: fakeJwt(), date });
}

async function openStore215(browser, origin, width, height, hash) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: width < 768,
    isMobile: width < 768,
  });
  const page = await context.newPage();
  await page.route('https://eod-api.the-dump-bin.com/**', (route) => {
    const url = route.request().url();
    if (url.includes('/api/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          email: 't.test@example.com',
          name: 'Smoke Tester',
          roles: ['lead'],
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, rows: [], shifts: [], results: [] }),
    });
  });
  await installStore215(page);
  await page.goto(`${origin}/${hash}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => {
    return document.body.dataset.route && !document.body.classList.contains('needs-auth');
  }, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(250);
  if (hash.includes('signatures')) {
    await page.evaluate(async () => {
      const session = window.EodSession;
      if (!session) return;
      session.state.sheet = { fiscalWeek: 'P12W2', rows: [] };
      session.state.selectedShift = Object.assign({}, session.state.selectedShift, {
        projectId: 1,
        projectName: 'Kompass ISE',
      });
      const host = document.getElementById('eodStoreSupportMount');
      if (host && window.EodStoreSupportSignoff?.mount) {
        await window.EodStoreSupportSignoff.mount(host);
      }
    });
    await page.waitForTimeout(150);
  }
  return { context, page };
}

async function overflowReport(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const offenders = [];
    document.querySelectorAll('#appChrome *, #appMount *, #sectionNavHost *').forEach((el) => {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      if (rect.right > vw + 1 || rect.left < -1) {
        offenders.push({
          tag: el.tagName,
          id: el.id || '',
          cls: String(el.className || '').slice(0, 40),
          right: Math.round(rect.right),
          left: Math.round(rect.left),
        });
      }
    });
    return {
      overflow: document.documentElement.scrollWidth - vw,
      route: document.body.dataset.route || '',
      offenders: offenders.slice(0, 8),
    };
  });
}

async function runPhoneLayout(browser, origin) {
  for (const width of PHONE_WIDTHS) {
    for (const hash of PHONE_ROUTES) {
      const { context, page } = await openStore215(browser, origin, width, width >= 500 ? 900 : 700, hash);
      const layout = await overflowReport(page);
      const label = `phone ${width} ${hash}`;
      if (layout.overflow > 1 || layout.offenders.length) fail(label, layout);
      if (hash.includes('signatures')) {
        const card = await page.locator('#storeSupportCard').count();
        if (!card) fail(label, { storeSupport: 'missing' });
      }
      await context.close();
    }
  }

  const phone = await openStore215(browser, origin, 390, 844, '#/signatures');
  const drawer = phone.page;
  const menu = drawer.locator('#chromeMenuBtn');
  if (await menu.evaluate((el) => getComputedStyle(el).display) === 'none') {
    fail('phone drawer', { menu: 'hidden' });
  }
  await menu.click();
  await drawer.waitForTimeout(50);
  const opened = await drawer.evaluate(() => {
    const nav = document.getElementById('bottomNav').getBoundingClientRect();
    const more = getComputedStyle(document.querySelector('[data-slot="phone-more"]')).display;
    const labels = [...document.querySelectorAll('#bottomNav button[data-nav] .nav-label')]
      .filter((el) => getComputedStyle(el.parentElement).display !== 'none')
      .map((el) => el.textContent.trim());
    return {
      open: document.body.classList.contains('phone-nav-open'),
      left: Math.round(nav.left),
      width: Math.round(nav.width),
      more,
      labels,
    };
  });
  if (!opened.open || opened.left < -1 || opened.width < 160 || opened.more !== 'none') {
    fail('phone drawer open', opened);
  }
  for (const name of ['Visit', 'Categories', 'Signatures', 'Send', 'Crew']) {
    if (!opened.labels.includes(name)) fail('phone drawer open', { missing: name, opened });
  }
  const back = drawer.locator('#phoneNavBack');
  const backBox = await back.boundingBox();
  if (!backBox || backBox.height < 44 || backBox.height > 52 || backBox.width < 120) fail('phone drawer back', backBox);
  await back.click();
  await drawer.waitForTimeout(50);
  if (await drawer.evaluate(() => document.body.classList.contains('phone-nav-open'))) {
    fail('phone drawer back', { open: true });
  }
  await menu.click();
  await drawer.waitForTimeout(50);
  await drawer.keyboard.press('Escape');
  await drawer.waitForTimeout(50);
  const escaped = await drawer.evaluate(() => ({
    open: document.body.classList.contains('phone-nav-open'),
    focus: document.activeElement?.id || '',
  }));
  if (escaped.open || escaped.focus !== 'chromeMenuBtn') fail('phone drawer escape', escaped);
  await menu.click();
  await drawer.locator('#phoneNavBackdrop').click({ position: { x: 300, y: 200 } });
  await drawer.waitForTimeout(50);
  if (await drawer.evaluate(() => document.body.classList.contains('phone-nav-open'))) {
    fail('phone drawer backdrop', { open: true });
  }
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await drawer.screenshot({ path: path.join(SHOT_DIR, 'phone-390-closed.png') });
  await menu.click();
  await drawer.screenshot({ path: path.join(SHOT_DIR, 'phone-390-open.png') });
  await drawer.keyboard.press('Escape');

  await drawer.evaluate(() => {
    const qr = window.EodPicQr;
    qr.getState().picUrl = 'https://eod-api.the-dump-bin.com/share/pic/?p=smoke';
    qr.showFullscreen();
  });
  const qrBox = await drawer.locator('#eodPicQrFsImg').boundingBox();
  const preview = await drawer.locator('#eodPicQrImg').boundingBox();
  if (!qrBox || qrBox.right > 391 || qrBox.width < 180 || (preview && qrBox.width <= preview.width)) {
    fail('phone qr', { qrBox, preview });
  }
  await drawer.locator('#eodPicQrFsClose').click();

  const clock = drawer.locator('[data-ss="clockIn"]');
  await clock.fill('8:00 AM');
  const typed = await clock.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { value: el.value, right: rect.right, vw: window.innerWidth };
  });
  if (typed.value !== '8:00 AM' || typed.right > typed.vw + 1) fail('phone type', typed);

  const signed = await drawer.evaluate(() => {
    const canvas = document.querySelector('#storeSupportCard canvas');
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const parent = canvas.parentElement.getBoundingClientRect();
    return { width: rect.width, parent: parent.width, right: rect.right, vw: window.innerWidth };
  });
  if (!signed || signed.width < 100 || signed.width > signed.parent + 1 || signed.right > signed.vw + 1) {
    fail('phone sign', signed);
  }

  await drawer.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
  const zoomed = await overflowReport(drawer);
  if (zoomed.overflow > 1 || zoomed.offenders.length) fail('phone enlarged text', zoomed);
  await phone.context.close();

  const shells = [
    { name: 'shell-561', width: 561, height: 900, kind: 'tabs' },
    { name: 'shell-600', width: 600, height: 900, kind: 'tabs' },
    { name: 'shell-768', width: 768, height: 1024, kind: 'sidebar' },
    { name: 'shell-1024', width: 1024, height: 768, kind: 'sidebar' },
  ];
  for (const shell of shells) {
    const openedShell = await openStore215(browser, origin, shell.width, shell.height, '#/signatures');
    const facts = await openedShell.page.evaluate(() => {
      const nav = document.getElementById('bottomNav');
      const box = nav.getBoundingClientRect();
      return {
        menu: getComputedStyle(document.getElementById('chromeMenuBtn')).display,
        more: getComputedStyle(document.querySelector('[data-slot="phone-more"]')).display,
        position: getComputedStyle(nav).position,
        width: Math.round(box.width),
        drawer: document.body.classList.contains('phone-nav-open'),
      };
    });
    const tabs = shell.kind === 'tabs'
      && facts.menu === 'none'
      && facts.more !== 'none'
      && facts.position === 'relative'
      && !facts.drawer;
    const sidebar = shell.kind === 'sidebar'
      && facts.menu === 'none'
      && facts.more === 'none'
      && facts.position === 'relative'
      && facts.width >= 200
      && !facts.drawer;
    if (shell.kind === 'tabs' ? !tabs : !sidebar) fail(shell.name, facts);
    await openedShell.page.screenshot({ path: path.join(SHOT_DIR, `${shell.name}.png`) });
    await openedShell.context.close();
  }
}

async function run() {
  const provided = process.env.PILOT_URL;
  const local = provided ? null : await startStaticServer();
  const origin = provided || local.origin;
  const launchOpts = fs.existsSync(LOCAL_CHROME)
    ? { headless: true, executablePath: LOCAL_CHROME }
    : { headless: true };
  const browser = await chromium.launch(launchOpts);

  try {
    if (process.env.PHONE_ONLY !== '1') {
    for (const viewport of VIEWPORTS) {
      for (const route of ROUTES) {
        const { context, page } = await openPage(browser, origin, viewport, route.hash);
        const layout = await measureLayout(page);
        const label = `${viewport.name} ${route.hash}`;
        if (layout.overflow > 1) fail(label, { overflow: layout.overflow });
        if (!layout.hasMount) fail(label, { mount: 'empty' });
        if (layout.theme !== 'gray-matter') fail(label, { theme: layout.theme });
        if (!/^#12151a$/i.test(layout.bg)) fail(label, { bg: layout.bg });
        if (layout.small.length) fail(`${label} touch`, layout.small);
        if (layout.clipped.length) fail(`${label} clipped`, layout.clipped);
        if (route.hash === '#/visit' && viewport.name === 'iphone-se') {
          const dialog = await probeAlert(page);
          if (!dialog?.visible || !dialog.inView) fail(`${label} dialog`, dialog);
        }
        await context.close();
      }
    }
    }

    const persist = await openPage(browser, origin, VIEWPORTS[2], '#/visit');
    const first = await persist.page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await persist.page.reload({ waitUntil: 'domcontentloaded' });
    await persist.page.waitForTimeout(600);
    const after = await persist.page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      stored: localStorage.getItem('eodFieldTheme'),
    }));
    if (first !== 'gray-matter' || after.theme !== 'gray-matter' || after.stored !== 'gray-matter') {
      fail('gray-matter persist', { first, after });
    }
    await persist.context.close();
    await runPhoneLayout(browser, origin);
  } finally {
    await browser.close();
    if (local) local.server.close();
  }

  if (failures.length) {
    console.error(JSON.stringify({ ok: false, failures }, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify({
    ok: true,
    viewports: VIEWPORTS.map((v) => v.name),
    routes: ROUTES.map((r) => r.hash),
  }, null, 2));
}

await run();
