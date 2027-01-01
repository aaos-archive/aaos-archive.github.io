
(function () {
  'use strict';
  var A = window.AAOS, M, C, INK = '#171512', PAPER = '#F1EAD8', BRICK = '#8E3720', FL = "Oswald,'Barlow Condensed','Arial Narrow',sans-serif", FK = "Pretendard,'Noto Sans KR',system-ui,sans-serif";
  var root, cv, g, allB, hint, foot, srEl, hooks;
  var AX = 42, HD = 34, Y0 = 1950, Y1 = 2027, W = 0, H = 0, KMAX = 30, EY = .53, GAP = 1.5;
  var cols = [], bars = [], byPid = {}, nl = 1, dataKey = '', links = [], evs = [], defEv = {}, unk = 0;
  var v = { k: 1, x: 0, y: 0 }, cover = 0, hl = { kind: '' }, selId = '', rel = {}, relE = [], dirty = false, anim = 0, lastFz = null, used = false, evBox = [];
  var ROLE = { assistant_of: ['조교로 일한 교수', '조교'], diploma_under: ['졸업설계 지도교수', '졸업설계 제자'], phd_under: ['박사 지도교수', '박사 제자'], studied_with: ['스승', '제자'], partner_of: ['파트너', '파트너'], coauthored_with: ['공동 저술·작업', '공동 저술·작업'] };
  function rm() { return document.documentElement.classList.contains('rm') || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches); }
  function build() {
    var f = A.state.filters, key = JSON.stringify([f.schools, f.conf, f.interp, f.leads]); if (key === dataKey) return; dataKey = key;
    var r = A.flowBars(); unk = r.unknown; cols = []; bars = []; byPid = {}; nl = 0;
    C.schools.forEach(function (sc) {
      if (!A.passSchool(sc)) return;
      var l = r.bars.filter(function (b) { return b.school === sc; }), col = { sc: sc, x: nl, n: l.length, color: C.schoolStyle(sc).color }, lanes = [];
      l.forEach(function (b) { b.lo = b.spans[0].s; b.hi = Math.max.apply(null, b.spans.map(function (m) { return m.e; })); b.n = M.byId[b.pid]; });
      l.sort(function (a, b) { return a.lo - b.lo || (a.n.name < b.n.name ? -1 : 1); });
      l.forEach(function (b) { var k = 0; while (k < lanes.length && lanes[k] + .2 > b.lo) k++; lanes[k] = b.hi; b.x = nl + k; b.col = col; bars.push(b); (byPid[b.pid] = byPid[b.pid] || []).push(b); });
      col.w = Math.max(6, lanes.length); nl += col.w + GAP; cols.push(col);
    });
    nl = Math.max(6, nl - GAP);
    links = M.edges.filter(function (e) { return ROLE[e.type] && byPid[e.source_id] && byPid[e.target] && e.source_id !== e.target && A.passEdge(e); });
    srEl.innerHTML = cols.map(function (c) { return '<button type="button" data-fs="' + c.sc + '">' + c.sc + ' ' + c.n + '명 이름 목록</button>'; }).join('');
    foot.textContent = '막대 = 재직 기간 · 점선 = 끝난 해 기록 없음 · ◆와 가로선 = 사건 · 빗금 = 설립 전 · 점무늬 = 연차보고서를 못 구한 기간 · 학교 이름을 누르면 이름 목록' + (unk ? ' · 연도 미상 ' + unk + '명은 이름 목록 맨 아래' : '');
    cv.setAttribute('aria-label', '흐름도, 위가 1950 아래가 2026. ' + cols.map(function (c) { return c.sc + ' ' + c.n + '명'; }).join(', ') + '. 확대할수록 이름, 연도, 사건, 사람 사이의 선이 나타납니다. 이름을 글로 읽으려면 학교별 이름 목록 단추를 쓰세요. ?는 시작 미상, ≤는 그해에는 이미 재직');
  }
  var px = function (k) { return (W - AX - 6) / nl * k; }, py = function (k) { return (H - HD - 10) / (Y1 - Y0) * Math.pow(k, EY); };
  var X = function (l) { return AX + 2 + l * px(v.k) - v.x; }, Y = function (y) { return HD + 2 + (y - Y0) * py(v.k) - v.y; };
  function clamp() {
    v.k = Math.max(1, Math.min(KMAX, v.k));
    v.x = Math.max(0, Math.min(nl * px(v.k) - (W - AX - 6), v.x)); v.y = Math.max(0, Math.min((Y1 - Y0) * py(v.k) - (H - HD - 10) + cover, v.y));
  }
  function zoomAt(fx, fy, k2) {
    var l = (fx - AX - 2 + v.x) / px(v.k), y = (fy - HD - 2 + v.y) / py(v.k);
    v.k = Math.max(1, Math.min(KMAX, k2)); v.x = l * px(v.k) - (fx - AX - 2); v.y = y * py(v.k) - (fy - HD - 2); if (v.k > 1.3) touched(); clamp(); ask();
  }
  function goTo(l, yr, k2) {
    k2 = Math.max(1, Math.min(KMAX, k2)); if (k2 > 1.3) touched();
    var vh = H - cover, s = { l: ((W + AX) / 2 - AX - 2 + v.x) / px(v.k), y: ((vh + HD) / 2 - HD - 2 + v.y) / py(v.k) + Y0, k: v.k }, t0 = performance.now(), id = ++anim, D = rm() ? 0 : 380;
    (function step(t) {
      if (id !== anim) return; var q = D ? Math.min(1, Math.max(0, (t - t0) / D)) : 1, e = 1 - Math.pow(1 - q, 3);
      v.k = s.k * Math.pow(k2 / s.k, e); v.x = (s.l + (l - s.l) * e) * px(v.k) - (W - AX) / 2; v.y = (s.y + (yr - s.y) * e - Y0) * py(v.k) - (vh - HD) / 2; clamp(); draw();
      if (q < 1) requestAnimationFrame(step);
    })(t0);
  }
  function touched() { if (!used) { used = true; hint.hidden = true; } }
  function ask() { if (!dirty) { dirty = true; requestAnimationFrame(function () { dirty = false; draw(); }); } }
  function fit(t, w) { if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; }
  function stageOf() { var p = px(v.k); return p < 10.5 ? 0 : p < 19 ? 1 : p < 44 ? 2 : p < 84 ? 3 : 4; }
  function box(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function curve(a, b, yr) {
    var w = px(v.k), x1 = X(a.x) + w / 2, x2 = X(b.x) + w / 2, ya = Y(Math.max(a.lo, Math.min(a.hi, yr))), yb = Y(Math.max(b.lo, Math.min(b.hi, yr)));
    return [x1, ya, x2, yb];
  }
  function seen(id) { var w = px(v.k); return byPid[id].some(function (b) { var x = X(b.x); return x + w > AX && x < W && Y(b.hi) > HD && Y(b.lo) < H; }); }
  function drawLink(e, strong) {
    var a = byPid[e.source_id][0], b = byPid[e.target][0], yr = e.from ? +String(e.from).slice(0, 4) : Math.max(a.lo, b.lo), q = curve(a, b, yr), it = C.isInterp && C.isInterp(e);
    if (Math.max(q[0], q[2]) < AX || Math.min(q[0], q[2]) > W || Math.max(q[1], q[3]) < HD || Math.min(q[1], q[3]) > H) return;
    var bow = Math.min(40, Math.abs(q[2] - q[0]) * .25 + 8);
    g.setLineDash(it ? [5, 4] : []);
    g.beginPath(); g.moveTo(q[0], q[1]); g.bezierCurveTo(q[0], q[1] - bow, q[2], q[3] - bow, q[2], q[3]);
    g.strokeStyle = PAPER; g.lineWidth = strong ? 5.5 : 4; g.stroke(); g.strokeStyle = strong ? BRICK : INK; g.lineWidth = strong ? 2.6 : 1.3; g.stroke(); g.setLineDash([]);
    [[q[0], q[1]], [q[2], q[3]]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], strong ? 4 : 2.6, 0, 7); g.fillStyle = strong ? BRICK : INK; g.fill(); g.strokeStyle = PAPER; g.lineWidth = 1.2; g.stroke(); });
  }
  function label(t, x, y, font, fg, bg) { g.font = font; var w = g.measureText(t).width; x = Math.max(AX + 4, Math.min(W - w - 8, x)); g.fillStyle = bg; box(x - 4, y - 10, w + 8, 20, 4); g.fill(); g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); return [x - 4, y - 10, x + w + 4, y + 10]; }
  function barText(b, m, x, w, ya, yb, st, fg) {
    var top = Math.max(ya, HD) + 5, bot = Math.min(yb, H - cover) - 4, av = bot - top; if (av < 24) return;
    var nm = A.nameSplit(b.n.name), sur = nm.sur.toUpperCase(), full = b.n.name.toUpperCase(), ko = b.n.name_ko || '';
    g.fillStyle = fg; g.textBaseline = 'middle';
    if (st === 4) {
      var iw = w - 12, y = top + 9, ln = function (t, f, h) { if (!t || y + h / 2 > bot) return; g.font = f; g.fillText(fit(t, iw), x + 6, y); y += h; };
      ln(nm.given ? nm.given.toUpperCase() : '', '600 13px ' + FL, 17); ln(sur, '700 17px ' + FL, 21); ln(ko, '600 13px ' + FK, 18); ln(b.yrs, '600 13px ' + FK, 18); return;
    }
    var lines = st === 1 ? [[sur, '600 ' + Math.min(13, w * .84).toFixed(1) + 'px ' + FL]] : st === 2 ? (w > 30 ? [[full, '600 14px ' + FL], [[ko, b.yrs].filter(Boolean).join('  '), '600 12px ' + FK]] : [[full, '600 ' + Math.min(14, w * .7).toFixed(1) + 'px ' + FL]]) : [[full, '700 16px ' + FL], [ko, '600 13px ' + FK], [b.yrs, '600 13px ' + FK]].filter(function (q) { return q[0]; });
    g.save(); g.translate(x + w / 2, top); g.rotate(Math.PI / 2);
    var step = w / (lines.length + (lines.length > 1 ? .35 : 0));
    lines.forEach(function (q, i) { g.font = q[1]; var t = q[0]; if (g.measureText(t).width > av) { if (i === 0 && t !== sur && g.measureText(sur).width <= av) t = sur; else if (i === 0 && g.measureText(sur).width > av * 1.25) return; else { t = fit(t, av); if (t.length < 5) return; } } g.fillText(t, 0, ((lines.length - 1) / 2 - i) * step); });
    g.restore();
  }
  function draw() {
    if (!W) return;
    var dpr = Math.min(3, window.devicePixelRatio || 1), w = px(v.k), st = stageOf(), bw = w - Math.max(.8, Math.min(5, w * .12)); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    var yA = Math.floor(Y0 + v.y / py(v.k)) - 1, yB = yA + Math.ceil(H / py(v.k)) + 3, pyr = py(v.k), yr;
    for (yr = Y0; yr < Y1; yr += 10) if ((yr - Y0) / 10 % 2) { g.fillStyle = 'rgba(23,21,18,.05)'; g.fillRect(AX, Y(yr), W, pyr * Math.min(10, Y1 - yr)); }
    for (yr = Math.max(Y0, yA); yr <= Math.min(Y1, yB); yr++) { var d = yr % 10 === 0, f5 = yr % 5 === 0; if (d || (f5 && pyr > 9) || pyr > 20) { g.fillStyle = 'rgba(23,21,18,' + (d ? .42 : f5 ? .2 : .09) + ')'; g.fillRect(AX, Y(yr), W, 1); } }
    var hot = !!hl.kind, cur = A.state.filters.current, d0 = A.meta && A.meta.density;
    cols.forEach(function (c) {
      var fy = d0 && d0.schools && d0.schools[c.sc] && d0.schools[c.sc].founded, na = d0 && d0.no_annals && d0.no_annals[c.sc], x0 = X(c.x), cw = c.w * w;
      if (x0 > W || x0 + cw < AX) return;
      if (fy && fy > Y0) { var h1 = Y(fy), a0 = Math.max(AX, x0), a1 = Math.min(W, x0 + cw), t0 = Math.max(HD, Y(Y0)); if (h1 > HD) { g.save(); g.beginPath(); g.rect(a0, t0, a1 - a0, h1 - t0); g.clip(); g.strokeStyle = 'rgba(85,78,64,.45)'; g.lineWidth = 1.2; g.beginPath(); for (var q = a0 - (h1 - t0); q < a1; q += 8) { g.moveTo(q, h1); g.lineTo(q + h1 - t0, t0); } g.stroke(); g.restore(); if (st) label('설립 전 (' + fy + ')', Math.max(AX + 4, x0 + 6), Math.min(h1, H) - 16, '600 13px ' + FK, INK, PAPER); } }
      if (na) { var n0 = Math.max(HD, Y(na[0])), n1 = Math.min(H, Y(na[1] + 1)), nx = x0 - 5; if (n1 > n0 && nx > AX - 6) { g.fillStyle = INK; for (var yy = n0 + 2; yy < n1; yy += 5) { g.beginPath(); g.arc(nx + 2, yy, 1.3, 0, 7); g.fill(); } } }
    });
    bars.forEach(function (b) {
      var x = X(b.x); if (x > W || x + w < AX) return;
      var on = (!hot || hl.has(b.pid)) && !(cur && !A.isCurrent(b.pid));
      b.spans.forEach(function (m) {
        var ya = Y(m.s), yb = Math.max(ya + 2, Y(m.e)); if (yb < HD || ya > H) return;
        g.globalAlpha = on ? 1 : .2;
        if (m.open) { g.fillStyle = PAPER; g.fillRect(x, ya, bw, yb - ya); g.globalAlpha *= .24; g.fillStyle = b.col.color; g.fillRect(x, ya, bw, yb - ya); g.globalAlpha = on ? 1 : .2; g.strokeStyle = b.col.color; if (st === 0) { g.setLineDash([2, 1.6]); g.lineWidth = Math.max(1.4, bw * .6); g.beginPath(); g.moveTo(x + bw / 2, ya); g.lineTo(x + bw / 2, yb); g.stroke(); } else { g.setLineDash([5, 3]); g.lineWidth = 1.4; g.strokeRect(x + .7, ya + .7, bw - 1.4, yb - ya - 1.4); } g.setLineDash([]); }
        else { g.fillStyle = b.col.color; g.fillRect(x, ya, bw, yb - ya); }
        if (b.pid === selId) { g.strokeStyle = BRICK; g.lineWidth = 3; g.strokeRect(x - .5, ya - .5, bw + 1, yb - ya + 1); }
        if (st) barText(b, m, x, bw, ya, yb, st, m.open ? INK : '#FFF9EA');
        g.globalAlpha = 1;
      });
    });

    evs.forEach(function (e) { var y = Y(+e.year + .5); if (y < HD || y > H) return; g.strokeStyle = defEv[e.id] ? BRICK : INK; g.globalAlpha = hot && !hl.has(e.id) ? .35 : .85; g.lineWidth = 1.3; g.setLineDash(defEv[e.id] ? [] : [5, 3]); g.beginPath(); g.moveTo(AX, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; });
    if (st >= 3 && !hot) links.forEach(function (e) { if (seen(e.source_id) && seen(e.target)) drawLink(e, false); });
    if (hot) relE.forEach(function (e) { drawLink(e, true); });
    evBox = [];
    if (st >= 3 && !hot) { var ly = -99; evs.slice().sort(function (a, b) { return a.year - b.year; }).forEach(function (e) { var y = Y(+e.year + .5); if (y < HD + 12 || y > H) return; y = Math.max(y, ly + 23); ly = y; g.font = '700 13px ' + FK; evBox.push(label(fit(e.year + ' ' + (e.name_ko || e.name || ''), W - AX - 76), AX + 8, y, '700 13px ' + FK, PAPER, defEv[e.id] ? BRICK : INK).concat([e])); }); }
    if (hot) { var put = []; Object.keys(rel).forEach(function (id) { var b = byPid[id][0], x = X(b.x) + w / 2, y = Y(Math.max(b.lo, Math.min(b.hi, rel[id].yr))) + 18; if (x < AX || x > W || y < HD || y > H) return; var t = A.nameSplit(b.n.name).sur + ' · ' + rel[id].t; g.font = '700 13px ' + FK; for (var i = 0; i < 12 && put.some(function (p) { return Math.abs(p - y) < 22; }); i++) y += 22; put.push(y); label(t, x - g.measureText(t).width / 2, y, '700 13px ' + FK, PAPER, INK); }); }

    g.fillStyle = PAPER; g.fillRect(0, 0, W, HD); g.textBaseline = 'middle';
    cols.forEach(function (c) { var a = Math.max(AX, X(c.x)), b = Math.min(W, X(c.x + c.w)); if (b - a < 24) return; g.fillStyle = c.color; g.fillRect(a, HD - 4, b - a, 4); g.font = '700 15px ' + FL; var t = c.sc + ' ' + c.n; if (g.measureText(t).width > b - a) t = c.sc; g.fillText(t + (g.measureText(t + ' ›').width <= b - a ? ' ›' : ''), a + 3, HD / 2 - 1); });

    g.fillStyle = PAPER; g.fillRect(0, HD, AX - 2, H);
    for (yr = Math.max(Y0, yA); yr <= Math.min(2026, yB); yr++) { var y = Y(yr), dd = yr % 10 === 0; if (y < HD - 2 || !(dd || (yr % 5 === 0 && pyr > 9) || pyr > 20)) continue; y += 10; if (dd) { g.fillStyle = INK; box(1, y - 9, AX - 5, 19, 9); g.fill(); } g.fillStyle = dd ? PAPER : INK; g.font = (dd ? '700' : '500') + ' 13px ' + FL; g.fillText(yr, 6, y + 1); }
    evs.forEach(function (e) { var y = Y(+e.year + .5), x = AX - 6; if (y < HD + 4 || y > H) return; g.fillStyle = defEv[e.id] ? BRICK : INK; g.strokeStyle = PAPER; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 6.5); g.lineTo(x + 5.5, y); g.lineTo(x, y + 6.5); g.lineTo(x - 5.5, y); g.closePath(); g.fill(); g.stroke(); });

    if (v.k > 1.25 && !hot) { var mw = 64, mh = 84, mx = W - mw - 10, my = H - cover - mh - 12, ax = mw / nl, ay = mh / (Y1 - Y0); g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 1.5; g.fillRect(mx - 3, my - 3, mw + 6, mh + 6); g.strokeRect(mx - 3, my - 3, mw + 6, mh + 6); bars.forEach(function (b) { g.fillStyle = b.col.color; g.globalAlpha = .55; b.spans.forEach(function (m) { var s = Math.max(Y0, m.s); g.fillRect(mx + b.x * ax, my + (s - Y0) * ay, Math.max(.7, ax * .8), (m.e - s) * ay); }); }); g.globalAlpha = 1; g.strokeStyle = BRICK; g.lineWidth = 2; g.strokeRect(mx + v.x / px(v.k) * ax, my + v.y / pyr * ay, Math.max(4, (W - AX) / px(v.k) * ax), Math.max(4, (H - HD) / pyr * ay)); }
    allB.hidden = v.k < 1.05; cv.dataset.stage = st; cv.dataset.k = v.k.toFixed(2);
  }
  function relate() {
    var s = A.state.sel; hl = A.highlight(); selId = s && s.kind === 'person' ? s.id : ''; rel = {}; relE = [];
    if (!hl.kind) return;
    if (!selId || !byPid[selId]) { var ek = {}; hl.edges.forEach(function (e) { ek[e.source_id + '|' + e.target + '|' + e.type] = 1; }); relE = links.filter(function (e) { return ek[e.source_id + '|' + e.target + '|' + e.type]; }); return; }
    relE = links.filter(function (e) { return e.source_id === selId || e.target === selId; });
    relE.forEach(function (e) { var out = e.source_id === selId, o = out ? e.target : e.source_id, t = ROLE[e.type][out ? 0 : 1], y = e.from ? +String(e.from).slice(0, 4) : Math.max(byPid[selId][0].lo, byPid[o][0].lo); if (rel[o]) { if (rel[o].t.indexOf(t) < 0) rel[o].t += ', ' + t; } else rel[o] = { t: t, yr: y }; });
  }
  function hit(x, y) { var best = null, bd = 9, w = px(v.k); bars.forEach(function (b) { var x0 = X(b.x), dx = x < x0 ? x0 - x : x > x0 + w ? x - x0 - w : 0; if (dx > bd) return; b.spans.forEach(function (m) { var a = Y(m.s), c = Y(m.e), dy = y < a ? a - y : y > c ? y - c : 0, q = Math.hypot(dx, dy); if (q < bd) { bd = q; best = b.pid; } }); }); return best && [best, bd]; }

  var P = {}, moved = false, pin = null, last = null, vel = [0, 0], lastTap = 0, tapT = 0;
  function loc(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function bind() {
  cv.addEventListener('pointerdown', function (e) {
    try { cv.setPointerCapture(e.pointerId); } catch (er) {} anim++; P[e.pointerId] = loc(e); var ids = Object.keys(P);
    if (ids.length === 1) { moved = false; last = { p: P[ids[0]], s: P[ids[0]], t: e.timeStamp }; vel = [0, 0]; }
    if (ids.length === 2) { moved = true; var a = P[ids[0]], b = P[ids[1]]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: v.k, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!P[e.pointerId]) return; P[e.pointerId] = loc(e); var ids = Object.keys(P);
    if (ids.length >= 2 && pin) { var a = P[ids[0]], b = P[ids[1]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(a[0] - b[0], a[1] - b[1]); v.x -= m[0] - pin.m[0]; v.y -= m[1] - pin.m[1]; pin.m = m; zoomAt(m[0], m[1], pin.k * Math.pow(d / Math.max(30, pin.d), 1.15)); return; }
    if (!last) return; var q = P[e.pointerId]; if (!moved && Math.hypot(q[0] - last.s[0], q[1] - last.s[1]) < 8) return;
    if (!moved) { moved = true; last.p = q; last.t = e.timeStamp; return; }
    var dt = Math.max(1, e.timeStamp - last.t), dx = q[0] - last.p[0], dy = q[1] - last.p[1]; v.x -= dx; v.y -= dy; vel = [vel[0] * .6 + dx / dt * .4, vel[1] * .6 + dy / dt * .4]; last.p = q; last.t = e.timeStamp; clamp(); ask();
  });
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', function (e) { e.preventDefault(); anim++; var q = loc(e); zoomAt(q[0], q[1], v.k * Math.exp(-e.deltaY * .0022)); }, { passive: false });
  ['gesturestart', 'gesturechange'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false }); });
  }
  function up(e) {
    if (!P[e.pointerId]) return; var q = P[e.pointerId]; delete P[e.pointerId]; var ids = Object.keys(P);
    if (ids.length === 1) { pin = null; last = { p: P[ids[0]], s: P[ids[0]], t: e.timeStamp }; vel = [0, 0]; return; }
    if (ids.length) return; pin = null;
    if (e.type === 'pointercancel') { last = null; return; }
    if (moved) { if (last && e.timeStamp - last.t < 60 && !rm() && Math.hypot(vel[0], vel[1]) > .15) { var id = ++anim, t0 = performance.now(); (function glide(t) { if (id !== anim) return; var dt = Math.min(40, Math.max(0, t - t0)); t0 = t; v.x -= vel[0] * dt; v.y -= vel[1] * dt; vel[0] *= Math.pow(.995, dt); vel[1] *= Math.pow(.995, dt); clamp(); draw(); if (Math.hypot(vel[0], vel[1]) > .02) requestAnimationFrame(glide); })(t0); } last = null; return; }
    last = null;
    if (e.timeStamp - lastTap < 300) { clearTimeout(tapT); lastTap = 0; tween(q[0], q[1], v.k * 2.4); return; }
    lastTap = e.timeStamp; clearTimeout(tapT); tapT = setTimeout(function () { tap(q); }, 230);
  }
  function tween(fx, fy, k2) { k2 = Math.max(1, Math.min(KMAX, k2)); var k0 = v.k, t0 = performance.now(), id = ++anim; if (rm()) return zoomAt(fx, fy, k2); (function s(t) { if (id !== anim) return; var q = Math.min(1, Math.max(0, (t - t0) / 260)), e = 1 - Math.pow(1 - q, 3); zoomAt(fx, fy, k0 * Math.pow(k2 / k0, e)); if (q < 1) requestAnimationFrame(s); })(t0); }
  function goDecade(dc) {
    if (!cols.length) return;
    var mid = ((W + AX) / 2 - AX + v.x) / px(v.k), c = v.k < 1.3 ? cols[0] : cols.reduce(function (a, b) { return Math.abs(b.x + b.w / 2 - mid) < Math.abs(a.x + a.w / 2 - mid) ? b : a; });
    var xs = bars.filter(function (b) { return b.col === c && b.lo < dc + 10 && b.hi > dc; }).map(function (b) { return b.x; }).sort(function (a, b) { return a - b; });
    goTo(xs.length ? xs[xs.length >> 1] + .5 : mid, dc + 5, Math.max(v.k, 24 / px(1)));
  }
  function whole() { goTo(nl / 2, 1988, 1); }

  function tap(q) {
    hooks.hideToast();
    if (q[1] < HD) { cols.forEach(function (c) { if (q[0] >= Math.max(AX, X(c.x) - 3) && q[0] <= X(c.x + c.w) + 3) A.setFlowSchool(c.sc, 0); }); return; }
    var hitEv = evBox.filter(function (r) { return q[0] >= r[0] && q[0] <= r[2] && q[1] >= r[1] - 2 && q[1] <= r[3] + 2; }).map(function (r) { return r[4]; })[0];
    if (!hitEv && q[0] > AX - 20 && q[0] < AX + 1) evs.forEach(function (e) { var d = Math.abs(Y(+e.year + .5) - q[1]); if (d < 10 && (!hitEv || d < Math.abs(Y(+hitEv.year + .5) - q[1]))) hitEv = e; });
    if (hitEv) { hooks.showToast({ year: hitEv.year, name: hitEv.name || hitEv.id }); return; }
    if (q[0] < AX) { var dc = Math.max(1950, Math.min(2020, Math.floor((Y0 + (q[1] - HD - 2 + v.y) / py(v.k)) / 10) * 10)); if (A.state.fz === dc) goDecade(dc); else A.setFlowZoom(dc); return; }
    var b = hit(q[0], q[1]), ev = null, ed = 11; evs.forEach(function (e) { var d = Math.abs(Y(+e.year + .5) - q[1]); if (d < ed) { ed = d; ev = e; } });
    if (b && (!ev || b[1] <= 6)) { A.select('person', b[0]); return; }
    if (ev) { hooks.showToast({ year: ev.year, name: ev.name || ev.id }); return; }
    if (v.k < 1.3) tween(q[0], q[1], 24 / px(1));
  }
  function size() {
    var r = cv.parentNode.getBoundingClientRect(); if (!r.width || !r.height) return false;
    var d = Math.min(3, window.devicePixelRatio || 1); if (r.width === W && r.height === H && cv.width === Math.round(W * d)) return true;
    W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); return true;
  }
  A.flowZoom = {
    render: function (host, hk) {
      hooks = hk; M = A.model; C = A.codes;
      if (!root) {
        root = document.createElement('div'); root.className = 'fz';
        root.innerHTML = '<div class="fz-stage"><canvas class="fz-cv" role="img"></canvas><p class="fz-hint">두 손가락으로 벌리면 이름이 보입니다</p><button type="button" class="fz-all" hidden>전체</button><div class="fz-sr"></div></div><p class="fm-foot"></p>';
        cv = root.querySelector('canvas'); g = cv.getContext('2d'); allB = root.querySelector('.fz-all'); hint = root.querySelector('.fz-hint'); foot = root.querySelector('.fm-foot'); srEl = root.querySelector('.fz-sr');
        evs = M.nodes.filter(function (e) { return e.kind === 'event' && e.year; }); M.tendencies.forEach(function (c) { (c.defining_events || []).forEach(function (i) { defEv[i] = 1; }); });
        allB.addEventListener('click', function () { if (A.state.fz) A.setFlowZoom(0); whole(); });
        bind(); if (document.fonts) document.fonts.ready.then(function () { draw(); });
      }
      if (root.parentNode !== host) { host.textContent = ''; host.appendChild(root); }
      build(); if (!size()) return; relate(); clamp(); draw();
      var fz = A.state.fz; if (fz !== lastFz) { if (fz) goDecade(fz); else if (lastFz) whole(); lastFz = fz; }
    },

    reveal: function (panelTop) {
      if (!root || !root.isConnected || !W) return;
      var b0 = cv.getBoundingClientRect(); cover = Math.max(0, Math.min(H - HD - 60, b0.bottom - panelTop)); clamp();
      var bs = selId && byPid[selId]; if (!bs || !cover) { draw(); return; }
      var b = bs[0], x = X(b.x), w = px(v.k), a = Y(b.lo), z = Y(b.hi), vh = H - cover, inX = x >= AX && x + w <= W, seen = Math.min(z, vh) - Math.max(a, HD);
      if (inX && seen >= Math.min(60, z - a)) { draw(); return; }
      goTo(inX ? ((W + AX) / 2 - AX - 2 + v.x) / px(v.k) : b.x + .5, Math.min((b.lo + Math.min(b.hi, 2026)) / 2, b.lo + (vh - HD) / 2 / py(v.k) - 1), v.k);
    },
    at: function (id) {
      var r = cv.getBoundingClientRect(), e = evs.filter(function (x) { return x.id === id; })[0]; if (e) return [r.left + AX - 6, r.top + Y(+e.year + .5)];
      var b = byPid[id] && byPid[id][0]; if (!b) return null; var m = b.spans.filter(function (s) { return Y(s.e) > HD + 8 && Y(s.s) < H - cover - 8; })[0] || b.spans[0]; return [r.left + X(b.x) + px(v.k) / 2, r.top + (Math.max(HD, Y(m.s)) + Math.min(H - cover, Y(m.e))) / 2];
    },
    info: function () { return { k: v.k, stage: stageOf(), x: v.x, y: v.y, cols: cols.map(function (c) { return [c.sc, c.n, X(c.x), X(c.x + c.w)]; }), rel: Object.keys(rel), lines: relE.length, bars: bars, axisY: function (yr) { return cv.getBoundingClientRect().top + Y(yr); } }; },
    zoomTo: goTo
  };
})();
