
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
  var showAll = false, ptrs = {}, pinch = null, regOn = true, regBtn, focusReq = false, skipFocus = false, netzOn = false;

  var QS = new URLSearchParams(location.search), NETZ = parseFloat(QS.get('netz')), NETC = QS.get('netc');
  var DBG = /(^|[#&])netdbg=1/.test(location.hash);
  netzOn = isFinite(NETZ) && NETZ > 0; if (QS.get('netego') === '0') egoOn = false;

  if (!A.relLabelShort) (function () {
    function sur(id) { var n = M.byId[id], nm = n ? String(n.name || id) : String(id); return A.nameSplit ? A.nameSplit(nm).sur : nm.trim().split(/\s+/).pop(); }

    var J = function (o, p) { return o + (A.josa ? A.josa(o, p) : ''); };
    var T = {
      assistant_of: function (o) { return [o + '의 조교로 일함', J(o, '이/가') + ' 조교로 일함']; },
      diploma_under: function (o) { return [o + '의 지도로 졸업설계', J(o, '이/가') + ' 지도받아 졸업설계']; },
      phd_under: function (o) { return [o + '의 지도로 박사 과정', J(o, '이/가') + ' 지도받아 박사 과정']; },
      studied_with: function (o) { return [o + '에게 배움', J(o, '이/가') + ' 배움']; },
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

  var ANCH = { ETH: [0.20, 0.50], EPFL: [0.80, 0.20], USI: [0.78, 0.86] };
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
      return { id: id, n: n, a: a, x: base[0] + Math.cos(ang) * rad, y: base[1] + Math.sin(ang) * rad, vx: 0, vy: 0, m: 1 + Math.min(C.nameSize(id).degree, 16) / 5, r: rOf(n), w: (C.nameSize(id).tier >= 3 || opts.center != null) ? lw(n) : 0, fix: false };
    });
    if (opts.center != null) { var c0 = nodes[idx[opts.center]]; c0.x = WW / 2; c0.y = WH / 2; c0.fix = true; }
    var cms = conceptsMembers().map(function (g) { return g.ids.filter(function (id) { return idx[id] != null; }).map(function (id) { return idx[id]; }); }).filter(function (g) { return g.length > 1; });
    var links = edges.map(function (e) { return [idx[e.source_id], idx[e.target]]; }).filter(function (l) { return l[0] != null && l[1] != null; });
    var N = nodes.length, IT = 420, i, j, it;
    for (it = 0; it < IT; it++) {
      var al = 1 - it / IT; al = 0.04 + 0.96 * al * al;
      for (i = 0; i < N; i++) for (j = i + 1; j < N; j++) {
        var a = nodes[i], b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01, d = Math.sqrt(d2);
        var f = (opts.rep || 17000) * Math.sqrt(a.m * b.m) / d2; if (f > 26) f = 26;   // P7-A: 관계 수가 큰 허브끼리는 더 멀리 민다   // P7-A: 반발력 확대
        dx /= d; dy /= d; a.vx += dx * f * al; a.vy += dy * f * al; b.vx -= dx * f * al; b.vy -= dy * f * al;
      }
      links.forEach(function (l) {
        var a = nodes[l[0]], b = nodes[l[1]], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + 0.01, L = opts.len || 150, f = 0.05 * (d - L);
        dx /= d; dy /= d; a.vx += dx * f * al; a.vy += dy * f * al; b.vx -= dx * f * al; b.vy -= dy * f * al;
      });
      cms.forEach(function (g) {
        var cx = 0, cy = 0; g.forEach(function (k) { cx += nodes[k].x; cy += nodes[k].y; }); cx /= g.length; cy /= g.length;
        g.forEach(function (k) { nodes[k].vx += (cx - nodes[k].x) * 0.012 * al; nodes[k].vy += (cy - nodes[k].y) * 0.012 * al; });
      });
      nodes.forEach(function (n) {
        var t = n.a || [WW / 2, WH / 2], g = n.a ? (opts.anchor == null ? 0.010 : opts.anchor) : 0.0034;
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

  var FPAD = 16, FTOP = 16, FB = [22, 52, 22, 20], fitB = [0, 0, 1, 1];
  function stretchTo(L, W, H) {
    var b = L.bbox, bw = b[2] - b[0], bh = b[3] - b[1];
    if (!(bw > 0 && bh > 0)) return L;
    var f = ((W - FPAD * 2) / (H - FPAD * 2 - FTOP)) / (bw / bh);
    f = Math.max(1 / 1.8, Math.min(1.8, f));
    if (Math.abs(f - 1) < 0.03) return L;
    var key = Math.round(Math.log(f) * 20);
    L._st = L._st || {}; if (L._st[key]) return L._st[key];
    var sx = f > 1 ? f : 1, sy = f > 1 ? 1 : 1 / f, pos = {}, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    L.ids.forEach(function (id) {
      var p = L.pos[id], q = { x: b[0] + (p.x - b[0]) * sx, y: b[1] + (p.y - b[1]) * sy, r: p.r, w: p.w }; pos[id] = q;
      x0 = Math.min(x0, q.x - q.r); y0 = Math.min(y0, q.y - q.r); x1 = Math.max(x1, q.x + q.r + q.w); y1 = Math.max(y1, q.y + q.r);
    });
    return (L._st[key] = { pos: pos, ids: L.ids, edges: L.edges, bbox: [x0, y0, x1, y1] });
  }
  function egoLayout(pid) {
    if (egoCache[pid]) return egoCache[pid];
    var set = {}; set[pid] = 1;
    (ADJ[pid] || []).forEach(function (e) { set[e.source_id] = 1; set[e.target] = 1; });
    var ids = Object.keys(set).sort(), es = NET_EDGES.filter(function (e) { return set[e.source_id] && set[e.target]; });
    return (egoCache[pid] = layout(ids, es, { center: pid, rep: 14000, len: 200, anchor: 0.004 }));
  }

  function labFs(ns, z) { return ns.px / Math.max(1, Math.pow(z, 0.8)) * (root && root.clientWidth <= 800 ? 1.55 : 1); }
  var TOP3 = null;
  function top3() {
    if (TOP3) return TOP3; TOP3 = {};
    C.schools.forEach(function (code) {
      M.nodes.filter(function (n) { return isPersonNode(n) && (n.schools || []).length === 1 && n.schools[0] === code && (n.kind === 'person' || ADJ[n.id]); })
        .sort(function (a, b) { return C.nameSize(b.id).degree - C.nameSize(a.id).degree || (a.id < b.id ? -1 : 1); }).slice(0, 3).forEach(function (n) { TOP3[n.id] = 1; });
    });
    return TOP3;
  }

  var LAB_ORDER = ['R', 'L', 'T', 'B', 'TR', 'TL', 'BR', 'BL'];
  function labCand(c, p, fs, w, d) {
    var r = p.r + (d || 0), q = r * 0.72 + 1.5;
    if (c === 'R') return { x: p.x + r + 3.5, y: p.y + fs * 0.34, a: 'start', box: [p.x + r + 2.5, p.y - fs * 0.62, p.x + r + 3.5 + w, p.y + fs * 0.62] };
    if (c === 'L') return { x: p.x - r - 3.5, y: p.y + fs * 0.34, a: 'end', box: [p.x - r - 3.5 - w, p.y - fs * 0.62, p.x - r - 2.5, p.y + fs * 0.62] };
    if (c === 'T') return { x: p.x, y: p.y - r - fs * 0.5, a: 'middle', box: [p.x - w / 2, p.y - r - fs * 1.2, p.x + w / 2, p.y - r - 0.5] };
    if (c === 'B') return { x: p.x, y: p.y + r + fs * 0.95, a: 'middle', box: [p.x - w / 2, p.y + r + 0.5, p.x + w / 2, p.y + r + fs * 1.25] };
    var up = c.charAt(0) === 'T', rt = c.charAt(1) === 'R', y = up ? p.y - q - fs * 0.15 : p.y + q + fs * 0.85;
    return { x: p.x + (rt ? q : -q), y: y, a: rt ? 'start' : 'end', box: [rt ? p.x + q : p.x - q - w, y - fs * 0.9, rt ? p.x + q + w : p.x - q, y + fs * 0.25] };
  }
  function labelPlan(L, vis, md, hl, selId, z, obst, vw) {
    var out = {}, placed = (obst || []).slice(), T3 = top3(), ids = L.ids.filter(function (id) { return vis[id]; });
    if (md === 'ego') { ids.forEach(function (id) { out[id] = { c: 'R', d: 0 }; }); return out; }
    function pr(id) { var ns = C.nameSize(id); return (id === selId ? 1e6 : 0) + (hl.kind && hl.has(id) ? 1e5 : 0) + ns.degree * 10 + ns.tier; }
    ids.sort(function (a, b) { return pr(b) - pr(a) || (a < b ? -1 : 1); });
    var nodeBoxes = ids.map(function (id) { var p = L.pos[id], rr = p.r + 1.5; return { id: id, b: [p.x - rr, p.y - rr, p.x + rr, p.y + rr] }; });
    function hit(b, o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; }
    ids.forEach(function (id) {
      var n = M.byId[id], p = L.pos[id], ns = C.nameSize(id), fs = labFs(ns, z), w = label(n).length * fs * 0.6 + 3;
      var must = id === selId;
      if (!(must || (hl.kind && hl.has(id)) || ns.tier >= 3 || T3[id] || z >= 1.25)) return;
      var pick = null, pass, k, dd, DS = [0, 11, 22];
      for (dd = 0; dd < DS.length && !pick; dd++) for (pass = 0; pass < 2 && !pick; pass++) for (k = 0; k < LAB_ORDER.length; k++) {
        var cd = labCand(LAB_ORDER[k], p, fs, w, DS[dd]), bx = cd.box;
        if (vw && (bx[0] < vw[0] || bx[2] > vw[2] || bx[1] < vw[1] || bx[3] > vw[3])) continue;
        if (placed.some(function (o) { return hit(bx, o); })) continue;
        if (pass === 0 && nodeBoxes.some(function (nb) { return nb.id !== id && hit(bx, nb.b); })) continue;
        pick = { c: LAB_ORDER[k], d: DS[dd], box: bx }; break;
      }
      if (!pick) { if (!must) return; pick = { c: 'R', d: 0, box: labCand('R', p, fs, w, 0).box }; }
      out[id] = { c: pick.c, d: pick.d }; placed.push(pick.box);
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
  var REG_PAD = 13;
  function drawRegions(L, vis, z, gReg, vw, narrow) {
    var n = 0, intr = 0, texts = [];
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

      var txt = (st.label + (narrow ? '' : ' · ' + ids.length + '명')).toUpperCase(), tw0 = txt.length * fs * 0.8, x0h = 1e9, bot = -1e9;
      h.forEach(function (q) { x0h = Math.min(x0h, q[0]); bot = Math.max(bot, q[1]); });
      var tx0 = cx, ty = top - REG_PAD - 7, anc = 'middle';
      if (code === 'ETH') { tx0 = x0h - REG_PAD * 0.4; anc = 'start'; }
      else if (code === 'USI') { ty = bot + REG_PAD + fs + 4; }
      if (vw) {
        var lo = anc === 'start' ? tx0 : tx0 - tw0 / 2, hi = lo + tw0;
        if (lo < vw[0] + 4) tx0 += vw[0] + 4 - lo; else if (hi > vw[2] - 4) tx0 -= hi - (vw[2] - 4);
        ty = Math.max(vw[1] + fs + 4, Math.min(vw[3] - 6, ty));
      }
      var t = el('text', { x: tx0.toFixed(1), y: ty.toFixed(1), 'text-anchor': anc, 'font-size': fs, 'class': 'net-reg-lab', fill: st.color, stroke: P.paper, 'stroke-width': 3, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, g);
      t.textContent = txt;
      texts.push(t); n++;
    });
    root.setAttribute('data-school-regions', String(n)); root.setAttribute('data-school-intruders', String(intr));
    return texts;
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
  var esc = A.util.esc, NL_FLAG = /[#&]nl=1/.test(location.hash), FD = (/[#&]fd=([^&]+)/.exec(location.hash) || [])[1] || '';

  var egomEl = null, egomBack = null, egoShowAll = false;
  function phoneNet() { return !!(window.matchMedia && window.matchMedia('(max-width:800px)').matches); }
  function egoActive() { return phoneNet() && !A.state.nf; }
  function degOf(id) { return C.nameSize(id).degree; }
  function nbrsOf(pid) {
    var by = {}, order = [];
    (ADJ[pid] || []).forEach(function (e) {
      if (!A.passEdge(e)) return; var o = e.source_id === pid ? e.target : e.source_id; var n = M.byId[o];
      if (!isPersonNode(n) || !A.passPerson(n)) return;
      if (!by[o]) { by[o] = { id: o, edges: [] }; order.push(o); } by[o].edges.push(e);
    });
    return order.map(function (o) { return by[o]; });
  }
  function startPeople() {
    return M.people.filter(function (p) { return !A.isListOnly(p.id) && A.passPerson(p) && nbrsOf(p.id).length; })
      .sort(function (a, b) { return degOf(b.id) - degOf(a.id) || (a.name < b.name ? -1 : 1); }).slice(0, 15);
  }
  function glyphIn(n, size) { var st = C.personStyle(n); return C.glyphSvg(st.shape, size || 12, st.color); }
  function egoChips(list, hl) {
    return list.map(function (p) { var rt = hl.kind === 'route' && hl.has(p.id); return '<button type="button" class="egom-chip' + (rt ? ' rt' : '') + '" data-ego="' + esc(p.id) + '">' + glyphIn(p, 12) + ' <span>' + esc(p.name) + '</span><i>' + degOf(p.id) + '</i></button>'; }).join('');
  }
  function renderStart(hl) {
    egomEl.innerHTML = '<div class="egom-start"><h3>누구부터 볼까요?</h3><p class="egom-sub">관계가 많이 기록된 사람 15명입니다. 숫자는 기록된 관계 수(학교·기관 포함)입니다. 이름을 누르면 그 사람과 바로 이어진 사람이 나옵니다.</p>' +
      '<div class="egom-chips">' + egoChips(startPeople(), hl) + '</div>' +
      '<label class="egom-qlab" for="egomQ">이름으로 찾기</label><input id="egomQ" class="egom-q" type="search" placeholder="이름 (한글·영문)" autocomplete="off"><div class="egom-res" role="listbox"></div>' +
      '<button type="button" class="egom-full" data-full="1">전체 관계망 보기</button></div>';
  }
  function bestConf(es) { var r = 'C'; es.forEach(function (e) { if (e.conf === 'A' || (e.conf === 'B' && r === 'C')) r = e.conf === 'A' ? 'A' : (r === 'A' ? 'A' : 'B'); }); return r; }
  function splitName(nm) { var s = String(nm).toUpperCase().trim(), p = A.nameSplit(s); return p.given ? [p.given, p.sur] : [s]; }

  function nameHtml(parts, sep) { return parts.map(function (p) { return p.split(' ').map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' '); }).join(sep || '<br>'); }

  function egoFitNames(host) {
    if (!host) return;
    [].forEach.call(host.querySelectorAll('.eg-card, .eg-center'), function (card) {
      var n = card.querySelector('.eg-n, b'); if (!n) return; var cs = getComputedStyle(card), avail = card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
      if (avail <= 0) return; n.style.fontSize = '';
      var ws = n.querySelectorAll('.w'), fs = parseFloat(getComputedStyle(n).fontSize), mw = function () { var m = 0; [].forEach.call(ws, function (w) { m = Math.max(m, w.getBoundingClientRect().width); }); return m; };
      while (mw() > avail && fs > 7) { fs -= .5; n.style.fontSize = fs + 'px'; }
    });
  }

  var EGO_UP = { assistant_of: 1, diploma_under: 1, phd_under: 1, studied_with: 1, worked_at: 1 };

  var EGO_ROLE = { assistant_of: ['조교로 일한 교수', '조교'], diploma_under: ['졸업설계 지도교수', '졸업설계 제자'], phd_under: ['박사 지도교수', '박사 제자'], studied_with: ['스승', '제자'], worked_at: ['일한 사무소', '사무소에서 일함'], partner_of: ['파트너', '파트너'], coauthored_with: ['공동 저술·작업', '공동 저술·작업'], relative_of: ['가족', '가족'] };
  function egoRole(es, pid) {
    var out = [];
    es.forEach(function (e) { var r = EGO_ROLE[e.type], t = r ? r[e.source_id === pid ? 0 : 1] : A.relLabelShort(e, pid).text; if (C.isInterp(e) && t.indexOf('해석') < 0) t += '(해석)'; if (out.indexOf(t) < 0) out.push(t); });
    return out.join(', ');
  }

  var trail = [];
  function koName(id) { var n = M.byId[id]; return n ? (n.name_ko || n.name) : id; }
  function stepEdges(a, b) { return (ADJ[a] || []).filter(function (e) { return (e.source_id === b || e.target === b) && A.passEdge(e); }); }
  function stepText(a, b) {
    var es = stepEdges(a, b), nm = koName(a), J = function (p) { return A.josa ? A.josa(nm, p) : p.split('/')[0]; };
    if (!es.length) return nm + J('과/와') + ' 같은 사무소를 거침';
    var e = es[0], o = e.source_id === a, r = EGO_ROLE[e.type], t;
    if (e.type === 'assistant_of' && o) t = nm + J('이/가') + ' 조교로 일한 교수';
    else if (e.type === 'worked_at') t = o ? nm + J('이/가') + ' 일한 사무소' : nm + '의 사무소에서 일함';
    else if (e.type === 'coauthored_with') t = nm + J('과/와') + ' ' + r[0];
    else if (!r) t = A.relLabelShort(e, a).text;
    else t = nm + '의 ' + r[o ? 0 : 1];
    var y = egoSpan([e]); return t + (y ? ' ' + y : '') + (C.isInterp(e) && t.indexOf('해석') < 0 ? ' (해석)' : '');
  }
  function trailSync(id) {
    if (!id) { trail = []; return; }
    var k = trail.indexOf(id), last = trail[trail.length - 1];
    if (k >= 0) { trail = trail.slice(0, k + 1); return; }
    var mate = last && officeMates(last).items.some(function (x) { return x.id === id; });
    trail = last && (stepEdges(last, id).length || mate) ? trail.concat(id) : [id];
  }
  function trailHtml() {
    if (trail.length < 2) return '';
    var a = trail[trail.length - 2], b = trail[trail.length - 1];
    return '<nav class="eg-trail" aria-label="지나온 길"><div class="eg-tr">' + trail.slice(-4).map(function (id) { return id === b ? '<b>' + esc(koName(id)) + '</b>' : '<button type="button" data-ego="' + esc(id) + '">' + esc(koName(id)) + '</button>'; }).join('<i aria-hidden="true">›</i>') + '</div><p>' + esc(koName(b) + ': ' + stepText(a, b)) + '</p></nav>';
  }
  function egoRowOf(e, pid) {
    if (EGO_UP[e.type]) return e.source_id === pid ? 'up' : 'down';
    if (e.type === 'partner_of') return 'left';
    if (e.type === 'coauthored_with') return 'right';
    return 'other';
  }
  function egoSpan(es) {
    var a = [], b = [];
    es.forEach(function (e) { if (e.from) a.push(+String(e.from).slice(0, 4)); if (e.to) b.push(+String(e.to).slice(0, 4)); else if (e.from) b.push(+String(e.from).slice(0, 4)); });
    a = a.filter(isFinite); b = b.filter(isFinite); if (!a.length) return '';
    var lo = Math.min.apply(null, a), hi = b.length ? Math.max.apply(null, b) : lo;
    return hi > lo ? lo + '–' + (Math.floor(hi / 100) === Math.floor(lo / 100) ? String(hi).slice(2) : String(hi)) : String(lo);
  }
  function egoCard(it, hl, pid) {
    var n = M.byId[it.id], st = C.personStyle(n), rt = hl.kind === 'route' && hl.has(n.id), parts = splitName(n.name), allInt = it.edges.every(function (e) { return C.isInterp(e); });
    return '<button type="button" class="egom-node eg-card' + (allInt ? ' int' : '') + (rt ? ' rt' : '') + (hl.kind === 'route' && !rt ? ' dimr' : '') + '" data-ego="' + esc(n.id) + '" aria-label="' + esc(n.name + ' · ' + egoRole(it.edges, pid) + ' ' + egoSpan(it.edges)) + '">' +
      '<span class="eg-g">' + C.glyphSvg(st.shape, 12, st.color) + '</span><b class="eg-n">' + nameHtml(parts) + '</b>' + (n.name_ko ? '<span class="eg-ko">' + esc(n.name_ko) + '</span>' : '') + '<span class="eg-role">' + esc(egoRole(it.edges, pid)) + '</span><span class="eg-y">' + esc(egoSpan(it.edges)) + '</span></button>';
  }
  function egoRow(key, title, items, hl, pid) {
    if (!items.length) return '';
    var asst = key === 'down' && title === '누구를 가르쳤나' && items.some(function (it) { return it.edges.some(function (e) { return e.type === 'assistant_of'; }); }) ? ' <small>조교 포함</small>' : '';
    var over = items.length - 3, allInt = items.every(function (it) { return it.edges.every(function (e) { return C.isInterp(e); }); });
    return '<section class="eg-row eg-' + key + (allInt ? ' int' : '') + '" data-row="' + key + '"><h4>' + esc(title) + asst + ' <i>' + items.length + '</i>' + (over > 0 ? '<button type="button" class="eg-more" data-egmore="' + key + '">외 ' + over + '</button>' : '') + '</h4>' +
      '<div class="eg-scroll">' + items.map(function (it) { return egoCard(it, hl, pid); }).join('') + '</div></section>';
  }

  var OFF_T = { worked_at: 1, founded: 1, partner_of: 1 }, OFFICE = {}, OFF_OF = {};
  M.edges.forEach(function (e) {
    var p = M.byId[e.source_id], o = M.byId[e.target]; if (!OFF_T[e.type] || !p || p.kind !== 'person' || !o || o.kind !== 'org' || o.org_kind !== 'office') return;
    (OFFICE[o.id] = OFFICE[o.id] || []).push(e); if ((OFF_OF[p.id] = OFF_OF[p.id] || []).indexOf(o.id) < 0) OFF_OF[p.id].push(o.id);
  });
  function officeYears(es) {
    var out = [], founded = {};
    es.forEach(function (e) { if (e.type === 'founded' && e.from) founded[String(e.from).slice(0, 4)] = 1; });
    es.forEach(function (e) {
      var a = e.from ? String(e.from).slice(0, 4) : '', b = e.to ? String(e.to).slice(0, 4) : ''; if (!a && !b) return;
      if (e.type !== 'founded' && a && !b && founded[a]) return;
      var t = e.type === 'founded' && !b ? a + '년 설립' : a && b ? (a === b ? a : a + '–' + b) : a ? a + '년부터' : b + '년까지';
      if (e.from_basis === 'inferred' || e.to_basis === 'inferred') t += '(추정)';
      if (out.indexOf(t) < 0) out.push(t);
    });
    return out.sort().join(', ') || '연도 미기재';
  }
  function officeMates(pid) {
    var direct = {}, by = {}, own = []; direct[pid] = 1;
    (ADJ[pid] || []).forEach(function (e) { direct[e.source_id] = 1; direct[e.target] = 1; });
    (OFF_OF[pid] || []).forEach(function (oid) {
      var es = OFFICE[oid].filter(A.passEdge), mine = es.filter(function (e) { return e.source_id === pid; }), hit = false; if (!mine.length) return;
      es.forEach(function (e) {
        var id = e.source_id; if (direct[id] || !A.passPerson(M.byId[id])) return; hit = true;
        var it = by[id] = by[id] || { id: id, offices: [] }, last = it.offices[it.offices.length - 1];
        if (!last || last.org !== oid) it.offices.push(last = { org: oid, edges: [] }); last.edges.push(e);
      });
      if (hit) own.push({ org: oid, edges: mine });
    });
    var items = Object.keys(by).map(function (id) { return by[id]; }).sort(function (a, b) { return degOf(b.id) - degOf(a.id) || (M.byId[a.id].name < M.byId[b.id].name ? -1 : 1); });
    return { items: items, own: own };
  }
  function officeName(oid) { return String(M.byId[oid].name).replace(/\s*\([^)]*\)\s*$/, ''); }
  function officeRow(pid, hl) {
    var d = officeMates(pid), n = d.items.length, over = n - 4; if (!n) return '';
    return '<section class="eg-row eg-office" data-row="office" aria-label="같은 사무소를 거침"><h4>같은 사무소를 거침 <i>' + n + '</i>' + (over > 0 ? '<button type="button" class="eg-more" data-egmore="office">외 ' + over + '</button>' : '') + '</h4>' +
      '<p class="eg-offnote">같은 사무소에 두 사람의 기록이 각각 있다는 뜻입니다. 함께 일했거나 같은 시기에 있었다는 뜻이 아닙니다.</p>' +
      '<p class="eg-offown"><b>' + esc(M.byId[pid].name) + '</b> ' + d.own.map(function (o) { return '<span>' + esc(officeName(o.org)) + ' ' + esc(officeYears(o.edges)) + '</span>'; }).join(' / ') + '</p>' +
      '<div class="eg-scroll">' + d.items.map(function (it) {
        var p = M.byId[it.id], st = C.personStyle(p), rt = hl.kind === 'route' && hl.has(p.id), full = it.offices.map(function (o) { return M.byId[o.org].name + ' ' + officeYears(o.edges); }).join(' / ');
        return '<button type="button" class="egom-node eg-card off' + (rt ? ' rt' : '') + (hl.kind === 'route' && !rt ? ' dimr' : '') + '" data-ego="' + esc(p.id) + '" title="' + esc(full) + '" aria-label="' + esc(p.name + ' · 같은 사무소를 거침: ' + full) + '"><span class="eg-g">' + C.glyphSvg(st.shape, 12, st.color) + '</span><b class="eg-n">' + nameHtml(splitName(p.name), ' <br>') + '</b>' +
          it.offices.map(function (o) { return '<span class="eg-off">' + esc(officeName(o.org)) + '</span><span class="eg-y">' + esc(officeYears(o.edges)) + '</span>'; }).join('') + '</button>';
      }).join('') + '</div></section>';
  }
  function officeNext(sc) { var end = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 4; sc.scrollLeft = end ? 0 : sc.scrollLeft + sc.clientWidth; }
  var offEl = null, offHtml = '';
  function renderOfficeBar(pid, hl) {
    var h = pid ? officeRow(pid, hl) : ''; if (h !== offHtml) { offHtml = h; offEl.innerHTML = h; offEl.hidden = !h; egoFitNames(offEl); }
    var px = h ? offEl.offsetHeight : 0; svg.style.height = px ? 'calc(100% - ' + px + 'px)' : ''; return px;
  }
  function renderEgoView(pid, hl) {
    var cn = M.byId[pid], nb = nbrsOf(pid), rows = { up: [], down: [], left: [], right: [], other: [] };
    nb.forEach(function (n) {
      var by = {}; n.edges.forEach(function (e) { var k = egoRowOf(e, pid); (by[k] = by[k] || []).push(e); });
      Object.keys(by).forEach(function (k) { rows[k].push({ id: n.id, edges: by[k] }); });
    });
    Object.keys(rows).forEach(function (k) { rows[k].sort(function (a, b) { return degOf(b.id) - degOf(a.id) || (M.byId[a.id].name < M.byId[b.id].name ? -1 : 1); }); });
    var inLeft = {}; rows.left.forEach(function (it) { inLeft[it.id] = 1; });
    rows.right = rows.right.filter(function (it) { return !inLeft[it.id]; });
    var orgs = {}, oord = [];
    (M.edges || []).forEach(function (e) {
      if (e.source_id !== pid || !A.passEdge(e)) return; var o = M.byId[e.target]; if (!o || o.kind !== 'org') return;
      if (!orgs[o.id]) { orgs[o.id] = { id: o.id, edges: [] }; oord.push(o.id); } orgs[o.id].edges.push(e);
    });
    var cst = C.personStyle(cn), cp = splitName(cn.name), up = rows.up.length > 0, dn = rows.down.length > 0;
    var allI = function (r) { return r.every(function (it) { return it.edges.every(function (e) { return C.isInterp(e); }); }) ? ' int' : ''; };
    var wk = function (r) { var w = r.filter(function (it) { return it.edges.every(function (e) { return e.type === 'worked_at'; }); }).length; return !w ? 0 : w === r.length ? 2 : 1; };
    var fig = '<div class="eg-fig">' + egoRow('up', ['누구에게 배웠나', '스승과 일한 사무소', '일한 사무소'][wk(rows.up)], rows.up, hl, pid) + (up ? '<div class="eg-conn' + allI(rows.up) + '"></div>' : '') +
      '<div class="eg-mid"><button type="button" class="egom-center eg-center" data-info="' + esc(pid) + '" aria-label="' + esc(cn.name + ' 인물 정보 열기') + '"><span class="eg-g">' + C.glyphSvg(cst.shape, 20, cst.color) + '</span><b>' + nameHtml(cp) + '</b>' + (cn.name_ko ? '<span class="eg-ko">' + esc(cn.name_ko) + '</span>' : '') + '<span class="eg-y">인물 정보</span></button></div>' +
      (dn ? '<div class="eg-conn dn' + allI(rows.down) + '"></div>' : '') + egoRow('down', ['누구를 가르쳤나', '제자와 직원', '사무소에서 일한 사람'][wk(rows.down)], rows.down, hl, pid) +
      egoRow('left', '함께 일한 파트너', rows.left, hl, pid) + egoRow('right', '공동 저술·작업', rows.right, hl, pid) +
      egoRow('other', '그 밖의 관계', rows.other, hl, pid) + officeRow(pid, hl) +
      (oord.length ? '<section class="eg-orgs" data-row="org"><h4>학교·기관 <i>' + oord.length + '</i><button type="button" class="eg-more" data-egmore="org" hidden></button></h4><div class="eg-oscroll">' + oord.map(function (id) { var o = M.byId[id], allInt = orgs[id].edges.every(function (e) { return C.isInterp(e); }); return '<button type="button" class="eg-org' + (allInt ? ' int' : '') + '" data-org="' + esc(id) + '">' + esc(o.name) + '</button>'; }).join('') + '</div></section>' : '') + '</div>';

    var groups = {}, gord = [];
    nb.forEach(function (n) { n.edges.forEach(function (e) { var k = C.typeKo(e.type); if (!groups[k]) { groups[k] = []; gord.push(k); } groups[k].push({ id: n.id, e: e }); }); });
    gord.sort(function (a, b) { return groups[b].length - groups[a].length; });
    var list = gord.map(function (k) {
      return '<h4>' + esc(k) + ' <i>' + groups[k].length + '</i></h4><ul>' + groups[k].map(function (r) {
        var o = M.byId[r.id], lab = A.relLabelShort ? A.relLabelShort(r.e, pid).text : '', yr = r.e.from ? ' · ' + esc(String(r.e.from).slice(0, 4)) + (r.e.to && String(r.e.to).slice(0, 4) !== String(r.e.from).slice(0, 4) ? '–' + esc(String(r.e.to).slice(0, 4)) : '') : '';
        return '<li><button type="button" class="egom-row' + (C.isInterp(r.e) ? ' int' : '') + '" data-ego="' + esc(r.id) + '"><span class="chip ' + esc(r.e.conf) + '">' + esc(r.e.conf || '–') + '</span> <b>' + esc(o.name) + '</b> <em>' + esc(lab) + yr + '</em></button></li>';
      }).join('') + '</ul>';
    }).join('');
    egomEl.innerHTML = '<div class="egom-top"><button type="button" class="egom-home" data-home="1">← 다른 사람 고르기</button><button type="button" class="egom-info" data-info="' + esc(pid) + '">인물 정보</button></div>' + trailHtml() + fig +
      '<p class="egom-note">위는 배운 사람, 아래는 가르친 사람입니다. 점선 = 해석. 이름을 누르면 그 사람이 가운데로 옵니다. “외 N”이 있는 줄은 옆으로 밀면 더 나옵니다.</p>' +
      '<div class="egom-list" id="egomList">' + (list || '<p class="egom-none">이 인물은 인물 간 관계가 기록되어 있지 않습니다(기관·사건 관계는 인물 정보).</p>') + '</div>' +
      '<button type="button" class="egom-full" data-full="1">전체 관계망 보기</button>';
    egoOrgMore(); egoFitNames(egomEl);
  }
  function egoOrgMore() {
    var sc = egomEl.querySelector('.eg-oscroll'), mb = egomEl.querySelector('[data-egmore=org]'); if (!sc || !mb) return;
    var cw = sc.clientWidth, hid = 0; [].forEach.call(sc.children, function (c) { if (c.offsetLeft + c.offsetWidth > cw + 1) hid++; });
    if (hid) { mb.hidden = false; mb.textContent = '외 ' + hid; }
  }
  function egoFlip(fromRect, fromName) {
    var c = egomEl.querySelector('.eg-center'); if (!c || !c.animate || !fromRect) return;
    if (document.documentElement.classList.contains('dbgmid')) egomEl._dbgFlip = fromRect;
    var rm = document.documentElement.classList.contains('rm') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches); if (rm) return;
    var r = c.getBoundingClientRect(), s = Math.max(.3, Math.min(1, fromRect.width / r.width)), dx = fromRect.left + fromRect.width / 2 - (r.left + r.width / 2), dy = fromRect.top + fromRect.height / 2 - (r.top + r.height / 2);
    var dbg = document.documentElement.classList.contains('dbgmid'), dur = 300, opt = { duration: dur, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' };
    var a = [c.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')' }, { transform: 'none' }], opt)];
    [].forEach.call(egomEl.querySelectorAll('.eg-row,.eg-side,.eg-orgs,.eg-conn'), function (el) { a.push(el.animate([{ opacity: 0 }, { opacity: 1 }], opt)); });
    if (dbg) a.forEach(function (x) { x.pause(); x.currentTime = dur / 2; });
  }
  function textWm(str, size) { var c = textWm.c || (textWm.c = document.createElement('canvas').getContext('2d')); c.font = '600 ' + size + "px Oswald, 'Barlow Condensed', 'Arial Narrow', sans-serif"; return c.measureText(str).width + str.length * size * .02; }
  function renderEgom() {
    if (!egomEl) return; var st = A.state, hl = A.highlight(), a = egoActive();
    root.classList.toggle('egom-on', a); if (egomBack) egomBack.hidden = !(phoneNet() && st.nf);
    if (!a) return;
    var cid = st.nc || (st.sel && st.sel.kind === "person" ? st.sel.id : "");
    trailSync(st.nc); if (cid) renderEgoView(cid, hl); else renderStart(hl);
    if (st.nc && egomEl._dbgFlip && egomEl._dbgNc === st.nc) egoFlip(egomEl._dbgFlip);
    if (st.nc && FD && !egomEl._fd) { egomEl._fd = 1; setTimeout(function () { var b = egomEl.querySelector('[data-ego="' + FD + '"].eg-card'); if (b) b.click(); }, 60); }
    if (st.nc && NL_FLAG && !egomEl._nl) { egomEl._nl = 1; var lst = egomEl.querySelector('#egomList'); if (lst) { var gol = function () { var l2 = egomEl.querySelector('#egomList'); if (l2) egomEl.scrollTop = l2.offsetTop - 8; }; setTimeout(gol, 50); setTimeout(gol, 500); setTimeout(gol, 1200); } }
  }
  function egoMount() {
    egomEl = document.createElement('div'); egomEl.className = 'egom'; root.appendChild(egomEl);
    egomBack = document.createElement('button'); egomBack.type = 'button'; egomBack.className = 'egom-backbtn'; egomBack.hidden = true; egomBack.textContent = '← 사람 중심으로'; root.appendChild(egomBack);
    egomBack.addEventListener('click', function () { A.setEgo(A.state.nc, false); });
    egomEl.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-info]'))) { A.select('person', b.dataset.info); return; }
      if ((b = e.target.closest('[data-org]'))) { A.select('org', b.dataset.org); return; }
      if ((b = e.target.closest('[data-egmore]'))) { var key = b.dataset.egmore, sc = egomEl.querySelector(key === 'org' ? '.eg-oscroll' : '[data-row=' + key + '] .eg-scroll'); if (sc) { if (key === 'org') sc.scrollLeft = sc.scrollWidth; else officeNext(sc); } return; }
      if ((b = e.target.closest('[data-ego]'))) { var fr = b.classList.contains('eg-card') ? b.getBoundingClientRect() : null; egomEl._dbgNc = b.dataset.ego; A.setEgo(b.dataset.ego, false); egomEl.scrollTop = 0; if (fr) egoFlip(fr); return; }
      if (e.target.closest('[data-home]')) { A.setEgo('', false); return; }
      if (e.target.closest('[data-full]')) { A.setEgo(A.state.nc, true); return; }
      if (e.target.closest('[data-more]')) { var l = egomEl.querySelector('#egomList'); if (l) egomEl.scrollTop = l.offsetTop - 8; return; }
    });
    egomEl.addEventListener('input', function (e) {
      if (!e.target.classList.contains('egom-q')) return; var q = e.target.value.trim(), box = egomEl.querySelector('.egom-res'); if (!box) return;
      if (!q) { box.innerHTML = ''; return; }
      var r = A.search(q, 30).filter(function (x) { return x.kind === 'person' && A.passPerson(M.byId[x.id]); }).slice(0, 8);
      box.innerHTML = r.length ? r.map(function (x) { var n = M.byId[x.id]; return '<button type="button" class="egom-hit" role="option" data-ego="' + esc(x.id) + '">' + glyphIn(n, 12) + ' <b>' + esc(x.label) + '</b>' + (x.sub ? ' <em>' + esc(x.sub) + '</em>' : '') + '</button>'; }).join('') : '<p class="egom-none">찾는 이름이 없습니다.</p>';
    });
    egomEl.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target.closest('.egom-node,.egom-center'); if (!t) return; e.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    if (window.matchMedia) { var mq = window.matchMedia('(max-width:800px)'), f = function () { if (A.state.view === 'net') { render([]); } }; if (mq.addEventListener) mq.addEventListener('change', f); }
  }
  function render(changed) {
    if (egomEl && (phoneNet() || root.classList.contains('egom-on'))) { renderEgom(); if (egoActive()) return; }
    var st = A.state, f = st.filters, md = mode(st), L = md === 'ego' ? egoLayout(st.sel.id) : globalLayout();
    var W = root.clientWidth || 900, H = (root.clientHeight || 600) - renderOfficeBar(md === 'ego' && !phoneNet() ? st.sel.id : '', A.highlight());
    if (md === 'all') L = stretchTo(L, W, H);
    var key = md + '|' + (md === 'ego' ? st.sel.id : '') + '|' + W + 'x' + H;
    var hl = A.highlight(), sel = st.sel, selId = sel && sel.kind === 'person' ? sel.id : null;
    var vis = {}; L.ids.forEach(function (id) { var n = M.byId[id]; if (id === selId || A.passPerson(n)) vis[id] = 1; });
    if (focusReq && !sel && md === 'all') lastKey = '';
    var refit = key !== lastKey; if (refit) { lastKey = key; fit(L, W, H); }
    if ((focusReq || refit) && !skipFocus && md === 'all' && sel) {
      if (sel.kind === 'person') { var nb = [sel.id]; (ADJ[sel.id] || []).forEach(function (e) { if (A.passEdge(e)) nb.push(e.source_id === sel.id ? e.target : e.source_id); }); focusOn(L, vis, W, H, nb, 2.4, 1.6); }
      else if (sel.kind === 'concept') { var ci = M.conceptInfo(sel.id); if (ci && ci.memberIds) focusOn(L, vis, W, H, ci.memberIds, 3, 1); }
    } else if (refit && (netzOn || (W <= 800 && !showAll)) && !sel && md === 'all') {
      var cids = NETC && L.pos[NETC] ? [NETC] : null;
      view.k = view.kfit * (netzOn ? NETZ : 3.4);
      if (!cids) { var cx = (L.bbox[0] + L.bbox[2]) / 2, cy = (L.bbox[1] + L.bbox[3]) / 2; view.x = W / 2 - cx * view.k; view.y = H / 2 + 14 - cy * view.k; }
      else { var pc = L.pos[NETC]; view.x = W / 2 - pc.x * view.k; view.y = H / 2 + 14 - pc.y * view.k; }
    }
    focusReq = false; skipFocus = false; showAll = false;
    var hlE = {}; hl.edges.forEach(function (e) { hlE[e.source_id + '|' + e.target + '|' + e.type] = 1; });
    var z = view.k / view.kfit;
    relMapN = {};
    while (world.firstChild) world.removeChild(world.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    applyView();

    var gReg = el('g', { 'class': 'net-regions', 'aria-hidden': 'true' }, world), gHull = el('g', { 'class': 'net-hulls' }, world), gEdge = el('g', { 'class': 'net-edges' }, world), gNode = el('g', { 'class': 'net-nodes' }, world), gLab = el('g', { 'class': 'net-labs' }, world);

    var pair = {}, edges = L.edges.filter(function (e) { return vis[e.source_id] && vis[e.target] && A.passEdge(e); });
    var edgeEls = [], relC = [], arrowBoxes = [];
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
      var calm = !hl.kind, sw = on ? ls.width + 0.9 : (calm ? Math.max(0.8, ls.width * 0.8) : ls.width);
      var p = el('path', { d: d0, fill: 'none', stroke: on ? P.brick : P.ink, 'stroke-width': sw, 'stroke-opacity': on ? 1 : (calm ? 0.5 : Math.min(1, ls.opacity * 0.85)), 'stroke-dasharray': ls.dash || null, 'stroke-linecap': ls.cap, 'marker-end': directed ? (on ? 'url(#netArrB)' : (calm ? 'url(#netArrL)' : 'url(#netArrI)')) : null }, g);
      if (directed) { var hs = 3.6 * sw; arrowBoxes.push([ex - ux * hs - hs, ey - uy * hs - hs, ex - ux * hs + hs, ey - uy * hs + hs]); }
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

    var nN = 0, regTexts = [], obst = arrowBoxes.map(function (b) { return b.slice(); });
    if (regOn && md === 'all') regTexts = drawRegions(L, vis, z, gReg, [(4 - view.x) / view.k, (4 - view.y) / view.k, (W - 4 - view.x) / view.k, (H - 4 - view.y) / view.k], W < 800); else { root.setAttribute('data-school-regions', '0'); root.setAttribute('data-school-intruders', '0'); }
    regTexts.forEach(function (t) { try { var bb = t.getBBox(); obst.push([bb.x - 2, bb.y - 1, bb.x + bb.width + 2, bb.y + bb.height + 1]); } catch (er) {} });
    var vwRect = [(4 - view.x) / view.k, (4 - view.y) / view.k, (W - 4 - view.x) / view.k, (H - 4 - view.y) / view.k];
    var labShow = labelPlan(L, vis, md, hl, selId, z, md === 'ego' ? null : obst, md === 'ego' ? null : vwRect);
    L.ids.forEach(function (id) {
      if (!vis[id]) return;
      var n = M.byId[id], p = L.pos[id], ns = C.nameSize(id), ps = C.personStyle(n), isSel = id === selId, isStub = n.kind === 'stub';
      var inHl = !hl.kind || hl.has(id), dim = hl.kind && md !== 'ego' && !inHl;
      var showLab = !!labShow[id], fs = md === 'ego' ? ns.px : labFs(ns, z);
      var g = el('g', { 'class': 'net-node' + (dim ? ' dim' : '') + (isSel ? ' sel' : ''), 'data-pid': id, tabindex: 0, role: 'button', 'aria-label': n.name + ' · 관계 ' + ns.degree + '건' }, gNode);
      if (isSel) el('path', { d: C.glyphPath(C.nodeShape(n), p.x, p.y, p.r + 5), fill: P.paper, stroke: P.brick, 'stroke-width': 2.4 }, g);
      el('path', { d: C.glyphPath(C.nodeShape(n), p.x, p.y, p.r), fill: isStub ? P.paper : ps.color, stroke: isStub ? P.muted : ps.color, 'stroke-width': isStub ? 1.6 : 1, 'stroke-dasharray': isStub ? '2.2 1.8' : null }, g);
      el('circle', { cx: p.x, cy: p.y, r: Math.max(p.r + 4, 9), fill: 'transparent' }, g);
      var tt = el('title', {}, g); tt.textContent = n.name + (n.name_ko ? ' · ' + n.name_ko : '') + ' · 기록된 관계 ' + ns.degree + '건' + (isStub ? ' · 아카이브 밖 인물' : '');
      var lab = null;
      if (showLab) {
        var lc = labCand(labShow[id].c, p, fs, 0, labShow[id].d);
        lab = el('text', { x: lc.x, y: lc.y, 'text-anchor': lc.a, 'font-size': fs, 'class': 'net-lab' + (isStub ? ' stub' : ''), fill: isStub ? P.muted : P.ink, stroke: P.paper, 'stroke-width': 3.4 / Math.max(1, Math.pow(z, 0.8)), 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'font-weight': isSel ? 700 : 500 }, gLab);
        lab.textContent = label(n);
        if (md === 'ego' && n.name_ko) { var kt = el('tspan', { x: lc.x, dy: '1.15em', 'font-size': Math.max(11, fs * .78), 'class': 'net-ko' }, lab); kt.textContent = n.name_ko; }
        if (dim) lab.setAttribute('opacity', '.2');
        lab.setAttribute('data-pid', id);
      }
      g._lab = lab; nN++;
    });

    var ovl = (function () {
      var items = [];
      Array.prototype.forEach.call(gLab.querySelectorAll('text'), function (t) { try { var b = t.getBBox(); items.push({ k: 'l', el: t, b: [b.x, b.y, b.x + b.width, b.y + b.height], pid: t.dataset.pid }); } catch (er) {} });
      regTexts.forEach(function (t) { try { var b = t.getBBox(); items.push({ k: 'r', b: [b.x, b.y, b.x + b.width, b.y + b.height] }); } catch (er) {} });
      arrowBoxes.forEach(function (b) { items.push({ k: 'a', b: b }); });
      function hit(p, q) { return p.b[0] + 0.5 < q.b[2] && p.b[2] - 0.5 > q.b[0] && p.b[1] + 0.5 < q.b[3] && p.b[3] - 0.5 > q.b[1]; }
      function pri(it) { var ns = C.nameSize(it.pid); return (it.pid === selId ? 1e6 : 0) + (hl.kind && hl.has(it.pid) ? 1e5 : 0) + ns.degree * 10 + ns.tier; }
      if (md !== 'ego') {
        var changed2 = true, guard = 0;
        while (changed2 && guard++ < 60) {
          changed2 = false;
          for (var i2 = 0; i2 < items.length && !changed2; i2++) for (var j2 = i2 + 1; j2 < items.length; j2++) {
            var p = items[i2], q = items[j2];
            if (p.removed || q.removed || !hit(p, q) || (p.k !== 'l' && q.k !== 'l')) continue;
            var drop = p.k !== 'l' ? q : (q.k !== 'l' ? p : (pri(p) < pri(q) ? p : q));
            if (drop.pid === selId) drop = drop === p ? q : p;
            if (drop.k !== 'l' || drop.pid === selId) continue;
            drop.removed = true; if (drop.el.parentNode) drop.el.parentNode.removeChild(drop.el); changed2 = true; break;
          }
        }
      }
      var live = items.filter(function (it) { return !it.removed; }), n = 0;
      for (var a2 = 0; a2 < live.length; a2++) for (var b2 = a2 + 1; b2 < live.length; b2++) if (!(live[a2].k === 'a' && live[b2].k === 'a') && hit(live[a2], live[b2])) n++;
      return n;
    })();
    root.setAttribute('data-label-overlaps', String(ovl));
    var top15 = L.ids.filter(function (id) { return vis[id]; }).sort(function (a, b) { return C.nameSize(b).degree - C.nameSize(a).degree || (a < b ? -1 : 1); }).slice(0, 15);
    var shownLab = {}; Array.prototype.forEach.call(gLab.querySelectorAll('text'), function (t0) { shownLab[t0.dataset.pid] = 1; });
    var missTop = top15.filter(function (id) { return !shownLab[id]; });
    root.setAttribute('data-top15-missing', missTop.join(','));
    var kk0 = view.k, cvW = Math.round((fitB[2] - fitB[0]) * kk0 / W * 100), cvH = Math.round((fitB[3] - fitB[1]) * kk0 / H * 100);
    root.setAttribute('data-net-cover', cvW + 'x' + cvH);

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
    if (DBG) countEl.textContent += ' · 상위15 미표시 ' + missTop.length + ' · 겹침 ' + ovl + ' · 범위 ' + cvW + '%×' + cvH + '% · z' + z.toFixed(2);
    if (DBG) { var dbgEl = root.querySelector('.net-dbg'); if (!dbgEl) { dbgEl = document.createElement('div'); dbgEl.className = 'net-dbg'; dbgEl.style.cssText = 'position:absolute;left:8px;bottom:6px;font:11px/1.3 sans-serif;background:#fff;border:1px solid #171512;padding:2px 6px;z-index:5'; root.appendChild(dbgEl); } dbgEl.textContent = '상위15 미표시: ' + (missTop.length ? missTop.map(function (i0) { return M.byId[i0].name; }).join(', ') : '없음'); }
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
    var b = L.bbox.slice(), pad = FPAD;
    b[0] -= FB[0]; b[1] -= FB[1]; b[2] += FB[2]; b[3] += FB[3];
    fitB = b.slice();
     [].forEach(function (h) { var r = h.rect; b[0] = Math.min(b[0], r[0], h.hp.pts.reduce(function (m, p) { return Math.min(m, p[0]); }, 1e9)); b[1] = Math.min(b[1], r[1], h.hp.pts.reduce(function (m, p) { return Math.min(m, p[1]); }, 1e9)); b[2] = Math.max(b[2], r[2], h.hp.pts.reduce(function (m, p) { return Math.max(m, p[0]); }, -1e9)); b[3] = Math.max(b[3], r[3], h.hp.pts.reduce(function (m, p) { return Math.max(m, p[1]); }, -1e9)); });
    var bw = b[2] - b[0], bh = b[3] - b[1];

    var k = Math.min((W - pad * 2) / bw, (H - pad * 2 - FTOP) / bh);
    if (!isFinite(k) || k <= 0) k = 1;
    k = Math.min(k, 1.8);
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
    return '<div>' + hat + '<span>경향 고리 = 그 경향에 묶인 구성원(귀속 대상) 노드에만 붙는 고리. 모양으로 구분: 빗금 + 긴 파선 = Tendenza, 점무늬 + 짧은 점선 = Analoge Architektur(색 없이도). 고리 안에는 그 노드뿐(구성원이 아닌 노드는 들어가지 않음). 위쪽 경향 버튼 = 이름 · 귀속 원문은 마우스를 올리면 표시</span></div>' +
      '<div><svg width="46" height="16"><rect x="2" y="2" width="42" height="12" rx="6" fill="#1B3560" fill-opacity=".14" stroke="#1B3560" stroke-opacity=".14" stroke-width="4"/></svg><span>옅은 색 영역 = 한 학교에만 속한 인물들을 감싼 소속 바탕(학교 이름·인원 표시). 관계·경향이 아니며, 다른 학교·복수 소속 인물이 영역 안에 놓일 수 있음(위치는 배치 결과). 위쪽 "학교 영역"으로 끄기</span></div>' +
      '<div><svg width="46" height="16"><path d="M2 8 L44 8" stroke="#171512" stroke-width="2.1"/></svg><span>선 = 인물↔인물 관계(조교·지도·수학·파트너·공저·편집·친족 등). 화살표 = 방향이 있는 관계(화살표가 가리키는 쪽이 상대). 점선 = 해석</span></div>' +
      '<div><svg width="46" height="16"><path d="M2 8 L44 8" stroke="#171512" stroke-width="1.1"/></svg><span>가는 실선 = 배움. 출처에 “제자”이거나 “~에게 배웠다”고만 적힌 관계이며, 디플롬이나 조교였다는 뜻은 아님(화살표는 배운 사람에서 가르친 사람 쪽). 점선이 아니므로 해석도 아님</span></div>' +
      '<div>' + C.glyphSvg('pentagon', 14, 'none', '#554E40', 1.6) + '<span>점선 윤곽 도형 = 아카이브에 항목이 없는 외부 인물</span></div>' +
      '<div><span>같은 사무소를 거침 = 인물을 골랐을 때 그림 아래에 따로 나오는 목록. 같은 사무소에 각자의 기록이 있다는 뜻이며 관계선·관계 수에 넣지 않음</span></div>' +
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
        '<marker id="netArrL" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L10,5 L0,9z" fill="#171512" fill-opacity=".4"/></marker>' +
        '<marker id="netArrB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,1 L10,5 L0,9z" fill="#8E3720"/></marker></defs><g class="net-world"></g></svg>';
      svg = el0.querySelector('.net-svg'); world = el0.querySelector('.net-world'); bar = el0.querySelector('.net-bar'); countEl = el0.querySelector('.net-count'); keysEl = el0.querySelector('.net-keys'); egoBtn = el0.querySelector('.net-ego');
      egoBtn.addEventListener('click', function () { egoOn = !egoOn; lastKey = ''; focusReq = !egoOn; render([]); });
      regBtn = el0.querySelector('.net-reg');
      regBtn.addEventListener('click', function () { regOn = !regOn; regBtn.setAttribute('aria-pressed', String(regOn)); render([]); });
      bar.addEventListener('click', function (e) {
        var kb = e.target.closest('.net-key'); if (kb) { A.select('concept', kb.dataset.c); return; } var b = e.target.closest('[data-z]'); if (!b) return; var W = root.clientWidth, H = root.clientHeight;
        if (b.dataset.z === 'fit') { lastKey = ''; netzOn = false; skipFocus = true; showAll = true; render([]); } else zoomAt(W / 2, H / 2, view.k * (b.dataset.z === 'in' ? 1.3 : 1 / 1.3));
      });
      svg.addEventListener('wheel', function (e) { e.preventDefault(); var r = svg.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, view.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
      svg.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return; ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var ids = Object.keys(ptrs);
        if (ids.length === 2) {
          var a = ptrs[ids[0]], b = ptrs[ids[1]], r = svg.getBoundingClientRect();
          pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: view.k, vx: view.x, vy: view.y, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top };
          drag = null; dragMoved = true; return;
        }
        if (ids.length > 2) return;
        drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; dragMoved = false;
      });
      window.addEventListener('pointermove', function (e) {
        if (ptrs[e.pointerId]) { ptrs[e.pointerId].x = e.clientX; ptrs[e.pointerId].y = e.clientY; }
        if (pinch) {
          var ks = Object.keys(ptrs); if (ks.length < 2) return;
          var a = ptrs[ks[0]], b = ptrs[ks[1]], r = svg.getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          var k2 = Math.max(view.kfit * 0.7, Math.min(view.kfit * 5, pinch.k * d / pinch.d));
          var wx = (pinch.mx - pinch.vx) / pinch.k, wy = (pinch.my - pinch.vy) / pinch.k, mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
          view.k = k2; view.x = mx - wx * k2; view.y = my - wy * k2; applyView(); return;
        }
        if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (e.pointerType === 'touch' || e.pointerType === 'pen' ? dx * dx + dy * dy > 100 : Math.abs(dx) + Math.abs(dy) > 4) dragMoved = true;
        if (dragMoved) { view.x = drag.vx + dx; view.y = drag.vy + dy; applyView(); }
      });
      function ptrEnd(e) {
        delete ptrs[e.pointerId];
        if (pinch) { if (Object.keys(ptrs).length < 2) { pinch = null; drag = null; setTimeout(function () { dragMoved = false; }, 0); render([]); } return; }
        if (drag && dragMoved) { drag = null; setTimeout(function () { dragMoved = false; }, 0); render([]); } else drag = null;
      }
      window.addEventListener('pointerup', ptrEnd); window.addEventListener('pointercancel', ptrEnd);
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
      offEl = document.createElement('div'); offEl.className = 'net-office'; offEl.hidden = true; root.appendChild(offEl);
      offEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ego]'); if (b) { A.select('person', b.dataset.ego); return; }
        if (e.target.closest('[data-egmore]')) officeNext(offEl.querySelector('.eg-scroll'));
      });
      egoMount();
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
