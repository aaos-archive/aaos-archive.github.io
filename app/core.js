
(function () {
  'use strict';

  try { var h0 = location.hash; if (/[#&]rm=1/.test(h0)) document.documentElement.classList.add('rm'); var dm0 = /[#&]dm=(\d+)/.exec(h0); if (dm0) document.documentElement.style.setProperty('--dur-m', dm0[1] + 'ms'); if (/[#&]dm=mid/.test(h0)) document.documentElement.classList.add('dbgmid');     } catch (e) {}
  var D = window.AAOS_DATA;
  var AAOS = window.AAOS = {};

  AAOS.COORD_CREDITS = {
    'wikidata.org': { short: 'Wikidata (CC0)', html: '<a href="https://www.wikidata.org/wiki/Wikidata:Licensing" target="_blank" rel="noopener">Wikidata</a> (CC0)' },
    'nominatim.openstreetmap.org': { short: '© OpenStreetMap contributors (ODbL)', html: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL)' },
    'api3.geo.admin.ch': { short: '© swisstopo (geo.admin.ch)', html: '&copy; <a href="https://www.swisstopo.admin.ch/en/free-geodata-ogd" target="_blank" rel="noopener">swisstopo</a> (geo.admin.ch)' },
    'api-adresse.data.gouv.fr': { short: 'Base Adresse Nationale (Licence Ouverte 2.0)', html: '<a href="https://www.data.gouv.fr/datasets/base-adresse-nationale" target="_blank" rel="noopener">Base Adresse Nationale</a> (<a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence" target="_blank" rel="noopener">Licence Ouverte 2.0</a>)' }
  };
  AAOS.coordCredit = function (u) { try { return AAOS.COORD_CREDITS[new URL(u).hostname.replace(/^www\./, '')] || null; } catch (e) { return null; } };
  var SCHOOLS = ['ETH', 'EPFL', 'USI'];

  function noteBlock(pub, internal) {
    var h = pub ? '<div class="note">' + esc(pub) + '</div>' : '';

    return h;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//.test(u || '') ? esc(u) : '#'; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return '출처'; } }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  function normDe(s) { return String(s || '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').toLowerCase(); }
  function normKey(s) { var a = norm(s), b = normDe(s); return a === b ? a : a + ' ' + b; }
  AAOS.normKey = normKey;

  function yparse(s) {
    if (s == null) return null;
    var m = String(s).match(/^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?/);
    if (!m) return null;
    return { y: +m[1], m: m[2] ? +m[2] : 0, d: m[3] ? +m[3] : 0, prec: m[3] ? 'd' : (m[2] ? 'm' : 'y') };
  }
  function ynum(p) { return p.y + (p.m ? (p.m - 1) / 12 : 0) + (p.d ? (p.d - 1) / 372 : 0); }

  function yStart(s) { var p = yparse(s); return p ? ynum(p) : null; }
  function yEnd(s) { var p = yparse(s); if (!p) return null; return p.prec === 'y' ? p.y + 1 : (p.prec === 'm' ? p.y + p.m / 12 : ynum(p) + 1 / 372); }
  function yearInt(s) { var p = yparse(s); return p ? p.y : null; }
  AAOS.util = { esc: esc, safeUrl: safeUrl, host: host, norm: norm, yStart: yStart, yEnd: yEnd, yearInt: yearInt };

  var nodes = D.nodes, edges = D.edges, meta = D.meta;
  var byId = {}; nodes.forEach(function (n) { byId[n.id] = n; });
  var people = nodes.filter(function (n) { return n.kind === 'person'; });
  var orgById = {}; nodes.forEach(function (n) { if (n.kind === 'org') orgById[n.id] = n; });
  var worksList = [], workById = {};
  Object.keys(D.works || {}).forEach(function (pid) {
    (D.works[pid] || []).forEach(function (w) {
      if (!w.id) return;
      var x = workById[w.id];
      if (!x) { x = workById[w.id] = Object.assign({}, w, { people: [] }); worksList.push(x); }
      if (x.people.indexOf(pid) < 0) x.people.push(pid);
    });
  });

  var worksOfCache = {};
  function worksOfPerson(pid) {
    if (worksOfCache[pid]) return worksOfCache[pid];
    var out = [];
    worksList.forEach(function (w) { if (w.people.indexOf(pid) >= 0 || (w.designed_by || []).indexOf(pid) >= 0) out.push(w); });
    return (worksOfCache[pid] = out);
  }
  var NO_CLASSIFIER = '누가 분류했는지 자료 없음';
  var textById = {}, textAuthors = {};
  people.forEach(function (p) {
    (p.texts || []).forEach(function (t) {
      textById[t.id] = t;
      (textAuthors[t.id] = textAuthors[t.id] || []).push(p.id);
    });
  });
  var edgesOf = {};
  edges.forEach(function (e) {
    (edgesOf[e.source_id] = edgesOf[e.source_id] || []).push(e);
    if (e.target !== e.source_id) (edgesOf[e.target] = edgesOf[e.target] || []).push(e);
  });

  var SIZE_CUTS = [4, 7, 10];
  var SIZE_PX = [11.5, 13, 15, 17.5];
  function degree(id) { return (edgesOf[id] || []).length; }
  function sizeTier(id) { var d = degree(id), t = 1; for (var i = 0; i < SIZE_CUTS.length; i++) if (d >= SIZE_CUTS[i]) t = i + 2; return t; }
  function nameSize(id) { var t = sizeTier(id); return { tier: t, px: SIZE_PX[t - 1], degree: degree(id) }; }
  var tierCount = [0, 0, 0, 0];
  people.forEach(function (p) { tierCount[sizeTier(p.id) - 1]++; });

  var DESC_CUTS = [1, 3, 6];
  var descRaw = null;
  function isPersonish(id) { var n = byId[id]; return !!n && (n.kind === 'person' || n.kind === 'stub'); }
  function descBuild() {
    descRaw = {};
    var offFounders = {}, offWorkers = {};
    function add(x, y, rel, via, confs) { if (x === y) return; (descRaw[x] = descRaw[x] || []).push({ y: y, rel: rel, via: via, confs: confs }); }
    edges.forEach(function (e) {
      var t = e.type, o = orgById[e.target];
      if ((t === 'assistant_of' || t === 'diploma_under') && isPersonish(e.source_id) && isPersonish(e.target)) add(e.target, e.source_id, t, null, [e.conf]);
      else if ((t === 'founded' || t === 'partner_of') && o && o.org_kind === 'office' && isPersonish(e.source_id)) (offFounders[e.target] = offFounders[e.target] || []).push(e);
      else if (t === 'worked_at' && o && o.org_kind === 'office' && isPersonish(e.source_id)) (offWorkers[e.target] = offWorkers[e.target] || []).push(e);
    });
    Object.keys(offFounders).forEach(function (oid) {
      (offWorkers[oid] || []).forEach(function (w) { offFounders[oid].forEach(function (f) { add(f.source_id, w.source_id, 'office', oid, [f.conf, w.conf]); }); });
    });
  }

  function descendants(id) {
    if (!descRaw) descBuild();
    var by = {}, out = [];
    (descRaw[id] || []).forEach(function (r) {
      if (!r.confs.every(function (c) { return AAOS.passConf(c); })) return;
      var o = by[r.y]; if (!o) { o = by[r.y] = { id: r.y, rels: [], vias: [] }; out.push(o); }
      if (o.rels.indexOf(r.rel) < 0) o.rels.push(r.rel);
      if (r.via && o.vias.indexOf(r.via) < 0) o.vias.push(r.via);
    });
    return out;
  }
  function descTier(c) { var t = 1; for (var i = 0; i < DESC_CUTS.length; i++) if (c >= DESC_CUTS[i]) t = i + 2; return t; }

  function flowSize(id) {
    if (state.filters.sz === 'eq') { var ns0 = nameSize(id); return { tier: 2, px: SIZE_PX[1], count: ns0.degree }; }
    if (state.filters.sz === 'desc') { var c = descendants(id).length, t = descTier(c); return { tier: t, px: SIZE_PX[t - 1], count: c }; }
    var ns = nameSize(id); return { tier: ns.tier, px: ns.px, count: ns.degree };
  }
  function descTierCounts() { var tc = [0, 0, 0, 0]; people.forEach(function (p) { tc[descTier(descendants(p.id).length) - 1]++; }); return tc; }
  var ROLE_KO = { lecturer: '강사', guest_lecturer: '객원 강사', visiting: '객원 교수' };
  function roleLabel(e) { return e && e.role && ROLE_KO[e.role] ? ROLE_KO[e.role] + (e.role_as_stated ? '(' + e.role_as_stated + ')' : '') : ''; }

  var TYPE_KO = {

    assistant_of: '조교로 일함', diploma_under: '지도로 졸업설계를 함', phd_under: '지도로 박사 과정을 밟음', studied_at: '수학함',
    taught_at: '가르침', worked_at: '근무함', founded: '설립함', directed: '장(長)을 지냄', edited: '편집함',
    studied_with: '배움', partner_of: '파트너로 함께 일함', coauthored_with: '공저·공동 작업을 함', associated_with: '연관됨(귀속·해석)', wrote: '저술함',
    curated: '기획함', participated_in: '참여함', won: '상·학위를 받음', responds_to: '응답함', relative_of: '가족 관계', juried: '심사를 맡음', designed: '설계함'
  };
  var INTERP_TYPES = { associated_with: 1, influenced: 1 };
  var ATTR_KO = { self: '본인 주장', contemporary: '동시대 문헌', scholarly: '후대 연구자' };
  function typeKo(t) { return TYPE_KO[t] || t; }

  var VOCAB_KO = {
    status: { built: '준공', unbuilt: '미실현', project: '계획안', competition: '공모안', unknown: '상태 미상', object: '건물 아님(그림·무대·가구)' },
    field: { design: '설계', 'history-theory': '역사·이론', planning: '도시계획', conservation: '보존', criticism: '비평', landscape: '조경', technology: '기술' },
    org: { school: '학교', department: '학과', institute: '연구소', chair: '연구실', office: '사무소', journal: '잡지', archive: '아카이브', museum: '미술관·박물관' },
    event: { exhibition: '전시', competition: '공모전', award: '상' },
    concept: { tendency: '경향', discourse: '담론', group: '그룹' },
    kind: { person: '인물', org: '기관', event: '사건', concept: '경향', work: '작품', text: '텍스트' },
    precision: { wikidata: '위키데이터', building: '건물', address: '주소' },
    lead: { open: '확인 전', confirmed: '확인됨', rejected: '기각', 'ai-memory': 'AI 기억', 'secondary-unsourced': '출처 없는 2차 자료', user: '사용자', inference: '추론', 'weak-source': '약한 출처' }
  };
  function vocab(group, v) { var m = VOCAB_KO[group]; return v == null ? '' : (m && Object.prototype.hasOwnProperty.call(m, v) ? m[v] : String(v)); }
  function yearOr(v, alt) { return v == null || v === '' || v === 'null' || v === 'unknown' ? alt : v; }
  function semKo(s) { var m = /^(HS|FS)(\d{4})$/.exec(s || ''); return m ? m[2] + '년 ' + (m[1] === 'HS' ? '가을' : '봄') + '학기' : (s || ''); }
  function isInterp(e) { return !!INTERP_TYPES[e.type]; }

  var TENURE_TYPES = { taught_at: 1, directed: 1, founded: 1, worked_at: 1 };
  var tenureCache = {};
  function tenures(pid) {
    if (tenureCache[pid]) return tenureCache[pid];
    var out = {};
    (edgesOf[pid] || []).forEach(function (e) {
      if (e.source_id !== pid || !TENURE_TYPES[e.type]) return;
      var o = orgById[e.target]; if (!o || !o.schools || !o.schools.length) return;
      var sc = o.schools[0];
      (out[sc] = out[sc] || []).push({
        school: sc, type: e.type, org: e.target, from: e.from, to: e.to,
        a: e.from != null ? yStart(e.from) : null, b: e.to != null ? yEnd(e.to) : null,
        from_basis: e.from_basis, to_basis: e.to_basis, conf: e.conf, source: e.source, quote: e.quote, edge: e
      });
    });
    return (tenureCache[pid] = out);
  }

  var conceptCache = {};
  function conceptInfo(cid) {
    if (conceptCache[cid]) return conceptCache[cid];
    var c = byId[cid]; if (!c || c.kind !== 'concept') return null;
    var parts = [], lo = Infinity, hi = -Infinity;
    function add(kind, label, a, b, ref) {
      if (a == null || b == null) return;
      parts.push({ kind: kind, label: label, a: a, b: b, ref: ref || null });
      lo = Math.min(lo, a); hi = Math.max(hi, b);
    }
    var dEv = c.defining_events || [], dTx = c.defining_texts || [];
    var step1 = {};
    dEv.forEach(function (eid) {
      var ev = byId[eid]; if (ev && ev.year) add('event', ev.name + ' (' + ev.year + ')', yStart(ev.year), yEnd(ev.year), eid);
    });
    edges.forEach(function (e) {
      if ((e.type === 'participated_in' || e.type === 'curated') && dEv.indexOf(e.target) >= 0) {
        (step1[e.source_id] = step1[e.source_id] || []).push({ type: e.type, target: e.target, edge: e });
        var a = e.from != null ? yStart(e.from) : null, b = e.to != null ? yEnd(e.to) : a;
        if (a == null && e.to != null) a = yStart(e.to);
        if (b == null) b = a != null ? a + 1 : null;
        if (a != null) add('relation', byId[e.source_id] ? (byId[e.source_id].name + ' · ' + typeKo(e.type) + (e.from ? ' ' + e.from + (e.to && e.to !== e.from ? '–' + e.to : '') : '')) : e.source_id, a, b, e.source_id);
      }
    });
    dTx.forEach(function (tid) {
      var t = textById[tid]; if (!t) return;
      (textAuthors[tid] || []).forEach(function (pid) { (step1[pid] = step1[pid] || []).push({ type: 'wrote', target: tid, text: t }); });
      if ((textAuthors[tid] || []).length && t.year) add('text', t.title + ' (' + t.year + ')', yStart(t.year), yEnd(t.year), tid);
    });
    var dp = c.defining_period;
    if (dp && dp.from != null) add('period', '정의 기간 (' + dp.from + '–' + (dp.to != null ? dp.to : '') + ')', yStart(dp.from), yEnd(dp.to != null ? dp.to : dp.from), null);
    var attrs = edges.filter(function (e) { return e.type === 'associated_with' && e.target === cid; });
    var members = {};
    Object.keys(step1).forEach(function (pid) { (members[pid] = members[pid] || {}).step1 = true; });
    attrs.forEach(function (e) {
      var m = (members[e.source_id] = members[e.source_id] || {});
      if (e.attribution === 'scholarly') m.step3 = true; else m.step2 = true;
    });
    var info = {
      id: cid, concept: c, parts: parts,
      range: isFinite(lo) ? { a: lo, b: hi, from: Math.floor(lo + 1e-9), to: Math.ceil(hi - 1e-9) - 1 } : null,
      step1: step1, attrs: attrs, members: members, memberIds: Object.keys(members),
      who: []
    };
    var by = {};
    attrs.forEach(function (e) {
      var k = (e.attributed_by || '(attributed_by 없음)') + '|' + e.attribution;
      if (!by[k]) { by[k] = { text: e.attributed_by || '(' + NO_CLASSIFIER + ')', attribution: e.attribution, persons: [], conf: [], edges: [] }; info.who.push(by[k]); }
      by[k].persons.push(e.source_id); by[k].conf.push(e.conf); by[k].edges.push(e);
    });
    return (conceptCache[cid] = info);
  }
  var tendencies = nodes.filter(function (n) { return n.kind === 'concept' && n.concept_kind === 'tendency'; });

  var routes = {};
  function nm(id) { return byId[id] ? byId[id].name : id; }
  function edgeSentence(e) { return nm(e.source_id) + ' → ' + typeKo(e.type) + ' → ' + nm(e.target) + ' (' + e.conf + ')'; }
  function buildRossiRoute() {

    var start = 'aldo-rossi', cid = 'analoge-architektur';
    if (!byId[start] || !byId[cid]) return;
    var T = { assistant_of: 1, partner_of: 1 }, adj = {};
    edges.forEach(function (e) {
      if (!T[e.type] || !byId[e.target] || byId[e.target].kind !== 'person' || byId[e.source_id].kind !== 'person') return;
      (adj[e.source_id] = adj[e.source_id] || []).push([e.target, e]);
      (adj[e.target] = adj[e.target] || []).push([e.source_id, e]);
    });
    var dist = {}, prev = {}, q = [start]; dist[start] = 0;
    while (q.length) { var u = q.shift(); (adj[u] || []).forEach(function (x) { if (!(x[0] in dist)) { dist[x[0]] = dist[u] + 1; prev[x[0]] = [u, x[1]]; q.push(x[0]); } }); }
    var info = conceptInfo(cid), ids = {}, es = [], missing = [];
    ids[start] = 1;
    info.memberIds.forEach(function (m) {
      if (!(m in dist)) { if (m !== start) missing.push(m); return; }
      ids[m] = 1; var cur = m;
      while (cur in prev) { var p = prev[cur]; ids[p[0]] = 1; if (es.indexOf(p[1]) < 0) es.push(p[1]); cur = p[0]; }
      info.attrs.forEach(function (e) { if (e.source_id === m && es.indexOf(e) < 0) es.push(e); });
    });
    var pathEs = es.filter(function (e) { return e.type !== 'associated_with'; });
    routes.rossi = {
      id: 'rossi', label: 'Rossi → Analoge Architektur', people: ids, concepts: [cid], events: [], edges: es,
      note: '데이터에 있는 관계만 따라갑니다(조교·파트너 관계, 그리고 경향 귀속): ' + pathEs.map(edgeSentence).join(' / ') +
        '. 이 관계들이 이어 주는 인물 중 Analoge Architektur로 귀속된 사람은 ' + info.memberIds.filter(function (m) { return ids[m]; }).map(nm).join(', ') + '.' +
        (missing.length ? ' 이 두 종류 관계로는 Rossi와 이어지지 않는 귀속 대상: ' + missing.map(nm).join(', ') + '.' : '')
    };
  }
  function buildEventRoute(id, label, cid, evIds, textIds) {
    var info = conceptInfo(cid); if (!info) return;
    var ids = {}, es = [];
    edges.forEach(function (e) {
      if ((e.type === 'participated_in' || e.type === 'curated') && evIds.indexOf(e.target) >= 0 && byId[e.source_id] && byId[e.source_id].kind === 'person') { ids[e.source_id] = 1; es.push(e); }
    });
    (textIds || []).forEach(function (tid) { (textAuthors[tid] || []).forEach(function (pid) { ids[pid] = 1; }); });
    var evNames = evIds.map(function (x) { return byId[x] ? byId[x].name + ' (' + byId[x].year + ')' : x; });
    routes[id] = {
      id: id, label: label, people: ids, concepts: [cid], events: evIds, edges: es,
      note: evNames.join(' · ') + ' 와 데이터상 참여·기획(①사실) 관계가 있는 인물 ' + Object.keys(ids).length + '명: ' + Object.keys(ids).map(nm).join(', ') + '. 선은 인물 → 전시.'
    };
  }
  buildRossiRoute();
  buildEventRoute('tend75', 'Tendenzen 1975', 'tendenza', ['tendenzen-1975'], []);
  buildEventRoute('analog', 'Analoge Architektur 1987 · 1989', 'analoge-architektur', ['analoge-architektur-1987', 'architecture-analogue-archizoom-1989'], ['analoge-architektur-katalog-1987']);

  var VIEWS = ['flow', 'net', 'map'];
  var SEL_KEY = { person: 'p', concept: 'c', event: 'e', org: 'o', work: 'w' };
  var DEF_FILTERS = function () { return { schools: SCHOOLS.slice(), interp: true, conf: { A: true, B: true, C: true }, leads: false, current: false, sz: 'eq' }; };
  var state = { view: 'flow', page: '', rt: '', ev: false, fromRt: '', sel: null, route: '', filters: DEF_FILTERS(), curList: false, nc: '', nf: false, mo: false, fz: 0, sc: '', sd: 0 };
  var listeners = { change: [] };
  AAOS.state = state;
  AAOS.on = function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); };
  AAOS.off = function (ev, fn) { listeners[ev] = (listeners[ev] || []).filter(function (f) { return f !== fn; }); };
  function emit(changed) {
    syncShell();
    var l = listeners.change.slice();
    for (var i = 0; i < l.length; i++) { try { l[i](state, changed); } catch (e) { console.error(e); } }
  }
  function kindOfId(id) {
    var n = byId[id];
    if (n) return (n.kind === 'stub') ? 'person' : n.kind;
    if (workById[id]) return 'work';
    return null;
  }
  function serialize() {
    if (state.page === 'about') return 'v=about';
    if (state.page === 'route') return state.rt ? 'rt=' + encodeURIComponent(state.rt) + (state.ev ? '&ev=1' : '') : 'v=route';
    if (state.page === 'intro') return '';
    var q = ['v=' + state.view];
    if (state.sel) q.push(SEL_KEY[state.sel.kind] + '=' + encodeURIComponent(state.sel.id));
    if (state.sel && state.fromRt) q.push('fr=' + encodeURIComponent(state.fromRt));
    if (state.route) q.push('r=' + state.route);
    if (state.view === 'net' && state.nc) q.push('nc=' + encodeURIComponent(state.nc));
    if (state.view === 'net' && state.nf) q.push('nf=1');
    if (state.view === 'flow' && !state.fz && state.sc) { q.push('sc=' + state.sc); if (state.sd) q.push('sd=' + state.sd); }
    if (state.view === 'flow' && state.fz) q.push('fz=' + state.fz);
    if (state.view === 'map' && state.mo) q.push('mo=1');
    var f = state.filters;
    if (f.schools.length !== SCHOOLS.length) q.push('s=' + (f.schools.join(',') || '-'));
    if (!f.interp) q.push('i=0');
    var cf = ['A', 'B', 'C'].filter(function (c) { return f.conf[c]; }).join('');
    if (cf !== 'ABC') q.push('cf=' + (cf || '-'));
    if (f.leads) q.push('l=1');
    if (f.current) q.push('cur=1');
    if (f.yr) q.push('yr=' + f.yr);
    if (f.sz === 'desc' || f.sz === 'deg') q.push('sz=' + f.sz);
    if (state.curList && state.view === 'flow') q.push('cl=1');
    return q.join('&');
  }
  function parseHash() {
    var q = new URLSearchParams(location.hash.replace(/^#/, ''));
    var s = { view: 'flow', page: '', rt: '', ev: q.get('ev') === '1', fromRt: '', sel: null, route: '', filters: DEF_FILTERS(), curList: false };
    var v = q.get('v'); if (VIEWS.indexOf(v) >= 0) s.view = v;
    var rtq = q.get('rt');
    if (v === 'about') s.page = 'about';
    else if (rtq && AAOS.hasRoute && AAOS.hasRoute(rtq)) { s.page = 'route'; s.rt = rtq; }
    else if (v === 'route') s.page = 'intro';
    else if (!location.hash.replace(/^#/, '')) s.page = 'intro';
    Object.keys(SEL_KEY).forEach(function (kind) {
      var id = q.get(SEL_KEY[kind]);
      if (id && !s.sel && kindOfId(id) === kind) s.sel = { kind: kind, id: id };
    });
    var r = q.get('r'); if (r && routes[r]) s.route = r;
    var fr = q.get('fr'); if (fr && s.sel && AAOS.hasRoute && AAOS.hasRoute(fr)) s.fromRt = fr;
    if (q.has('s')) s.filters.schools = (q.get('s') || '').split(',').filter(function (c) { return SCHOOLS.indexOf(c) >= 0; });
    if (q.get('i') === '0') s.filters.interp = false;
    if (q.has('cf')) { var cf = q.get('cf'); s.filters.conf = { A: cf.indexOf('A') >= 0, B: cf.indexOf('B') >= 0, C: cf.indexOf('C') >= 0 }; }
    if (q.get('l') === '1') s.filters.leads = true;
    if (q.get('cur') === '1') s.filters.current = true;
    var yrq = parseInt(q.get('yr'), 10); if (yrq >= 1950 && yrq <= 2020 && yrq % 10 === 0) s.filters.yr = yrq;
    if (q.get('sz') === 'desc') s.filters.sz = 'desc'; else if (q.get('sz') === 'deg') s.filters.sz = 'deg';
    if (q.get('cl') === '1' && s.view === 'flow' && s.page !== 'about') s.curList = true;
    var nc = q.get('nc'); s.nc = (nc && (nc === 'pair' || kindOfId(nc) === 'person')) ? nc : ''; if (!s.nc && s.view === 'net' && s.sel && s.sel.kind === 'person' && q.get('nf') !== '1') s.nc = s.sel.id; s.nf = q.get('nf') === '1'; s.mo = q.get('mo') === '1' && s.view === 'map';
    var fzq = parseInt(q.get('fz'), 10), fyq = parseInt(q.get('fy'), 10);
    s.fz = 0; s.fy = 0;
    if (s.view === 'flow' && !s.page) { if (fzq >= 1950 && fzq <= 2020 && fzq % 10 === 0) s.fz = fzq; else if (fyq >= 1950 && fyq <= 2026) { s.fz = Math.floor(fyq / 10) * 10; s.fy = fyq; } }
    s.sc = ''; s.sd = 0; var scq = q.get('sc'), sdq = parseInt(q.get('sd'), 10);
    if (s.view === 'flow' && !s.page && !s.fz && SCHOOLS.indexOf(scq) >= 0) { s.sc = scq; if (sdq >= 1950 && sdq <= 2020 && sdq % 10 === 0) s.sd = sdq; }
    return s;
  }
  function applyParsed(s) { state.ev = !!s.ev; state.fromRt = s.fromRt || ''; state.view = s.view; state.page = s.page; state.rt = s.rt || ''; state.sel = s.sel; state.route = s.route; state.filters = s.filters; state.curList = !!s.curList; state.nc = s.nc || ''; state.nf = !!s.nf; state.mo = !!s.mo; state.fz = s.fz || 0; state.sc = s.sc || ''; state.sd = s.sd || 0; }
  function pushHash(replace, zoom) {
    var q = serialize(), h = q ? '#' + q : '';
    if (location.hash === h) return;
    try { (replace ? history.replaceState : history.pushState).call(history, replace ? history.state : (zoom ? { z: 1 } : null), '', h || (location.pathname + location.search)); } catch (e) { location.hash = h; }
  }
  function onHashMove() { if (location.hash.replace(/^#/, '') !== serialize()) { var ps = parseHash(); applyParsed(ps); if (ps.fy) { AAOS.fyYear = ps.fy; pushHash(true); } if (!state.sel) sheetPush = false; activateView(); emit(['page', 'view', 'sel', 'route', 'filters', 'resize']); } }
  window.addEventListener('hashchange', onHashMove);
  window.addEventListener('popstate', onHashMove);

  var sheetPush = false;
  AAOS.select = function (kind, id) {
    var hadSel = !!state.sel;
    state.fromRt = '';
    if (kind == null || id == null) state.sel = null;
    else { if (!kindOfId(id)) return; state.sel = { kind: kind === 'stub' ? 'person' : kind, id: id }; }
    if (state.view === 'net' && !state.page && state.sel && state.sel.kind === 'person') state.nc = id;
    if (state.sel && !hadSel) sheetPush = true; if (!state.sel) sheetPush = false;
    if (!hadSel || sheetSt === 'min') sheetSt = 'half';
    pushHash(false); emit(['sel']);
    if (state.sel) scrollToPanel();
  };

  function scrollToPanel() {
    if (!isMobile() || !panelEl) return;
    panelEl.scrollTop = 0;
  }
  function closeSheet() { if (sheetPush) { sheetPush = false; history.back(); } else AAOS.select(null); }
  AAOS.scrollToPanel = scrollToPanel;

  function backToView() {
    var s = state.sel, host = document.getElementById('viewhost'), v = document.getElementById('view-' + state.view), el = null;
    if (s && v) {
      var q = (window.CSS && CSS.escape) ? CSS.escape(s.id) : String(s.id).replace(/"/g, '');
      el = v.querySelector('.flow-lab[data-pid="' + q + '"], [data-pid="' + q + '"], .flow-con[data-c="' + q + '"], [data-c="' + q + '"], [data-id="' + q + '"], [data-ev="' + q + '"]');
    }
    (el || host).scrollIntoView({ block: el ? 'center' : 'start' });
    if (!el && host) host.scrollIntoView({ block: 'start' });
  }
  AAOS.clearSelection = function () { AAOS.select(null); };

  AAOS.helpJump = function (to) {
    var m = /^about:(.+)$/.exec(to || '');
    if (m) { AAOS.showPage('about'); setTimeout(function () { var t = document.getElementById(m[1]); if (t) { t.scrollIntoView({ block: 'start' }); var h3 = t.querySelector('h3'); if (h3) { h3.setAttribute('tabindex', '-1'); h3.focus({ preventScroll: true }); } } }, 30); return; }
    if (to === 'legend') { if (state.page) AAOS.showPage(''); var dl = legendEl && legendEl.querySelector('details'); if (dl) { dl.open = true; dl.querySelector('summary').focus({ preventScroll: true }); legendEl.scrollIntoView({ block: 'start' }); } }
  };
  AAOS.setView = function (v) {
    if (VIEWS.indexOf(v) < 0 || (v === state.view && !state.page)) return;
    var leaving = !!state.page; state.page = ''; state.view = v; if (v !== 'flow') state.curList = false; pushHash(false); activateView(); emit(leaving ? ['page', 'view', 'resize'] : ['view']);
  };

  AAOS.showPage = function (p) {
    p = (p === 'intro' || p === 'about' || p === 'route') ? p : '';
    if (p === state.page) return;
    state.page = p; if (p !== 'route') state.rt = ''; pushHash(false); emit(p ? ['page'] : ['page', 'view', 'resize']);
    if (p) { var pe = document.getElementById('page'); if (pe) { pe.scrollTop = 0; var h = pe.querySelector('h2'); if (h) h.focus({ preventScroll: true }); } }
  };

  AAOS.setEvidence = function (on) {
    on = !!on; if (on === state.ev) return;
    var pe = document.getElementById('page'), top = pe ? pe.scrollTop : 0, wy = window.scrollY;
    state.ev = on; pushHash(true); emit(['page']);
    if (pe) pe.scrollTop = top; window.scrollTo(0, wy);
  };

  AAOS.openRoute = function (id) {
    if (!(AAOS.hasRoute && AAOS.hasRoute(id))) { AAOS.showPage('intro'); return; }
    state.page = 'route'; state.rt = (AAOS.hasRoute && AAOS.hasRoute(id)) ? id : ''; pushHash(false); emit(['page']);
    var pe = document.getElementById('page'); if (pe) { pe.scrollTop = 0; window.scrollTo(0, 0); var h = pe.querySelector('h2'); if (h) h.focus({ preventScroll: true }); }
  };

  AAOS.enter = function (view, route) {
    if (VIEWS.indexOf(view) < 0) view = 'flow';
    state.page = ''; state.view = view; state.route = routes[route] ? route : state.route; state.sel = null;
    pushHash(false); activateView(); emit(['page', 'view', 'route', 'sel', 'resize']);
  };

  AAOS.setEgo = function (id, full) {
    id = (id && kindOfId(id) === 'person') ? id : ''; full = !!full;
    if (id === state.nc && full === state.nf && state.view === 'net' && !state.page) return;
    state.page = ''; state.view = 'net'; state.nc = id; state.nf = full; pushHash(false); activateView(); emit(['ego', 'view']);
  };

  AAOS.setNet = function (id) {
    id = id === 'pair' || (id && kindOfId(id) === 'person') ? id : ''; var wasNet = state.view === 'net' && !state.page;
    state.page = ''; state.view = 'net'; state.nc = id; state.nf = false; state.fromRt = ''; sheetPush = false;
    state.sel = id && id !== 'pair' && !isMobile() ? { kind: 'person', id: id } : null;
    pushHash(false); activateView(); emit(wasNet ? ['sel', 'ego', 'view'] : ['page', 'sel', 'ego', 'view', 'resize']);
  };

  function zoomedHere() { try { return !!(history.state && history.state.z); } catch (e) { return false; } }
  AAOS.setFlowZoom = function (dec) {
    dec = (dec >= 1950 && dec <= 2020) ? Math.floor(dec / 10) * 10 : 0;
    if (dec === state.fz) return;
    if (!dec) { if (zoomedHere()) { history.back(); return; } state.fz = 0; pushHash(true); emit(['fz']); return; }
    var was = !!(state.fz || state.sc); state.page = ''; state.view = 'flow'; state.fz = dec; state.sc = ''; state.sd = 0;
    pushHash(was, true); activateView(); emit(['fz', 'view']);
  };

  AAOS.setFlowSchool = function (sc, dec) {
    sc = SCHOOLS.indexOf(sc) >= 0 ? sc : ''; dec = sc && dec >= 1950 && dec <= 2020 ? Math.floor(dec / 10) * 10 : 0;
    if (sc === state.sc && dec === state.sd && !state.fz) return;
    if (!sc) { if (zoomedHere()) { history.back(); return; } state.sc = ''; state.sd = 0; pushHash(true); emit(['fz']); return; }
    var was = !!(state.fz || state.sc); state.page = ''; state.view = 'flow'; state.fz = 0; state.sc = sc; state.sd = dec;
    pushHash(was, true); activateView(); emit(['fz', 'view']);
  };

  var moPush = false;
  AAOS.setMapOff = function (on) {
    on = !!on; if (on === state.mo) return;
    if (on) { state.page = ''; state.view = 'map'; state.mo = true; moPush = true; pushHash(false); activateView(); emit(['mo', 'view']); }
    else if (moPush) { moPush = false; history.back(); }
    else { state.mo = false; pushHash(true); emit(['mo']); }
  };
  AAOS.setRoute = function (r) { r = routes[r] ? r : ''; if (r === state.route) return; state.page = ''; state.route = r; pushHash(false); emit(['route']); };
  AAOS.setFilters = function (patch) {
    var f = state.filters;
    if (patch.schools) f.schools = patch.schools.filter(function (c) { return SCHOOLS.indexOf(c) >= 0; });
    if (patch.interp != null) f.interp = !!patch.interp;
    if (patch.conf) f.conf = Object.assign({}, f.conf, patch.conf);
    if (patch.leads != null) f.leads = !!patch.leads;
    if (patch.current != null) f.current = !!patch.current;
    if (patch.yr != null) f.yr = patch.yr;
    if (patch.sz) f.sz = patch.sz === 'desc' ? 'desc' : (patch.sz === 'deg' ? 'deg' : 'eq');
    pushHash(true); emit(['filters']);
  };

  var isoSharedSet = {}; (meta.isolated_shared || []).forEach(function (id) { isoSharedSet[id] = 1; });
  AAOS.isCurrent = function (id) { var n = byId[id]; return !!(n && n.kind === 'person' && n.current); };
  AAOS.isListOnly = function (id) { return AAOS.isCurrent(id) && !!isoSharedSet[id]; };

  var preAxisSet = {}; (meta.pre_axis || []).forEach(function (id) { preAxisSet[id] = 1; });
  AAOS.isPreAxis = function (id) { var n = byId[id]; return !!(n && n.kind === 'person' && preAxisSet[id]); };
  AAOS.preAxisYears = function (id) {
    var tn = tenures(id), out = [];
    Object.keys(tn).forEach(function (sc) {
      var lo = Infinity, hi = -Infinity;
      tn[sc].forEach(function (s) { var a = yearInt(s.from), b = yearInt(s.to); if (a != null) lo = Math.min(lo, a); if (b != null) { hi = Math.max(hi, b); if (a == null) lo = Math.min(lo, b); } });
      if (isFinite(lo)) out.push(sc + ' ' + (isFinite(hi) && hi !== lo ? lo + '–' + hi : (isFinite(hi) ? '' + lo : lo + '–')));
    });
    return out.join(', ');
  };
  AAOS.isOutside = function (id) { var n = byId[id]; return !!(n && n.kind === 'person' && (isoSharedSet[id] || preAxisSet[id])); };
  AAOS.outReason = function (id) {
    if (AAOS.isPreAxis(id)) return { word: '1950년 이전 재직', full: '연도가 적힌 재직이 모두 흐름도 연도 축의 시작(1950년) 앞에서 끝나 흐름도에는 그리지 않습니다. 인물 패널·관계망·검색에는 그대로 있습니다.' };
    var es = edgesOf[id] || [], others = 0, stubs = 0;
    es.forEach(function (e) { var o = byId[e.source_id === id ? e.target : e.source_id]; if (o && o.kind === 'stub') stubs++; else if (o && o.kind === 'person') others++; });
    if (!es.length) return { word: '관계 기록 없음', full: '이 인물에게 걸린 관계 기록이 데이터에 없어 흐름도에 이을 곳이 없습니다.' };
    if (!others && stubs) return { word: '미확정 인물과만 이어짐', full: '이어진 인물이 아직 인물로 확정되지 않았고, 다른 인물과 공유하는 기관·사건 기록도 없습니다.' };
    if (!others) return { word: '다른 인물과 공유하는 기록 없음', full: '기관·사건 기록은 있지만 다른 인물과 같은 기관·사건을 공유하는 기록이 없습니다.' };
    return { word: '다른 인물과 이어진 기록 없음', full: '다른 인물과 이어진 근거가 데이터에 없습니다.' };
  };
  AAOS.setCurList = function (on) {
    on = !!on; if (on === state.curList && state.view === 'flow' && !state.page) return;
    state.page = ''; state.curList = on; if (on) state.view = 'flow';
    pushHash(false); activateView(); emit(['curlist', 'view', 'resize']);
  };
  AAOS.passSchool = function (code) { return state.filters.schools.indexOf(code) >= 0; };
  AAOS.passConf = function (c) { return !!state.filters.conf[c]; };
  AAOS.passEdge = function (e) { return AAOS.passConf(e.conf) && (state.filters.interp || !isInterp(e)); };

  AAOS.passPerson = function (n) {
    if (!n) return false;
    var sc = n.schools || [];
    if (!sc.length) return state.filters.schools.length === SCHOOLS.length;
    return sc.some(function (c) { return AAOS.passSchool(c); });
  };

  AAOS.highlight = function () {
    var ids = {}, es = [], kind = null;
    var r = routes[state.route];
    if (r) { kind = 'route'; Object.keys(r.people).forEach(function (x) { ids[x] = 1; }); r.concepts.forEach(function (x) { ids[x] = 1; }); r.events.forEach(function (x) { ids[x] = 1; }); es = es.concat(r.edges); }
    if (state.sel) {
      kind = kind || 'sel'; var id = state.sel.id; ids[id] = 1;
      if (state.sel.kind === 'work') { (workById[id].designed_by || []).concat(workById[id].people).forEach(function (x) { ids[x] = 1; }); }
      else if (state.sel.kind === 'concept') {
        var ci = conceptInfo(id); if (ci) { ci.memberIds.forEach(function (x) { ids[x] = 1; }); (byId[id].defining_events || []).forEach(function (x) { ids[x] = 1; }); es = es.concat(ci.attrs); }
      } else {
        (edgesOf[id] || []).forEach(function (e) { ids[e.source_id] = 1; ids[e.target] = 1; es.push(e); });
        if (state.sel.kind === 'person') worksOfPerson(id).forEach(function (w) { ids[w.id] = 1; });
      }
    }
    return { kind: kind, ids: ids, edges: es, has: function (x) { return !!ids[x]; } };
  };

  var SCHOOL_STYLE = {
    ETH:  { color: '#1B3560', light: '#A9C8EE', shape: 'circle',   label: 'ETH Zürich' },
    EPFL: { color: '#8A5A00', light: '#F0BE4E', shape: 'square',   label: 'EPFL' },
    USI:  { color: '#21755E', light: '#6FD6B6', shape: 'triangle', label: 'USI' }
  };
  var NEUTRAL = { color: '#554E40', light: '#CFC6AE', shape: 'pentagon', label: '복수·기타' };
  function schoolStyle(code) { return SCHOOL_STYLE[code] || NEUTRAL; }

  function personStyle(n) { var s = (n && n.schools) || []; return s.length === 1 ? schoolStyle(s[0]) : NEUTRAL; }

  var CONF_STYLE = { A: { opacity: 1, width: 2.6, ink: 1 }, B: { opacity: .68, width: 2.1, ink: 2 }, C: { opacity: .4, width: 1.6, ink: 3 } };
  function confStyle(c) { return CONF_STYLE[c] || { opacity: .5, width: 1.4, ink: 3 }; }

  function lineStyle(e) {
    var cs = confStyle(e.conf), it = isInterp(e);

    return { dash: it ? '2 4.5' : '', cap: it ? 'round' : 'butt', width: e.type === 'studied_with' ? Math.max(1, cs.width * 0.6) : cs.width, opacity: cs.opacity, interp: it, thin: e.type === 'studied_with' };
  }

  function glyphPath(shape, cx, cy, r) {
    cx = cx || 0; cy = cy || 0;
    var f = function (v) { return v.toFixed(1); };
    switch (shape) {
      case 'square': return 'M' + f(cx - r * .88) + ' ' + f(cy - r * .88) + 'h' + f(r * 1.76) + 'v' + f(r * 1.76) + 'h' + f(-r * 1.76) + 'z';
      case 'triangle': return 'M' + f(cx) + ' ' + f(cy - r * 1.05) + 'L' + f(cx + r * 1.02) + ' ' + f(cy + r * .8) + 'L' + f(cx - r * 1.02) + ' ' + f(cy + r * .8) + 'z';
      case 'diamond': return 'M' + f(cx) + ' ' + f(cy - r * 1.15) + 'L' + f(cx + r * 1.15) + ' ' + f(cy) + 'L' + f(cx) + ' ' + f(cy + r * 1.15) + 'L' + f(cx - r * 1.15) + ' ' + f(cy) + 'z';
      case 'pentagon': { var p = []; for (var i = 0; i < 5; i++) { var a = -Math.PI / 2 + i * 2 * Math.PI / 5; p.push(f(cx + r * 1.05 * Math.cos(a)) + ' ' + f(cy + r * 1.05 * Math.sin(a))); } return 'M' + p.join('L') + 'z'; }
      case 'hexagon': { var h = []; for (var j = 0; j < 6; j++) { var b = Math.PI / 6 + j * Math.PI / 3; h.push(f(cx + r * 1.05 * Math.cos(b)) + ' ' + f(cy + r * 1.05 * Math.sin(b))); } return 'M' + h.join('L') + 'z'; }
      case 'invtriangle': return 'M' + f(cx) + ' ' + f(cy + r * 1.05) + 'L' + f(cx + r * 1.02) + ' ' + f(cy - r * .8) + 'L' + f(cx - r * 1.02) + ' ' + f(cy - r * .8) + 'z';
      case 'pill': return 'M' + f(cx - r * 1.5) + ' ' + f(cy - r * .7) + 'h' + f(r * 3) + 'a' + f(r * .7) + ' ' + f(r * .7) + ' 0 0 1 0 ' + f(r * 1.4) + 'h' + f(-r * 3) + 'a' + f(r * .7) + ' ' + f(r * .7) + ' 0 0 1 0 ' + f(-r * 1.4) + 'z';
      default: return 'M' + f(cx - r) + ' ' + f(cy) + 'a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(2 * r) + ' 0a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(-2 * r) + ' 0z';
    }
  }

  var KIND_SHAPE = { org: 'hexagon', event: 'diamond', concept: 'pill', work: 'invtriangle' };
  function nodeShape(n) { if (!n) return 'circle'; if (n.kind === 'person' || n.kind === 'stub') return personStyle(n).shape; return KIND_SHAPE[n.kind] || 'circle'; }
  function glyphSvg(shape, size, fill, stroke, sw) {
    var s = size || 14, r = s / 2 - 1.5;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" aria-hidden="true"><path d="' + glyphPath(shape, s / 2, s / 2, r) + '" fill="' + (fill || 'none') + '" stroke="' + (stroke || fill || '#171512') + '" stroke-width="' + (sw || 1.4) + '"/></svg>';
  }
  AAOS.codes = {
    schools: SCHOOLS, schoolStyle: schoolStyle, personStyle: personStyle, nodeShape: nodeShape,
    confStyle: confStyle, lineStyle: lineStyle, isInterp: isInterp, glyphPath: glyphPath, glyphSvg: glyphSvg,
    nameSize: nameSize, flowSize: flowSize, descendants: descendants, descTierCounts: descTierCounts, descCuts: DESC_CUTS, roleLabel: roleLabel, sizeCuts: SIZE_CUTS, sizePx: SIZE_PX, tierCounts: tierCount.slice(), typeKo: typeKo, vocab: vocab, attrKo: ATTR_KO,
    palette: { paper: '#F1EAD8', paper2: '#E6DDC4', ink: '#171512', muted: '#554E40', olive: '#56652A', brick: '#8E3720', oliveL: '#BAC468', brickL: '#EE8D6C' },

    conceptStyle: function (cid) {
      var i = tendencies.map(function (t) { return t.id; }).indexOf(cid);
      return i % 2 === 0 ? { color: '#8E3720', light: '#EE8D6C', dash: '10 4', cap: 'butt', pattern: 'diag', name: '빗금 + 긴 파선' }
                         : { color: '#56652A', light: '#BAC468', dash: '0.1 4.6', cap: 'round', pattern: 'dots', name: '점무늬 + 짧은 점선' };
    },

    conceptPattern: function (cid, id, tone) {
      var st = AAOS.codes.conceptStyle(cid), dk = tone === 'dark', col = dk ? st.color : st.light, bg = dk ? '<rect width="6" height="6" fill="' + st.color + '" fill-opacity=".07"/>' : '';
      if (st.pattern === 'diag') return '<pattern id="' + id + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' + bg + '<line x1="0" y1="0" x2="0" y2="6" stroke="' + col + '" stroke-width="' + (dk ? 1.5 : 1.9) + '"' + (dk ? ' stroke-opacity=".7"' : '') + '/></pattern>';
      return '<pattern id="' + id + '" width="6" height="6" patternUnits="userSpaceOnUse">' + bg + '<circle cx="3" cy="3" r="' + (dk ? 1.5 : 1.8) + '" fill="' + col + '"' + (dk ? ' fill-opacity=".9"' : '') + '/></pattern>';
    },
    interpTypes: Object.keys(INTERP_TYPES)
  };

  AAOS.data = D; AAOS.meta = meta;
  AAOS.model = {
    nodes: nodes, edges: edges, people: people, byId: byId, orgById: orgById, works: worksList, workById: workById,
    worksOfPerson: worksOfPerson, textById: textById, textAuthors: textAuthors, edgesOf: function (id) { return edgesOf[id] || []; },
    degree: degree, tenures: tenures, conceptInfo: conceptInfo, tendencies: tendencies, kindOf: kindOfId,
    leads: function () { return (meta.public || !D.leads) ? [] : D.leads; }
  };
  AAOS.routes = routes;
  AAOS.format = { yearsOf: function (e) { if (!e.from && !e.to) return '연도 미기재'; var inf = (e.from_basis === 'inferred' || e.to_basis === 'inferred') ? '(추정)' : ''; if (!e.from && (e.type === 'diploma_under' || e.type === 'phd_under')) return e.to + inf; if (e.from && e.to && e.to === e.from) return e.from + inf; return (e.from || '?') + ' – ' + (e.to || '?') + inf; } };

  var panelEl;
  function chip(c) { return '<span class="chip ' + esc(c) + '" title="확신도 ' + esc(c) + '">' + esc(c || '–') + '</span>'; }
  function factTag(it) { return '<span class="tag ' + (it ? 'int' : 'fact') + '">' + (it ? '해석' : '사실') + '</span>'; }
  function srcLink(u, text) { return u ? '<a href="' + safeUrl(u) + '" target="_blank" rel="noopener noreferrer">' + esc(text || '출처 ↗ ' + host(u)) + '</a>' : '<span class="q">출처 없음</span>'; }
  function selLink(id, label) {
    var k = kindOfId(id);
    if (!k) return '<b>' + esc(label || id) + '</b>';
    return '<a class="name" data-sel="' + k + ':' + esc(id) + '" tabindex="0">' + esc(label || (byId[id] ? byId[id].name : id)) + '</a>';
  }
  function glyphFor(n) {
    if (!n) return '';
    var st = (n.kind === 'person' || n.kind === 'stub') ? personStyle(n) : null;
    return glyphSvg(nodeShape(n), 13, st ? st.color : '#171512', st ? st.color : '#171512');
  }
  function sources(e) {
    var list = (e.sources && e.sources.length) ? e.sources : [{ source: e.source, quote: e.quote, conf: e.conf, notes: e.notes }];
    return list.map(function (s) {
      return '<div>' + (list.length > 1 && s.conf ? chip(s.conf) : '') + srcLink(s.source, s.source_label ? '출처 ↗ ' + s.source_label : '') + (s.quote ? '<div class="q">“' + esc(s.quote) + '”</div>' : '') + (list.length > 1 ? noteBlock(s.note_public, s.notes) : '') + '</div>';
    }).join('');
  }
  function relItem(e, selfId) {
    var it = isInterp(e);

    var sent = relSentence(e, selfId, { parts: [] }) + (e.label_ko && e.type !== 'associated_with' ? ' <span class="note">· ' + esc(e.label_ko) + '</span>' : '');
    var attr = e.attribution ? '<div>누가 불렀나(' + esc(ATTR_KO[e.attribution] || e.attribution) + '): ' + esc(e.attributed_by || NO_CLASSIFIER) + '</div>' : '';
    return '<div class="item" data-edge-key="' + esc(edgeKey(e)) + '">' + chip(e.conf) + factTag(it) + sent + ' <span class="note">· ' + esc(AAOS.format.yearsOf(e)) + '</span>' + attr + noteBlock(e.note_public, e.notes) + sources(e) + '</div>';
  }
  var SYM = { partner_of: 1, coauthored_with: 1 };
  function websiteHtml(w) {
    if (!w || !w.url) return '';
    var h = '<div class="meta">웹사이트: ';
    h += (w.status === 'dead') ? '(사이트 종료) ' + esc(w.url) : '<a href="' + safeUrl(w.url) + '" target="_blank" rel="noopener noreferrer">' + esc(host(w.url)) + '</a>';
    h += w.archive ? ' · <a href="' + safeUrl(w.archive) + '" target="_blank" rel="noopener noreferrer">Wayback</a>' : ' · Wayback 없음';
    return h + (w.checked ? ' (확인 ' + esc(w.checked) + ')' : '') + '</div>';
  }
  function wdLink(q) { return q ? '<a href="https://www.wikidata.org/wiki/' + esc(q) + '" target="_blank" rel="noopener noreferrer">' + esc(q) + '</a>' : '미확정'; }
  function head(n, labelKo) {
    var close = '<button class="close" data-close>닫기</button>';
    return close + '<h2>' + esc(n.name || n.title) + '</h2>' + ((labelKo || n.name_ko) ? '<div class="ko">' + esc(labelKo || n.name_ko) + '</div>' : '');
  }
  function sec(title, inner, tags) { return '<h3>' + title + (tags || '') + '</h3>' + inner; }

  var secOpenMap = {};
  function isMobile() { return !!(window.matchMedia && window.matchMedia('(max-width:800px)').matches); }
  function secIsOpen(key) { return secOpenMap[key] != null ? secOpenMap[key] : !isMobile(); }
  function secd(key, title, inner, tags) { return '<details class="psec" data-sec="' + key + '"' + (secIsOpen(key) ? ' open' : '') + '><summary><h3>' + title + (tags || '') + '</h3></summary><div class="psec-b">' + inner + '</div></details>'; }
  function empty(t) { return '<div class="item q">' + t + '</div>'; }
  function schoolPills(list) { return (list || []).map(function (c) { var st = schoolStyle(c); return '<span class="pill">' + glyphSvg(st.shape, 12, st.color) + ' ' + esc(c) + '</span>'; }).join(''); }

  function edgeKey(e) { return [e.source_id, e.type, e.target, e.from == null ? '' : e.from].join('|'); }
  AAOS.edgeKey = edgeKey;
  var JOSA = { '이/가': ['이', '가'], '은/는': ['은', '는'], '을/를': ['을', '를'], '과/와': ['과', '와'] };

  function batchim(s) {
    s = String(s || '').replace(/[^0-9A-Za-z\uAC00-\uD7A3]+$/, ''); var c = s.charAt(s.length - 1); if (!c) return false;
    var cc = c.charCodeAt(0);
    if (cc >= 0xAC00 && cc <= 0xD7A3) return (cc - 0xAC00) % 28 !== 0;
    if (/[0-9]/.test(c)) return '013678'.indexOf(c) >= 0;
    return 'mnlMNL'.indexOf(c) >= 0;
  }
  function jo(o, pair) { return JOSA[pair][batchim(o.r) ? 0 : 1]; }
  function euro(s) { var w = String(s || '').replace(/\([\s\S]*$/, ''), k = (w.charCodeAt(w.length - 1) - 0xAC00) % 28; return k > 0 && k !== 8 ? '으로' : '로'; }

  var REL_TPL = {
    assistant_of: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '의 조교로 일함' + c.ctx; },
    diploma_under: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '의 지도로 졸업설계를 함' + c.ctx; },
    phd_under: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '의 지도로 박사 과정을 밟음' + c.ctx; },
    studied_with: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '에게 배움' + c.ctx; },
    studied_at: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '에서 수학함' + c.ctx; },
    taught_at: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + (c.role ? '에서 ' + esc(c.role) + euro(c.role) + ' 가르침' : '에서 가르침') + c.ctx; },
    worked_at: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + (c.person ? '의 사무소에서 근무함' : '에서 근무함') + c.ctx; },
    founded: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + jo(T, '을/를') + ' 설립함' + c.ctx; },
    directed: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '의 장(長)을 지냄' + c.ctx; },
    edited: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + jo(T, '을/를') + ' 편집함' + c.ctx; },
    wrote: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + jo(T, '을/를') + ' 저술함' + c.ctx; },
    curated: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + jo(T, '을/를') + ' 기획함' + c.ctx; },
    participated_in: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '에 참여함' + c.ctx; },
    won: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '에서 상·학위를 받음' + c.ctx; },
    responds_to: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '에 응답함' + c.ctx; },
    juried: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + '의 심사를 맡음' + c.ctx; },
    designed: function (S, T, c) { return S.h + jo(S, '이/가') + ' ' + T.h + jo(T, '을/를') + ' 설계함' + c.ctx; },
    partner_of: function (S, T, c) { return S.h + jo(S, '과/와') + ' ' + T.h + jo(T, '이/가') + ' 파트너로 함께 일함' + c.ctx; },
    coauthored_with: function (S, T, c) { return S.h + jo(S, '과/와') + ' ' + T.h + jo(T, '이/가') + ' 공저·공동 작업을 함' + c.ctx; },
    relative_of: function (S, T, c) { return S.h + jo(S, '과/와') + ' ' + T.h + jo(T, '은/는') + ' 가족 관계' + c.ctx; },

    associated_with: function (S, T, c) {
      if (c.concept) {
        if (!c.by) return S.h + ' — ‘' + T.h + '’ ' + c.ckind + '으로 분류됨 (' + NO_CLASSIFIER + ')' + c.ctx;
        return esc(c.by) + ' 측이 ' + S.h + jo(S, '을/를') + ' ‘' + T.h + '’ ' + c.ckind + '으로 분류함' + (c.attr ? ' (' + esc(ATTR_KO[c.attr] || c.attr) + ', 해석)' : ' (해석)') + c.ctx;
      }
      if (c.labelKo) return S.h + jo(S, '이/가') + ' ' + T.h + jo(T, '과/와') + ' ' + esc(c.labelKo) + ' 관계 (해석)' + c.ctx;
      return S.h + jo(S, '과/와') + ' ' + T.h + jo(T, '이/가') + ' 연관된 것으로 기록됨 (해석)' + c.ctx;
    }
  };

  var NAME_PARTICLES = { de: 1, del: 1, della: 1, delle: 1, dei: 1, degli: 1, di: 1, da: 1, do: 1, dos: 1, das: 1, du: 1, des: 1, la: 1, le: 1, van: 1, von: 1, der: 1, den: 1, ter: 1, ten: 1, zu: 1, zur: 1, zum: 1, af: 1, el: 1, al: 1, st: 1 };
  AAOS.nameSplit = function (name) {
    var k = String(name == null ? '' : name).trim().split(/\s+/), i = k.length - 1;
    if (i < 1) return { given: '', sur: k.join(' ') };
    while (i > 1 && NAME_PARTICLES[k[i - 1].toLowerCase().replace(/\.$/, '')]) i--;
    return { given: k.slice(0, i).join(' '), sur: k.slice(i).join(' ') };
  };
  AAOS.josa = function (name, pair) { return JOSA[pair][batchim(name) ? 0 : 1]; };
  function relSentence(e, selfId, extra) {
    var sid = e.source_id, tid = e.target, tn = byId[tid];
    function mk(id) { var raw = byId[id] ? byId[id].name : (textById[id] ? textById[id].title : id); return { r: raw, h: id === selfId ? '<b>' + esc(raw) + '</b>' : selLink(id, raw) }; }
    var S = mk(sid), T = (extra && extra.T) || mk(tid);
    var parts = (extra && extra.parts) || [];
    var c = { ctx: '', concept: !!(tn && tn.kind === 'concept'), by: e.attributed_by, attr: e.attribution, labelKo: e.label_ko, ckind: (tn && tn.concept_kind === 'group') ? '그룹' : '경향', role: e.type === 'taught_at' ? roleLabel(e) : '', person: isPersonish(tid) };
    if (!extra || !extra.parts) {
      if ((e.type === 'assistant_of' || e.type === 'diploma_under' || e.type === 'phd_under' || e.type === 'studied_with') && byId[sid] && byId[tid]) {
        var a = byId[sid].schools || [], b = byId[tid].schools || [], both = a.filter(function (x) { return b.indexOf(x) >= 0; });
        if (both.length === 1) parts.push(both[0]);
      }
      var y = c.concept && e.type === 'associated_with' ? '' : yShort(e); if (y) parts.push(y);
    }
    c.ctx = parts.length ? ' (' + esc(parts.join(', ')) + ')' : '';
    var f = REL_TPL[e.type];
    return f ? f(S, T, c) : S.h + ' → ' + esc(typeKo(e.type)) + ' → ' + T.h + c.ctx;
  }
  function yShort(e) {
    var a = yearInt(e.from), b = yearInt(e.to); if (a == null && b == null) return '';
    var inf = (e.from_basis === 'inferred' || e.to_basis === 'inferred') ? ', 추정' : '';
    if (a != null && b != null) return (a === b ? '' + a : a + '–' + (String(b).slice(0, 2) === String(a).slice(0, 2) ? String(b).slice(2) : b)) + inf;
    if (a == null && (e.type === 'diploma_under' || e.type === 'phd_under')) return b + inf;
    return (a != null ? a + '–' : '–' + b) + inf;
  }
  var CONF_ORD = { A: 0, B: 1, C: 2 };

  function isObs(e) { return /웹 보관본/.test((e && e.note_public) || ''); }
  AAOS.isObs = isObs;
  function obsYearText(e) {
    var a = yearInt(e.from), b = yearInt(e.to);
    if (a == null && b == null) return '연도 미기재';
    if (a != null && b != null) return a === b ? '' + a : a + '–' + b;
    return a != null ? a + '–' : '–' + b;
  }
  function obsYears(list) {
    var ys = [];
    list.slice().sort(function (x, y) { return (yStart(x.from || x.to) || 9999) - (yStart(y.from || y.to) || 9999); }).forEach(function (e) { var t = obsYearText(e); if (ys.indexOf(t) < 0) ys.push(t); });
    return ys.join('·');
  }

  function obsGroupHtml(list, official, tgtName) {
    var label = '웹 보관본 명단 관측 ' + list.length + '회 (' + esc(obsYears(list)) + ')' + (tgtName ? ' <span class="note">· ' + esc(tgtName) + '</span>' : '');
    var body = list.slice().sort(function (x, y) { return (yStart(x.from || x.to) || 9999) - (yStart(y.from || y.to) || 9999); }).map(function (e) {
      return '<div class="item obsitem" data-edge-key="' + esc(edgeKey(e)) + '">' + chip(e.conf) + ' <span class="note">' + esc(AAOS.format.yearsOf(e)) + '</span>' + noteBlock(e.note_public, e.notes) + sources(e) + '</div>';
    }).join('');
    if (official) return '<details class="obsbox"><summary><span class="obslab">근거 보강</span> ' + label + '</summary>' + body + '</details>';
    return '<details class="obsbox obsonly" open><summary>' + label + ' <span class="tag obsflag">재직 확인 시점(임용·퇴임일 아님)</span></summary>' + body + '</details>';
  }

  function splitObs(edges) {
    var rest = [], gs = {}, order = [];
    edges.forEach(function (e) {
      if (!isObs(e)) { rest.push(e); return; }
      var k = e.type + '|' + e.target; if (!gs[k]) { gs[k] = { key: k, type: e.type, target: e.target, list: [] }; order.push(k); }
      gs[k].list.push(e);
    });
    return { rest: rest, groups: order.map(function (k) { return gs[k]; }) };
  }
  function hasStatedFor(rest, g) { return rest.some(function (e) { return e.type === g.type && e.target === g.target && e.from_basis === 'stated' && (e.from || e.to); }); }
  function bestSource(e) {
    var list = (e.sources && e.sources.length) ? e.sources : [{ source: e.source, conf: e.conf }];
    var best = null;
    list.forEach(function (s) { if (!s.source) return; if (!best || (CONF_ORD[s.conf] != null ? CONF_ORD[s.conf] : 9) < (CONF_ORD[best.conf] != null ? CONF_ORD[best.conf] : 9)) best = s; });
    return best ? { url: best.source, conf: best.conf || e.conf } : { url: e.source, conf: e.conf };
  }
  var defEventSet = {};
  nodes.forEach(function (n) { if (n.kind === 'concept') (n.defining_events || []).forEach(function (x) { defEventSet[x] = 1; }); });

  var RANK_CAP = { 1: 0, 2: 0, 3: 9, 4: 0, 5: 0 }, SUM_MAX = 9;
  function summaryPicks(pid) {
    var cand = [], tenureBy = {};
    (edgesOf[pid] || []).forEach(function (e) {
      var out = e.source_id === pid, other = out ? e.target : e.source_id, t = e.type, tn = byId[e.target];
      if (t === 'assistant_of' || t === 'diploma_under' || t === 'phd_under') { cand.push({ rank: 1, e: e, out: out }); return; }
      if (t === 'studied_with') { cand.push({ rank: 1, lect: 1, e: e, out: out }); return; }
      if (out && t === 'associated_with' && tn && tn.kind === 'concept') { cand.push({ rank: 2, e: e, out: out }); return; }
      if (out && (t === 'participated_in' || t === 'curated') && defEventSet[e.target]) { cand.push({ rank: 2, e: e, out: out }); return; }
      if (out && TENURE_TYPES[t] && orgById[e.target] && orgById[e.target].schools && orgById[e.target].schools.length) {
        var sc = orgById[e.target].schools[0], lk = (e.role === 'lecturer' || e.role === 'guest_lecturer') ? sc + '|lect' : sc; (tenureBy[lk] = tenureBy[lk] || []).push(e); return;
      }
      if (t === 'partner_of' || t === 'coauthored_with') { cand.push({ rank: 4, e: e, out: out }); return; }
      if (t === 'associated_with') { cand.push({ rank: 5, e: e, out: out }); return; }
      cand.push({ rank: 5, e: e, out: out });
    });
    Object.keys(tenureBy).forEach(function (sc) {
      var sp = splitObs(tenureBy[sc]), obsGs = sp.groups, official = sp.rest.length > 0, obsOnly = !official;
      var pool = official ? sp.rest : tenureBy[sc];
      var es = pool.slice().sort(cmpEdge), best = es[0], yrs = [];
      es.slice().sort(function (a, b) { return (yStart(a.from || a.to) || 9999) - (yStart(b.from || b.to) || 9999); }).forEach(function (e) { var y = yShort(e); if (y) y = y.replace(/^–/, '?–').replace(/–$/, '–?'); if (y && yrs.indexOf(y) < 0) yrs.push(y); });
      cand.push({ rank: 3, lect: /\|lect$/.test(sc) ? 1 : 0, e: best, out: true, tenure: { school: sc.replace(/\|lect$/, ''), years: obsOnly ? [] : yrs, n: es.length, obs: obsGs, rest: sp.rest, obsOnly: obsOnly, obsYears: obsOnly ? obsYears(tenureBy[sc]) : '' } });
    });
    function oname(c) { return nm(c.e.source_id === pid ? c.e.target : c.e.source_id); }
    cand.sort(function (a, b) {
      return a.rank - b.rank || ((a.lect || 0) - (b.lect || 0)) || cmpEdge(a.e, b.e) || (b.out - a.out) || (oname(a) < oname(b) ? -1 : oname(a) > oname(b) ? 1 : 0) || (edgeKey(a.e) < edgeKey(b.e) ? -1 : 1);
    });
    var cnt = {}, picks = [];
    cand.forEach(function (c) { if (picks.length >= SUM_MAX) return; cnt[c.rank] = cnt[c.rank] || 0; if (cnt[c.rank] >= RANK_CAP[c.rank]) return; cnt[c.rank]++; picks.push(c); });
    return picks;
  }
  function cmpEdge(a, b) {
    var ca = CONF_ORD[a.conf] != null ? CONF_ORD[a.conf] : 9, cb = CONF_ORD[b.conf] != null ? CONF_ORD[b.conf] : 9;
    if (ca !== cb) return ca - cb;
    return (yStart(a.from || a.to) || 9999) - (yStart(b.from || b.to) || 9999);
  }

  var qOpen = {}, qSeq = 0;
  function quoteList(e) {
    var list = (e.sources && e.sources.length) ? e.sources : [{ source: e.source, quote: e.quote, conf: e.conf }];
    return list.filter(function (s) { return s.quote; });
  }
  function quoteBlock(e, relName) {
    var qs = quoteList(e); if (!qs.length) return '';
    var key = edgeKey(e) + '|' + e.type, open = !!qOpen[key], id = 'q' + (++qSeq);
    var full = qs.map(function (s) {
      return '<div class="qitem">' + (qs.length > 1 && s.conf ? chip(s.conf) : '') + '<span class="qtext">“' + esc(s.quote) + '”</span> ' + (s.source ? '<a class="srclink" href="' + safeUrl(s.source) + '" target="_blank" rel="noopener noreferrer">출처 ↗ ' + esc(s.source_label || host(s.source)) + '</a>' : '') + '</div>';
    }).join('');
    return '<div class="qprev" data-qkey="' + esc(key) + '">' +
      '<button type="button" class="qtog" data-qtog aria-expanded="' + open + '" aria-controls="' + id + '">' + (open ? '인용 접기' : '인용 보기') + '</button></div>' +
      '<div class="qfull" id="' + id + '"' + (open ? '' : ' hidden') + '><div class="qhead">‘' + esc(relName) + '’ 관계의 근거 인용</div>' + full + '</div>';
  }
  function sumRow(html, e, srcEdge, extra, noQuote) {
    var s = bestSource(srcEdge || e);
    return '<div class="sumrow' + (isInterp(e) ? ' int' : '') + '">' + factTag(isInterp(e)) + html + ' ' + chip(s.conf || e.conf) + ' ' + (s.url ? '<a class="srclink" href="' + safeUrl(s.url) + '" target="_blank" rel="noopener noreferrer">출처 ↗</a>' : '<span class="q">출처 없음</span>') + (noQuote ? '' : quoteBlock(srcEdge || e, typeKo((srcEdge || e).type))) + (extra || '') + '</div>';
  }

  var RANK_KO = { full: '정교수', associate: '부교수', assistant: '조교수' };
  function curBadge(n) {
    var c = n && n.current; if (!c) return null;
    var vis = c.visiting === true || c.rank === 'visiting', chk = c.checked || '확인일 미기재';
    var label = vis ? '객원 (' + (c.semester ? semKo(c.semester) + ', ' : '') + chk + ' 확인)' : '현직 (' + chk + ' 확인)';
    var rk = !vis && RANK_KO[c.rank] ? RANK_KO[c.rank] : '';
    return { vis: vis, label: label, rank: rk, title: c.title || '', org: c.org, source: c.source, checked: c.checked };
  }
  AAOS.curBadge = function (id) { return curBadge(byId[id]); };
  function curBlock(n) {
    var b = curBadge(n); if (!b) return '';
    var o = orgById[b.org], listOnly = AAOS.isListOnly(n.id);
    return '<div class="curbox"><span class="tag cur' + (b.vis ? ' vis' : '') + '">' + esc(b.label) + '</span> ' +
      (b.rank ? '<b>' + esc(b.rank) + '</b>' + (b.title ? ' · ' : '') : '') + (b.title ? esc(b.title) : '') +
      (o ? ' · ' + selLink(o.id, o.name) : '') + ' · ' + srcLink(b.source, '출처 ↗ ' + host(b.source)) +
      '<div class="note">공식 명단·인물 페이지 기준. 매년 다시 확인합니다.' + (listOnly ? ' 이 인물은 다른 인물과 이어진 기록이 없어 흐름도에는 놓지 않고 상단 “흐름도 밖 인물” 패널(현직 탭)에만 둡니다.' : '') + '</div></div>';
  }

  var TEACH_T = { assistant_of: ['조교로 일함', '조교로 일함'], diploma_under: ['졸업설계 지도를 받음', '졸업설계를 지도함'], phd_under: ['박사 과정 지도를 받음', '박사 과정을 지도함'], studied_with: ['배움', '가르침'] };
  var WITH_T = { partner_of: '파트너로 일함', coauthored_with: '공동 작업' }, GRP_MAX = 4;
  function moreWrap(rows, max) {
    if (rows.length <= max + 1) return rows.join('');
    return rows.slice(0, max).join('') + '<div class="hiddenmore" hidden>' + rows.slice(max).join('') + '</div><button type="button" class="more" data-more>더 보기 (+' + (rows.length - max) + ')</button>';
  }
  function relLine(e, label) {
    var s = bestSource(e), y = yShort(e);
    return '<div class="prel' + (isInterp(e) ? ' int' : '') + '"><span class="prl">' + (isInterp(e) ? factTag(true) : '') + esc(e.label_ko || label) + (y ? ' · ' + esc(y) : '') + ' ' + chip(s.conf || e.conf) + ' ' + (s.url ? '<a class="srclink" href="' + safeUrl(s.url) + '" target="_blank" rel="noopener noreferrer">출처 ↗</a>' : '<span class="q">출처 없음</span>') + '</span>' + quoteBlock(e, label) + '</div>';
  }
  function peopleGroup(key, title, sub, list) {
    if (!list.length) return '';
    var by = {}, ord = [];
    list.slice().sort(function (a, b) { return cmpEdge(a.e, b.e); }).forEach(function (x) { if (!by[x.id]) { by[x.id] = []; ord.push(x.id); } by[x.id].push(x); });
    ord.sort(function (a, b) { var ya = Math.min.apply(null, by[a].map(function (x) { return yStart(x.e.from || x.e.to) || 9999; })), yb = Math.min.apply(null, by[b].map(function (x) { return yStart(x.e.from || x.e.to) || 9999; })); return ya - yb || (nm(a) < nm(b) ? -1 : 1); });
    var rows = ord.map(function (id) {
      var o = byId[id];
      return '<div class="prow"><div class="pnm">' + selLink(id, nm(id)) + (o && o.name_ko ? ' <span class="pko">' + esc(o.name_ko) + '</span>' : '') + '</div>' + by[id].map(function (x) { return relLine(x.e, x.label); }).join('') + '</div>';
    });
    return '<section class="pgrp pg-' + key + '"><h3>' + title + ' <span class="note">' + ord.length + '명' + (sub ? ' · ' + sub : '') + '</span></h3>' + moreWrap(rows, GRP_MAX) + '</section>';
  }
  function personSummary(n) {
    var all = AAOS.model.edgesOf(n.id), g = { up: [], down: [], co: [] }, used = {};
    all.forEach(function (e) {
      var out = e.source_id === n.id, oid = out ? e.target : e.source_id; if (!isPersonish(oid)) return;
      var k = TEACH_T[e.type] ? (out ? 'up' : 'down') : WITH_T[e.type] ? 'co' : ''; if (!k) return;
      g[k].push({ id: oid, e: e, label: TEACH_T[e.type] ? TEACH_T[e.type][out ? 0 : 1] : WITH_T[e.type] }); used[edgeKey(e) + '|' + e.type] = 1;
    });
    var h = peopleGroup('up', '누구에게 배웠나', '조교로 일한 교수 포함', g.up) + peopleGroup('down', '누구를 가르쳤나', '조교 포함', g.down) + peopleGroup('co', '함께 일한 사람', '', g.co);
    if (!h) h = '<section class="pgrp"><p class="pnone">배우거나 가르치거나 함께 일한 사람의 기록이 아직 없습니다.</p></section>';
    var picks = summaryPicks(n.id), ten = [], etc = [];
    picks.forEach(function (c) {
      if (!c.tenure) return;
      var t = c.tenure, T = { r: t.school, h: esc(t.school) }, ex = { T: T, parts: t.obsOnly ? (t.obsYears ? ['관측 ' + t.obsYears] : []) : (t.years.length ? [t.years.join(', ')] : []) };

      var og = (t.obs || []).map(function (q) { return obsGroupHtml(q.list, hasStatedFor(t.rest || [], q), q.target !== c.e.target ? (orgById[q.target] ? orgById[q.target].name : q.target) : ''); }).join('');
      ten.push(sumRow(relSentence(c.e, n.id, ex), c.e, null, og, t.obsOnly));
    });
    if (ten.length) h += '<section class="pgrp pg-ten"><h3>재직</h3>' + ten.join('') + '</section>';
    all.slice().sort(cmpEdge).forEach(function (e) {
      if (used[edgeKey(e) + '|' + e.type]) return;
      if (TENURE_TYPES[e.type] && e.source_id === n.id && orgById[e.target] && (orgById[e.target].schools || []).length) return;
      etc.push(sumRow(relSentence(e, n.id), e));
    });
    if (etc.length) h += '<section class="pgrp pg-etc"><h3>그 밖의 기록 <span class="note">' + etc.length + '건 · 사무소, 전시, 경향</span></h3>' + moreWrap(etc, 3) + '</section>';
    var cc = { A: 0, B: 0, C: 0 }; all.forEach(function (e) { if (cc[e.conf] != null) cc[e.conf]++; });
    return h + '<div class="evidline" title="이 인물의 공개 관계를 확신도별로 센 값(해석 층 포함, 검증 전 단서 제외)">근거: A ' + cc.A + ' · B ' + cc.B + ' · C ' + cc.C + '</div>';
  }

  function mapBtn(wid) { return '<button type="button" class="wmap" data-showmap="' + esc(wid) + '">' + glyphSvg('invtriangle', 11, '#8E3720', '#8E3720') + '지도에서 보기</button>'; }
  function personWorks(n) {
    var ws = worksOfPerson(n.id).slice();
    var on = ws.filter(function (w) { return !!w.coords; }).length, apx = ws.filter(function (w) { return !w.coords && w.approx; }).length;
    var h = '<details class="psec sumbox workbox" data-sec="works"' + (secIsOpen('works') ? ' open' : '') + '><summary class="sumttl">작품 <span class="note">· ' + ws.length + '건 (지도 위 ' + on + ')</span></summary>';
    if (!ws.length) return h + '<div class="sumrow q">등록된 작품 없음</div></details>';
    ws.sort(function (a, b) { return (yStart(a.years || a.year) || 9999) - (yStart(b.years || b.year) || 9999) || (a.title < b.title ? -1 : 1); });
    h += '<div class="worksum">설계한 작품 <b>' + ws.length + '</b> · 지도 위 <b>' + on + '</b> · 위치 미확정 <b>' + (ws.length - on - apx) + '</b>' + (apx ? ' · 대략 위치 <b>' + apx + '</b>' : '') + '</div>';
    function row(w) {
      return '<div class="sumrow wrow"><div>' + selLink(w.id, w.title_ko || w.title) + ' <span class="note">' + esc((yearOr(w.years, '') || yearOr(w.year, '연도 미상')) + (w.coords && w.place ? ' · ' + w.place : '')) + '</span></div>' +
        '<div class="wstat">' + (w.coords ? mapBtn(w.id) : w.approx ? '<span class="wnomap">대략 위치 · ' + esc(w.approx.name) + ' 일대 (정확한 주소 미확정)</span> ' + mapBtn(w.id) : '<span class="wnomap">지도에 없음 · 위치 미확정</span>' + (w.place ? ' <span class="wcity">도시: ' + esc(w.place) + ' (정확한 주소 미확정)</span>' : '')) + '</div></div>';
    }
    h += ws.slice(0, 6).map(row).join('');
    if (ws.length > 6) h += '<div class="hiddenmore" hidden>' + ws.slice(6).map(row).join('') + '</div><button class="more" data-allworks="' + (ws.length - 6) + '">모두 보기 (+' + (ws.length - 6) + ')</button>';
    return h + '</details>';
  }

  var DESC_REL_KO = { assistant_of: '조교', diploma_under: '졸업설계 지도' };
  function descBlock(n) {
    var ds = descendants(n.id), tc = descTier(ds.length), cf = ['A', 'B', 'C'].filter(function (c) { return !state.filters.conf[c]; });
    var h = '<h3 class="sub">후속 계보 (' + ds.length + '명)</h3><div class="sizeline">후속 계보 수 ' + ds.length + '명 → (후속 계보 수 기준) 이름 크기 ' + tc + '단계. 한 단계로 이어진 조교·지도 학생·사무소 출신만 세며, 중요도 평가가 아닙니다.' + (cf.length ? ' (확신도 ' + cf.join('·') + ' 숨김 적용)' : '') + '</div>';
    if (!ds.length) return h + empty('기록된 후속 계보 없음');
    ds.sort(function (a, b) { var x = nm(a.id).toLowerCase(), y = nm(b.id).toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
    return h + '<div class="desclist">' + ds.map(function (d) {
      var rs = d.rels.map(function (r) { return r === 'office' ? '사무소 출신' + d.vias.map(function (v) { return (orgById[v] ? orgById[v].name : v); }).map(function (x) { return ' · ' + esc(x); }).join('') : DESC_REL_KO[r]; }).join(', ');
      return '<div class="item">' + selLink(d.id, nm(d.id)) + ' <span class="note">' + rs + '</span></div>';
    }).join('') + '</div>';
  }
  function personPanel(n) {
    var ns = nameSize(n.id), h = head(n);
    h += '<div class="meta">' + esc(n.born || '생년 미상') + (n.born || n.died ? ' – ' + esc(n.died || '') : '') + (n.field && n.field.length ? ' · ' + esc(n.field.map(function (f) { return vocab('field', f); }).join(', ')) : '') + '</div>';
    h += '<div>' + schoolPills(n.schools) + '</div>';
    if (AAOS.permalinks()) h += '<div class="permalink"><a href="/people/' + encodeURIComponent(n.id) + '/">고정 주소 페이지</a></div>';
    if (n.registration_basis) { var hasPP = AAOS.model.edgesOf(n.id).some(function (e) { var o = byId[e.source_id === n.id ? e.target : e.source_id]; return o && (o.kind === 'person' || o.kind === 'stub'); }); h += '<div class="meta regline">' + (/^P13/.test(n.registration_basis) ? 'ETH 역대 교수 명단으로 등록' : '1970–89 연보 등록') + (hasPP ? '' : ', 다른 인물과의 연결은 아직 없음') + '</div>'; }
    h += curBlock(n);
    h += personSummary(n);
    if (AAOS.profileBox) h += AAOS.profileBox(n);
    h += personWorks(n);

    h += '<details class="pdetails"><summary>자세히 보기 <span class="note">관계 수 · Wikidata · 재직 원문 · 전체 관계 · 경향 · 작품 · 텍스트</span></summary>';
    h += '<div class="sizeline">이 아카이브에 기록된 관계 ' + ns.degree + '건 → 이름 크기 ' + ns.tier + '단계. 관계 수 ≠ 중요도: 관계 수는 중요도가 아니라 기록량입니다.</div>';
    h += descBlock(n);
    h += websiteHtml(n.website);
    if (n.wikidata) h += '<div class="meta">Wikidata: ' + wdLink(n.wikidata) + '</div>';

    var tn = tenures(n.id), tl = '';
    Object.keys(tn).forEach(function (sc) {
      var tsp = splitObs(tn[sc].map(function (s) { return s.edge; })), restSet = {}; tsp.rest.forEach(function (e) { restSet[edgeKey(e) + '|' + e.to] = 1; });
      tn[sc].forEach(function (s) {
        if (isObs(s.edge)) return;
        var st = schoolStyle(sc), o = byId[s.org];
        tl += '<div class="item" data-edge-key="' + esc(edgeKey(s.edge)) + '">' + chip(s.conf) + glyphSvg(st.shape, 12, st.color) + ' <b>' + esc(sc) + '</b> · ' + esc((s.type === 'taught_at' && roleLabel(s.edge)) || typeKo(s.type)) + (o ? ' · ' + selLink(o.id, o.name) : '') + '<br>' + esc(AAOS.format.yearsOf(s.edge)) + (s.a == null && s.b == null ? ' <span class="q">(흐름도에 배치하지 않음)</span>' : '') + '<br>' + srcLink(s.source) + (s.quote ? '<div class="q">“' + esc(s.quote) + '”</div>' : '') + noteBlock(s.edge.note_public, s.edge.notes) + '</div>';
      });
      tsp.groups.forEach(function (g) {
        var st = schoolStyle(sc), o = byId[g.target];
        tl += '<div class="item obsrow">' + glyphSvg(st.shape, 12, st.color) + ' <b>' + esc(sc) + '</b> · ' + esc(typeKo(g.type)) + (o ? ' · ' + selLink(o.id, o.name) : '') + obsGroupHtml(g.list, hasStatedFor(tsp.rest, g), '') + '</div>';
      });
    });
    h += secd('tenure', '재직', (AAOS.isPreAxis(n.id) ? '<div class="note">연도가 적힌 재직이 모두 1950년(흐름도 연도 축의 시작) 앞에서 끝나 흐름도에는 그리지 않고, 상단 “흐름도 밖 인물” 패널에 둡니다.</div>' : '') + (tl || empty('학교 소속 재직 기록 없음')), ' ' + factTag(false));

    var all = AAOS.model.edgesOf(n.id).slice().sort(function (a, b) { return (yStart(a.from) || 9999) - (yStart(b.from) || 9999); });
    var rels = all.filter(function (e) { return !(e.type === 'associated_with' && e.source_id === n.id && byId[e.target] && byId[e.target].kind === 'concept') && !(TENURE_TYPES[e.type] && e.source_id === n.id && orgById[e.target] && orgById[e.target].schools.length); });
    var rsp = splitObs(rels);
    h += secd('rels', '관계 (' + rels.length + ')', rels.length ? rsp.rest.map(function (e) { return relItem(e, n.id); }).join('') + rsp.groups.map(function (g) { return '<div class="item obsrow">' + relSentence(g.list[0], n.id, { parts: [] }) + obsGroupHtml(g.list, hasStatedFor(rsp.rest, g), '') + '</div>'; }).join('') : empty('재직 외 관계 없음'));

    var ca = all.filter(function (e) { return e.type === 'associated_with' && e.source_id === n.id && byId[e.target] && byId[e.target].kind === 'concept'; });
    var cs = '';
    ca.forEach(function (e) {
      cs += '<div class="item" data-edge-key="' + esc(edgeKey(e)) + '">' + chip(e.conf) + selLink(e.target, byId[e.target].name) + ' ' + esc(byId[e.target].name_ko || '') +
        '<br>누가 불렀나: ' + esc(e.attributed_by || NO_CLASSIFIER) + ' <span class="q">(' + esc(ATTR_KO[e.attribution] || e.attribution || '') + ')</span><br>' + srcLink(e.source) + (e.quote ? '<div class="q">“' + esc(e.quote) + '”</div>' : '') + '</div>';
    });

    tendencies.concat(nodes.filter(function (x) { return x.kind === 'concept' && x.concept_kind !== 'tendency'; })).forEach(function (c) {
      var ci = conceptInfo(c.id); if (!ci || !ci.step1[n.id]) return;
      cs += '<div class="item">' + factTag(false) + selLink(c.id, c.name) + ' 정의 사실: ' + ci.step1[n.id].map(function (x) { return esc(typeKo(x.type)) + ' → ' + esc(byId[x.target] ? byId[x.target].name : (textById[x.target] ? textById[x.target].title : x.target)); }).join(', ') + '</div>';
    });
    h += secd('tend', '경향', cs || empty('경향으로 귀속되거나 경향 정의 사건에 참여한 기록 없음'), ' ' + factTag(true));

    var ws = worksOfPerson(n.id);
    h += secd('worksall', '작품 (' + ws.length + ')', ws.length ? ws.map(function (w) { return '<div class="item">' + chip(w.conf) + selLink(w.id, w.title_ko || w.title) + ' <span class="note">' + esc(w.title_ko ? w.title : '') + '</span><br>' + esc(yearOr(w.years, '') || yearOr(w.year, '연도 미상')) + ' · ' + esc(vocab('status', w.status)) + (w.place ? ' · ' + esc(w.place) : '') + '<br>' + srcLink(w.source) + '</div>'; }).join('') : empty('등록된 작품 없음'));

    var tx = n.texts || [], first = tx.slice(0, 8), rest = tx.slice(8);
    function trow(t) { return '<div class="item">' + esc(t.year || '?') + ' · ' + (t.url ? '<a href="' + safeUrl(t.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t.title) + ' ↗</a>' : esc(t.title)) + (t.venue ? ' <span class="note">· ' + esc(byId[t.venue] ? byId[t.venue].name : t.venue) + '</span>' : '') + (t.role_unsure ? ' <span class="note">(저자/편자 미확정)</span>' : '') + '</div>'; }
    h += secd('texts', '텍스트 (' + tx.length + ')', tx.length ? first.map(trow).join('') + (rest.length ? '<div class="hiddenmore" hidden>' + rest.map(trow).join('') + '</div><button class="more" data-more>더 보기 (' + rest.length + ')</button>' : '') : empty('연결된 텍스트 없음'));

    if (state.filters.leads && AAOS.model.leads().length) {
      var ls = AAOS.model.leads().filter(function (l) { return (l.subject === n.id || l.object === n.id) && l.status !== 'rejected'; });
      if (ls.length) h += sec('미검증 단서 (' + ls.length + ')', ls.map(function (l) { return '<div class="item"><span class="tag int">미검증</span>' + esc(nm(l.subject)) + ' · ' + esc(typeKo(l.type)) + ' · ' + esc(nm(l.object)) + '<div class="q">' + esc(l.claim_text) + ' (출처 구분: ' + esc(vocab('lead', l.origin)) + ', ' + esc(vocab('lead', l.status)) + ')</div></div>'; }).join(''));
    }
    if (n.note_public || n.notes) h += sec('메모', noteBlock(n.note_public, n.notes));
    return h + '</details>';
  }
  function stubPanel(n) {
    return head(n, null) + '<div class="meta">아직 항목이 없는 ' + esc(vocab('kind', n.type) || '대상') + (n.external_person ? ' · 이 묶음 밖의 인물' : '') + '</div>' + noteBlock(null, n.why) +
      sec('이 이름과 연결된 관계 (' + AAOS.model.edgesOf(n.id).length + ')', AAOS.model.edgesOf(n.id).map(function (e) { return relItem(e, n.id); }).join('') || empty('없음'));
  }
  function memberList(list, selfId) {
    return list.map(function (e) { return relItem(e, selfId); }).join('') || empty('없음');
  }
  function orgPanel(n) {
    var h = head(n);
    h += '<div class="kindline">' + glyphSvg('hexagon', 14, 'none', '#171512') + '기관 · ' + esc(vocab('org', n.org_kind)) + (n.city ? ' · ' + esc(n.city) : '') + '</div>';
    h += '<div class="meta">' + esc(yearOr(n.founded, '?')) + ' ~ ' + esc(yearOr(n.dissolved, '')) + (n.parent && byId[n.parent] ? ' · 상위: ' + selLink(n.parent, byId[n.parent].name) : '') + '</div>';
    if (n.schools && n.schools.length) h += '<div>' + schoolPills(n.schools) + '</div>';
    h += websiteHtml(n.website);
    if (n.wikidata) h += '<div class="meta">Wikidata: ' + wdLink(n.wikidata) + '</div>';
    var es = AAOS.model.edgesOf(n.id).slice().sort(function (a, b) { return (yStart(a.from) || 9999) - (yStart(b.from) || 9999); });
    h += sec('연결된 관계 (' + es.length + ')', memberList(es, n.id));
    h += sec('출처', (n.sources || []).map(function (u) { return '<div class="item">' + srcLink(u, u) + '</div>'; }).join('') || empty('출처 없음'));
    if (n.note_public || n.notes) h += sec('메모', noteBlock(n.note_public, n.notes));
    return h;
  }
  function eventPanel(n) {
    var h = head(n);
    h += '<div class="kindline">' + glyphSvg('diamond', 14, '#8E3720', '#8E3720') + '사건 · ' + esc(vocab('event', n.event_kind)) + ' · ' + esc(n.year || '') + (n.place ? ' · ' + esc(n.place) : '') + '</div>';
    if (n.org && byId[n.org]) h += '<div class="meta">기관: ' + selLink(n.org, byId[n.org].name) + '</div>';
    if (n.url) h += '<div class="meta">' + srcLink(n.url, '링크 ↗ ' + host(n.url)) + '</div>';
    if (n.quote) h += '<div class="q">“' + esc(n.quote) + '”</div>';
    var defs = nodes.filter(function (c) { return c.kind === 'concept' && (c.defining_events || []).indexOf(n.id) >= 0; });
    if (defs.length) h += sec('이 사건이 정의한 경향', defs.map(function (c) { return '<div class="item">' + selLink(c.id, c.name) + '</div>'; }).join(''));
    var es = AAOS.model.edgesOf(n.id);
    h += sec('데이터 안의 참여 관계 (' + es.length + ')', memberList(es, n.id), ' ' + factTag(false));
    if (n.participants_as_stated && n.participants_as_stated.length) h += sec('출처에 적힌 참여자 (' + n.participants_as_stated.length + ')', '<div class="item">' + n.participants_as_stated.map(esc).join(', ') + (n.participants_source ? '<br>' + srcLink(n.participants_source) : '') + noteBlock(null, n.participants_source_note) + '</div>');
    if (n.catalogue) { var t = textById[n.catalogue]; h += sec('도록', '<div class="item">' + esc(t ? t.title : n.catalogue) + '</div>'); }
    h += sec('출처', (n.sources || []).map(function (u) { return '<div class="item">' + srcLink(u, u) + '</div>'; }).join('') || empty('출처 없음'));
    if (n.note_public || n.notes) h += sec('메모', noteBlock(n.note_public, n.notes));
    return h;
  }

  function conceptNamers(n) {
    var by = {}, order = [], EVK = { exhibition: '전시' }, TXK = { catalogue: '도록' };
    function add(pid, r) { if (!by[pid]) { by[pid] = { pid: pid, reasons: [] }; order.push(pid); } by[pid].reasons.push(r); }
    (n.defining_events || []).forEach(function (eid) {
      var ev = byId[eid]; if (!ev) return;
      edges.forEach(function (e) {
        if (e.type !== 'curated' || e.target !== eid || !byId[e.source_id] || byId[e.source_id].kind !== 'person') return;
        var s = bestSource(e);
        add(e.source_id, { act: (EVK[ev.event_kind] || '사건') + ' 기획', year: ev.year, full: (ev.year || '') + ' ‘' + ev.name + '’ ' + (EVK[ev.event_kind] || '사건') + ' 기획', conf: e.conf, url: s.url, y: yStart(ev.year) || 9999 });
      });
    });
    (n.defining_texts || []).forEach(function (tid) {
      var t = textById[tid]; if (!t) return;
      (textAuthors[tid] || []).forEach(function (pid) {
        add(pid, { act: (TXK[t.kind] || '텍스트') + ' 저술', year: t.year, full: (t.year || '') + ' ‘' + t.title + '’ ' + (TXK[t.kind] || '텍스트') + ' 저술' + (t.role_unsure ? ' (저자/편자 미확정)' : ''), conf: null, url: t.url, y: yStart(t.year) || 9999 });
      });
    });
    order.forEach(function (pid) { by[pid].reasons.sort(function (a, b) { var ca = a.conf ? CONF_ORD[a.conf] : 3, cb = b.conf ? CONF_ORD[b.conf] : 3; return ca - cb || a.y - b.y; }); });
    return order.map(function (p) { return by[p]; }).sort(function (a, b) { var ra = a.reasons[0], rb = b.reasons[0], ca = ra.conf ? CONF_ORD[ra.conf] : 3, cb = rb.conf ? CONF_ORD[rb.conf] : 3; return ca - cb || a.reasons[0].y - b.reasons[0].y || (nm(a.pid) < nm(b.pid) ? -1 : 1); });
  }

  var PERSON_NAMES = null;
  function attrSubject(w) {
    var t = w.text || '', none = !w.edges[0] || !w.edges[0].attributed_by;
    if (none) return { html: '<b>' + NO_CLASSIFIER + '</b>', year: '' };
    if (!PERSON_NAMES) PERSON_NAMES = nodes.filter(function (x) { return x.kind === 'person' && x.name; }).sort(function (a, b) { return b.name.length - a.name.length; });
    var pre = t.split('(')[0], ym = pre.match(/\b(1[5-9]\d\d|20\d\d)\b/), year = ym ? ym[1] : '';
    if (!year) { var fr = w.edges.map(function (e) { return yStart(e.from); }).filter(function (v) { return v != null; }); if (fr.length) year = String(Math.floor(Math.min.apply(null, fr))); }
    for (var i = 0; i < PERSON_NAMES.length; i++) if (t.indexOf(PERSON_NAMES[i].name) >= 0) return { html: '<b class="who">' + selLink(PERSON_NAMES[i].id, PERSON_NAMES[i].name) + '</b>', year: year };
    var head = pre.split(',')[0].replace(/\s*\b(1[5-9]\d\d|20\d\d)\b\s*$/, '').trim();
    return { html: '<b class="who">' + esc(head || t) + '</b>', year: year };
  }

  function attrGroups(list) {
    var gs = [], idx = {};
    list.forEach(function (w) {
      var sj = attrSubject(w), none = !w.edges[0] || !w.edges[0].attributed_by;
      var key = none ? '__none__' + w.attribution : sj.html.replace(/<[^>]*>/g, '') + '|' + sj.year;
      var g = idx[key]; if (!g) { g = idx[key] = { sj: sj, attribution: w.attribution, none: none, srcs: [], tg: {}, order: [] }; gs.push(g); }
      g.srcs.push(w);
      w.persons.forEach(function (p, i) { if (!g.tg[p]) { g.tg[p] = []; g.order.push(p); } g.tg[p].push({ conf: w.conf[i], text: w.text }); });
    });
    return gs;
  }
  function attrRow(g) {
    var srcs = g.srcs.map(function (w) {
      var s = bestSource(w.edges[0]);
      return '<div class="a2 note">' + (g.none ? '' : esc(w.text) + ' ') + (s.url ? '<a class="srclink" href="' + safeUrl(s.url) + '" target="_blank" rel="noopener noreferrer">출처 ↗</a>' : '<span class="q">출처 없음</span>') + '</div>';
    }).join('');
    var tgs = g.order.map(function (p) {
      var xs = g.tg[p], best = xs[0].conf;
      xs.forEach(function (x) { if ((CONF_ORD[x.conf] != null ? CONF_ORD[x.conf] : 9) < (CONF_ORD[best] != null ? CONF_ORD[best] : 9)) best = x.conf; });
      var differ = xs.some(function (x) { return x.conf !== best; });
      var c = chip(best);
      if (differ) c = '<span title="' + esc('출처별 확신도: ' + xs.map(function (x) { return x.conf + ' (' + x.text + ')'; }).join(' / ') + ' — 가장 높은 것을 표시') + '">' + c + '</span>';
      return selLink(p) + ' ' + c;
    }).join(' · ');
    return '<div class="sumrow int arow">' +
      '<div class="a1">' + g.sj.html + (g.sj.year ? ' <span class="ayr">' + esc(g.sj.year) + '</span>' : '') + (g.attribution === 'self' ? ' <span class="note">(본인)</span>' : '') + '</div>' +
      srcs + '<div class="a3"><span class="note">분류한 대상:</span> ' + tgs + '</div></div>';
  }
  function conceptPanel(n) {
    var ci = conceptInfo(n.id), h = head(n);
    var cst = AAOS.codes.conceptStyle(n.id), cpid = 'pn' + Math.random().toString(36).slice(2, 7);
    h += '<div class="kindline"><svg width="26" height="16" aria-hidden="true" style="vertical-align:middle;margin-right:6px"><defs>' + AAOS.codes.conceptPattern(n.id, cpid, 'dark') + '</defs><rect x="1" y="1" width="24" height="14" rx="7" fill="url(#' + cpid + ')" stroke="' + cst.color + '" stroke-width="1.6" stroke-dasharray="' + cst.dash + '" stroke-linecap="' + cst.cap + '"/></svg>경향 덩어리 · 해석 층 · ' + esc(vocab('concept', n.concept_kind)) + ' · ' + cst.name + '</div>';

    var nms = conceptNamers(n);
    h += '<div class="lead"><b>이 이름을 붙인/쓴 사람</b> <span class="note">(데이터상 이 이름의 전시 기획자·도록 저자만)</span></div>';
    if (nms.length) {
      h += nms.map(function (x) {
        var g = {}, ord = [];
        x.reasons.forEach(function (r) { if (!g[r.act]) { g[r.act] = []; ord.push(r.act); } if (r.year && g[r.act].indexOf(r.year) < 0) g[r.act].push(r.year); });
        ord.forEach(function (a) { g[a].sort(); }); var br = x.reasons[0];
        return '<div class="sumrow">' + selLink(x.pid) + ' <span class="note">' + esc(ord.map(function (a) { return a + (g[a].length ? ' ' + g[a].join('·') : ''); }).join(' · ')) + '</span> ' + (br.conf ? chip(br.conf) + ' ' : '') + (br.url ? '<a class="srclink" href="' + safeUrl(br.url) + '" target="_blank" rel="noopener noreferrer">출처 ↗</a>' : '') + '</div>';
      }).join('');
    } else h += '<div class="sumrow"><b>자료 없음</b> <span class="note">· 정의 출처만 있음:</span> ' + srcLink(n.definition_source, '출처 ↗') + '</div>';

    var s1 = ci ? Object.keys(ci.step1) : [];
    h += '<h3 class="sub">직접 참여 ' + factTag(false) + ' <span class="note">전시 기획·참여, 도록 저술 (' + s1.length + '명)</span></h3>';
    h += s1.map(function (p) {
      var xs = ci.step1[p], ty = [], bestE = null;
      xs.forEach(function (x) { var k = typeKo(x.type); if (ty.indexOf(k) < 0) ty.push(k); if (x.edge && (!bestE || cmpEdge(x.edge, bestE) < 0)) bestE = x.edge; });
      var s = bestE ? bestSource(bestE) : { url: xs[0].text && xs[0].text.url, conf: null };
      return '<div class="sumrow">' + selLink(p) + ' <span class="note">' + esc(ty.join(' · ')) + '</span> ' + (s.conf ? chip(s.conf) + ' ' : '') + (s.url ? '<a class="srclink" href="' + safeUrl(s.url) + '" target="_blank" rel="noopener noreferrer">출처 ↗</a>' : '') + '</div>';
    }).join('') || '<div class="sumrow q">없음</div>';

    var who = ci ? ci.who.slice().sort(function (a, b) { return cmpEdge(a.edges[0], b.edges[0]); }) : [];
    var w2 = attrGroups(who.filter(function (w) { return w.attribution !== 'scholarly'; })), w3 = attrGroups(who.filter(function (w) { return w.attribution === 'scholarly'; }));
    h += '<h3 class="sub">당시 이 이름을 쓴 사람 ' + factTag(true) + ' <span class="note">동시대 귀속 · ② (' + w2.length + ')</span></h3>' + (w2.map(attrRow).join('') || '<div class="sumrow"><b>자료 없음</b></div>');
    h += '<h3 class="sub">나중에 분류한 연구자 ' + factTag(true) + ' <span class="note">학술 귀속 · ③ (' + w3.length + ')</span></h3>' + (w3.map(attrRow).join('') || '<div class="sumrow"><b>자료 없음</b></div>');

    h += '<details class="pdetails"><summary>자세히 보기 <span class="note">이름 근거 전체 · 정의 출처 · 시간 범위 · 3단 구조 · 정의 사건·텍스트</span></summary>';
    if (nms.length) h += sec('이 이름을 붙인/쓴 근거 (전체)', nms.map(function (x) { return '<div class="item">' + selLink(x.pid) + x.reasons.map(function (r) { return '<br>' + esc(r.full) + ' ' + (r.conf ? chip(r.conf) + ' ' : '') + (r.url ? '<a class="srclink" href="' + safeUrl(r.url) + '" target="_blank" rel="noopener noreferrer">출처 ↗</a>' : ''); }).join('') + '</div>'; }).join(''));
    if (n.quote) h += '<div class="q">“' + esc(n.quote) + '”</div>';

    if ((n.other_names || []).length) h += sec('다른 이름', n.other_names.map(function (o) { return '<div class="item"><b>' + esc(o.label) + '</b> ' + chip(o.conf) + ' <span class="note">· 이 이름을 쓴 사람: ' + esc(o.used_by) + (o.reported_by ? ' (전한 출처: ' + esc(o.reported_by) + ')' : '') + '</span> ' + srcLink(o.source) + '<div class="q">“' + esc(o.quote) + '”</div>' + (o.note_public ? '<div class="note">' + esc(o.note_public) + '</div>' : '') + '</div>'; }).join(''));
    h += sec('정의 출처', '<div class="item">' + srcLink(n.definition_source) + noteBlock(null, n.definition_source_note) + '</div>');
    if (ci && ci.range) {
      h += sec('시간 위 범위 (사실에서만)', '<div class="item"><b>' + ci.range.from + '–' + ci.range.to + '</b> <span class="note">귀속 연도는 위치에 쓰지 않음</span></div>' +
        ci.parts.map(function (p) { return '<div class="item"><span class="pill">' + esc({ event: '사건', relation: '사실 관계', text: '텍스트', period: '정의 기간' }[p.kind]) + '</span>' + esc(p.label) + '</div>'; }).join('') +
        (n.defining_period ? '<div class="item">' + srcLink(n.defining_period.source, '정의 기간 출처 ↗ ' + host(n.defining_period.source)) + '<div class="q">“' + esc(n.defining_period.quote) + '”</div></div>' : ''));
    } else h += sec('시간 위 범위', empty('범위를 정할 사실 연도가 없어 흐름도에 덩어리를 그리지 않음'));
    if (ci && ci.who.length) h += sec('누가 묶었나 (귀속, 해석)', ci.who.map(function (w) { return '<div class="item">' + factTag(true) + esc(w.text) + ' <span class="q">(' + esc(ATTR_KO[w.attribution] || w.attribution || '') + ')</span><br>→ ' + w.persons.map(function (p, i) { return selLink(p) + ' ' + chip(w.conf[i]); }).join(', ') + '</div>'; }).join(''));
    h += sec('①사실로 연결된 인물 (' + s1.length + ')', s1.map(function (p) { return '<div class="item">' + selLink(p) + ' <span class="note">' + ci.step1[p].map(function (x) { return esc(typeKo(x.type)); }).join(', ') + '</span></div>'; }).join('') || empty('없음'), ' ' + factTag(false));
    var ts = meta.tendency_stats && meta.tendency_stats[n.id];
    if (ts) h += sec('3단 구조 건수', '<div class="item">① 사실 ' + ts.step1_facts + '건(' + ts.step1_persons + '명)<br>② 동시대·본인 귀속 ' + ts.step2_total + '건<br>③ 후대 연구자 귀속 ' + ts.step3_scholarly + '건</div>');
    if ((n.defining_events || []).length) h += sec('정의 사건', n.defining_events.map(function (id) { return '<div class="item">' + selLink(id, byId[id] ? byId[id].name + ' (' + byId[id].year + ')' : id) + '</div>'; }).join(''));
    if ((n.defining_texts || []).length) h += sec('정의 텍스트', n.defining_texts.map(function (id) { var t = textById[id]; return '<div class="item">' + (t ? (t.url ? srcLink(t.url, (t.year || '') + ' ' + t.title + ' ↗') : esc(t.title)) : esc(id) + ' <span class="note">(저자가 이 데이터에 없음)</span>') + '</div>'; }).join(''));
    if (n.note_public || n.notes) h += sec('메모', noteBlock(n.note_public, n.notes));
    return h + '</details>';
  }
  function workPanel(w) {
    var h = '<button class="close" data-close>닫기</button><h2>' + esc(w.title) + '</h2>' + (w.title_ko ? '<div class="ko">' + esc(w.title_ko) + '</div>' : '');
    h += '<div class="kindline">' + glyphSvg('invtriangle', 14, 'none', '#171512') + '작품 · ' + esc(vocab('status', w.status)) + '</div>';

    h += '<div class="locline ' + (w.coords ? 'on' : w.approx ? 'apx' : 'off') + '">' + (w.coords
      ? '<b>위치: 확인됨</b> (' + srcLink(w.coords.source, '좌표 출처 ↗') + ') ' + mapBtn(w.id)
      : w.approx ? '<b>위치: 대략(' + esc(w.approx.name) + ' 일대)</b> — 정확한 주소 미확정 · ' + srcLink(w.source, '출처 ↗') + ' ' + mapBtn(w.id)
      : '<b>위치: 미확정</b> — ' + esc(w.coords_note_public || '주소 자료를 아직 찾지 못함')) + '</div>';
    if (!w.coords && w.coords_note) h += noteBlock(null, w.coords_note);
    h += '<div class="meta">' + chip(w.conf) + esc(yearOr(w.years, '') || yearOr(w.year, '연도 미상')) + (w.place ? ' · ' + esc(w.place) : '') + '</div>';
    var des = (w.designed_by || []).concat(w.people.filter(function (p) { return (w.designed_by || []).indexOf(p) < 0; }));
    h += sec('설계', des.map(function (id) { return '<div class="item">' + selLink(id, byId[id] ? byId[id].name : id) + '</div>'; }).join('') || empty('설계자 기록 없음'));
    h += sec('출처', '<div class="item">' + srcLink(w.source) + '</div>');
    if (!w.coords && w.approx) h += sec('대략 위치', '<div class="item">' + esc(w.approx.name) + (w.approx.kind === 'muni' ? ' 자치체 경계(swisstopo swissBOUNDARIES3D)' : ' 도시 중심 점 주변 점선 원(고정 반경, 시 경계 아님)') + ' · 출처에 적힌 지명 “' + esc(w.place || '') + '”<br>' + srcLink(w.approx.src, '지명·경계 근거 ↗ ' + host(w.approx.src)) + '</div>');
    if (w.coords) h += sec('좌표', '<div class="item">' + esc(w.coords.lat) + ', ' + esc(w.coords.lon) + ' · 정밀도 ' + esc(vocab('precision', w.coords.precision) || '?') + '<br>' + srcLink(w.coords.source, '좌표 출처 ↗ ' + host(w.coords.source)) + (AAOS.coordCredit(w.coords.source) ? '<br><span class="note">' + AAOS.coordCredit(w.coords.source).html + '</span>' : '') + '</div>');
    if (w.wikidata) h += '<div class="meta">Wikidata: ' + wdLink(w.wikidata) + '</div>';
    return h;
  }
  function idlePanel() {
    var top = nodes.filter(function (n) { return n.kind === 'person' && !AAOS.isOutside(n.id); }).sort(function (a, b) { return nameSize(b.id).degree - nameSize(a.id).degree || (a.name < b.name ? -1 : 1); }).slice(0, 12);
    return '<h2 class="idlettl">누구부터 볼까요?</h2><p class="meta">이름을 누르면 누구에게 배우고 누구를 가르쳤는지 이 자리에 나옵니다.</p>' +
      '<div class="idlechips">' + top.map(function (n) { var st = personStyle(n); return '<button type="button" class="idlechip" data-sel="person:' + esc(n.id) + '">' + glyphSvg(st.shape, 12, st.color) + '<span><b>' + esc(n.name) + '</b>' + (n.name_ko ? '<i>' + esc(n.name_ko) + '</i>' : '') + '</span></button>'; }).join('') + '</div>' +
      '<p class="note">관계가 많이 기록된 12명입니다. 기록이 많다는 뜻이지 더 중요하다는 뜻이 아닙니다. 다른 사람은 위쪽 검색이나 그림에서 찾습니다.</p>' +
      sec('선과 면의 뜻', '<p>' + factTag(false) + ' 실선: 출처가 있는 사실(재직, 사제·조교 관계, 전시 참여).</p><p>' + factTag(true) + ' 점선과 빗금: 해석(경향 귀속). 누가 그렇게 불렀는지 함께 적습니다.</p>') +
      '<p class="note">인물 ' + meta.people_count + '명 · 관계 ' + meta.relations_merged + '건 · 작품 ' + meta.works_count + '건 · 사건 ' + meta.event_count + '개 · 경향 ' + tendencies.length + '개</p>';
  }

  var sheetSt = 'half', idleT = 0, SHEET_NEXT = { full: 'half', half: 'full', min: 'half' }, SHEET_LAB = { full: '창 줄이기', half: '창 크게 보기', min: '창 올리기' };
  function sheetClasses() {
    var on = !!state.sel && isMobile(), c = document.body.classList;
    c.toggle('sheet-open', on); c.toggle('sheet-full', on && sheetSt === 'full'); c.toggle('sheet-min', on && sheetSt === 'min');
  }
  function setSheet(st) {
    sheetSt = st; sheetClasses();
    var b = panelEl.querySelector('.sgrip'); if (b) b.setAttribute('aria-label', SHEET_LAB[st]);
    sheetReveal();
  }

  function sheetReveal() {
    var v = document.getElementById('view-' + state.view), fm = v && v.querySelector('.flowm'); if (!v) return;
    if (fm) fm.style.transform = '';
    if (state.view === 'flow' && AAOS.flowZoom && isMobile() && !state.page) AAOS.flowZoom.reveal(!state.sel ? window.innerHeight : sheetSt === 'min' ? window.innerHeight - 118 : window.innerHeight * .46);
    if (!state.sel || state.page || !isMobile() || sheetSt !== 'half') return;
    var q = (window.CSS && CSS.escape) ? CSS.escape(state.sel.id) : state.sel.id, el = v.querySelector('[data-pid="' + q + '"]'); if (!el) return;
    var r = el.getBoundingClientRect(), top = document.getElementById('viewhost').getBoundingClientRect().top, lim = window.innerHeight * .46 - 24; if (!r.width || r.top + 30 < lim) return;
    var need = Math.round(r.top - (top + (lim - top) * .6));
    for (var p = el.parentElement; p && p !== v; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY)) { var s0 = p.scrollTop; p.scrollTop += need; need -= p.scrollTop - s0; if (need < 8) return; }
    if (fm) fm.style.transform = 'translateY(' + (-need) + 'px)';
  }
  function bindSheet() {
    var ORD = ['full', 'half', 'min'], g = null;
    function off(st) { return st === 'full' ? 0 : st === 'half' ? window.innerHeight * .46 : panelEl.offsetHeight - 62; }
    panelEl.addEventListener('touchstart', function (e) {
      if (g && g.on) { panelEl.classList.remove('drag'); panelEl.style.transform = ''; }
      g = null; if (!isMobile() || !state.sel || e.touches.length !== 1) return;
      var t = e.touches[0]; g = { x: t.clientX, y: t.clientY, head: !!e.target.closest('.shead'), top: panelEl.scrollTop <= 0, on: false, pts: [] };
    }, { passive: true });
    panelEl.addEventListener('touchmove', function (e) {
      if (!g || e.touches.length !== 1) return;
      var t = e.touches[0], dy = t.clientY - g.y, dx = t.clientX - g.x;
      if (!g.on) {
        if (Math.abs(dy) < 7 && Math.abs(dx) < 7) return;
        if (!(g.head || (g.top && dy > 0 && dy > Math.abs(dx)))) { g = null; return; }
        g.on = true; g.y = t.clientY; dy = 0; g.base = off(sheetSt); g.max = off('min'); panelEl.classList.add('drag');
      }
      if (e.cancelable) e.preventDefault();
      g.now = Math.max(0, Math.min(g.max, g.base + dy)); g.pts.push([e.timeStamp, t.clientY]); if (g.pts.length > 6) g.pts.shift();
      panelEl.style.transform = 'translate3d(0,' + g.now + 'px,0)';
    }, { passive: false });
    function end(e) {
      var q = g; g = null; if (!q || !q.on) return;
      var a = q.pts[0], b = q.pts[q.pts.length - 1], dt = b[0] - a[0], v = dt > 0 && e.timeStamp - b[0] < 90 ? (b[1] - a[1]) / dt : 0, st, mv = q.now - q.base;
      if (Math.abs(v) <= .45 && Math.abs(mv) > 48 && Math.abs(off(sheetSt) - q.now) < 200) v = mv;
      if (Math.abs(v) > .45) { st = v < 0 ? 'full' : 'min'; for (var i = 0; i < 3; i++) { var o = off(ORD[v < 0 ? 2 - i : i]); if (v < 0 ? o < q.now - 4 : o > q.now + 4) { st = ORD[v < 0 ? 2 - i : i]; break; } } }
      else st = ORD.slice().sort(function (m, n) { return Math.abs(off(m) - q.now) - Math.abs(off(n) - q.now); })[0];
      panelEl.classList.remove('drag'); setSheet(st); panelEl.style.transform = '';
    }
    panelEl.addEventListener('touchend', end); panelEl.addEventListener('touchcancel', end);
  }
  function renderPanel() {
    var s = state.sel, h; clearTimeout(idleT);
    if (!s && isMobile() && document.body.classList.contains('sheet-open')) { sheetSt = 'half'; sheetClasses(); sheetReveal(); idleT = setTimeout(function () { if (!state.sel) renderPanel(); }, 300); return; }
    if (!s) h = idlePanel();
    else if (s.kind === 'work') h = workPanel(workById[s.id]);
    else {
      var n = byId[s.id];
      h = n.kind === 'person' ? personPanel(n) : n.kind === 'stub' ? stubPanel(n) : n.kind === 'org' ? orgPanel(n) : n.kind === 'event' ? eventPanel(n) : n.kind === 'concept' ? conceptPanel(n) : head(n);
    }
    if (s && state.fromRt && AAOS.routeLabel) h = '<button type="button" class="rtback" data-rt="' + esc(state.fromRt) + '">← ' + esc(AAOS.routeLabel(state.fromRt)) + '로 돌아가기</button>' + h;
    if (s) h = '<div class="shead"><button type="button" class="sgrip" aria-label="' + SHEET_LAB[sheetSt] + '"></button><b class="sname" aria-hidden="true"></b><button type="button" class="backflow" data-backflow>닫기</button></div>' + h;
    panelEl.innerHTML = h; panelEl.scrollTop = 0;
    var snm = panelEl.querySelector('.sname'), sh2 = panelEl.querySelector('h2'); if (snm && sh2) snm.textContent = sh2.textContent;
    if (!s) sheetSt = 'half';
    sheetClasses();
    if (isMobile()) setTimeout(sheetReveal, 30);
    var pd = panelEl.querySelector('details.pdetails'); if (pd && secOpenMap.det) pd.open = true;
  }

  AAOS.focusRelation = function (e) {
    if (!e || !panelEl) return;
    var sl = state.sel, has = sl && (sl.id === e.source_id || sl.id === e.target);
    if (!has) { var k = kindOfId(e.source_id); if (k) AAOS.select(k, e.source_id); }
    var d = panelEl.querySelector('details.pdetails'); if (d) d.open = true;
    var key = edgeKey(e), els = panelEl.querySelectorAll('[data-edge-key]'), el = null;
    for (var i = 0; i < els.length; i++) if (els[i].getAttribute('data-edge-key') === key) { el = els[i]; break; }
    if (!el) return;
    for (var an = el.parentElement && el.parentElement.closest('details'); an; an = an.parentElement && an.parentElement.closest('details')) an.open = true;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('hl'); setTimeout(function () { el.classList.remove('hl'); }, 2400);
  };

  var filtersEl, legendEl, resultsEl, searchEl;

  function qmark(w) { return '<button type="button" class="qm" data-fhelp="' + w + '" aria-expanded="false" aria-controls="fhelp" aria-label="필터·현직 보기 설명 펼치기"><span aria-hidden="true">?</span></button>'; }
  function filterHelpHtml() {
    return '<dl>' +
      '<dt>학교</dt><dd>켜진 학교의 인물·관계만 그립니다(끄면 취소선).</dd>' +
      '<dt>연도</dt><dd>흐름도에서 그 10년에 재직 기록이 있는 이름만 또렷하게 보이고 나머지는 흐려집니다. 끝난 해를 모르는 재직은 기록된 해만 셉니다.</dd>' +
      '<dt>확신도 A·B·C</dt><dd>A는 가장 확실한 출처, C는 약한 근거입니다. 선·막대의 진하기와 칩 모양으로 구분합니다. 끄면 그 확신도의 관계를 숨깁니다.</dd>' +
      '<dt>해석 층 표시</dt><dd>점선·빗금으로 그리는 해석 층(경향 귀속, 연관)을 켜고 끕니다. 사실 층은 그대로입니다.</dd>' +
      '<dt>현직 인물만 보기</dt><dd>흐름도에서 현직이 아닌 이름을 흐리게 하고 현직과 닿지 않는 옅은 곡선을 뺍니다. 현직·객원 표지가 붙은 이름이 또렷해집니다.</dd>' +
      '<dt>이름 크기</dt><dd>기본은 같은 크기입니다. 크기가 자료량을 영향력처럼 보이게 하지 않으려는 선택입니다. 흐름도에서만 [관계 수] [후속 계보 수]로 바꿀 수 있고, 이때 크기는 중요도가 아니라 기록량입니다.</dd>' +
      '<dt>자료 밀도 띠</dt><dd>흐름도 연도 축 아래 학교별 띠입니다. 진할수록 그 연대·학교의 기록(재직·수학·조교 중 연도가 있는 것)이 많습니다. 점선 칸은 사람이 적었다는 뜻이 아니라 자료가 엷다는 뜻입니다.</dd>' +
      '<dt>흐름도 밖 인물</dt><dd>다른 인물과 이어진 기록이 없어 흐름도 밖에 둔 인물을 흐름도 옆(작은 화면은 아래 시트)에 엽니다. 탭은 [현직][그 밖] 둘이고, 이름 옆 글이 흐름도 밖에 있는 이유입니다. 이름 검색·학교 거름망이 있고, 이름을 누르면 인물 패널이 열립니다. 흐름도는 그대로 보입니다.</dd>' +
      (meta.public ? '' : '<dt>미검증 단서</dt><dd>검증 전 단서입니다. 비공개 빌드에서만 있고 기본은 숨깁니다.</dd>') +
      '<dt>연결 강조</dt><dd>정해 둔 인물과 그 사이의 선만 진하게 보여 줍니다. 고르면 설명이 아래 줄에 나옵니다.</dd></dl>' +
      '<p class="fh-links"><button type="button" class="linkbtn" data-helplink="about:a12">방법론: 현직 교수층(§12) →</button> <button type="button" class="linkbtn" data-helplink="about:a4">방법론: 사실과 해석 →</button> <button type="button" class="linkbtn" data-helplink="legend">읽는 법 · 범례 →</button></p>';
  }
  function buildFilters() {
    var h = '<div class="fs-only fs-head"><b>필터</b></div><div class="grp"><span class="lbl">학교</span>' + SCHOOLS.map(function (c) { var st = schoolStyle(c); return '<button class="tg" data-school="' + c + '" aria-pressed="true">' + glyphSvg(st.shape, 13, st.color) + c + '</button>'; }).join('') + '</div>';
    h += '<div class="grp" id="yrGrp"><span class="lbl">연도</span><button class="tg opt" data-yr="0" aria-pressed="true">전체</button>' + [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map(function (y) { return '<button class="tg opt" data-yr="' + y + '" aria-pressed="false" title="' + y + '년대에 재직 기록이 있는 이름만 또렷하게">' + y + '</button>'; }).join('') + '</div>';
    h += '<button type="button" class="tg opt" id="fmoretog" data-fmore aria-expanded="false" aria-controls="fmore">더 보기 ▾<span id="fmorecnt"></span></button><div id="routeNote"></div><div id="fmore">';
    h += '<div class="grp"><span class="lbl">확신도</span>' + ['A', 'B', 'C'].map(function (c) { return '<button class="tg" data-conf="' + c + '" aria-pressed="true">' + chip(c) + '</button>'; }).join('') + '</div>';
    h += '<div class="grp"><button class="tg" data-interp aria-pressed="true" title="점선·빗금으로 그리는 해석 층(경향 귀속, 연관)">' + '<span class="tag int">&nbsp;&nbsp;&nbsp;</span>해석 층 표시</button></div>';
    h += '<div class="grp" id="curGrp"><button class="tg opt" data-cur aria-pressed="false" aria-label="현직 인물만 보기: 흐름도에서 현직이 아닌 이름을 흐리게 합니다" title="흐름도에서 현직이 아닌 이름을 흐리게 합니다"><span class="tag cur" aria-hidden="true">현직</span>인물만 보기</button><button class="tg opt" data-curlist aria-pressed="false" title="다른 인물과 이어진 기록이 없어 흐름도 밖에 둔 인물(현직·그 밖)을 엽니다">흐름도 밖 인물</button>' + qmark('cur') + '</div>';
    h += '<div class="grp" id="szGrp"><span class="lbl">이름 크기</span><button class="tg opt" data-sz="eq" aria-pressed="true" title="모든 이름을 같은 크기로(기본). 크기가 자료량을 영향력처럼 보이게 하지 않으려는 선택">같은 크기(기본)</button><button class="tg opt" data-sz="deg" aria-pressed="false" title="이름 크기 = 기록된 관계 수">관계 수</button><button class="tg opt" data-sz="desc" aria-pressed="false" title="이름 크기 = 한 단계로 이어진 조교·지도 학생·사무소 출신 인물 수">후속 계보 수</button></div>';
    if (!meta.public && AAOS.model.leads().length) h += '<div class="grp"><button class="tg" data-leads aria-pressed="false" title="검증 전 단서. 비공개 빌드에서만 있고 기본은 숨김">미검증 단서</button></div>';
    h += '<div class="grp"><span class="lbl">연결 강조</span>' + Object.keys(routes).map(function (r) { return '<button class="rt" data-route="' + r + '" aria-pressed="false">' + esc(routes[r].label) + '</button>'; }).join('') + '<button class="rt reset" data-route="">강조 해제</button></div>';
    h += '<div class="grp">' + qmark('all') + '</div>';
    h += '<div id="fhelp" class="fhelp" role="region" aria-label="필터 설명" hidden>' + filterHelpHtml() + '</div></div>';
    h += '<div class="fs-only fs-foot"><button type="button" class="fs-apply" data-fsclose>적용</button></div>';
    filtersEl.innerHTML = h;
  }
  function syncShell() {
    var f = state.filters;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.setAttribute('aria-selected', !state.page && b.dataset.view === state.view ? 'true' : 'false'); });
    document.querySelectorAll('#tabbar button[data-view]').forEach(function (b) { b.setAttribute('aria-selected', !state.page && b.dataset.view === state.view ? 'true' : 'false'); });
    var tr = document.querySelector('#tabbar [data-tbpage]'); if (tr) tr.setAttribute('aria-selected', state.page ? 'true' : 'false');
    (function () { var tb = document.getElementById('tabbar'); if (!tb) return; var bs = tb.querySelectorAll('button'), ind = tb.querySelector('.tb-ind'), k = -1; for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('aria-selected') === 'true') k = i; if (ind) { ind.style.opacity = k < 0 ? '0' : '1'; if (k >= 0) ind.style.transform = 'translateX(' + (k * 100) + '%)'; } })();
    document.querySelectorAll('#pagebtns button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.page === state.page ? 'true' : 'false'); });
    document.body.classList.toggle('on-page', !!state.page); document.body.classList.toggle('net-lines', state.view === 'net' && !state.nf);
    (function () {
      var n = (SCHOOLS.length - f.schools.length) + ['A', 'B', 'C'].filter(function (c) { return !f.conf[c]; }).length + (f.interp ? 0 : 1) + (f.leads ? 1 : 0) + (f.current ? 1 : 0) + (state.route ? 1 : 0);
      var fc = document.getElementById('filcnt'); if (fc) fc.textContent = n ? ' · ' + n : '';
      var ft = document.getElementById('filtog'); if (ft) ft.setAttribute('aria-label', n ? '필터 ' + n + '개 켜 둠' : '필터');
    })();
    renderPage();
    document.querySelectorAll('[data-school]').forEach(function (b) { b.setAttribute('aria-pressed', f.schools.indexOf(b.dataset.school) >= 0); });
    document.querySelectorAll('[data-conf]').forEach(function (b) { b.setAttribute('aria-pressed', !!f.conf[b.dataset.conf]); });
    var bi = document.querySelector('[data-interp]'); if (bi) bi.setAttribute('aria-pressed', f.interp);
    var bl = document.querySelector('[data-leads]'); if (bl) bl.setAttribute('aria-pressed', f.leads);
    var cg = document.getElementById('curGrp'); if (cg) cg.hidden = state.view !== 'flow' || !!state.page;
    var sg0 = document.getElementById('szGrp'); if (sg0) sg0.hidden = state.view !== 'flow' || !!state.page;
    document.querySelectorAll('[data-sz]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sz === (f.sz || 'eq')); });
    var bc = document.querySelector('[data-cur]'); if (bc) bc.setAttribute('aria-pressed', f.current);
    var bcl = document.querySelector('[data-curlist]'); if (bcl) bcl.setAttribute('aria-pressed', state.curList);
    document.querySelectorAll('button.rt[data-route]').forEach(function (b) { b.setAttribute('aria-pressed', !!b.dataset.route && b.dataset.route === state.route); });
    var rn = document.getElementById('routeNote');
    if (rn) rn.innerHTML = state.route ? '<b>연결 강조: ' + esc(routes[state.route].label) + '</b> ' + esc(routes[state.route].note) + ' <button type="button" class="rt" data-route="">강조 해제</button>' : '';
    var yg = document.getElementById('yrGrp'); if (yg) yg.hidden = state.view !== 'flow' || !!state.page;
    document.querySelectorAll('[data-yr]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.yr === (f.yr || 0)); });
    var fm = document.getElementById('fmorecnt'); if (fm) { var k = ['A', 'B', 'C'].filter(function (c) { return !f.conf[c]; }).length + (f.interp ? 0 : 1) + (f.leads ? 1 : 0) + (state.view === 'flow' ? (f.current ? 1 : 0) + (f.sz && f.sz !== 'eq' ? 1 : 0) : 0) + (state.route ? 1 : 0); fm.textContent = k ? ' · ' + k : ''; }
    renderPanel(); renderLegend();
  }
  var pageEl;
  function renderPage() {
    if (!pageEl) return;
    pageEl.hidden = !state.page;
    if (!state.page) { pageEl.innerHTML = ''; pageEl.dataset.page = ''; return; }
    var pkey = state.page + '|' + state.rt + '|' + (state.ev ? 1 : 0);
    if (pageEl.dataset.page === pkey) return;
    pageEl.dataset.page = pkey;
    var fn = state.page === 'about' ? AAOS.aboutHtml : state.page === 'route' ? function () { return AAOS.routeHtml(state.rt); } : AAOS.introHtml;
    var nav = '<nav class="pgnav" aria-label="소개 안의 쪽">' + [['intro', '소개'], ['about', '방법론']].map(function (x) { return '<button type="button" data-showpage="' + x[0] + '"' + (x[0] === (state.page === 'route' ? 'intro' : state.page) ? ' aria-current="page"' : '') + '>' + x[1] + '</button>'; }).join('') + '</nav>';
    pageEl.innerHTML = nav + (fn ? fn() : '<p>안내 쪽을 불러오지 못했습니다.</p>');
  }
  var descLegendShown = false;
  function renderLegend() {
    var v = views[state.view], extra = v && v.def.legend ? (typeof v.def.legend === 'function' ? v.def.legend(state) : v.def.legend) : '';
    var key = state.view + '|' + (v && v.def.legend ? 1 : 0);
    var open = legendEl.querySelector('details') ? legendEl.querySelector('details').open : false;
    var sw = function (inner, w) { return '<svg width="' + (w || 46) + '" height="16" aria-hidden="true">' + inner + '</svg>'; };
    var band = function (inner) { return sw('<rect width="46" height="16" rx="4" fill="#171512"/>' + inner); };
    var ln = function (x1, x2, op, wd, da) { return '<line x1="' + x1 + '" x2="' + x2 + '" y1="8" y2="8" stroke="#F1EAD8" stroke-width="' + wd + '" stroke-opacity="' + op + '"' + (da ? ' stroke-dasharray="' + da + '"' : '') + '/>'; };
    var tiers = SIZE_PX.map(function (px, i) {
      var rng = i === 0 ? '≤' + (SIZE_CUTS[0] - 1) : (i === SIZE_PX.length - 1 ? '≥' + SIZE_CUTS[SIZE_CUTS.length - 1] : SIZE_CUTS[i - 1] + '–' + (SIZE_CUTS[i] - 1));
      return '<span style="font:600 ' + px + 'px var(--font-lat);text-transform:uppercase;margin-right:7px">' + (i + 1) + '단계 ' + rng + '</span>';
    }).join('');
    var sumRange = SIZE_PX.map(function (px, i) { return i === 0 ? '≤' + (SIZE_CUTS[0] - 1) : (i === SIZE_PX.length - 1 ? '≥' + SIZE_CUTS[SIZE_CUTS.length - 1] : SIZE_CUTS[i - 1] + '–' + (SIZE_CUTS[i] - 1)); }).join(' / ');
    var tcount = tierCount.map(function (n, i) { return (i + 1) + '단계 ' + n + '명'; }).join(' · ');
    var sg = SCHOOLS.map(function (c) { var st = schoolStyle(c); return glyphSvg(st.shape, 14, st.color) + ' ' + c; }).join(' &nbsp;') + ' &nbsp;' + glyphSvg('pentagon', 14, '#554E40') + ' 복수·기타';
    var dsc = state.view === 'flow' && state.filters.sz === 'desc', eqz = state.view === 'flow' && state.filters.sz === 'eq';
    if (dsc && !descLegendShown) { descLegendShown = true; open = true; }
    var DESC_NOTE = '후속 계보 수 = 이 사람의 조교·지도 학생·사무소 출신으로 기록된 인물 수. 중요도 평가가 아니며 자료량(특히 ETH 쪽 기록 편중)의 영향을 받음.';
    var dRng = ['0', '1–2', '3–5', '6+'];
    var dtiers = SIZE_PX.map(function (px, i) { return '<span style="font:600 ' + px + 'px var(--font-lat);text-transform:uppercase;margin-right:7px">' + (i + 1) + '단계 ' + dRng[i] + '</span>'; }).join('');
    var dcount = descTierCounts().map(function (n, i) { return (i + 1) + '단계 ' + n + '명'; }).join(' · ');
    var html = '<details' + (open ? ' open' : '') + '><summary>읽는 법 · 범례 &nbsp;—&nbsp; ' + (eqz ? '이름 크기 = 모두 같음(기본)' : dsc ? '이름 크기 = 후속 계보 수(' + dRng.join(' / ') + '명, 중요도 평가 아님)' : '이름 크기 = 기록된 관계 수(' + sumRange + '건, 관계 수 ≠ 중요도)') + ' · 실선·면 = 사실, 점선·빗금 = 해석 · 색은 좋고 나쁨을 뜻하지 않음</summary><div class="lg">' +
      '<div>' + band(ln(3, 14, 1, 2.6) + ln(17, 28, .68, 2.1) + ln(31, 43, .4, 1.6)) + '<span>선·막대 진하기 A · B · C = 확신도</span></div>' +
      '<div>' + band(ln(3, 43, 1, 2.2)) + sw('<path d="M2 12 Q22 -2 44 11" fill="none" stroke="#8E3720" stroke-width="2.2"/>') + '<span>실선·꽉 찬 면 = 사실(출처 있음)</span></div>' +
      '<div>' + sw('<path d="M2 12 Q22 -2 44 11" fill="none" stroke="#8E3720" stroke-width="2.2" stroke-dasharray="2 4.5" stroke-linecap="round"/>') + glyphSvg('pill', 22, 'none', '#8E3720') + '<span>점선·빗금 = 해석(누가 그렇게 묶었는가)</span></div>' +
      '<div>' + sg.replace(/ &nbsp;/g, '&nbsp; ') + '</div>' +
      (eqz ? '<div style="grid-column:span 2"><span>이름 크기: 기본은 같은 크기. 크기가 자료량을 영향력처럼 보이게 하지 않으려는 선택입니다. 위 필터 줄에서 관계 수나 후속 계보 수로 바꿀 수 있습니다.</span></div>' : dsc ? '<div style="grid-column:span 2" class="lg-desc"><span>' + esc(DESC_NOTE) + '<br>' + dtiers + '<br>' + dcount + ' (현재 확신도 필터 기준, 한 단계만)</span></div>'
        : '<div style="grid-column:span 2"><span>이름 크기 = 이 아카이브에 기록된 관계 수(관계 수 ≠ 중요도): ' + tiers + '<br>' + tcount + ' (관계 = 인물이 어느 한쪽인 관계, 같은 관계는 하나로 합침)</span></div>') +
      '<div>' + glyphSvg('hexagon', 14, 'none', '#171512') + ' 기관 ' + glyphSvg('diamond', 14, '#8E3720') + ' 사건 ' + glyphSvg('pill', 20, 'none', '#8E3720') + ' 경향 ' + glyphSvg('invtriangle', 14, 'none', '#171512') + ' 작품</div>' +
      (extra || '') +
      '<div class="warn">색은 좋고 나쁨을 뜻하지 않습니다. 사실과 해석은 색이 아니라 모양(실선·면 / 점선·빗금)으로 구분합니다.</div></div></details>';
    if (state.view === 'map') html = '<details' + (open ? ' open' : '') + '><summary>읽는 법 · 범례 &nbsp;—&nbsp; 숫자 원 = 겹친 작품 묶음 · 모양 = 설계한 사람의 학교 · 꽉 찬 면 = 준공 · 빗금 영역 = 대략 위치</summary><div class="lg">' + (extra || '') + '<div class="warn">색은 좋고 나쁨을 뜻하지 않습니다.</div></div></details>';
    if (state.view === 'net' && !state.nf) html = '<details' + (open ? ' open' : '') + '><summary>읽는 법 · 범례 &nbsp;—&nbsp; 선 = 선생 한 명 · 역 = 배운 사람 · 역 테두리와 바탕 구역 = 학교 · 검은 이중선 = 파트너</summary><div class="lg">' + (extra || '') + '</div></details>';
    legendEl.innerHTML = html;
  }

  var searchIndex = null;
  function buildSearch() {
    searchIndex = [];
    nodes.forEach(function (n) {
      var k = (n.kind === 'stub') ? 'person' : n.kind;
      searchIndex.push({ kind: k, id: n.id, label: n.name, sub: n.name_ko || '', key: normKey([n.name, n.name_ko, n.id].concat(n.aliases || [], n.aliases_ko || []).join(' ')), tag: { person: '인물', org: '기관', event: '사건', concept: '경향' }[k] || k });
    });
    worksList.forEach(function (w) { searchIndex.push({ kind: 'work', id: w.id, label: w.title, sub: w.title_ko || '', key: normKey([w.title, w.title_ko, w.id].join(' ')), tag: '작품' }); });
  }
  AAOS.search = function (q, limit) {
    q = norm(q.trim()); if (!q) return [];
    var out = [];
    var q2 = q.replace(/\s+/g, '');
    searchIndex.forEach(function (x) { var i = x.key.indexOf(q); if (i < 0 && q2) { if (!x.key2) x.key2 = x.key.replace(/\s+/g, ''); if (x.key2.indexOf(q2) >= 0) i = 1; } if (i >= 0) out.push({ x: x, score: (i === 0 ? 0 : 1) + (x.kind === 'person' ? 0 : .5) }); });
    out.sort(function (a, b) { return a.score - b.score || a.x.label.localeCompare(b.x.label); });
    return out.slice(0, limit || 12).map(function (o) { return o.x; });
  };
  function runSearch() {
    var r = AAOS.search(searchEl.value);
    if (!searchEl.value.trim()) { resultsEl.classList.remove('open'); return; }
    resultsEl.innerHTML = r.length ? r.map(function (x, i) { return '<button role="option" data-pick="' + x.kind + ':' + esc(x.id) + '"' + (i === 0 ? ' class="on"' : '') + '><span class="k">' + x.tag + '</span><span>' + esc(x.label) + (x.sub ? ' · ' + esc(x.sub) : '') + '</span></button>'; }).join('') : '<div class="none">일치하는 항목 없음</div>';
    resultsEl.classList.add('open');
  }

  var views = {};
  AAOS.registerView = function (name, def) { views[name] = { def: def, mounted: false, el: null }; };
  AAOS.viewDef = function (name) { return views[name] && views[name].def; };
  function activateView() {
    VIEWS.forEach(function (v) {
      var el = document.getElementById('view-' + v); if (!el) return;
      el.classList.toggle('active', v === state.view);
    });
  }
  function updateActive(changed) {
    if (state.page) return;
    var v = views[state.view]; if (!v) return;
    var el = document.getElementById('view-' + state.view);
    if (!v.mounted) { v.mounted = true; v.el = el; try { v.def.mount(el); } catch (e) { console.error(e); } }
    try { v.def.update(state, changed); } catch (e) { console.error(e); }
  }
  AAOS.on('change', function (st, changed) { updateActive(changed); });

  AAOS.permalinks = function () { return !!(meta.public && /^https?:$/.test(location.protocol || '')); };
  AAOS.pageApi = {
    relSentence: relSentence, relItem: relItem, yShort: yShort, vocab: vocab, yearOr: yearOr, typeKo: typeKo, roleLabel: roleLabel,
    splitObs: splitObs, hasStatedFor: hasStatedFor, obsGroupHtml: obsGroupHtml, isObs: isObs, edgeKey: edgeKey,
    bestSource: bestSource, sources: sources, srcLink: srcLink, chip: chip, factTag: factTag, noteBlock: noteBlock,
    schoolStyle: schoolStyle, glyphSvg: glyphSvg, personStyle: personStyle, tenures: tenures, TENURE_TYPES: TENURE_TYPES,
    defEventSet: defEventSet, isInterp: isInterp, curBadge: curBadge, wdLink: wdLink, websiteHtml: websiteHtml, personPanel: personPanel
  };

  AAOS.start = function () {
    panelEl = document.getElementById('panel'); filtersEl = document.getElementById('filters'); legendEl = document.getElementById('legend');
    resultsEl = document.getElementById('results'); searchEl = document.getElementById('search'); pageEl = document.getElementById('page');
    document.getElementById('counts').textContent = '인물 ' + meta.people_count + '명 · 관계 ' + meta.relations_merged + '건' + (meta.public ? '' : ' · 비공개 빌드');
    if (AAOS.stageText && AAOS.stageText()) { var sb = document.createElement('span'); sb.className = 'stage-badge'; sb.textContent = AAOS.stageText(); document.querySelector('#brand small').appendChild(sb); }
    buildFilters(); buildSearch();
    var ps0 = parseHash(); applyParsed(ps0); if (ps0.fy) { AAOS.fyYear = ps0.fy; var fyLand = true; }
    activateView();

    document.getElementById('pagebtns').addEventListener('click', function (e) { var b = e.target.closest('button[data-page]'); if (b) { AAOS.showPage(b.dataset.page === state.page ? '' : b.dataset.page); } });

    document.getElementById('tabbar').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      document.body.classList.remove('search-open'); document.getElementById('srchtog').setAttribute('aria-expanded', 'false');
      if (b.dataset.view) AAOS.setView(b.dataset.view);
      else if (b.dataset.tbpage) AAOS.showPage('intro');
    });

    [['srchtog', 'search-open'], ['filtog', 'filt-open']].forEach(function (c) {
      document.getElementById(c[0]).addEventListener('click', function () {
        var on = !document.body.classList.contains(c[1]); document.body.classList.toggle(c[1], on); this.setAttribute('aria-expanded', String(on));
        if (c[0] === 'srchtog' && on) searchEl.focus();
      });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { document.body.classList.remove('search-open'); document.getElementById('srchtog').setAttribute('aria-expanded', 'false'); } });
    pageEl.addEventListener('click', function (e) {
      var en = e.target.closest('[data-enter]'); if (en) { var p = en.dataset.enter.split(':'); AAOS.enter(p[0], p[1] || ''); return; }
      var pg = e.target.closest('[data-showpage]'); if (pg) { if (pg.dataset.showpage === 'route') AAOS.openRoute(''); else AAOS.showPage(pg.dataset.showpage); return; }
      var a = e.target.closest('[data-sel]'); if (a) { var q = a.dataset.sel.split(/:(.+)/), fr = state.page === 'route' ? state.rt : ''; AAOS.enter(state.view, ''); AAOS.select(q[0], q[1]); if (fr) { state.fromRt = fr; pushHash(true); renderPanel(); } }
    });
    document.getElementById('tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-view]'); if (b) AAOS.setView(b.dataset.view); });
    filtersEl.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-fsclose')) { document.body.classList.remove('filt-open'); document.getElementById('filtog').setAttribute('aria-expanded', 'false'); return; }
      var f = state.filters;
      if (b.dataset.school) { var s = f.schools.slice(), i = s.indexOf(b.dataset.school); if (i >= 0) s.splice(i, 1); else s.push(b.dataset.school); AAOS.setFilters({ schools: SCHOOLS.filter(function (c) { return s.indexOf(c) >= 0; }) }); }
      else if (b.dataset.conf) { var p = {}; p[b.dataset.conf] = !f.conf[b.dataset.conf]; AAOS.setFilters({ conf: p }); }
      else if ('interp' in b.dataset) AAOS.setFilters({ interp: !f.interp });
      else if ('leads' in b.dataset) AAOS.setFilters({ leads: !f.leads });
      else if (b.dataset.sz) AAOS.setFilters({ sz: b.dataset.sz });
      else if (b.dataset.yr) AAOS.setFilters({ yr: +b.dataset.yr });
      else if ('fmore' in b.dataset) { var fo = filtersEl.classList.toggle('more'); b.setAttribute('aria-expanded', String(fo)); b.firstChild.nodeValue = fo ? '접기 ▴' : '더 보기 ▾'; window.dispatchEvent(new Event('resize')); }
      else if ('cur' in b.dataset) AAOS.setFilters({ current: !f.current });
      else if ('curlist' in b.dataset) AAOS.setCurList(!state.curList);
      else if ('route' in b.dataset) AAOS.setRoute(b.dataset.route);
      else if ('fhelp' in b.dataset) { var fh = document.getElementById('fhelp'), op = fh.hidden; fh.hidden = !op; document.querySelectorAll('[data-fhelp]').forEach(function (q) { q.setAttribute('aria-expanded', op); }); }
      else if (b.dataset.helplink) AAOS.helpJump(b.dataset.helplink);
    });
    bindSheet();
    panelEl.addEventListener('click', function (e) {
      var qt = e.target.closest('[data-qtog]');
      if (qt) { var qf = document.getElementById(qt.getAttribute('aria-controls')), qk = qt.parentNode.dataset.qkey, op = qf.hidden; qf.hidden = !op; qt.setAttribute('aria-expanded', op); qt.firstChild.nodeValue = op ? '인용 접기' : '인용 보기'; if (qk) qOpen[qk] = op; return; }
      var sm0 = e.target.closest('summary');
      if (sm0 && sm0.parentNode.tagName === 'DETAILS') { var dd = sm0.parentNode, sk = dd.dataset.sec || (dd.classList.contains('pdetails') ? 'det' : ''); if (sk) secOpenMap[sk] = !dd.open; return; }
      var a = e.target.closest('[data-sel]'); if (a) { var p = a.dataset.sel.split(/:(.+)/); AAOS.select(p[0], p[1]); return; }
      if (e.target.closest('[data-backflow]')) { if (isMobile()) closeSheet(); else backToView(); return; }
      if (isMobile() && e.target.closest('.shead')) { setSheet(SHEET_NEXT[sheetSt]); return; }
      if (e.target.closest('[data-close]')) { if (isMobile()) closeSheet(); else AAOS.select(null); return; }
      var sm = e.target.closest('[data-showmap]'); if (sm) { AAOS.select('work', sm.dataset.showmap); AAOS.setView('map'); if (AAOS.mapFocus) AAOS.mapFocus(sm.dataset.showmap); return; }
      var aw = e.target.closest('[data-allworks]'); if (aw) { var wb = aw.previousElementSibling; wb.hidden = !wb.hidden; aw.textContent = wb.hidden ? '모두 보기 (+' + aw.dataset.allworks + ')' : '접기'; return; }
      var m = e.target.closest('[data-more]'); if (m) { var box = m.previousElementSibling; box.hidden = !box.hidden; m.textContent = box.hidden ? '더 보기' : '접기'; }
    });
    panelEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var a = e.target.closest('[data-sel]'); if (a) { var p = a.dataset.sel.split(/:(.+)/); AAOS.select(p[0], p[1]); } } });

    (function () {
      var host = document.getElementById('viewhost'), before = '', origin = null;
      var sigOf = function (el) { var d = {}; Object.keys(el.dataset || {}).forEach(function (k) { d[k] = el.dataset[k]; }); return { cls: (el.getAttribute('class') || ''), d: d }; };
      var findBack = function (o) {
        if (!o) return null; var v = document.getElementById('view-' + state.view); if (!v) return null;
        var c = o.cls.split(/\s+/)[0], list = c ? v.querySelectorAll('.' + c) : [];
        for (var i = 0; i < list.length; i++) { var ok = true; for (var k in o.d) if (list[i].dataset[k] !== o.d[k]) { ok = false; break; } if (ok) return list[i]; }
        return null;
      };
      document.querySelector('.skip').addEventListener('click', function (e) { var a = e.target.closest('a[data-skip]'); if (!a) return; e.preventDefault(); var t = document.getElementById(a.dataset.skip); if (t) t.focus({ preventScroll: true }); });
      var isKey = function (e) { return e.key === 'Enter' || e.key === ' '; };
      host.addEventListener('keydown', function (e) { if (isKey(e)) { before = JSON.stringify(state.sel); origin = sigOf(e.target); } }, true);
      host.addEventListener('keydown', function (e) {
        if (!isKey(e) || !state.sel || JSON.stringify(state.sel) === before) return;
        if (e.target.closest && e.target.closest('input,textarea')) return;
        setTimeout(function () { panelEl.focus({ preventScroll: true }); }, 0);
      });
      panelEl.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { var b = findBack(origin); if (b) { e.preventDefault(); e.stopPropagation(); b.focus(); } return; }
        if (isKey(e) && e.target.closest('[data-sel]')) { before = JSON.stringify(state.sel); setTimeout(function () { if (JSON.stringify(state.sel) !== before) panelEl.focus({ preventScroll: true }); }, 0); }
      }, true);
    })();
    searchEl.addEventListener('input', runSearch);
    searchEl.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { searchEl.value = ''; runSearch(); }
      if (e.key === 'Enter') { var b = resultsEl.querySelector('button'); if (b) b.click(); }
    });
    resultsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]'); if (!b) return;
      var p = b.dataset.pick.split(/:(.+)/);
      if (state.page) AAOS.enter(state.view, '');
      AAOS.select(p[0], p[1]);
      searchEl.value = ''; resultsEl.classList.remove('open'); if (isMobile()) { document.body.classList.remove('search-open'); searchEl.blur(); var stg = document.getElementById('srchtog'); if (stg) stg.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('#searchbox')) resultsEl.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.activeElement !== searchEl && state.sel) AAOS.select(null); });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { updateActive(['resize']); }, 120); });
    if (state.fz && fyLand) { var z0 = state.fz; state.fz = 0; pushHash(true); state.fz = z0; pushHash(false, true); }
    else pushHash(true);
    emit(['init']);
    try { var ui = new URLSearchParams(location.search).get('ui');
      if (ui === 'filt') { document.body.classList.add('filt-open'); document.getElementById('filtog').setAttribute('aria-expanded', 'true'); } } catch (e) {}
    if (state.sel && !state.page) { scrollToPanel(); setTimeout(scrollToPanel, 350); }
  };
})();
