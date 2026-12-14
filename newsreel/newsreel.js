(function () {
  'use strict';

  var S = window.REEL_STRINGS;
  var PAGE = 20;
  var SCOPES = ['active', 'older'];
  var BASE = location.pathname.replace(/[^/]*$/, '');
  var params = new URLSearchParams(location.search);
  var PROGRAM_LABELS = { kompass: 'Kompass', cp: 'Central Pet' };
  var stampFormat = null;

  var state = {
    raw: params.get('q') || '',
    program: '',
    q: '',
    slug: params.get('p') || '',
    lang: 'en',
    loading: false,
    done: false,
    meta: { programs: [] },
    streams: { active: blankStream(), older: blankStream() },
  };

  function blankStream() {
    return { offset: 0, buffer: [], done: false, total: null };
  }

  // The filter build kept its choices in localStorage. Drop that key so a
  // phone that used it never opens on a filter nobody can see.
  function clearStoredFilters() {
    try {
      var drop = [];
      for (var i = 0; i < localStorage.length; i += 1) {
        var key = localStorage.key(i);
        if (key && /^reelfilters/i.test(key)) drop.push(key);
      }
      for (var j = 0; j < drop.length; j += 1) localStorage.removeItem(drop[j]);
    } catch (err) { /* private mode */ }
  }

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

  function programLabel(id) {
    var hit = (state.meta.programs || []).filter(function (row) { return row.id === id; })[0];
    if (hit && hit.label) return hit.label;
    return PROGRAM_LABELS[id] || id || '';
  }

  function weeksOf(post) {
    if (post.periodWeeks && post.periodWeeks.length) return post.periodWeeks;
    return post.periodWeek ? [post.periodWeek] : [];
  }

  function parseDate(value) {
    var stamp = Date.parse(String(value == null ? '' : value));
    return Number.isFinite(stamp) ? stamp : 0;
  }

  function activity(post) {
    return Math.max(
      parseDate(post.sentAt || post.createdAt),
      parseDate(post.updatedAt || post.contentUpdatedAt)
    );
  }

  // Full date and time in Pacific. Never a relative phrase.
  function pacificStamp(stamp) {
    if (!stamp) return '';
    if (!stampFormat) {
      stampFormat = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    }
    function partsOf(date) {
      var out = {};
      stampFormat.formatToParts(date).forEach(function (part) { out[part.type] = part.value; });
      return out;
    }
    var parts = partsOf(new Date(stamp));
    var now = partsOf(new Date());
    var year = parts.year === now.year ? '' : ' ' + parts.year;
    return parts.weekday + ' ' + parts.month + ' ' + parts.day + year
      + ', ' + parts.hour + ':' + parts.minute + ' ' + parts.dayPeriod;
  }

  // The later of posted and last updated, with its label.
  function stampLine(post) {
    var posted = parseDate(post.sentAt);
    var updated = parseDate(post.updatedAt);
    if (updated > posted) {
      return {
        text: S.updated + ' ' + pacificStamp(updated),
        posted: posted ? S.posted + ' ' + pacificStamp(posted) : '',
      };
    }
    if (posted) return { text: S.posted + ' ' + pacificStamp(posted), posted: '' };
    return { text: '', posted: '' };
  }


  // Search is the only narrowing. A program name typed on its own becomes the
  // program lookup the API already supports, so "kompass" and "central pet"
  // return that program's posts.
  function searchPlan(raw) {
    var text = String(raw == null ? '' : raw).trim();
    if (!text) return { program: '', q: '' };
    var cp = /\bcentral\s+pets?\b/i.test(text);
    var kompass = /\bkompass\b/i.test(text);
    if (cp === kompass) return { program: '', q: text };
    var rest = text
      .replace(/\bcentral\s+pets?\b/ig, ' ')
      .replace(/\bkompass\b/ig, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return { program: cp ? 'cp' : 'kompass', q: rest };
  }

  function feedUrl(scope) {
    var stream = state.streams[scope];
    var q = new URLSearchParams();
    q.set('scope', scope);
    q.set('limit', String(PAGE));
    q.set('offset', String(stream.offset));
    if (state.program) q.set('program', state.program);
    if (state.q) q.set('q', state.q);
    return '/api/reel/feed?' + q.toString();
  }

  function fetchStream(scope) {
    var stream = state.streams[scope];
    return api(feedUrl(scope)).then(function (data) {
      var rows = data.posts || [];
      stream.offset += rows.length;
      if (stream.total == null) stream.total = Number(data.total || 0);
      stream.buffer = stream.buffer.concat(rows);
      if (!rows.length || stream.offset >= stream.total) stream.done = true;
    });
  }

  function comesBefore(a, b) {
    if (state.q) {
      var ra = Number(a.textRank) || 0;
      var rb = Number(b.textRank) || 0;
      if (ra !== rb) return ra > rb;
    }
    return activity(a) > activity(b);
  }

  // One feed: active and expired are two pages of the same API, merged on
  // newest activity. Each page is fetched only as far as the merged order
  // needs it, so a reader never waits on the archive to see today's notices.
  function takeNext() {
    function step() {
      var ready = [];
      var waiting = '';
      SCOPES.forEach(function (scope) {
        var stream = state.streams[scope];
        if (stream.buffer.length) ready.push(scope);
        else if (!stream.done && !waiting) waiting = scope;
      });
      if (waiting) return fetchStream(waiting).then(step);
      if (!ready.length) return null;
      var pick = ready[0];
      ready.forEach(function (scope) {
        if (scope !== pick && comesBefore(state.streams[scope].buffer[0], state.streams[pick].buffer[0])) {
          pick = scope;
        }
      });
      return state.streams[pick].buffer.shift();
    }
    return Promise.resolve().then(step);
  }

  function setStatus(text) {
    var node = document.getElementById('feedStatus');
    if (node) node.textContent = text || '';
  }

  function loadMore() {
    if (state.loading || state.done) return Promise.resolve();
    state.loading = true;
    setStatus(S.loading);
    var added = [];
    function step(count) {
      if (count >= PAGE) return Promise.resolve();
      return takeNext().then(function (card) {
        if (!card) {
          state.done = true;
          return null;
        }
        added.push(card);
        return step(count + 1);
      });
    }
    return step(0).then(function () {
      state.loading = false;
      if (added.length) appendCards(added);
      paintEmpty();
      setStatus('');
      fill();
    }).catch(function (err) {
      state.loading = false;
      setStatus('');
      showError(err);
    });
  }

  function resetFeed() {
    state.streams = { active: blankStream(), older: blankStream() };
    state.done = false;
    document.getElementById('cards').innerHTML = '';
    setStatus('');
  }

  function fill() {
    if (state.loading || state.done) return;
    var sentinel = document.getElementById('sentinel');
    if (!sentinel) return;
    var box = sentinel.getBoundingClientRect();
    if (box.top < (window.innerHeight || 0) + 600) loadMore();
  }

  function paintEmpty() {
    var box = document.getElementById('cards');
    if (box.querySelector('.card')) return;
    box.innerHTML = '<p class="empty">' + esc(S.empty) + '</p>';
  }

  function badge(text, kind) {
    var node = document.createElement('span');
    node.className = kind ? 'badge ' + kind : 'badge';
    node.textContent = text;
    return node;
  }

  function cardNode(post) {
    var expired = post.status === 'expired';
    var updated = post.status === 'updated';
    var node = document.createElement('div');
    node.className = 'card' + (expired ? ' is-expired' : '');
    node.setAttribute('data-slug', post.slug || '');
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');

    if (updated || expired) {
      var badges = document.createElement('span');
      badges.className = 'badge-row';
      if (updated) badges.appendChild(badge(S.statusUpdated, ''));
      if (expired) badges.appendChild(badge(S.statusExpired, 'expired'));
      node.appendChild(badges);
    }

    var title = document.createElement('strong');
    title.textContent = post.title || post.subject || '';
    node.appendChild(title);

    var meta = document.createElement('span');
    meta.className = 'meta';
    var program = document.createElement('span');
    program.className = 'program';
    program.textContent = programLabel(post.program || post.reel);
    meta.appendChild(program);
    var weeks = weeksOf(post);
    if (weeks.length) meta.appendChild(document.createTextNode(' · ' + weeks.join(', ')));
    node.appendChild(meta);

    var stamp = stampLine(post);
    if (stamp.text) {
      var stampNode = document.createElement('span');
      stampNode.className = 'stamp';
      stampNode.textContent = stamp.text;
      node.appendChild(stampNode);
    }

    if (post.changeLine) {
      var change = document.createElement('span');
      change.className = 'meta';
      change.textContent = post.changeLine;
      node.appendChild(change);
    }

    var chips = document.createElement('div');
    chips.className = 'card-stores';
    var stores = (post.stores || []).map(String).filter(Boolean);
    if (stores.length) {
      stores.forEach(function (store) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'store-chip';
        chip.setAttribute('data-store', store);
        chip.textContent = store;
        chips.appendChild(chip);
      });
    } else {
      var all = document.createElement('span');
      all.className = 'meta';
      all.textContent = S.allStores;
      chips.appendChild(all);
    }
    node.appendChild(chips);

    if (post.matchWhere) {
      var where = document.createElement('span');
      where.className = 'where' + (post.previousMatch ? ' old' : '');
      where.textContent = post.matchWhere;
      node.appendChild(where);
    }
    if (post.snippet) {
      var snippet = document.createElement('span');
      snippet.className = 'snippet';
      snippet.innerHTML = post.snippet;
      node.appendChild(snippet);
    }
    return node;
  }

  function appendCards(rows) {
    var box = document.getElementById('cards');
    var empty = box.querySelector('.empty');
    if (empty) empty.remove();
    var frag = document.createDocumentFragment();
    rows.forEach(function (post) { frag.appendChild(cardNode(post)); });
    box.appendChild(frag);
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

  function renderPost(post) {
    var lang = state.lang === 'pt' && post.translations && post.translations.pt ? post.translations.pt : null;
    var title = lang && lang.title ? lang.title : post.title;
    var summary = lang && lang.summaryShort ? lang.summaryShort : (post.summaryShort || post.summary || '');
    var html = lang && lang.htmlBody ? lang.htmlBody : (post.html || '');
    var stamp = stampLine(post);
    var stores = (post.stores || []).map(function (store) {
      return '<button type="button" class="store-chip" data-store="' + esc(store) + '">' + esc(store) + '</button>';
    }).join('') || esc(S.allStores);
    var weeks = weeksOf(post).join(', ');
    var dates = [post.appliesFrom, post.appliesTo].map(function (value) {
      return value ? String(value).slice(0, 10) : '';
    }).filter(Boolean).join(' – ');
    var changes = (post.whatChanged || []).map(function (block, index) {
      var lines = (block.lines || []).map(function (line) { return '<li>' + esc(lineText(line)) + '</li>'; }).join('');
      var prev = (block.previous || []).map(function (item) {
        return '<li>' + esc(item.label) + ': ' + esc(item.value) + '</li>';
      }).join('');
      var L = labels();
      var at = pacificStamp(parseDate(block.at));
      var heading = (L ? L.updated : S.updated) + (at ? ' ' + at : '');
      var body = '<p><strong>' + esc(heading) + '</strong></p>'
        + '<h3>' + esc(L ? L.whatChanged : S.whatChanged) + '</h3><ul>' + lines + '</ul>'
        + '<h3>' + esc(L ? L.previous : S.previous) + '</h3><ul class="stale">' + prev + '</ul>';
      if (index === 0 || block.open) return '<section class="changed">' + body + '</section>';
      return '<details class="changed"><summary>' + esc(heading) + '</summary>' + body + '</details>';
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
      var at = pacificStamp(parseDate(rev.at));
      return '<details><summary>' + esc(word + (at ? ' ' + at : '')) + '</summary><div class="stale"><p>' + esc(rev.title) + '</p>' + (rev.html || '') + '</div></details>';
    }).join('');
    var langBtn = post.translations && post.translations.pt
      ? '<button type="button" id="langBtn" class="hit">' + esc(state.lang === 'pt' ? S.english : S.language) + '</button>'
      : '';
    document.getElementById('post').innerHTML = '<div class="post-inner">'
      + '<button type="button" id="back" class="hit">' + esc(S.back) + '</button> ' + langBtn
      + '<h2>' + esc(title) + '</h2>'
      + '<p class="kicker">' + esc(programLabel(post.program || post.reel)) + ' · ' + esc(statusLabel(post.status)) + '</p>'
      + (stamp.text ? '<p class="stamp">' + esc(stamp.text) + '</p>' : '')
      + (stamp.posted ? '<p class="posted-under">' + esc(stamp.posted) + '</p>' : '')
      + '<div>' + stores + '</div>'
      + '<p class="meta">' + esc([weeks, dates].filter(Boolean).join(' · ')) + '</p>'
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
    document.querySelector('.app').classList.add('is-post');
    var back = document.getElementById('back');
    if (back) back.onclick = closePost;
    var langButton = document.getElementById('langBtn');
    if (langButton) langButton.onclick = function () {
      state.lang = state.lang === 'pt' ? 'en' : 'pt';
      renderPost(post);
    };
  }


  function openPost(slug, push) {
    if (!slug) return Promise.resolve();
    state.slug = slug;
    state.lang = 'en';
    return api('/api/reel/post/' + encodeURIComponent(slug)).then(function (data) {
      renderPost(data.post || {});
      syncUrl(push);
    }).catch(function (err) {
      state.slug = '';
      document.getElementById('post').hidden = true;
      document.querySelector('.app').classList.remove('is-post');
      showError(err);
    });
  }

  function closePost() {
    state.slug = '';
    var post = document.getElementById('post');
    post.hidden = true;
    post.innerHTML = '';
    document.querySelector('.app').classList.remove('is-post');
    syncUrl(false);
  }

  // Only the search text and the open post are in the address. Old links that
  // carry reel, store, or week land on the same full feed.
  function syncUrl(push) {
    var q = new URLSearchParams();
    if (state.raw) q.set('q', state.raw);
    if (state.slug) q.set('p', state.slug);
    var url = BASE + (q.toString() ? '?' + q.toString() : '');
    var entry = { slug: state.slug };
    if (push) history.pushState(entry, '', url);
    else history.replaceState(entry, '', url);
  }

  var applied = '';

  function applyQuery(raw) {
    var text = String(raw == null ? '' : raw);
    var plan = searchPlan(text);
    state.raw = text.trim();
    document.getElementById('clearQ').hidden = !state.raw;
    var sig = plan.program + '\u0000' + plan.q;
    if (sig === applied) {
      syncUrl(false);
      return Promise.resolve();
    }
    applied = sig;
    state.program = plan.program;
    state.q = plan.q;
    resetFeed();
    syncUrl(false);
    return loadMore();
  }

  function runStoreSearch(store) {
    var value = String(store == null ? '' : store).trim();
    if (!value) return Promise.resolve();
    closePost();
    document.getElementById('q').value = value;
    return applyQuery(value);
  }

  function showError(err) {
    var box = document.getElementById('cards');
    box.innerHTML = '<p class="empty">' + esc(err && err.message ? err.message : S.loadError) + '</p>';
  }

  document.getElementById('cards').addEventListener('click', function (event) {
    var chip = event.target.closest('[data-store]');
    if (chip) {
      runStoreSearch(chip.getAttribute('data-store'));
      return;
    }
    var card = event.target.closest('[data-slug]');
    if (!card) return;
    openPost(card.getAttribute('data-slug'), true);
  });

  document.getElementById('cards').addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target.closest('[data-store]')) return;
    var card = event.target.closest('[data-slug]');
    if (!card) return;
    event.preventDefault();
    openPost(card.getAttribute('data-slug'), true);
  });

  document.getElementById('post').addEventListener('click', function (event) {
    var chip = event.target.closest('[data-store]');
    if (chip && chip.classList.contains('store-chip')) {
      runStoreSearch(chip.getAttribute('data-store'));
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


  var searchTimer = 0;
  document.getElementById('q').addEventListener('input', function () {
    clearTimeout(searchTimer);
    var value = document.getElementById('q').value;
    searchTimer = setTimeout(function () { applyQuery(value); }, 300);
  });
  document.getElementById('q').addEventListener('search', function () {
    clearTimeout(searchTimer);
    applyQuery(document.getElementById('q').value);
  });
  document.getElementById('searchForm').addEventListener('submit', function (event) {
    event.preventDefault();
    clearTimeout(searchTimer);
    applyQuery(document.getElementById('q').value);
  });
  document.getElementById('clearQ').onclick = function () {
    clearTimeout(searchTimer);
    document.getElementById('q').value = '';
    applyQuery('').then(function () {
      document.getElementById('q').focus();
    });
  };

  window.addEventListener('popstate', function () {
    var next = new URLSearchParams(location.search);
    var input = document.getElementById('q');
    input.value = next.get('q') || '';
    var plan = searchPlan(input.value);
    if (plan.program !== state.program || plan.q !== state.q) applyQuery(input.value);
    else {
      state.raw = input.value.trim();
      document.getElementById('clearQ').hidden = !state.raw;
    }
    var slug = next.get('p') || '';
    if (slug) openPost(slug, false);
    else if (state.slug) closePost();
    else syncUrl(false);
  });

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) loadMore();
    }, { rootMargin: '600px 0px' });
    observer.observe(document.getElementById('sentinel'));
  } else {
    window.addEventListener('scroll', fill);
    window.addEventListener('resize', fill);
  }

  document.getElementById('pageTitle').textContent = S.title;
  document.getElementById('q').placeholder = S.searchPlaceholder;
  document.getElementById('q').setAttribute('aria-label', S.search);
  document.getElementById('clearQ').textContent = S.clear;
  document.getElementById('zoomClose').textContent = S.close;
  clearStoredFilters();

  var initialQ = params.get('q') || '';
  document.getElementById('q').value = initialQ;

  api('/api/reel/meta').then(function (meta) {
    state.meta = meta || {};
  }).catch(function () {
    state.meta = { programs: [] };
  }).then(function () {
    return applyQuery(initialQ);
  }).then(function () {
    syncUrl(false);
    if (state.slug) return openPost(state.slug, false);
    return null;
  }).catch(showError);
})();

