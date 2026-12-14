
(function () {
  'use strict';
  var A = window.AAOS, C = A.codes, M = A.model, P = C.palette, NS = 'http://www.w3.org/2000/svg';
  var WW = 1300, WH = 800;
  var SYMM = { partner_of: 1, coauthored_with: 1, associated_with: 1, relative_of: 1 };

  var keysEl, root, svg, world, bar, countEl, egoBtn, view = { x: 0, y: 0, k: 1, kfit: 1 };
  var gl = null;
  var egoCache = {};
  var egoOn = true;
  var relMapN = {};
  var lastKey = '', hovered = null, drag = null, dragMoved = false;
  var regOn = true, regBtn, focusReq = false, skipFocus = false, netzOn = false;

  var QS = new URLSearchParams(location.search), NETZ = parseFloat(QS.get('netz')), NETC = QS.get('netc');
  netzOn = isFinite(NETZ) && NETZ > 0; if (QS.get('netego') === '0') egoOn = false;


  if (!A.relLabelShort) (function () {
    function sur(id) { var n = M.byId[id], nm = n ? String(n.name || id) : String(id), k = nm.trim().split(/\s+/); return k[k.length - 1]; }

    var J = function (o, p) { return o + (A.josa ? A.josa(o, p) : ''); };
    var T = {
      assistant_of: function (o) { return [o + '의 조교로 일함', J(o, '이/가') + ' 조교로 일함']; },
      diploma_under: function (o) { return [o + '의 지도로 졸업설계', J(o, '이/가') + ' 지도받아 졸업설계']; },
      phd_under: function (o) { return [o + '의 지도로 박사 과정', J(o, '이/가') + ' 지도받아 박사 과정']; },
      coauthored_with: function () { return ['공동 작업을 함', '공동 작업을 함']; },
      partner_of: function () { return ['파트너로 일함', '파트너로 일함']; },
      relative_of: function () { return ['가족 관계', '가족 관계']; },
      wrote: function (o) { return ['저술함', J(o, '이/가') + ' 저술함']; },
      responds_to: function (o) { return ['응답함', J(o, '이/가') + ' 응답함']; },
      worked_at: function (o) { return ['근무함', J(o, '이/가') + ' 근무함']; },
      edited: function (o) { return ['편집함', J(o, '이/가') + ' 편집함']; },
      curated: function (o) { return ['기획함', J(o, '이/가') + ' 기획함']; },
      participated_in: function (o) { return ['참여함', J(o, '이/가') + ' 참여함']; },
      associated_with: function (o, tn) { return tn && tn.kind === 'concept' ? ['분류됨(해석)', '분류됨(해석)'] : ['연관됨(해석)', '연관됨(해석)']; }
    };
    A.relLabelShort = function (e, selId) {
      var isSrc = e.source_id === selId, other = isSrc ? e.target : e.source_id, tn = M.byId[e.target], sn = M.byId[e.source_id];
      var f = T[e.type], lk = e.label_ko ? e.label_ko + (e.type === 'associated_with' || e.attribution ? '(해석)' : '') : null, pair = lk ? [lk, lk] : f ? f(sur(other), tn) : [C.typeKo(e.type), C.typeKo(e.type)];
      var full = (sn ? sn.name : e.source_id) + ' → ' + (tn ? tn.name : e.target) + ' · ' + C.typeKo(e.type) + (e.label_ko ? ' · ' + e.label_ko : '') + (e.label_basis ? ' · 근거: ' + e.label_basis : '') + (A.format ? ' · ' + A.format.yearsOf(e) : '') + ' · 확신도 ' + e.conf;
      return { text: isSrc ? pair[0] : pair[1], full: full };
    };
  })();


  function el(n, a, par) { var e = document.createElementNS(NS, n); for (var k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (par) par.appendChild(e); return e; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
  function isPersonNode(n) { return n && (n.kind === 'person' || n.kind === 'stub'); }
  function label(n) { return String(n.name || n.id).toUpperCase(); }
  function lw(n) { return label(n).length * C.nameSize(n.id).px * 0.52 + 4; }
  function rOf(n) { return C.nameSize(n.id).px * 0.34 + 1.5; }


  var NET_EDGES = M.edges.filter(function (e) { return isPersonNode(M.byId[e.source_id]) && isPersonNode(M.byId[e.target]) && e.source_id !== e.target; });
  var ADJ = {};
  NET_EDGES.forEach(function (e) { (ADJ[e.source_id] = ADJ[e.source_id] || []).push(e); (ADJ[e.target] = ADJ[e.target] || []).push(e); });


  var RING0 = 4.5, RING_STEP = 3.6, RING_MAX = RING0 + RING_STEP * 2;
  var CONCEPT_SLOT = null;
  function conceptSlots() {
    if (CONCEPT_SLOT) return CONCEPT_SLOT; CONCEPT_SLOT = {};
    conceptsMembers().forEach(function (g) { g.ids.forEach(function (id) { (CONCEPT_SLOT[id] = CONCEPT_SLOT[id] || []).push(g.c.id); }); });
    return CONCEPT_SLOT;
  }
  function ringR(p, slot) { return p.r + RING0 + RING_STEP * slot; }

  function checkRings(L, vis, rings) {
    var bad = [];
    rings.forEach(function (rg) {
      var inG = rg.members, p = L.pos[rg.id];
      L.ids.forEach(function (id) {
        if (!vis[id] || inG[id] || !L.pos[id]) return;
        var q = L.pos[id], dx = q.x - p.x, dy = q.y - p.y;
        if (Math.sqrt(dx * dx + dy * dy) < rg.r + q.r) bad.push(rg.c + '@' + rg.id + ':' + id);
      });
    });
    return bad;
  }


  var ANCH = { ETH: [0.27, 0.50], EPFL: [0.76, 0.30], USI: [0.80, 0.80] };
  function anchorOf(n) {
    var s = (n.schools || []).filter(function (c) { return ANCH[c]; });
    if (!s.length) return null;
    var x = 0, y = 0; s.forEach(function (c) { x += ANCH[c][0]; y += ANCH[c][1]; });
    return [x / s.length * WW, y / s.length * WH];
  }
  function conceptsMembers() {
    var out = [];
    M.tendencies.forEach(function (c) { var ci = M.conceptInfo(c.id); if (ci && ci.memberIds && ci.memberIds.length) out.push({ c: c, ci: ci, ids: ci.memberIds.slice() }); });
    return out;
  }
  function layout(ids, edges, opts) {
    opts = opts || {};
    var idx = {}, nodes = ids.map(function (id, i) {
      idx[id] = i; var n = M.byId[id], a = anchorOf(n), ang = hash(id) * 6.2832, rad = 40 + hash(id + 'r') * 120;
      var base = a || [WW / 2, WH / 2];
      return { id: id, n: n, a: a, x: base[0] + Math.cos(ang) * rad, y: base[1] + Math.sin(ang) * rad, vx: 0, vy: 0, r: rOf(n), w: (C.nameSize(id).tier >= 3 || opts.center != null) ? lw(n) : 0, fix: false };
    });
    if (opts.center != null) { var c0 = nodes[idx[opts.center]]; c0.x = WW / 2; c0.y = WH / 2; c0.fix = true; }
    var cms = conceptsMembers().map(function (g) { return g.ids.filter(function (id) { return idx[id] != null; }).map(function (id) { return idx[id]; }); }).filter(function (g) { return g.length > 1; });
    var links = edges.map(function (e) { return [idx[e.source_id], idx[e.target]]; }).filter(function (l) { return l[0] != null && l[1] != null; });
    var N = nodes.length, IT = 420, i, j, it;
    for (it = 0; it < IT; it++) {
      var al = 1 - it / IT; al = 0.04 + 0.96 * al * al;
      for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) {
        var a = nodes[i], b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01, d = Math.sqrt(d2);
        var f = (opts.rep || 5200) / d2; if (f > 9) f = 9;
        dx /= d; dy /= d; a.vx += dx * f * al; a.vy += dy * f * al; b.vx -= dx * f * al; b.vy -= dy * f * al;
      }
      links.forEach(function (l) {
        var a = nodes[l[0]], b = nodes[l[1]], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, L = opts.len || 84, f = 0.05 * (d - L);
        dx /= d; dy /= d; a.vx += dx * f * al; a.vy += dy * f * al; b.vx -= dx * f * al; b.vy -= dy * f * al;
      });
      cms.forEach(function (g) {
        var cx = 0, cy = 0; g.forEach(function (k) { cx += nodes[k].x; cy += nodes[k].y; }); cx /= g.length; cy /= g.length;
        g.forEach(function (k) { nodes[k].vx += (cx - nodes[k].x) * 0.012 * al; nodes[k].vy += (cy - nodes[k].y) * 0.012 * al; });
      });
      nodes.forEach(function (n) {
        var t = n.a || [WW / 2, WH / 2], g = n.a ? (opts.anchor == null ? 0.010 : opts.anchor) : 0.004;
        n.vx += (t[0] - n.x) * g; n.vy += (t[1] - n.y) * g * 1.25;
        if (n.fix) { n.vx = n.vy = 0; return; }
        n.x += n.vx * 0.6; n.y += n.vy * 0.6; n.vx *= 0.45; n.vy *= 0.45;
      });
    }

    function resolveOverlap(maxPass) {
      for (var pass = 0; pass < maxPass; pass++) {
        var moved = 0;
        for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) {
          var p = nodes[i], q = nodes[j];
          var pl = p.x - p.r - 2, pr = p.x + p.r + p.w + 4, pt = p.y - Math.max(p.r, C.nameSize(p.id).px * .55), pb = p.y + Math.max(p.r, C.nameSize(p.id).px * .55);
          var ql = q.x - q.r - 2, qr = q.x + q.r + q.w + 4, qt = q.y - Math.max(q.r, C.nameSize(q.id).px * .55), qb = q.y + Math.max(q.r, C.nameSize(q.id).px * .55);
          var ox = Math.min(pr, qr) - Math.max(pl, ql), oy = Math.min(pb, qb) - Math.max(pt, qt);
          if (ox > 0 && oy > 0) {
            moved++;
            var sx = (p.x < q.x ? -1 : 1), sy = (p.y < q.y ? -1 : 1);
            if (oy <= ox) { var m = oy / 2 + 0.5; if (!p.fix) p.y += sy * m * (q.fix ? 2 : 1); if (!q.fix) q.y -= sy * m * (p.fix ? 2 : 1); } else { var mx = ox / 2 + 0.5; if (!p.fix) p.x += sx * mx * (q.fix ? 2 : 1); if (!q.fix) q.x -= sx * mx * (p.fix ? 2 : 1); }
          }
        }
        if (!moved) break;
      }
    }
    resolveOverlap(240);

    var slots = conceptSlots(), memberOf = {};
    cms.forEach(function (g, gi) { g.forEach(function (k) { (memberOf[k] = memberOf[k] || {})[gi] = 1; }); });
    for (var rnd = 0; rnd < 150; rnd++) {
      var pushed = 0;
      for (i = 0; i < N; i++) {
        if (!memberOf[i]) continue;
        for (j = 0; j < N; j++) {
          if (i === j || nodes[j].fix) continue;
          var mi = memberOf[i], mj = memberOf[j] || {}, need = false;
          for (var gk in mi) if (!mj[gk]) need = true;
          if (!need) continue;
          var dx2 = nodes[j].x - nodes[i].x, dy2 = nodes[j].y - nodes[i].y, dd = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 0.01, lim = nodes[i].r + RING_MAX + nodes[j].r + 1.5;
          if (dd < lim) { var sh = lim - dd + 0.5; nodes[j].x += dx2 / dd * sh; nodes[j].y += dy2 / dd * sh; pushed++; }
        }
      }
      if (!pushed) break;
      resolveOverlap(8);
    }

    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    nodes.forEach(function (n) { x0 = Math.min(x0, n.x - n.r); y0 = Math.min(y0, n.y - n.r); x1 = Math.max(x1, n.x + n.r + n.w); y1 = Math.max(y1, n.y + n.r); });
    var pos = {}; nodes.forEach(function (n) { pos[n.id] = { x: n.x, y: n.y, r: n.r, w: n.w }; });
    return { pos: pos, ids: ids, edges: edges, bbox: [x0, y0, x1, y1] };
  }
  function globalLayout() {
    if (gl) return gl;
    var ids = M.nodes.filter(function (n) { return isPersonNode(n); }).map(function (n) { return n.id; });

    ids = ids.filter(function (id) { return M.byId[id].kind === 'person' || ADJ[id]; });
    gl = layout(ids, NET_EDGES, {});
    return gl;
  }
  function egoLayout(pid) {
    if (egoCache[pid]) return egoCache[pid];
    var set = {}; set[pid] = 1;
    (ADJ[pid] || []).forEach(function (e) { set[e.source_id] = 1; set[e.target] = 1; });
    var ids = Object.keys(set).sort(), es = NET_EDGES.filter(function (e) { return set[e.source_id] && set[e.target]; });
    return (egoCache[pid] = layout(ids, es, { center: pid, rep: 14000, len: 200, anchor: 0.004 }));
  }


  function labFs(ns, z) { return ns.px / Math.max(1, Math.pow(z, 0.8)); }
  function labelPlan(L, vis, md, hl, selId, z) {
    var out = {}, placed = [], ids = L.ids.filter(function (id) { return vis[id]; });
    if (md === 'ego') { ids.forEach(function (id) { out[id] = 1; }); return out; }
    function pr(id) { var ns = C.nameSize(id); return (id === selId ? 1e6 : 0) + (hl.kind && hl.has(id) ? 1e5 : 0) + ns.degree * 10 + ns.tier; }
    ids.sort(function (a, b) { return pr(b) - pr(a) || (a < b ? -1 : 1); });
    ids.forEach(function (id) {
      var n = M.byId[id], p = L.pos[id], ns = C.nameSize(id), fs = labFs(ns, z), w = label(n).length * fs * 0.56 + 3;
      var box = [p.x - p.r - 1, p.y - fs * 0.62, p.x + p.r + 3.5 + w, p.y + fs * 0.62];
      var must = id === selId || ns.tier >= 4;
      if (!(must || (hl.kind && hl.has(id)) || ns.tier >= 3 || z >= 1.25)) return;
      var clash = placed.some(function (b) { return box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]; });
      if (clash && !must) return;
      out[id] = 1; placed.push(box);
    });
    return out;
  }


  function hull2(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    lo.pop(); up.pop(); return lo.concat(up);
  }
  function inHull(h, x, y, pad) {
    for (var i = 0; i < h.length; i++) { var a = h[i], b = h[(i + 1) % h.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.sqrt(ex * ex + ey * ey) || 1; if ((ex * (y - a[1]) - ey * (x - a[0])) / l < pad) return false; }
    return true;
  }
  var REG_PAD = 20;
  function drawRegions(L, vis, z, gReg) {
    var n = 0, intr = 0;
    C.schools.forEach(function (code) {
      var ids = L.ids.filter(function (id) { var s = M.byId[id].schools || []; return vis[id] && s.length === 1 && s[0] === code; });
      if (ids.length < 3) return;
      var pts = []; ids.forEach(function (id) { var p = L.pos[id]; for (var a = 0; a < 8; a++) pts.push([p.x + Math.cos(a * 0.7854) * (p.r + 2), p.y + Math.sin(a * 0.7854) * (p.r + 2)]); });
      var h = hull2(pts); if (h.length < 3) return;
      var st = C.schoolStyle(code), d = 'M' + h.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join('L') + 'Z';
      var g = el('g', { 'class': 'net-region', 'data-school': code }, gReg);
      var body = el('g', { opacity: 0.12 }, g);
      el('path', { d: d, fill: st.color, stroke: st.color, 'stroke-width': REG_PAD * 2, 'stroke-linejoin': 'round' }, body);
      var inner = {}; ids.forEach(function (id) { inner[id] = 1; });
      L.ids.forEach(function (id) { if (!vis[id] || inner[id]) return; var p = L.pos[id]; if (inHull(h, p.x, p.y, 0)) intr++; });
      var cx = 0, top = 1e9; h.forEach(function (q) { if (q[1] < top) { top = q[1]; cx = q[0]; } });
      var fs = 24 / Math.max(1, Math.pow(z, 0.6));
      var t = el('text', { x: cx.toFixed(1), y: (top - REG_PAD - 7).toFixed(1), 'text-anchor': 'middle', 'font-size': fs, 'class': 'net-reg-lab', fill: st.color, stroke: P.paper, 'stroke-width': 3, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, g);
      t.textContent = (st.label + ' · ' + ids.length + '명').toUpperCase();
      n++;
    });
    root.setAttribute('data-school-regions', String(n)); root.setAttribute('data-school-intruders', String(intr));
  }


  function focusOn(L, vis, W, H, ids, kmax, kmin) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, c = 0;
    ids.forEach(function (id) { var p = L.pos[id]; if (!p || !vis[id]) return; c++; x0 = Math.min(x0, p.x - p.r); y0 = Math.min(y0, p.y - p.r); x1 = Math.max(x1, p.x + p.r + p.w); y1 = Math.max(y1, p.y + p.r); });
    if (!c) return false;
    var bw = Math.max(x1 - x0, 60), bh = Math.max(y1 - y0, 40), pad = 70;
    var k = Math.min((W - pad * 2) / bw, (H - pad * 2 - 40) / bh);
    k = Math.max(view.kfit * kmin, Math.min(view.kfit * kmax, k));
    view.k = k; view.x = W / 2 - (x0 + x1) / 2 * k; view.y = H / 2 + 14 - (y0 + y1) / 2 * k; return true;
  }


  function mode(st) {
    var s = st.sel;
    return (s && s.kind === 'person' && egoOn && !st.route && (M.byId[s.id])) ? 'ego' : 'all';
  }
  function render(changed) {
    var st = A.state, f = st.filters, md = mode(st), L = md === 'ego' ? egoLayout(st.sel.id) : globalLayout();
    var W = root.clientWidth || 900, H = root.clientHeight || 600;
    var key = md + '|' + (md === 'ego' ? st.sel.id : '') + '|' + W + 'x' + H;
    var hl = A.highlight(), sel = st.sel, selId = sel && sel.kind === 'person' ? sel.id : null;
    var vis = {}; L.ids.forEach(function (id) { var n = M.byId[id]; if (id === selId || A.passPerson(n)) vis[id] = 1; });
    if (focusReq && !sel && md === 'all') lastKey = '';
    var refit = key !== lastKey; if (refit) { lastKey = key; fit(L, W, H); }
    if ((focusReq || refit) && !skipFocus && md === 'all' && sel) {
      if (sel.kind === 'person') { var nb = [sel.id]; (ADJ[sel.id] || []).forEach(function (e) { if (A.passEdge(e)) nb.push(e.source_id === sel.id ? e.target : e.source_id); }); focusOn(L, vis, W, H, nb, 2.4, 1.6); }
      else if (sel.kind === 'concept') { var ci = M.conceptInfo(sel.id); if (ci && ci.memberIds) focusOn(L, vis, W, H, ci.memberIds, 3, 1); }
    } else if (refit && netzOn && !sel && md === 'all') {
      var cids = NETC && L.pos[NETC] ? [NETC] : null;
      view.k = view.kfit * NETZ;
      if (!cids) { var cx = (L.bbox[0] + L.bbox[2]) / 2, cy = (L.bbox[1] + L.bbox[3]) / 2; view.x = W / 2 - cx * view.k; view.y = H / 2 + 14 - cy * view.k; }
      else { var pc = L.pos[NETC]; view.x = W / 2 - pc.x * view.k; view.y = H / 2 + 14 - pc.y * view.k; }
    }
    focusReq = false; skipFocus = false;
    var hlE = {}; hl.edges.forEach(function (e) { hlE[e.source_id + '|' + e.target + '|' + e.type] = 1; });
    var z = view.k / view.kfit;
    relMapN = {};
    while (world.firstChild) world.removeChild(world.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    applyView();


    var gReg = el('g', { 'class': 'net-regions', 'aria-hidden': 'true' }, world), gHull = el('g', { 'class': 'net-hulls' }, world), gEdge = el('g', { 'class': 'net-edges' }, world), gNode = el('g', { 'class': 'net-nodes' }, world), gLab = el('g', { 'class': 'net-labs' }, world);


    var pair = {}, edges = L.edges.filter(function (e) { return vis[e.source_id] && vis[e.target] && A.passEdge(e); });
    var edgeEls = [], relC = [];
    edges.forEach(function (e) { var k = [e.source_id, e.target].sort().join('|'); (pair[k] = pair[k] || []).push(e); });
    var nEdges = 0;
    edges.forEach(function (e) {
      var a = L.pos[e.source_id], b = L.pos[e.target], k = [e.source_id, e.target].sort().join('|'), grp = pair[k], i = grp.indexOf(e);
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
      var bend = (i - (grp.length - 1) / 2) * 16 + (grp.length === 1 ? 0 : 0);
      var directed = !SYMM[e.type];
      var s0 = a.r + 1, s1 = b.r + (directed ? 5 : 1);
      var sx = a.x + ux * s0, sy = a.y + uy * s0, ex = b.x - ux * s1, ey = b.y - uy * s1;
      var cx = (sx + ex) / 2 - uy * bend * 1.6, cy = (sy + ey) / 2 + ux * bend * 1.6;
      var ls = C.lineStyle(e), on = hl.kind && (hlE[e.source_id + '|' + e.target + '|' + e.type] || ((hl.kind === 'sel' && md === 'ego') && (e.source_id === selId || e.target === selId)));
      var dim = hl.kind && !on;
      var d0 = 'M' + sx.toFixed(1) + ',' + sy.toFixed(1) + 'Q' + cx.toFixed(1) + ',' + cy.toFixed(1) + ' ' + ex.toFixed(1) + ',' + ey.toFixed(1);
      var g = el('g', { 'class': 'net-edge' + (dim ? ' dim' : ''), 'data-s': e.source_id, 'data-t': e.target }, gEdge);
      if (on) el('path', { d: d0, fill: 'none', stroke: P.paper, 'stroke-width': ls.width + 4, 'stroke-linecap': 'round' }, g);
      var p = el('path', { d: d0, fill: 'none', stroke: on ? P.brick : P.ink, 'stroke-width': on ? ls.width + 0.9 : ls.width, 'stroke-opacity': on ? 1 : ls.opacity * 0.72, 'stroke-dasharray': ls.dash || null, 'stroke-linecap': ls.cap, 'marker-end': directed ? (on ? 'url(#netArrB)' : 'url(#netArrI)') : null }, g);
      var t = el('title', {}, g); t.textContent = M.byId[e.source_id].name + ' → ' + M.byId[e.target].name + ' · ' + C.typeKo(e.type) + (C.isInterp(e) ? ' (해석)' : '') + ' · ' + A.format.yearsOf(e) + ' · 확신도 ' + e.conf;
      nEdges++; edgeEls.push(g);
      if (selId && (e.source_id === selId || e.target === selId)) relC.push({ e: e, sx: sx, sy: sy, cx: cx, cy: cy, ex: ex, ey: ey });
    });


    var nHull = 0, rings = [], slotsMap = conceptSlots(), memSet = {};
    if (f.interp) {
      conceptsMembers().forEach(function (g) { var m = {}; g.ids.forEach(function (id) { m[id] = 1; }); memSet[g.c.id] = m; });
      L.ids.forEach(function (id) {
        if (!vis[id]) return; var cl = slotsMap[id]; if (!cl) return; var p = L.pos[id], n = M.byId[id];
        cl.forEach(function (cid, slot) {
          var st2 = C.conceptStyle(cid), on = sel && sel.kind === 'concept' && sel.id === cid, dim = hl.kind && !hl.has(cid) && !hl.has(id), R = ringR(p, slot);
          var gh = el('g', { 'class': 'net-ring' + (dim ? ' dim' : ''), 'data-c': cid, 'data-pid': id }, gHull);
          el('path', { d: C.glyphPath(C.nodeShape(n), p.x, p.y, R), fill: 'url(#netpat-' + cid + ')', stroke: st2.color, 'stroke-width': on ? 3 : 2.2, 'stroke-dasharray': st2.dash || '3 2', 'stroke-linecap': st2.cap, 'stroke-linejoin': 'round' }, gh);
          rings.push({ c: cid, id: id, r: R, members: memSet[cid] });
        });
      });
      nHull = Object.keys(memSet).filter(function (cid) { return L.ids.some(function (id) { return vis[id] && memSet[cid][id]; }); }).length;
      keysEl.innerHTML = conceptsMembers().filter(function (g) { return memSet[g.c.id] && L.ids.some(function (id) { return vis[id] && memSet[g.c.id][id]; }); }).map(function (g) {
        var st2 = C.conceptStyle(g.c.id), why = g.ci.who.map(function (w) { return w.text; }).join(' / ');
        return '<button type="button" class="net-key ' + (st2.pattern === 'diag' ? 'kd' : 'kp') + (sel && sel.kind === 'concept' && sel.id === g.c.id ? ' on' : '') + '" data-c="' + g.c.id + '" title="' + String(why).replace(/"/g, '&quot;') + '" style="--kc:' + st2.color + '">' + swatch(g.c.id) + g.c.name + '</button>';
      }).join('');
    } else keysEl.innerHTML = '';


    var nN = 0, labShow = labelPlan(L, vis, md, hl, selId, z);
    if (regOn && md === 'all') drawRegions(L, vis, z, gReg); else { root.setAttribute('data-school-regions', '0'); root.setAttribute('data-school-intruders', '0'); }
    L.ids.forEach(function (id) {
      if (!vis[id]) return;
      var n = M.byId[id], p = L.pos[id], ns = C.nameSize(id), ps = C.personStyle(n), isSel = id === selId, isStub = n.kind === 'stub';
      var inHl = !hl.kind || hl.has(id), dim = hl.kind && md !== 'ego' && !inHl;
      var showLab = !!labShow[id], fs = md === 'ego' ? ns.px : labFs(ns, z);
      var g = el('g', { 'class': 'net-node' + (dim ? ' dim' : '') + (isSel ? ' sel' : ''), 'data-pid': id, tabindex: 0, role: 'button', 'aria-label': n.name + ' · 관계 ' + ns.degree + '건' }, gNode);
      if (isSel) el('path', { d: C.glyphPath(C.nodeShape(n), p.x, p.y, p.r + 5), fill: P.paper, stroke: P.brick, 'stroke-width': 2.4 }, g);
      el('path', { d: C.glyphPath(C.nodeShape(n), p.x, p.y, p.r), fill: isStub ? P.paper : ps.color, stroke: isStub ? P.muted : ps.color, 'stroke-width': isStub ? 1.6 : 1, 'stroke-dasharray': isStub ? '2.2 1.8' : null }, g);
      el('circle', { cx: p.x, cy: p.y, r: Math.max(p.r + 4, 9), fill: 'transparent' }, g);
      var tt = el('title', {}, g); tt.textContent = n.name + (n.name_ko ? ' · ' + n.name_ko : '') + ' · 기록된 관계 ' + ns.degree + '건' + (isStub ? ' · 아카이브 밖 인물(stub)' : '');
      var lab = null;
      if (showLab) {
        lab = el('text', { x: p.x + p.r + 3.5, y: p.y + fs * 0.34, 'font-size': fs, 'class': 'net-lab' + (isStub ? ' stub' : ''), fill: isStub ? P.muted : P.ink, stroke: P.paper, 'stroke-width': 3.4 / Math.max(1, Math.pow(z, 0.8)), 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-weight': isSel ? 700 : 500 }, gLab);
        lab.textContent = label(n);
        if (dim) lab.setAttribute('opacity', '.2');
        lab.setAttribute('data-pid', id);
      }
      g._lab = lab; nN++;
    });


    var gRel = el('g', { 'class': 'net-rels' }, world), relN = 0, relBad = 0;
    if (relC.length) {
      var kk = Math.max(view.k, 0.01), cfs = 11.5 / kk, ch = 18 / kk, boxes = [], placedR = [], padR = 2 / kk;
      Array.prototype.forEach.call(gLab.querySelectorAll('text'), function (t) { try { var b = t.getBBox(); boxes.push({ x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }); } catch (er) {} });
      L.ids.forEach(function (id) { if (!vis[id]) return; var p = L.pos[id], rr = p.r + 3; boxes.push({ x0: p.x - rr, x1: p.x + rr, y0: p.y - rr, y1: p.y + rr }); });
      var hitR = function (a, b) { return Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0; };
      var TS = [.5, .42, .58, .34, .66, .26, .74, .18, .82, .12, .88], OFS = [0, 1.1, -1.1, 2.2, -2.2, 3.3, -3.3, 4.4, -4.4];
      relC.forEach(function (c) {
        var lb = A.relLabelShort(c.e, selId), tw = (lb.text.length * 11.8 + 14) / kk, best = null, bn = 1e9;
        for (var ti = 0; ti < TS.length; ti++) for (var oi = 0; oi < OFS.length; oi++) {
          var t = TS[ti], u = 1 - t, px = u * u * c.sx + 2 * u * t * c.cx + t * t * c.ex, py = u * u * c.sy + 2 * u * t * c.cy + t * t * c.ey;
          var tx = 2 * u * (c.cx - c.sx) + 2 * t * (c.ex - c.cx), ty = 2 * u * (c.cy - c.sy) + 2 * t * (c.ey - c.cy), tl = Math.sqrt(tx * tx + ty * ty) || 1, o2 = OFS[oi] * ch;
          px -= ty / tl * o2; py += tx / tl * o2;
          var r = { x0: px - tw / 2, x1: px + tw / 2, y0: py - ch / 2, y1: py + ch / 2 }, n = 0;
          boxes.forEach(function (q) { if (hitR(r, q)) n++; });
          placedR.forEach(function (q) { if (hitR(r, { x0: q.x0 - padR, x1: q.x1 + padR, y0: q.y0 - padR, y1: q.y1 + padR })) n++; });
          var sc = n * 1000 + Math.abs(OFS[oi]) * 14 + Math.abs(t - .5) * 30;
          if (sc < bn) { bn = sc; best = r; }
        }
        var lead = null;
        if (bn >= 1000) {
          var pm = { x: .25 * c.sx + .5 * c.cx + .25 * c.ex, y: .25 * c.sy + .5 * c.cy + .25 * c.ey }, fb = null;
          for (var dd = 14; dd <= 260 && !fb; dd += 8) for (var an = 0; an < 32; an++) {
            var ag = an * Math.PI / 16, gd = dd / kk, gx = pm.x + Math.cos(ag) * (gd + tw / 2 * Math.abs(Math.cos(ag))), gy = pm.y + Math.sin(ag) * gd, r2 = { x0: gx - tw / 2, x1: gx + tw / 2, y0: gy - ch / 2, y1: gy + ch / 2 }, n2 = 0;
            boxes.forEach(function (q) { if (hitR(r2, q)) n2++; });
            placedR.forEach(function (q) { if (hitR(r2, { x0: q.x0 - padR, x1: q.x1 + padR, y0: q.y0 - padR, y1: q.y1 + padR })) n2++; });
            if (!n2) { fb = r2; break; }
          }
          if (fb) { best = fb; bn = 0; lead = pm; }
        }
        placedR.push(best); if (bn >= 1000) relBad++;
        relN++;
        var key = c.e.source_id + '|' + c.e.type + '|' + c.e.target + '|' + c.e.from;
        relMapN[key] = c.e;
        if (lead) el('line', { x1: lead.x.toFixed(2), y1: lead.y.toFixed(2), x2: Math.max(best.x0, Math.min(best.x1, lead.x)).toFixed(2), y2: Math.max(best.y0, Math.min(best.y1, lead.y)).toFixed(2), stroke: P.brick, 'stroke-width': (1 / kk).toFixed(3), 'stroke-dasharray': (1.5 / kk).toFixed(2) + ' ' + (2 / kk).toFixed(2), 'pointer-events': 'none' }, gRel);
        var g = el('g', { 'class': 'net-rel', 'data-ek': key, tabindex: 0, role: 'button', 'aria-label': lb.full + ' (누르면 상세로 이동)' }, gRel);
        var ti2 = el('title', {}, g); ti2.textContent = lb.full;
        var interp = C.isInterp ? C.isInterp(c.e) : c.e.type === 'associated_with';
        el('rect', { x: best.x0.toFixed(2), y: best.y0.toFixed(2), width: tw.toFixed(2), height: ch.toFixed(2), rx: (9 / kk).toFixed(2), fill: P.paper, stroke: P.brick, 'stroke-width': (1.5 / kk).toFixed(3), 'stroke-dasharray': interp ? (3 / kk).toFixed(2) + ' ' + (2.5 / kk).toFixed(2) : null }, g);
        var tx = el('text', { x: ((best.x0 + best.x1) / 2).toFixed(2), y: (best.y0 + ch * 0.71).toFixed(2), 'text-anchor': 'middle', 'font-size': cfs.toFixed(3), 'font-weight': 700, fill: P.ink }, g);
        tx.textContent = lb.text;
      });
    }
    root.setAttribute('data-rel-labels', String(relN)); root.setAttribute('data-rel-label-overlaps', String(relBad));
    var bad = checkRings(L, vis, rings);
    root.setAttribute('data-hull-violations', String(bad.length)); root.setAttribute('data-hull-areas', String(nHull)); root.setAttribute('data-hull-rings', String(rings.length)); root.setAttribute('data-hull-detail', bad.join(','));
    countEl.textContent = (md === 'ego' ? '1단계: ' : '전체: ') + nN + '명 · 관계 ' + nEdges + '건' + (nHull ? ' · 경향 ' + nHull : '');
    var showBtn = sel && sel.kind === 'person' && !st.route;
    egoBtn.style.display = showBtn ? '' : 'none';
    egoBtn.textContent = egoOn ? '전체 관계망 보기' : '선택 인물 1단계만';
    egoBtn.setAttribute('aria-pressed', String(egoOn));
    if (md === 'ego' && !(ADJ[selId] || []).length) countEl.textContent += ' · 이 인물은 인물 간 관계가 기록되어 있지 않습니다(기관·사건 관계는 상세 패널)';
  }

  function relGo(ek) {
    var e = relMapN[ek]; if (!e) return;
    if (A.focusRelation) A.focusRelation(e);
    else { var sel = A.state.sel, o = sel && sel.id === e.source_id ? e.target : e.source_id; A.select('person', o); }
  }
  function fit(L, W, H) {
    var b = L.bbox.slice(), pad = 36;
     [].forEach(function (h) { var r = h.rect; b[0] = Math.min(b[0], r[0], h.hp.pts.reduce(function (m, p) { return Math.min(m, p[0]); }, 1e9)); b[1] = Math.min(b[1], r[1], h.hp.pts.reduce(function (m, p) { return Math.min(m, p[1]); }, 1e9)); b[2] = Math.max(b[2], r[2], h.hp.pts.reduce(function (m, p) { return Math.max(m, p[0]); }, -1e9)); b[3] = Math.max(b[3], r[3], h.hp.pts.reduce(function (m, p) { return Math.max(m, p[1]); }, -1e9)); });
    var bw = b[2] - b[0], bh = b[3] - b[1];

    var k = Math.min((W - pad * 2) / bw, (H - pad * 2 - 40) / bh);
    if (!isFinite(k) || k <= 0) k = 1;
    k = Math.min(k, 1.15);
    view.kfit = k; view.k = k;
    view.x = (W - bw * k) / 2 - b[0] * k; view.y = (H - bh * k) / 2 - b[1] * k + 14;
  }
  function applyView() { world.setAttribute('transform', 'translate(' + view.x.toFixed(1) + ',' + view.y.toFixed(1) + ') scale(' + view.k.toFixed(4) + ')'); }


  function hover(id) {
    if (hovered === id) return; hovered = id;
    var nb = null;
    if (id) { nb = {}; nb[id] = 1; (ADJ[id] || []).forEach(function (e) { nb[e.source_id] = 1; nb[e.target] = 1; }); }
    world.querySelectorAll('.net-node').forEach(function (g) { g.style.opacity = nb && !nb[g.dataset.pid] ? '.2' : ''; });
    world.querySelectorAll('.net-lab').forEach(function (t) { t.style.opacity = nb && !nb[t.dataset.pid] ? '.15' : ''; });
    world.querySelectorAll('.net-edge').forEach(function (g) { g.style.opacity = nb && g.dataset.s !== id && g.dataset.t !== id ? '.08' : ''; });
  }

  function zoomAt(fx, fy, k2) {
    var lo = view.kfit * 0.7, hi = view.kfit * 5; k2 = Math.max(lo, Math.min(hi, k2));
    var wx = (fx - view.x) / view.k, wy = (fy - view.y) / view.k;
    view.k = k2; view.x = fx - wx * k2; view.y = fy - wy * k2; render([]);
  }


  function swatch(cid, w, h) {
    var st = C.conceptStyle(cid), id = 'sw' + Math.random().toString(36).slice(2, 7); w = w || 22; h = h || 14;
    return '<svg class="net-sw" width="' + w + '" height="' + h + '" aria-hidden="true"><defs>' + C.conceptPattern(cid, id, 'dark') + '</defs><rect x="1" y="1" width="' + (w - 2) + '" height="' + (h - 2) + '" rx="' + (h / 2 - 1) + '" fill="url(#' + id + ')" stroke="' + st.color + '" stroke-width="1.6" stroke-dasharray="' + st.dash + '" stroke-linecap="' + st.cap + '"/></svg>';
  }

  function legend() {
    var hat = M.tendencies.slice(0, 2).map(function (t) { return swatch(t.id, 46, 16); }).join('');
    return '<div>' + hat + '<span>경향 고리 = 그 경향에 묶인 구성원(귀속 대상) 노드에만 붙는 고리. 모양으로 구분: 빗금 + 긴 파선 = Tendenza, 점무늬 + 짧은 점선 = Analoge Architektur(색 없이도). 고리 안에는 그 노드뿐(비구성원 0, 화면 속성 data-hull-violations로 검사). 위쪽 경향 버튼 = 이름 · 귀속 원문은 마우스를 올리면 표시</span></div>' +
      '<div><svg width="46" height="16"><rect x="2" y="2" width="42" height="12" rx="6" fill="#1B3560" fill-opacity=".14" stroke="#1B3560" stroke-opacity=".14" stroke-width="4"/></svg><span>옅은 색 영역 = 한 학교에만 속한 인물들을 감싼 소속 바탕(학교 이름·인원 표시). 관계·경향이 아니며, 다른 학교·복수 소속 인물이 영역 안에 놓일 수 있음(위치는 배치 결과). 위쪽 "학교 영역"으로 끄기</span></div>' +
      '<div><svg width="46" height="16"><path d="M2 8 L44 8" stroke="#171512" stroke-width="2.1"/></svg><span>선 = 인물↔인물 관계(조교·지도·수학·파트너·공저·편집·친족 등). 화살표 = 방향이 있는 관계(source → target). 점선 = 해석</span></div>' +
      '<div>' + C.glyphSvg('pentagon', 14, 'none', '#554E40', 1.6) + '<span>점선 윤곽 도형 = 아카이브에 항목이 없는 외부 인물(stub)</span></div>' +
      '<div><span>배치는 힘 계산(결정론적). 같은 학교끼리 모이고 관계선이 이름을 당긴다. <b>거리·위치는 의미 없음</b>. 휠 = 확대, 끌기 = 이동. 이름 라벨은 큰 이름 위주, 확대하면 겹치지 않는 범위에서 더 보임. 이름을 고르면(검색 포함) 그 인물과 이웃으로 이동·확대</span></div>';
  }


  A.registerView('net', {
    mount: function (el0) {
      root = el0;
      el0.innerHTML = '<div class="net-bar"><span class="net-count" role="status"></span><span class="net-keys"></span><button class="net-btn net-ego" type="button" style="display:none"></button><button class="net-btn net-reg" type="button" aria-pressed="true">학교 영역</button>' +
        '<span class="net-zoom"><button class="net-btn" type="button" data-z="in" aria-label="확대">＋</button><button class="net-btn" type="button" data-z="out" aria-label="축소">－</button><button class="net-btn" type="button" data-z="fit" aria-label="처음 위치">맞춤</button></span></div>' +
        '<svg class="net-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="인물 관계망"><defs>' +
        M.tendencies.map(function (t) { return C.conceptPattern(t.id, 'netpat-' + t.id, 'dark'); }).join('') +
        '<marker id="netArrI" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L10,5 L0,9z" fill="#171512" fill-opacity=".75"/></marker>' +
        '<marker id="netArrB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L10,5 L0,9z" fill="#8E3720"/></marker></defs><g class="net-world"></g></svg>';
      svg = el0.querySelector('.net-svg'); world = el0.querySelector('.net-world'); bar = el0.querySelector('.net-bar'); countEl = el0.querySelector('.net-count'); keysEl = el0.querySelector('.net-keys'); egoBtn = el0.querySelector('.net-ego');
      egoBtn.addEventListener('click', function () { egoOn = !egoOn; lastKey = ''; focusReq = !egoOn; render([]); });
      regBtn = el0.querySelector('.net-reg');
      regBtn.addEventListener('click', function () { regOn = !regOn; regBtn.setAttribute('aria-pressed', String(regOn)); render([]); });
      bar.addEventListener('click', function (e) {
        var kb = e.target.closest('.net-key'); if (kb) { A.select('concept', kb.dataset.c); return; } var b = e.target.closest('[data-z]'); if (!b) return; var W = root.clientWidth, H = root.clientHeight;
        if (b.dataset.z === 'fit') { lastKey = ''; netzOn = false; skipFocus = true; render([]); } else zoomAt(W / 2, H / 2, view.k * (b.dataset.z === 'in' ? 1.3 : 1 / 1.3));
      });
      svg.addEventListener('wheel', function (e) { e.preventDefault(); var r = svg.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, view.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
      svg.addEventListener('pointerdown', function (e) { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; dragMoved = false; });
      window.addEventListener('pointermove', function (e) {
        if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
        if (dragMoved) { view.x = drag.vx + dx; view.y = drag.vy + dy; applyView(); }
      });
      window.addEventListener('pointerup', function () { if (drag && dragMoved) { drag = null; setTimeout(function () { dragMoved = false; }, 0); render([]); } else drag = null; });
      svg.addEventListener('click', function (e) {
        if (dragMoved) return;
        var rl = e.target.closest('.net-rel'); if (rl) { relGo(rl.dataset.ek); return; }
        var nd = e.target.closest('.net-node,.net-lab'); if (nd && nd.dataset.pid) { A.select('person', nd.dataset.pid); return; }
        var hc = e.target.closest('.net-key'); if (hc) A.select('concept', hc.dataset.c);
      });
      svg.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target.closest('.net-node,.net-key,.net-rel'); if (!t) return; e.preventDefault();
        if (t.dataset.ek) { relGo(t.dataset.ek); return; }
        if (t.dataset.pid) A.select('person', t.dataset.pid); else A.select('concept', t.dataset.c);
      });
      svg.addEventListener('mouseover', function (e) { var nd = e.target.closest('.net-node'); hover(nd ? nd.dataset.pid : null); });
      svg.addEventListener('mouseleave', function () { hover(null); });
      if (document.fonts) document.fonts.ready.then(function () { if (A.state.view === 'net') { gl = null; egoCache = {}; lastKey = ''; render([]); netzOn = false; } });
    },
    update: function (state, changed) {
      hovered = null;
      if (changed && (changed.indexOf('sel') >= 0 || changed.indexOf('view') >= 0 || changed.indexOf('init') >= 0)) focusReq = true;
      render(changed || []);
    },
    legend: legend
  });
})();
