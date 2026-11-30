'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('before photos are no longer cached on-device — PROD is the sole source across visits', () => {
  const store = read('js/features/set-before-store.js');

  // getBefores/setBefores/appendBefore are retired no-ops: nothing about a
  // before photo may be written to localStorage any more (that's what used
  // to fill devices up and trip "storage full").
  assert.match(store, /function getBefores\(\) \{\s*return \[\];\s*\}/);
  assert.match(store, /function setBefores\(\) \{/);
  const setBefores = store.slice(store.indexOf('function setBefores'), store.indexOf('function appendBefore'));
  assert.doesNotMatch(setBefores, /localStorage\.setItem/, 'setBefores must never write to localStorage');

  // Any base64 a device already accumulated under the old before-key gets
  // swept after first paint. A synchronous sweep during script load froze
  // the shell on the nav (Wolf's iPad) before the visit screen existed.
  assert.match(store, /function legacyBeforeKeys/);
  assert.match(store, /function purgeLegacyBefores/);
  assert.doesNotMatch(store, /purgeLegacyBefores\(\);/);
  const boot = read('js/boot.js');
  const afterPaint = boot.slice(boot.indexOf('EodRouter.init()'));
  assert.match(afterPaint, /legacyBeforeKeys/);
  assert.match(afterPaint, /setTimeout\(step, 0\)/);

  // Afters keep the old week-scoped (not day-scoped) contract — those still
  // need to survive a reload within the same visit.
  assert.match(store, /return `\$\{prefix \|\| AFTER_PREFIX\}\$\{s\}:\$\{w\}`;/);
  const key = store.slice(store.indexOf('function storageKey'), store.indexOf('function loadAll'));
  assert.doesNotMatch(key, /workDate|date/i, 'the after bucket key must be store + fiscal week only');
  assert.doesNotMatch(store, /MAX_AGE|setTimeout|setInterval|maxAgeMs/);
});

