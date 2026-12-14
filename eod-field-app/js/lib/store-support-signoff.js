/* P12W2 Store Support on a Kompass ISE shift. */
(function (global) {
  'use strict';

  const WEEK = 'P12W2';
  const WEEK_START = '2026-12-13';
  const WEEK_END = '2026-12-19';
  const LINES = [
    "Log the whole crew's hours under Kompass Maintenance. 20 hours max per store, per week.",
    'The Kompass Maintenance comment must say: Store Support',
  ];
  const CHECKLIST = [
    'Missing price tag walk (list to the PIC)',
    'Shelf extenders checked for stock and tagging',
    'Code date check on Kroger, Simple Truth and Private Selection in Chips, Cookies and Crackers, Gondola Candy, Shelf Stable Juice',
    'Kompass cart cleaned and worked to the floor',
    'Equipment area organized',
    'Channel strips cleaned',
    'Data skins and overlays cleaned, hung or replaced',
  ];
  const STORES = {
    19: 8, 23: 8, 28: 8, 31: 8, 53: 8, 215: 8, 391: 8, 459: 8, 658: 8, 682: 8,
  };

  function normStore(n) {
    return String(n == null ? '' : n).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  }

  function isKompassIseShift(shift) {
    if (!shift) return false;
    const id = Number(shift.projectId ?? shift.project_id);
    if (id === 1) return true;
    const type = String(shift.kompassType || '').trim().toLowerCase();
    if (type === 'kompass ise') return true;
    const name = String(shift.projectName || shift.shiftType || '').toLowerCase();
    if (/cut\s*in/.test(name) || /blitz/.test(name) || /\bdiv\b/.test(name)) return false;
    return /kompass\s*ise/.test(name);
  }

  function applies(store, fiscalWeek, shift, workDate) {
    if (!STORES[normStore(store)]) return false;
    if (!isKompassIseShift(shift)) return false;
    const week = String(fiscalWeek || '').trim().toUpperCase();
    if (week) return week === WEEK;
    const d = String(workDate || '').slice(0, 10);
    return d >= WEEK_START && d <= WEEK_END;
  }

  const api = {
    WEEK,
    LINES,
    CHECKLIST,
    STORES,
    normStore,
    isKompassIseShift,
    applies,
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  global.EodStoreSupportLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
