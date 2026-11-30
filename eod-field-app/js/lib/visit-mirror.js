/* Persist / hydrate a store+date visit snapshot so a second login matches the lead. */
(function (global) {
  'use strict';

  const API = 'https://eod-api.the-dump-bin.com/api/digital-signoffs/visit-mirror';
  let persistTimer = null;
  let applying = false;
  let lastKey = '';
  let lastPutAt = 0;

  function session() {
    return global.EodSession;
  }

  function headers() {
    return global.EodApi?.dayConfirmHeaders?.({ 'Content-Type': 'application/json' })
      || { 'Content-Type': 'application/json' };
  }

  function snapshotFromSession(S) {
    const state = S?.state || {};
    // The lead the app actually knows is the selected shift's visit lead; a rep
    // never has state.leadEmail, which is why the column used to stay empty.
    const shiftStore = String(state.selectedShift?.storeNumber || '').replace(/\D/g, '').replace(/^0+/, '');
    const here = String(state.storeNumber || '').replace(/\D/g, '').replace(/^0+/, '');
    const shiftOk = !shiftStore || !here || shiftStore === here;
    const leadEmail = shiftOk
      ? (state.selectedShift?.visitLeadEmail || state.leadEmail || '')
      : '';
    return {
      storeNumber: state.storeNumber,
      workDate: state.workDate,
      visitId: state.selectedShift?.visitId || null,
      leadName: S.resolvedLeadName?.() || state.leadName || '',
      leadEmail,
      payload: {
        leadName: state.leadName || '',
        leadEmail,
        notes: state.notes || '',
        checkInManager: state.checkInManager || '',
        checkOutManager: state.checkOutManager || '',
        visitStep: state.visitStep || 'setup',
        cartPhotoDone: !!state.cartPhotoDone,
        checkInDone: !!state.checkInDone,
        beforesStepDone: !!state.beforesStepDone,
        sheetAcknowledged: !!state.sheetAcknowledged,
        instaworkYes: state.instaworkYes,
        instaworkSavedInfo: state.instaworkSavedInfo || null,
        instaworkOfficeSubmitted: !!state.instaworkOfficeSubmitted,
        kompassTimesheetYes: state.kompassTimesheetYes,
        materialsReadYes: state.materialsReadYes,
        notInStoreSelected: Array.isArray(state.notInStoreSelected) ? state.notInStoreSelected.slice() : [],
        notInSiSelected: Array.isArray(state.notInSiSelected) ? state.notInSiSelected.slice() : [],
        extraVisitIds: Array.isArray(state.extraVisitIds) ? state.extraVisitIds.map(String) : [],
        managerNamePool: Array.isArray(state.managerNamePool) ? state.managerNamePool.slice() : [],
        fredmeyerEmailPool: Array.isArray(state.fredmeyerEmailPool) ? state.fredmeyerEmailPool.slice() : [],
        helpdeskSubmittedReports: scopedHelpdeskReports(state),
        helpdeskResolution: state.helpdeskResolution || null,
        addRetailOdysseyTeam: !!state.addRetailOdysseyTeam,
        selectedShift: state.selectedShift
          ? {
              visitId: state.selectedShift.visitId,
              storeNumber: state.selectedShift.storeNumber,
              projectName: state.selectedShift.projectName,
              visitLead: state.selectedShift.visitLead,
              visitLeadEmail: state.selectedShift.visitLeadEmail,
            }
          : null,
        signatureDataUrl: state.signatureDataUrl || '',
        proxyEodStamp: state.proxyEodStamp || '',
        lieuSignoffStamp: state.lieuSignoffStamp || '',
      },
    };
  }

  function scopedHelpdeskReports(state) {
    const raw = Array.isArray(state?.helpdeskSubmittedReports) ? state.helpdeskSubmittedReports : [];
    const store = state?.storeNumber || '';
    const rows = state?.sheet?.rows || [];
    const list = global.EodSendSheetsLogic?.reportsForStore
      ? global.EodSendSheetsLogic.reportsForStore(raw, store, rows)
      : raw;
    return list.map((report) => Object.assign({}, report, {
      storeNumber: report.storeNumber || store,
    }));
  }

  function hasWork(payload) {
    if (!payload) return false;
    return !!(
      payload.checkInManager
      || payload.checkOutManager
      || payload.signatureDataUrl
      || payload.proxyEodStamp
      || payload.lieuSignoffStamp
      || payload.cartPhotoDone
      || payload.checkInDone
      || payload.beforesStepDone
      || payload.notes
      || payload.sheetAcknowledged
      || payload.instaworkYes != null
      || payload.kompassTimesheetYes != null
      || payload.materialsReadYes != null
      || (payload.notInStoreSelected && payload.notInStoreSelected.length)
      || (payload.notInSiSelected && payload.notInSiSelected.length)
      || (payload.helpdeskSubmittedReports && payload.helpdeskSubmittedReports.length)
      || (payload.visitStep && payload.visitStep !== 'setup')
      || payload.selectedShift?.visitId
      || (payload.managerNamePool && payload.managerNamePool.length)
      || payload.addRetailOdysseyTeam
    );
  }

  function applyPayload(S, mirror) {
    if (!S || !mirror?.payload) return false;
    const p = mirror.payload;
    const skipIdentity = !!(S.shouldSkipMirrorIdentity?.(
      S.state.storeNumber,
      S.state.workDate,
      mirror.visitId || p.selectedShift?.visitId || S.state.selectedShift?.visitId
    ) || S.state.skipMirrorIdentity);
    applying = true;
    try {
      const patch = {
        leadEmail: p.leadEmail || S.state.leadEmail || '',
        notes: p.notes || S.state.notes || '',
        visitStep: p.visitStep || S.state.visitStep || 'setup',
        cartPhotoDone: !!(S.state.cartPhotoDone || p.cartPhotoDone),
        checkInDone: skipIdentity ? !!S.state.checkInDone : !!(S.state.checkInDone || p.checkInDone),
        beforesStepDone: !!(S.state.beforesStepDone || p.beforesStepDone),
        sheetAcknowledged: !!(S.state.sheetAcknowledged || p.sheetAcknowledged),
      };
      if (!skipIdentity) {
        patch.leadName = p.leadName || S.state.leadName || '';
        patch.checkInManager = p.checkInManager || S.state.checkInManager || '';
        patch.checkOutManager = p.checkOutManager || S.state.checkOutManager || '';
      }
      if (p.instaworkYes != null) patch.instaworkYes = p.instaworkYes;
      if (p.instaworkSavedInfo) patch.instaworkSavedInfo = p.instaworkSavedInfo;
      if (p.instaworkOfficeSubmitted) patch.instaworkOfficeSubmitted = true;
      if (p.kompassTimesheetYes != null) patch.kompassTimesheetYes = p.kompassTimesheetYes;
      if (p.materialsReadYes != null) patch.materialsReadYes = p.materialsReadYes;
      if (Array.isArray(p.notInStoreSelected) && p.notInStoreSelected.length) {
        patch.notInStoreSelected = p.notInStoreSelected.slice();
      }
      if (Array.isArray(p.notInSiSelected) && p.notInSiSelected.length) {
        patch.notInSiSelected = p.notInSiSelected.slice();
      }
      if (Array.isArray(p.extraVisitIds) && p.extraVisitIds.length && !(S.state.extraVisitIds || []).length) {
        patch.extraVisitIds = p.extraVisitIds.map(String);
      }
      if (Array.isArray(p.managerNamePool) && p.managerNamePool.length) {
        patch.managerNamePool = p.managerNamePool.slice();
      }
      if (Array.isArray(p.fredmeyerEmailPool) && p.fredmeyerEmailPool.length) {
        patch.fredmeyerEmailPool = p.fredmeyerEmailPool.slice();
      }
      if (Array.isArray(p.helpdeskSubmittedReports)) {
        const kept = global.EodSendSheetsLogic?.reportsForStore
          ? global.EodSendSheetsLogic.reportsForStore(
            p.helpdeskSubmittedReports,
            S.state.storeNumber,
            S.state.sheet?.rows
          )
          : p.helpdeskSubmittedReports.filter((r) => r && typeof r === 'object');
        patch.helpdeskSubmittedReports = kept;
      }
      if (p.helpdeskResolution && typeof p.helpdeskResolution === 'object') {
        patch.helpdeskResolution = p.helpdeskResolution;
      }
      if (p.addRetailOdysseyTeam) patch.addRetailOdysseyTeam = true;
      if (!skipIdentity && typeof p.proxyEodStamp === 'string') {
        patch.proxyEodStamp = /^EOD submitted \d{2}\/\d{2}\/\d{2}$/.test(p.proxyEodStamp)
          ? p.proxyEodStamp
          : '';
      }
      if (!skipIdentity && typeof p.lieuSignoffStamp === 'string') {
        patch.lieuSignoffStamp = /^Signed \d{2}\/\d{2}\/\d{2}$/.test(p.lieuSignoffStamp)
          ? p.lieuSignoffStamp
          : '';
      }
      S.patch(patch, 'visit-mirror');
      if (!skipIdentity && p.signatureDataUrl && S.state.signatureDataUrl !== p.signatureDataUrl) {
        S.state.signatureDataUrl = p.signatureDataUrl;
        try {
          if (p.signatureDataUrl) localStorage.setItem('kompassSignature', p.signatureDataUrl);
        } catch (_) {}
        const lead = global.EodLeadSignatureOwner?.shiftLead(p.selectedShift) || {};
        S.setSignatureSigner?.({
          email: lead.email || p.leadEmail || '',
          name: lead.name || p.leadName || '',
        });
        S.emit?.('signature');
      }
    } finally {
      applying = false;
    }
    return true;
  }

  function selectMirroredShift(S, mirror) {
    const visitId = String(mirror?.visitId || mirror?.payload?.selectedShift?.visitId || '');
    if (!visitId || !S) return;
    const shifts = S.state.shifts || [];
    const found = shifts.find((s) => String(s.visitId) === visitId);
    if (!found) return;
    if (String(S.state.selectedShift?.visitId || '') === visitId) return;
    applying = true;
    try {
      S.patch({ selectedShift: found }, 'visit-mirror-shift');
    } finally {
      applying = false;
    }
  }

  async function fetchMirror(store, date) {
    if (!store || !date || !global.authFetch) return null;
    const qs = new URLSearchParams({ store, date });
    const resp = await global.authFetch(`${API}?${qs}`, {
      skipBusy: true,
      noBounceOn401: true,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.mirror) return null;
    return data.mirror;
  }

  async function hydrate(S) {
    const store = S?.state?.storeNumber;
    const date = S?.state?.workDate;
    if (!store || !date) return null;
    const key = `${store}|${date}`;
    try {
      const mirror = await fetchMirror(store, date);
      if (!mirror?.payload) return null;
      applyPayload(S, mirror);
      selectMirroredShift(S, mirror);
      lastKey = key;
      return mirror;
    } catch (err) {
      console.warn('[visit-mirror] hydrate', err.message || err);
      return null;
    }
  }

  async function persistNow(S) {
    if (applying || !S?.state?.storeNumber || !S.state.workDate || !global.authFetch) return;
    const body = snapshotFromSession(S);
    if (!hasWork(body.payload)) return;
    const key = `${body.storeNumber}|${body.workDate}`;
    lastKey = key;
    lastPutAt = Date.now();
    try {
      await global.authFetch(API, {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify(body),
        skipBusy: true,
        noBounceOn401: true,
      });
    } catch (err) {
      console.warn('[visit-mirror] persist', err.message || err);
    }
  }

  function schedulePersist(S) {
    if (applying) return;
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistTimer = null;
      persistNow(S || session()).catch(() => {});
    }, 800);
  }

  function init() {
    if (init._bound) return;
    init._bound = true;
    const S = session();
    if (!S?.on) return;
    S.on((_state, reason) => {
      if (applying) return;
      if (reason === 'load' || reason === 'visit-mirror' || reason === 'visit-mirror-shift') return;
      if (!S.state?.storeNumber || !S.state.workDate) return;
      schedulePersist(S);
    });
  }

  global.EodVisitMirror = {
    init,
    hydrate,
    persist: schedulePersist,
    persistNow,
    applyPayload,
    selectMirroredShift,
    snapshotFromSession,
    hasWork,
  };
})(typeof window !== 'undefined' ? window : globalThis);