test('only an explicit wipe clears the week bucket', () => {
  const session = read('js/session.js');
  const line = session.split('\n').find((l) => l.includes('clearStoreWeek'));
  assert.ok(line, 'clearStoreWeek must still be reachable');
  // It has to sit behind the opt-in flag, never fire on a routine reset.
  const reset = session.slice(session.indexOf('async function resetVisit'));
  assert.match(reset, /if \(wipeSetBefores && global\.EodSetBeforeStore\) \{/);
  assert.ok(
    reset.indexOf('wipeSetBefores && global.EodSetBeforeStore') < reset.indexOf('clearStoreWeek'),
    'clearStoreWeek must be guarded by wipeSetBefores'
  );
});

test('the reconcile lane carries device-store befores forward without a date filter', () => {
  const rec = read('js/lib/set-photo-reconcile.js');
  const manifest = rec.slice(rec.indexOf('async function collectDeviceManifest'), rec.indexOf('async function collectDevicePhotos'));

  const localBranch = manifest.slice(manifest.indexOf('EodSetBeforeStore?.listSets'), manifest.indexOf('EodPhotoPipeline?.listJobs'));
  // Scoped to store + week so Monday's befores are still offered on Wednesday.
  assert.match(localBranch, /listSets\?\.\(store, week\)/);
  assert.doesNotMatch(localBranch, /workDate/, 'the device-store branch must not filter by day');

  // The pipeline-job branch is the one that must be day-scoped: a stale job
  // would otherwise be re-posted under today's date as a fresh capture.
  const jobBranch = manifest.slice(manifest.indexOf('EodPhotoPipeline?.listJobs'));
  assert.match(jobBranch, /String\(job\.workDate\) !== String\(S\.state\.workDate\)/);

  // Device store is collected first, and `seen` dedupes, so the carried-forward
  // copy wins over any same-bay pipeline job.
  assert.ok(
    manifest.indexOf('EodSetBeforeStore?.listSets') < manifest.indexOf('EodPhotoPipeline?.listJobs'),
    'device store must take precedence'
  );
  assert.match(manifest, /if \(!dbkey \|\| !bay \|\| seen\.has\(key\)\) return;/);
});

test('a full device prunes dead after-weeks and retries before losing the after carry-forward', () => {
  const store = read('js/features/set-before-store.js');

  assert.match(store, /function pruneStaleWeeks/);
  // Only earlier weeks go: a lead can work two stores inside one week.
  assert.match(store, /if \(week && week !== keep\) doomed\.push\(k\);/);
  // Befores are retired, so pruning only ever looks at after-buckets now.
  const prune = store.slice(store.indexOf('function pruneStaleWeeks'), store.indexOf('function saveAfters'));
  assert.match(prune, /k\.startsWith\(AFTER_PREFIX\)/);

  const saveAfters = store.slice(store.indexOf('function saveAfters'), store.indexOf('function dbkeyKey'));
  assert.match(saveAfters, /pruneStaleWeeks\(fiscalWeek\)/);
  assert.match(saveAfters, /EodDiag\?\.note\?\.\('set-store\.quota'/);
  assert.match(saveAfters, /leanCarryMap/);
  // It must rethrow, or the caller cannot tell the crew.
  assert.match(saveAfters, /throw err;/);
  assert.match(store, /function compactAfterBucket/);
  assert.match(read('js/boot.js'), /compactAfterBucket/);
  assert.match(read('js/lib/set-photo-reconcile.js'), /bytesFromPipelineJob/);
});

test('a failed carry-forward write is reported instead of swallowed', () => {
  const survey = read('js/features/set-survey.js');
  const chrome = read('js/chrome.js');

  const persist = survey.slice(survey.indexOf('function persistSlot'), survey.indexOf('function persistBefores'));
  assert.doesNotMatch(persist, /\} catch \(_\) \{\}/, 'persistSlot must not swallow');
  assert.match(persist, /EodDiag\?\.note\?\.\('set-store\.persist'/);
  assert.match(persist, /carry-over store on this phone is full/);

  assert.match(read('js/features/set-before-store.js'), /set-store\.quota/);
  assert.match(chrome, /carry store full/);
  assert.match(chrome, /quotaBlocked\?\.\(\)/);
});

test('a stored JPEG carry bucket compacts to the job id, and a new write does not put the JPEG back', () => {
  const memory = new Map();
  const localStorage = {
    get length() { return memory.size; },
    key(i) { return [...memory.keys()][i] || null; },
    getItem(k) { return memory.has(k) ? memory.get(k) : null; },
    setItem(k, v) {
      const s = String(v);
      if (s.includes('data:image') && s.length > 200) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      memory.set(k, s);
    },
    removeItem(k) { memory.delete(k); },
  };
  const ctx = { console, localStorage };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(read('js/features/set-before-store.js'), ctx);
  const Store = ctx.EodSetBeforeStore;
  const fat = `data:image/jpeg;base64,${'A'.repeat(400)}`;
  memory.set('eodSetAfters:351:P11W4', JSON.stringify({
    1234567: [{ bay: 1, dataUrl: fat, jobId: 'job-1', workDate: '2026-11-30' }],
  }));
  assert.equal(Store.compactAfterBucket('eodSetAfters:351:P11W4'), true);
  const stored = JSON.parse(memory.get('eodSetAfters:351:P11W4'));
  assert.equal(stored['1234567'][0].dataUrl, undefined);
  assert.equal(stored['1234567'][0].jobId, 'job-1');
  assert.equal(stored['1234567'][0].bay, 1);

  Store.setAfters('351', 'P11W4', '1234567', [
    { bay: 2, dataUrl: fat, photoBase64: fat, jobId: 'job-2' },
  ]);
  const next = JSON.parse(memory.get('eodSetAfters:351:P11W4'));
  assert.equal(next['1234567'][0].dataUrl, undefined);
  assert.equal(next['1234567'][0].photoBase64, undefined);
  assert.equal(next['1234567'][0].jobId, 'job-2');
  assert.equal(Store.quotaBlocked(), false);
});
