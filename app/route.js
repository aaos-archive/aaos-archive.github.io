
(function () {
  'use strict';
  var A = window.AAOS, U = A.util, esc = U.esc, safeUrl = U.safeUrl;
  var routes = (A.data && A.data.routes) || [];
  var byId = {}; routes.forEach(function (r) { byId[r.id] = r; });
  A.routeIds = routes.map(function (r) { return r.id; });
  A.hasRoute = function (id) { return !!byId[id]; };

  function byWho(w) { return w === 'aaos' ? 'aaos 운영자' : w; }
  A.routeLabel = function (id) { return byId[id] ? byId[id].label : ''; };
  function chip(c) { return c ? '<span class="chip ' + esc(c) + '" title="확신도 ' + esc(c) + '">' + esc(c) + '</span>' : ''; }
  function tag(kind) {
    if (kind === 'aaos') return '';
    if (kind === 'interp') return '<span class="tag int">해석</span>';
    if (kind === 'status') return '<span class="tag inq" title="기관에 문의한 상태입니다. 아직 확인된 사실이 아닙니다">문의 중</span>';
    return '<span class="tag fact">사실</span>';
  }
  function ext(u, text) { return '<a href="' + safeUrl(u) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '</a>'; }
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return '출처'; } }
  function srcNums(list) { return (list || []).map(function (n) { return '<button type="button" class="srcn" data-srcjump="' + esc(n) + '" aria-label="출처 ' + esc(n) + '번으로 이동">[' + esc(n) + ']</button>'; }).join(''); }
  function refLinks(refs) {
    var seen = {}, out = [];
    (refs || []).forEach(function (r) { if (!r.source || seen[r.source]) return; seen[r.source] = 1; out.push(ext(r.source, '출처 ↗ ' + (r.source_label || hostOf(r.source)))); });
    return out.join(' · ');
  }
  function sentHtml(s, withNums) {
    if (s.kind === 'aaos') return aaosItem(s);
    var h = '<p class="ps ' + esc(s.kind) + (s.sub ? ' sub' : '') + '" data-kind="' + esc(s.kind) + '">' + tag(s.kind) + chip(s.conf) + esc(s.text);
    if (s.kind === 'interp' && s.said_by) h += ' <span class="note">· 말한 이: ' + esc(byWho(s.said_by)) + '</span>';
    if (withNums && s.src && s.src.length) h += ' ' + srcNums(s.src);
    var rl = refLinks(s.refs); if (rl) h += ' <span class="note rl">' + rl + '</span>';
    return h + '</p>';
  }

  function aaosItem(s) { return '<li class="ai' + (s.sub ? ' sub' : '') + '">' + (s.label ? '<b>' + esc(s.label) + ':</b> ' : '') + esc(s.text) + '</li>'; }
  function aaosBox(title, items, id, withGroups) {
    var body = '', last, open = false;
    items.forEach(function (s) {
      var g = s.group || '';
      if (!open || g !== last) { if (open) body += '</ul>'; if (g) body += '<div class="ag">' + esc(g) + '</div>'; body += '<ul>'; open = true; last = g; }
      body += aaosItem(s);
    });
    if (open) body += '</ul>';
    return '<aside class="aaosbox"' + (id ? ' id="' + id + '"' : '') + ' aria-label="aaos의 정리"><h3>' + esc(title) + '</h3><p class="cap">출처가 아니라 aaos 운영자의 정리입니다.</p>' + body + '</aside>';
  }

  A.profileBox = function (n) {
    var p = n && n.profile; if (!p || !p.sentences || !p.sentences.length) return '';
    var h = '<section class="profile" aria-label="소개"><h3>소개 <span class="note"> aaos 운영자 · 확인 ' + esc(p.checked || '') + '</span></h3>';
    if (p.headline) h += '<div class="phead">' + esc(p.headline) + '</div>';
    h += p.sentences.map(function (s) { return sentHtml(s, false); }).join('');
    if (p.footnote) h += '<p class="note fn">' + esc(p.footnote) + '</p>';
    if (p.more && p.more.length) {
      h += '<div class="pmore"><b>더 읽기</b> ' + p.more.map(function (m) {
        if (m.route && byId[m.route]) return '<button type="button" class="linkbtn" data-rt="' + esc(m.route) + '">' + esc(m.label) + ' →</button>';
        if (m.url) return ext(m.url, m.label + ' ↗');
        return '<span>' + esc(m.label) + '</span>';
      }).join(' · ') + '</div>';
    }
    return h + '</section>';
  };

  function dist(r) {
    var d = { A: 0, B: 0, C: 0 };
    r.people.forEach(function (p) { p.basis.forEach(function (b) { (b.conf_text || b.conf || '').split(/[^ABC]/).forEach(function (c) { if (d[c] != null) d[c]++; }); }); });
    return d;
  }
  function peopleCount(r) {
    var seen = {};
    r.people.forEach(function (p) { p.names.forEach(function (x) { var nd = A.model.byId[x.id]; if (nd && (nd.kind === 'person' || nd.kind === 'stub')) seen[x.id] = 1; }); });
    return Object.keys(seen).length;
  }

  function cardsHtml(brief) {
    return routes.map(function (r) {
      var d = dist(r);
      return '<button type="button" class="route-card rtcard" data-rt="' + esc(r.id) + '"><b>' + esc(r.label) + ' · ' + esc(r.title) + '</b>' +
        '<span>' + esc(r.period) + ' · 인물 ' + peopleCount(r) + '명' + (brief ? '' : ' · 근거 등급 A ' + d.A + ' · B ' + d.B + ' · C ' + d.C) + '</span></button>';
    }).join('');
  }
  A.routeCardsHtml = function () { return routes.length ? '<div class="routes learn">' + cardsHtml(true) + '</div>' : ''; };
  function listHtml() {
    return '<div class="pg pg-route"><h2 tabindex="-1">학습 경로</h2>' +
      '<p class="lead">한 줄기의 수업 계보를 순서대로 따라가는 읽기 경로입니다. 문장마다 <span class="tag fact">사실</span>(실선) 또는 <span class="tag int">해석</span>(점선) 표지와 출처가 붙고, 확신도 A·B·C를 함께 적습니다. 근거 등급 수는 인물 순서 표의 근거 항목 수입니다.</p>' +
      '<div class="routes">' + cardsHtml(false) + '</div></div>';
  }

  function sec(id, title, body) { return '<section class="rtsec" id="' + id + '"><h3>' + title + '</h3>' + body + '</section>'; }

  var LK = null, lkSeen = {}, lkSur = {}, lkRe = null, lkFull = {};
  function linkStart(r) {
    lkSeen = {}; lkSur = {}; lkFull = {}; var cnt = {};
    (A.model.nodes || []).forEach(function (n) { if (n.kind === 'person' && n.name) lkFull[n.name] = n.id; });
    r.people.forEach(function (p) { p.names.forEach(function (x) { var n = A.model.byId[x.id]; if (!n || n.kind !== 'person') return; var s = A.nameSplit(n.name).sur; if (cnt[s] && lkSur[s] !== n.id) lkSur[s] = ''; else { cnt[s] = 1; lkSur[s] = n.id; } }); });
    var keys = Object.keys(lkFull).concat(Object.keys(lkSur).filter(function (s) { return lkSur[s]; })).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return k.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&'); });
    lkRe = new RegExp(keys.join('|'), 'g');
  }
  function linkNames(text) {
    text = String(text == null ? '' : text); if (!lkRe) return esc(text);
    var out = '', last = 0, LAT = /[A-Za-z\u00C0-\u024F]/, m; lkRe.lastIndex = 0;
    while ((m = lkRe.exec(text))) {
      var i = m.index, k = m[0], j = i + k.length, full = lkFull[k], id = full || lkSur[k];
      if (LAT.test(text.charAt(i - 1)) || LAT.test(text.charAt(j)) || /[-’']/.test(text.charAt(i - 1))) { lkRe.lastIndex = i + 1; continue; }
      if (!full && (/[A-Z\u00C0-\u00DE][A-Za-z.\u00C0-\u024F]*[ -]$/.test(text.slice(0, i)) || /^[ -][A-Z\u00C0-\u00DE]/.test(text.slice(j)))) continue;
      var n = A.model.byId[id], ko = full && !lkSeen[id] && n.name_ko && text.charAt(j) !== '(' ? '(' + esc(n.name_ko) + ')' : ''; if (full) lkSeen[id] = 1;
      out += esc(text.slice(last, i)) + '<a class="name" tabindex="0" role="button" data-sel="person:' + esc(id) + '">' + esc(k) + '</a>' + ko; last = j;
    }
    return out + esc(text.slice(last));
  }
  function overviewHtml(r) {
    linkStart(r);
    var ev = !!A.state.ev;
    var tog = '<button type="button" class="evtog" data-evtog aria-pressed="' + ev + '">근거 보기</button>';
    var body = (r.overview || []).map(function (pp) {
      var nums = {}; pp.sentences.forEach(function (s) { (s.src || []).forEach(function (n) { nums[n] = 1; }); });
      var list = Object.keys(nums).map(Number).sort(function (a, b) { return a - b; });
      if (ev) return '<div class="ovp ev">' + pp.sentences.map(function (s) { return sentHtml(s, true); }).join('') + '</div>';
      var segs = [], cur = null;
      pp.sentences.forEach(function (s) { var t = s.sub ? 'ul' : 'p'; if (!cur || cur.t !== t) { cur = { t: t, items: [] }; segs.push(cur); } cur.items.push(s.text); });
      var nums = list.length ? ' ' + srcNums(list) : '';
      return '<div class="ovp">' + segs.map(function (g, i) { var last = i === segs.length - 1; if (g.t === 'ul') return '<ul class="prosel">' + g.items.map(function (x) { return '<li>' + linkNames(x) + '</li>'; }).join('') + '</ul>' + (last ? '<p class="prose">' + nums + '</p>' : ''); return '<p class="prose">' + g.items.map(linkNames).join(' ') + (last ? nums : '') + '</p>'; }).join('') + '</div>';
    }).join('');
    return '<div class="evbar">' + tog + '<span class="note">문장마다 사실·해석 표지와 확신도를 봅니다.</span></div>' + body;
  }
  function peopleHtml(r) {
    return '<ol class="rtpeople">' + r.people.map(function (p) {
      var names = p.names.map(function (x) {
        var nd = A.model.byId[x.id], kind = nd ? (nd.kind === 'stub' ? 'person' : nd.kind) : null;
        return kind ? '<a class="name" tabindex="0" role="button" data-sel="' + kind + ':' + esc(x.id) + '">' + esc(x.name) + '</a>' : '<b>' + esc(x.name) + '</b>';
      }).join(' · ');
      var basis = p.basis.map(function (b) {
        return '<span class="rtb">' + (b.label ? esc(b.label) + ' ' : '') + chip(b.conf) + (b.conf_text ? '<span class="note">(' + esc(b.conf_text) + ')</span>' : '') + srcNums(b.src) + '</span>';
      }).join(' ');
      return '<li><div class="rtn">' + esc(p.n) + '</div><div class="rtbody"><div class="rtnames">' + names + '</div><div class="rtplace">' + esc(p.place) + '</div><div class="rtbasis"><span class="note">근거</span> ' + basis + '</div></div></li>';
    }).join('') + '</ol>';
  }
  function detailsHtml(r) {
    return r.details.map(function (d) { return '<div class="rtgrp"><h4>' + esc(d.heading) + '</h4>' + d.sentences.map(function (s) { return sentHtml(s, true); }).join('') + '</div>'; }).join('');
  }
  function worksHtml(r) {
    return '<ul class="rtworks">' + r.works.map(function (w) {
      return '<li><button type="button" class="linkbtn" data-rtmap="' + esc(w.work) + '">' + esc(w.title) + ' → 지도</button> ' + chip(w.conf) + '<span class="note">' + esc(w.who) + '</span>' + (w.memo ? sentHtml(w.memo, false) : '') + '</li>';
    }).join('') + '</ul>';
  }

  function gapsHtml(r) { return aaosBox('aaos의 정리', r.gaps, 'rt-gapbox', true); }
  function sourcesHtml(r) {
    return '<ol class="rtsrc">' + r.sources.map(function (s) {
      var h = '<li id="rtsrc-' + esc(s.n) + '" data-n="' + esc(s.n) + '"><span class="srcnum">' + esc(s.n) + '</span> ' + esc(s.label) + (s.url ? ' ' + ext(s.url, '링크 ↗') : '') + (s.alt_url ? ' · ' + ext(s.alt_url, (s.alt_label || '다른 링크') + ' ↗') : '');
      if (s.quote) h += '<div class="q">“' + esc(s.quote) + '”<br><span class="note">' + esc(s.quote_label || '') + (s.quote_url ? ' ' + ext(s.quote_url, '링크 ↗') : '') + '</span></div>';
      return h + '</li>';
    }).join('') + '</ol>';
  }
  function routeHtml(r) {
    return '<div class="pg pg-route"><p class="note"><button type="button" class="linkbtn" data-rtlist>← 학습 경로 모두 보기</button>' + (A.permalinks && A.permalinks() ? ' · <a class="permalink" href="/routes/' + encodeURIComponent(String(r.id).replace(/^route-0*/, '')) + '/">고정 주소 페이지</a>' : '') + '</p>' +
      '<h2 tabindex="-1">' + esc(r.label) + ' — ' + esc(r.title) + ' <span class="note">(' + esc(r.period) + ')</span></h2>' +
      '<p class="note"> aaos 운영자 · 확인 ' + esc(r.checked || '') + ' · 표지 <span class="tag fact">사실</span> 실선 / <span class="tag int">해석</span> 점선, 확신도 ' + chip('A') + chip('B') + chip('C') + ', [번호]는 맨 아래 출처 표.</p>' +
      sec('rt-summary', '개요 <span class="note">이야기로 읽기</span>', overviewHtml(r)) +
      (r.lead || (r.aaos_box && r.aaos_box.length) ? aaosBox('aaos의 정리', (r.lead ? [r.lead] : []).concat(r.aaos_box || []), 'rt-aaosbox', true) : '') +
      sec('rt-people', '인물 순서 <span class="note">이름을 누르면 인물 패널</span>', peopleHtml(r)) +
      sec('rt-details', '문장별 설명', detailsHtml(r)) +
      (r.works && r.works.length ? sec('rt-works', '지도에서 볼 건물', worksHtml(r)) : '') +
      sec('rt-reads', '읽을거리', '<ol class="rtreads">' + r.reads.map(function (x) { return '<li>' + (x.access === 'free' ? '<span class="rtfree" title="무료로 읽을 수 있음">무료</span> ' : '') + ext(x.url, x.label + ' ↗') + '</li>'; }).join('') + '</ol>') +
      (r.gaps && r.gaps.length ? sec('rt-gaps', '이 경로의 근거 수준과 빈 곳', gapsHtml(r)) : '') +
      sec('rt-sources', '출처', sourcesHtml(r)) + '</div>';
  }
  A.routeHtml = function (id) {
    if (!id || !byId[id]) return listHtml();
    return routeHtml(byId[id]);
  };

  var pg = document.getElementById('page');
  if (pg) pg.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-rt]'))) { A.openRoute(t.dataset.rt); return; }
    if (e.target.closest('[data-rtlist]')) { A.openRoute(''); return; }
    if (e.target.closest('[data-evtog]')) { A.setEvidence(!A.state.ev); return; }
    if ((t = e.target.closest('[data-srcjump]'))) { var el = document.getElementById('rtsrc-' + t.dataset.srcjump); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('hl'); setTimeout(function () { el.classList.remove('hl'); }, 2400); } return; }
    if ((t = e.target.closest('[data-rtmap]'))) { var w = t.dataset.rtmap; A.enter('map', ''); A.select('work', w); if (A.mapFocus) A.mapFocus(w); return; }
  });

  var pn = document.getElementById('panel');
  if (pn) pn.addEventListener('click', function (e) { var t = e.target.closest('[data-rt]'); if (t) A.openRoute(t.dataset.rt); });
})();
