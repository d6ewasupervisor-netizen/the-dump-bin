(function () {
  'use strict';

  var S = window.REEL_STRINGS;
  var PAGE = 20;
  var SCOPES = ['active', 'older'];
  var BASE = location.pathname.replace(/[^/]*$/, '');
  var params = new URLSearchParams(location.search);
  var PROGRAM_LABELS = { kompass: 'Kompass', cp: 'Central Pet' };
  var TAB_KEY = 'reelTab';
  var SEEN_KEY = 'reelSeen';
  var stampFormat = null;

  var state = {
    reel: 'kompass',
    raw: params.get('q') || '',
    slug: params.get('p') || '',
    lang: 'en',
    meta: { programs: [] },
    dots: { kompass: false, cp: false },
    feeds: { kompass: blankFeed(), cp: blankFeed() },
  };

  function blankStream() {
    return { offset: 0, buffer: [], done: false, total: null };
  }

  function blankFeed() {
    return {
      gen: 0,
      streams: { active: blankStream(), older: blankStream() },
      loading: false,
      done: false,
      q: '',
      cards: 0,
      scroll: { win: 0, box: 0 },
      loaded: false,
    };
  }

  function asReel(id) {
    return id === 'cp' ? 'cp' : 'kompass';
  }

  function otherReel() {
    return state.reel === 'kompass' ? 'cp' : 'kompass';
  }

  function readSeen() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); } catch (err) { return {}; }
  }

  function writeSeen(map) {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(map)); } catch (err) { /* private mode */ }
  }

  function markSeen(reel) {
    var map = readSeen();
    map[reel] = new Date().toISOString();
    writeSeen(map);
  }

  function storedReel() {
    try {
      var value = localStorage.getItem(TAB_KEY);
      return value === 'cp' || value === 'kompass' ? value : '';
    } catch (err) { return ''; }
  }

  function storeReel(reel) {
    try { localStorage.setItem(TAB_KEY, reel); } catch (err) { /* private mode */ }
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

  function cardsBox(reel) {
    return document.getElementById('cards-' + reel);
  }

  function feedUrl(reel, scope, offset, q, limit) {
    var url = new URLSearchParams();
    url.set('program', reel);
    url.set('scope', scope);
    url.set('limit', String(limit || PAGE));
    url.set('offset', String(offset || 0));
    if (q) url.set('q', q);
    return '/api/reel/feed?' + url.toString();
  }

  function fetchStream(reel, scope) {
    var feed = state.feeds[reel];
    var gen = feed.gen;
    var stream = feed.streams[scope];
    return api(feedUrl(reel, scope, stream.offset, feed.q)).then(function (data) {
      if (feed.gen !== gen) return;
      var rows = data.posts || [];
      stream.offset += rows.length;
      if (stream.total == null) stream.total = Number(data.total || 0);
      stream.buffer = stream.buffer.concat(rows);
      if (!rows.length || stream.offset >= stream.total) stream.done = true;
    });
  }

  function comesBefore(q, a, b) {
    if (q) {
      var ra = Number(a.textRank) || 0;
      var rb = Number(b.textRank) || 0;
      if (ra !== rb) return ra > rb;
    }
    return activity(a) > activity(b);
  }

  // Each reel is two pages of the same API (active and expired), merged on
  // newest activity. A page is fetched only as far as the merged order needs.
  function takeNext(reel) {
    var feed = state.feeds[reel];
    function step() {
      var ready = [];
      var waiting = '';
      SCOPES.forEach(function (scope) {
        var stream = feed.streams[scope];
        if (stream.buffer.length) ready.push(scope);
        else if (!stream.done && !waiting) waiting = scope;
      });
      if (waiting) return fetchStream(reel, waiting).then(step);
      if (!ready.length) return null;
      var pick = ready[0];
      ready.forEach(function (scope) {
        if (scope !== pick && comesBefore(feed.q, feed.streams[scope].buffer[0], feed.streams[pick].buffer[0])) {
          pick = scope;
        }
      });
      return feed.streams[pick].buffer.shift();
    }
    return Promise.resolve().then(step);
  }

  function setStatus(reel, text) {
    var node = document.getElementById('status-' + reel);
    if (node) node.textContent = text || '';
  }

  function loadMore(reel) {
    var feed = state.feeds[reel];
    if (feed.loading || feed.done) return Promise.resolve();
    var gen = feed.gen;
    feed.loading = true;
    setStatus(reel, S.loading);
    var added = [];
    function step(count) {
      if (count >= PAGE) return Promise.resolve();
      return takeNext(reel).then(function (card) {
        if (feed.gen !== gen) return null;
        if (!card) {
          feed.done = true;
          return null;
        }
        added.push(card);
        return step(count + 1);
      });
    }
    return step(0).then(function () {
      if (feed.gen !== gen) return;
      feed.loading = false;
      if (added.length) appendCards(reel, added);
      feed.loaded = true;
      paintEmpty(reel);
      setStatus(reel, '');
      fill(reel);
    }).catch(function (err) {
      if (feed.gen !== gen) return;
      feed.loading = false;
      setStatus(reel, '');
      showError(reel, err);
    });
  }

  function resetFeed(reel) {
    var feed = state.feeds[reel];
    feed.gen += 1;
    feed.streams = { active: blankStream(), older: blankStream() };
    feed.loading = false;
    feed.done = false;
    feed.cards = 0;
    feed.loaded = false;
    var box = cardsBox(reel);
    if (box) box.innerHTML = '';
    setStatus(reel, '');
  }

  function fill(reel) {
    if (reel !== state.reel) return;
    var feed = state.feeds[reel];
    if (feed.loading || feed.done) return;
    var sentinel = document.getElementById('sentinel-' + reel);
    if (!sentinel) return;
    var box = sentinel.getBoundingClientRect();
    if (box.top < (window.innerHeight || 0) + 600) loadMore(reel);
  }

  function paintEmpty(reel) {
    var box = cardsBox(reel);
    if (!box) return;
    if (box.querySelector('.card')) return;
    box.innerHTML = '<p class="empty">' + esc(S.empty) + '</p>';
  }


  function badge(text, kind) {
    var node = document.createElement('span');
    node.className = kind ? 'badge ' + kind : 'badge';
    node.textContent = text;
    return node;
  }

  // Inside a reel the program is the tab, so the card does not repeat it.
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

    var weeks = weeksOf(post);
    if (weeks.length) {
      var meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = weeks.join(', ');
      node.appendChild(meta);
    }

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

  function appendCards(reel, rows) {
    var box = cardsBox(reel);
    if (!box) return;
    var empty = box.querySelector('.empty');
    if (empty) empty.remove();
    var frag = document.createDocumentFragment();
    rows.forEach(function (post) { frag.appendChild(cardNode(post)); });
    box.appendChild(frag);
    state.feeds[reel].cards += rows.length;
  }

  function showError(reel, err) {
    var box = cardsBox(reel);
    if (!box) return;
    box.innerHTML = '<p class="empty">' + esc(err && err.message ? err.message : S.loadError) + '</p>';
  }



  function paintTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
      var reel = asReel(tab.getAttribute('data-reel'));
      var on = reel === state.reel;
      tab.classList.toggle('is-on', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.setAttribute('tabindex', on ? '0' : '-1');
      var dot = tab.querySelector('.dot');
      if (dot) dot.hidden = on || !state.dots[reel];
    });
    ['kompass', 'cp'].forEach(function (reel) {
      var feed = document.getElementById('feed-' + reel);
      if (feed) feed.hidden = reel !== state.reel;
    });
  }

  function paintTabLabels() {
    (state.meta.programs || []).forEach(function (row) {
      var label = document.querySelector('.tab[data-reel="' + row.id + '"] .tab-label');
      if (label && row.label) label.textContent = row.label;
    });
  }

  function captureScroll() {
    if (!document.getElementById('post').hidden) return;
    var feed = state.feeds[state.reel];
    if (!feed) return;
    var box = cardsBox(state.reel);
    feed.scroll = { win: window.scrollY || 0, box: box ? box.scrollTop : 0 };
  }

  function restoreScroll() {
    var feed = state.feeds[state.reel];
    var scroll = (feed && feed.scroll) || { win: 0, box: 0 };
    window.scrollTo(0, scroll.win || 0);
    var box = cardsBox(state.reel);
    if (box) box.scrollTop = scroll.box || 0;
  }

  // The reel is always in the address so a link and the back button land on
  // the same reel. The open post is the only other parameter with text in it.
  function syncUrl(push) {
    var q = new URLSearchParams();
    q.set('reel', state.reel);
    if (state.raw) q.set('q', state.raw);
    if (state.slug) q.set('p', state.slug);
    var entry = { reel: state.reel, q: state.raw, slug: state.slug };
    var url = BASE + '?' + q.toString();
    if (push) history.pushState(entry, '', url);
    else history.replaceState(entry, '', url);
  }

  function ensureQuery(reel) {
    var feed = state.feeds[reel];
    if (feed.q !== state.raw) {
      feed.q = state.raw;
      resetFeed(reel);
    }
  }

  function setReel(reel, opts) {
    var options = opts || {};
    var next = asReel(reel);
    if (next === state.reel) {
      if (options.mark !== false) markSeen(next);
      paintTabs();
      if (options.sync !== false) syncUrl(Boolean(options.push));
      return paintOther();
    }
    captureScroll();
    state.reel = next;
    storeReel(next);
    if (options.mark !== false) markSeen(next);
    ensureQuery(next);
    paintTabs();
    var feed = state.feeds[next];
    var job = (feed.loaded || feed.loading) ? Promise.resolve() : loadMore(next);
    checkDot();
    if (options.sync !== false) syncUrl(Boolean(options.push));
    return job.then(function () {
      restoreScroll();
      return paintOther();
    });
  }

  function otherCount(q) {
    var other = otherReel();
    return Promise.all(SCOPES.map(function (scope) {
      return api(feedUrl(other, scope, 0, q, 1)).then(function (data) {
        return Number(data.total || 0);
      }).catch(function () { return 0; });
    })).then(function (values) {
      return (values[0] || 0) + (values[1] || 0);
    });
  }

  // One line above the results when the other reel also has matches.
  function paintOther() {
    var node = document.getElementById('otherReel');
    if (!node) return Promise.resolve();
    var feed = state.feeds[state.reel];
    var q = feed ? feed.q : '';
    if (!q) {
      node.hidden = true;
      node.textContent = '';
      node.removeAttribute('data-reel');
      return Promise.resolve();
    }
    var reelAtAsk = state.reel;
    var genAtAsk = feed.gen;
    return otherCount(q).then(function (count) {
      if (state.reel !== reelAtAsk || state.feeds[reelAtAsk].gen !== genAtAsk) return;
      if (!count) {
        node.hidden = true;
        node.textContent = '';
        node.removeAttribute('data-reel');
        return;
      }
      var other = otherReel();
      node.hidden = false;
      node.setAttribute('data-reel', other);
      node.textContent = S.moreIn.replace('{n}', String(count)).replace('{reel}', programLabel(other));
    }).catch(function () { /* leave the line as it is */ });
  }

  function newestActivity(reel) {
    return Promise.all(SCOPES.map(function (scope) {
      return api(feedUrl(reel, scope, 0, '', 1)).then(function (data) {
        var row = (data.posts || [])[0];
        return row ? activity(row) : 0;
      }).catch(function () { return 0; });
    })).then(function (values) {
      return Math.max(values[0] || 0, values[1] || 0);
    });
  }

  // A dot on the other tab when that reel has a post or update newer than the
  // last time this device looked at it.
  function checkDot() {
    var other = otherReel();
    var seen = readSeen();
    var seenAt = Date.parse(seen[other] || '');
    return newestActivity(other).then(function (newest) {
      if (!Number.isFinite(seenAt)) {
        seen[other] = new Date(Math.max(Date.now(), newest)).toISOString();
        writeSeen(seen);
        state.dots[other] = false;
      } else {
        state.dots[other] = newest > seenAt;
      }
      paintTabs();
    }).catch(function () { /* leave the dot as it is */ });
  }

  function applySearch(raw) {
    var text = String(raw == null ? '' : raw);
    state.raw = text.trim();
    document.getElementById('clearQ').hidden = !state.raw;
    var feed = state.feeds[state.reel];
    if (feed.q === state.raw && feed.loaded) {
      syncUrl(false);
      return paintOther();
    }
    feed.q = state.raw;
    resetFeed(state.reel);
    syncUrl(false);
    return loadMore(state.reel).then(function () {
      return paintOther();
    });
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



  function openPost(slug, push, opts) {
    if (!slug) return Promise.resolve();
    var options = opts || {};
    captureScroll();
    state.slug = slug;
    state.lang = 'en';
    return api('/api/reel/post/' + encodeURIComponent(slug)).then(function (data) {
      var post = data.post || {};
      var reel = asReel(post.program || post.reel || state.reel);
      if (reel !== state.reel) {
        state.reel = reel;
        storeReel(reel);
        markSeen(reel);
        ensureQuery(reel);
        paintTabs();
        var feed = state.feeds[reel];
        if (!feed.loaded && !feed.loading) loadMore(reel);
        checkDot();
      }
      renderPost(post);
      if (options.skipSync !== true) syncUrl(push);
    }).catch(function (err) {
      state.slug = '';
      hidePost();
      showError(state.reel, err);
    });
  }

  function hidePost() {
    var post = document.getElementById('post');
    post.hidden = true;
    post.innerHTML = '';
    document.querySelector('.app').classList.remove('is-post');
  }

  // Closing a post puts the reader back on that post's reel.
  function closePost() {
    state.slug = '';
    hidePost();
    syncUrl(false);
    restoreScroll();
  }

  function runStoreSearch(store) {
    var value = String(store == null ? '' : store).trim();
    if (!value) return Promise.resolve();
    closePost();
    document.getElementById('q').value = value;
    return applySearch(value);
  }

  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (tab) {
    tab.addEventListener('click', function () {
      setReel(tab.getAttribute('data-reel'), { push: true });
    });
  });

  document.getElementById('otherReel').addEventListener('click', function (event) {
    var reel = event.currentTarget.getAttribute('data-reel');
    if (reel) setReel(reel, { push: true });
  });

  document.querySelector('.list-col').addEventListener('click', function (event) {
    if (event.target.closest('#otherReel')) return;
    var chip = event.target.closest('[data-store]');
    if (chip) {
      runStoreSearch(chip.getAttribute('data-store'));
      return;
    }
    var card = event.target.closest('[data-slug]');
    if (!card) return;
    openPost(card.getAttribute('data-slug'), true);
  });

  document.querySelector('.list-col').addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.target.closest('[data-store]') || event.target.closest('#otherReel')) return;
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
    searchTimer = setTimeout(function () { applySearch(value); }, 300);
  });
  document.getElementById('q').addEventListener('search', function () {
    clearTimeout(searchTimer);
    applySearch(document.getElementById('q').value);
  });
  document.getElementById('searchForm').addEventListener('submit', function (event) {
    event.preventDefault();
    clearTimeout(searchTimer);
    applySearch(document.getElementById('q').value);
  });
  document.getElementById('clearQ').onclick = function () {
    clearTimeout(searchTimer);
    document.getElementById('q').value = '';
    applySearch('').then(function () {
      document.getElementById('q').focus();
    });
  };

  window.addEventListener('popstate', function () {
    var next = new URLSearchParams(location.search);
    var reel = next.get('reel');
    var slug = next.get('p') || '';
    var input = document.getElementById('q');
    input.value = next.get('q') || '';
    state.raw = input.value.trim();
    document.getElementById('clearQ').hidden = !state.raw;
    var jobs = [];
    if ((reel === 'kompass' || reel === 'cp') && reel !== state.reel) {
      captureScroll();
      state.reel = reel;
      storeReel(reel);
      markSeen(reel);
      ensureQuery(reel);
      paintTabs();
      var feed = state.feeds[reel];
      if (!feed.loaded && !feed.loading) jobs.push(loadMore(reel));
    }
    state.slug = slug;
    if (slug) {
      jobs.push(openPost(slug, false, { skipSync: true }));
    } else {
      hidePost();
      restoreScroll();
      jobs.push(paintOther());
    }
    Promise.all(jobs).then(function () {
      checkDot();
    });
  });

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        loadMore(entry.target.id.replace('sentinel-', ''));
      });
    }, { rootMargin: '600px 0px' });
    ['kompass', 'cp'].forEach(function (reel) {
      var sentinel = document.getElementById('sentinel-' + reel);
      if (sentinel) observer.observe(sentinel);
    });
  } else {
    window.addEventListener('scroll', function () { fill(state.reel); });
    window.addEventListener('resize', function () { fill(state.reel); });
  }

  document.getElementById('pageTitle').textContent = S.title;
  document.getElementById('q').placeholder = S.searchPlaceholder;
  document.getElementById('q').setAttribute('aria-label', S.search);
  document.getElementById('clearQ').textContent = S.clear;
  document.getElementById('zoomClose').textContent = S.close;
  clearStoredFilters();

  var initialQ = params.get('q') || '';
  document.getElementById('q').value = initialQ;
  state.raw = initialQ.trim();
  document.getElementById('clearQ').hidden = !state.raw;

  var urlReel = params.get('reel');
  var startReel = urlReel === 'kompass' || urlReel === 'cp' ? urlReel : (storedReel() || 'kompass');
  state.reel = asReel(startReel);
  storeReel(state.reel);
  ensureQuery(state.reel);
  paintTabs();
  markSeen(state.reel);

  api('/api/reel/meta').then(function (meta) {
    state.meta = meta || {};
    paintTabLabels();
  }).catch(function () {
    state.meta = { programs: [] };
  }).then(function () {
    return loadMore(state.reel);
  }).then(function () {
    syncUrl(false);
    paintOther();
    checkDot();
    if (state.slug) return openPost(state.slug, false);
    return null;
  }).catch(function (err) {
    showError(state.reel, err);
  });
})();

