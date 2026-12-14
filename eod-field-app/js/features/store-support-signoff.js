/* Store Support sign-off on the existing Signatures page. */
(function (global) {
  'use strict';

  const API = 'https://eod-api.the-dump-bin.com/api/store-support/sheet';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function sessionBits() {
    const S = global.EodSession;
    const st = S && S.state || {};
    return {
      store: st.storeNumber || '',
      date: st.workDate || '',
      week: (st.sheet && st.sheet.fiscalWeek) || '',
      shift: st.selectedShift || null,
      email: st.email || st.profileEmail || '',
    };
  }

  function rowHtml(index) {
    return `<div class="ss-emp" data-emp="${index}">
      <label>Employee name <input data-ss="name" type="text" autocomplete="name"></label>
      <label>Tasks performed <input data-ss="tasks" type="text"></label>
      <div class="ss-times">
        <label>Clock in <input data-ss="clockIn" type="text" inputmode="text"></label>
        <label>Lunch out <input data-ss="lunchOut" type="text"></label>
        <label>Lunch in <input data-ss="lunchIn" type="text"></label>
        <label>Clock out <input data-ss="clockOut" type="text"></label>
      </div>
      <div data-ss-sig="emp"></div>
      <button type="button" class="btn btn-secondary" data-ss-remove>Remove</button>
    </div>`;
  }

  function readRows(root) {
    const rows = [];
    root.querySelectorAll('.ss-emp').forEach((el) => {
      const get = (name) => (el.querySelector(`[data-ss="${name}"]`)?.value || '').trim();
      rows.push({
        el,
        name: get('name'),
        tasks: get('tasks'),
        clockIn: get('clockIn'),
        lunchOut: get('lunchOut'),
        lunchIn: get('lunchIn'),
        clockOut: get('clockOut'),
      });
    });
    return rows;
  }

  async function mount(host) {
    if (!host) return;
    const logic = global.EodStoreSupportLogic;
    const bits = sessionBits();
    if (!logic || !logic.applies(bits.store, bits.week, bits.shift, bits.date)) {
      host.innerHTML = '';
      return;
    }
    if (!document.getElementById('ss-signoff-css')) {
      const css = document.createElement('style');
      css.id = 'ss-signoff-css';
      css.textContent = '.ss-times{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ss-emp{margin-top:12px;padding-top:12px;border-top:1px solid #d5deea}.ss-check{display:flex;gap:8px;align-items:flex-start;margin:8px 0}';
      document.head.appendChild(css);
    }
    const lines = logic.LINES.map((line) => `<p>${esc(line)}</p>`).join('');
    const checks = logic.CHECKLIST.map((item, i) => (
      `<label class="ss-check"><input type="checkbox" data-ss-check value="${esc(item)}"> ${esc(item)}</label>`
    )).join('');
    host.innerHTML = `<section class="card" id="storeSupportCard">
      <h2>Store Support</h2>
      <p class="muted">Store ${esc(logic.normStore(bits.store))}</p>
      ${lines}
      <div class="ss-checks">${checks}</div>
      <div id="ssEmps">${rowHtml(0)}</div>
      <button type="button" class="btn btn-secondary" id="ssAdd">Add employee</button>
      <h3>Person in charge</h3>
      <label>PIC printed name <input id="ssPicName" type="text" autocomplete="name"></label>
      <div id="ssPicSig"></div>
      <button type="button" class="btn btn-primary" id="ssSave">Save sign-off</button>
      <p id="ssStatus" class="muted"></p>
    </section>`;
    const emps = host.querySelector('#ssEmps');
    function bindSigs() {
      host.querySelectorAll('[data-ss-sig="emp"]').forEach((el) => {
        if (el.dataset.ready) return;
        el.dataset.ready = '1';
        if (global.EodSigInput?.create) el._sig = global.EodSigInput.create(el, {});
      });
    }
    bindSigs();
    const picHost = host.querySelector('#ssPicSig');
    const picSig = global.EodSigInput?.create ? global.EodSigInput.create(picHost, {}) : null;
    host.querySelector('#ssAdd').onclick = () => {
      emps.insertAdjacentHTML('beforeend', rowHtml(emps.children.length));
      bindSigs();
    };
    host.querySelector('#ssEmps').onclick = (ev) => {
      const btn = ev.target.closest('[data-ss-remove]');
      if (!btn) return;
      const card = btn.closest('.ss-emp');
      if (emps.children.length < 2) return;
      card.remove();
    };
    host.querySelector('#ssSave').onclick = async () => {
      const status = host.querySelector('#ssStatus');
      const crew = [];
      for (const row of readRows(host)) {
        let signatureDataUrl = '';
        try { signatureDataUrl = (await row.el.querySelector('[data-ss-sig="emp"]')?._sig?.getDataUrl?.()) || ''; } catch (_) {}
        crew.push({ ...row, signatureDataUrl });
      }
      const checklist = [...host.querySelectorAll('[data-ss-check]:checked')].map((el) => el.value);
      let picSignatureDataUrl = '';
      try { picSignatureDataUrl = (await picSig?.getDataUrl?.()) || ''; } catch (_) {}
      const now = sessionBits();
      status.textContent = 'Saving…';
      const resp = await global.authFetch(API, {
        method: 'POST',
        headers: global.EodApi.dayConfirmHeaders(),
        body: JSON.stringify({
          storeNumber: now.store,
          workDate: now.date,
          fiscalWeek: now.week || logic.WEEK,
          crew: crew.map(({ el, ...rest }) => rest),
          checklist,
          picName: host.querySelector('#ssPicName').value.trim(),
          picSignatureDataUrl,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.ok === false) {
        status.textContent = data.error || 'Could not store the sign-off.';
        return;
      }
      status.textContent = 'Stored.';
    };
  }

  global.EodStoreSupportSignoff = { mount };
})(typeof window !== 'undefined' ? window : globalThis);
