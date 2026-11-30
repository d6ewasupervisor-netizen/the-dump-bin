/* Set carry-forward store — AFTERS ONLY, and pointers only.
   Before photos used to be cached here (full base64, in localStorage). PROD
   keeps that job now. Afters used to land here as a second full JPEG so a
   later visit this week could still see them. localStorage is about 5 MB
   for the whole origin, so a normal morning of afters filled it and the
   carry write failed. The bytes stay in the photo pipeline (IndexedDB).
   This store keeps bay, job id, and the server URL once one exists.
   getBefores/setBefores/appendBefore stay no-ops. */
(function (global) {
  'use strict';

  const PREFIX = 'eodSetBefores:'; // legacy only — purged on boot, never written again
  const AFTER_PREFIX = 'eodSetAfters:';

  function normStore(s) {
    return String(s || '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  }

  function storageKey(store, fiscalWeek, prefix) {
    const s = normStore(store);
    const w = String(fiscalWeek || '').trim().toUpperCase();
    if (!s || !w) return null;
    return `${prefix || AFTER_PREFIX}${s}:${w}`;
  }

  function loadAll(store, fiscalWeek, prefix) {
    const key = storageKey(store, fiscalWeek, prefix);
    if (!key) return {};
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  /* Drop after-buckets from earlier fiscal weeks only. Other stores in the
     CURRENT week are left alone — a lead can work two stores in one week
     and each needs its own carry-forward. */
  function pruneStaleWeeks(keepWeek) {
    const keep = String(keepWeek || '').trim().toUpperCase();
    if (!keep) return 0;
    const doomed = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (!k.startsWith(AFTER_PREFIX)) continue;
      const week = k.slice(k.lastIndexOf(':') + 1);
      if (week && week !== keep) doomed.push(k);
    }
    for (const k of doomed) {
      try { localStorage.removeItem(k); } catch (_) { /* keep pruning */ }
    }
    return doomed.length;
  }

  /* True only while the last carry write failed. A later write that fits clears it, so
     the "storage full" label reflects now, not an error from earlier in the day. */
  let quotaBlocked = false;

  /* Other buckets of the same week, largest first. They are a carry-forward copy; the
     server holds the photos. Drop them one at a time until this write fits. */
  function evictOtherBuckets(keepKey, trySave) {
    const others = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k === keepKey || !k.startsWith(AFTER_PREFIX)) continue;
      let size = 0;
      try { size = (localStorage.getItem(k) || '').length; } catch (_) { /* skip */ }
      others.push({ k, size });
    }
    others.sort((a, b) => b.size - a.size);
    let dropped = 0;
    for (const o of others) {
      try { localStorage.removeItem(o.k); dropped += 1; } catch (_) { continue; }
      if (trySave()) return dropped;
    }
    return dropped;
  }

  /* A carry record is a pointer. JPEG data URLs are what filled the origin
     quota (about eight afters). Drop them on every write, including buckets
     loaded back from a phone that already stored the bytes. */
  function leanCarryPhoto(p) {
    if (!p || typeof p !== 'object') return p;
    if (p.dataUrl == null && p.photoBase64 == null) return p;
    const next = Object.assign({}, p);
    delete next.dataUrl;
    delete next.photoBase64;
    return next;
  }

  function leanCarryMap(map) {
    const out = {};
    const src = map && typeof map === 'object' ? map : {};
    for (const k of Object.keys(src)) {
      out[k] = Array.isArray(src[k]) ? src[k].map(leanCarryPhoto) : src[k];
    }
    return out;
  }

  function saveAfters(store, fiscalWeek, map) {
    const key = storageKey(store, fiscalWeek, AFTER_PREFIX);
    if (!key) return;
    const json = JSON.stringify(leanCarryMap(map));
    const trySave = () => {
      try { localStorage.setItem(key, json); return true; } catch (_) { return false; }
    };
    if (trySave()) { quotaBlocked = false; return; }
    const freed = pruneStaleWeeks(fiscalWeek);
    if (trySave()) {
      quotaBlocked = false;
      global.EodDiag?.note?.('set-store.pruned', `freed ${freed} stale week bucket(s)`);
      return;
    }
    const dropped = evictOtherBuckets(key, trySave);
    if (dropped && trySave()) {
      quotaBlocked = false;
      global.EodDiag?.note?.('set-store.pruned', `dropped ${dropped} other bucket(s)`);
      return;
    }
    quotaBlocked = true;
    const err = new Error('localStorage quota reached');
    err.name = 'QuotaExceededError';
    global.EodDiag?.note?.('set-store.quota', err);
    throw err;
  }

  function afterBucketKeys() {
    const keys = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(AFTER_PREFIX)) keys.push(k);
      }
    } catch (_) { /* listing keys must not block boot */ }
    return keys;
  }

  /* One bucket per call. Boot spaces these out so a full phone does not
     parse every store-week on the same turn as first paint. */
  function compactAfterBucket(key) {
    if (!key || !String(key).startsWith(AFTER_PREFIX)) return false;
    let raw = '';
    try { raw = localStorage.getItem(key) || ''; } catch (_) { return false; }
    if (!raw || (raw.indexOf('data:') === -1 && raw.indexOf('photoBase64') === -1)) return false;
    let map;
    try { map = JSON.parse(raw); } catch (_) { return false; }
    const json = JSON.stringify(leanCarryMap(map));
    if (json === raw) return false;
    try {
      localStorage.setItem(key, json);
      quotaBlocked = false;
      global.EodDiag?.note?.('set-store.lean', key);
      return true;
    } catch (err) {
      quotaBlocked = true;
      global.EodDiag?.note?.('set-store.quota', err);
      return false;
    }
  }

  function dbkeyKey(dbkey) {
    return String(dbkey || '').replace(/\D/g, '').replace(/^0+/, '');
  }

  /* Retired — PROD is now the sole source for carried-forward befores.
     Kept as no-ops so every existing caller (set-survey.js, signoff-home.js,
     device-photo-flush.js, set-photo-reconcile.js) keeps working unchanged;
     they just always see an empty before set. */
  function getBefores() {
    return [];
  }

  function setBefores() {
    /* no-op — see file header */
  }

  function appendBefore() {
    return [];
  }

  function getAfters(store, fiscalWeek, dbkey) {
    const all = loadAll(store, fiscalWeek, AFTER_PREFIX);
    const k = dbkeyKey(dbkey);
    return Array.isArray(all[k]) ? all[k].slice() : [];
  }

  function setAfters(store, fiscalWeek, dbkey, photos) {
    const all = loadAll(store, fiscalWeek, AFTER_PREFIX);
    const k = dbkeyKey(dbkey);
    if (!k) return;
    all[k] = Array.isArray(photos) ? photos : [];
    saveAfters(store, fiscalWeek, all);
  }

  function clearStoreWeek(store, fiscalWeek) {
    const afterKey = storageKey(store, fiscalWeek, AFTER_PREFIX);
    if (afterKey) localStorage.removeItem(afterKey);
  }

  function listSets(store, fiscalWeek) {
    const afters = loadAll(store, fiscalWeek, AFTER_PREFIX);
    return Object.keys(afters).map((dbkey) => ({
      dbkey,
      before: [],
      after: Array.isArray(afters[dbkey]) ? afters[dbkey] : [],
    }));
  }

  function clearAllForStore(store) {
    const s = normStore(store);
    if (!s) return;
    const prefix = `${AFTER_PREFIX}${s}:`;
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  }

  /* One-time sweep: earlier builds wrote full-resolution base64 before-
     photos into eodSetBefores:* keys. That's the actual cause of "storage
     full" — this clears it out immediately on any device that already hit
     quota, rather than waiting for a day-reset that never fully cleared it
     anyway (see the retired comment this file used to carry). */
  function legacyBeforeKeys() {
    const doomed = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) doomed.push(k);
      }
    } catch (_) { /* listing keys must not block boot */ }
    return doomed;
  }

  /* Sync sweep. Do not call this while the shell is still painting — a device
     full of base64 before-keys (Wolf's iPad) freezes on the nav and never
     reaches the visit screen. Boot schedules one delete per turn instead. */
  function purgeLegacyBefores() {
    const doomed = legacyBeforeKeys();
    for (const k of doomed) {
      try { localStorage.removeItem(k); } catch (_) { /* keep purging */ }
    }
    if (doomed.length) global.EodDiag?.note?.('set-store.legacy-purge', `${doomed.length} key(s)`);
    return doomed.length;
  }

  global.EodSetBeforeStore = {
    loadAll,
    getBefores,
    setBefores,
    getAfters,
    setAfters,
    appendBefore,
    listSets,
    clearStoreWeek,
    clearAllForStore,
    pruneStaleWeeks,
    afterBucketKeys,
    compactAfterBucket,
    leanCarryMap,
    storageKey,
    legacyBeforeKeys,
    purgeLegacyBefores,
    quotaBlocked: () => quotaBlocked,
  };
})(typeof window !== 'undefined' ? window : globalThis);
