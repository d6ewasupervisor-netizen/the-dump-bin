(function () {
  'use strict';

  var S = window.REEL_STRINGS;
  var params = new URLSearchParams(location.search);
  var state = {
    program: params.get('reel') || params.get('program') || '',
    stores: [],
    week: params.get('week') || '',
    scope: params.get('scope') === 'older' ? 'older' : 'active',
    q: params.get('q') || '',
    offset: 0,
    posts: [],
    total: 0,
    slug: params.get('p') || '',
    lang: 'en',
    mine: [],
    useMine: false,
    meta: { programs: [], stores: [], weeks: [] },
  };

  document.getElementById('pageTitle').textContent = S.title;
  document.getElementById('filterBtn').textContent = S.filters;
  document.getElementById('sheetTitle').textContent = S.filters;
  document.getElementById('sheetClose').textContent = S.close;
  document.getElementById('mineBtn').textContent = S.myStores;
  document.getElementById('allBtn').textContent = S.allStores;
  document.getElementById('olderBtn').textContent = state.scope === 'older' ? S.activeOnly : S.showOlder;
  document.getElementById('weekLabel').textContent = S.week;
  document.getElementById('q').placeholder = S.searchPlaceholder;
  document.getElementById('q').setAttribute('aria-label', S.search);
  document.getElementById('q').value = state.q;
  document.getElementById('zoomClose').textContent = S.close;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function api(path) {
    return dumpBinAuthFetch(path).then(function (res) {
      if (!res.ok) throw new Error(S.loadError);
      return res.json();
    });
  }

  function savedFilters() {
    try { return JSON.parse(localStorage.getItem('reelFilters') || '{}'); } catch (err) { return {}; }
  }

  function remember() {
    try {
      localStorage.setItem('reelFilters', JSON.stringify({
        program: state.program,
        stores: state.stores,
        week: state.week,
        scope: state.scope,
        useMine: state.useMine,
      }));
    } catch (err) { /* private mode */ }
  }

  function when(value) {
    if (!value) return '';
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return esc(String(value).slice(0, 16));
    return date.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'short' });
  }

  function programLabel(id) {
    var hit = (state.meta.programs || []).filter(function (row) { return row.id === id; })[0];
    return hit ? hit.label : id;
  }

  function labels() {
    return state.lang === 'pt' ? S.pt : null;
  }

  function statusLabel(status) {
    var pt = labels();
    if (status === 'updated') return pt ? pt.statusUpdated : S.statusUpdated;
    if (status === 'expired') return pt ? pt.statusExpired : S.statusExpired;
    return pt ? pt.statusActive : S.statusActive;
  }

  function lineText(line) {
    var pt = labels();
    if (!pt || !line.outcome) return line.text || '';
    if (line.outcome === 'changed') return line.label + ': ' + pt.was + ' ' + (line.was || '') + ' → ' + pt.now + ' ' + (line.now || '');
    if (line.outcome === 'added') return pt.added + ' ' + (line.label || '') + ': ' + (line.now || '');
    if (line.outcome === 'withdrawn') return pt.withdrawn + ' ' + (line.label || '') + ': ' + (line.was || '');
    return line.text || '';
  }

  function queryString() {
    var q = new URLSearchParams();
    if (state.program) q.set('program', state.program);
    if (state.stores.length) q.set('stores', state.stores.join(','));
    if (state.week) q.set('week', state.week);
    if (state.scope === 'older') q.set('scope', 'older');
    if (state.q) q.set('q', state.q);
    q.set('limit', '20');
    q.set('offset', String(state.offset));
    return q.toString();
  }

  function paintChips() {
    var box = document.getElementById('chips');
    var rows = [{ id: '', label: S.allPrograms }].concat(state.meta.programs || []);
    box.innerHTML = rows.map(function (row) {
      var on = state.program === row.id ? ' is-on' : '';
      return '<button type="button" class="hit' + on + '" data-program="' + esc(row.id) + '">' + esc(row.label) + '</button>';
    }).join('');
  }

  function paintStores() {
    var box = document.getElementById('storeList');
    var week = document.getElementById('week');
    week.innerHTML = '<option value="">' + esc(S.anyWeek) + '</option>' + (state.meta.weeks || []).map(function (id) {
      return '<option value="' + esc(id) + '">' + esc(id) + '</option>';
    }).join('');
    week.value = state.week;
    box.innerHTML = (state.meta.stores || []).map(function (store) {
      var on = state.stores.indexOf(String(store.number)) >= 0 ? ' checked' : '';
      var city = store.city ? ' ' + store.city : '';
      return '<label><input type="checkbox" value="' + esc(store.number) + '"' + on + '> ' + esc(store.number + city) + '</label>';
    }).join('');
    document.getElementById('mineBtn').classList.toggle('is-on', state.useMine);
    document.getElementById('allBtn').classList.toggle('is-on', !state.stores.length);
    document.getElementById('olderBtn').textContent = state.scope === 'older' ? S.activeOnly : S.showOlder;
  }

  function paintCards() {
    var box = document.getElementById('cards');
    if (!state.posts.length) {
      box.innerHTML = '<p class="empty">' + esc(S.empty) + '</p>';
      return;
    }
    box.innerHTML = state.posts.map(function (post) {
      var badge = post.status === 'updated' ? '<span class="badge">' + esc(S.statusUpdated) + '</span> ' : (post.status === 'expired' ? '<span class="badge expired">' + esc(S.statusExpired) + '</span> ' : '');
      var line = post.changeLine ? '<span class="meta">' + esc(post.changeLine) + '</span>' : '';
      var where = post.matchWhere ? '<span class="where' + (post.previousMatch ? ' old' : '') + '">' + esc(post.matchWhere) + '</span>' : '';
      var snippet = post.snippet ? '<span class="snippet">' + post.snippet + '</span>' : '';
      return '<button type="button" class="card" data-slug="' + esc(post.slug) + '">'
        + badge + '<strong>' + esc(post.title) + '</strong>'
        + '<span class="meta">' + esc(programLabel(post.program || post.reel)) + ' · ' + esc((post.stores || []).join(', ') || S.allStores) + '</span>'
        + line + where + snippet + '</button>';
    }).join('') + (state.posts.length < state.total ? '<button type="button" id="more" class="hit wide">' + esc(S.more) + '</button>' : '');
  }

  function loadFeed(append) {
    return api('/api/reel/feed?' + queryString()).then(function (data) {
      var rows = data.posts || [];
      state.posts = append ? state.posts.concat(rows) : rows;
      state.total = Number(data.total || state.posts.length);
      paintCards();
    });
  }

  function syncUrl(push) {
    var q = new URLSearchParams();
    if (state.program) q.set('reel', state.program);
    if (state.q) q.set('q', state.q);
    if (state.week) q.set('week', state.week);
    if (state.scope === 'older') q.set('scope', 'older');
    if (state.stores.length) q.set('stores', state.stores.join(','));
    if (state.slug) q.set('p', state.slug);
    var url = '/newsreel/' + (q.toString() ? '?' + q.toString() : '');
    if (push) history.pushState({ slug: state.slug }, '', url);
    else history.replaceState({ slug: state.slug }, '', url);
  }

  function setProgram(id) {
    state.program = id;
    state.offset = 0;
    remember();
    paintChips();
    syncUrl(false);
    return loadFeed(false);
  }

  function applyStoreFilter() {
    state.offset = 0;
    remember();
    paintStores();
    syncUrl(false);
    return loadFeed(false);
  }

  function renderPost(post) {
    var lang = state.lang === 'pt' && post.translations && post.translations.pt ? post.translations.pt : null;
    var title = lang && lang.title ? lang.title : post.title;
    var summary = lang && lang.summaryShort ? lang.summaryShort : (post.summaryShort || post.summary || '');
    var html = lang && lang.htmlBody ? lang.htmlBody : (post.html || '');
    var stores = (post.stores || []).map(function (store) {
      return '<button type="button" class="store-chip" data-store="' + esc(store) + '">' + esc(store) + '</button>';
    }).join('') || esc(S.allStores);
    var weeks = (post.periodWeeks && post.periodWeeks.length ? post.periodWeeks : (post.periodWeek ? [post.periodWeek] : [])).join(', ');
    var dates = [post.appliesFrom, post.appliesTo].filter(Boolean).join(' – ');
    var changes = (post.whatChanged || []).map(function (block, index) {
      var lines = (block.lines || []).map(function (line) { return '<li>' + esc(lineText(line)) + '</li>'; }).join('');
      var prev = (block.previous || []).map(function (item) {
        return '<li>' + esc(item.label) + ': ' + esc(item.value) + '</li>';
      }).join('');
      var L = labels();
      var body = '<p><strong>' + esc(L ? L.updated : S.updated) + ' ' + when(block.at) + '</strong></p>'
        + '<h3>' + esc(L ? L.whatChanged : S.whatChanged) + '</h3><ul>' + lines + '</ul>'
        + '<h3>' + esc(L ? L.previous : S.previous) + '</h3><ul class="stale">' + prev + '</ul>';
      if (index === 0 || block.open) return '<section class="changed">' + body + '</section>';
      return '<details class="changed"><summary>' + esc(S.updated) + ' ' + when(block.at) + '</summary>' + body + '</details>';
    }).join('');
    var images = (post.images || []).map(function (image) {
      return '<img loading="lazy" alt="" src="' + esc(image.url) + '" data-zoom="' + esc(image.url) + '">';
    }).join('');
    var docs = (post.documents || []).map(function (doc) {
      var kind = doc.kind === 'generated' ? S.generated : S.source;
      var pages = (doc.pages || []).map(function (page) {
        if (!page.imageUrl) return '';
        return '<img loading="lazy" alt="" src="' + esc(page.imageUrl) + '" data-zoom="' + esc(page.imageUrl) + '">';
      }).join('');
      return '<section class="doc"><p>' + esc(doc.title || '') + ' · ' + esc(kind) + '</p>'
        + (doc.downloadUrl ? '<a class="hit" href="' + esc(doc.downloadUrl) + '">' + esc(S.download) + '</a>' : '')
        + (pages ? '<div class="shots">' + pages + '</div>' : '')
        + '</section>';
    }).join('');
    var tables = (post.tables || []).map(function (table) {
      var cols = table.columns || [];
      var sourceRows = table.rows || [];
      if (state.stores.length) {
        sourceRows = sourceRows.filter(function (row) {
          return !row.store || state.stores.indexOf(String(row.store)) >= 0;
        });
      }
      var head = cols.map(function (col) { return '<th>' + esc(col) + '</th>'; }).join('');
      var wide = sourceRows.map(function (row) {
        var cells = (row.cells || []).map(function (cell) { return '<td>' + esc(cell) + '</td>'; }).join('');
        return '<tr data-store="' + esc(row.store || '') + '"><td>' + esc(row.store || '') + '</td>' + cells + '</tr>';
      }).join('');
      var stacked = sourceRows.map(function (row) {
        var bits = cols.map(function (col, i) {
          return '<div><span>' + esc(col) + '</span><span>' + esc((row.cells || [])[i] || '') + '</span></div>';
        }).join('');
        return '<div class="rowcard" data-store="' + esc(row.store || '') + '"><div><span>' + esc(S.tableStore) + '</span><strong>' + esc(row.store || '') + '</strong></div>' + bits + '</div>';
      }).join('');
      return '<section class="block"><h3>' + esc(table.title || '') + '</h3>' + stacked
        + '<table class="grid"><thead><tr><th>' + esc(S.tableStore) + '</th>' + head + '</tr></thead><tbody>' + wide + '</tbody></table></section>';
    }).join('');
    var tracking = (post.tracking || []).map(function (row) {
      var link = row.url ? '<a href="' + esc(row.url) + '">' + esc(row.number) + '</a>' : esc(row.number);
      return '<p>' + esc(row.carrier || '') + ' ' + link + (row.status ? ' · ' + esc(row.status) : '') + (row.store ? ' · ' + esc(row.store) : '') + '</p>';
    }).join('');
    var earlier = (post.earlierVersions || []).map(function (rev) {
      var word = labels() ? labels().earlier : S.earlier;
      return '<details><summary>' + esc(word) + ' ' + when(rev.at) + '</summary><div class="stale"><p>' + esc(rev.title) + '</p>' + (rev.html || '') + '</div></details>';
    }).join('');
    var langBtn = post.translations && post.translations.pt
      ? '<button type="button" id="langBtn" class="hit">' + esc(state.lang === 'pt' ? S.english : S.language) + '</button>'
      : '';
    document.getElementById('post').innerHTML = '<div class="post-inner">'
      + '<button type="button" id="back" class="hit">' + esc(S.back) + '</button> ' + langBtn
      + '<h2>' + esc(title) + '</h2>'
      + '<p class="kicker">' + esc(programLabel(post.program || post.reel)) + ' · ' + esc(statusLabel(post.status)) + '</p>'
      + '<div>' + stores + '</div>'
      + '<p class="meta">' + esc([weeks, dates].filter(Boolean).join(' · ')) + '</p>'
      + '<p class="meta">' + esc(S.posted) + ' ' + when(post.sentAt) + (post.updatedAt ? ' · ' + esc(S.updated) + ' ' + when(post.updatedAt) : '') + '</p>'
      + changes
      + (summary ? '<section class="block"><h3>' + esc(S.summary) + '</h3><p>' + esc(summary) + '</p></section>' : '')
      + '<div class="body">' + html + '</div>'
      + (images ? '<div class="shots">' + images + '</div>' : '')
      + docs + tables
      + (tracking ? '<section class="block"><h3>' + esc(S.tracking) + '</h3>' + tracking + '</section>' : '')
      + (post.filedPath ? '<p class="meta">' + esc(S.filed) + ' ' + esc(post.filedPath) + '</p>' : '')
      + earlier
      + '</div>';
    document.getElementById('post').hidden = false;
    document.querySelector('.app').classList.toggle('is-post', true);
    var back = document.getElementById('back');
    if (back) back.onclick = closePost;
    var langButton = document.getElementById('langBtn');
    if (langButton) langButton.onclick = function () {
      state.lang = state.lang === 'pt' ? 'en' : 'pt';
      renderPost(post);
    };
  }

  function openPost(slug, push) {
    state.slug = slug;
    state.lang = 'en';
    return api('/api/reel/post/' + encodeURIComponent(slug)).then(function (data) {
      renderPost(data.post || {});
      syncUrl(push);
    });
  }

  function closePost() {
    state.slug = '';
    document.getElementById('post').hidden = true;
    document.querySelector('.app').classList.remove('is-post');
    syncUrl(false);
  }

  document.getElementById('chips').addEventListener('click', function (event) {
    var button = event.target.closest('[data-program]');
    if (!button) return;
    setProgram(button.getAttribute('data-program'));
  });

  document.getElementById('cards').addEventListener('click', function (event) {
    var more = event.target.closest('#more');
    if (more) {
      state.offset += 20;
      loadFeed(true);
      return;
    }
    var card = event.target.closest('[data-slug]');
    if (!card) return;
    openPost(card.getAttribute('data-slug'), true);
  });

  document.getElementById('post').addEventListener('click', function (event) {
    var chip = event.target.closest('[data-store]');
    if (chip && chip.classList.contains('store-chip')) {
      state.stores = [chip.getAttribute('data-store')];
      state.useMine = false;
      closePost();
      applyStoreFilter();
      return;
    }
    var pic = event.target.closest('[data-zoom]');
    if (!pic) return;
    document.getElementById('zoomImg').src = pic.getAttribute('data-zoom');
    document.getElementById('zoom').hidden = false;
  });

  document.getElementById('zoomClose').onclick = function () {
    document.getElementById('zoom').hidden = true;
  };

  var timer = 0;
  document.getElementById('q').addEventListener('input', function () {
    var value = document.getElementById('q').value.trim();
    clearTimeout(timer);
    timer = setTimeout(function () {
      state.q = value;
      state.offset = 0;
      syncUrl(false);
      loadFeed(false).catch(showError);
    }, 300);
  });

  document.getElementById('searchForm').addEventListener('submit', function (event) {
    event.preventDefault();
  });

  document.getElementById('filterBtn').onclick = function () {
    document.getElementById('sheet').hidden = false;
  };
  document.getElementById('sheetClose').onclick = function () {
    document.getElementById('sheet').hidden = true;
  };
  document.getElementById('week').onchange = function () {
    state.week = document.getElementById('week').value;
    state.offset = 0;
    remember();
    syncUrl(false);
    loadFeed(false);
  };
  document.getElementById('storeList').addEventListener('change', function () {
    state.stores = Array.prototype.map.call(document.querySelectorAll('#storeList input:checked'), function (box) {
      return box.value;
    });
    state.useMine = false;
    applyStoreFilter();
  });
  document.getElementById('allBtn').onclick = function () {
    state.stores = [];
    state.useMine = false;
    applyStoreFilter();
  };
  document.getElementById('mineBtn').onclick = function () {
    if (!state.mine.length) return;
    state.stores = state.mine.slice();
    state.useMine = true;
    applyStoreFilter();
  };
  document.getElementById('olderBtn').onclick = function () {
    state.scope = state.scope === 'older' ? 'active' : 'older';
    state.offset = 0;
    remember();
    paintStores();
    syncUrl(false);
    loadFeed(false);
  };

  window.addEventListener('popstate', function () {
    var next = new URLSearchParams(location.search);
    state.slug = next.get('p') || '';
    if (state.slug) openPost(state.slug, false);
    else closePost();
  });

  function showError(err) {
    document.getElementById('cards').innerHTML = '<p class="empty">' + esc(err.message || S.loadError) + '</p>';
  }

  var stored = savedFilters();
  api('/api/reel/meta').then(function (meta) {
    state.meta = meta;
    return api('/api/reel/viewer').then(function (viewer) {
      state.mine = viewer.stores || [];
      if (params.get('stores') || params.get('store')) {
        state.stores = (params.get('stores') || params.get('store')).split(',').filter(Boolean);
      } else if (stored && (Array.isArray(stored.stores) || stored.useMine === false)) {
        state.stores = stored.stores || [];
        state.useMine = Boolean(stored.useMine);
        state.program = state.program || stored.program || '';
        state.week = state.week || stored.week || '';
        if (stored.scope === 'older' && !params.get('scope')) state.scope = 'older';
      } else if (state.mine.length) {
        state.stores = state.mine.slice();
        state.useMine = true;
      }
      paintChips();
      paintStores();
      return loadFeed(false);
    });
  }).then(function () {
    if (state.slug) return openPost(state.slug, false);
    return null;
  }).catch(showError);
})();
