/* Set survey / dual PROD+SI photo closeout ? smart bay capture UX. */
(function (global) {
  'use strict';

  const API = 'https://eod-api.the-dump-bin.com/api/field-set';
  const DS_API = 'https://eod-api.the-dump-bin.com/api/digital-signoffs';
  const API_ORIGIN = 'https://eod-api.the-dump-bin.com';
  const LIVE_ZOOM_MIN = 0.5;
  const LIVE_ZOOM_MAX = 4;
  const LIVE_ZOOM_STEP = 0.25;
  const THUMB_MAX_EDGE = 360;
  // Resolved at call time: a bundle load-order slip must not brick capture.
  const BayLogic = () => global.EodBayCountLogic;

  /* The live camera's toast lives inside openLiveCamera, but enqueueLocal runs
     in render()'s scope and needs to speak to a shooter whose screen is
     covered by the camera. Published here while a camera is open. */
  let activeCameraToast = null;

  /* toDataURL is synchronous and its cost tracks pixel count, so running it on
     a multi-megapixel capture blocks the shutter. Scale to thumbnail size
     first - roughly a hundredth of the pixels for the same picture on screen. */
  function thumbDataUrl(canvas) {
    if (!canvas) return null;
    try {
      const edge = Math.max(canvas.width, canvas.height);
      if (edge <= THUMB_MAX_EDGE) return canvas.toDataURL('image/jpeg', 0.5);
      const scale = THUMB_MAX_EDGE / edge;
      const small = document.createElement('canvas');
      small.width = Math.max(1, Math.round(canvas.width * scale));
      small.height = Math.max(1, Math.round(canvas.height * scale));
      small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
      return small.toDataURL('image/jpeg', 0.5);
    } catch (_) {
      return null;
    }
  }

  function photoBay(p, fallback = null) {
    const n = Number(p?.bay ?? p?.bayIndex);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  function photoId(p) {
    return p?.id ?? p?.photoId ?? p?.imageId ?? p?.actionId ?? p?.reportId ?? p?.sectionId ?? null;
  }

  function selectedFilesInOrder(files) {
    return [...(files || [])];
  }

  function isOwnedPhotoUrl(url) {
    const value = String(url || '').trim();
    if (/^(data:|blob:)/i.test(value) || value.startsWith('/api/')) return true;
    try {
      const parsed = new URL(value);
      return parsed.hostname === 'eod-api.the-dump-bin.com' && parsed.pathname.startsWith('/api/');
    } catch (_) {
      return false;
    }
  }

  function ownedRemotePhoto(p, { rowId, slot, source } = {}) {
    const resolvedSource = String(p?.source || source || (slot === 'before' ? 'prod' : 'si')).toLowerCase();
    const resolvedId = photoId(p);
    const suppliedUrl = String(p?.url || '').trim();
    const suppliedThumb = String(p?.thumbUrl || '').trim();
    let url = isOwnedPhotoUrl(suppliedUrl) ? suppliedUrl : '';
    let thumbUrl = isOwnedPhotoUrl(suppliedThumb) ? suppliedThumb : '';
    if ((!url || !thumbUrl) && rowId && resolvedId != null && /^(prod|si)$/.test(resolvedSource)) {
      const base = `${DS_API}/rows/${encodeURIComponent(rowId)}/photos/${resolvedSource}/${encodeURIComponent(resolvedId)}/image`;
      if (!url) url = base;
      if (!thumbUrl) thumbUrl = `${base}?thumb=1`;
    }
    return {
      slot: p?.slot || slot,
      source: resolvedSource,
      id: resolvedId,
      label: p?.label || `Bay ${photoBay(p, 1)}`,
      url,
      thumbUrl: thumbUrl || url,
      bayIndex: photoBay(p),
    };
  }

  function storedPhoto(p, { rowId, slot, fallbackName } = {}) {
    const dataUrl = p?.dataUrl || p?.photoBase64 || '';
    const remote = ownedRemotePhoto(p, { rowId, slot, source: p?.source });
    const hasLocal = /^(data:|blob:)/i.test(String(dataUrl || ''));
    const offloaded = !!(p?.offloaded || (isOwnedPhotoUrl(p?.url) && !hasLocal));
    const full = (!offloaded && dataUrl) || remote.url || p?.previewUrl || p?.preview || '';
    const suppliedPreview = [p?.thumbUrl, p?.previewUrl, p?.preview]
      .map((value) => String(value || '').trim())
      .find(isOwnedPhotoUrl) || '';
    const preview = suppliedPreview || (offloaded ? '' : dataUrl) || remote.thumbUrl || full;
    return {
      bay: photoBay(p, 1),
      preview,
      photoBase64: offloaded ? null : (/^(data:|blob:)/i.test(String(dataUrl || preview)) ? (dataUrl || preview) : null),
      url: full,
      thumbUrl: remote.thumbUrl || preview,
      source: p?.source || remote.source || 'device',
      id: photoId(p) || p?.board?.photoId || null,
      uploadStatus: p?.uploadStatus || (offloaded ? 'on board' : 'on device'),
      fileName: p?.fileName || fallbackName,
      jobId: p?.jobId || null,
      offloaded,
    };
  }

  function deviceStoreRecord(p, { workDate } = {}) {
    const url = isOwnedPhotoUrl(p?.url) ? String(p.url).trim() : '';
    const thumbUrl = isOwnedPhotoUrl(p?.thumbUrl) ? String(p.thumbUrl).trim() : url;
    const jobId = p?.jobId || null;
    /* Bytes live on the pipeline job in IndexedDB. A data URL here is a
       second full JPEG in a ~5 MB bucket, which is the "carry store full"
       failure. Keep the pointer only. */
    if (!jobId && !url) return null;
    return {
      bay: photoBay(p, 1),
      url: url || undefined,
      thumbUrl: thumbUrl || undefined,
      source: p?.source || undefined,
      id: photoId(p) || undefined,
      uploadStatus: p?.uploadStatus || undefined,
      jobId,
      offloaded: !!(p?.offloaded || url),
      workDate: workDate || p?.workDate || undefined,
      capturedAt: Date.now(),
    };
  }

  function esc(s) {
    return global.EodApi.escapeHtml(s);
  }

  function queryParams() {
    const raw = String(location.hash || '').split('?')[1] || '';
    return new URLSearchParams(raw);
  }

  function sidePill(side) {
    const st = String(side?.status || 'unknown');
    const cls =
      st === 'completed' || st === 'complete' || st === 'ok' || st === 'ok_already_complete'
        ? 'ok'
        : st === 'open' || st === 'in progress' || st === 'incomplete'
          ? 'warn'
          : st === 'error' || st === 'not_found' || st === 'unavailable'
            ? 'danger'
            : '';
    return `<span class="pill ${cls}">${esc(st.replace(/_/g, ' '))}</span>`;
  }

  function storeDayVisitIds() {
    const S = global.EodSession;
    const fromList = (S.state.shifts || []).map((s) => s.visitId).filter(Boolean);
    const selected = S.state.selectedShift?.visitId;
    return [...new Set([...fromList, selected].filter(Boolean).map(String))];
  }

  async function fetchStatus(dbkey, rowId, opts = {}) {
    if (!opts.fresh && !opts.skipCache) {
      const cached = global.EodStoreProdWarm?.peekStatus?.(dbkey);
      if (cached) return cached;
    }
    const S = global.EodSession;
    const qs = new URLSearchParams({
      store: S.state.storeNumber,
      date: S.state.workDate,
      dbkey,
    });
    if (rowId) qs.set('rowId', rowId);
    if (S.state.selectedShift?.visitId) qs.set('visitId', S.state.selectedShift.visitId);
    const ids = storeDayVisitIds();
    if (ids.length) qs.set('visitIds', ids.join(','));
    if (opts.resetId) qs.set('resetId', opts.resetId);
    if (opts.fresh) qs.set('fresh', '1');
    const resp = await global.authFetch(`${API}/status?${qs}`, { skipBusy: true });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `Status failed (${resp.status})`);
    try { global.EodStoreProdWarm?.putStatus?.(dbkey, data.status); } catch (_) {}
    return data.status;
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read photo'));
      reader.readAsDataURL(file);
    });
  }

  async function preparePhoto(fileOrBlob, type) {
    if (global.EodPhotoCompress?.compressFile) {
      const out = await global.EodPhotoCompress.compressFile(fileOrBlob, type || 'set');
      return out.dataUrl;
    }
    if (fileOrBlob instanceof Blob) return fileToDataUrl(fileOrBlob);
    return String(fileOrBlob || '');
  }

  async function uploadPhoto({ dbkey, rowId, slot, bay, photoBase64, visitId, resetId, taskId }) {
    const S = global.EodSession;
    const headers = global.EodApi.dayConfirmHeaders({ 'Content-Type': 'application/json' });
    const body = JSON.stringify({
      storeNumber: S.state.storeNumber,
      workDate: S.state.workDate,
      dbkey,
      rowId,
      slot,
      bay,
      photoBase64,
      visitId: visitId || S.state.selectedShift?.visitId || null,
      visitIds: storeDayVisitIds(),
      resetId: resetId || null,
      taskId: taskId || null,
    });
    const resp = await global.authFetch(`${API}/photo`, { method: 'POST', headers, body });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok && !data.result) throw new Error(data.error || `Upload failed (${resp.status})`);
    return data.result || data;
  }

  async function crossFill(dbkey, rowId) {
    const S = global.EodSession;
    const headers = global.EodApi.dayConfirmHeaders({ 'Content-Type': 'application/json' });
    const body = JSON.stringify({
      storeNumber: S.state.storeNumber,
      workDate: S.state.workDate,
      dbkey,
      rowId,
      visitId: S.state.selectedShift?.visitId || null,
      visitIds: storeDayVisitIds(),
      direction: 'auto',
    });
    const resp = await global.authFetch(`${API}/cross-fill`, { method: 'POST', headers, body, skipBusy: true });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || `Cross-fill failed (${resp.status})`);
    return data.result;
  }

  async function completeSet(dbkey, rowId, ids) {
    const S = global.EodSession;
    const headers = global.EodApi.dayConfirmHeaders({ 'Content-Type': 'application/json' });
    const body = JSON.stringify({
      storeNumber: S.state.storeNumber,
      workDate: S.state.workDate,
      dbkey,
      rowId,
      visitId: ids?.visitId || S.state.selectedShift?.visitId || null,
      visitIds: storeDayVisitIds(),
      resetId: ids?.resetId || null,
      taskId: ids?.taskId || null,
      skipProd: !!ids?.skipProd,
      skipSi: !!ids?.skipSi,
      markSheet: true,
    });
    const durable = global.EodFieldSetJobs;
    if (durable?.submit) {
      const key = durable.operationKey('complete', durable.hashText(body));
      return durable.submit('complete', {
        headers,
        body,
        idempotencyKey: key,
        timeoutMs: 8 * 60 * 1000,
      });
    }
    const resp = await global.authFetch(`${API}/complete`, { method: 'POST', headers, body });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok && !data.result) throw new Error(data.error || `Complete failed (${resp.status})`);
    return data.result || data;
  }

  /**
   * Live camera stays open for sequential bay capture.
   * Auto-closes only after every bay is filled; otherwise Exit is manual.
   */
  function openLiveCamera({ getLabel, onCapture, shouldContinue, onLoadFiles, loadLabel, onStop }) {
    const overlay = document.createElement('div');
    overlay.className = 'vf-live-camera';
    overlay.innerHTML = `
      <div class="vf-live-camera-inner">
        <div class="vf-live-camera-hud" data-hud>Bay ?</div>
        <div class="vf-live-camera-toast" data-toast hidden></div>
        <p class="vf-live-camera-fallback" data-fallback hidden>Camera unavailable. Load photos from this device.</p>
        <video playsinline autoplay muted></video>
        <canvas hidden></canvas>
        <div class="vf-live-camera-bar">
          <label class="vf-zoom">Zoom <input type="range" min="${LIVE_ZOOM_MIN}" max="${LIVE_ZOOM_MAX}" step="${LIVE_ZOOM_STEP}" value="1"></label>
          <label class="btn btn-secondary set-file-btn">${esc(loadLabel || 'Load photos')}
            <input type="file" accept="image/*" multiple data-act="load" hidden>
          </label>
          <button type="button" class="btn btn-secondary" data-act="close">Exit</button>
        </div>
        <button type="button" class="vf-capture-float" data-act="shutter">Capture</button>
      </div>`;
    document.body.appendChild(overlay);
    const video = overlay.querySelector('video');
    const canvas = overlay.querySelector('canvas');
    const zoomInput = overlay.querySelector('input[type="range"]');
    const hud = overlay.querySelector('[data-hud]');
    const toast = overlay.querySelector('[data-toast]');
    const shutterBtn = overlay.querySelector('[data-act="shutter"]');
    const CAPTURE_POS_KEY = 'eod.captureButtonPos';
    function clampCapture(x, y) {
      const w = shutterBtn.offsetWidth || 84;
      const h = shutterBtn.offsetHeight || 84;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - h - 8);
      return {
        x: Math.min(maxX, Math.max(8, x)),
        y: Math.min(maxY, Math.max(8, y)),
      };
    }
    function placeCapture(x, y) {
      const pos = clampCapture(x, y);
      shutterBtn.style.left = `${pos.x}px`;
      shutterBtn.style.top = `${pos.y}px`;
      shutterBtn.style.right = 'auto';
      shutterBtn.style.bottom = 'auto';
      return pos;
    }
    function defaultCapturePos() {
      const w = 84;
      const h = 84;
      return clampCapture(window.innerWidth - w - 24, window.innerHeight - h - 160);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(CAPTURE_POS_KEY) || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) placeCapture(saved.x, saved.y);
      else {
        const pos = defaultCapturePos();
        placeCapture(pos.x, pos.y);
      }
    } catch (_) {
      const pos = defaultCapturePos();
      placeCapture(pos.x, pos.y);
    }
    let captureDrag = null;
    let captureMoved = false;
    shutterBtn.addEventListener('pointerdown', (ev) => {
      if (ev.button != null && ev.button !== 0) return;
      const rect = shutterBtn.getBoundingClientRect();
      captureDrag = {
        id: ev.pointerId,
        dx: ev.clientX - rect.left,
        dy: ev.clientY - rect.top,
        x: ev.clientX,
        y: ev.clientY,
      };
      captureMoved = false;
      try { shutterBtn.setPointerCapture(ev.pointerId); } catch (_) {}
    });
    shutterBtn.addEventListener('pointermove', (ev) => {
      if (!captureDrag || ev.pointerId !== captureDrag.id) return;
      if (Math.hypot(ev.clientX - captureDrag.x, ev.clientY - captureDrag.y) > 8) captureMoved = true;
      if (!captureMoved) return;
      placeCapture(ev.clientX - captureDrag.dx, ev.clientY - captureDrag.dy);
    });
    shutterBtn.addEventListener('pointerup', (ev) => {
      if (!captureDrag || ev.pointerId !== captureDrag.id) return;
      if (captureMoved) {
        const rect = shutterBtn.getBoundingClientRect();
        try { localStorage.setItem(CAPTURE_POS_KEY, JSON.stringify({ x: rect.left, y: rect.top })); } catch (_) {}
      }
      captureDrag = null;
    });
    shutterBtn.addEventListener('pointercancel', () => { captureDrag = null; });
    const loadInput = overlay.querySelector('[data-act="load"]');
    const fallback = overlay.querySelector('[data-fallback]');
    const zoomLabel = overlay.querySelector('.vf-zoom');
    let stream = null;
    let zoom = 1;
    let busy = false;

    // Wake-lock: prevents the screen from sleeping while the camera is open.
    // Released in stop(); re-acquired if the OS drops it (e.g. tab-switch back).
    let wakeLock = null;
    async function acquireWakeLock() {
      if (!navigator.wakeLock) return;
      try {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } catch (_) { /* wakeLock not granted — not fatal */ }
    }
    function releaseWakeLock() {
      try { wakeLock?.release(); } catch (_) {}
      wakeLock = null;
    }
    // Re-acquire after tab-switch returns (OS may have dropped the lock while hidden).
    const onVisibilityForWakeLock = () => {
      if (document.visibilityState === 'visible' && !wakeLock && stream) acquireWakeLock();
    };
    document.addEventListener('visibilitychange', onVisibilityForWakeLock);

    function refreshHud() {
      if (hud) hud.textContent = (typeof getLabel === 'function' ? getLabel() : null) || 'Capture';
    }

    let toastTimer = null;
    function flashToast(text) {
      if (!toast) return;
      toast.hidden = !text;
      toast.textContent = text || '';
      if (toastTimer) clearTimeout(toastTimer);
      if (!text) return;
      toastTimer = setTimeout(() => {
        toast.hidden = true;
        toast.textContent = '';
      }, 900);
    }
    activeCameraToast = flashToast;

    function start() {
      global.EodCaptureOrient?.begin?.();
      return startCamera();
    }

    async function startCamera() {
      /* Without a size the browser opens its default stream (often 640×480),
         and digital zoom crops that further. `ideal` never fails a device. */
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 4032 },
          height: { ideal: 3024 },
        },
        audio: false,
      });
      video.srcObject = stream;
      await video.play();
      refreshHud();
      acquireWakeLock(); // best-effort, non-blocking
    }

    function stop() {
      global.EodCaptureOrient?.end?.();
      if (toastTimer) clearTimeout(toastTimer);
      if (activeCameraToast === flashToast) activeCameraToast = null;
      document.removeEventListener('visibilitychange', onVisibilityForWakeLock);
      releaseWakeLock();
      try {
        stream?.getTracks?.().forEach((t) => t.stop());
      } catch (_) {}
      overlay.remove();
      if (typeof onStop === 'function') {
        try { onStop(); } catch (_) {}
      }
    }

    zoomInput.oninput = () => {
      zoom = Number(zoomInput.value) || 1;
    };

    function showCameraFallback(message) {
      try { stream?.getTracks?.().forEach((t) => t.stop()); } catch (_) {}
      stream = null;
      if (video) video.hidden = true;
      if (zoomLabel) zoomLabel.hidden = true;
      if (shutterBtn) shutterBtn.disabled = true;
      if (fallback) {
        fallback.hidden = false;
        fallback.textContent = message || 'Camera unavailable. Load photos from this device.';
      }
      if (hud) hud.textContent = 'Camera unavailable';
    }

    overlay.querySelector('[data-act="close"]').onclick = stop;
    if (loadInput) {
      loadInput.onchange = async () => {
        const files = [...(loadInput.files || [])];
        loadInput.value = '';
        if (!files.length) return;
        try {
          if (typeof onLoadFiles === 'function') await onLoadFiles(files);
        } catch (err) {
          flashToast(err?.message || 'Load failed');
          return;
        }
        stop();
      };
    }
    shutterBtn.onclick = async (ev) => {
      if (captureMoved) {
        captureMoved = false;
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (busy) return;
      busy = true;
      shutterBtn.disabled = true;
      try {
        if (global.EodCaptureOrient?.prime) await global.EodCaptureOrient.prime();
        const snap = global.EodCaptureOrient?.captureCanvas
          ? global.EodCaptureOrient.captureCanvas(video, zoom)
          : null;
        if (!snap) throw new Error('Could not capture photo');
        let bitmap = null;
        try { bitmap = await createImageBitmap(snap); } catch (_) {}
        try {
          const nextHint = await onCapture({ canvas: snap, bitmap, fileName: `capture_${Date.now()}.jpg` });
          if (nextHint && nextHint.toast) flashToast(nextHint.toast);
        } catch (err) {
          flashToast(err?.message || 'Capture failed');
          refreshHud();
          return;
        }
        refreshHud();
        if (typeof shouldContinue === 'function' && !shouldContinue()) {
          stop();
        }
      } finally {
        busy = false;
        if (document.body.contains(overlay)) shutterBtn.disabled = false;
      }
    };

    start().catch((err) => {
      const denied = /denied|permission|notallowed/i.test(err?.name || '') || /denied|permission/i.test(err?.message || '');
      showCameraFallback(denied
        ? 'Camera permission denied. Load photos from this device.'
        : (err?.message || 'Camera unavailable. Load photos from this device.'));
    });

    return { stop, refreshHud };
  }

  function destroyLeftoverCameras() {
    document.querySelectorAll('.vf-live-camera').forEach((el) => {
      const video = el.querySelector('video');
      try { video?.srcObject?.getTracks?.().forEach((t) => t.stop()); } catch (_) {}
      el.remove();
    });
    if (activeCameraToast) activeCameraToast = null;
  }

  async function render(mount) {
    destroyLeftoverCameras();
    const S = global.EodSession;
    const qp = queryParams();
    const dbkey = String(qp.get('dbkey') || '').trim();
    const rowId = qp.get('rowId') || null;
    const catName = qp.get('name') || '';
    const catNum = qp.get('cat') || '';
    const pageBucket = String(qp.get('bucket') || '').toLowerCase();
    const meatPusherSet = pageBucket === 'meat-pusher';
    /* Store Intelligence takes after photos for sets it has a task for. A set
       SI has said it does not have (Meat Pusher, no task) goes to PROD only.
       "unknown" / "not checked" is not absent: a thin status must not turn SI
       off for a set that has a task. */
    const siAbsentForSet = () => {
      const si = local.status?.si;
      if (!si || si.present || si.taskId) return false;
      return ['not_found', 'absent', 'no task'].includes(String(si.status || '').trim().toLowerCase());
    };
    const skipSiForSet = (slot) => slot === 'before' || meatPusherSet || siAbsentForSet();
    const preferSlot = String(qp.get('slot') || 'after').toLowerCase() === 'before' ? 'before' : 'after';
    const autoCapture = qp.get('capture') === '1';

    if (!dbkey) {
      mount.innerHTML = `<div class="card error"><h2>Missing dbkey</h2><p>Open Capture/View from a Categories sheet row.</p>
        <button type="button" class="btn btn-secondary" id="backSignoff">← Categories</button></div>`;
      document.getElementById('backSignoff').onclick = () => global.EodRouter.go('signoff');
      return;
    }

    mount.innerHTML = `
      <div class="card set-survey">
        <div class="btn-row" style="justify-content:space-between;">
          <button type="button" class="btn btn-secondary" id="backSignoff">← Categories</button>
          <button type="button" class="btn btn-secondary" id="refreshStatus">Refresh</button>
        </div>
        <h1>${esc(catName || 'Set capture')}</h1>
        <p class="muted">DBKEY ${esc(dbkey)} | Store ${esc(S.state.storeNumber)}</p>
        <div id="setStatusChips" class="muted">Loading PROD / SI…</div>
        <div id="setBacklogBeforeMsg" class="muted pill ok" hidden></div>
        <div id="setBayCountControl" class="set-bay-count-control" hidden></div>
        <p class="set-survey-view-hint">Select one of the options below to view:</p>
        <div class="set-media-btns" id="setMediaBtns">
          <button type="button" class="btn btn-primary" data-open-media="planogram" disabled aria-busy="true">Planogram</button>
          <button type="button" class="btn btn-primary" data-open-media="before" disabled aria-busy="true">Before</button>
          <button type="button" class="btn btn-primary" data-open-media="after" disabled aria-busy="true">After</button>
        </div>
        <div id="setSurveyBody">Loading…</div>
        <div id="setSurveyMsg" class="muted" style="margin-top:10px;"></div>
      </div>`;

    document.getElementById('backSignoff').onclick = () => global.EodRouter.go('signoff');

    const local = {
      before: [],
      after: [],
      status: null,
      pack: { photos: [] },
      uploading: false,
      bayOverride: null,
      pendingClearConfirm: null,
      /* A bay count the phone learned from somewhere other than /status: the
         Categories sheet row (SI bay count) or the SI planogram. /status is
         stored-only on the server, so it comes back thin whenever nothing was
         warmed, and a thin status must never wipe a count the phone has. */
      countHint: null,
      askCount: false,
    };
    const AssignLogic = () => global.EodBayAssignLogic;
    let liveCameraOpen = false;
    let listCaptureStarted = false;

    const mediaReady = { planogram: false, before: false, after: false };

    function setMediaReady(kind, ready) {
      mediaReady[kind] = !!ready;
      const btn = document.querySelector(`#setMediaBtns [data-open-media="${kind}"]`);
      if (!btn) return;
      btn.disabled = !mediaReady[kind];
      btn.setAttribute('aria-busy', mediaReady[kind] ? 'false' : 'true');
    }

    function resetMediaReady() {
      setMediaReady('planogram', false);
      setMediaReady('before', false);
      setMediaReady('after', false);
    }

    const week = S.state.fiscalWeek || S.state.sheet?.fiscalWeek || '';
    function fromDeviceStore(list, fallbackName, slot) {
      return (list || []).map((p) => storedPhoto(p, { rowId, slot, fallbackName }));
    }
    if (week && global.EodSetBeforeStore) {
      local.before = fromDeviceStore(
        global.EodSetBeforeStore.getBefores(S.state.storeNumber, week, dbkey),
        'before.jpg',
        'before'
      );
      local.after = fromDeviceStore(
        global.EodSetBeforeStore.getAfters?.(S.state.storeNumber, week, dbkey),
        'after.jpg',
        'after'
      );
    }

    function hydrateFromPipeline() {
      const pipe = global.EodPhotoPipeline;
      if (!pipe) return;
      for (const slot of ['before', 'after']) {
        const byBay = new Map((local[slot] || []).map((p) => [Number(p.bay), p]));
        for (const job of pipe.jobsForSet(dbkey)) {
          if (job.slot !== slot || job.status === 'superseded' || job.error === 'replaced') continue;
          const live = liveCoveredBays(local.status, slot);
          if (job.status === 'done' && live.has(Number(job.bay))) continue;
          const bay = Number(job.bay);
          const prev = byBay.get(bay) || { bay };
          byBay.set(bay, {
            ...prev,
            bay,
            preview: job.previewUrl || job.board?.thumbUrl || job.dataUrl || prev.preview,
            photoBase64: job.offloaded ? null : (job.dataUrl || prev.photoBase64),
            url: job.board?.url || prev.url,
            thumbUrl: job.board?.thumbUrl || prev.thumbUrl,
            source: job.board?.source || prev.source,
            id: job.board?.photoId || prev.id,
            uploadStatus: pipe.statusLabel(job),
            jobId: job.id,
            fileName: prev.fileName || null,
            offloaded: !!job.offloaded,
          });
        }
        local[slot] = [...byBay.values()]
          .filter((p) => p.uploadStatus !== 'replaced')
          .sort((a, b) => Number(a.bay) - Number(b.bay));
      }
    }

    async function flushDevicePhotosToPipeline() {
      persistOpen();
      const Flush = global.EodDevicePhotoFlush;
      if (Flush?.flushSet) {
        return Flush.flushSet({
          dbkey,
          rowId,
          before: local.before,
          after: local.after,
          status: local.status,
          visitId: local.status?.prod?.visitId || S.state.selectedShift?.visitId || null,
          resetId: local.status?.prod?.resetId || null,
          taskId: local.status?.si?.taskId || null,
        });
      }
      const pipe = global.EodPhotoPipeline;
      if (!pipe?.enqueue) return 0;
      const existing = new Set(
        pipe.jobsForSet(dbkey)
          .filter((j) => j.status !== 'superseded' && j.error !== 'replaced')
          .map((j) => `${j.slot}:${Number(j.bay)}`)
      );
      let n = 0;
      for (const slot of ['before', 'after']) {
        const live = liveCoveredBays(local.status, slot);
        for (const p of local[slot] || []) {
          const bay = Number(p.bay);
          if (!bay || live.has(bay) || existing.has(`${slot}:${bay}`)) continue;
          const dataUrl = p.photoBase64 || p.preview;
          if (!dataUrl || !(String(dataUrl).startsWith('data:') || String(dataUrl).startsWith('blob:'))) continue;
          const payload = { dataUrl: String(dataUrl).startsWith('data:') ? dataUrl : null };
          if (!payload.dataUrl && String(dataUrl).startsWith('blob:')) {
            try {
              const resp = await fetch(dataUrl);
              payload.file = await resp.blob();
            } catch (_) { continue; }
          }
          if (!payload.dataUrl && !payload.file) continue;
          pipe.enqueue({
            kind: 'set',
            compressType: 'set',
            slot,
            bay,
            dbkey,
            rowId,
            // null, not a guess: the server auto-closes the set once
            // bay >= expectedBayCount, and resolves the real count itself.
            expectedBayCount: knownBayCount(),
            dataUrl: payload.dataUrl,
            file: payload.file || null,
            fileName: p.fileName || `${slot}.jpg`,
            categoryName: catName || null,
            categoryNumber: catNum || null,
            visitId: local.status?.prod?.visitId,
            resetId: local.status?.prod?.resetId || null,
            taskId: local.status?.si?.taskId || null,
            skipSi: skipSiForSet(slot),
          });
          existing.add(`${slot}:${bay}`);
          n += 1;
        }
      }
      return n;
    }

    /* An after bay is covered only when PROD has it and, when the set has an
       SI task, SI has it too. SI alone never covers PROD. */
    function siTracked(status) {
      return !!status?.si?.taskId;
    }

    function liveCoveredBays(status, slot) {
      const remote = status?.remotePhotos || {};
      const bays = (list) => new Set(
        (Array.isArray(list) ? list : [])
          .map((p) => Number(p.bay))
          .filter((n) => Number.isFinite(n) && n > 0)
      );
      if (String(slot) === 'before') {
        const fromPhotos = bays(remote.prodBefore);
        if (fromPhotos.size) return fromPhotos;
      } else if ((remote.prodAfter || []).length || (remote.si || []).length) {
        const prod = bays(remote.prodAfter);
        if (!siTracked(status)) return prod;
        const si = bays(remote.si);
        return new Set([...prod].filter((n) => si.has(n)));
      }
      return new Set(
        (status?.bays || [])
          .filter((b) => afterOrBeforeCovered(status, b, slot))
          .map((b) => Number(b.bay))
          .filter((n) => Number.isFinite(n) && n > 0)
      );
    }

    function afterOrBeforeCovered(status, b, slot) {
      if (!b) return false;
      if (String(slot) === 'before') return !!b.hasProdBefore;
      return !!b.hasProdAfter && (!siTracked(status) || !!b.hasSiPhoto);
    }

    function applyLiveProd(status) {
      local.liveProd = true;
      local.status = status;
    }

    hydrateFromPipeline();

    let autoClosePromise = null;

    async function maybeAutoCloseSi() {
      if (autoClosePromise) return autoClosePromise;
      /* Never close a set against a guessed count. Unknown means wait for
         /status; closing on a fallback of 1 completed eight-bay sets after
         a single after-photo. */
      const n = knownBayCount();
      if (!n) return null;
      const afterJobs = (global.EodPhotoPipeline?.jobsForSet?.(dbkey) || []).filter(
        (j) => j.slot === 'after' && j.status !== 'superseded' && j.error !== 'replaced'
      );
      const open = afterJobs.some((j) => !['done', 'failed'].includes(j.status));
      if (open) return null;
      const failed = afterJobs.filter((j) => j.status === 'failed');
      if (failed.length) return null;
      if (takenBays('after').size < n) return null;
      const st = local.status || {};
      const siHave = Number(st.si?.sectionsWithPhoto) || (st.remotePhotos?.si || []).length;
      if (siHave < n) return null;

      autoClosePromise = (async () => {
        try {
          setMsg('SI photos are in — closing the set…');
          const result = await completeSet(dbkey, rowId, {
            visitId: local.status?.prod?.visitId,
            resetId: local.status?.prod?.resetId,
            taskId: local.status?.si?.taskId,
            skipProd: true,
          });
          const waitingProd = result.si?.status === 'waiting_prod';
          if (waitingProd) {
            autoClosePromise = null;
            setMsg(`Waiting on PROD — ${result.prod?.detail || result.prod?.status || ''}`);
          } else {
            setMsg(
              `Closed — PROD ${result.prod?.status}, SI ${result.si?.status}, sheet ${result.sheet?.status}. ${result.sheet?.detail || result.si?.detail || ''}`
            );
          }
          if (result.status) paintStatus(result.status);
          else {
            local.status = await fetchStatus(dbkey, rowId);
            paintStatus(local.status);
          }
          try {
            await global.EodSignoffHome?.loadSheet?.();
          } catch (_) {}
          if (!waitingProd) global.EodSignoffHome?.showDoneTab?.();
        } catch (err) {
          autoClosePromise = null;
          setMsg(err.message || String(err), true);
        }
      })();
      return autoClosePromise;
    }

    // Subscribe to server buffer ack: when all bays for THIS set land safely in our DB,
    // show the "safe to continue" message and stop showing the patient message.
    const unsubSetSafe = global.EodSetPhotoReconcile?.onSetSafe?.(dbkey, () => {
      /* Afters for THIS set are in our buffer. Close an after camera still
         sitting on this dbkey — leaving it open is how later aisles kept
         uploading as Condiments bays 1–6. Before cameras stay put. */
      if (liveCameraOpen && preferSlot === 'after') {
        document.querySelector('.vf-live-camera [data-act="close"]')?.click();
      }
      setMsg('Ok you\u2019re safe to continue to the next set.');
    });

    const unsubPipe = global.EodPhotoPipeline?.onChange?.((detail) => {
      if (detail?.job?.dbkey && String(detail.job.dbkey) !== String(dbkey)) return;
      hydrateFromPipeline();
      if (detail.job?.slot === 'before') persistBefores();
      if (detail.job?.slot === 'after') persistAfters();
      const counts = global.EodPhotoPipeline.pendingCounts();
      const open = counts.compress + counts.upload;
      if (open > 0 || detail.type === 'partial') {
        const L = global.EodPhotoPipelineLogic;
        setMsg(L?.queueProgressCopy
          ? L.queueProgressCopy(counts)
          : (L?.QUEUE_COPY || 'Please be patient, there is a lot going on behind the scenes.'));
      } else if (detail.type === 'done') {
        setMsg(`Bay ${detail.job?.bay} done`);
        if (!liveCameraOpen) {
          void refreshRemoteAndPaint().then(() => {
            if (detail.job?.slot === 'after') maybeAutoCloseSi();
          });
        } else if (detail.job?.slot === 'after') {
          maybeAutoCloseSi();
        }
        return;
      } else if (detail.type === 'failed' && detail.job?.status !== 'superseded' && detail.job?.error !== 'replaced') {
        setMsg(detail.job?.error || 'Upload failed', true);
      }
      if (!liveCameraOpen) paintBody();
    });

    function setMsg(text, isErr) {
      const el = document.getElementById('setSurveyMsg');
      if (!el) return;
      el.style.color = isErr ? 'var(--danger)' : '';
      el.textContent = text || '';
    }

    /* Authoritative bay count, or null when it has not resolved yet.

       This used to fall back to 1, which is a lie the rest of the app acted
       on: sequential capture stopped after one shot, loading eight photos
       enqueued one and dropped seven, and the server auto-closes a set when
       bay >= expectedBayCount, so a single after-photo closed the whole set.
       Unknown has to stay unknown. Bay count comes from SI sections; PROD
       footage is linear feet and is resolved server-side, never here. */
    function knownBayCount() {
      const fromServer = BayLogic().knownBayCountWithOverride
        ? BayLogic().knownBayCountWithOverride(local.status, local.bayOverride)
        : BayLogic().knownBayCount(local.status);
      return fromServer || Number(local.countHint && local.countHint.n) || null;
    }

    function baseBayCount() {
      const fromStatus = BayLogic().knownBayCount(local.status) || Number(local.countHint && local.countHint.n) || 0;
      if (fromStatus) return fromStatus;
      return BayLogic().displayBayCount(local.status, [
        ...(local.before || []),
        ...(local.after || []),
      ]);
    }

    function activeBays() {
      const ov = local.bayOverride;
      const A = AssignLogic();
      if (ov && A) {
        return A.activeBayNumbers({
          baseCount: ov.oldCount || baseBayCount(),
          missingBays: ov.missingBays,
          addedBays: ov.addedBays,
        });
      }
      /* No count and no override: no list. The camera and the picker read an
         empty list as "unknown, take the next free bay" instead of a cap of 1
         (the old fallback drew one bay, so bays 2-5 were refused while the
         camera kept announcing them). */
      const n = knownBayCount();
      if (!n) return [];
      return Array.from({ length: n }, (_, i) => i + 1);
    }

    /* The bays to draw. With a known count these are the active bays; with
       none, every bay that holds a photo, so nothing taken is ever hidden. */
    function drawBays() {
      const active = activeBays();
      if (active.length) return active;
      const n = displayBayCount();
      return Array.from({ length: n }, (_, i) => i + 1);
    }

    /* Grid and HUD need some number to draw. Never used for a decision. */
    function displayBayCount() {
      const ov = local.bayOverride;
      if (ov && Number(ov.newCount) > 0) {
        const active = activeBays();
        return Math.max(ov.newCount, active[active.length - 1] || ov.newCount);
      }
      return BayLogic().displayBayCount(local.status, [
        ...(local.before || []),
        ...(local.after || []),
      ]);
    }

    function bayList() {
      const fromStatus = local.status?.bays || [];
      const byBay = new Map(fromStatus.map((b) => [Number(b.bay), b]));
      const missing = new Set((local.bayOverride?.missingBays || []).map(Number));
      return drawBays().map((i) => {
        const row = byBay.get(i) || { bay: i, bayName: String(i), hasPhoto: false };
        return { ...row, bay: i, missing: missing.has(i) };
      });
    }

    function remoteBayCovered(slot, bayNum) {
      const b = (local.status?.bays || []).find((x) => Number(x.bay) === Number(bayNum));
      return afterOrBeforeCovered(local.status, b, slot);
    }

    function uploadInFlight(statusText) {
      const st = String(statusText || '').toLowerCase();
      return /queue|compress|ready|waiting|checking|uploading/.test(st);
    }

    function takenBays(slot) {
      const set = new Set();
      for (const p of local[slot] || []) {
        const st = String(p.uploadStatus || '');
        if (st === 'failed' || st === 'replaced') continue;
        const b = Number(p.bay);
        if (Number.isFinite(b) && b > 0) set.add(b);
      }
      if (String(slot) === 'after') {
        for (const job of (global.EodPhotoPipeline?.jobsForSet?.(dbkey) || [])) {
          if (job.slot !== 'after' || job.status === 'superseded' || job.error === 'replaced') continue;
          const b = Number(job.bay);
          if (Number.isFinite(b) && b > 0) set.add(b);
        }
      }
      for (const b of bayList()) {
        const n = Number(b.bay);
        if (remoteBayCovered(slot, n)) set.add(n);
      }
      for (const n of liveCoveredBays(local.status, slot)) set.add(n);
      const cached = String(slot) === 'before' ? beforeCached() : afterCached();
      for (const p of cached) {
        const n = Number(p.bayIndex);
        if (Number.isFinite(n) && n > 0) set.add(n);
      }
      return set;
    }

    function nextEmptyBay(slot) {
      const taken = takenBays(slot);
      const A = AssignLogic();
      if (A?.cameraNextBay) {
        return A.cameraNextBay({ taken: [...taken], activeBays: activeBays() });
      }
      const status = local.status || {};
      if (String(slot) === 'after' && status.nextMissingSiBay != null && !taken.has(Number(status.nextMissingSiBay))) {
        return Number(status.nextMissingSiBay);
      }
      if (String(slot) === 'after' && status.nextMissingProdAfterBay != null) {
        const n = Number(status.nextMissingProdAfterBay);
        if (!taken.has(n)) return n;
      }
      if (String(slot) === 'before' && status.nextMissingProdBeforeBay != null) {
        const n = Number(status.nextMissingProdBeforeBay);
        if (!taken.has(n)) return n;
      }
      for (const b of bayList()) {
        if (!taken.has(Number(b.bay))) return Number(b.bay);
      }
      return null;
    }

    function afterCached() {
      return (local.pack?.photos || []).filter((p) => p.slot !== 'before');
    }

    function beforeCached() {
      return (local.pack?.photos || []).filter((p) => p.slot === 'before');
    }

    function siViewReady() {
      if (afterCached().length && (local.pack?.photoSource === 'si' || local.pack?.prebuilt)) return true;
      const st = local.status?.si || {};
      const have = Number(st.sectionsWithPhoto) || 0;
      const need = Number(st.sectionCount) || 0;
      return have > 0 && need > 0 && have >= need;
    }

    async function fetchPack() {
      if (!rowId) {
        local.pack = { photos: [] };
        return;
      }
      try {
        const resp = await global.authFetch(`${DS_API}/rows/${encodeURIComponent(rowId)}/photos`, { skipBusy: true });
        const data = await resp.json().catch(() => ({}));
        local.pack = data && Array.isArray(data.photos) ? data : { photos: [] };
      } catch (_) {
        local.pack = { photos: [] };
      }
    }

    async function fillCachedThumbs(host, photos) {
      if (!host) return;
      if (!photos.length) {
        host.innerHTML = '';
        return;
      }
      host.innerHTML = photos.map((p, i) =>
        `<div class="set-thumb remote" data-i="${i}">
          <img alt="${esc(p.label || '')}">
          <span>${esc(p.label || '')}</span>
        </div>`
      ).join('');
      await Promise.all([...host.querySelectorAll('.set-thumb')].map(async (el) => {
        const p = photos[Number(el.dataset.i)];
        const path = p?.thumbUrl || p?.url || '';
        if (!path) return;
        const abs = /^https?:/i.test(path) ? path : API_ORIGIN + path;
        try {
          const resp = await global.authFetch(abs, { skipBusy: true });
          if (!resp.ok) return;
          const blob = await resp.blob();
          const img = el.querySelector('img');
          if (img) img.src = URL.createObjectURL(blob);
        } catch (_) {}
      }));
    }

    function persistSlot(slot) {
      if (!(week && global.EodSetBeforeStore)) return;
      try {
        const incoming = (local[slot] || [])
          .map((p) => deviceStoreRecord(p, { workDate: S.state.workDate }))
          .filter(Boolean);
        const keepBays = new Set((local[slot] || []).map((p) => Number(p.bay)));
        const prev = (slot === 'before'
          ? global.EodSetBeforeStore.getBefores(S.state.storeNumber, week, dbkey)
          : global.EodSetBeforeStore.getAfters?.(S.state.storeNumber, week, dbkey)) || [];
        const byBay = new Map();
        for (const p of prev) {
          if (keepBays.has(Number(p.bay))) byBay.set(Number(p.bay), p);
        }
        for (const p of incoming) byBay.set(Number(p.bay), p);
        const photos = [...byBay.values()];
        if (incoming.length === 0 && prev.length > 0 && keepBays.size === 0) {
          /* Hydrate can look empty after offload. Writing [] here wiped
             device photos, nextEmptyBay reset to 1, and the open camera
             dumped the next aisle onto this set. Befores added after the
             afters hit the same wipe. */
          return;
        }
        if (slot === 'before') global.EodSetBeforeStore.setBefores(S.state.storeNumber, week, dbkey, photos);
        else global.EodSetBeforeStore.setAfters?.(S.state.storeNumber, week, dbkey, photos);
      } catch (err) {
        /* Losing this write breaks the multi-day carry-forward, and the crew
           would not find out until they returned for the revisit. */
        global.EodDiag?.note?.('set-store.persist', err);
        setMsg('The carry-over store on this phone is full — these photos will not carry to a later visit.', true);
      }
    }

    function persistBefores() {
      persistSlot('before');
    }

    function persistAfters() {
      persistSlot('after');
    }

    function persistOpen() {
      persistBefores();
      persistAfters();
    }
    global.EodDevicePhotoFlush?.setOpenPersister?.(persistOpen);

    /* Backlog sets: PROD now carries the before photos from the earlier
       visit. When this set is marked backlog AND PROD already has a before
       on file, tell the lead so they don't retake it — this is the only
       case that gets the message; a non-backlog set with a PROD before
       (normal same-visit progress) stays quiet. */
    function paintBacklogBeforeMsg(beforeRemote) {
      const el = document.getElementById('setBacklogBeforeMsg');
      if (!el) return;
      const rows = S.state.sheet?.rows || [];
      const row = rows.find((r) => String(r.id) === String(rowId) || String(r.dbkey) === String(dbkey));
      const isBacklog = row
        ? !!(global.EodCategoryCardStatus?.markActive?.(row, 'backlog') ?? row.marks?.backlog)
        : false;
      if (isBacklog && Number(beforeRemote) > 0) {
        el.hidden = false;
        el.textContent = 'Before photos already on file in PROD from the earlier visit — pulled automatically, no need to retake.';
      } else {
        el.hidden = true;
        el.textContent = '';
      }
    }

    function paintBayCountControl() {
      const el = document.getElementById('setBayCountControl');
      if (!el) return;
      const A = AssignLogic();
      if (!A) {
        el.hidden = true;
        return;
      }
      if (!knownBayCount()) {
        el.hidden = false;
        el.innerHTML = '<div class="set-bay-count-head"><strong>Bay count not known</strong></div>';
        return;
      }
      const base = baseBayCount();
      const ov = local.bayOverride || {
        oldCount: base,
        newCount: knownBayCount() || base,
        missingBays: [],
        addedBays: [],
      };
      const active = activeBays();
      const missing = new Set((ov.missingBays || []).map(Number));
      const pending = local.pendingClearConfirm;
      const clearBanner = pending
        ? `<div class="bay-assign-replace" data-bay-clear-confirm>
             <p>Bay ${pending.bay} already has a photo.</p>
             <div class="btn-row">
               <button type="button" class="btn btn-primary" data-bay-clear-yes>${
                 pending.source === 'server'
                   ? 'Clear and mark not in store'
                   : 'Mark not in store and clear'
               }</button>
               <button type="button" class="btn btn-secondary" data-bay-clear-no>Cancel</button>
             </div>
           </div>`
        : '';
      el.hidden = false;
      el.innerHTML = `
        ${clearBanner}
        <div class="set-bay-count-head">
          <strong>Bays in store: ${active.length}</strong>
          <span class="pill" data-bay-total>${active.length} bay${active.length === 1 ? '' : 's'}</span>
          <button type="button" class="btn btn-secondary" data-bay-add>Add a bay</button>
        </div>
        <div class="set-bay-count-list">
          ${active.map((b) => {
            const added = (ov.addedBays || []).map(Number).includes(b);
            return `<div class="set-bay-count-row">
              <span>Bay ${b}${added ? ' · added' : ''}</span>
              ${added
                ? `<button type="button" class="btn btn-secondary" data-bay-remove-added="${b}">Remove</button>`
                : `<button type="button" class="btn btn-secondary" data-bay-missing="${b}">Not in this store</button>`}
            </div>`;
          }).join('')}
          ${[...(missing)].sort((a, c) => a - c).map((b) => `
            <div class="set-bay-count-row is-missing">
              <span>Bay ${b} · not in store</span>
              <button type="button" class="btn btn-secondary" data-bay-restore="${b}">Restore</button>
            </div>`).join('')}
        </div>`;
      el.querySelector('[data-bay-clear-yes]')?.addEventListener('click', async () => {
        const req = local.pendingClearConfirm;
        local.pendingClearConfirm = null;
        if (!req) return;
        if (req.source === 'server' && req.patch) {
          await saveBayOverride({ ...req.patch, confirmClearPhotos: true });
          return;
        }
        await applyMarkMissingBay(req.bay, { confirmClearPhotos: true });
      });
      el.querySelector('[data-bay-clear-no]')?.addEventListener('click', () => {
        local.pendingClearConfirm = null;
        paintBayCountControl();
      });
      el.querySelector('[data-bay-add]')?.addEventListener('click', async () => {
        const next = A.addBay({
          baseCount: ov.oldCount || base,
          missingBays: ov.missingBays,
          addedBays: ov.addedBays,
        });
        await saveBayOverride({
          oldCount: ov.oldCount || base,
          newCount: next.newCount,
          missingBays: next.missingBays,
          addedBays: next.addedBays,
        });
      });
      el.querySelectorAll('[data-bay-missing]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const bay = Number(btn.getAttribute('data-bay-missing'));
          const hasLocal = (local.after || []).some((p) => Number(p.bay) === bay)
            || (local.before || []).some((p) => Number(p.bay) === bay);
          const hasJob = (global.EodPhotoPipeline?.listJobs?.() || []).some((j) =>
            j.kind === 'set'
            && String(j.dbkey || '') === String(dbkey)
            && Number(j.bay) === bay
            && j.status !== 'failed'
            && j.status !== 'superseded'
          );
          if (hasLocal || hasJob) {
            local.pendingClearConfirm = { bay, source: 'local' };
            paintBayCountControl();
            return;
          }
          await applyMarkMissingBay(bay, { confirmClearPhotos: false });
        });
      });
      el.querySelectorAll('[data-bay-remove-added]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const bay = Number(btn.getAttribute('data-bay-remove-added'));
          const next = A.removeAddedBay({
            baseCount: ov.oldCount || base,
            missingBays: ov.missingBays,
            addedBays: ov.addedBays,
            bay,
          });
          await saveBayOverride({
            oldCount: ov.oldCount || base,
            newCount: next.newCount,
            missingBays: next.missingBays,
            addedBays: next.addedBays,
          });
        });
      });
      el.querySelectorAll('[data-bay-restore]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const bay = Number(btn.getAttribute('data-bay-restore'));
          const next = A.unmarkMissing({
            baseCount: ov.oldCount || base,
            missingBays: ov.missingBays,
            addedBays: ov.addedBays,
            bay,
          });
          await saveBayOverride({
            oldCount: ov.oldCount || base,
            newCount: next.newCount,
            missingBays: next.missingBays,
            addedBays: next.addedBays,
          });
        });
      });
    }

    async function applyMarkMissingBay(bay, { confirmClearPhotos }) {
      const A = AssignLogic();
      if (!A) return false;
      const base = baseBayCount();
      const ov = local.bayOverride || {
        oldCount: base,
        missingBays: [],
        addedBays: [],
      };
      const next = A.markMissing({
        baseCount: ov.oldCount || base,
        missingBays: ov.missingBays,
        addedBays: ov.addedBays,
        bay,
      });
      const saved = await saveBayOverride({
        oldCount: ov.oldCount || base,
        newCount: next.newCount,
        missingBays: next.missingBays,
        addedBays: next.addedBays,
        confirmClearPhotos: !!confirmClearPhotos,
      });
      if (!saved) return false;
      if (confirmClearPhotos) {
        local.after = (local.after || []).filter((p) => Number(p.bay) !== bay);
        local.before = (local.before || []).filter((p) => Number(p.bay) !== bay);
        try {
          for (const job of (global.EodPhotoPipeline?.listJobs?.() || [])) {
            if (job.kind !== 'set') continue;
            if (String(job.dbkey || '') !== String(dbkey)) continue;
            if (Number(job.bay) !== bay) continue;
            global.EodPhotoPipeline?.cancelJob?.(job.id)
              || global.EodPhotoPipeline?.removeJob?.(job.id)
              || (job.status = 'superseded');
          }
        } catch (_) { /* best-effort */ }
        paintBody();
      }
      return true;
    }

    /* Save a bay-count change. The new count shows only after the server has
       it. A failed save says so and leaves the old count on screen.
       Resolves true when saved. */
    async function saveBayOverride(patch) {
      const S = global.EodSession;
      try {
        const res = await global.authFetch(`${API}/bay-override`, {
          method: 'PUT',
          /* The server gates this route on the day-confirm token
             (requireDayConfirm). Without X-Day-Confirm every save is a 412. */
          headers: global.EodApi.dayConfirmHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            storeNumber: S.state.storeNumber,
            workDate: S.state.workDate,
            dbkey,
            visitId: local.status?.prod?.visitId || null,
            oldCount: patch.oldCount,
            newCount: patch.newCount,
            missingBays: patch.missingBays,
            addedBays: patch.addedBays,
            siSectionCount: Number(local.status?.si?.sectionCount) || patch.oldCount || null,
            confirmClearPhotos: !!patch.confirmClearPhotos,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409 && data.code === 'bay_has_photo') {
          const bay = Number((patch.missingBays || []).find((b) =>
            !(local.bayOverride?.missingBays || []).map(Number).includes(Number(b))
          )) || Number((patch.missingBays || [])[0]) || 0;
          local.pendingClearConfirm = {
            bay,
            source: 'server',
            patch,
          };
          paintBayCountControl();
          return false;
        }
        if (!res.ok || data.ok === false) {
          const why = res.status === 412
            ? "today's store is not confirmed on this phone"
            : (data.error || res.statusText || `HTTP ${res.status}`);
          throw new Error(why);
        }
        local.bayOverride = data.override || {
          ...(local.bayOverride || {}),
          ...patch,
        };
        setMsg('');
        paintBayCountControl();
        paintBody();
        return true;
      } catch (err) {
        setMsg(`Bay count not saved: ${err.message || String(err)}`, true);
        paintBayCountControl();
        return false;
      }
    }

    function paintStatus(status) {
      if (status) local.status = status;
      if (status?.bayOverride) local.bayOverride = status.bayOverride;
      paintBayCountControl();
      const chips = document.getElementById('setStatusChips');
      if (!chips || !local.status) return;
      const Status = global.EodCategoryCardStatus;
      const beforeRemote = Number(local.status.prod?.beforeCount) || 0;
      const after = Number(local.status.prod?.afterCount) || 0;
      paintBacklogBeforeMsg(beforeRemote);
      const extraBefore = (local.before || []).filter((p) => {
        const st = String(p.uploadStatus || '');
        return st !== 'failed' && st !== 'replaced';
      }).length;
      const before = Math.max(beforeRemote, extraBefore);
      const prodKind = Status?.prodKindFromCounts
        ? Status.prodKindFromCounts(before, after)
        : (before > 0 && after > 0 ? 'complete' : (before || after ? 'in_progress' : 'not_started'));
      const captured = Status?.siCaptureLabel
        ? Status.siCaptureLabel(local.status.si, local.status.expectedBayCount, after)
        : {
          siHave: Math.max(Number(local.status.si?.sectionsWithPhoto) || 0, after),
          siNeed: Math.max(Number(local.status.si?.sectionCount) || 0, Number(local.status.expectedBayCount) || 0),
          siLabel: 'unknown',
        };
      const siHave = captured.siHave;
      const siNeed = captured.siNeed;
      const siLabel = captured.siLabel === 'unknown' && !Status?.siCaptureLabel
        ? (siNeed > 0 && siHave >= siNeed
          ? 'complete'
          : (siNeed || siHave || local.status.si ? 'incomplete' : 'unknown'))
        : captured.siLabel;
      if (local.status.prod) local.status.prod.status = prodKind === 'complete' ? 'complete' : prodKind === 'in_progress' ? 'in progress' : 'not started';
      if (local.status.si && !Status?.siTaskMissing?.(local.status.si)) local.status.si.status = siLabel;
      if (Status?.liveStatusLineFromCounts) {
        chips.innerHTML = Status.liveStatusLineFromCounts({
          prodKind,
          before,
          after,
          siLabel,
          siHave,
          siNeed,
        }, esc);
        return;
      }
      chips.innerHTML =
        `PROD ${sidePill(local.status.prod)}` +
        ` <span class="muted">before ${before} / after ${after}</span>` +
        ` | SI ${sidePill(local.status.si)}` +
        ` <span class="muted">${siHave}/${siNeed} sections</span>`;
    }

    function bayProgressHtml(slot) {
      const taken = takenBays(slot);
      const bays = bayList();
      const have = [...taken].filter((b) => b >= 1 && b <= bays.length).length;
      const countText = knownBayCount()
        ? `${have} / ${bays.length} bays`
        : `${have} photo${have === 1 ? '' : 's'}`;
      return `
        <div class="set-bay-progress" aria-label="${countText}">
          <div class="set-bay-progress-label">${countText}</div>
          <div class="set-bay-dots">
            ${bays
              .map((b) => {
                const filled = taken.has(Number(b.bay));
                const si = !!b.hasPhoto;
                const cls = `set-bay-dot${filled ? ' filled is-viewable' : ''}${si && !filled ? ' si' : ''}`;
                return `<button type="button" class="${cls}" data-view-slot="${slot}" data-view-bay="${esc(b.bay)}" ${filled ? '' : 'disabled'} title="${filled ? 'View bay ' : 'No photo for bay '}${esc(b.bayName || b.bay)}">${esc(b.bay)}</button>`;
              })
              .join('')}
          </div>
        </div>`;
    }

    function deviceAsPhotos(list, slot) {
      return (list || []).map((p) => {
        const mapped = ownedRemotePhoto(p, { rowId, slot, source: p.source });
        return {
          slot,
          source: 'device',
          id: p.id || `device-${slot}-${p.bay}`,
          label: `Bay ${p.bay}`,
          url: p.photoBase64 || mapped.url || p.url || p.preview || '',
          thumbUrl: mapped.thumbUrl || p.thumbUrl || p.preview || '',
          bayIndex: Number(p.bay) || null,
        };
      }).filter((p) => p.url);
    }

    function remoteAsPhotos(slot) {
      const remote = local.status?.remotePhotos || {};
      const list = String(slot) === 'before'
        ? (remote.prodBefore || [])
        : [...(remote.si || []), ...(remote.prodAfter || [])];
      const seen = new Set();
      const out = [];
      for (const p of list) {
        const mapped = ownedRemotePhoto(p, { rowId, slot, source: p?.source });
        const bay = Number(mapped.bayIndex);
        if (!mapped.url || !Number.isFinite(bay) || bay < 1) continue;
        if (seen.has(bay)) continue;
        seen.add(bay);
        out.push(mapped);
      }
      return out;
    }

    function viewerPhotos(slot) {
      const live = remoteAsPhotos(slot);
      const pack = slot === 'before' ? beforeCached() : afterCached();
      const device = deviceAsPhotos(local[slot], slot);
      const freshDevice = device.filter((p) => /^data:/i.test(String(p.url || '')));
      const blobDevice = device.filter((p) => /^blob:/i.test(String(p.url || '')));
      const remoteDevice = device.filter((p) => !/^(data:|blob:)/i.test(String(p.url || '')));
      const seen = new Set();
      const out = [];
      for (const p of [...freshDevice, ...pack, ...live, ...blobDevice, ...remoteDevice]) {
        const bay = Number(p.bayIndex);
        const key = Number.isFinite(bay) && bay > 0 ? `bay-${bay}` : `${p.source}|${p.id}`;
        if (seen.has(key) || !p.url) continue;
        seen.add(key);
        out.push(p);
      }
      return out;
    }

    let remoteSyncing = false;
    let afterDeleted = false;
    async function refreshRemoteAndPaint() {
      if (remoteSyncing) return;
      remoteSyncing = true;
      try {
        try {
          const st = await fetchStatus(dbkey, rowId, { fresh: true });
          applyLiveProd(st);
          paintStatus(st);
          const siHave = Number(st?.si?.sectionsWithPhoto) || 0;
          const prodAfter = Number(st?.prod?.afterCount) || 0;
          const noSiTask = global.EodCategoryCardStatus?.siTaskMissing?.(st?.si);
          if (!afterDeleted && !noSiTask && siHave !== prodAfter && (siHave > 0 || prodAfter > 0)) {
            void crossFill(dbkey, rowId).then((r) => {
              if (!r?.status) return;
              applyLiveProd(r.status);
              paintStatus(r.status);
              if (!liveCameraOpen) paintBody();
            }).catch(() => {});
          }
        } catch (_) { /* keep current board */ }
        try { await fetchPack(); } catch (_) {}
        if (!liveCameraOpen) paintBody();
      } finally {
        remoteSyncing = false;
      }
    }

    function openMedia(kind, startBay) {
      const S = global.EodSession;
      if (!mediaReady[kind]) return;
      if (kind === 'planogram') {
        if (typeof global.EodSiPlanogram?.openOverlay !== 'function') {
          setMsg('Planogram viewer failed to load.', true);
          return;
        }
        global.EodSiPlanogram.openOverlay({
          store: S.state.storeNumber,
          date: S.state.workDate,
          dbkey,
          title: catName ? `${catName} · Planogram` : 'Planogram',
        });
        return;
      }
      if (kind !== 'before' && kind !== 'after') return;
      const photos = viewerPhotos(kind);
      const bayNum = Number(startBay);
      if (Number.isFinite(bayNum) && bayNum > 0) {
        const hasBay = photos.some((p) => Number(p.bayIndex) === bayNum);
        if (!hasBay && !photos.length) {
          setMsg(`No ${kind} photo for bay ${bayNum} yet.`);
          return;
        }
      } else if (!photos.length) {
        setMsg(`No ${kind} photos to view yet.`);
        return;
      }
      global.EodSetReview?.openOverlay?.({
        row: { id: rowId, catName, dbkey, pog: dbkey },
        photos,
        photoSource: kind === 'after' ? (local.pack?.photoSource || '') : 'prod',
        slotFilter: kind,
        heading: `${catName || 'Set'} · ${kind === 'before' ? 'Before' : 'After'}`,
        api: API_ORIGIN,
        authFetch: global.authFetch,
        hideComplete: true,
        startBay: Number.isFinite(bayNum) && bayNum > 0 ? bayNum : undefined,
      });
    }

    function thumbHtml(list, slot) {
      if (!list.length) {
        return '<p class="muted">No device photos yet — take or load in bay order (1 → last).</p>';
      }
      const sorted = [...list].sort((a, b) => Number(a.bay) - Number(b.bay));
      return `<div class="set-thumbs set-thumbs-device">${sorted
        .map(
          (p) =>
            `<div class="set-thumb device" data-slot="${slot}" data-bay="${esc(p.bay)}" data-job="${esc(p.jobId || '')}">
              <button type="button" class="set-thumb-x" data-clear-slot="${slot}" data-clear-bay="${esc(p.bay)}" data-clear-job="${esc(p.jobId || '')}" aria-label="Remove device photo">×</button>
              <img src="${p.preview}" alt="${slot} bay ${esc(p.bay)}">
              <span>Bay ${esc(p.bay)} | ${esc(p.uploadStatus || 'on device')}</span>
            </div>`
        )
        .join('')}</div>`;
    }

    function clearDevicePhoto(slot, bay, jobId) {
      const bayNum = Number(bay);
      if (jobId && global.EodPhotoPipeline?.removeJob) {
        global.EodPhotoPipeline.removeJob(jobId);
      } else if (global.EodPhotoPipeline?.removeSetBay) {
        global.EodPhotoPipeline.removeSetBay(dbkey, slot, bayNum);
      }
      local[slot] = (local[slot] || []).filter((p) => Number(p.bay) !== bayNum);
      if (slot === 'before') persistBefores();
      else persistAfters();
      setMsg('Removed device bay ' + bayNum);
      paintBody();
    }

    async function deleteSlotPhotos(slot) {
      const label = slot === 'before' ? 'Before' : 'After';
      const choice = await (global.EodAlerts?.showDialog
        ? global.EodAlerts.showDialog({
          title: `Delete ${label.toLowerCase()} photos`,
          message: catName || `DBKEY ${dbkey}`,
          buttons: [
            { id: 'cancel', label: 'Cancel' },
            { id: 'ok', label: 'Delete', primary: true },
          ],
        })
        : Promise.resolve(window.confirm(`Delete ${label.toLowerCase()} photos?`) ? 'ok' : 'cancel'));
      if (choice !== 'ok') return;
      for (const job of global.EodPhotoPipeline?.jobsForSet?.(dbkey) || []) {
        if (job.slot === slot) global.EodPhotoPipeline.removeJob(job.id);
      }
      local[slot] = [];
      if (slot === 'after') {
        afterDeleted = true;
        if (week) global.EodSetBeforeStore?.setAfters?.(S.state.storeNumber, week, dbkey, []);
      }
      if (Array.isArray(local.pack?.photos)) {
        local.pack.photos = local.pack.photos.filter((p) => (p.slot === 'before') !== (slot === 'before'));
      }
      if (local.status?.prod) {
        if (slot === 'before') local.status.prod.beforeCount = 0;
        else local.status.prod.afterCount = 0;
      }
      if (slot === 'after' && local.status?.si) local.status.si.sectionsWithPhoto = 0;
      if (local.status?.remotePhotos) {
        if (slot === 'before') local.status.remotePhotos.prodBefore = [];
        else {
          local.status.remotePhotos.prodAfter = [];
          local.status.remotePhotos.si = [];
        }
      }
      try { global.EodStoreProdWarm?.dropStatus?.(dbkey); } catch (_) {}
      setMsg(`Deleting ${label.toLowerCase()} photos…`);
      paintBody();
      try {
        const resp = await global.authFetch(`${API}/delete-photos`, {
          method: 'POST',
          headers: global.EodApi.dayConfirmHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            storeNumber: S.state.storeNumber,
            workDate: S.state.workDate,
            dbkey,
            slot,
            visitId: S.state.selectedShift?.visitId || null,
            visitIds: storeDayVisitIds(),
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.error || `Delete failed (${resp.status})`);
        const r = data.result || {};
        await clearSheetRowSlot(slot, r);
        const failed = [['PROD', r.prod], ['SI', r.si]]
          .filter(([, side]) => side && (side.status === 'error' || side.status === 'unavailable'));
        if (failed.length) {
          setMsg(failed.map(([name, side]) => `${name}: ${side.detail || side.status}`).join(' | '), true);
        } else {
          setMsg(`${label} photos deleted`);
        }
      } catch (err) {
        setMsg(err.message || String(err), true);
      }
      await refreshRemoteAndPaint();
    }

    /* Mirror the server's delete onto the cached sheet row so Categories stops
       reading the set as complete before the next sheet poll. */
    async function clearSheetRowSlot(slot, result) {
      const row = (S.state.sheet?.rows || []).find((r) => (
        String(r.id) === String(rowId) || String(r.dbkey) === String(dbkey)
      ));
      if (!row) return;
      const keep = (p) => (String(p?.slot || '').toLowerCase() === 'before') !== (slot === 'before');
      if (Array.isArray(row.photos)) row.photos = row.photos.filter(keep);
      const live = row.live || (row.live = {});
      if (Array.isArray(live.photos)) live.photos = live.photos.filter(keep);
      if (slot === 'before') {
        live.prodBeforeCount = 0;
      } else {
        live.prodAfterCount = 0;
        live.siPhotoCount = 0;
        if (result?.si?.status === 'ok') live.siStatus = 'incomplete';
        for (const key of ['marks', 'mark']) {
          const m = row[key];
          if (!m) continue;
          m.complete = false;
          if (Array.isArray(m.active)) m.active = m.active.filter((t) => t !== 'complete');
        }
      }
      if (result?.prod?.reopened) live.prodStatus = 'open';
      try { await global.EodGarden?.saveSheetSnapshot?.(S.state.sheet); } catch (_) {}
      S.emit?.('sheet-mark');
    }

    function slotHasPhotos(slot) {
      if (takenBays(slot).size) return true;
      const prod = local.status?.prod || {};
      if (slot === 'before') return (Number(prod.beforeCount) || 0) > 0;
      return (Number(prod.afterCount) || 0) > 0 || (Number(local.status?.si?.sectionsWithPhoto) || 0) > 0;
    }

    /* Capture controls for one slot. With a bay to fill: Take bay N (of the
       count when it is known). With every bay filled: Add a bay for a real
       extra bay, and Replace a photo to redo one chosen bay. Nothing else
       replaces a photo. */
    function captureButtons(slot, next, total) {
      if (next != null) {
        return `<button type="button" class="btn btn-primary" data-cap="${slot}">${
          total ? `Take bay ${next} of ${total}` : `Take bay ${next}`
        }</button>`;
      }
      const taken = total ? `<strong class="set-all-taken" data-all-taken="${slot}">${esc(BayLogic().allTakenMessage(total))}</strong>` : '';
      return `${taken}
            <button type="button" class="btn btn-primary" data-add-bay-cap="${slot}">Add a bay</button>
            <button type="button" class="btn btn-secondary" data-replace-open="${slot}">Replace a photo</button>`;
    }

    function countAskHtml() {
      if (knownBayCount() || !local.askCount) return '';
      const floor = highestTakenBay();
      return `
        <section class="set-photo-block set-count-ask" id="setCountAsk">
          <h2>How many bays does this set have?</h2>
          <div class="btn-row">
            <input type="number" id="setCountAskInput" inputmode="numeric" min="${floor}" max="100" step="1" value="${floor}" aria-label="Bays in this set">
            <button type="button" class="btn btn-primary" data-count-ask-save>Save bay count</button>
            <button type="button" class="btn btn-secondary" data-count-ask-skip>Skip</button>
          </div>
        </section>`;
    }

    function paintBody() {
      persistOpen();
      if (liveCameraOpen) return;
      const total = knownBayCount();
      const body = document.getElementById('setSurveyBody');
      if (!body) return;
      const nextAfter = nextEmptyBay('after');
      const nextBefore = nextEmptyBay('before');

      body.innerHTML = `
        ${countAskHtml()}
        <section class="set-photo-block">
          <h2>Before ${preferSlot === 'before' ? '<span class="pill warn">focus</span>' : ''}</h2>
          ${bayProgressHtml('before')}
          <div class="btn-row">
            ${captureButtons('before', nextBefore, total)}
            <label class="btn btn-secondary set-file-btn">Load photos
              <input type="file" accept="image/*" multiple data-gal="before" hidden>
            </label>
            ${slotHasPhotos('before') ? '<button type="button" class="btn btn-secondary" data-del-slot="before">Delete</button>' : ''}
          </div>
        </section>

        <section class="set-photo-block">
          <h2>After ${preferSlot === 'after' ? '<span class="pill warn">focus</span>' : ''}</h2>
          ${bayProgressHtml('after')}
          <div class="btn-row">
            ${captureButtons('after', nextAfter, total)}
            <label class="btn btn-secondary set-file-btn">Load photos
              <input type="file" accept="image/*" multiple data-gal="after" hidden>
            </label>
            ${slotHasPhotos('after') ? '<button type="button" class="btn btn-secondary" data-del-slot="after">Delete</button>' : ''}
          </div>
        </section>

        <div class="bay-assign-replace" id="setReplacePanel" hidden></div>

        <div class="btn-row" style="margin-top:16px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="crossFillBtn">Pull from other system</button>
        </div>`;

      bindCaptureControls(body);
      document.getElementById('crossFillBtn').onclick = async () => {
        if (global.EodCategoryCardStatus?.siTaskMissing?.(local.status?.si)) {
          setMsg('No Store Intelligence task on this set.');
          return;
        }
        try {
          setMsg('Pulling photos across PROD / SI…');
          const r = await crossFill(dbkey, rowId);
          setMsg(
            'Cross-fill (' + (r.direction || '') + '): uploaded ' + (r.uploaded?.length || 0)
            + ', skipped ' + (r.skipped?.length || 0)
            + ', errors ' + (r.errors?.length || 0)
          );
          if (r.status) paintStatus(r.status);
          paintBody();
        } catch (err) {
          setMsg(err.message || String(err), true);
        }
      };
    }

    function bindCaptureControls(body) {
      body.querySelectorAll('[data-cap]').forEach((btn) => {
        btn.onclick = () => startSequentialCapture(btn.getAttribute('data-cap'));
      });
      body.querySelectorAll('[data-add-bay-cap]').forEach((btn) => {
        btn.onclick = () => addBayThenCapture(btn.getAttribute('data-add-bay-cap'));
      });
      body.querySelectorAll('[data-replace-open]').forEach((btn) => {
        btn.onclick = () => openReplacePicker(btn.getAttribute('data-replace-open'));
      });
      body.querySelector('[data-count-ask-save]')?.addEventListener('click', () => answerBayCount());
      body.querySelector('[data-count-ask-skip]')?.addEventListener('click', () => {
        local.askCount = false;
        paintBody();
      });
      body.querySelectorAll('[data-gal]').forEach((input) => {
        input.onchange = async () => {
          const files = selectedFilesInOrder(input.files);
          const slot = input.getAttribute('data-gal');
          input.value = '';
          if (!files.length) return;
          await openAssignAndEnqueue(slot, files);
        };
      });
      body.querySelectorAll('[data-clear-bay]').forEach((btn) => {
        btn.onclick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          clearDevicePhoto(
            btn.getAttribute('data-clear-slot'),
            btn.getAttribute('data-clear-bay'),
            btn.getAttribute('data-clear-job')
          );
        };
      });
      body.querySelectorAll('[data-del-slot]').forEach((btn) => {
        btn.onclick = async () => {
          if (btn.disabled) return;
          btn.disabled = true;
          try {
            await deleteSlotPhotos(btn.getAttribute('data-del-slot'));
          } finally {
            btn.disabled = false;
          }
        };
      });
      body.querySelectorAll('[data-view-bay]').forEach((btn) => {
        btn.onclick = () => {
          if (btn.disabled) return;
          openMedia(btn.getAttribute('data-view-slot'), Number(btn.getAttribute('data-view-bay')));
        };
      });
    }

    /* The phone needs the set's bay count before the camera or the picker
       opens. /status is stored-only on the server, so for a set nothing has
       warmed it comes back thin (no count). The server's resolved count still
       reaches the phone two other ways: the Categories sheet row (SI bay
       count, seeded on open) and the SI planogram. Ask for both, wait a few
       seconds, and use what comes back. Still unknown after that is fine:
       every shot is then stored as the next bay and uploaded at once. */
    async function ensureBayCount({ waitMs = 6000 } = {}) {
      if (knownBayCount()) return knownBayCount();
      const work = (async () => {
        try {
          const st = await fetchStatus(dbkey, rowId, {
            fresh: true,
            resetId: local.status?.prod?.resetId || null,
          });
          if (st) applyLiveProd(st);
        } catch (_) { /* keep going: the planogram may still answer */ }
        if (knownBayCount() || meatPusherSet) return;
        try {
          const pog = await global.EodSiPlanogram?.fetchBoard?.({
            store: S.state.storeNumber,
            date: S.state.workDate,
            dbkey,
          });
          const n = Number(pog && pog.bays && pog.bays.length) || 0;
          if (n > 0) local.countHint = { n, source: 'planogram' };
        } catch (_) { /* no planogram for this set */ }
      })();
      await Promise.race([work, new Promise((resolve) => setTimeout(resolve, waitMs))]);
      paintBayCountControl();
      return knownBayCount();
    }

    /* Live camera for one slot.

       Known count: bays fill in order, the camera closes after the last bay
       with "All N bays taken", and a bay past N exists only through Add a bay.
       Unknown count: every shot is the next free bay (1, 2, 3 ...), stored and
       uploaded to the buffer at once, nothing is ever replaced or refused, the
       camera stays open until Exit, and then the user is asked how many bays
       the set has. Replace: opts.replaceBay is one explicit bay the user
       chose to redo. */
    async function startSequentialCapture(slot, opts) {
      const replaceBay = Math.max(0, Number(opts && opts.replaceBay) || 0);
      const returnTo = opts && opts.returnTo;
      const session = { shots: 0 };
      if (!replaceBay && !knownBayCount()) {
        setMsg('Getting the bay count…');
        await ensureBayCount();
        setMsg('');
      }
      if (!replaceBay && knownBayCount() && nextEmptyBay(slot) == null) {
        // Every bay has its photo. A real extra bay goes through Add a bay.
        setMsg(BayLogic().allTakenMessage(knownBayCount()));
        if (returnTo !== 'signoff') paintBody();
        return;
      }
      liveCameraOpen = true;
      openLiveCamera({
        loadLabel: replaceBay ? 'Load to replace' : 'Load photos',
        getLabel: () => {
          const total = knownBayCount();
          const who = catName ? `${catName} · ` : '';
          const label = `${who}${slot === 'after' ? 'After' : 'Before'}`;
          if (replaceBay) return `${label} · Replace bay ${replaceBay}`;
          const next = nextEmptyBay(slot);
          const have = takenBays(slot).size;
          // Without a resolved count, show the bay being shot and no total
          // rather than inventing one.
          if (!total) return `${label} · Bay ${next}`;
          if (next == null) return `${label} · ${have}/${total}`;
          return `${label} · Bay ${next} of ${total} · ${have}/${total}`;
        },
        shouldContinue: () => {
          if (replaceBay) return false;
          if (!knownBayCount()) return true;
          return nextEmptyBay(slot) != null;
        },
        onCapture: async (shot) => {
          if (replaceBay) {
            const kept = await enqueueLocal(slot, shot, replaceBay, {
              replace: true, background: true, skipPaint: true,
            });
            if (kept) session.shots += 1;
            return null;
          }
          const total = knownBayCount();
          const bay = nextEmptyBay(slot);
          if (!bay) return { toast: BayLogic().allTakenMessage(total) };
          const kept = await enqueueLocal(slot, shot, bay, { background: true, skipPaint: true });
          if (!kept) return null;
          session.shots += 1;
          const next = nextEmptyBay(slot);
          if (next == null) return { toast: BayLogic().allTakenMessage(total) };
          return { toast: `Moving to bay ${next}` };
        },
        onLoadFiles: (files) => openAssignAndEnqueue(slot, selectedFilesInOrder(files)),
        onStop: () => {
          liveCameraOpen = false;
          const needsCount = !replaceBay && session.shots > 0 && !knownBayCount();
          if (needsCount) local.askCount = true;
          if (returnTo === 'signoff' && !needsCount) {
            try { unsubPipe?.(); } catch (_) {}
            try { unsubSetSafe?.(); } catch (_) {}
            global.EodRouter.go('signoff');
            return;
          }
          paintBody();
          const total = knownBayCount();
          if (!replaceBay && session.shots && total && nextEmptyBay(slot) == null) {
            setMsg(BayLogic().allTakenMessage(total));
          }
        },
      });
    }

    /* Asked once the user is done on a set with no known count. Skipping is
       fine: nothing is held back, the photos are already in the buffer, and
       the server's own rules apply. */
    function highestTakenBay() {
      return Math.max(
        BayLogic().highestBay(takenBays('after')),
        BayLogic().highestBay(takenBays('before')),
        1
      );
    }

    async function answerBayCount() {
      const input = document.getElementById('setCountAskInput');
      const n = Math.floor(Number(input && input.value));
      const floor = highestTakenBay();
      if (!Number.isFinite(n) || n < floor || n > 100) {
        setMsg(`Bay count must be a whole number from ${floor} to 100`, true);
        return;
      }
      const saved = await saveBayOverride({
        oldCount: n,
        newCount: n,
        missingBays: [],
        addedBays: [],
      });
      if (!saved) return;
      local.askCount = false;
      paintBody();
    }

    async function addBayThenCapture(slot) {
      const A = AssignLogic();
      if (!A) return;
      const base = baseBayCount();
      const ov = local.bayOverride || { oldCount: base, missingBays: [], addedBays: [] };
      const next = A.addBay({
        baseCount: ov.oldCount || base,
        missingBays: ov.missingBays,
        addedBays: ov.addedBays,
      });
      const saved = await saveBayOverride({
        oldCount: ov.oldCount || base,
        newCount: next.newCount,
        missingBays: next.missingBays,
        addedBays: next.addedBays,
      });
      if (!saved) return;
      startSequentialCapture(slot);
    }

    function openReplacePicker(slot) {
      const panel = document.getElementById('setReplacePanel');
      if (!panel) return;
      const taken = [...takenBays(slot)].sort((a, b) => a - b);
      panel.hidden = false;
      panel.innerHTML = `
        <p><strong>Replace which bay?</strong></p>
        <div class="btn-row">
          ${taken.map((b) => `<button type="button" class="btn btn-secondary" data-replace-bay="${b}" data-replace-slot="${esc(slot)}">Bay ${b}</button>`).join('')}
          <button type="button" class="btn btn-secondary" data-replace-cancel>Cancel</button>
        </div>`;
      panel.querySelectorAll('[data-replace-bay]').forEach((btn) => {
        btn.onclick = () => {
          panel.hidden = true;
          panel.innerHTML = '';
          startSequentialCapture(btn.getAttribute('data-replace-slot'), {
            replaceBay: Number(btn.getAttribute('data-replace-bay')),
          });
        };
      });
      panel.querySelector('[data-replace-cancel]').onclick = () => {
        panel.hidden = true;
        panel.innerHTML = '';
      };
    }

    async function openAssignAndEnqueue(slot, files) {
      const screen = global.EodBayAssignScreen;
      if (!screen?.open) {
        setMsg('Assign screen failed to load.', true);
        return;
      }
      if (!knownBayCount()) {
        setMsg('Getting the bay count…');
        await ensureBayCount();
        setMsg('');
      }
      const taken = takenBays(slot);
      const countUnknown = !knownBayCount();
      /* No count: one bay per picked photo, on bays that are free. Nothing is
         replaced, the photos upload at once, and the count is asked after. */
      const required = countUnknown
        ? BayLogic().freeBays({ taken, count: files.length })
        : activeBays();
      const result = await screen.open({
        files,
        requiredBays: required,
        occupiedBays: [...taken],
        missingBays: [...(local.bayOverride?.missingBays || [])],
        ...(countUnknown
          ? { allowMarkMissing: false, allowAddBay: false, allowLeaveForCamera: false }
          : {}),
        title: `${catName || 'Set'} · ${slot === 'before' ? 'Before' : 'After'}`,
        onMarkMissing: async (bay) => {
          const hasLocal = (local.after || []).some((p) => Number(p.bay) === bay)
            || (local.before || []).some((p) => Number(p.bay) === bay);
          const hasJob = (global.EodPhotoPipeline?.listJobs?.() || []).some((j) =>
            j.kind === 'set'
            && String(j.dbkey || '') === String(dbkey)
            && Number(j.bay) === bay
            && j.status !== 'failed'
            && j.status !== 'superseded'
          );
          return applyMarkMissingBay(bay, { confirmClearPhotos: !!(hasLocal || hasJob) });
        },
        onUnmarkMissing: async (bay) => {
          const A = AssignLogic();
          if (!A) return;
          const base = baseBayCount();
          const ov = local.bayOverride || { oldCount: base, missingBays: [], addedBays: [] };
          const next = A.unmarkMissing({
            baseCount: ov.oldCount || base,
            missingBays: ov.missingBays,
            addedBays: ov.addedBays,
            bay,
          });
          return saveBayOverride({
            oldCount: ov.oldCount || base,
            newCount: next.newCount,
            missingBays: next.missingBays,
            addedBays: next.addedBays,
          });
        },
        onAddBay: async () => {
          const A = AssignLogic();
          if (!A) return null;
          const base = baseBayCount();
          const ov = local.bayOverride || { oldCount: base, missingBays: [], addedBays: [] };
          const next = A.addBay({
            baseCount: ov.oldCount || base,
            missingBays: ov.missingBays,
            addedBays: ov.addedBays,
          });
          const saved = await saveBayOverride({
            oldCount: ov.oldCount || base,
            newCount: next.newCount,
            missingBays: next.missingBays,
            addedBays: next.addedBays,
          });
          return saved ? next.bay : null;
        },
      });
      if (result.cancelled) {
        // Back keeps the picked Files in the OS picker only — placements are
        // not enqueued, so nothing is stuck in the upload queue.
        setMsg('Assignment cancelled — photos were not uploaded.');
        return;
      }
      const placements = result.placements || [];
      for (const p of placements) {
        // The assign screen asked the user to confirm Replace on a taken bay.
        const already = taken.has(Number(p.bay));
        await enqueueLocal(slot, p.file, p.bay, { replace: already });
      }
      if (countUnknown && placements.length) {
        local.askCount = true;
        paintBody();
      }
      const left = Number(result.unassignedCount) || 0;
      if (result.leaveForCamera) {
        setMsg(placements.length
          ? `${placements.length} placed — finish the rest with the camera`
          : 'Take the remaining bays with the camera');
        return;
      }
      setMsg(left
        ? `${placements.length} on device — ${left} left unassigned`
        : `${placements.length} on device`);
    }

    async function enqueueLocal(slot, fileOrShot, bayOverride, opts) {
      // Provider sign-in retired: every shot is accepted straight into the
      // local queue. Upload to PROD/SI happens off-device via the PC loader.
      try { global.EodStoreProdWarm?.dropStatus?.(dbkey); } catch (_) {}
      const shot = fileOrShot && (fileOrShot.canvas || fileOrShot.bitmap) ? fileOrShot : null;
      const file = shot ? null : fileOrShot;
      const replacingBay = !!(opts && opts.replace);
      const refuse = (text) => {
        if (liveCameraOpen) activeCameraToast?.(text);
        setMsg(text, true);
      };

      const bay = Number(bayOverride) || nextEmptyBay(slot) || 0;
      /* A photo only lands on an empty bay. A full set used to fall through to
         bay 1 and overwrite it, and a direct capture could push past the set's
         real bay count. Replace is a separate, explicit choice on one bay. */
      const reason = BayLogic().refuseBayReason({
        bay,
        replacing: replacingBay,
        occupied: takenBays(slot),
      });
      if (reason === 'full') {
        refuse(`Every bay already has a ${slot} photo. Use Replace to redo one.`);
        return false;
      }
      if (reason === 'exists') {
        refuse(`Bay ${bay} already has a ${slot} photo. Choose Replace on that bay.`);
        return false;
      }
      const pipe = global.EodPhotoPipeline;
      if (!pipe?.enqueue) {
        preparePhoto(file || shot?.bitmap || shot?.canvas, 'set').then((preview) => {
          local[slot] = (local[slot] || []).filter((p) => Number(p.bay) !== bay);
          local[slot].push({
            bay,
            preview,
            photoBase64: preview,
            uploadStatus: 'on device',
            fileName: file?.name || shot?.fileName || 'capture.jpg',
          });
          if (slot === 'before') persistBefores();
          else persistAfters();
          paintBody();
        });
        return true;
      }

      // Encoding the full-resolution capture just to draw a thumbnail held the
      // shutter disabled for hundreds of milliseconds. Downscale first: the
      // thumb is a few hundred pixels wide on screen either way.
      const previewUrl = shot?.canvas ? thumbDataUrl(shot.canvas) : null;
      const replacing = !!(opts && opts.replace);
      const payload = {
        kind: 'set',
        compressType: 'set',
        slot,
        bay,
        dbkey,
        rowId,
        // null, not a guess: the server auto-closes the set once
        // bay >= expectedBayCount, and resolves the real count itself.
        expectedBayCount: knownBayCount(),
        file,
        bitmap: shot?.bitmap || null,
        canvas: shot?.canvas || null,
        previewUrl,
        fileName: file?.name || shot?.fileName || null,
        categoryName: catName || null,
        categoryNumber: catNum || null,
        visitId: local.status?.prod?.visitId,
        resetId: local.status?.prod?.resetId,
        taskId: local.status?.si?.taskId,
        skipSi: (() => {
          if (skipSiForSet(slot)) return true;
          const A = AssignLogic();
          if (!A?.uploadTargetsForBay) return false;
          return !!A.uploadTargetsForBay({
            bay,
            siSectionCount: Number(local.status?.si?.sectionCount) || 0,
            addedBays: local.bayOverride?.addedBays,
            missingBays: local.bayOverride?.missingBays,
          }).skipSi;
        })(),
        skipProd: (() => {
          const A = AssignLogic();
          if (!A?.uploadTargetsForBay) return false;
          return !!A.uploadTargetsForBay({
            bay,
            siSectionCount: Number(local.status?.si?.sectionCount) || 0,
            addedBays: local.bayOverride?.addedBays,
            missingBays: local.bayOverride?.missingBays,
          }).skipProd;
        })(),
        replace: replacing,
        replaceWipe: !!(opts && opts.replaceWipe),
        replaceBatchId: opts?.replaceBatchId || null,
      };
      // Always await the IDB write before returning, regardless of background/camera mode.
      // This closes the capture-to-persist race: bytes must be on disk before the shutter
      // re-enables for the next shot. A device sleep or page reload after this point is safe.
      const job = pipe.enqueue(payload);
      try { await job.ready; } catch (_) {}

      local[slot] = (local[slot] || []).filter((p) => Number(p.bay) !== bay);
      local[slot].push({
        bay,
        preview: job.previewUrl,
        photoBase64: job.dataUrl || null,
        uploadStatus: pipe.statusLabel(job),
        jobId: job.id,
        fileName: file?.name || shot?.fileName || 'capture.jpg',
      });
      local[slot].sort((a, b) => Number(a.bay) - Number(b.bay));
      if (slot === 'before') persistBefores();
      else persistAfters();
      if (!(opts && opts.skipPaint) && !liveCameraOpen) paintBody();
      return true;
    }

    function loadPlanogram() {
      // Meat Pusher sets are never in SI: no planogram to ask for.
      if (meatPusherSet) {
        setMediaReady('planogram', true);
        return Promise.resolve();
      }
      const opts = {
        store: S.state.storeNumber,
        date: S.state.workDate,
        dbkey,
      };
      const fetchBoard = global.EodSiPlanogram?.fetchBoard;
      if (typeof fetchBoard !== 'function') {
        setMediaReady('planogram', true);
        return Promise.resolve();
      }
      return fetchBoard(opts)
        .catch(() => null)
        .then(() => {
          setMediaReady('planogram', true);
          if (typeof global.EodSiPlanogram?.prefetch === 'function') {
            void global.EodSiPlanogram.prefetch(opts).catch(() => {});
          }
        });
    }

    function seedFromSheetRow() {
      const rows = S.state.sheet?.rows || [];
      const row = rows.find((r) => String(r.id) === String(rowId) || String(r.dbkey) === String(dbkey));
      if (!row) return;
      const live = row.live || {};
      const beforeCount = Number(live.prodBeforeCount) || 0;
      const afterCount = Number(live.prodAfterCount) || 0;
      const prodKind = global.EodCategoryCardStatus?.prodKindFromCounts
        ? global.EodCategoryCardStatus.prodKindFromCounts(beforeCount, afterCount)
        : (beforeCount > 0 && afterCount > 0 ? 'complete' : (beforeCount || afterCount ? 'in_progress' : 'not_started'));
      const siCounts = global.EodCategoryCardStatus?.siSectionCounts
        ? global.EodCategoryCardStatus.siSectionCounts(row)
        : null;
      const siHave = siCounts ? siCounts.have : (Number(live.siPhotoCount) || 0);
      const siNeed = siCounts ? siCounts.need : (Number(live.sectionCount) || 0);
      const seeded = {
        expectedBayCount: BayLogic().knownBayCount({
          expectedBayCount: live.expectedBayCount,
          planogramBayCount: live.planogramBayCount || row.bayCount,
          planogram: global.EodStoreProdWarm?.peekPlanogram?.(row.dbkey),
          si: { sectionCount: live.sectionCount },
          bays: live.bays,
        }) || null,
        prod: {
          status: prodKind === 'complete' ? 'complete' : prodKind === 'in_progress' ? 'in progress' : 'not started',
          beforeCount,
          afterCount,
        },
        si: {
          status: siNeed > 0 && siHave >= siNeed ? 'complete' : (live.siPresent || siNeed || siHave ? 'incomplete' : 'unknown'),
          sectionCount: siNeed,
          sectionsWithPhoto: siHave,
        },
        bays: [],
      };
      local.status = seeded;
      if (seeded.expectedBayCount) local.countHint = { n: seeded.expectedBayCount, source: 'sheet' };
      paintStatus(seeded);
    }

    async function reload(opts = {}) {
      setMediaReady('before', true);
      setMediaReady('after', true);
      try {
        const resetId = local.status?.prod?.resetId || null;
        const st = await fetchStatus(dbkey, rowId, { fresh: !!opts.fresh, resetId });
        applyLiveProd(st);
        paintStatus(st);
        await Promise.allSettled([
          loadPlanogram(),
          fetchPack().then(() => {
            applyLiveProd(local.status || st);
          }),
        ]);
        hydrateFromPipeline();
        persistOpen();
        const flushed = await flushDevicePhotosToPipeline();
        if (flushed) hydrateFromPipeline();
        setMediaReady('before', true);
        setMediaReady('after', true);
        paintBody();
        setMsg('');
        const siHave = Number((local.status || st)?.si?.sectionsWithPhoto) || 0;
        const prodAfter = Number((local.status || st)?.prod?.afterCount) || 0;
        if (siHave !== prodAfter && (siHave > 0 || prodAfter > 0)) {
          void refreshRemoteAndPaint();
        }
      } catch (err) {
        setMsg(err.message || String(err), true);
        setMediaReady('before', true);
        setMediaReady('after', true);
        paintBody();
      }
    }

    document.getElementById('refreshStatus').onclick = () => reload({ fresh: true });
    document.getElementById('setMediaBtns')?.addEventListener('click', (ev) => {
      const btn = ev.target?.closest?.('[data-open-media]');
      if (!btn || btn.disabled) return;
      openMedia(btn.getAttribute('data-open-media'));
    });
    const backBtn = document.getElementById('backSignoff');
    if (backBtn) {
      backBtn.onclick = () => {
        destroyLeftoverCameras();
        liveCameraOpen = false;
        try { unsubPipe?.(); } catch (_) {}
        try { unsubSetSafe?.(); } catch (_) {}
        global.EodRouter.go('signoff');
      };
    }
    seedFromSheetRow();
    setMediaReady('before', true);
    setMediaReady('after', true);
    hydrateFromPipeline();
    persistOpen();
    paintBody();
    if (autoCapture && !listCaptureStarted) {
      listCaptureStarted = true;
      startSequentialCapture(preferSlot, { returnTo: 'signoff' }).catch((err) => setMsg(err.message || String(err), true));
    }
    void flushDevicePhotosToPipeline().then((n) => {
      if (n) {
        hydrateFromPipeline();
        if (!liveCameraOpen) paintBody();
      }
    });
    void reload({ fresh: false });
  }
  global.EodSetSurveyPhotoRefs = {
    photoBay,
    photoId,
    isOwnedPhotoUrl,
    ownedRemotePhoto,
    storedPhoto,
    deviceStoreRecord,
    selectedFilesInOrder,
  };
  global.EodSetSurvey = { render, persistOpen: () => global.EodDevicePhotoFlush?.persistOpen?.() };
  global.EodRouter.register('survey', render);
})(typeof window !== 'undefined' ? window : globalThis);
