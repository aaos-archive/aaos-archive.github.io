
(function () {
  'use strict';
  var AP = window.AAOS, old = AP.viewDef('net'), D = window.AAOS_DATA, root, oldEl, $ = function (i) { return root.querySelector('.ln-' + i); };
  var KIND = { phd_under: ['ph', '박사 과정 지도'], diploma_under: ['di', '졸업설계 지도'], assistant_of: ['as', '조교'], studied_with: ['le', '배움'] };
  var RANK = ['phd_under', 'diploma_under', 'assistant_of', 'studied_with'];
  var P = {}, UP = {}, DN = {};
  D.nodes.forEach(function (n) { if (n.kind === 'person' || n.external_person) P[n.id] = n; });
  D.edges.forEach(function (e) {
    if (!KIND[e.type] || !P[e.source_id] || !P[e.target]) return;
    var u = UP[e.source_id] = UP[e.source_id] || {}; (u[e.target] = u[e.target] || []).push(e);
    var d = DN[e.target] = DN[e.target] || {}; (d[e.source_id] = d[e.source_id] || []).push(e);
  });
  Object.keys(UP).forEach(function (s) { Object.keys(UP[s]).forEach(function (t) { UP[s][t].sort(function (a, b) { return RANK.indexOf(a.type) - RANK.indexOf(b.type); }); }); });
  var PT = {}, OT = {}, SC = {}, O = {}, OFF = {}, HEAD = {};
  D.nodes.forEach(function (n) { if (n.kind === 'org') O[n.id] = n; });
  D.edges.forEach(function (e) {
    var a = e.source_id, b = e.target; if (!P[a]) return;
    if (P[b]) { if (KIND[e.type] || e.type === 'relative_of') return; var m = e.type === 'partner_of' ? PT : OT; [[a, b], [b, a]].forEach(function (q) { var x = m[q[0]] = m[q[0]] || {}; (x[q[1]] = x[q[1]] || []).push(e); }); return; }
    var o = O[b]; if (!o) return;
    if (o.org_kind === 'office') { if (/^(founded|worked_at|partner_of|directed)$/.test(e.type)) { (OFF[b] = OFF[b] || {})[a] = 1; if (/^(founded|partner_of)$/.test(e.type)) { var z = HEAD[b] = HEAD[b] || {}; (z[a] = z[a] || []).push(e); } } return; }
    if (/^(taught_at|studied_at|directed)$/.test(e.type) || (o.schools || []).length) { var k = (o.schools || [])[0] || o.name.replace(/\s*\([^)]*\)\s*$/, ''); var y = SC[a] = SC[a] || {}; (y[k] = y[k] || []).push(e); }
  });

  Object.keys(HEAD).forEach(function (b) {
    var span = function (a) { var l = HEAD[b][a], f = l.map(function (e) { return e.from; }).filter(Boolean).sort()[0], t = l.map(function (e) { return e.to; }).filter(Boolean).sort().pop(); return [f ? String(f).slice(0, 4) : null, t ? String(t).slice(0, 4) : null]; }, ids = Object.keys(HEAD[b]);
    ids.forEach(function (x, i) { ids.slice(i + 1).forEach(function (y) {
      if (PT[x] && PT[x][y]) return; var p = span(x), q = span(y); if ((p[1] && q[0] && p[1] < q[0]) || (q[1] && p[0] && q[1] < p[0])) return;
      var e = { type: 'partner_of', from: [p[0], q[0]].filter(Boolean).sort().pop() || null, to: [p[1], q[1]].filter(Boolean).sort()[0] || null, office: b, by: HEAD[b][x].slice(0, 1).concat(HEAD[b][y].slice(0, 1)) };
      [[x, y], [y, x]].forEach(function (w) { (PT[w[0]] = PT[w[0]] || {})[w[1]] = [e]; }); }); });
  });
  var ZC = { ETH: '#1B3560', EPFL: '#8A5A00', USI: '#21755E' }, ZN = { ETH: 'ETH', EPFL: 'EPFL', USI: 'USI' }, ZL = { ETH: 'ETH Zürich', EPFL: 'EPFL Lausanne', USI: 'USI Mendrisio' }, ZK = ['ETH', 'EPFL', 'USI'];
  function zs(k) { var v = P[k].schools || []; return ZK.filter(function (z) { return v.indexOf(z) >= 0; }); }
  function zt(k) { return zs(k).map(function (z) { return ZN[z]; }).join('·'); }

  function ring(k) { var a = zs(k).map(function (z) { return ZC[z]; }); if (!a.length) a = ['#8B8168']; return 'linear-gradient(90deg,' + a.map(function (c, i) { return c + ' ' + 100 * i / a.length + '% ' + 100 * (i + 1) / a.length + '%'; }).join(',') + ')'; }
  function pts2(id) { return Object.keys(PT[id] || {}).sort(function (a, b) { return Math.min.apply(null, PT[id][a].map(yr)) - Math.min.apply(null, PT[id][b].map(yr)) || (a < b ? -1 : 1); }); }
  function isPt(a, b) { return !!(PT[a] && PT[a][b]); }

  function chain(a) { var out = [], left = a.slice(); function take(k) { left.splice(left.indexOf(k), 1); out.push(k); var n = left.filter(function (x) { return isPt(k, x); })[0]; if (n) take(n); }
    while (left.length) { var deg = function (k) { return left.filter(function (x) { return isPt(k, x); }).length; }, k = left[0]; if (deg(k) > 1) k = left.filter(function (x) { return isPt(k, x) && deg(x) === 1; })[0] || k; take(k); } return out; }
  function act(e) { return { taught_at: '가르침', studied_at: '공부함', directed: '기관장', worked_at: '일함' }[e.type] || '그 밖의 기록'; }
  function yr(e) { return +String(e.from || e.to || '9999').slice(0, 4); }
  function first(t, s) { return Math.min.apply(null, UP[s][t].map(yr)); }
  function ups(id) { return Object.keys(UP[id] || {}).sort(function (a, b) { return first(a, id) - first(b, id) || (a < b ? -1 : 1); }); }
  function dns(id) { return Object.keys(DN[id] || {}).sort(function (a, b) { return first(id, a) - first(id, b) || (P[a].name < P[b].name ? -1 : 1); }); }
  function mark(t, s) { return KIND[UP[s][t][0].type][0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sur(id) { var w = P[id].name.split(' '), i = w.length - 1; while (i > 1 && /^(de|von|van|der|den|di|la|le|St)$/.test(w[i - 1])) i--; return w.slice(i).join(' '); }

  var A = 'aldo-rossi', B = 'dolf-schnebli';
  var PAL = ['#7A3E66', '#4C6E91', '#A83E7C', '#5A4FA0', '#47702F', '#8C4430', '#5F6168', '#94559E'], COL = {};
  COL[A] = '#B93A20'; COL[B] = '#66751E';
  (function () { var q = [A, B], seen = {}, k = 0; seen[A] = seen[B] = 1;
    while (q.length) { var x = q.shift(); if (DN[x] && !COL[x]) COL[x] = pick(x, k++); dns(x).concat(ups(x)).forEach(function (y) { if (!seen[y]) { seen[y] = 1; q.push(y); } }); }
    Object.keys(DN).sort(function (a, b) { return dns(b).length - dns(a).length || (a < b ? -1 : 1); }).forEach(function (x) { if (!COL[x]) COL[x] = pick(x, k++); }); })();
  function pick(x, k) { var near = {}, a = ups(x).concat(dns(x)), b = a.slice(); a.forEach(function (y) { b = b.concat(ups(y), dns(y)); }); b.forEach(function (y) { near[COL[y]] = (near[COL[y]] || 0) + 1; });
    var best = null; for (var i = 0; i < PAL.length; i++) { var c = PAL[(k + i) % PAL.length]; if (best === null || (near[c] || 0) < (near[best] || 0)) best = c; } return best; }
  function col(id) { return COL[id] || '#171512'; }

  function rp(pts, r) {
    var p = pts.filter(function (a, i) { return !i || Math.hypot(a[0] - pts[i - 1][0], a[1] - pts[i - 1][1]) > .5; }), d = 'M' + p[0];
    for (var i = 1; i < p.length - 1; i++) {
      var a = p[i - 1], b = p[i], c = p[i + 1], l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(r, l1 / 2, l2 / 2);
      d += 'L' + [b[0] + (a[0] - b[0]) * q / l1, b[1] + (a[1] - b[1]) * q / l1] + 'Q' + b + ' ' + [b[0] + (c[0] - b[0]) * q / l2, b[1] + (c[1] - b[1]) * q / l2];
    }
    return d + 'L' + p[p.length - 1];
  }

  function bend(x0, y0, x1, y1) {
    var dx = x1 - x0, v = y1 - y0, s = dx < 0 ? -1 : 1, g = Math.min(Math.abs(dx), v * .72), m = (v - g) / 2;
    return [[x0, y0], [x0, y0 + m], [x0 + s * g / 2, y0 + m + g / 2], [x1 - s * g / 2, y0 + m + g / 2], [x1, y1 - m], [x1, y1]];
  }

  function layout(focus) {
    var W = $('scroll').clientWidth, phone = W < 720, row = phone ? 54 : 62, N = {}, L = {}, H, cx = W / 2;
    function put(id, o) { if (N[id]) return false; N[id] = o; o.id = id; return true; }
    function branch(id, x, y, side) {
      var all = dns(id); if (!all.length || phone) return;
      var ks = all.filter(function (k) { return !N[k]; }), s = side === 'L' ? -1 : 1, x0 = x + s * 250, room = Math.floor(((s < 0 ? x0 : W - x0) - 50) / 104) + 1;
      if (!ks.length || room < 1) return;
      ks = ks.slice(0, room); N[id].open = ks.length === all.length; N[id].up = true;
      ks.forEach(function (k, i) { put(k, { x: x0 + s * i * 104, y: y, cls: 'sub', from: id, t: [id] }); });
      L['b:' + id] = { d: rp([[x, y], [x0 + s * (ks.length - 1) * 104, y]], 0), c: col(id), br: 1, who: [id].concat(ks) };
    }
    function cross(id, main, x, y, side) {
      var o = ups(id).filter(function (t) { return main.indexOf(t) < 0; }); if (!o.length) return;
      var s = side === 'L' ? 1 : -1, n = o.length;
      N[id].x2 = o.map(function (t, i) { return { t: t, dx: s * 46, dy: (i - (n - 1) / 2) * 17 }; });
      o.forEach(function (t, i) { var q = N[id].x2[i]; L['x:' + t + ':' + id] = { d: rp([[x, y], [x + s * 24, y + q.dy], [x + s * 42, y + q.dy]], 8), c: col(t), br: 1, still: 1, who: [id, t] }; });
    }
    function pass(k, d, who, wide) { L['o:' + k] = { d: d, c: '#171512', cs: wide || 10, who: who, still: 1 }; L['i:' + k] = { d: d, c: '#F1EAD8', cs: wide ? wide - 5 : 5, who: who, still: 1 }; }
    function cases(ks, x, wide) { for (var i = 1; i < ks.length; i++) if (isPt(ks[i - 1], ks[i])) pass(ks[i - 1] + ':' + ks[i], rp([[x, N[ks[i - 1]].y], [x, N[ks[i]].y]], 0), [ks[i - 1], ks[i]], wide || 19); }
    if (focus === '*') return whole(W, phone);
    if (!focus) {
      var sh = chain(dns(A).filter(function (k) { return DN[B][k]; })), la = chain(dns(A).filter(function (k) { return !DN[B][k]; })), lb = chain(dns(B).filter(function (k) { return !DN[A][k]; }));
      var sp = phone ? Math.min(W * .25, 110) : 190, ex = phone ? cx - 24 : 210, y0 = 40, y1 = y0 + (phone ? 120 : 130), y2 = y1 + (sh.length - 1) * row, y3 = y2 + (phone ? 200 : 110);
      if (phone) y3 = y2 + Math.max(110, 60);
      put(A, { x: cx - sp, y: y0, plate: 1 }); put(B, { x: cx + sp, y: y0, plate: 1 });
      sh.forEach(function (k, i) { put(k, { x: cx, y: y1 + i * row, side: i % 2 ? 'L' : 'R', t: [A, B], from: A }); });
      la.forEach(function (k, i) { put(k, { x: cx - ex, y: y3 + i * row, side: phone ? 'R' : 'L', t: [A], from: A }); });
      lb.forEach(function (k, i) { put(k, { x: cx + ex, y: y3 + i * row, side: phone ? 'L' : 'R', t: [B], from: B }); });
      var ya = y3 + (la.length - 1) * row, yb = y3 + (lb.length - 1) * row;
      L[A] = { d: rp(bend(cx - sp, y0, cx - 6, y1 - 12).concat(bend(cx - 6, y2 + 12, cx - ex, y3 - 16), [[cx - ex, ya]]), 16), c: col(A), who: [A].concat(sh, la) };
      L[B] = { d: rp(bend(cx + sp, y0, cx + 6, y1 - 12).concat(bend(cx + 6, y2 + 12, cx + ex, y3 - 16), [[cx + ex, yb]]), 16), c: col(B), who: [B].concat(sh, lb) };
      sh.forEach(function (k) { branch(k, cx, N[k].y, N[k].side); });
      la.concat(lb).forEach(function (k) { var n = N[k]; if (!phone) { branch(k, n.x, n.y, n.side); cross(k, [A, B], n.x, n.y, n.side); } });
      cases(sh, cx, 31); cases(la, cx - ex); cases(lb, cx + ex);
      H = Math.max(ya, yb) + 50;
    } else {
      var T = ups(focus), S = chain(dns(focus)), Q = pts2(focus), yt = 40, yf = T.length ? (phone ? 178 : 190) : 60, n = T.length, gap = Math.min((W - 20) / Math.max(n, 1), phone ? 190 : 210);
      T.forEach(function (t, i) { var x = cx + (i - (n - 1) / 2) * gap; put(t, { x: x, y: yt, plate: 1, short: gap < 150 });
        L[t] = { d: rp(bend(x, yt, cx + (i - (n - 1) / 2) * 13, yf), 16), c: col(t), who: [t, focus] }; });
      put(focus, { x: cx, y: yf, plate: 1, focus: 1 });
      var qs = Q.filter(function (k) { return !N[k] && S.indexOf(k) < 0; }), ys = yf + 76 + (qs.length > (phone ? 0 : 2) ? 66 : 0);
      qs.forEach(function (k, i) { var s = i % 2 ? 1 : -1, x = phone ? (i < 2 ? cx + s * (cx - 46) : 46 + (cx - 46) * .58) : (i < 2 ? cx + s * 215 : cx - 70), y = phone || i > 1 ? yf + 62 : yf;
        put(k, { x: x, y: y, cls: 'sub pt', from: focus, pt: 1 });
        pass(focus + ':' + k, rp(i > 1 ? [[x, yf + 10], [x, y]] : phone ? [[cx, yf], [x, yf], [x, y]] : [[cx, yf], [x, y]], 16), [focus, k]); });
      T.forEach(function (k) { if (isPt(focus, k)) N[k].isP = 1; });
      if (!T.length && !S.length && !Q.length) {
        var sc = Object.keys(SC[focus] || {}), m = sc.length, g = Math.min((W - 12) / Math.max(m, 1), 190); N[focus].y = yf = m ? 210 : 60;
        sc.forEach(function (k, i) { var x = cx + (i - (m - 1) / 2) * g, c = ZC[k] || '#554E40'; N['@' + k] = { id: '@' + k, x: x, y: 62, sch: k, c: c, w: g - 8 };
          L['@' + k] = { d: rp(bend(x, 62, cx + (i - (m - 1) / 2) * 13, yf), 16), c: c, br: 1, still: 1, who: [focus] }; });
        N['@msg'] = { id: '@msg', x: cx, y: yf + 44, msg: m ? '기록된 선생·제자·파트너가 없습니다.<br>위의 선은 사람이 아니라 학교 기록입니다.' : '기록된 선생·제자·파트너가 없습니다.' };
        return { N: N, L: L, W: W, H: yf + 150, phone: phone };
      }
      S.forEach(function (k, i) { put(k, { x: cx, y: ys + i * row, side: i % 2 ? 'L' : 'R', t: [focus], from: focus, isP: isPt(focus, k) }); });
      cases(S, cx);
      if (S.length) L[focus] = { d: rp([[cx, yf], [cx, ys + (S.length - 1) * row]], 0), c: col(focus), who: [focus].concat(S) };
      S.forEach(function (k) { var q = N[k]; branch(k, cx, q.y, q.side); cross(k, [focus], cx, q.y, q.side); });
      H = (S.length ? ys + (S.length - 1) * row : yf) + 60;
    }
    return { N: N, L: L, W: W, H: H, phone: phone };
  }

  function colOf(k) { var s = zs(k), e = s.indexOf('ETH') >= 0, p = s.indexOf('EPFL') >= 0; return e ? (p ? 2 : 1) : p ? 3 : 0; }
  function low(k) { return zs(k).indexOf('USI') >= 0; }
  function group() {
    var g = function (x) { return ups(x).concat(dns(x), pts2(x)); }, big = [], seen = {}, main = {}, kids = {}, HK = {}, hook = {}, pl = {};
    Object.keys(P).forEach(function (k) { if (seen[k]) return; var q = [k], c = []; seen[k] = 1; while (q.length) { var x = q.pop(); c.push(x); g(x).forEach(function (y) { if (!seen[y]) { seen[y] = 1; q.push(y); } }); } if (c.length > big.length) big = c; });
    big.forEach(function (s) { var u = ups(s).sort(function (a, b) { return dns(b).length - dns(a).length; })[0]; if (u) { main[s] = u; (kids[u] = kids[u] || []).push(s); } });
    big.slice().sort(function (a, b) { return !!kids[b] - !!kids[a] || pts2(b).length - pts2(a).length || (a < b ? -1 : 1); }).forEach(function (id) { if (!main[id] && !kids[id]) return;
      pts2(id).forEach(function (k) { if (main[k] || kids[k] || HK[k]) return; HK[k] = id; var m = zs(k).length ? pl : hook; (m[id] = m[id] || []).push(k); }); });
    return { big: big, main: main, kids: kids, hook: hook, pl: pl };
  }

  function plan(G, seed) {
    var rnd = function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, i;
    for (i = 0; i < 5; i++) rnd();
    var ri = function (a, b) { return a + Math.floor(rnd() * (b - a + 1)); }, w = [ri(2, 3), ri(7, 10), ri(4, 7), ri(2, 3)], U = ri(10, 15), R = U + ri(5, 8), c0 = [0], M;
    for (i = 0; i < 4; i++) c0.push(c0[i] + w[i]); M = c0[4] * 2;
    var pend = {}, S = {}, HH = {}, V = {}, at = {}, out = [], cost = 0, key = function (h, r) { return h * 100 + r; };
    function band(k) { return low(k) ? [U, R - 1] : [0, U - 1]; }
    function slots(k) { var c = colOf(k), a = []; for (var s = c0[c]; s < c0[c + 1]; s++) a.push(s * 2); return a; }
    function freeS(h, r) { var q = key(h, r); return !(pend[h] < r) && !S[q] && !HH[q] && !V[q] && !V[key(h, r - 1)]; }
    function vfree(h, a, b, own) { var x = 0; if (a > b) { var t = a; a = b; b = t; } for (var r = a; r < b; r++) { if (V[key(h, r)] && V[key(h, r)] !== own) return -1; if (r > a && S[key(h, r)] && S[key(h, r)] !== '#' + own) return -1; if (r > a && HH[key(h, r)]) x++; } return x; }
    function hfree(a, b, r, mine) { var x = 0; if (a > b) { var t = a; a = b; b = t; } for (var h = a; h <= b; h++) { var q = key(h, r); if (HH[q] || (S[q] && mine.indexOf(h) < 0)) return -1; if (V[q] && V[key(h, r - 1)]) x++; } return x; }
    function setV(h, a, b, o) { if (a > b) { var t = a; a = b; b = t; } for (var r = a; r < b; r++) V[key(h, r)] = o; }
    function putS(k, h, r, plate) { at[k] = [h, r]; S[key(h, r)] = k; if (!plate && (G.kids[k] || G.pl[k])) pend[h] = r; var n = (G.hook[k] || []).length; if (plate) { S[key(h - 1, r)] = S[key(h + 1, r)] = k; }
      if (ups(k).some(function (u) { return u !== G.main[k]; }) && G.main[k]) V[key(h - 1, r)] = V[key(h - 1, r)] || '#';
      if (n) { V[key(h + 1, r)] = V[key(h + 1, r)] || '#'; V[key(h + 2, r)] = '#'; if (n > 1) V[key(h + 3, r)] = '#'; } }

    function seat(ks, r, x, mode) {
      var got = {}, used = {}, ok = ks.every(function (k) {
        var n = (G.hook[k] || []).length, a = slots(k).filter(function (h) { return h !== x && !(n && h < x && x - h < 2 + n * 2) && !used[h] && freeS(h, r) && (!n || (h / 2 + 1 < c0[4] && !used[h + 2] && !S[key(h + 2, r)] && !V[key(h + 1, r)] && !V[key(h + 2, r)] && (n < 2 || !S[key(h + 3, r)] && !V[key(h + 3, r)]))); });
        if (!a.length) return false; var last = got.last;
        a.sort(function (p, q) { return mode === 0 ? p - q : mode === 1 ? q - p : Math.abs(p - x) - Math.abs(q - x); });
        if (last !== undefined) a.sort(function (p, q) { return Math.abs(p - last) - Math.abs(q - last); });
        var h = a[0]; got[k] = h; got.last = isPtNext(ks, k) ? h : undefined; used[h] = 1; if (n) used[h + 2] = 1; return true; });
      delete got.last; return ok ? got : null;
    }
    function isPtNext(ks, k) { var j = ks.indexOf(k); return j >= 0 && ks[j + 1] && isPt(k, ks[j + 1]); }
    function ext(got, x) { var v = Object.keys(got).map(function (k) { return got[k]; }).concat(x); return [Math.min.apply(null, v), Math.max.apply(null, v)]; }
    function vals(got) { return Object.keys(got).map(function (k) { return got[k]; }); }
    function lineOf(t, ks, kind) {
      var root = !at[t], b = band(t), same = [], oth = [], best = null, own = t, r, m;
      chain(ks).forEach(function (k) { (low(k) === low(t) ? same : oth).push(k); });
      var xs = root ? slots(t).filter(function (h) { return h > 0; }) : [at[t][0], at[t][0] - 1, at[t][0] + 1];
      xs.forEach(function (x) { for (r = root ? b[0] : at[t][1] + 1; r <= b[1]; r++) {
        if (root && !(freeS(x, r) && freeS(x - 1, r) && freeS(x + 1, r) && !V[key(x - 2, r)] && !S[key(x - 2, r)] && !S[key(x + 2, r)])) continue;
        var jog = !root && x !== at[t][0], vc = root ? 0 : jog && V[key(at[t][0], at[t][1])] && V[key(at[t][0], at[t][1])] !== own ? -1 : vfree(x, at[t][1], r, own); if (vc < 0 || (!root && S[key(x, r)])) continue;
        for (m = 0; m < 3; m++) { var got = seat(same, r, x, m); if (!got) continue; var e = ext(got, x), mine = vals(got).concat(root ? [x - 1, x, x + 1] : []), hc = hfree(e[0], e[1], r, mine); if (hc < 0) continue;
          var c = (e[1] - e[0]) * .6 + (root ? r * .8 : (r - at[t][1]) * 1.6) + (vc + hc) * 2.6 + (jog ? 2 : 0) + rnd() * 2;
          if (!best || c < best.c) best = { c: c, x: x, r: r, got: got, e: e }; } } });
      if (!best) { return false; }
      if (root) putS(t, best.x, best.r, true); else { V[key(at[t][0], at[t][1])] = own; setV(best.x, at[t][1], best.r, own); S[key(best.x, best.r)] = S[key(best.x, best.r)] || '#' + own; }
      var rec = { t: t, kind: kind, x: best.x, r: best.r, got: best.got, root: root };
      Object.keys(best.got).forEach(function (k) { putS(k, best.got[k], best.r); });
      cost += best.c;
      if (oth.length) {
        var b2 = band(oth[0]), b3 = null, g;
        for (g = 1; g < M - 1; g++) { if (g % 2 === 0 && g !== best.x) continue; var hx = ext({ a: g }, best.x), a0 = Math.min(hx[0], best.e[0]), a1 = Math.max(hx[1], best.e[1]), mine1 = vals(best.got).concat(root ? [best.x - 1, best.x, best.x + 1] : [best.x]); if (root && Math.abs(g - best.x) < 2) continue; var h1 = hfree(a0, a1, best.r, mine1); if (h1 < 0) continue;
          for (r = b2[0]; r <= b2[1]; r++) { var v2 = vfree(g, best.r, r, null); if (v2 < 0) continue; for (m = 0; m < 3; m++) { var g2 = seat(oth, r, g, m); if (!g2) continue; var e2 = ext(g2, g), h2 = hfree(e2[0], e2[1], r, vals(g2)); if (h2 < 0) continue;
            var c2 = (e2[1] - e2[0] + a1 - a0 - best.e[1] + best.e[0]) * .6 + Math.abs(r - best.r) * .8 + (h1 + v2 + h2) * 2.6 + rnd() * 2; if (!b3 || c2 < b3.c) b3 = { c: c2, g: g, r: r, got: g2, e: e2, a: [a0, a1] }; } } }
        if (!b3) { return false; }
        best.e = b3.a; setV(b3.g, best.r, b3.r, own); rec.g = b3.g; rec.r2 = b3.r; rec.got2 = b3.got; cost += b3.c;
        Object.keys(b3.got).forEach(function (k) { putS(k, b3.got[k], b3.r); }); for (i = b3.e[0]; i <= b3.e[1]; i++) HH[key(i, b3.r)] = own;
      }
      for (i = best.e[0]; i <= best.e[1]; i++) HH[key(i, best.r)] = own;
      out.push(rec); return true;
    }
    var size = function (t) { return 1 + (G.kids[t] || []).reduce(function (a, k) { return a + size(k); }, 0); }, todo = G.big.filter(function (k) { return !G.main[k] && G.kids[k]; }).map(function (t) { return [size(t) * (.6 + rnd()), t]; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (q) { return q[1]; });
    while (todo.length) { var t = todo.shift(), ks = G.kids[t]; if (ks && !lineOf(t, ks, 't')) return null; if (!at[t]) return null; if (pend[at[t][0]] === at[t][1]) delete pend[at[t][0]]; if (G.pl[t] && !lineOf(t, G.pl[t], 'p')) return null;
      todo = (ks || []).filter(function (k) { return G.kids[k] || G.pl[k]; }).sort(function () { return rnd() - .5; }).concat(todo); }

    var use = {}, mp = {}, n = 0, uN = 0; Object.keys(at).forEach(function (k) { use[at[k][1]] = 1; }); out.forEach(function (o) { use[o.r] = 1; if (o.r2 !== undefined) use[o.r2] = 1; });
    for (i = 0; i < R; i++) { if (use[i]) { mp[i] = n++; if (i < U) uN = n; } }
    return { at: at, out: out, mp: mp, rows: n, up: uN, c0: c0, cost: cost + n * 7 + c0[4] * 5 };
  }
  var WH;
  function whole(W0, phone) {
    if (WH) { WH.W = Math.max(W0, WH.w); WH.phone = phone; return WH; }
    var G = group(), q = plan(G, 9690), i; for (i = 1; !q && i < 1500; i++) q = plan(G, i);
    var N = {}, L = {}, DX = 100, DY = 112, TOP = 104, GAP = 44, BAND = 74;
    function X(h) { var s = h / 2, c = 0; for (var j = 1; j < 4; j++) if (s >= q.c0[j]) c++; return 66 + h * DX / 2 + c * GAP; }
    function Y(r) { var m = q.mp[r]; return TOP + m * DY + (m >= q.up ? BAND : 0); }
    function pass(k, d, who, w) { L['o:' + k] = { d: d, c: '#171512', cs: w || 10, who: who, still: 1 }; L['i:' + k] = { d: d, c: '#F1EAD8', cs: (w || 10) - 5, who: who, still: 1 }; }
    var PK = [];
    Object.keys(q.at).forEach(function (k) { var a = q.at[k], x = X(a[0]), y = Y(a[1]), t = G.main[k];
      N[k] = t ? { id: k, x: x, y: y, cls: 'sub ab', t: [t], from: t } : { id: k, x: x, y: y, plate: 1, short: 1 };
      (G.hook[k] || []).forEach(function (m, j) { var hx = x + 12 + j * 82, hy = y + 44; N[m] = { id: m, x: hx, y: hy, cls: 'sub pt hk', pt: 1, from: k }; PK.push([hx - 13, hy - 18, 34 + 7.4 * Math.max.apply(null, P[m].name.split(' ').map(function (v) { return v.length; })), 37]);
        pass(k + ':' + m, rp(j ? [[x + 12, y], [x + 12, hy - 23], [hx, hy - 23], [hx, hy]] : [[x + 12, y], [hx, hy]], 8), [k, m]); });
      if (t) { var o = ups(k).filter(function (u) { return u !== t; }); if (o.length) { N[k].tags = o; L['x:' + k] = { d: 'M' + (x - 11) + ',' + y + 'L' + (x - 11) + ',' + (y + 20), c: col(o[0]), br: 1, still: 1, who: [o[0], k] }; } } });
    q.out.forEach(function (o) {
      var a = q.at[o.t], x0 = X(a[0]), y0 = Y(a[1]), x1 = X(o.x), y1 = Y(o.r), jog = !o.root && o.x !== a[0], g1 = Object.keys(o.got), g2 = Object.keys(o.got2 || {}), who = [o.t].concat(g1, g2), n = 0;
      if (o.kind === 'p') { who.slice(1).forEach(function (k) { N[k] = { id: k, x: X(q.at[k][0]), y: Y(q.at[k][1]), cls: 'sub ab pw', pt: 1, from: o.t }; }); if (!jog) { x0 += 12; x1 += 12; } }
      var head = o.root ? [[x0, y0]] : jog ? [[x0, y0], [x0, y0 + 52], [x1, y0 + 52], [x1, y1]] : [[x0, y0], [x1, y1]];
      function add(p) { var d = rp(p, 16); if (o.kind === 'p') pass('p' + n + ':' + o.t, d, who); else L[o.t + (n ? '~' + n : '')] = { d: d, c: col(o.t), who: who }; n++; }
      function ends(got, x, y, h) { var v = Object.keys(got).map(function (k) { return X(got[k]); }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v); if (v.length && hi > x) add(h.concat([[hi, y]])); if (v.length && lo < x) add(h.concat([[lo, y]])); }
      ends(o.got, x1, y1, head);
      if (o.got2) ends(o.got2, X(o.g), Y(o.r2), head.concat([[X(o.g), y1], [X(o.g), Y(o.r2)]]));
      [[o.got, y1], [o.got2 || {}, Y(o.r2)]].forEach(function (z) { var ks = Object.keys(z[0]).sort(function (a, b) { return z[0][a] - z[0][b]; }); ks.forEach(function (k, j) { var b = ks[j - 1]; if (j && isPt(b, k) && z[0][k] - z[0][b] === 2) pass(b + ':' + k, 'M' + X(z[0][b]) + ',' + z[1] + 'L' + X(z[0][k]) + ',' + z[1], [b, k], 16); }); });
    });
    var e = function (c) { return X(q.c0[c] * 2) - 72; }, xr = X(q.c0[4] * 2 - 2) + 72, yb = Y(Object.keys(q.mp).filter(function (r) { return q.mp[r] === q.up; })[0]) - 92, H = yb + 92 + (q.rows - q.up - 1) * DY + 96;
    var w1 = xr + 22, cnt = {}; ZK.forEach(function (z) { cnt[z] = Object.keys(N).filter(function (k) { return zs(k).indexOf(z) >= 0; }).length; });
    WH = { N: N, L: L, w: w1, W: Math.max(W0, w1), H: H, phone: phone, n: G.big.length, m: Object.keys(N).length, cnt: cnt, pk: PK,
      big: [{ k: 'ETH', x: e(1) + 26, y: yb - 34 }, { k: 'EPFL', x: xr - 22, y: yb - 34, a: 'end' }, { k: 'USI', x: 30, y: H - 84 }],
      Z: [{ k: 'ETH', x: e(1), y: 12, w: e(3) - e(1), h: H - 56 }, { k: 'EPFL', x: e(2), y: 26, w: xr - e(2), h: H - 56 }, { k: 'USI', x: 8, y: yb, w: xr + 6, h: H - 12 - yb }], out: { x: 8, y: 12, w: e(1) - 16, h: yb - 20 } };
    return WH;
  }

  var NS = 'http://www.w3.org/2000/svg', map, svg = document.createElementNS(NS, 'svg'), gL = document.createElementNS(NS, 'g'), gT = document.createElementNS(NS, 'g'), gC = document.createElementNS(NS, 'g');
  svg.setAttribute('aria-hidden', 'true'); var gZ = document.createElementNS(NS, 'g'); gZ.setAttribute('class', 'gz'); svg.append(gZ, gC, gL, gT);
  var zl = document.createElement('div'); zl.className = 'ln-zl'; var zone = null;
  function zones(o) {
    gZ.textContent = ''; zl.innerHTML = ''; if (!o.Z) return;
    var el = function (n, at, p) { var q = document.createElementNS(NS, n); Object.keys(at).forEach(function (k) { q.setAttribute(k, at[k]); }); (p || gZ).append(q); return q; };
    var oct = function (r, c) { var x = r.x, y = r.y, X = x + r.w, Y = y + r.h; return 'M' + [[x + c, y], [X - c, y], [X, y + c], [X, Y - c], [X - c, Y], [x + c, Y], [x, Y - c], [x, y + c]].join('L') + 'Z'; };
    o.Z.forEach(function (z) { el('path', { d: oct(z, 34), 'class': 'zf-' + z.k }); });
    o.Z.forEach(function (z) { el('path', { d: oct(z, 34), 'class': 'zo', stroke: ZC[z.k] }); });
    o.big.forEach(function (g) { el('text', { x: g.x, y: g.y, 'class': 'zt', fill: ZC[g.k], 'text-anchor': g.a || 'start' }).textContent = g.k; });
    o.pk.forEach(function (p) { el('rect', { x: p[0], y: p[1], width: p[2], height: p[3], rx: 14, 'class': 'pk' }); });
    zl.innerHTML = o.Z.map(function (z) { return '<div class="zb zb-' + z.k + '" style="left:' + z.x + 'px;top:' + z.y + 'px;width:' + z.w + 'px;height:' + z.h + 'px"><b style="background:' + ZC[z.k] + '">' + ZL[z.k] + '</b></div>'; }).join('') + '<div class="zb zb-out" style="left:' + o.out.x + 'px;top:' + o.out.y + 'px;width:' + o.out.w + 'px;height:' + o.out.h + 'px"><b>Outside the three schools</b></div>';
  }
  function dim() { map.classList.toggle('zf', !!zone && focus === '*'); Object.keys(nodes).forEach(function (k) { nodes[k].el.classList.toggle('zin', !!P[k] && !!zone && zs(k).indexOf(zone) >= 0); }); }
  function home(f) { var s = $('scroll'), z = f === '*' && cur.Z && cur.Z.filter(function (q) { return q.k === (zone || 'ETH'); })[0]; s.scrollTo({ left: z ? Math.max(0, z.x - 10) * K : 0, top: z && zone === 'USI' ? Math.max(0, z.y - 10) * K : 0, behavior: still || !zone ? 'auto' : 'smooth' }); }
  var cur = { N: {}, L: {} }, focus, nodes = {}, lines = {}, job = 0;
  var mq = matchMedia('(prefers-reduced-motion: reduce)'), still = mq.matches;

  function inner(o) {
    if (o.msg) return '<div class="msg">' + o.msg + '</div>';
    if (o.sch) { var v = []; SC[focus][o.sch].forEach(function (e) { var t = act(e); if (v.indexOf(t) < 0) v.push(t); }); return '<div class="sch' + (o.sch.length > 5 ? ' long' : '') + '" style="border-color:' + o.c + ';max-width:' + Math.max(64, o.w) + 'px"><b>' + esc(o.sch) + '</b><span>' + v.join('<br>') + '</span></div>'; }
    var p = P[o.id], h = '';
    if (o.plate) return '<button type="button" class="plate' + (o.short ? ' short' : '') + '" data-p="' + o.id + '" style="background:' + col(o.id) + '"><b>' + esc(o.short ? sur(o.id) : p.name) + '</b>' + (p.name_ko ? '<span>' + esc(p.name_ko) + (o.isP ? ' · 파트너' : '') + '</span>' : '') + (zs(o.id).length ? '<i class="zs" style="background:' + ring(o.id) + '"></i>' : '') + '</button>';
    h = '<span class="cap" data-p="' + o.id + '" style="--z:' + ring(o.id) + '">' + (o.t || []).map(function (t) { return '<i class="m-' + mark(t, o.id) + '"></i>'; }).join('') + '</span>';
    var n = dns(o.id).length;
    if (/^sub/.test(o.cls || '')) { var s = sur(o.id); return h + '<button type="button" class="lab" data-p="' + o.id + '"><b>' + esc(p.name.slice(0, p.name.length - s.length).trim()) + '<br>' + esc(s) + '</b></button>' + (o.tags ? '<button type="button" class="xt" data-p="' + o.tags[0] + '" aria-label="' + esc(P[o.tags[0]].name) + ' 선으로 갈아타기" style="color:' + col(o.tags[0]) + ';top:16px;right:7px;text-align:right">' + esc(sur(o.tags[0])) + (o.tags.length > 1 ? ' +' + (o.tags.length - 1) : '') + '</button>' : ''); }
    h += '<button type="button" class="lab" data-p="' + o.id + '"><b>' + esc(p.name) + '</b><span>' + esc(p.name_ko || '') + (o.isP ? ' · 파트너' : '') + (zs(o.id).length ? ' <u>' + zt(o.id) + '</u>' : '') + (n && !o.open ? ' <em style="color:' + col(o.id) + '">제자 ' + n + '명 ›</em>' : '') + '</span></button>';
    (o.x2 || []).forEach(function (q) { h += '<button type="button" class="xt" data-p="' + q.t + '" aria-label="' + esc(P[q.t].name) + ' 선으로 갈아타기" style="color:' + col(q.t) + ';top:' + (q.dy - 14) + 'px;' + (q.dx < 0 ? 'right:' + (-q.dx) + 'px;text-align:right' : 'left:' + q.dx + 'px;text-align:left') + '">' + esc(sur(q.t)) + '</button>'; });
    return h;
  }
  function place(el, x, y) { el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
  function pts(el) { var l = el.getTotalLength(), a = []; for (var i = 0; i <= 90; i++) { var q = el.getPointAtLength(l * i / 90); a.push([q.x, q.y]); } return a; }

  function draw(f, instant) {
    var next = layout(f), old = cur, t0 = performance.now(), me = ++job, mv = [], ln = [], anchor = f && nodes[f] ? { x: nodes[f].x, y: nodes[f].y } : null;
    if (still) instant = true;
    if (f !== '*') zone = null; focus = f; cur = next; zones(next); map.classList.toggle('all', f === '*');
    map.style.width = next.W + 'px'; map.style.height = next.H + 'px'; svg.setAttribute('width', next.W); svg.setAttribute('height', next.H);
    Object.keys(nodes).forEach(function (id) { if (!next.N[id]) { var e = nodes[id].el; delete nodes[id]; e.style.opacity = 0; e.inert = true; setTimeout(function () { e.remove(); }, instant ? 0 : 240); } });
    var i = 0;
    Object.keys(next.N).forEach(function (id) {
      var o = next.N[id], h = nodes[id], src = h || (o.from && old.N[o.from]) || null, isNew = !h;
      if (!h) { h = nodes[id] = { el: document.createElement('div') }; map.append(h.el); src = src || anchor; }
      else map.append(h.el);
      h.el.className = 'st ' + (o.cls || o.side || '') + (o.focus ? ' focus' : '') + (o.up ? ' up' : '') + (o.t && o.t.length > 1 ? ' cap2' : ''); h.el.dataset.id = id; h.el.innerHTML = inner(o);
      var a = isNew ? [o.x, o.y] : [h.x, h.y];
      if (isNew && !instant) { if (f === '*') i = Math.min(i, 8); h.el.style.opacity = 0; var dl = 380 + (o.cls === 'sub' ? 420 : 0) + (i++) * 45; setTimeout(function () { h.el.style.opacity = ''; }, Math.min(dl, 1300)); }
      mv.push([h, a, [o.x, o.y]]);
    });
    Object.keys(lines).forEach(function (k) { if (!next.L[k]) { var e = lines[k].el; delete lines[k]; e.style.opacity = 0; setTimeout(function () { e.remove(); }, instant ? 0 : 240); } });
    Object.keys(next.L).forEach(function (k) {
      var o = next.L[k], h = lines[k], from = null;
      if (h) from = pts(h.el); else { h = lines[k] = { el: document.createElementNS(NS, 'path') }; gL.append(h.el); }
      h.o = o; h.el.setAttribute('class', (o.cs ? 'ln cs' : 'ln') + (o.br ? ' br' : '')); h.el.setAttribute('stroke', o.c); h.el.removeAttribute('stroke-dasharray'); h.el.setAttribute('d', o.d); h.el.style.strokeWidth = o.cs ? o.cs + 'px' : '';
      h.len = h.el.getTotalLength(); ln.push([h, from, from && pts(h.el)]);
      if (o.cs) gC.append(h.el); else if (o.br) gL.append(h.el); else gL.prepend(h.el);
    });
    function step(now) {
      if (me !== job) return;
      var t = instant ? 1 : Math.min((now - t0) / 1300, 1), a = Math.min(t / .5, 1), e = a < .5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2;
      mv.forEach(function (m) { m[0].x = m[1][0] + (m[2][0] - m[1][0]) * e; m[0].y = m[1][1] + (m[2][1] - m[1][1]) * e; place(m[0].el, m[0].x, m[0].y); });
      ln.forEach(function (m) {
        var h = m[0];
        if (m[1]) h.el.setAttribute('d', a < 1 ? 'M' + m[1].map(function (p, i) { return [(p[0] + (m[2][i][0] - p[0]) * e).toFixed(1), (p[1] + (m[2][i][1] - p[1]) * e).toFixed(1)]; }).join('L') : h.o.d);
        else { var s = h.o.br || h.o.cs ? .55 : .25, q = Math.max(0, Math.min((t - s) / (1 - s), 1)); q = 1 - Math.pow(1 - q, 2); if (q < 1) { h.el.setAttribute('stroke-dasharray', (h.len * q) + ' ' + (h.len + 20)); h.el.style.visibility = q ? '' : 'hidden'; } else { h.el.removeAttribute('stroke-dasharray'); h.el.style.visibility = ''; } }
      });
      if (t < 1) requestAnimationFrame(step); else trains();
    }
    gT.textContent = ''; cars = []; map.classList.remove('hov');
    step(t0); card(); chips(); dim(); $('scroll').classList.toggle('pan', f === '*'); root.querySelectorAll('[data-k]').forEach(function (b) { b.hidden = f !== '*'; });
  }

  var cars = [];
  function trains() {
    gT.textContent = ''; cars = []; if (still) return;
    Object.keys(lines).forEach(function (k) { var h = lines[k]; if (h.o.still) return; var n = Math.max(1, Math.round(h.len / 260));
      for (var i = 0; i < n; i++) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', h.o.br ? 1.8 : 2.8); c.setAttribute('fill', '#FFFDF6'); gT.append(c); cars.push({ c: c, h: h, o: i / n }); } });
  }
  function tick(now) { if (!still && !document.hidden && shown()) cars.forEach(function (r) { var u = ((now || 0) / 1000 * 60 / r.h.len + r.o) % 1, q = r.h.el.getPointAtLength(u * r.h.len); r.c.setAttribute('cx', q.x); r.c.setAttribute('cy', q.y); }); requestAnimationFrame(tick); }

  function per(e) { var a = e.from && String(e.from).slice(0, 4), b = e.to && String(e.to).slice(0, 4); return a && b ? (a === b ? a + '년' : a + '–' + b + '년') : a ? a + '년부터' : b ? b + '년' : '연도 확인 안 됨'; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (x) { return '출처'; } }
  var LG = '<div class="lg">' + [['ETH'], ['EPFL'], ['USI'], ['ETH', 'EPFL']].map(function (a) { return '<span><i class="zk" style="--z:linear-gradient(90deg,' + ZC[a[0]] + ' 50%,' + ZC[a[1] || a[0]] + ' 50%)"></i>' + (a[1] ? '두 학교' : ZN[a[0]]) + '</span>'; }).join('') + '<span><i class="zk" style="--z:linear-gradient(#8B8168,#8B8168)"></i>세 학교 기록 없음</span></div><div class="lg">' + [['as', '조교'], ['di', '졸업설계 지도'], ['ph', '박사 과정 지도'], ['le', '배움']].map(function (m) { return '<span><span class="cap"><i class="m-' + m[0] + '"></i></span>' + m[1] + '</span>'; }).join('') + '<span><svg width="30" height="12"><path d="M0 2.5H30M0 9.5H30" stroke="#171512" stroke-width="2.5"/></svg>파트너</span></div><p>선 하나가 선생 한 명입니다. 선의 색은 선생을 나누고, 역 테두리의 색은 학교를 나눕니다. 역은 배운 사람이고, 점은 선생에서 제자 쪽으로 흐릅니다. 관계가 둘 이상이면 역에는 하나만 표시하고 여기에 모두 적습니다.</p><p>한 사람 화면의 역은 아는 연도 순서이고, 연도를 모르는 사람은 뒤에 두었습니다. 전체 노선도의 역은 학교 구역에 맞춰 놓아 연도 순서가 아닙니다. 역 사이의 거리에는 뜻이 없습니다.</p>';
  function card() {
    var c = $('card'), h = '', b = function (t) { return '<button type="button" class="btn ln-more" aria-expanded="false">' + t + '</button>'; }; c.classList.remove('open'); c.scrollTop = 0;
    if (focus === '*') { h = b('읽는 법') + (zone ? '<h2>' + ZN[zone] + ' 기록이 있는 ' + cur.cnt[zone] + '명</h2><p>한 번 더 누르면 모두 보입니다.</p>' : '<h2>전체 노선도</h2><p>밀어서 움직이고, 역을 누르면 그 사람으로 갑니다.</p>') + '<div class="more"><p>바탕의 구역은 학교입니다. 그 학교에서 공부하거나 가르치거나 일한 기록이 있으면 구역 안에 놓았습니다. 그 학교 출신이라는 뜻은 아닙니다. 구역이 겹친 곳에는 두 학교 이상의 기록이 있는 사람이 있습니다. 점선 칸에 든 파트너는 세 학교 기록이 없는 사람입니다.</p><p>서로 이어진 가장 큰 무리 ' + cur.n + '명 가운데 ' + cur.m + '명을 역으로 그렸습니다. 나머지 ' + (cur.n - cur.m) + '명은 다른 사람의 역에 짧은 선으로만 나옵니다. 이 무리와 이어지지 않은 사람은 검색으로 찾을 수 있습니다.</p><p>선생이 여럿이면 제자가 가장 많은 선생의 선에 놓고, 나머지 선생은 짧은 선으로 표시했습니다. 멀리 떨어진 파트너는 잇지 않았습니다.</p>' + LG + '</div>'; }
    else if (!focus) h = b('읽는 법') + '<h2>로시 선과 슈네블리 선</h2><p>두 사람 모두와 이어진 환승역은 ' + dns(A).filter(function (k) { return DN[B][k]; }).length + '곳입니다.</p><div class="more">' + LG + '</div>';
    else { var p = P[focus], T = ups(focus), S = dns(focus), Q = pts2(focus), by = Q.filter(function (k) { return PT[focus][k].some(function (e) { return e.office; }); }), ot = Object.keys(OT[focus] || {}).length;
      h = '<button type="button" class="btn ln-more ln-info">자세히</button><h2>' + esc(p.name) + '</h2><p>' + (p.name_ko ? esc(p.name_ko) + ' · ' : '') + '선생 ' + T.length + '명 · 제자 ' + S.length + '명' + (Q.length ? ' · 파트너 ' + Q.length + '명' : '') + '</p>' + (by.length ? '<p class="note">' + by.map(function (k) { return esc(sur(k)); }).join(', ') + ': 같은 사무소의 설립자·파트너라는 각자의 기록으로 이었습니다.</p>' : '') + (ot ? '<p class="note">공동 저술 등 그 밖의 관계 ' + ot + '명은 선으로 그리지 않고 인물 정보에 적었습니다.</p>' : ''); }
    c.innerHTML = h;
  }

  var TOP = Object.keys(DN).filter(function (k) { return dns(k).length > 2 && k !== A && k !== B; }).sort(function (a, b) { return dns(b).length - dns(a).length || (a < b ? -1 : 1); });
  function chips() {
    var n = $('pick'), b = function (id, t, c) { return '<button type="button" data-go="' + id + '"' + ((focus || '') === id ? ' aria-current="true"' : '') + '>' + (c ? '<i style="background:' + c + '"></i>' : '') + t + '</button>'; };
    if (!n.firstChild) n.innerHTML = b('*', 'All lines') + ZK.map(function (z) { return '<button type="button" class="z" data-z="' + z + '" aria-pressed="false" aria-label="' + ZN[z] + ' 기록이 있는 사람만 진하게"><i style="background:' + ZC[z] + '"></i>' + ZN[z] + '</button>'; }).join('') + b('', 'Rossi + Schnebli') + [A, B].concat(TOP).map(function (k) { return b(k, esc(sur(k)) + ' ' + dns(k).length, col(k)); }).join('') + '<button type="button" class="old" title="공동 저술·해석 관계와 경향 고리까지 모두 그린 그림">All relations</button>';
    n.querySelectorAll('[data-z]').forEach(function (x) { x.hidden = focus !== '*'; x.setAttribute('aria-pressed', x.dataset.z === zone); });
    n.querySelectorAll('[data-go]').forEach(function (x) { var on = x.dataset.go === (focus || ''); if (on) { x.setAttribute('aria-current', 'true'); n.scrollTo({ left: x.offsetLeft - n.offsetLeft - 12, behavior: still ? 'auto' : 'smooth' }); } else x.removeAttribute('aria-current'); });
  }

  function want() { var st = AP.state, id = st.sel && st.sel.kind === 'person' && P[st.sel.id] ? st.sel.id : st.nc; return id === 'pair' ? null : P[id] ? id : '*'; }
  function shown() { var st = AP.state; return st.view === 'net' && !st.page && !st.nf; }
  function go(id) { AP.setNet(id === '*' ? '' : id || 'pair'); }
  function sync() { var f = want(); if (f !== focus) { setK(1); draw(f); home(f); } }

  var K = 1;
  function setK(k, cx, cy) { var s = $('scroll'), lo = Math.min(1, s.clientWidth / (cur.W || 1), s.clientHeight / (cur.H || 1)), x, y; k = Math.max(lo, Math.min(1.8, k)); if (cx === undefined) { cx = s.clientWidth / 2; cy = s.clientHeight / 2; } x = (s.scrollLeft + cx) / K; y = (s.scrollTop + cy) / K; K = k; map.style.zoom = k; map.style.setProperty('--k', Math.max(k, .45)); s.scrollLeft = x * k - cx; s.scrollTop = y * k - cy; }
  function events() {
  root.addEventListener('click', function (e) {
    if (e.target.closest('.old')) { AP.setEgo(focus && focus !== '*' ? focus : '', true); return; }
    var zb = e.target.closest('[data-k]'); if (zb) { setK(zb.dataset.k === '0' ? 0 : K * +zb.dataset.k); return; }
    if (e.target.closest('.ln-info')) { AP.select('person', focus); return; }
    var z = e.target.closest('[data-z]'); if (z) { zone = zone === z.dataset.z ? null : z.dataset.z; dim(); card(); root.querySelectorAll('[data-z]').forEach(function (x) { x.setAttribute('aria-pressed', x.dataset.z === zone); }); if (zone) home('*'); return; }
    var g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go || null); return; }
    var b = e.target.closest('[data-p]'); if (b) { var id = b.dataset.p, inMap = map.contains(b); go(id); if (inMap && nodes[id]) { var q = nodes[id].el.querySelector('button'); if (q) q.focus({ preventScroll: true }); } return; }
    if (e.target.closest('.ln-more')) { var o = $('card').classList.toggle('open'); $('more').textContent = o ? '접기' : '읽는 법'; $('more').setAttribute('aria-expanded', o); }
  });
  function lab() { $('stop').innerHTML = '<span class="pc">움직임&nbsp;</span>' + (still ? '켜기' : '멈춤'); $('stop').setAttribute('aria-pressed', still); }
  $('stop').onclick = function () { still = !still; lab(); trains(); };
  if (matchMedia('(hover:hover)').matches) {
    map.addEventListener('pointerover', function (e) { var s = e.target.closest('.st'); if (!s || !s.dataset.id) return; var id = s.dataset.id, on = {}; on[id] = 1;
      Object.keys(lines).forEach(function (k) { var w = lines[k].o.who, hit = w[0] === id || w.indexOf(id) >= 0; lines[k].el.classList.toggle('on', hit); if (hit) { if (w[0] === id) w.forEach(function (x) { on[x] = 1; }); else on[w[0]] = 1; } });
      Object.keys(nodes).forEach(function (k) { nodes[k].el.classList.toggle('on', !!on[k]); }); map.classList.add('hov'); });
    map.addEventListener('pointerout', function (e) { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.st')) map.classList.remove('hov'); });
  }
  (function () { var s = $('scroll'), d = null, moved = false;
    s.addEventListener('pointerdown', function (e) { moved = false; if (focus === '*' && e.pointerType === 'mouse' && e.button === 0) d = [e.clientX, e.clientY, s.scrollLeft, s.scrollTop]; });
    addEventListener('pointermove', function (e) { if (!d) return; var x = e.clientX - d[0], y = e.clientY - d[1]; if (!moved && Math.hypot(x, y) < 5) return; moved = true; s.classList.add('drag'); s.scrollLeft = d[2] - x; s.scrollTop = d[3] - y; });
    addEventListener('pointerup', function () { d = null; s.classList.remove('drag'); });
    s.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true); })();
  var rt, lw = 0; new ResizeObserver(function () { var w = $('scroll').clientWidth; if (w === lw) return; var f0 = !lw; lw = w; clearTimeout(rt); if (!f0) rt = setTimeout(function () { draw(focus, true); }, 120); }).observe($('scroll'));

    var pz = null, mid = function (e) { var r = s0.getBoundingClientRect(), a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top }; }, s0 = $('scroll');
    s0.addEventListener('touchstart', function (e) { pz = focus === '*' && e.touches.length === 2 ? { m: mid(e), k: K } : null; }, { passive: true });
    s0.addEventListener('touchmove', function (e) { if (!pz || e.touches.length !== 2) return; e.preventDefault(); var m = mid(e); s0.scrollLeft -= m.x - (pz.x === undefined ? pz.m.x : pz.x); s0.scrollTop -= m.y - (pz.y === undefined ? pz.m.y : pz.y); pz.x = m.x; pz.y = m.y; setK(pz.k * m.d / pz.m.d, m.x, m.y); }, { passive: false });
    s0.addEventListener('touchend', function () { pz = null; });
    s0.addEventListener('wheel', function (e) { if (focus !== '*' || !e.ctrlKey) return; e.preventDefault(); var r = s0.getBoundingClientRect(); setK(K * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    lab();
  }

  AP.registerView('net', {
    mount: function (el) {
      el.innerHTML = '<div class="lnv"><div class="ln-top"><nav class="ln-pick" aria-label="노선 고르기"></nav><div class="ln-tools"><button type="button" class="pc" data-k="1.25" aria-label="확대">＋</button><button type="button" class="pc" data-k="0.8" aria-label="축소">－</button><button type="button" class="pc" data-k="0">한눈에</button><button type="button" class="ln-stop" aria-pressed="false"></button></div></div><div class="ln-scroll" tabindex="-1"><div class="ln-map"></div></div><div class="ln-card" role="status"></div></div>';
      root = el.firstChild; oldEl = el; map = $('map'); map.append(svg, zl); map.classList.add('sty1'); events(); tick(0);
    },
    update: function (st, ch) {
      var el = oldEl; root.hidden = !!st.nf;
      if (st.nf) { var box = el.querySelector('.net-old'); if (!box) { box = document.createElement('div'); box.className = 'net-old'; el.append(box); old.mount(box); var bk = document.createElement('button'); bk.type = 'button'; bk.className = 'net-btn net-tolines'; bk.textContent = '← 노선도'; bk.onclick = function () { AP.setNet(st.sel && st.sel.kind === 'person' ? st.sel.id : st.nc); }; box.querySelector('.net-bar').prepend(bk); } box.hidden = false; old.update(st, ch); return; }
      var b = el.querySelector('.net-old'); if (b) b.hidden = true;
      if (focus === undefined || !$('pick').firstChild) { focus = undefined; draw(want()); home(focus); } else sync();
    },
    legend: function () { return AP.state.nf ? old.legend() : '<div class="ln-legend" style="grid-column:1/-1;display:block">선 하나가 선생 한 명입니다. 선의 색은 선생을, 역 테두리의 색은 학교를 나눕니다(ETH 남색, EPFL 황토색, USI 초록, 회색은 세 학교 기록 없음). 역 안의 표시는 관계입니다: 점 = 조교, 네모 = 졸업설계 지도, 마름모 = 박사 과정 지도, 고리 = 배움. 검은 이중선은 파트너입니다. 점은 선생에서 제자 쪽으로 흐르고, 역 사이의 거리에는 뜻이 없습니다. 공동 저술·친족·해석 관계와 경향 고리는 위쪽 줄 끝의 “All relations” 그림에 있습니다.</div>'; }
  });
})();
