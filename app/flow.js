
(function () {
  'use strict';
  var A = window.AAOS, M = A.model, C = A.codes, U = A.util, P = C.palette;
  var Y0 = 1950, Y1 = 2027, mL = 108, mR = 26, HH = 120, EVY = 50, STRIP_Y = 81, STRIP_H = 10, STRIP_GAP = 2;
  var wrap, headSvg, svg, unplacedEl, curEl, L = null, lastKey = '';
  var collapsed = {};
  var scrollTo = null;
  try { var cm = /[#&?]cb=([^&]+)/.exec(location.hash); if (cm) decodeURIComponent(cm[1]).split(',').forEach(function (k) { collapsed[k] = true; }); } catch (e) {}
  try { var fm = /[#&?]fs=([^&]+)/.exec(location.hash); if (fm) scrollTo = decodeURIComponent(fm[1]); } catch (e) {}
  var DV = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
  var expanded = {};
  try { var xm = /[#&?]x=([^&]+)/.exec(location.hash); if (xm) decodeURIComponent(xm[1]).split(',').forEach(function (k) { expanded[k] = true; }); } catch (e) {}
  var cvs = document.createElement('canvas').getContext('2d');
  var esc = U.esc;
  var GEN = { assistant_of: 1, diploma_under: 1, phd_under: 1, studied_with: 1, studied_at: 1, partner_of: 1, coauthored_with: 1 };
  var STRONG_OP = { A: 1, B: .85, C: .65 }, FAINT_OP = { A: .30, B: .21, C: .13 };

  function textW(str, size, ko) {
    cvs.font = ko ? size + "px Pretendard, 'Malgun Gothic', sans-serif" : '600 ' + size + "px Oswald, 'Barlow Condensed', 'Arial Narrow', sans-serif";
    return cvs.measureText(str).width + (ko ? 0 : str.length * size * .02);
  }
  function wrapText(str, maxW, size) {
    var lines = [], cur = '';
    String(str).split(/(\s+)/).forEach(function (tok) {
      if (!tok) return;
      if (textW(cur + tok, size, true) <= maxW || !cur.trim()) { cur += tok; }
      else { lines.push(cur.trim()); cur = tok.trim() ? tok : ''; }
      while (textW(cur, size, true) > maxW && cur.length > 4) {
        var k = cur.length - 1; while (k > 1 && textW(cur.slice(0, k), size, true) > maxW) k--;
        lines.push(cur.slice(0, k)); cur = cur.slice(k);
      }
    });
    if (cur.trim()) lines.push(cur.trim());
    return lines;
  }
  var CUR_MK = 30;
  var schoolOrg = {};
  M.nodes.forEach(function (n) { if (n.kind === 'org' && n.org_kind === 'school' && n.schools && n.schools.length === 1 && !n.parent) schoolOrg[n.schools[0]] = n.id; });

  function buildItems() {
    var items = [];
    M.people.forEach(function (p) {
      if (A.isListOnly(p.id)) return;
      if (A.isPreAxis(p.id)) return;
      var tn = M.tenures(p.id), curSc = p.current && M.orgById[p.current.org] && M.orgById[p.current.org].schools[0];
      Object.keys(tn).forEach(function (sc) {
        if (!A.passSchool(sc)) return;

        var offs = tn[sc].filter(function (s) { return s.type !== 'founded' && !A.isObs(s.edge) && s.a != null && s.b != null; });
        var segs = tn[sc].filter(function (s) {
          if (s.type === 'founded') return false;
          if (!((s.a != null || s.b != null) && A.passConf(s.conf))) return false;
          if (A.isObs(s.edge) && s.a != null) {
            var ob = s.b != null ? s.b : s.a;
            if (offs.some(function (f) { return f.org === s.org && s.a >= f.a - 0.01 && ob <= f.b + 0.01; })) return false;
          }
          return true;
        });
        if (!segs.length) return;
        var lo = Infinity, hi = -Infinity;
        segs = segs.map(function (s) {
          var o = { a: s.a, b: s.b, ab: s.from_basis, bb: s.to_basis, conf: s.conf, type: s.type, role: (s.edge && s.edge.role) || null, fy: s.edge ? U.yearInt(s.edge.from) : null, ty: s.edge ? U.yearInt(s.edge.to) : null, apx: !!(s.edge && s.edge.date_precision === 'approx'), emer: !!(s.edge && /\bemerit(us|a|i)\b/i.test([s.edge.role_as_stated, s.edge.title, s.edge.quote, s.edge.role].join(" "))), obs: !!(s.edge && (A.isObs(s.edge) || (s.edge.from && s.edge.from === s.edge.to))) };
          o.da = s.a != null ? s.a : s.b - 4;
          o.db = s.b != null ? s.b : Math.min(s.a + 6, Y1);
          if (s.b == null && s.a != null && p.current && sc === curSc) o.db = 2026.95;
          o.point = s.a != null && s.b != null && Math.abs(s.b - s.a) < 0.02;
          o.da = Math.max(o.da, Y0 - 1); o.db = Math.min(o.db, Y1);
          lo = Math.min(lo, o.da); hi = Math.max(hi, o.db);
          return o;
        });
        var ns = C.flowSize(p.id);
        items.push({ pid: p.id, school: sc, segs: segs, lo: lo, hi: hi, size: ns.px, tier: ns.tier, cnt: ns.count, text: p.name.toUpperCase(), cur: !!(p.current && sc === curSc) });
      });
    });
    return items;
  }

  A.flowBars = function () { return buildItems().map(function (it) { return { pid: it.pid, school: it.school, spans: spansOf(it).spans.map(function (m) { return { s: m.noStart ? m.s - 1 : m.s, e: hiOf(m), from: m.s, to: m.e, noStart: m.noStart, open: !!m.open, cap: m.cap || null }; }) }; }).filter(function (b) { return b.spans.length; }); };

  function layout(W, items, concepts, showTags) {
    var xs = function (y) { return mL + (y - Y0) / (Y1 - Y0) * (W - mL - mR); };
    var pad = 3;
    var slotOff = function (k) { return (k % 2 === 1) ? -((k + 1) / 2) : k / 2; };
    var byPid = {};
    items.forEach(function (it) {
      it.tw = textW(it.text, it.size); it.ext = it.tw + (it.cur ? CUR_MK : 0);
      var ay = it.lo;

      it.inC = null;
      concepts.forEach(function (cc) {
        if (it.inC || !cc.info.members[it.pid]) return;
        if (it.lo < cc.info.range.b && it.hi > cc.info.range.a) { it.inC = cc.c.id; ay = Math.max(it.lo, cc.info.range.a); }
      });
      it.x0 = Math.max(mL + 6, Math.min(xs(ay), W - 8 - it.ext));
      it.xb0 = xs(it.lo); it.xb1 = xs(it.hi);
      it.l = Math.min(it.x0, it.xb0); it.r = Math.max(it.xb1, it.x0 + it.ext) + 4;
      (byPid[it.pid] = byPid[it.pid] || []).push(it);
    });
    var bands = [], cursor = 0, top0 = 0;

    var tags = [], PH = 26;
    function tagLines(cc, inner) {
      var lines = [], info = cc.info, r = info.range, kinds = {}; info.parts.forEach(function (p) { kinds[p.kind] = 1; });
      var kk = { event: '사건', relation: '참여·기획 관계', text: '정의 텍스트', period: '정의 기간' };
      lines.push({ t: wrapText('범위 ' + r.from + '–' + r.to + ' · 근거(사실): ' + Object.keys(kinds).map(function (k) { return kk[k]; }).join(' · '), inner, 11.5), cls: 'm' });
      lines.push({ t: ['누가 묶었나 (해석, 귀속 문자열 그대로)'], cls: 'h' });
      info.who.forEach(function (w) {
        var names = w.persons.map(function (p) { return M.byId[p] ? M.byId[p].name : p; }).join(', ');
        lines.push({ t: wrapText(w.text + ' · ' + (C.attrKo[w.attribution] || w.attribution || '') + ' → ' + names, inner, 11.5), cls: 'b' });
      });
      return lines;
    }
    if (showTags && concepts.length) {
      var prevEnd = mL;
      concepts.slice().sort(function (a, b) { return a.info.range.a - b.info.range.a; }).forEach(function (cc) {
        var st = C.conceptStyle(cc.c.id), nm = cc.c.name.toUpperCase();
        var pw = 46 + textW(nm, 16.5) + 8 + textW((cc.c.name_ko || '') + ' · 해석 층', 11.5, true) + 26;
        var x = Math.max(prevEnd, Math.min(xs(cc.info.range.a), W - mR - pw));
        var t = { cc: cc, st: st, x: x, w: pw, h: PH, open: !!expanded[cc.c.id] };
        prevEnd = x + pw + 10;
        if (t.open) {
          var ow = Math.min(450, W - mL - mR), inner = ow - 22, lines = tagLines(cc, inner), nl = 0; lines.forEach(function (l) { nl += l.t.length; });
          t.ox = Math.max(mL, Math.min(x, W - mR - ow)); t.ow = ow; t.lines = lines; t.oh = 30 + nl * 14.2 + lines.length * 2 + 6;
        }
        tags.push(t);
      });
    }
    var axisH = HH, evY = EVY;
    var tagTop = HH + 8, tagH = tags.length ? PH : 0;
    tags.forEach(function (t) { t.y = tagTop; });
    var barY = tags.length ? tagTop + tagH + 22 : evY + 24;
    cursor = barY + 16;
    var schoolsShown = C.schools.filter(function (c) { return A.passSchool(c); });
    var GAP = 6;
    schoolsShown.forEach(function (school) {
      var its = items.filter(function (i) { return i.school === school; }).sort(function (a, b) { return a.l - b.l || a.r - b.r; });
      if (collapsed[school]) {
        var cy = cursor + 15, xa0 = Math.floor(mL), xb0 = Math.ceil(W - mR);
        bands.push({ school: school, top: cursor, center: cy, height: 30, items: [], all: its, collapsed: true, gaps: [],
          path: 'M' + xa0 + ' ' + (cy - 10) + 'L' + xb0 + ' ' + (cy - 10) + 'L' + xb0 + ' ' + (cy + 10) + 'L' + xa0 + ' ' + (cy + 10) + 'Z' });
        cursor += 40; return;
      }
      var rowEnd = [];
      its.forEach(function (it) {
        var k = 0; while (rowEnd[k] != null && rowEnd[k] + 8 > it.l) k++;
        rowEnd[k] = it.r; it.slot = k; it.off = slotOff(k);
        it.up = it.size * .85 + 1;
      });

      var smax = {}, omin = 0, omax = 0;
      its.forEach(function (it) { smax[it.off] = Math.max(smax[it.off] || 0, it.size); omin = Math.min(omin, it.off); omax = Math.max(omax, it.off); });
      var pos = {}, yy = pad + 3;
      for (var o2 = omin; o2 <= omax; o2++) {
        var sz = smax[o2] || 11.5;
        if (o2 > omin) yy += GAP;
        pos[o2] = yy + sz * .85 + 1; yy = pos[o2] + 11;
      }
      var top = cursor, height = yy + pad + 3, center = top + pos[0];
      its.forEach(function (it) { it.rc = top + pos[it.off]; });
      bands.push({ school: school, top: top, center: center, height: height, items: its, all: its });
      cursor = top + height + 10;
    });
    var total = cursor + 12;

    var xa = Math.floor(mL), xb = Math.ceil(W - mR), nn = xb - xa + 1;
    bands.forEach(function (b) {
      if (b.collapsed) return;
      var up = new Array(nn).fill(null), dn = new Array(nn).fill(null);
      b.items.forEach(function (it) {
        for (var x = Math.floor(it.l); x <= Math.ceil(it.r); x++) {
          var i = x - xa; if (i < 0 || i >= nn) continue;
          var t = it.rc - it.up - pad, d = it.rc + 11 + pad;
          up[i] = up[i] == null ? t : Math.min(up[i], t); dn[i] = dn[i] == null ? d : Math.max(dn[i], d);
        }
      });
      var dil = function (arr, fn, r) { return arr.map(function (_, i) { var v = null; for (var j = Math.max(0, i - r); j <= Math.min(nn - 1, i + r); j++) if (arr[j] != null) v = v == null ? arr[j] : fn(v, arr[j]); return v; }); };
      up = dil(up, Math.min, 22); dn = dil(dn, Math.max, 22);
      var blur = function (arr, r) { return arr.map(function (v, i) { var s = 0, c = 0; for (var j = Math.max(0, i - r); j <= Math.min(nn - 1, i + r); j++) { s += arr[j] == null ? b.center : arr[j]; c++; } return s / c; }); };
      var uu = up.map(function (v) { return v == null ? b.center : v; }), dd = dn.map(function (v) { return v == null ? b.center : v; });
      for (var k = 0; k < 3; k++) { uu = blur(uu, 9); dd = blur(dd, 9); }
      var wob = function (x) { return 1.6 * Math.sin(x / 23 + b.top) + 1.2 * Math.sin(x / 7.3 + 2); };
      b.up = uu.map(function (v, i) { return v + (b.center - v > 1 ? wob(i) : 0); });
      b.dn = dd.map(function (v, i) { return v + (v - b.center > 1 ? wob(i + 40) : 0); });
      b.xa = xa;
      var d = '';
      for (var i = 0; i < nn; i += 2) d += (i ? 'L' : 'M') + (xa + i) + ' ' + b.up[i].toFixed(1);
      for (var j = nn - 1; j >= 0; j -= 2) d += 'L' + (xa + j) + ' ' + b.dn[j].toFixed(1);
      b.path = d + 'Z';
      b.gaps = []; var s = null;
      for (var q = 0; q < nn; q++) { var thin = (b.dn[q] - b.up[q]) < 5; if (thin && s == null) s = q; if ((!thin || q === nn - 1) && s != null) { if (q - s > 6) b.gaps.push([xa + s, xa + q]); s = null; } }
    });
    byPid = {};
    bands.forEach(function (b) { b.items.forEach(function (it) { (byPid[it.pid] = byPid[it.pid] || []).push(it); }); });
    return { W: W, xs: xs, bands: bands, tags: tags, total: total, byPid: byPid, axisH: axisH, evY: evY, barY: barY, concepts: concepts };
  }

  var relMap = {};
  function bez(cv, t) {
    var u = 1 - t, a = cv.a, p1 = cv.p1, p2 = cv.p2, b = cv.b;
    return { x: u * u * u * a.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * b.x, y: u * u * u * a.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * b.y };
  }
  function relChips(cands, selP, W) {
    relMap = {};
    var CH = 18, nameBoxes = [], placed = [], out = '';
    L.bands.forEach(function (b) { b.items.forEach(function (it) { nameBoxes.push({ x0: it.x0 - 4, x1: it.x0 + it.ext + 4, y0: it.rc - it.size * .85 - 3, y1: it.rc + 3 }); }); });
    var hit = function (a, b) { return Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0; };
    var TS = [.5, .42, .58, .34, .66, .26, .74, .18, .82, .12, .88], OFS = [0, 1.1, -1.1, 2.2, -2.2, 3.3, -3.3, 4.4, -4.4];
    cands.forEach(function (c) {
      var lb = A.relLabelShort(c.e, selP), tw = textW(lb.text, 11.5, true) + 14, best = null, bn = 1e9;
      for (var i = 0; i < TS.length; i++) for (var oi = 0; oi < OFS.length; oi++) {
        var pt = bez(c.cv, TS[i]), p2 = bez(c.cv, Math.min(1, TS[i] + .02)), p0b = bez(c.cv, Math.max(0, TS[i] - .02)), tx = p2.x - p0b.x, ty = p2.y - p0b.y, tl = Math.sqrt(tx * tx + ty * ty) || 1, o2 = OFS[oi] * CH;
        var cx2 = pt.x - ty / tl * o2, cy2 = pt.y + tx / tl * o2, r = { x0: cx2 - tw / 2, x1: cx2 + tw / 2, y0: cy2 - CH / 2, y1: cy2 + CH / 2 };
        if (r.x0 < 2 || r.x1 > W - 2 || r.y0 < HH + 2) continue;
        var n = 0; nameBoxes.forEach(function (q) { if (hit(r, q)) n++; }); placed.forEach(function (q) { if (hit(r, { x0: q.x0 - 2, x1: q.x1 + 2, y0: q.y0 - 2, y1: q.y1 + 2 })) n++; });
        var sc = n * 1000 + Math.abs(OFS[oi]) * 14 + Math.abs(TS[i] - .5) * 30;
        if (sc < bn) { bn = sc; best = { r: r }; }
      }
      var lead = null;
      if (!best || bn >= 1000) {
        var pm = bez(c.cv, .5), lb2 = null, ln = 1e9;
        for (var dd = 16; dd <= 220 && !lb2; dd += 10) for (var an = 0; an < 24; an++) {
          var ag = an * Math.PI / 12, gx = pm.x + Math.cos(ag) * (dd + tw / 2 * Math.abs(Math.cos(ag))), gy = pm.y + Math.sin(ag) * dd, r2 = { x0: gx - tw / 2, x1: gx + tw / 2, y0: gy - CH / 2, y1: gy + CH / 2 };
          if (r2.x0 < 2 || r2.x1 > W - 2 || r2.y0 < HH + 2) continue;
          var n2 = 0; nameBoxes.forEach(function (q) { if (hit(r2, q)) n2++; }); placed.forEach(function (q) { if (hit(r2, { x0: q.x0 - 2, x1: q.x1 + 2, y0: q.y0 - 2, y1: q.y1 + 2 })) n2++; });
          if (!n2 && dd < ln) { ln = dd; lb2 = r2; }
        }
        if (lb2) { best = { r: lb2 }; lead = pm; }
      }
      if (!best) { var p0 = bez(c.cv, .5), x0 = Math.max(2, Math.min(W - 2 - tw, p0.x - tw / 2)), y0 = Math.max(HH + 2, p0.y - CH / 2); best = { r: { x0: x0, x1: x0 + tw, y0: y0, y1: y0 + CH } }; }
      placed.push(best.r);
      var key = c.e._k || (c.e._k = c.e.source_id + '|' + c.e.type + '|' + c.e.target + '|' + c.e.from); relMap[key] = c.e;
      var interp = C.isInterp ? C.isInterp(c.e) : c.e.type === 'associated_with';
      out += (lead ? '<line class="flow-rel-lead" x1="' + lead.x.toFixed(1) + '" y1="' + lead.y.toFixed(1) + '" x2="' + Math.max(best.r.x0, Math.min(best.r.x1, lead.x)).toFixed(1) + '" y2="' + Math.max(best.r.y0, Math.min(best.r.y1, lead.y)).toFixed(1) + '" stroke="' + P.brick + '" stroke-width="1" stroke-dasharray="2 2"/>' : '') + '<g class="flow-rel" data-ek="' + esc(key) + '" tabindex="0" role="button" aria-label="' + esc(lb.full) + ' (누르면 상세로 이동)" style="cursor:pointer"><title>' + esc(lb.full) + '</title>' +
        '<rect x="' + best.r.x0.toFixed(1) + '" y="' + best.r.y0.toFixed(1) + '" width="' + tw.toFixed(1) + '" height="' + CH + '" rx="9" fill="' + P.paper + '" stroke="' + P.brick + '" stroke-width="1.5"' + (interp ? ' stroke-dasharray="3 2.5"' : '') + '/>' +
        '<text class="ko" x="' + ((best.r.x0 + best.r.x1) / 2).toFixed(1) + '" y="' + (best.r.y0 + 12.8).toFixed(1) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + P.ink + '">' + esc(lb.text) + '</text></g>';
    });
    return out ? '<g class="flow-rels">' + out + '</g>' : '';
  }
  function relClick(ek) {
    var e = relMap[ek]; if (!e) return;
    if (A.focusRelation) A.focusRelation(e);
    else { var sel = A.state.sel, o = sel && sel.id === e.source_id ? e.target : e.source_id, n = M.byId[o]; A.select(n && n.kind !== 'stub' ? n.kind : 'person', o); }
  }

  function curve(a, b, da, db) {
    var dx = b.x - a.x, dy = b.y - a.y, k = Math.min(70, Math.max(16, Math.sqrt(dx * dx + dy * dy) * .33)), va = DV[da], vb = DV[db];
    var p1 = { x: a.x + va[0] * k, y: a.y + va[1] * k }, p2 = { x: b.x + vb[0] * k, y: b.y + vb[1] * k };
    return { a: a, b: b, p1: p1, d: 'M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) + ' C' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1) + ' ' + b.x.toFixed(1) + ' ' + b.y.toFixed(1), p2: p2 };
  }
  function pickPair(la, lb) {
    var best = null, bd = 1e9;
    la.forEach(function (x) { lb.forEach(function (y) { var d = Math.abs(x.x0 - y.x0) + Math.abs(x.rc - y.rc) * .2; if (d < bd) { bd = d; best = [x, y]; } }); });
    return best;
  }

  function edgePt(it, other) {
    var L0 = it.x0 - 6, R0 = it.x0 + it.tw + 6, T = it.rc - it.size * .85 - 3, B = it.rc + 12, dy = other.rc - it.rc;
    var cx = Math.min(Math.max(other.x0 + other.tw / 2, L0 + 8), R0 - 8);
    if (dy < -4) return { x: cx, y: T, dir: 'u' };
    if (dy > 4) return { x: cx, y: B, dir: 'd' };
    return other.x0 < it.x0 ? { x: L0, y: it.rc - 2, dir: 'l' } : { x: R0, y: it.rc - 2, dir: 'r' };
  }
  function nearestItem(list, x) { var b = null, bd = 1e9; list.forEach(function (it) { var d = Math.abs(it.x0 - x); if (d < bd) { bd = d; b = it; } }); return b; }

  function defsSvg(W, H) {
    var o = '<defs>' +
      '<filter id="paperTex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feColorMatrix type="matrix" values="0 0 0 0 .35  0 0 0 0 .28  0 0 0 0 .15  0 0 0 .5 -.12"/></filter>' +
      '<filter id="blotch" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .01" numOctaves="3" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 .55  0 0 0 0 .45  0 0 0 0 .25  0 0 0 .55 -.18"/></filter>' +
      '<filter id="ink" x="-2%" y="-10%" width="104%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>' +
      '<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="' + P.brick + '" stroke="' + P.paper + '" stroke-width="1.5" paint-order="stroke"/></marker>';

    M.tendencies.forEach(function (c) {
      var st = C.conceptStyle(c.id), id = c.id;
      o += C.conceptPattern(c.id, 'hat-' + id, 'light');
      if (st.pattern === 'diag') o += '<pattern id="ring-' + id + '" width="9" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><rect x="0" y="0" width="6" height="8" fill="' + st.light + '"/></pattern>';
      else o += '<pattern id="ring-' + id + '" width="4.4" height="4.4" patternUnits="userSpaceOnUse"><circle cx="2.2" cy="2.2" r="1.5" fill="' + st.light + '"/></pattern>';

      if (st.pattern === 'diag') o += '<pattern id="bar-' + id + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="' + st.color + '"/><line x1="0" y1="0" x2="0" y2="6" stroke="' + P.paper + '" stroke-width="2"/></pattern>';
    });
    return o + '</defs>';
  }

  function blobSvg(id, cid, rects) {
    var st = C.conceptStyle(cid), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    rects.forEach(function (r) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); });
    var pd = 26, bx = x0 - pd, by = y0 - pd, bw = x1 - x0 + 2 * pd, bh = y1 - y0 + 2 * pd;
    var rs = rects.map(function (r) { return '<rect x="' + r.x.toFixed(1) + '" y="' + r.y.toFixed(1) + '" width="' + r.w.toFixed(1) + '" height="' + r.h.toFixed(1) + '" rx="' + (r.h / 2).toFixed(1) + '" fill="#fff"/>'; }).join('');
    var reg = 'filterUnits="userSpaceOnUse" x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" color-interpolation-filters="sRGB"';
    var goo = '<feGaussianBlur in="SourceGraphic" stdDeviation="5.5" result="b"/><feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -11" result="g"/>';
    var mk = 'maskUnits="userSpaceOnUse" x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '"';
    return '<defs><filter id="gf' + id + '" ' + reg + '>' + goo + '</filter>' +
      '<filter id="gr' + id + '" ' + reg + '>' + goo + '<feMorphology in="g" operator="erode" radius="1.7" result="e"/><feComposite in="g" in2="e" operator="out"/></filter>' +
      '<mask id="gm' + id + '" ' + mk + '><g filter="url(#gf' + id + ')">' + rs + '</g></mask>' +
      '<mask id="gk' + id + '" ' + mk + '><g filter="url(#gr' + id + ')">' + rs + '</g></mask></defs>' +
      '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" fill="url(#hat-' + cid + ')" mask="url(#gm' + id + ')" opacity=".72" pointer-events="none"/>' +
      '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" fill="url(#ring-' + cid + ')" mask="url(#gk' + id + ')" pointer-events="none"/>';
  }

  function curTag(it) {
    if (!it.cur) return '';
    var b = A.curBadge(it.pid), tx = it.x0 + it.tw + 4, ty = it.rc + 2, h = 13;
    return '<g class="flow-curtag"><title>' + esc(b ? b.label : '현직') + '</title><rect x="' + tx.toFixed(1) + '" y="' + (ty - 11).toFixed(1) + '" width="' + (CUR_MK - 6) + '" height="' + h + '" rx="6.5" fill="' + P.paper + '" stroke="' + P.ink + '" stroke-width="1" stroke-dasharray="' + (b && b.vis ? '2.5 2' : '0') + '"/>' +
      '<text class="ko" x="' + (tx + (CUR_MK - 6) / 2).toFixed(1) + '" y="' + (ty - 1.2).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + P.ink + '">' + (b && b.vis ? '객원' : '현직') + '</text></g>';
  }

  var flowM = null, fyParam = null;
  function isNarrowFlow() { return !!(window.matchMedia && window.matchMedia('(max-width:800px)').matches); }
  function trunc(str, maxW, size) { if (textW(str, size, false) <= maxW) return str; var s = str; while (s.length > 1 && textW(s + '…', size, false) > maxW) s = s.slice(0, -1); return s + '…'; }
  function wrapM(str, maxW, size) {
    var toks = String(str).match(/[^ \-]+-?/g) || [str], lines = [], cur = '', prevDash = false;
    toks.forEach(function (tk) {
      var cand = cur ? cur + (prevDash ? '' : ' ') + tk : tk;
      if (!cur || textW(cand, size, false) <= maxW) cur = cand; else { lines.push(cur); cur = tk; }
      prevDash = /-$/.test(tk);
    });
    if (cur) lines.push(cur);
    if (lines.length > 2) { var rest = lines.slice(1).join(' '); lines = [lines[0], rest]; }
    if (lines.length === 2 && textW(lines[1], size, false) > maxW) lines[1] = trunc(lines[1], maxW, size);
    if (textW(lines[0], size, false) > maxW) lines[0] = trunc(lines[0], maxW, size);
    return lines;
  }
  function spansOf(it) {
    var sg0 = it.segs.filter(function (sg) { return sg.fy != null || sg.ty != null; });
    var noEm = sg0.filter(function (sg) { return !sg.emer; }); if (noEm.length) sg0 = noEm;
    var stated = sg0.filter(function (sg) { return !(sg.obs && sg.fy != null && sg.fy === sg.ty) && !(sg.obs && (sg.fy == null || sg.ty == null)); });
    var pts = sg0.filter(function (sg) { return stated.indexOf(sg) < 0; });
    if (stated.length && pts.length) {
      var openStated = stated.some(function (sg) { return sg.fy != null && sg.ty == null; }), mxS = Math.max.apply(null, stated.map(function (sg) { return sg.ty != null ? sg.ty : sg.fy; }));
      if (!openStated) sg0 = stated.concat(pts.filter(function (sg) { var y = sg.ty != null ? sg.ty : sg.fy; return y <= mxS; }));
    }
    var merged = [], dash = false;
    if (sg0.length) {
      var apS = function (sg) { return sg.ab === 'inferred' || sg.apx; }, apE = function (sg) { return sg.bb === 'inferred' || sg.apx; };
      var ends = sg0.filter(function (sg) { return sg.ty != null; }).map(function (sg) { return sg.ty; }), maxEnd = ends.length ? Math.max.apply(null, ends) : null;
      var openStarts = sg0.filter(function (sg) { return sg.fy != null && sg.ty == null; }).map(function (sg) { return sg.fy; }), openFrom = openStarts.length ? Math.max.apply(null, openStarts) : null;
      var isOpen = openFrom != null && (maxEnd == null || maxEnd <= openFrom);
      var iv = sg0.map(function (sg) {
        var s = sg.fy != null ? sg.fy : sg.ty, e = sg.ty != null ? sg.ty : (isOpen && sg.fy === openFrom ? Infinity : (sg.fy != null ? sg.fy : sg.ty));
        return { s: s, e: e, sOnly: sg.fy == null, sA: sg.fy != null ? apS(sg) : apE(sg), eA: sg.ty != null ? apE(sg) : false, eKnown: sg.ty != null, noStart: sg.fy == null };
      }).sort(function (a, b) { return a.s - b.s || a.e - b.e; });
      iv.forEach(function (v) { var c = merged[merged.length - 1]; if (c && v.s <= c.e + 5) { if (v.e > c.e) { c.e = v.e; c.eA = v.eA; c.eKnown = v.eKnown; } else if (v.e === c.e && !v.eA) c.eA = false; if (v.s === c.s && !v.sA) c.sA = false; if (!v.noStart) c.noStart = false; } else merged.push({ s: v.s, e: v.e, sA: v.sA, eA: v.eA, eKnown: v.eKnown, noStart: v.noStart }); });
      if (merged.length > 2) { var a0 = merged[0], z = merged[merged.length - 1]; merged = [{ s: a0.s, e: z.e, sA: a0.sA, eA: z.eA, eKnown: z.eKnown, noStart: a0.noStart }]; }
      dash = sg0.every(function (sg) { return C.isInterp && C.isInterp({ type: sg.type }); });
    }
    merged.forEach(function (m) { if (m.e !== Infinity) return; m.open = !it.cur; var dy = m.open ? U.yearInt((M.byId[it.pid] || {}).died) : null; m.cap = dy && dy >= m.s ? dy : null; });
    return { spans: merged, dash: dash };
  }
  function hiOf(m) { return m.e === Infinity ? (m.cap ? Math.min(2026.9, m.cap + 1) : 2026.9) : m.e + (m.e === m.s ? .6 : 1); }
  function yrsM(it, maxW) {
    var sp = spansOf(it), dash = sp.dash;
    var spans = sp.spans.slice();
    var ns = spans.filter(function (m) { return m.noStart && m.e !== Infinity; })[0];
    var pts = ns ? spans.filter(function (m) { return !m.noStart && m.e === m.s && m.s <= ns.e; }) : [];
    if (pts.length) { var pm = pts.slice().sort(function (x, y) { return x.s - y.s; })[0], p0 = pm.s; spans = spans.filter(function (m) { return pts.indexOf(m) < 0; }); spans[spans.indexOf(ns)] = { s: p0, e: ns.e, sA: pm.sA, eA: ns.eA, eKnown: ns.eKnown, noStart: false, le: true }; }
    var parts = spans.map(function (m) {
      var ys = (m.sA ? '약 ' : '') + m.s, ye = m.e === Infinity ? '' : (m.eA ? '약 ' : '') + m.e, txt;
      if (m.le) txt = '≤' + ys + '–' + ye;
      else if (m.noStart) txt = '?–' + ye;
      else if (m.e === Infinity) txt = ys + '–' + (m.open ? '?' : '');
      else if (m.e === m.s && m.s != null) txt = ys;
      else txt = ys + '–' + ye;
      return { txt: txt, dash: dash };
    });
    var lines = [], cur = [];
    parts.forEach(function (p) { var w = textW(cur.concat([p]).map(function (x) { return x.txt; }).join(', '), 13, true); if (cur.length && w > maxW) { lines.push(cur); cur = []; } cur.push(p); });
    if (cur.length) lines.push(cur);
    return lines;
  }
  function yrsSvg(line) {
    return line.map(function (p, i) { return (i ? '<tspan>, </tspan>' : '') + '<tspan' + (p.dash ? ' text-decoration="underline" style="text-decoration-style:dashed;text-underline-offset:2px"' : '') + '>' + p.txt + '</tspan>'; }).join('');
  }
  var RAILW = 28, DECS = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
  function decOf(yr) { return Math.max(1950, Math.min(2020, Math.floor(yr / 10) * 10)); }
  function railHtml(top, h) {
    return '<div class="fm-rail" role="slider" aria-label="연도 막대: 끌거나 눌러 연도로 이동" aria-valuemin="1950" aria-valuemax="2026" style="top:' + top + 'px;' + (h ? 'height:' + h + 'px' : 'bottom:0') + '"><span class="fm-hlband"></span>' +
      DECS.map(function (d) { return '<i style="top:' + ((d - 1950) / 77 * 100).toFixed(2) + '%">' + String(d).slice(2) + '</i>'; }).join('') + '</div>';
  }
  function renderZoom(changed) {
    var dec = A.state.fz, scrollKeep = flowM._fz === dec && flowM.querySelector('.fm-scroll') ? flowM.querySelector('.fm-scroll').scrollTop : 0, f = A.state.filters, hl = A.highlight(), sel = A.state.sel, items = buildItems(), d = A.meta && A.meta.density;
    var W = Math.max(300, Math.floor(flowM.clientWidth || (window.innerWidth - 2))) - RAILW, AX = 40, GAP = 6, cw = Math.floor((W - AX - GAP * 2) / 3), cx = function (i) { return AX + i * (cw + GAP / 2 * 0) + i * GAP / 2 * 0 + i * 3; };
    var scs = C.schools.filter(function (s) { return A.passSchool(s); });
    var colX = {}; scs.forEach(function (s, i) { colX[s] = AX + i * (cw + 3); });
    var ROW = 20, SEC_H = 20, EV_H = 24, YS = 1950, YE = 2027;
    var secs = []; for (var y = dec; y < Math.min(dec + 10, 2025); y += 5) secs.push({ y0: y, y1: y + 5, rows: {}, evs: [] });
    if (dec === 2020) secs.push({ y0: 2025, y1: 2027, rows: {}, evs: [] });
    var secOf = function (yr) { for (var i = secs.length - 1; i >= 0; i--) if (yr >= secs[i].y0) return secs[i]; return secs[0]; };
    var unknown = {}; scs.forEach(function (s) { unknown[s] = []; });
    items.forEach(function (it) {
      if (!colX.hasOwnProperty(it.school)) return;
      var sp = spansOf(it).spans;
      if (!sp.length) { unknown[it.school].push(it); return; }
      var lo = sp[0].s, hi = Math.max.apply(null, sp.map(function (m) { return m.cap || m.e; }));
      if (hi < dec || lo >= dec + 10) return;
      it.start = lo; var sc = secOf(Math.max(dec, Math.floor(lo)));
      (sc.rows[it.school] = sc.rows[it.school] || []).push(it);
    });
    if (dec !== 2020) scs.forEach(function (s) { unknown[s] = []; });
    var evs = M.nodes.filter(function (n) { return n.kind === 'event' && n.year; }).sort(function (a, b) { return a.year - b.year; });
    var definingEv = {}; M.tendencies.forEach(function (c) { (c.defining_events || []).forEach(function (id) { definingEv[id] = 1; }); });
    evs.filter(function (e) { return e.year >= dec && e.year < (dec === 2020 ? 2027 : dec + 10); }).forEach(function (e) { secOf(+e.year).evs.push(e); });
    secs.forEach(function (s) { scs.forEach(function (sc) { (s.rows[sc] || []).sort(function (a, b) { return a.start - b.start || (a.text < b.text ? -1 : 1); }); }); });
    var prep = function (it) { it.nl = wrapM(it.text, cw - 8, 13); it.yl = yrsM(it, cw - 6); it.h = it.nl.length * 15 + it.yl.length * 14 + 5; return it.h; };
    var colH = function (arr) { var n = 0; arr.forEach(function (it) { n += prep(it); }); return n; };

    var yy = 0;
    secs.forEach(function (s) {
      s.top = yy; yy += SEC_H; s.evTop = yy; yy += s.evs.length * EV_H; s.rowTop = yy;
      var mx = 0; scs.forEach(function (sc) { mx = Math.max(mx, colH(s.rows[sc] || [])); });
      yy += Math.max(mx, ROW); s.bottom = yy;
    });
    var umax = 0, uh = 0; scs.forEach(function (sc) { umax = Math.max(umax, unknown[sc].length); uh = Math.max(uh, colH(unknown[sc])); });
    var uTop = yy; if (umax) yy += SEC_H + uh;
    var H = yy + 6, o = '';
    o += '<defs><pattern id="mNoAnn" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="' + P.paper + '"/><circle cx="2.5" cy="2.5" r="1.3" fill="' + P.ink + '"/></pattern>' +
      '<pattern id="mPre" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="' + P.muted + '" stroke-width="1.3" stroke-opacity=".55"/></pattern></defs>';
    o += '<rect width="' + W + '" height="' + H + '" fill="' + P.paper + '"/>';
    var barX = function (sc, yr) { return colX[sc] + 2 + (Math.max(YS, Math.min(YE, yr)) - YS) / (YE - YS) * (cw - 4); };
    var focusDim = function (pid) { if (f.current && !A.isCurrent(pid)) return ' dimc'; if (!hl.kind) return ''; if (hl.has(pid)) return ''; return A.routes[A.state.route] ? ' dimr' : ' dims'; };
    var preTxt = {};
    var nameM = function (it, sc, ry, isSel, extra) {
      var nm = M.byId[it.pid] ? M.byId[it.pid].name : it.pid;
      var g = '<g class="flow-lab' + focusDim(it.pid) + (isSel ? ' sel' : '') + '" data-pid="' + esc(it.pid) + '" tabindex="0" role="button" aria-label="' + esc(nm) + '"><title>' + esc(nm + ' · ' + sc + (extra || '')) + '</title>' +
        '<rect class="hit" x="' + colX[sc] + '" y="' + ry + '" width="' + cw + '" height="' + it.h + '" fill="' + (isSel ? P.ink : 'transparent') + '" fill-opacity="' + (isSel ? .1 : 0) + '"/>';
      it.nl.forEach(function (ln, k) { g += '<text x="' + (colX[sc] + 3) + '" y="' + (ry + 14 + k * 15) + '" font-size="13" font-weight="700" fill="' + P.ink + '" font-family="Oswald, \'Barlow Condensed\', \'Arial Narrow\', sans-serif" letter-spacing=".02em">' + esc(ln) + '</text>'; });
      it.yl.forEach(function (ln, k) { g += '<text x="' + (colX[sc] + 3) + '" y="' + (ry + 14 + (it.nl.length - 1) * 15 + 15 + k * 14) + '" font-size="13" fill="' + P.muted + '">' + yrsSvg(ln) + '</text>'; });
      return g + '</g>';
    };
    secs.forEach(function (s) {
      var major = s.y0 % 10 === 0;
      o += '<line x1="0" x2="' + W + '" y1="' + s.top + '" y2="' + s.top + '" stroke="' + P.ink + '" stroke-opacity="' + (major ? .5 : .2) + '" stroke-width="' + (major ? 1.4 : .8) + '"/>';
      o += '<text x="' + (AX - 6) + '" y="' + (s.top + 16) + '" text-anchor="end" font-size="' + (major ? 15 : 13) + '" font-weight="' + (major ? 700 : 500) + '" fill="' + (major ? P.ink : P.muted) + '">' + s.y0 + '</text>';

      scs.forEach(function (sc) {
        var x0 = colX[sc], dens = d && d.schools && d.schools[sc], fy = dens && dens.founded, h = s.bottom - s.top;
        if (fy && s.y1 <= fy) { o += '<g><title>' + esc(sc + ' ' + s.y0 + '–' + (s.y1 - 1) + ': 설립 전 (' + fy + ')') + '</title><rect x="' + x0 + '" y="' + (s.top + 1) + '" width="' + cw + '" height="' + (h - 1) + '" fill="url(#mPre)"/></g>'; if (!preTxt[sc]) { preTxt[sc] = 1; o += '<text x="' + (x0 + 4) + '" y="' + (s.top + 16) + '" font-size="12" font-weight="600" fill="' + P.ink + '" stroke="' + P.paper + '" stroke-width="3" paint-order="stroke">설립 전 (' + fy + ')</text>'; } }
        var na = d && d.no_annals && d.no_annals[sc];
        if (na && s.y0 <= na[1] && s.y1 > na[0]) { o += '<g><title>' + esc(sc + ' ' + na[0] + '–' + na[1] + ': 연보 미확보(연차보고서를 아직 확보하지 못함)') + '</title><rect x="' + x0 + '" y="' + (s.top + 1) + '" width="7" height="' + (h - 1) + '" fill="url(#mNoAnn)" stroke="' + P.ink + '" stroke-width=".8"/></g>'; if (!(preTxt['na' + sc])) { preTxt['na' + sc] = 1; o += '<text x="' + (x0 + 11) + '" y="' + (s.top + 16) + '" font-size="12" font-weight="700" fill="' + P.ink + '" stroke="' + P.paper + '" stroke-width="3" paint-order="stroke">연보 미확보 ' + na[0] + '–' + na[1] + '</text>'; } }
        if (dens && dens.cells) { var di = Math.floor((s.y0 - 1950) / 10), c = dens.cells[di]; if (c && c.thin && !c.pre) o += '<rect x="' + (x0 + .5) + '" y="' + (s.top + 1) + '" width="' + (cw - 1) + '" height="' + (h - 1) + '" fill="none" stroke="' + P.ink + '" stroke-opacity=".45" stroke-dasharray="3 3"><title>' + esc(sc + ' ' + (1950 + di * 10) + '년대: 자료 엷음(그 학교 최대 칸의 25% 미만)') + '</title></rect>'; }
      });

      s.evs.forEach(function (e, i) {
        var ey = s.evTop + i * EV_H, act = hl.kind && hl.has(e.id), dim = hl.kind && !act, def = definingEv[e.id];
        o += '<g class="flow-ev" data-e="' + esc(e.id) + '" tabindex="0" role="button" aria-label="' + esc(e.year + ' ' + (e.name || e.id)) + '" opacity="' + (dim ? .3 : 1) + '"><title>' + esc(e.year + ' · ' + (e.name || e.id)) + '</title>' +
          '<rect x="' + AX + '" y="' + (ey + 2) + '" width="' + (W - AX) + '" height="' + (EV_H - 4) + '" fill="' + (def ? P.brick : P.ink) + '" fill-opacity="' + (act ? .95 : .85) + '"/>' +
          '<text x="' + (AX + 6) + '" y="' + (ey + 19) + '" font-size="13" font-weight="700" fill="' + P.paper + '">' + esc(trunc(e.year + ' · ' + (e.name || e.id), W - AX - 12, 13)) + '</text></g>';
      });

      scs.forEach(function (sc) {
        var yo = s.rowTop;
        (s.rows[sc] || []).forEach(function (it) {
          var ry = yo; yo += it.h; o += nameM(it, sc, ry, sel && sel.kind === 'person' && sel.id === it.pid, '');
        });
      });
    });

    if (umax) {
      o += '<line x1="0" x2="' + W + '" y1="' + uTop + '" y2="' + uTop + '" stroke="' + P.ink + '" stroke-width="1.4"/><text x="' + (AX - 6) + '" y="' + (uTop + 16) + '" text-anchor="end" font-size="12" font-weight="700" fill="' + P.muted + '">?</text>';
      scs.forEach(function (sc) {
        o += '<text x="' + (colX[sc] + 3) + '" y="' + (uTop + 16) + '" font-size="12" font-weight="700" fill="' + P.ink + '">연도 미상 ' + unknown[sc].length + '명</text>';
        var yo = uTop + SEC_H;
        unknown[sc].sort(function (a, b) { return a.text < b.text ? -1 : 1; }).forEach(function (it) { var ry = yo; yo += it.h; o += nameM(it, sc, ry, false, ' · 시작 연도 미상'); });
      });
    }

    scs.forEach(function (sc, i) { if (i) o += '<line x1="' + (colX[sc] - 1.5) + '" x2="' + (colX[sc] - 1.5) + '" y1="0" y2="' + H + '" stroke="' + P.ink + '" stroke-opacity=".25"/>'; });
    var hdr = '<div class="flowm-head" style="padding-left:' + AX + 'px">' + scs.map(function (sc, i) { var st = C.schoolStyle(sc); return '<span style="width:' + cw + 'px;margin-right:3px;border-color:' + st.color + '">' + C.glyphSvg(st.shape, 12, st.color) + ' ' + esc(sc) + '</span>'; }).join('') + '</div>';
    var nav = '<div class="fm-nav">' + (dec > 1950 ? '<button type="button" class="fm-nbtn" data-fzgo="' + (dec - 10) + '">← ' + (dec - 10) + '년대</button>' : '<span class="fm-nbtn off"></span>') +
      '<button type="button" class="fm-nbtn all" data-fzgo="0">전체 보기</button>' + (dec < 2020 ? '<button type="button" class="fm-nbtn" data-fzgo="' + (dec + 10) + '">' + (dec + 10) + '년대 →</button>' : '<span class="fm-nbtn off"></span>') + '</div>';
    var nPeople = 0; secs.forEach(function (s) { scs.forEach(function (sc) { nPeople += (s.rows[sc] || []).length; }); });
    flowM.innerHTML = '<div class="fm-scroll fm-zoom">' + nav + hdr + '<svg class="flowm-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + dec + '년대 확대: 이 10년에 재직한 ' + nPeople + '명. 학교별 열, 재직 시작 연도 순" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + o + '</svg>' +
      '<p class="fm-zleg">숫자 = 재직 연도 · 약 = 추정 · 앞의 ? = 시작 미상 · 뒤의 ? = 끝난 해 기록 없음 · ≤ = 그해에는 이미 재직 · 점선 밑줄 = 해석 층</p></div>' + railHtml(0, 0);
    var sc0 = flowM.querySelector('.fm-scroll'), rl = flowM.querySelector('.fm-rail'), nv = flowM.querySelector('.fm-nav'), hd = flowM.querySelector('.flowm-head');
    var rtop = (nv ? nv.offsetHeight : 44) + (hd ? hd.offsetHeight : 36); rl.style.top = rtop + 'px';
    flowM.dataset.rows = String(nPeople); flowM.dataset.zoomh = String(H + rtop); flowM.dataset.mode = 'zoom';
    var hlb = rl.querySelector('.fm-hlband'); hlb.style.top = ((dec - 1950) / 77 * 100) + '%'; hlb.style.height = (10 / 77 * 100) + '%'; hlb.style.display = 'block';
    var fyY = A.fyYear;
    if (fyY && fyY >= dec && fyY < dec + 10) { var go = function () { sc0.scrollTop = secOf(fyY).top; }; go(); setTimeout(go, 60); setTimeout(go, 500); setTimeout(function () { A.fyYear = 0; }, 700); }
    else if (flowM._fz === dec) sc0.scrollTop = scrollKeep;
    if (flowM._fz !== dec) animIn(sc0, flowM._fz ? 'fm-in-fade' : 'fm-in-zoom', flowM._bandY);
    else if (flowM._anim && Date.now() - flowM._anim.t < 600) { sc0.style.setProperty('--fm-dy', flowM._anim.dy); sc0.style.animationDelay = (flowM._anim.t - Date.now()) + 'ms'; sc0.classList.add(flowM._anim.cls); }
    flowM._fz = dec; flowM._zoomed = true;
  }

  function renderSchool() {
    var sc = A.state.sc, dec = A.state.sd, st = C.schoolStyle(sc), f = A.state.filters, hl = A.highlight(), sel = A.state.sel, key = sc + dec, old = flowM.querySelector('.fs-scroll'), keep = old && flowM._sk === key ? old.scrollTop : 0;
    var W = Math.floor(flowM.clientWidth || window.innerWidth), NX = 10, AX0 = 142, AX1 = W - 10, ROW = 30, MH = 26;
    var X = function (y) { return AX0 + (Math.max(1950, Math.min(2027, y)) - 1950) / 77 * (AX1 - AX0); }, n1 = function (v) { return v.toFixed(1); };
    var sure = [], maybe = [], unk = [];
    buildItems().forEach(function (it) {
      if (it.school !== sc) return;
      var sp = spansOf(it).spans; if (!sp.length) { if (!dec) unk.push(it); return; }
      it._sp = sp; it._lo = sp[0].noStart ? sp[0].s - 1 : sp[0].s;
      if (!dec) { sure.push(it); return; }

      if (sp.some(function (m) { return m.open ? m.s >= dec && m.s < dec + 10 : m.s < dec + 10 && m.e >= dec; })) sure.push(it);
      else if (sp.some(function (m) { return m.open && m.s < dec && (!m.cap || m.cap >= dec); })) maybe.push(it);
    });
    var by = function (a, b) { return a._lo - b._lo || (a.text < b.text ? -1 : 1); }; sure.sort(by); maybe.sort(by); unk.sort(function (a, b) { return a.text < b.text ? -1 : 1; });
    var nameOf = function (it) {
      var n = (M.byId[it.pid] || {}).name || it.text, up = n.toUpperCase(), mx = AX0 - NX - 6; if (textW(up, 14, false) <= mx) return [up, 14];
      var ns = A.nameSplit(n), sh = ((ns.given ? ns.given.split(/[ -]/).filter(Boolean).map(function (g) { return g.charAt(0) + '.'; }).join('') + ' ' : '') + ns.sur).toUpperCase();
      return textW(sh, 14, false) <= mx ? [sh, 14] : textW(sh, 12, false) <= mx ? [sh, 12] : [trunc(sh, mx, 12), 12];
    };
    var bars = function (it, y) {
      return it._sp.map(function (m) {
        var x0 = X(m.noStart ? m.s - 1 : m.s), x1 = Math.max(x0 + 3, X(hiOf(m))), b = '', q = function (x, w, op) { return '<rect x="' + n1(x) + '" y="' + (y + 9) + '" width="' + n1(w) + '" height="12" fill="' + st.color + '"' + (op ? ' fill-opacity="' + op + '"' : '') + '/>'; };
        if (m.open) { var xk = Math.min(x1, Math.max(x0 + 3, X(m.s + 1)));
          b = q(x0, xk - x0, m.sA ? .35 : 0) + (x1 - 9 > xk + 3 ? '<line class="fs-open" x1="' + n1(xk + 1) + '" x2="' + n1(x1 - 9) + '" y1="' + (y + 15) + '" y2="' + (y + 15) + '" stroke="' + st.color + '" stroke-width="2" stroke-dasharray="2 4"/>' : '');
          return b + '<text x="' + n1(Math.max(x1, xk + 9)) + '" y="' + (y + 20) + '" text-anchor="end" font-size="13" font-weight="700" fill="' + P.ink + '">?</text>'; }
        var fa = Math.min(7, (x1 - x0) / 2), a = m.sA || m.noStart ? fa : 0, z = m.eA ? fa : 0;
        b = q(x0 + a, x1 - x0 - a - z, a + z >= x1 - x0 - .1 ? .35 : 0) + (a ? q(x0, a, .35) : '') + (z ? q(x1 - z, z, .35) : '');
        return b + (m.noStart ? '<text x="' + n1(x0 - 3) + '" y="' + (y + 20) + '" text-anchor="end" font-size="13" font-weight="700" fill="' + P.ink + '">?</text>' : '');
      }).join('');
    };
    var row = function (it, y, b) {
      var on = sel && sel.kind === 'person' && sel.id === it.pid, nm = (M.byId[it.pid] || {}).name || '', t = nameOf(it), yr = yrsM(it, 9999).map(function (l) { return l.map(function (x) { return x.txt; }).join(', '); }).join(', ');
      var dim = f.current && !A.isCurrent(it.pid) ? ' dimc' : hl.kind && !hl.has(it.pid) ? (A.routes[A.state.route] ? ' dimr' : ' dims') : '';
      return '<g class="flow-lab' + dim + '" data-pid="' + esc(it.pid) + '" tabindex="0" role="button" aria-label="' + esc(nm + (yr ? ', ' + sc + ' ' + yr : '')) + '"><title>' + esc(nm + (yr ? ' · ' + yr : '')) + '</title><rect x="0" y="' + y + '" width="' + W + '" height="' + ROW + '" fill="' + P.ink + '" fill-opacity="' + (on ? .14 : 0) + '"/><line x1="0" x2="' + W + '" y1="' + (y + ROW) + '" y2="' + (y + ROW) + '" stroke="' + P.ink + '" stroke-opacity=".12"/><text x="' + NX + '" y="' + (y + 20) + '" font-size="' + t[1] + '" font-weight="700" fill="' + P.ink + '">' + esc(t[0]) + '</text>' + b + '</g>';
    };
    var y = 0, body = '', group = function (arr, head, bare) { if (!arr.length) return; if (head) { body += '<rect x="0" y="' + y + '" width="' + W + '" height="' + MH + '" fill="' + P.ink + '"/><text class="fs-gh" x="' + NX + '" y="' + (y + 18) + '" font-size="13" font-weight="700" fill="' + P.paper + '">' + esc(head) + '</text>'; y += MH; } arr.forEach(function (it) { body += row(it, y, bare ? '' : bars(it, y)); y += ROW; }); };
    group(sure, ''); group(maybe, '끝난 해 기록이 없어 이때 있었는지 모름 ' + maybe.length + '명'); group(unk, '재직 연도 미상 ' + unk.length + '명', true);
    var H = Math.max(y, 60), o = '', evs = M.nodes.filter(function (e) { return e.kind === 'event' && e.year; }).sort(function (a, b) { return a.year - b.year; }), defEv = {};
    M.tendencies.forEach(function (c) { (c.defining_events || []).forEach(function (id) { defEv[id] = 1; }); });
    if (!y) body = '<text x="' + NX + '" y="34" font-size="14" fill="' + P.ink + '">해당하는 사람이 없습니다</text>';
    if (dec) o += '<rect x="' + n1(X(dec)) + '" y="0" width="' + n1(X(dec + 10) - X(dec)) + '" height="' + H + '" fill="' + P.ink + '" fill-opacity=".09"/>';
    DECS.forEach(function (d) { o += '<line x1="' + n1(X(d)) + '" x2="' + n1(X(d)) + '" y1="0" y2="' + H + '" stroke="' + P.ink + '" stroke-opacity=".2"/>'; });
    var evCol = function (e) { return defEv[e.id] ? P.brick : P.ink; };
    evs.forEach(function (e) { var x = n1(X(+e.year + .5)); o += '<line x1="' + x + '" x2="' + x + '" y1="0" y2="' + H + '" stroke="' + evCol(e) + '" stroke-opacity=".5" stroke-width="1"' + (defEv[e.id] ? '' : ' stroke-dasharray="4 3"') + '/>'; });
    flowM._fsev = evs.map(function (e) { return { x: X(+e.year + .5), year: e.year, name: e.name || e.id }; });
    var tabs = '<div class="fm-nav"><button type="button" class="fm-nbtn all" data-fs="">← 전체</button>' + C.schools.filter(function (q) { return A.passSchool(q); }).map(function (q) { var t = C.schoolStyle(q); return '<button type="button" class="fm-nbtn fs-t" data-fs="' + q + '" aria-pressed="' + (q === sc) + '">' + C.glyphSvg(t.shape, 12, t.color) + ' ' + q + '</button>'; }).join('') + '</div>';
    var ax = '<div class="fs-ax"><b>' + (dec ? dec + '년대 ' : '') + sure.length + '명</b>' + DECS.map(function (d) { return '<button type="button" data-fsd="' + d + '" aria-pressed="' + (d === dec) + '" aria-label="' + d + '년대에 있던 사람만" style="left:' + n1(X(d)) + 'px;width:' + n1(X(d + 10) - X(d)) + 'px">' + String(d).slice(2) + '</button>'; }).join('') + '</div>';
    var ev = '<svg class="fs-ev" width="' + W + '" height="26" viewBox="0 0 ' + W + ' 26" role="img" aria-label="사건: ' + esc(evs.map(function (e) { return e.year + ' ' + (e.name || e.id); }).join(', ')) + '"><rect width="' + W + '" height="26" fill="' + P.paper + '"/><text x="' + NX + '" y="18" font-size="12" fill="' + P.muted + '">사건 (◆ 누르면 이름)</text>' + evs.map(function (e) { var x = X(+e.year + .5); return '<path d="M' + n1(x) + ' 7l5 6 -5 6 -5 -6z" fill="' + evCol(e) + '" stroke="' + P.paper + '" stroke-width="1"/>'; }).join('') + '</svg>';
    flowM.innerHTML = '<div class="fm-scroll fs-scroll"><div class="fs-top">' + tabs + ax + ev + '</div><svg class="flowm-svg" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="' + esc(sc + (dec ? ' ' + dec + '년대' : '') + ' 재직 인물 ' + sure.length + '명, 재직 시작 순') + '" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + o + body + '</svg><p class="fm-zleg">막대 = 재직 기간 · 옅은 끝 = 추정 연도 · 점선과 뒤의 ? = 끝난 해 기록 없음(사망한 분은 사망한 해까지) · 앞의 ? = 시작 미상 · 위 연도를 누르면 그때 있던 사람만, 다시 누르면 모두</p></div>';
    var el = flowM.querySelector('.fs-scroll'); el.scrollTop = keep; if (flowM._sk !== key) animIn(el, 'fm-in-fade');
    flowM._sk = key; flowM._fz = -1; flowM._zoomed = true; flowM.dataset.mode = 'school';
  }
  function schoolEvTap(ev) {
    var r = flowM.querySelector('.fs-ev').getBoundingClientRect(), x = ev.clientX - r.left, L0 = (flowM._fsev || []).slice().sort(function (a, b) { return Math.abs(a.x - x) - Math.abs(b.x - x); }), k = L0[0]; hideToast(); if (!k || Math.abs(k.x - x) > 22) return;
    var g = L0.filter(function (l) { return Math.abs(l.x - k.x) <= 8; }).sort(function (a, b) { return a.year - b.year; }); showToast({ year: g[0].year, name: g[0].name + g.slice(1).map(function (l) { return '\n' + l.year + ' · ' + l.name; }).join('') });
  }
  function animIn(el, cls, bandY) {
    if (!el) return; var h = flowM.clientHeight || 600; el.style.setProperty('--fm-dy', (bandY != null ? Math.round((bandY - h / 2) * .6) : 0) + 'px');
    el.classList.remove('fm-in-zoom', 'fm-in-fade'); void el.offsetWidth; el.classList.add(cls); flowM._anim = { cls: cls, dy: el.style.getPropertyValue('--fm-dy'), t: Date.now() };
  }
  function renderOverview(changed) {
    var f = A.state.filters, hl = A.highlight(), sel = A.state.sel, items = buildItems(), d = A.meta && A.meta.density, wasZoom = flowM._fz;
    var cwid = Math.floor(flowM.clientWidth || window.innerWidth), chei = Math.floor(flowM.clientHeight || Math.max(420, window.innerHeight - 220));
    var hint = !flowM._zoomed, HEADH0 = 44, HINTH = hint ? 34 : 0;
    var AXW = 40, HEADH = HEADH0 + HINTH, FOOTH = 58, YS = 1950, YE = 2027;
    var scs = C.schools.filter(function (s) { return A.passSchool(s); }), n = Math.max(1, scs.length);
    var plotX0 = AXW, plotX1 = cwid - RAILW, colW = Math.floor((plotX1 - plotX0 - 3 * (n - 1)) / n), colX = {};
    scs.forEach(function (s, i) { colX[s] = plotX0 + i * (colW + 3); });
    var plotH = Math.max(300, chei - HEADH - FOOTH), yOf = function (yr) { return (Math.max(YS, Math.min(YE, yr)) - YS) / (YE - YS) * plotH; };
    var cols = {}; scs.forEach(function (s) { cols[s] = { list: [], lanes: [], over: 0 }; });
    var unknownN = 0, nByS = {};
    items.forEach(function (it) {
      if (!cols[it.school]) return; var sp = spansOf(it); if (!sp.spans.length) { unknownN++; return; }
      var hi = Math.max.apply(null, sp.spans.map(hiOf));
      it._lo = sp.spans[0].noStart ? sp.spans[0].s - 1 : sp.spans[0].s; it._hi = hi; it._sp = sp; cols[it.school].list.push(it);
    });
    var bars = [], o = '';
    o += '<defs><pattern id="mNoAnn" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="' + P.paper + '"/><circle cx="2.5" cy="2.5" r="1.3" fill="' + P.ink + '"/></pattern>' +
      '<pattern id="mPre" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="' + P.muted + '" stroke-width="1.3" stroke-opacity=".55"/></pattern>' + scs.map(function (q) { return '<pattern id="mOpen' + q + '" width="8" height="5" patternUnits="userSpaceOnUse"><rect width="8" height="2" fill="' + C.schoolStyle(q).color + '"/></pattern>'; }).join('') + '</defs>';
    o += '<rect width="' + cwid + '" height="' + plotH + '" fill="' + P.paper + '"/>';

    DECS.forEach(function (dc, i) {
      var y0 = yOf(dc), y1 = dc === 2020 ? plotH : yOf(dc + 10);
      o += '<g class="fm-band" data-dec="' + dc + '" tabindex="0" role="button" aria-label="' + dc + '년대 확대 보기"><title>' + dc + '년대 확대</title><rect x="0" y="' + y0.toFixed(1) + '" width="' + plotX1 + '" height="' + (y1 - y0).toFixed(1) + '" fill="' + P.ink + '" fill-opacity="' + (i % 2 ? .05 : 0) + '"/>' +
        '<line x1="0" x2="' + plotX1 + '" y1="' + y0.toFixed(1) + '" y2="' + y0.toFixed(1) + '" stroke="' + P.ink + '" stroke-opacity=".45" stroke-width="1.2"/><rect class="fm-dbtn" x="1.5" y="' + (y0 + 2).toFixed(1) + '" width="' + (AXW - 4) + '" height="19" rx="9.5" fill="' + P.ink + '"/><text x="' + (AXW / 2 - .5) + '" y="' + (y0 + 16).toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="700" fill="' + P.paper + '">' + dc + '</text></g>';
    });

    scs.forEach(function (sc) {
      var dens = d && d.schools && d.schools[sc], fy = dens && dens.founded, na = d && d.no_annals && d.no_annals[sc];
      if (fy && fy > YS) o += '<g><title>' + esc(sc + ': ' + fy + ' 설립 전') + '</title><rect x="' + colX[sc] + '" y="0" width="' + colW + '" height="' + yOf(fy).toFixed(1) + '" fill="url(#mPre)"/></g>';
      if (na) o += '<g><title>' + esc(sc + ' ' + na[0] + '–' + na[1] + ': 연보 미확보') + '</title><rect x="' + colX[sc] + '" y="' + yOf(na[0]).toFixed(1) + '" width="6" height="' + (yOf(na[1] + 1) - yOf(na[0])).toFixed(1) + '" fill="url(#mNoAnn)" stroke="' + P.ink + '" stroke-width=".8"/></g>';
    });

    scs.forEach(function (sc, i) { if (i) o += '<line x1="' + (colX[sc] - 1.5) + '" x2="' + (colX[sc] - 1.5) + '" y1="0" y2="' + plotH + '" stroke="' + P.ink + '" stroke-opacity=".25"/>'; });

    var evs = M.nodes.filter(function (e) { return e.kind === 'event' && e.year; }).sort(function (a, b) { return a.year - b.year; }), prevY = -99, evLines = [];
    var definingEv = {}; M.tendencies.forEach(function (c) { (c.defining_events || []).forEach(function (id) { definingEv[id] = 1; }); });
    var evTy = {}, prevId = null;
    evs.forEach(function (e) {
      var y = yOf(+e.year + .5), ty = Math.max(y + 4, prevY + 11);
      for (var di = 0; di < DECS.length; di++) {
        var b0 = yOf(DECS[di]); if (!(ty > b0 + 1 && ty - 9 < b0 + 22)) continue;
        if (y < b0 + 4) { ty = b0; if (prevId && prevY + 11 > ty) evTy[prevId] = ty - 11; } else ty = b0 + 32;
      }
      evTy[e.id] = ty; prevY = ty; prevId = e.id;
    });
    evs.forEach(function (e) {
      var y = yOf(+e.year + .5), act = hl.kind && hl.has(e.id), ty = evTy[e.id];
      evLines.push({ id: e.id, y: y, year: e.year, name: e.name || e.id });
      o += '<g class="fm-evl" data-ev="' + esc(e.id) + '" opacity="' + (hl.kind && !act ? .35 : 1) + '"><title>' + esc(e.year + ' · ' + (e.name || e.id)) + '</title><rect class="fm-evhit" x="0" y="' + (y - 12).toFixed(1) + '" width="' + plotX1 + '" height="24" fill="transparent"/><line x1="' + plotX0 + '" x2="' + plotX1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + (definingEv[e.id] ? P.brick : P.ink) + '" stroke-width="' + (act ? 2.4 : 1.3) + '" stroke-dasharray="' + (definingEv[e.id] ? '' : '5 2') + '"/>' +
        '<text x="' + (AXW - 4) + '" y="' + ty.toFixed(1) + '" text-anchor="end" font-size="11" font-weight="700" fill="' + (definingEv[e.id] ? P.brick : P.ink) + '" stroke="' + P.paper + '" stroke-width="2.4" paint-order="stroke">' + e.year + '</text></g>';
    });

    var overN = {}, shownN = {}, sumTxt = [];
    scs.forEach(function (sc) {
      var c = cols[sc], maxLanes = Math.max(1, Math.floor(colW / 2));
      c.list.sort(function (a, b) { return a._lo - b._lo || (a.text < b.text ? -1 : 1); });
      c.list.forEach(function (it) {
        var k = -1; for (var q = 0; q < c.lanes.length; q++) if (c.lanes[q] + .2 <= it._lo) { k = q; break; }
        if (k < 0) { if (c.lanes.length >= maxLanes) { it._lane = -1; c.over++; return; } k = c.lanes.length; c.lanes.push(-1e9); }
        c.lanes[k] = it._hi; it._lane = k;
      });
      var L = Math.max(1, c.lanes.length), pitch = Math.min(5, colW / L), bw = pitch >= 3 ? Math.min(4, pitch - 1) : 2;
      overN[sc] = c.over;
      var lo = Infinity, hi = -Infinity;
      c.list.forEach(function (it) {
        lo = Math.min(lo, it._lo); hi = Math.max(hi, it._hi > 2026 ? 2026 : it._hi);
        if (it._lane < 0) return;
        var x = colX[sc] + 1 + it._lane * pitch, nm = M.byId[it.pid] ? M.byId[it.pid].name : it.pid, col = C.schoolStyle(sc).color;
        var dim = (f.current && !A.isCurrent(it.pid)) || (hl.kind && !hl.has(it.pid)), isSel = sel && sel.kind === 'person' && sel.id === it.pid;
        it._sp.spans.forEach(function (m) {
          var s = m.noStart ? m.s - 1 : m.s, e = hiOf(m), y0 = yOf(s), y1 = Math.max(y0 + 2, yOf(e));
          o += '<rect class="fm-bar' + (isSel ? ' sel' : '') + '" data-pid="' + esc(it.pid) + '" x="' + x.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw + '" height="' + (y1 - y0).toFixed(1) + '" fill="' + (m.open ? 'url(#mOpen' + sc + ')' : col) + '" fill-opacity="' + (dim ? .2 : isSel ? 1 : .9) + '"' + (m.open ? ' data-open="1"' : '') + '><title>' + esc(nm + ' · ' + sc + (m.open ? ' · 끝난 해 기록 없음' : '')) + '</title></rect>';
          bars.push({ pid: it.pid, x0: x, x1: x + bw, y0: y0, y1: y1 });
        });
      });
      var drawn = c.list.length - c.over; shownN[sc] = drawn;
      sumTxt.push(sc + ' 막대 ' + drawn + '명' + (c.over ? ' 외 ' + c.over + '명' : '') + (c.list.length ? '(' + Math.floor(lo) + '–' + Math.ceil(hi) + ')' : ''));
    });
    flowM._evl = evLines; flowM._bars = bars; flowM._geo = { AXW: AXW, plotX1: plotX1, plotH: plotH, HEADH: HEADH };
    var hdr = '<div class="fm-ovhead" style="padding-left:' + AXW + 'px">' + scs.map(function (sc) { var st = C.schoolStyle(sc); return '<span class="fm-sch" data-fs="' + sc + '" role="button" tabindex="0" aria-label="' + esc(sc) + ' ' + shownN[sc] + '명, 이 학교만 확대" style="width:' + colW + 'px;margin-right:3px;border-color:' + st.color + '">' + C.glyphSvg(st.shape, 12, st.color) + ' ' + esc(sc) + ' <em>' + shownN[sc] + '</em>' + (overN[sc] ? '<b>외 ' + overN[sc] + '명</b>' : '') + '<i aria-hidden="true">›</i></span>'; }).join('') + '</div>';
    var foot = '<p class="fm-foot">막대 = 재직 기간(누르면 인물 정보) · 점선 막대 = 끝난 해 기록 없음 · 숫자 = 막대가 있는 사람 수 · 가로선 = 사건(누르면 이름) · 빗금 = 설립 전 · 점무늬 띠 = 학교 연차보고서를 아직 못 구한 기간' + (unknownN ? ' · 연도 미상 ' + unknownN + '명은 2020년대 확대 맨 아래' : '') + '</p>';
    flowM.innerHTML = '<div class="fm-ov">' + (hint ? '<p class="fm-hint">학교나 연도를 누르면 이름이 보입니다</p>' : '') + hdr + '<svg class="fm-ovsvg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="흐름도 전체 보기, 위가 1950 아래가 2026. ' + esc(sumTxt.join(', ')) + '. 10년 띠를 누르면 확대. ?는 시작 미상, ≤는 그해에는 이미 재직" width="' + cwid + '" height="' + plotH + '" viewBox="0 0 ' + cwid + ' ' + plotH + '">' + o + '</svg>' + foot + '</div>' + railHtml(HEADH, plotH);
    flowM.dataset.mode = 'overview'; flowM.dataset.bars = String(bars.length); flowM.dataset.plot = plotH + '/' + chei;
    var ovEl = flowM.querySelector('.fm-ov');
    if (wasZoom !== 0 && wasZoom != null) animIn(ovEl, 'fm-in-fade');
    flowM._fz = 0;
  }
  function hideToast() { var t = flowM && flowM.querySelector('.fm-toast'); if (t) t.remove(); clearTimeout(flowM._tt); }
  function showToast(l) {
    hideToast(); var d = document.createElement('div'); d.className = 'fm-toast'; d.setAttribute('role', 'status'); d.textContent = l.year + ' · ' + l.name; flowM.appendChild(d);
    flowM._tt = setTimeout(hideToast, 3000);
  }
  function overviewTap(ev) {
    var sv = flowM.querySelector('.fm-ovsvg'); if (!sv || !flowM._bars) return; hideToast();
    var r = sv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (ev.detail === 0 || (!x && !y)) { var bd = ev.target.closest && ev.target.closest('.fm-band'); if (bd) A.setFlowZoom(+bd.dataset.dec); return; }
    var g0 = flowM._geo; if (x >= 0 && x < g0.AXW) { for (var di = 0; di < DECS.length; di++) { var y0 = (DECS[di] - 1950) / 77 * g0.plotH; if (y >= y0 && y <= y0 + 22) { hideToast(); flowM._bandY = y + g0.HEADH; A.setFlowZoom(DECS[di]); return; } } }   // 왼쪽 연도 이름 칸(그 10년 단추 22px)은 사건선보다 띠가 먼저
    var best = null, bd2 = 1e9, ln = null, ld = 1e9;
    flowM._bars.forEach(function (b) { var dx = x < b.x0 ? b.x0 - x : x > b.x1 ? x - b.x1 : 0, dy = y < b.y0 ? b.y0 - y : y > b.y1 ? y - b.y1 : 0, dd = Math.hypot(dx, dy); if (dd <= 12 && dd < bd2) { bd2 = dd; best = b; } });
    (flowM._evl || []).forEach(function (l) { var dd = Math.abs(y - l.y); if (dd <= 12 && x <= flowM._geo.plotX1 && dd < ld) { ld = dd; ln = l; } });

    if (best && (!ln || bd2 <= 6)) { hideToast(); A.select('person', best.pid); return; }
    if (ln) { showToast(ln); return; }
    var g = flowM._geo; if (y < 0 || y > g.plotH || x > g.plotX1) return;
    var yr = 1950 + y / g.plotH * 77; flowM._bandY = y + g.HEADH; A.setFlowZoom(decOf(yr));
  }
  function railBind() {
    var drag = null;
    function yearAt(ev, rl) { var r = rl.getBoundingClientRect(); var f = Math.max(0, Math.min(.9999, (ev.clientY - r.top) / r.height)); return 1950 + f * 77; }
    function hlBand(rl, yr) { var hb = rl.querySelector('.fm-hlband'); if (!hb) return; var dc = decOf(yr); flowM.querySelectorAll('.fm-band').forEach(function (g) { g.classList.toggle('hl', +g.dataset.dec === dc); }); hb.style.display = 'block'; hb.style.top = ((dc - 1950) / 77 * 100) + '%'; hb.style.height = (10 / 77 * 100) + '%'; }
    flowM.addEventListener('pointerdown', function (ev) {
      var rl = ev.target.closest && ev.target.closest('.fm-rail'); if (!rl) return;
      drag = { id: ev.pointerId, rl: rl }; try { rl.setPointerCapture(ev.pointerId); } catch (e) {}
      rl.classList.add('drag'); hlBand(rl, yearAt(ev, rl)); ev.preventDefault();
    });
    flowM.addEventListener('pointermove', function (ev) { if (!drag || ev.pointerId !== drag.id) return; hlBand(drag.rl, yearAt(ev, drag.rl)); });
    function end(ev, cancel) {
      if (!drag || ev.pointerId !== drag.id) return; var rl = drag.rl, yr = yearAt(ev, rl); drag = null; rl.classList.remove('drag');
      if (cancel) return;
      var dc = decOf(yr);
      if (!A.state.fz) { var g = flowM._geo; flowM._bandY = g ? g.HEADH + (yr - 1950) / 77 * g.plotH : null; A.fyYear = Math.floor(yr); A.setFlowZoom(dc); }
      else { A.fyYear = Math.floor(yr); if (dc !== A.state.fz) A.setFlowZoom(dc); else renderZoom([]); }
    }
    flowM.addEventListener('pointerup', function (ev) { end(ev, false); });
    flowM.addEventListener('pointercancel', function (ev) { end(ev, true); });
  }
  function render(changed) {
    if (flowM) { var nrw = isNarrowFlow(); flowM.hidden = !nrw; if (nrw) { if (wrap) wrap.style.display = 'none'; if (A.state.fz) renderZoom(changed); else if (A.state.sc && A.passSchool(A.state.sc)) renderSchool(); else renderOverview(changed); if (flowM.dataset.mode !== 'school') flowM._sk = ''; return; } if (wrap && wrap.style.display) wrap.style.display = ''; }
    var W = Math.max(600, Math.floor(wrap.clientWidth - 2));
    var items = buildItems();
    var f = A.state.filters;
    var concepts = f.interp ? M.tendencies.map(function (c) { return { c: c, info: M.conceptInfo(c.id) }; }).filter(function (x) { return x.info && x.info.range; }) : [];
    var availH = Math.max(300, wrap.clientHeight - 34);
    var route = A.routes[A.state.route] || null, sel = A.state.sel;
    if (changed && (changed.indexOf('sel') >= 0 || changed.indexOf('init') >= 0) && sel && sel.kind === 'person') {
      var tnn = M.tenures(sel.id); Object.keys(tnn).forEach(function (sc) { delete collapsed[sc]; });
    }
    if (changed && (changed.indexOf('route') >= 0 || changed.indexOf('init') >= 0) && route) {
      Object.keys(route.people || {}).forEach(function (pid) { var tr = M.tenures(pid); Object.keys(tr).forEach(function (sc) { delete collapsed[sc]; }); });
    }
    L = layout(W, items, concepts, f.interp);
    var xs = L.xs, hl = A.highlight();
    var VH = Math.max(L.total, availH);
    headSvg.setAttribute('width', W); headSvg.setAttribute('height', HH); headSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + HH); headSvg.style.marginBottom = (-HH) + 'px';
    svg.setAttribute('width', W); svg.setAttribute('height', VH); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + VH);
    var bottom = L.total - 6, o = defsSvg(W, VH), namesStart, tails = '', outside = {};
    var clipPaths = '<clipPath id="bandClip">' + L.bands.map(function (b) { return '<path d="' + b.path + '"/>'; }).join('') + '</clipPath>';
    o += clipPaths;
    o += '<rect width="' + W + '" height="' + VH + '" fill="' + P.paper + '"/>';
    o += '<rect width="' + W + '" height="' + VH + '" filter="url(#blotch)" opacity=".5" pointer-events="none"/><rect width="' + W + '" height="' + VH + '" filter="url(#paperTex)" opacity=".45" pointer-events="none"/>';

    var grid = '', over = '', hd = '<rect width="' + W + '" height="' + HH + '" fill="' + P.paper + '"/><rect width="' + W + '" height="' + HH + '" filter="url(#paperTex)" opacity=".45" pointer-events="none"/>';
    if (f.yr) { hd += '<rect x="' + xs(f.yr).toFixed(1) + '" y="0" width="' + (Math.min(xs(f.yr + 10), xs(2027)) - xs(f.yr)).toFixed(1) + '" height="' + HH + '" fill="' + P.brick + '" fill-opacity=".2"/>'; grid += '<rect x="' + xs(f.yr).toFixed(1) + '" y="' + HH + '" width="' + (Math.min(xs(f.yr + 10), xs(2027)) - xs(f.yr)).toFixed(1) + '" height="' + (bottom - HH) + '" fill="' + P.brick + '" fill-opacity=".1"/>'; }
    for (var y = 1950; y <= 2025; y += 5) { if (y === 2025) { var x25 = xs(y).toFixed(1); grid += '<line x1="' + x25 + '" x2="' + x25 + '" y1="' + HH + '" y2="' + bottom + '" stroke="' + P.ink + '" stroke-opacity=".15" stroke-width=".8"/>'; over += '<line x1="' + x25 + '" x2="' + x25 + '" y1="0" y2="' + bottom + '" stroke="' + P.paper + '" stroke-opacity=".15" stroke-width=".8"/>'; hd += '<line x1="' + x25 + '" x2="' + x25 + '" y1="29" y2="' + HH + '" stroke="' + P.ink + '" stroke-opacity=".15" stroke-width=".8"/>'; continue; }
      var x = xs(y).toFixed(1), major = y % 10 === 0;
      grid += '<line x1="' + x + '" x2="' + x + '" y1="' + HH + '" y2="' + bottom + '" stroke="' + P.ink + '" stroke-opacity="' + (major ? .32 : .15) + '" stroke-width="' + (major ? 1.3 : .8) + '"/>';
      over += '<line x1="' + x + '" x2="' + x + '" y1="0" y2="' + bottom + '" stroke="' + P.paper + '" stroke-opacity="' + (major ? .3 : .15) + '" stroke-width="' + (major ? 1.2 : .8) + '"/>';
      hd += '<line x1="' + x + '" x2="' + x + '" y1="' + (major ? 22 : 29) + '" y2="' + HH + '" stroke="' + P.ink + '" stroke-opacity="' + (major ? .32 : .15) + '" stroke-width="' + (major ? 1.3 : .8) + '"/>';
      if (major) hd += '<text x="' + x + '" y="17" text-anchor="middle" font-size="15" font-weight="700" fill="' + P.ink + '">' + y + '</text>';
      else hd += '<text x="' + x + '" y="26" text-anchor="middle" font-size="10" fill="' + P.muted + '">' + y + '</text>';
    }
    { var x26 = xs(2026.5).toFixed(1);
      grid += '<line x1="' + x26 + '" x2="' + x26 + '" y1="' + HH + '" y2="' + bottom + '" stroke="' + P.ink + '" stroke-opacity=".32" stroke-width="1.3" stroke-dasharray="4 4"/>';
      over += '<line x1="' + x26 + '" x2="' + x26 + '" y1="0" y2="' + bottom + '" stroke="' + P.paper + '" stroke-opacity=".3" stroke-width="1.2"/>';
      hd += '<line x1="' + x26 + '" x2="' + x26 + '" y1="22" y2="' + HH + '" stroke="' + P.ink + '" stroke-opacity=".32" stroke-width="1.3" stroke-dasharray="4 4"/><text x="' + x26 + '" y="36" text-anchor="end" font-size="13" font-weight="700" fill="' + P.ink + '">2026</text>'; }
    o += grid;

    var stripTxt = '';
    L.bands.forEach(function (b) {
      var st = C.schoolStyle(b.school);
      o += '<g filter="url(#ink)"><path d="' + b.path + '" fill="' + P.ink + '"/></g>';
      b.gaps.forEach(function (g) { o += '<line x1="' + g[0] + '" x2="' + g[1] + '" y1="' + b.center + '" y2="' + b.center + '" stroke="' + P.ink + '" stroke-width="2.2" stroke-dasharray="1.5 5" stroke-linecap="round" opacity=".75"/>'; });
      var oid = schoolOrg[b.school];
      o += '<g class="flow-bandlab" data-org="' + esc(oid || '') + '" tabindex="0" role="button" aria-label="' + esc(b.school) + ' 기관 정보" style="cursor:pointer"><title>' + esc(st.label) + ' · 검은 면의 폭 = 그 무렵 이름이 놓인 재직 인원</title>' +
        '<rect x="0" y="' + (b.center - 17) + '" width="' + (mL - 4) + '" height="30" fill="transparent"/><path d="' + C.glyphPath(st.shape, 11, b.center - 2, 6.5) + '" fill="' + st.color + '" stroke="' + P.ink + '" stroke-width="1"/>' +
        '<text x="24" y="' + (b.center + 7) + '" font-size="21" font-weight="700" fill="' + P.ink + '" letter-spacing=".5">' + esc(b.school) + '</text></g>';

      var tx = mL - 14, ty = b.center - 2, col = !!b.collapsed;
      o += '<g class="flow-bandtog" data-school="' + esc(b.school) + '" tabindex="0" role="button" aria-expanded="' + (col ? 'false' : 'true') + '" aria-label="' + esc(b.school) + ' 줄 ' + (col ? '펼치기' : '접기') + '" style="cursor:pointer"><title>' + esc(b.school) + ' 줄 ' + (col ? '펼치기' : '접기') + ' (이름 ' + b.all.length + '명)</title>' +
        '<circle cx="' + tx + '" cy="' + ty + '" r="10" fill="' + P.paper + '" stroke="' + P.ink + '" stroke-width="1.8"/>' +
        '<path d="' + (col ? 'M' + (tx - 2.5) + ' ' + (ty - 4.5) + 'l5 4.5 -5 4.5' : 'M' + (tx - 4.5) + ' ' + (ty - 2.5) + 'l4.5 5 4.5 -5') + '" fill="none" stroke="' + P.ink + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>';
      if (b.collapsed) {
        var nh = 0; if (hl.kind) b.all.forEach(function (it) { if (hl.has(it.pid)) nh++; });
        stripTxt += '<text class="flow-strip" x="' + (mL + 10) + '" y="' + (b.center + 4.5) + '" font-size="12.5" font-weight="600" letter-spacing=".06em" fill="' + P.paper + '" pointer-events="none">' + b.all.length + '명 · 접힘' + (nh ? ' · 강조 ' + nh + '명' : '') + '</text>';
      }
    });
    o += '<g clip-path="url(#bandClip)">' + over + '</g>' + stripTxt;

    var evs = M.nodes.filter(function (n) { return n.kind === 'event' && n.year; }).sort(function (a, b) { return a.year - b.year; });
    var evNum = {}; evs.forEach(function (e, i) { evNum[e.id] = i + 1; });
    var evX = function (e) { return xs(+e.year + .5); };
    var definingEv = {}; M.tendencies.forEach(function (c) { (c.defining_events || []).forEach(function (id) { definingEv[id] = 1; }); });
    evs.forEach(function (e) {
      var x = evX(e).toFixed(1), act = hl.kind && hl.has(e.id), dim = hl.kind && !act;
      o += '<g opacity="' + (dim ? .22 : 1) + '"><line x1="' + x + '" x2="' + x + '" y1="' + HH + '" y2="' + bottom + '" stroke="' + (definingEv[e.id] ? P.brick : P.ink) + '" stroke-width="' + (act ? 2.2 : 1.2) + '" stroke-opacity="' + (definingEv[e.id] ? .75 : .5) + '"/>' +
        '<g clip-path="url(#bandClip)"><line x1="' + x + '" x2="' + x + '" y1="0" y2="' + bottom + '" stroke="' + P.paper + '" stroke-width="' + (act ? 1.8 : 1) + '" stroke-opacity=".55"/></g></g>';
    });

    L.concepts.forEach(function (cc) {
      var cid = cc.c.id, dim = hl.kind && !hl.has(cid);
      o += '<g opacity="' + (dim ? .3 : 1) + '" class="flow-blob" data-c="' + esc(cid) + '">';
      L.bands.forEach(function (b) {
        var rects = [];
        b.items.forEach(function (it) { if (it.inC === cid) rects.push({ x: it.x0 - 7, y: it.rc - 14, w: it.tw + 14, h: 25 }); });
        if (rects.length) o += blobSvg(cid + '-' + b.school, cid, rects);
      });
      o += '</g>';
    });

    namesStart = o.length;
    var curOnly = !!f.current, yr = f.yr || 0, inYr = {};
    if (yr) items.forEach(function (it) { it.segs.forEach(function (s) { var a = s.a != null ? s.a : s.b, b = s.b != null ? s.b : (it.cur ? 2027 : s.a + .01); if (a < yr + 10 && b > yr) inYr[it.pid] = 1; }); });
    var focusDim = function (pid) { if (curOnly && !A.isCurrent(pid)) return ' dimc'; if (yr && !inYr[pid] && !(sel && sel.id === pid)) return ' dimc'; if (!hl.kind) return ''; if (hl.has(pid)) return ''; return route ? ' dimr' : ' dims'; };
    L.bands.forEach(function (b) {
      b.items.forEach(function (it) {
        var p = M.byId[it.pid], isel = sel && sel.kind === 'person' && sel.id === it.pid, segs = '', rc = it.rc;
        it.segs.forEach(function (s) {
          var cs = C.confStyle(s.conf), op = cs.opacity, sw = s.conf === 'A' ? 2 : s.conf === 'B' ? 1.7 : 1.4, ly = rc + 6;
          var lec = s.role === 'lecturer' || s.role === 'guest_lecturer', lda = '';
          if (lec) { sw = Math.max(1, sw * .55); lda = ' stroke-dasharray="4 3"'; }
          var xa = xs(s.da), xb = xs(s.db);
          if (s.point) {
            var px = xs(s.a);
            segs += (s.ab === 'inferred' || s.bb === 'inferred') ? '<path d="M' + px + ' ' + (ly - 4) + 'L' + (px + 4) + ' ' + ly + 'L' + px + ' ' + (ly + 4) + 'L' + (px - 4) + ' ' + ly + 'Z" fill="none" stroke="' + P.paper + '" stroke-width="1.3" opacity="' + op + '"/>'
              : '<path d="M' + px + ' ' + (ly - 4) + 'L' + (px + 4) + ' ' + ly + 'L' + px + ' ' + (ly + 4) + 'L' + (px - 4) + ' ' + ly + 'Z" fill="' + P.paper + '" opacity="' + op + '"/>';
            return;
          }
          var ka = s.a != null ? xs(s.a) : xb, kb = s.b != null ? xs(s.b) : xa, len = kb - ka, cap = Math.min(22, Math.max(6, len * .3)), g = '';
          if (s.a != null && s.b != null) {
            var sa = ka, sb = kb;
            if (s.ab === 'inferred') { sa = ka + cap; g += '<line x1="' + ka + '" x2="' + sa + '" y1="' + ly + '" y2="' + ly + '" stroke="' + P.paper + '" stroke-width="' + sw + '" stroke-dasharray="3 3"/>'; }
            if (s.bb === 'inferred') { sb = kb - cap; g += '<line x1="' + sb + '" x2="' + kb + '" y1="' + ly + '" y2="' + ly + '" stroke="' + P.paper + '" stroke-width="' + sw + '" stroke-dasharray="3 3"/>'; }
            if (sb > sa) g += '<line x1="' + sa + '" x2="' + sb + '" y1="' + ly + '" y2="' + ly + '" stroke="' + P.paper + '" stroke-width="' + sw + '"' + lda + '/>';
          } else if (s.b == null) {
            var n = 6, w = (xb - ka) / n;
            for (var i = 0; i < n; i++) g += '<line x1="' + (ka + i * w) + '" x2="' + (ka + (i + 1) * w - .5) + '" y1="' + ly + '" y2="' + ly + '" stroke="' + P.paper + '" stroke-width="' + sw + '" opacity="' + ((1 - i / n) * (i === 0 ? 1 : .85)) + '"/>';
          } else {
            var n2 = 6, w2 = (kb - xa) / n2;
            for (var k = 0; k < n2; k++) g += '<line x1="' + (xa + k * w2) + '" x2="' + (xa + (k + 1) * w2 - .5) + '" y1="' + ly + '" y2="' + ly + '" stroke="' + P.paper + '" stroke-width="' + sw + '" opacity="' + ((k + 1) / n2) + '"/>';
          }
          if (s.type === 'directed') {      // 장(長)을 지낸 기간: 굵은 테두리 상자(색이 아니라 모양으로 구분)
            var d0 = Math.min(ka, kb), d1 = Math.max(ka, kb); if (!(d1 - d0 > 4)) { d0 -= 3; d1 += 3; }
            g += '<rect class="flow-directed" x="' + d0 + '" y="' + (ly - 4) + '" width="' + (d1 - d0) + '" height="8" fill="none" stroke="' + P.paper + '" stroke-width="1.8"><title>장(長)을 지냄</title></rect>';
          }
          segs += '<g opacity="' + op + '">' + g + '</g>';
        });
        var w = Math.max(it.r - it.x0, it.ext), mk = '', mi = 0;
        L.concepts.forEach(function (cc) {
          if (!cc.info.members[it.pid] || it.inC === cc.c.id) return;
          var cs = C.conceptStyle(cc.c.id), mx = it.x0 - 12 - mi * 14;
          outside[cc.c.id] = (outside[cc.c.id] || 0) + 1; mi++;
          mk += '<g class="flow-outside" data-c="' + esc(cc.c.id) + '"><title>' + esc(cc.c.name) + ' 구성원(귀속) — 기간 밖 위치</title><circle cx="' + mx.toFixed(1) + '" cy="' + (rc - 2) + '" r="6" fill="' + P.ink + '" opacity=".85"/><circle cx="' + mx.toFixed(1) + '" cy="' + (rc - 2) + '" r="6" fill="url(#hat-' + cc.c.id + ')" stroke="' + cs.color + '" stroke-width="1.8" stroke-dasharray="' + cs.dash + '" stroke-linecap="' + cs.cap + '"/></g>';
        });
        o += '<g class="lab flow-lab' + focusDim(it.pid) + '" data-pid="' + esc(it.pid) + '" tabindex="0" role="button" aria-label="' + esc(p.name) + '">' +
          '<title>' + esc(p.name) + (p.name_ko ? ' · ' + esc(p.name_ko) : '') + ' · ' + it.school + ' · ' + (AAOS.state.filters.sz === 'desc' ? '후속 계보 ' + it.cnt + '명' : '기록된 관계 ' + M.degree(it.pid) + '건') + '</title>' +
          '<rect class="hit" x="' + (it.x0 - 4).toFixed(1) + '" y="' + (rc - 14) + '" width="' + (w + 8).toFixed(1) + '" height="24" fill="' + (isel ? 'rgba(241,234,216,.2)' : 'transparent') + '" stroke="' + (isel ? P.paper : 'none') + '" stroke-width="1.6" rx="5"/>' +
          '<text x="' + it.x0.toFixed(1) + '" y="' + (rc + 2) + '" font-size="' + it.size + '" font-weight="600" letter-spacing=".02em" fill="' + P.paper + '" stroke="' + P.ink + '" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke">' + esc(it.text) + '</text>' + curTag(it) + mk + segs + '</g>';
      });
    });
    svg.setAttribute('data-outside', JSON.stringify(outside));

    var strongSet = {}; hl.edges.forEach(function (e) { strongSet[e._k || (e._k = e.source_id + '|' + e.type + '|' + e.target + '|' + e.from)] = e; });
    var isStrong = function (e) { return !!strongSet[e._k || (e._k = e.source_id + '|' + e.type + '|' + e.target + '|' + e.from)]; };
    var lines = '', evLines = '', anyStrong = hl.edges.length > 0;
    var relC = [], selP = sel && sel.kind === 'person' ? sel.id : null;
    var tagBy = {}; L.tags.forEach(function (t) { tagBy[t.cc.c.id] = t; });
    M.edges.forEach(function (e) {
      var strong = isStrong(e);
      var isGen = (GEN[e.type] || e.type === 'associated_with') && M.byId[e.target] && M.byId[e.target].kind === 'person' && M.byId[e.source_id].kind === 'person';
      var isEv = M.byId[e.target] && M.byId[e.target].kind === 'event' && M.byId[e.source_id].kind === 'person' && (e.type === 'participated_in' || e.type === 'curated');
      var isCon = e.type === 'associated_with' && M.byId[e.target] && M.byId[e.target].kind === 'concept';
      if (!isGen && !isEv && !isCon) return;
      if (!A.passEdge(e)) return;
      if (!strong && !isGen) return;
      if (yr && !strong && !inYr[e.source_id] && !inYr[e.target]) return;
      if (curOnly && !strong && !A.isCurrent(e.source_id) && !A.isCurrent(e.target)) return;
      var la = L.byPid[e.source_id]; if (!la) return;
      var a, b, lw, op, dash, cap;
      var st = C.lineStyle(e);
      if (isGen) {
        var lb = L.byPid[e.target]; if (!lb) return;
        var pr = pickPair(la, lb); if (!pr || pr[0] === pr[1]) return;
        var ea = edgePt(pr[0], pr[1]), eb = edgePt(pr[1], pr[0]); a = ea; b = eb;
      } else if (isEv) {
        var ev = M.byId[e.target], ex = evX(ev), ia = nearestItem(la, ex); if (!ia) return;
        a = { x: Math.min(Math.max(ia.x0 + 4, ex - 40), ia.x0 + ia.tw), y: ia.rc - ia.size * .85 - 3, dir: 'u' }; b = { x: ex, y: HH, dir: 'd' };
      } else {
        var t = tagBy[e.target]; if (!t) return;
        var r = t.cc.info.range, ia2 = nearestItem(la, xs((r.a + r.b) / 2)); if (!ia2) return;
        a = { x: ia2.x0 + 6, y: ia2.rc - ia2.size * .85 - 3, dir: 'u' }; b = { x: xs((r.a + Math.min(r.b, r.a + 1)) / 2), y: L.barY + 4, dir: 'd' };
      }
      var cv = curve(a, b, a.dir, b.dir), d = cv.d;
      var sop = (STRONG_OP[e.conf] || .6), fop = (FAINT_OP[e.conf] || .13) * (anyStrong ? .55 : 1);
      var wdt = strong ? st.width + .4 : 1.3 + (e.conf === 'A' ? .5 : 0);
      var dsh = st.dash ? ' stroke-dasharray="' + (strong ? '2 4.5' : '1.6 4') + '" stroke-linecap="round"' : '';
      var seg = (strong ? '<path d="' + d + '" fill="none" stroke="' + P.paper + '" stroke-width="' + (wdt + 3.2) + '" stroke-opacity=".85" stroke-linecap="round"/>' : '') +
        '<path d="' + d + '" fill="none" stroke="' + (strong ? P.brick : P.brickL) + '" stroke-width="' + wdt + '" stroke-opacity="' + (strong ? sop : fop) + '"' + dsh + '/>';
      if (strong && isGen && !SYMM[e.type]) {
        var tx2 = b.x - cv.p2.x, ty2 = b.y - cv.p2.y, tl = Math.sqrt(tx2 * tx2 + ty2 * ty2) || 1; tx2 /= tl; ty2 /= tl;
        var hl2 = 7.5, hw = 3.6, bxx = b.x - tx2 * hl2, byy = b.y - ty2 * hl2;
        tails += '<path class="flow-arrowhead" d="M' + b.x.toFixed(1) + ' ' + b.y.toFixed(1) + 'L' + (bxx - ty2 * hw).toFixed(1) + ' ' + (byy + tx2 * hw).toFixed(1) + 'L' + (bxx + ty2 * hw).toFixed(1) + ' ' + (byy - tx2 * hw).toFixed(1) + 'Z" fill="' + P.brick + '" stroke="' + P.paper + '" stroke-width="1" stroke-linejoin="round" paint-order="stroke"/>';
      }
      if (strong) lines += seg; else evLines += seg;
      if (selP && strong && (e.source_id === selP || e.target === selP)) relC.push({ e: e, cv: cv });
    });
    var chips = relChips(relC, selP, W);
    o = o.slice(0, namesStart) + '<g pointer-events="none">' + evLines + lines + '</g>' + o.slice(namesStart) + '<g pointer-events="none">' + tails + '</g>' + chips;

    evs.forEach(function (e) {
      var x = evX(e), act = hl.kind && hl.has(e.id), dim = hl.kind && !act, filled = !!definingEv[e.id], isel = sel && sel.kind === 'event' && sel.id === e.id;
      var r0 = act || isel ? 14.5 : 13, ei = evs.indexOf(e), nx = evs[ei + 1], pv = evs[ei - 1], yAnch = 'middle', yx = x;
      if (nx && evX(nx) - x < 36) { yAnch = 'end'; yx = x + 5; } else if (pv && x - evX(pv) < 36) { yAnch = 'start'; yx = x - 5; }
      hd += '<g class="flow-ev' + (dim ? ' dimr' : '') + '" data-e="' + esc(e.id) + '" tabindex="0" role="button" aria-label="' + esc(e.year) + ' ' + esc(e.name) + '" style="cursor:pointer"><title>' + evNum[e.id] + ' · ' + esc(e.year) + ' · ' + esc(e.name) + '</title>' +
        '<path d="' + C.glyphPath('diamond', x, EVY, r0) + '" fill="' + (filled ? P.brick : P.paper) + '" stroke="' + (filled ? P.brick : P.ink) + '" stroke-width="' + (isel ? 3.2 : 2) + '"/>' +
        '<text x="' + x.toFixed(1) + '" y="' + (EVY + 5.2) + '" text-anchor="middle" font-size="15" font-weight="700" fill="' + (filled ? P.paper : P.ink) + '">' + evNum[e.id] + '</text>' +
        '<text class="ko" x="' + yx.toFixed(1) + '" y="' + (EVY + 27) + '" text-anchor="' + yAnch + '" font-size="11" font-weight="700" fill="' + P.ink + '" stroke="' + P.paper + '" stroke-width="3" paint-order="stroke">' + esc(e.year) + '</text></g>';
    });

    L.tags.forEach(function (t) {
      var c = t.cc.c, info = t.cc.info, r = info.range, st = t.st, dim = hl.kind && !hl.has(c.id), isel = sel && sel.kind === 'concept' && sel.id === c.id;
      var bx0 = xs(r.a), bx1 = xs(r.b), by = L.barY;
      o += '<g class="flow-con' + (dim ? ' dimr' : '') + '" data-c="' + esc(c.id) + '" tabindex="0" role="button" aria-expanded="' + (t.open ? 'true' : 'false') + '" aria-label="' + esc(c.name) + ' 경향 설명 ' + (t.open ? '접기' : '펼치기') + '" style="cursor:pointer"><title>' + esc(c.name) + ' · 사실의 기간 ' + r.from + '–' + r.to + ' (귀속 연도는 위치에 쓰지 않음)</title>';

      var lx = Math.min(Math.max(t.x + 26, bx0), t.x + t.w - 10);
      o += '<path d="M' + lx.toFixed(1) + ' ' + (t.y + t.h) + ' C' + lx.toFixed(1) + ' ' + (by - 4) + ' ' + ((bx0 + bx1) / 2).toFixed(1) + ' ' + (t.y + t.h + 4) + ' ' + ((bx0 + bx1) / 2).toFixed(1) + ' ' + (by - 2) + '" fill="none" stroke="' + st.color + '" stroke-width="1.3" stroke-dasharray="1 4" stroke-linecap="round"/>';
      o += '<line x1="' + bx0.toFixed(1) + '" x2="' + bx0.toFixed(1) + '" y1="' + by + '" y2="' + bottom + '" stroke="' + st.light + '" stroke-opacity=".5" stroke-width="1.1" stroke-dasharray="2 4"/>' +
        '<line x1="' + bx1.toFixed(1) + '" x2="' + bx1.toFixed(1) + '" y1="' + by + '" y2="' + bottom + '" stroke="' + st.light + '" stroke-opacity=".5" stroke-width="1.1" stroke-dasharray="2 4"/>';
      if (st.pattern === 'diag')
        o += '<rect x="' + bx0.toFixed(1) + '" y="' + (by - 4) + '" width="' + Math.max(3, bx1 - bx0).toFixed(1) + '" height="8" fill="url(#bar-' + c.id + ')" stroke="' + st.color + '" stroke-width="1.4"/>' +
          '<line x1="' + bx0.toFixed(1) + '" x2="' + bx0.toFixed(1) + '" y1="' + (by - 9) + '" y2="' + (by + 9) + '" stroke="' + st.color + '" stroke-width="2.4"/><line x1="' + bx1.toFixed(1) + '" x2="' + bx1.toFixed(1) + '" y1="' + (by - 9) + '" y2="' + (by + 9) + '" stroke="' + st.color + '" stroke-width="2.4"/>';
      else
        o += '<line x1="' + bx0.toFixed(1) + '" x2="' + bx1.toFixed(1) + '" y1="' + by + '" y2="' + by + '" stroke="' + st.color + '" stroke-width="5" stroke-dasharray="0.1 6.5" stroke-linecap="round"/>' +
          '<circle cx="' + bx0.toFixed(1) + '" cy="' + by + '" r="5.2" fill="' + P.paper + '" stroke="' + st.color + '" stroke-width="2.2"/><circle cx="' + bx1.toFixed(1) + '" cy="' + by + '" r="5.2" fill="' + P.paper + '" stroke="' + st.color + '" stroke-width="2.2"/>';
      o +=
        '<text class="ko" x="' + ((bx0 + bx1) / 2).toFixed(1) + '" y="' + (by - 11) + '" text-anchor="middle" font-size="11" font-weight="700" fill="' + P.ink + '" stroke="' + P.paper + '" stroke-width="3" paint-order="stroke">' + r.from + '–' + r.to + '</text>';
      // 접힌 라벨: 점선 테두리 알약 + 빗금 견본 (해석 층). 누르면 설명 상자가 펼쳐진다.
      o += '<rect x="' + t.x.toFixed(1) + '" y="' + t.y + '" width="' + t.w.toFixed(1) + '" height="' + t.h + '" rx="13" fill="' + P.paper + '" stroke="' + st.color + '" stroke-width="' + (isel ? 3 : 1.8) + '" stroke-dasharray="' + st.dash + '" stroke-linecap="' + st.cap + '"/>' +
        '<rect x="' + (t.x + 8) + '" y="' + (t.y + 6) + '" width="30" height="13" rx="6.5" fill="' + P.ink + '" opacity=".78"/>' +
        '<rect x="' + (t.x + 8) + '" y="' + (t.y + 6) + '" width="30" height="13" rx="6.5" fill="url(#hat-' + c.id + ')" stroke="' + st.color + '" stroke-width="1.2" stroke-dasharray="' + st.dash + '" stroke-linecap="' + st.cap + '"/>' +
        '<text x="' + (t.x + 46) + '" y="' + (t.y + 19) + '" font-size="16.5" font-weight="700" letter-spacing=".04em" fill="' + P.ink + '">' + esc(c.name.toUpperCase()) + '</text>' +
        '<text class="ko" x="' + (t.x + 46 + textW(c.name.toUpperCase(), 16.5) + 8).toFixed(1) + '" y="' + (t.y + 18.5) + '" font-size="11.5" font-weight="700" fill="' + P.muted + '">' + esc(c.name_ko || '') + ' · 해석 층</text>' +
        '<path d="' + (t.open ? 'M' + (t.x + t.w - 20) + ' ' + (t.y + 15) + 'l5 -5 5 5' : 'M' + (t.x + t.w - 20) + ' ' + (t.y + 10) + 'l5 5 5 -5') + '" fill="none" stroke="' + P.ink + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
      o += '</g>';
    });

    L.tags.forEach(function (t) {
      if (!t.open) return;
      var c = t.cc.c, st = t.st, yy = t.y + t.h + 4;
      o += '<g class="flow-conbox" data-c="' + esc(c.id) + '"><rect x="' + t.ox.toFixed(1) + '" y="' + yy + '" width="' + t.ow + '" height="' + t.oh.toFixed(1) + '" rx="6" fill="' + P.paper + '" stroke="' + st.color + '" stroke-width="1.8" stroke-dasharray="' + st.dash + '" stroke-linecap="' + st.cap + '"/>';
      yy += 20;
      t.lines.forEach(function (ln) {
        ln.t.forEach(function (s2) {
          o += '<text class="ko" x="' + (t.ox + 11) + '" y="' + yy + '" font-size="11.5" ' + (ln.cls === 'h' ? 'font-weight="700"' : '') + ' fill="' + (ln.cls === 'm' ? P.muted : P.ink) + '">' + esc(s2) + '</text>';
          yy += 14.2;
        });
        yy += 2;
      });
      o += '</g>';
    });
    svg.innerHTML = o;
    hd += densityStrip(xs);
    headSvg.innerHTML = hd + '<line x1="0" x2="' + W + '" y1="' + (HH - .75) + '" y2="' + (HH - .75) + '" stroke="' + P.ink + '" stroke-opacity=".55" stroke-width="1.5"/>';
    measure();

    var un = M.people.filter(function (p) {
      if (A.isListOnly(p.id)) return false;
      var tn = M.tenures(p.id), has = false;
      Object.keys(tn).forEach(function (sc) { tn[sc].forEach(function (s) { if (s.type !== 'founded' && (s.a != null || s.b != null)) has = true; }); });
      return !has;
    });
    var lo = outPeople().length, loSp = outSplit();
    unplacedEl.innerHTML = (lo ? '<div class="flow-curnote">흐름도 밖에 둔 인물 ' + lo + '명(현직 ' + loSp.cur.length + ' · 그 밖 ' + loSp.other.length + ') · 다른 인물과 이어진 기록이 없거나 재직이 모두 1950년 이전인 사람 · <button type="button" class="flow-curopen" data-curopen>흐름도 밖 인물 열기</button></div>' : '') + '<details><summary>흐름도에 배치하지 않은 인물 ' + un.length + '명 (재직 연도가 데이터에 없음)</summary>' + un.map(function (p) { return '<a class="name" data-pid="' + esc(p.id) + '" tabindex="0">' + esc(p.name) + '</a>'; }).join(', ') + '</details>';

    if (changed && (changed.indexOf('sel') >= 0 || changed.indexOf('init') >= 0) && sel && sel.kind === 'person' && !(changed.indexOf('init') < 0 && window.matchMedia && window.matchMedia('(max-width:800px)').matches)) {
      var its = L.byPid[sel.id];
      if (its && its.length) { var yy2 = its[0].rc, vis = wrap.scrollTop; if (yy2 < vis + HH + 30 || yy2 > vis + wrap.clientHeight - 80) wrap.scrollTop = Math.max(0, yy2 - wrap.clientHeight / 2); }
      if (its && its.length && wrap.scrollWidth > wrap.clientWidth + 2) {
        var ix = its[0].x0, iw = Math.max(its[0].r - its[0].x0, its[0].tw || 0), cw = wrap.clientWidth, sl = wrap.scrollLeft;
        if (ix - 8 < sl || ix + iw + 8 > sl + cw) wrap.scrollLeft = Math.max(0, Math.min(wrap.scrollWidth - cw, ix - Math.max(12, (cw - iw) / 2)));
      }
    }
    if (scrollTo) {
      var tb = L.bands.filter(function (b) { return b.school === scrollTo; })[0]; scrollTo = null;
      if (tb) wrap.scrollTop = Math.max(0, tb.top - HH - 4);
    }
  }

  function densityStrip(xs) {
    var d = A.meta && A.meta.density; if (!d) return '';
    var gmax = 1; Object.keys(d.schools).forEach(function (s) { gmax = Math.max(gmax, d.schools[s].max); });
    var o = '<defs><pattern id="noAnnals" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="' + P.paper + '"/><line x1="0" y1="0" x2="0" y2="5" stroke="' + P.ink + '" stroke-width="1.3"/></pattern></defs>';
    var rows = C.schools.filter(function (s) { return d.schools[s]; });
    rows.forEach(function (sc, ri) {
      var y = STRIP_Y + ri * (STRIP_H + STRIP_GAP), firstThin = true;
      o += '<text x="' + (mL - 8) + '" y="' + (y + STRIP_H - 1.5) + '" text-anchor="end" font-size="9.5" font-weight="700" fill="' + P.ink + '" letter-spacing=".4">' + esc(sc) + '</text>';
      var cur = (d.current_by_school || {})[sc] || 0, preDone = false;
      d.decades.forEach(function (dec, i) {
        var c = d.schools[sc].cells[i], x0 = xs(dec), x1 = xs(Math.min(dec + 10, Y1)), w = x1 - x0, fy = d.schools[sc].founded;
        if (c.pre) {
          var ptip = sc + ' ' + dec + '년대: 설립 전 (' + fy + ')';
          o += '<g class="flow-dens" tabindex="0" role="img" aria-label="' + esc(ptip) + '"><title>' + esc(ptip) + '</title><rect x="' + x0.toFixed(1) + '" y="' + y + '" width="' + (w - 1).toFixed(1) + '" height="' + STRIP_H + '" fill="none" stroke="none" pointer-events="all"/>';
          if (!preDone) { preDone = true; o += '<text x="' + (x0 + 3).toFixed(1) + '" y="' + (y + STRIP_H - 2) + '" font-size="8" fill="' + P.muted + '" pointer-events="none">설립 전 (' + fy + ')</text>'; }
          o += '</g>'; return;
        }
        var rosterGap = dec === d.decades[d.decades.length - 1] && c.thin && cur > 0;
        var tip = sc + ' ' + dec + '년대: 기록 ' + c.n + '건' + (rosterGap ? ' · 현직 명단 ' + cur + '명(시작 연도 미상)' : c.thin ? ' (자료 엷음: 그 학교 최대 칸의 25% 미만)' : '') + (c.partial ? ' · ' + fy + '년 설립, 그 앞은 설립 전' : '');
        o += '<g class="flow-dens" tabindex="0" role="img" aria-label="' + esc(tip) + '"><title>' + esc(tip) + '</title>' +
          '<rect x="' + x0.toFixed(1) + '" y="' + y + '" width="' + (w - 1).toFixed(1) + '" height="' + STRIP_H + '" fill="' + (rosterGap ? P.paper : P.ink) + '" fill-opacity="' + (rosterGap ? 1 : (.07 + .86 * c.n / gmax).toFixed(3)) + '"' +
          (rosterGap ? ' stroke="' + P.brick + '" stroke-width="1.4" stroke-dasharray="5 1.5 1 1.5"' : c.thin ? ' stroke="' + P.ink + '" stroke-opacity=".75" stroke-width="1" stroke-dasharray="2.5 2"' : ' stroke="' + P.ink + '" stroke-opacity=".25" stroke-width=".6"') + '/>';
        if (rosterGap) o += '<text x="' + (x0 + 3).toFixed(1) + '" y="' + (y + STRIP_H - 2) + '" font-size="8" font-weight="700" fill="' + P.brick + '" pointer-events="none">' + (w >= 38 ? '연도 미상' : '?') + '</text>';
        else if (c.thin && firstThin) { firstThin = false; o += '<text x="' + (x0 + 3).toFixed(1) + '" y="' + (y + STRIP_H - 2) + '" font-size="8" font-weight="600" fill="' + P.ink + '" pointer-events="none">자료 엷음</text>'; }
        o += '</g>';
      });
      var na = d.no_annals && d.no_annals[sc];
      if (na) {
        var a0 = xs(na[0]), a1 = xs(na[1] + 1), ntip = sc + ' ' + na[0] + '–' + na[1] + ': 연보 미확보(연차보고서 1995–2001을 아직 확보하지 못함)';
        o += '<g class="flow-dens" tabindex="0" role="img" aria-label="' + esc(ntip) + '"><title>' + esc(ntip) + '</title><rect x="' + a0.toFixed(1) + '" y="' + y + '" width="' + (a1 - a0).toFixed(1) + '" height="' + STRIP_H + '" fill="url(#noAnnals)" stroke="' + P.ink + '" stroke-width="1"/>' +
          '<text x="' + ((a0 + a1) / 2).toFixed(1) + '" y="' + (y + STRIP_H - 2) + '" text-anchor="middle" font-size="7.5" font-weight="700" fill="' + P.ink + '" stroke="' + P.paper + '" stroke-width="2.4" paint-order="stroke" pointer-events="none">연보 미확보</text></g>';
      }
    });
    return o;
  }

  function measure() {
    var bx = [], ov = 0, ao = 0;
    Array.prototype.forEach.call(svg.querySelectorAll('.flow-lab > text'), function (t) {
      var b = t.getBBox(), fs = parseFloat(t.getAttribute('font-size')), by = parseFloat(t.getAttribute('y'));
      bx.push({ x0: b.x - 1.3, x1: b.x + b.width + 1.3, y0: by - fs * .85 - 1.3, y1: by + 1.3 });
    });
    var hit = function (a, b, m) { return Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > m && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > m; };
    for (var i = 0; i < bx.length; i++) for (var j = i + 1; j < bx.length; j++) if (hit(bx[i], bx[j], .5)) ov++;
    Array.prototype.forEach.call(svg.querySelectorAll('.flow-arrowhead'), function (a) {
      var g = a.getBBox(), r = { x0: g.x, x1: g.x + g.width, y0: g.y, y1: g.y + g.height };
      for (var k = 0; k < bx.length; k++) if (hit(r, bx[k], 1)) { ao++; break; }
    });
    var rc = [], ro = 0;
    Array.prototype.forEach.call(svg.querySelectorAll('.flow-rel > rect'), function (r) { var b = r.getBBox(); rc.push({ x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }); });
    for (var q = 0; q < rc.length; q++) { var bad = false; for (var q2 = 0; q2 < bx.length; q2++) if (hit(rc[q], bx[q2], .5)) bad = true; for (var q3 = q + 1; q3 < rc.length; q3++) if (hit(rc[q], rc[q3], .5)) bad = true; if (bad) ro++; }
    svg.setAttribute('data-rel-labels', rc.length); svg.setAttribute('data-rel-label-overlaps', ro);
    svg.setAttribute('data-label-overlaps', ov); svg.setAttribute('data-arrow-overlaps', ao); svg.setAttribute('data-names', bx.length);
  }
  var SYMM = { partner_of: 1, coauthored_with: 1, associated_with: 1 };

  function legend() {
    var P2 = P;
    var dia = function (f) { return '<svg width="22" height="16"><path d="' + C.glyphPath('diamond', 11, 8, 6.5) + '" fill="' + (f ? P2.brick : P2.paper) + '" stroke="' + (f ? P2.brick : P2.ink) + '" stroke-width="1.6"/></svg>'; };
    return '<div><svg width="46" height="16"><rect x="1" y="3" width="13" height="10" fill="#171512" fill-opacity=".85"/><rect x="16" y="3" width="13" height="10" fill="#171512" fill-opacity=".35"/><rect x="31" y="3" width="13" height="10" fill="#171512" fill-opacity=".1" stroke="#171512" stroke-dasharray="2.5 2"/></svg><span><b>띠 = 연대·학교별 기록 수</b>(재직·수학·조교 기록 중 연도가 있는 것). 엷은 칸(점선)은 사람이 적었다는 뜻이 아니라 자료가 엷다는 뜻. 학교 설립 전(USI 1996)은 빈 칸, 마지막 칸의 붉은 점선(“연도 미상”·?) = 현직 시작 연도 미상: 현직 명단 인물은 시작 연도가 없어 칸에 안 잡힘. ETH 1995–2001 빗금 = 연보 미확보</span></div>' +
      '<div><svg width="46" height="16"><rect x="6" y="4" width="34" height="8" fill="none" stroke="#F1EAD8" stroke-width="1.8"/></svg><span>막대를 감싼 상자 = 학교·학과의 장(長)을 지낸 기간</span></div>' +
      '<div><svg width="46" height="16"><rect width="46" height="16" rx="4" fill="#171512"/><line x1="3" x2="43" y1="8" y2="8" stroke="#F1EAD8" stroke-width="2"/><line x1="3" x2="43" y1="12" y2="12" stroke="#F1EAD8" stroke-width="1.1" stroke-dasharray="4 3"/></svg><span>위 실선 = 교수 재직, 아래 가는 점선 = 강사·객원 강사. 직위 원문은 패널에 적힘. 강사 기록이 없는 인물은 모두 실선</span></div>' +
      '<div><svg width="46" height="16"><rect width="46" height="16" rx="4" fill="#171512"/><text x="3" y="12" font-size="11" fill="#F1EAD8" font-weight="600">이름</text></svg><span>검은 면 = 학교, 폭 = 그 무렵 이름이 놓인 재직 인원. 이름 아래 막대 = 재직 기간(점선 끝 = 연도 추정, 흐려지는 끝 = 연도 미기재)</span></div>' +
      '<div><svg width="46" height="16"><path d="M2 12 Q22 -2 44 11" fill="none" stroke="#EE8D6C" stroke-opacity=".5" stroke-width="1.6"/></svg><span>옅은 곡선 = 인물 간 계보·협업 관계(조교·지도·수학·파트너·공저). 이름이나 연결 강조를 고르면 그 선만 진해집니다. 점선 = 해석</span></div>' +
      '<div><svg width="46" height="16"><path d="M2 12 Q22 -2 44 11" fill="none" stroke="#EE8D6C" stroke-opacity=".5" stroke-width="0.9"/></svg><span>더 가는 실선 곡선 = 배움. 출처에 “제자”이거나 “~에게 배웠다”고만 적힌 관계이며, 디플롬이나 조교였다는 뜻은 아님. 점선이 아니므로 해석도 아님</span></div>' +
      '<div>' + dia(true) + dia(false) + '<span>번호 마름모 = 사건(세로선). 채움 = 경향을 정의한 전시</span></div>' +
      '<div><svg width="46" height="16"><rect x="1" y="4" width="20" height="8" fill="url(#legBarD)" stroke="#8E3720" stroke-width="1.2"/><line x1="26" x2="43" y1="8" y2="8" stroke="#56652A" stroke-width="5" stroke-dasharray="0.1 6.5" stroke-linecap="round"/></svg><span>경향 덩어리의 위치 = 그 경향을 만든 사실의 기간(막대). 귀속 연도는 위치에 쓰지 않음(경향마다 막대 모양이 다름: 줄무늬 막대 = Tendenza, 점으로 이어진 막대 = Analoge)</span></div>' +
      '<div><svg width="46" height="16"><rect width="46" height="16" rx="4" fill="#171512"/><rect x="2" y="2" width="20" height="12" rx="6" fill="url(#legHat)" stroke="#EE8D6C" stroke-width="1.4" stroke-dasharray="6 2.5"/><rect x="24" y="2" width="20" height="12" rx="6" fill="url(#legDot)" stroke="#BAC468" stroke-width="1.6" stroke-dasharray="0.1 3.6" stroke-linecap="round"/></svg><span><b>경향 구분(색 없이도)</b>: 빗금 + 긴 파선 윤곽 = Tendenza, 점무늬 + 짧은 점선 윤곽 = Analoge Architektur. 이름 윤곽·이름표 아이콘·막대·기간 밖 표지·관계망 고리에 같은 모양. 해석 층: 그 기간 안에 이름이 놓인 구성원만 감쌈. 이름은 기간 안에 걸치는 재직이면 기간 시작 지점에 놓임</span></div>';
  }

  function curUnits(p, sc) {
    var out = [];
    M.edgesOf(p.id).forEach(function (e) {
      if (e.source_id !== p.id || !{ taught_at: 1, directed: 1, founded: 1, worked_at: 1 }[e.type] || e.to) return;
      var o = M.orgById[e.target]; if (!o || (o.org_kind !== 'institute' && o.org_kind !== 'chair') || (o.schools || [])[0] !== sc) return;
      if (out.indexOf(o.name) < 0) out.push(o.name);
    });
    return out;
  }

  var clQ = '', clSc = '', clBuilt = false;
  function nrm(x) { return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  function outPeople() { return M.people.filter(function (p) { return A.isOutside(p.id); }); }
  function outSplit() { var o = outPeople(); return { cur: o.filter(function (p) { return p.current; }), other: o.filter(function (p) { return !p.current; }) }; }
  function onFlowNow(p) {
    if (A.isListOnly(p.id) || A.isPreAxis(p.id)) return false;
    var tn = M.tenures(p.id), has = false;
    Object.keys(tn).forEach(function (sc) { tn[sc].forEach(function (x) { if (x.type !== 'founded' && (x.a != null || x.b != null)) has = true; }); });
    return has;
  }
  function curRow(p, sc, tab) {
    var b = A.curBadge(p.id), units = curUnits(p, sc), on = onFlowNow(p), why = A.outReason(p.id);
    var title = tab === 'cur' && b ? (b.rank ? esc(b.rank) + ' · ' : '') + esc(b.title) + (units.length ? ' · ' + esc(units.join(', ')) : '') : A.isPreAxis(p.id) ? esc('재직 ' + A.preAxisYears(p.id) + (p.born || p.died ? ' · ' + (p.born ? String(p.born).slice(0, 4) : '') + '–' + (p.died ? String(p.died).slice(0, 4) : '') : '')) : esc((p.field || []).map(function (f) { return C.vocab('field', f); }).join(', ') || (p.born ? p.born + ' –' + (p.died || '') : ''));
    return '<li><button type="button" class="cur-row" data-pid="' + esc(p.id) + '"><span class="cr-who"><span class="cr-name">' + esc(p.name) + '</span>' + (p.name_ko ? '<span class="cr-ko">' + esc(p.name_ko) + '</span>' : '') + '</span>' +
      '<span class="cr-title">' + title + '</span>' +
      '<span class="cr-badge">' + (b ? '<span class="tag cur' + (b.vis ? ' vis' : '') + '">' + esc(b.label) + '</span>' : '') + '<span class="cr-why" title="' + esc(why.full) + '">' + esc(why.word) + '</span>' + (on ? '<span class="cr-on">흐름도에도 표시</span>' : '<span class="cr-on">흐름도에 놓지 않음</span>') + '</span></button></li>';
  }
  function curGroups(list, tab) {
    var groups = {};
    list.forEach(function (p) {
      var sc;
      if (tab === 'cur') { var o = M.orgById[p.current.org]; sc = (o && o.schools[0]) || '기타'; } else sc = (p.schools && p.schools[0]) || '기타';
      (groups[sc] = groups[sc] || []).push(p);
    });
    return groups;
  }
  function buildCurShell() {
    var cc = A.meta.current_counts || {}, sp = outSplit(), total = sp.cur.length + sp.other.length;
    curEl.innerHTML = '<div class="cl-head"><h2 id="clTitle" tabindex="-1">흐름도 밖 인물</h2><button type="button" class="cl-close" data-curclose>닫기 (Esc)</button></div>' +
      '<div class="cl-tabs" role="tablist" aria-label="흐름도 밖 인물 구분" id="clTabs"></div>' +
      '<div class="cl-mode" id="clMode"></div>' +
      '<div class="cl-ctl"><input type="search" id="clSearch" class="cl-search" placeholder="이름 검색 (한글·영문)" autocomplete="off" aria-label="흐름도 밖 인물에서 이름 검색">' +
      '<div class="cl-sch" role="group" aria-label="학교 거름망"><button type="button" class="tg opt" data-clsc="" aria-pressed="true">전체</button><button type="button" class="tg opt" data-clsc="ETH" aria-pressed="false">ETH</button><button type="button" class="tg opt" data-clsc="EPFL" aria-pressed="false">EPFL</button><button type="button" class="tg opt" data-clsc="USI" aria-pressed="false">USI</button></div>' +
      '<div class="cl-count" id="clCount" role="status" aria-live="polite"></div></div>' +
      '<p class="cl-note" id="clNote"></p>' +
      '<div id="clBody"></div>';
    clBuilt = true;
  }
  var clTab = (/[#&]clt=other\b/.test(location.hash) ? 'other' : 'cur');
  function fillCurList(state) {
    var sp = outSplit(), list0 = clTab === 'cur' ? sp.cur : sp.other, groups = curGroups(list0, clTab), q = A.normKey(clQ).trim(), q2 = q.replace(/\s+/g, ''), shown = 0, h = '';
    var cc = A.meta.current_counts || {};
    curEl.querySelector('#clTabs').innerHTML = [['cur', '현직', sp.cur.length], ['other', '그 밖', sp.other.length]].map(function (t) {
      return '<button type="button" role="tab" class="cl-tab" data-cltab="' + t[0] + '" aria-selected="' + (clTab === t[0]) + '">' + t[1] + ' <b>' + t[2] + '</b></button>';
    }).join('');
    curEl.querySelector('#clNote').innerHTML = clTab === 'cur'
      ? '공식 교수 명단 기준 현직 중, 다른 인물과 이어진 기록이 없어 흐름도에 놓지 않은 ' + sp.cur.length + '명입니다. 확인일 ' + esc((cc.checked || []).join(', ') || '미기재') + ' · 매년 다시 확인합니다. ETH·EPFL은 학교 공식 교수 명단(일부 객원은 ETH 이사회 발표), USI는 공식 인물 디렉터리 기준입니다. 이름 옆 글은 흐름도 밖에 있는 이유입니다. <button type="button" class="linkbtn" data-helplink="about:a12">설명 보기 →</button>'
      : '현직 표지는 없는 사람 중, 다른 인물과 이어진 기록을 공유하지 않는 사람과 연도가 적힌 재직이 모두 흐름도 연도 축의 시작(1950년) 앞에서 끝난 사람 ' + sp.other.length + '명입니다. 1950년 이전 재직 인물은 막대를 그리지 않고 이 목록에 재직 연도와 함께 둡니다(인물 패널·관계망·검색에는 그대로 있음). 그 밖에는 재직 연도가 있으면 흐름도에도 막대로 놓이고(“흐름도에도 표시”), 이 목록은 그 사람에게 닿는 길을 하나 더 둔 것입니다. 이름 옆 글은 흐름도 밖에 있는 이유입니다. <button type="button" class="linkbtn" data-helplink="about:a12">설명 보기 →</button>';
    C.schools.concat(Object.keys(groups).filter(function (k) { return C.schools.indexOf(k) < 0; })).forEach(function (sc) {
      var list = groups[sc]; if (!list) return;
      if (clSc && sc !== clSc) return;
      list = list.filter(function (p) {
        if (!q) return true;
        var o = p.current && M.orgById[p.current.org], k = A.normKey([p.name, p.name_ko, p.current ? p.current.title : '', o ? o.name : '', (p.aliases || []).join(' ')].join(' '));
        return k.indexOf(q) >= 0 || (q2 && k.replace(/\s+/g, '').indexOf(q2) >= 0);
      });
      if (!list.length) return;
      list.sort(function (a, b) { var va = a.current && A.curBadge(a.id).vis ? 1 : 0, vb = b.current && A.curBadge(b.id).vis ? 1 : 0; return va - vb || a.name.localeCompare(b.name); });
      shown += list.length;
      var st = C.schoolStyle(sc);
      h += '<details class="cl-group" open><summary>' + C.glyphSvg(st.shape, 14, st.color) + ' <b>' + esc(sc) + '</b> <span class="cl-n">' + list.length + '명</span></summary><ul>' + list.map(function (p) { return curRow(p, sc, clTab); }).join('') + '</ul></details>';
    });
    if (!shown) h = '<p class="cl-none">조건에 맞는 인물이 없습니다.</p>';
    curEl.querySelector('#clBody').innerHTML = h;
    curEl.querySelector('#clCount').textContent = (q || clSc ? '결과 ' + shown + '명 / 이 탭 ' + list0.length + '명' : '이 탭 ' + list0.length + '명 · 전체 ' + (sp.cur.length + sp.other.length) + '명');
    curEl.querySelectorAll('[data-clsc]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.clsc === clSc); });
    var on = !!state.filters.current;
    curEl.querySelector('#clMode').innerHTML = '<span class="cl-modetxt">흐름도: 현직 인물만 보기 <b>' + (on ? '켜짐' : '꺼짐') + '</b></span> <button type="button" class="tg opt" data-curtoggle aria-pressed="' + on + '">' + (on ? '끄기' : '켜기') + '</button>';
  }
  function renderCurList(state) {
    if (!curEl) return;
    var open = !!state.curList;
    curEl.hidden = !open;
    if (curEl.parentNode) curEl.parentNode.classList.toggle('cl-open', open);
    if (!open) return;
    if (!clBuilt) buildCurShell();
    fillCurList(state);
  }

  A.registerView('flow', {
    mount: function (el) {
      el.innerHTML = '<div class="flow-wrap" id="flowWrap"><svg id="flowHead" class="flow-head" xmlns="http://www.w3.org/2000/svg" aria-label="연도 축과 사건"></svg><svg id="flowSvg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="1950–2026 학교별 재직 흐름도"></svg><div class="flow-unplaced" id="flowUnplaced"></div></div><div class="flow-curlist" id="flowCur" role="region" aria-label="흐름도 밖 인물" hidden></div>' +
        '<svg width="0" height="0" style="position:absolute"><defs><pattern id="legHat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#EE8D6C" stroke-width="1.9"/></pattern><pattern id="legDot" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.8" fill="#BAC468"/></pattern><pattern id="legBarD" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#8E3720"/><line x1="0" y1="0" x2="0" y2="6" stroke="#F1EAD8" stroke-width="2"/></pattern></defs></svg>';
      flowM = document.createElement('div'); flowM.className = 'flowm'; flowM.hidden = true; el.insertBefore(flowM, el.firstChild);
      flowM.addEventListener('click', function (e) {
        if (flowM.querySelector('.fm-toast') && !(e.target.closest && e.target.closest('.fm-ovsvg'))) hideToast();
        var f1 = e.target.closest('[data-fs]'); if (f1) { e.stopPropagation(); A.setFlowSchool(f1.dataset.fs, A.state.sd); return; }
        var f2 = e.target.closest('[data-fsd]'); if (f2) { e.stopPropagation(); A.setFlowSchool(A.state.sc, A.state.sd === +f2.dataset.fsd ? 0 : +f2.dataset.fsd); return; }
        if (e.target.closest('.fs-ev')) { schoolEvTap(e); return; }
        var gb = e.target.closest('[data-fzgo]'); if (gb) { e.stopPropagation(); A.setFlowZoom(+gb.dataset.fzgo); return; }
        if (e.target.closest('.fm-ovsvg')) { overviewTap(e); }
      });
      flowM.addEventListener('keydown', function (e) { var k = (e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.fm-sch'); if (k) { e.preventDefault(); e.stopPropagation(); A.setFlowSchool(k.dataset.fs, 0); } });
      railBind();
      wrap = el.querySelector('#flowWrap'); headSvg = el.querySelector('#flowHead'); svg = el.querySelector('#flowSvg'); unplacedEl = el.querySelector('#flowUnplaced'); curEl = el.querySelector('#flowCur');
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-curopen]')) { A.setCurList(true); return; }
        if (e.target.closest('[data-curclose]')) { A.setCurList(false); var cb0 = document.querySelector('[data-curlist]'); if (cb0) cb0.focus(); return; }
        var ct = e.target.closest('[data-curtoggle]'); if (ct) { A.setFilters({ current: !A.state.filters.current }); return; }
        var ctab = e.target.closest('[data-cltab]'); if (ctab) { clTab = ctab.dataset.cltab; fillCurList(A.state); return; }
        var cs = e.target.closest('[data-clsc]'); if (cs) { clSc = cs.dataset.clsc; fillCurList(A.state); return; }
        var hl = e.target.closest('[data-helplink]'); if (hl) { A.helpJump(hl.dataset.helplink); return; }
        var cr = e.target.closest('.cur-row'); if (cr) { if (window.matchMedia && window.matchMedia('(max-width:800px)').matches) A.setCurList(false); A.select('person', cr.dataset.pid); return; }
        var rl = e.target.closest('.flow-rel'); if (rl) { relClick(rl.dataset.ek); return; }
        var lab = e.target.closest('.flow-lab'); if (lab) { A.select('person', lab.dataset.pid); return; }
        var pn = e.target.closest('a[data-pid]'); if (pn) { A.select('person', pn.dataset.pid); return; }
        var bt = e.target.closest('.flow-bandtog'); if (bt) { var sc = bt.dataset.school; if (collapsed[sc]) delete collapsed[sc]; else collapsed[sc] = true; render(['band']); var nb = svg.parentNode.querySelector('.flow-bandtog[data-school="' + sc + '"]'); if (nb) nb.focus(); return; }
        var ev = e.target.closest('.flow-ev'); if (ev) { A.select('event', ev.dataset.e); return; }
        var cn = e.target.closest('.flow-con'); if (cn) { var ck = cn.dataset.c; if (expanded[ck]) delete expanded[ck]; else expanded[ck] = true; A.select('concept', ck); render(['sel']); return; }
        var cb = e.target.closest('.flow-conbox'); if (cb) { delete expanded[cb.dataset.c]; render(['sel']); return; }
        var bl = e.target.closest('.flow-bandlab'); if (bl && bl.dataset.org) { A.select('org', bl.dataset.org); return; }
        if (e.target === svg || e.target.tagName === 'rect') {   }
      });
      el.addEventListener('input', function (e) { if (e.target.id === 'clSearch') { clQ = e.target.value; fillCurList(A.state); } });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && curEl && !curEl.hidden && curEl.contains(e.target)) { e.stopPropagation(); A.setCurList(false); var cb1 = document.querySelector('[data-curlist]'); if (cb1) cb1.focus(); return; }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var t = e.target.closest('.flow-lab, .flow-rel, .flow-ev, .flow-con, .flow-bandlab, .flow-bandtog, a[data-pid]'); if (!t) return;
        e.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      if (document.fonts) document.fonts.ready.then(function () { if (A.state.view === 'flow') render([]); });
      if (window.matchMedia) { var mq = window.matchMedia('(max-width:800px)'), onmq = function () { if (A.state.view === 'flow') render([]); }; if (mq.addEventListener) mq.addEventListener('change', onmq); }
    },
    update: function (state, changed) { if (curEl && curEl.parentNode) curEl.parentNode.classList.toggle('cl-open', !!state.curList); render(changed || []); renderCurList(state); },
    legend: legend
  });
})();
