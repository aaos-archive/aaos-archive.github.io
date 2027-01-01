
(function () {
  'use strict';
  var A = window.AAOS, U = A.util, esc = U.esc, C = A.codes, M = A.model;
  var SW = [46.8, 8.2], ZOOM0 = 7, CH = [[45.82, 5.96], [47.81, 10.49]];

  var TILE_BOUNDS = [[45.398, 5.140], [48.231, 11.478]];
  var userMoved = false, tileLayer = null, loadEl = null, fixTimer = null;
  function fitCH(anim) {
    var zs = map.options.zoomSnap, ph = window.innerWidth <= 800;
    if (ph) map.options.zoomSnap = 0;
    map.fitBounds(CH, { padding: [8, 8], animate: !!anim });
    if (ph) map.options.zoomSnap = zs;
  }
  function tilesInView() { return map.getZoom() >= TILE_MINZ && map.getBounds().intersects(TILE_BOUNDS); }
  function fitAll() {
    if (!items.length) return;
    userMoved = true;
    map.fitBounds(L.latLngBounds(items.map(function (o) { return o.c; })), { padding: [40, 40], animate: false });
  }
  var map = null, layer = null, schoolLayer = null, rootEl = null, noL = false;
  var yFrom = null, yTo = null, undated = true, yMin = 1900, yMax = 2026;
  var markers = {}, lastSelKey = null, firstDone = false;
  var offOpen = false;
  var offAll = new URLSearchParams(location.search).get('moff') === 'all';
  var offPersonKey = null;
  var LAB_OLD = new URLSearchParams(location.search).get('mlab') === 'old';
  var AP = window.AAOS_APPROX || { areas: {}, works: {}, rCity: 5 };
  var apxLayer = null, apxRenderer = null, focusLayer = null, apxGroups = [], apxCache = {}, lastCls = [], focusTarget = null, edgeEl = null;
  var selT0 = 0, selT0Id = null, clickSel = null, focusSeq = 0, focusBusy = false, pulsePending = false, lastFocus = { id: null, t: 0 };
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var mkBoxes = [], mkZoom = -1, SCHOOL_GLYPH_Z = 7;

  (function () { try { var l = document.createElement('link'); l.rel = 'preconnect'; l.href = 'https://wmts.geo.admin.ch'; l.crossOrigin = ''; document.head.appendChild(l); } catch (e) {} })();

  var TILE_MINZ = 7, LAND = '#DDD3B6', INK = '#554E40', SEA = '#E9E2CE';
  var worldData = null;
  function wMerc(lon, lat) { lat = Math.max(-85.05, Math.min(85.05, lat)); var s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; }
  function wDecode(arr, k) {
    var n = arr.length / 2, p = new Float64Array(n * 2), x = 0, y = 0, b = [1, 1, 0, 0];
    for (var i = 0; i < n; i++) {
      x += arr[2 * i]; y += arr[2 * i + 1];
      var m = wMerc(x / k, y / k); p[2 * i] = m[0]; p[2 * i + 1] = m[1];
      if (m[0] < b[0]) b[0] = m[0]; if (m[1] < b[1]) b[1] = m[1]; if (m[0] > b[2]) b[2] = m[0]; if (m[1] > b[3]) b[3] = m[1];
    }
    return { p: p, b: b };
  }
  function wPrep() {
    if (worldData) return worldData;
    var W = window.AAOS_WORLD; if (!W || !W.land) return null;
    var k = W.k, dec = function (a) { return a.map(function (r) { return wDecode(r, k); }); };
    var bx = W.box, a = wMerc(bx[0], bx[3]), b = wMerc(bx[2], bx[1]);
    var inBox = function (c) { return c[1] >= bx[0] && c[1] <= bx[2] && c[2] >= bx[1] && c[2] <= bx[3]; };
    var city = function (c) { var m = wMerc(c[1], c[2]); return { n: c[0], x: m[0], y: m[1], r: c[3] }; };
    worldData = {
      box: [a[0], a[1], b[0], b[1]],
      landW: dec(W.land.w), landE: dec(W.land.e), bordW: dec(W.borders.w), bordE: dec(W.borders.e),
      citW: W.cities.w.filter(function (c) { return !inBox(c); }).map(city), citE: W.cities.e.map(city)
    };
    return worldData;
  }
  function cityMaxRank(z) { return z < 3 ? 1 : z < 4 ? 2 : z < 5 ? 3 : z < 6 ? 4 : z < 7 ? 6 : z < 8.5 ? 7 : 10; }
  var WorldRenderer = null;
  function defineRenderer() {
    if (WorldRenderer || typeof L === 'undefined' || !L.Renderer) return;
    WorldRenderer = L.Renderer.extend({
      options: { padding: 0.35, masked: false },
      _initContainer: function () { var c = this._container = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.className = 'map-world'; this._ctx = c.getContext('2d'); },
      _update: function () {
        L.Renderer.prototype._update.call(this);
        var b = this._bounds, c = this._container, s = b.getSize(), r = Math.min(window.devicePixelRatio || 1, 2);
        L.DomUtil.setPosition(c, b.min);
        c.width = Math.round(s.x * r); c.height = Math.round(s.y * r); c.style.width = s.x + 'px'; c.style.height = s.y + 'px';
        this._r = r;
        try { this._draw(); } catch (e) { if (window.console) console.error('world draw', e); }
      },
      _draw: function () {
        var D = wPrep(); if (!D || !this._map) return;
        var map = this._map, z = this._zoom, S = 256 * Math.pow(2, z), O = map.getPixelOrigin(), b = this._bounds, ctx = this._ctx, r = this._r;
        ctx.setTransform(r, 0, 0, r, -b.min.x * r, -b.min.y * r);
        ctx.clearRect(b.min.x, b.min.y, b.getSize().x, b.getSize().y);
        var ox = -O.x, oy = -O.y, x0 = b.min.x, y0 = b.min.y, x1 = b.max.x, y1 = b.max.y;
        var bx = [D.box[0] * S + ox, D.box[1] * S + oy, D.box[2] * S + ox, D.box[3] * S + oy];
        var hair = z >= 8 ? 1 : 0.8;
        function path(set, shift, close) {
          for (var i = 0; i < set.length; i++) {
            var g = set[i], q = g.p, px = 0, py = 0, started = false;
            if (g.b[2] * S + ox + shift < x0 || g.b[0] * S + ox + shift > x1 || g.b[3] * S + oy < y0 || g.b[1] * S + oy > y1) continue;
            for (var j = 0; j < q.length; j += 2) {
              var x = q[j] * S + ox + shift, y = q[j + 1] * S + oy;
              if (started && Math.abs(x - px) + Math.abs(y - py) < 0.7 && j < q.length - 2) continue;
              if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
              px = x; py = y;
            }
            if (close) ctx.closePath();
          }
        }
        var shifts = [0]; if (S < x1 - x0 + 100) shifts = [-S, 0, S];
        function layerSet(landSet, bordSet, bx_clip) {
          ctx.save();
          if (bx_clip === 'in') { ctx.beginPath(); ctx.rect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]); ctx.clip(); }
          else { ctx.beginPath(); ctx.rect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); ctx.rect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]); ctx.clip('evenodd'); }
          ctx.fillStyle = LAND; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
          ctx.beginPath(); shifts.forEach(function (s) { path(landSet, s, true); }); ctx.fill();
          ctx.lineWidth = hair; ctx.globalAlpha = 0.85; ctx.stroke();
          ctx.globalAlpha = 0.75; ctx.lineWidth = 0.7; ctx.setLineDash([4, 3]);
          ctx.beginPath(); shifts.forEach(function (s) { path(bordSet, s, false); }); ctx.stroke();
          ctx.restore();
        }
        layerSet(D.landW, D.bordW, 'out');
        layerSet(D.landE, D.bordE, 'in');

        var maxR = cityMaxRank(z), used = [], fs = z >= 7 ? 12 : 11;
        ctx.font = '500 ' + fs + 'px Oswald, "Barlow Condensed", "Arial Narrow", sans-serif'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        var list = D.citE.concat(D.citW).filter(function (c) { return c.r <= maxR; }).sort(function (a, c) { return a.r - c.r; });
        var nDraw = 0, nOv = 0, nSkMk = 0, nMv = 0;

        var mk = (mkBoxes.length && Math.abs(mkZoom - z) < 1e-6) ? mkBoxes : [], prio = !LAB_OLD;
        var hitMk = function (t) { for (var k = 0; k < mk.length; k++) { var m = mk[k], mx = m.x + ox, my = m.y + oy; if (t[0] < mx + m.w && t[2] > mx - m.w && t[1] < my + m.h && t[3] > my - m.h) return true; } return false; };
        var offs = prio ? [5, -5, 17, -17] : [5];
        for (var i = 0; i < list.length && nDraw < 160; i++) {
          var c = list[i], x = c.x * S + ox, y = c.y * S + oy, hit = false;
          for (var si = 0; si < shifts.length && !hit; si++) {
            var xs = x + shifts[si];
            if (xs < x0 - 80 || xs > x1 + 80 || y < y0 - 20 || y > y1 + 20) continue;
            var w = ctx.measureText(c.n).width, bb = null, tx = 0, tb = null, tbOk = null, mkBlocked = false;
            for (var oi = 0; oi < offs.length; oi++) {
              var d = offs[oi];
              tx = d > 0 ? xs + d : xs + d - w;
              tb = [tx - 1, y - fs / 2 - 1, tx + w + 1, y + fs / 2 + 1];
              var b2 = d > 0 ? [xs - 3, tb[1], tx + w + 1, tb[3]] : [tx - 1, tb[1], xs + 3, tb[3]];
              var ok = true;
              for (var u = 0; u < used.length; u++) { var e = used[u]; if (b2[0] < e[2] && b2[2] > e[0] && b2[1] < e[3] && b2[3] > e[1]) { ok = false; break; } }
              if (!ok) continue;
              if (prio && hitMk(tb)) { mkBlocked = true; continue; }
              bb = b2; tbOk = tb; if (oi > 0) nMv++; break;
            }
            if (!bb) { if (mkBlocked) nSkMk++; continue; }
            used.push(bb); nDraw++;
            if (mk.length && hitMk(tbOk)) nOv++;
            if (!(prio && hitMk([xs - 2.5, y - 2.5, xs + 2.5, y + 2.5]))) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(xs, y, c.r <= 1 ? 2.2 : 1.7, 0, 6.2832); ctx.fill(); }
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(233,226,206,.85)'; ctx.strokeText(c.n, tx, y);
            ctx.fillStyle = INK; ctx.fillText(c.n, tx, y);
          }
        }
        try { var ds = map.getContainer().dataset; ds.cityDrawn = nDraw; ds.cityOverlapMk = nOv; ds.citySkippedMk = nSkMk; ds.cityMoved = nMv; } catch (e2) {}

        if (this.options.masked && z >= TILE_MINZ) {
          var B = TILE_BOUNDS, p0 = wMerc(B[0][1], B[1][0]), p1 = wMerc(B[1][1], B[0][0]);
          var rx0 = p0[0] * S + ox, ry0 = p0[1] * S + oy, rx1 = p1[0] * S + ox, ry1 = p1[1] * S + oy, fw = (rx1 - rx0) * 0.12, fh = (ry1 - ry0) * 0.12;
          var mc = document.createElement('canvas'); mc.width = this._container.width; mc.height = this._container.height;
          var m = mc.getContext('2d'); m.setTransform(r, 0, 0, r, -b.min.x * r, -b.min.y * r);
          m.fillStyle = '#000'; m.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); m.clearRect(rx0, ry0, rx1 - rx0, ry1 - ry0);
          function strip(ax, ay, bx2, by2, rx, ry, rw, rh) { var g = m.createLinearGradient(ax, ay, bx2, by2); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = g; m.fillRect(rx, ry, rw, rh); }
          strip(0, ry0, 0, ry0 + fh, rx0, ry0, rx1 - rx0, fh);
          strip(0, ry1, 0, ry1 - fh, rx0, ry1 - fh, rx1 - rx0, fh);
          strip(rx0, 0, rx0 + fw, 0, rx0, ry0, fw, ry1 - ry0);
          strip(rx1, 0, rx1 - fw, 0, rx1 - fw, ry0, fw, ry1 - ry0);
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(mc, 0, 0); ctx.restore();
        }
      }
    });
  }
  function addWorld() {
    defineRenderer();
    if (!WorldRenderer || !window.AAOS_WORLD) return;
    map.createPane('worldtop'); map.getPane('worldtop').style.zIndex = 255; map.getPane('worldtop').style.pointerEvents = 'none';
    map.createPane('worldbase'); map.getPane('worldbase').style.zIndex = 150; map.getPane('worldbase').style.pointerEvents = 'none';
    worldTop = new WorldRenderer({ pane: 'worldtop', masked: true }).addTo(map);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (worldTop && map) worldTop._update(); if (worldBase && map) worldBase._update(); });
    map.attributionControl.addAttribution('&copy; <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>');

    coordCreditsUsed().forEach(function (k) { map.attributionControl.addAttribution('좌표: ' + AAOS.COORD_CREDITS[k].html); });
  }
  function coordCreditsUsed() {
    var seen = {}, out = [];
    Object.keys(AAOS.COORD_CREDITS || {}).forEach(function (k) { seen[k] = false; });
    (window.AAOS_DATA && AAOS_DATA.works ? Object.keys(AAOS_DATA.works).reduce(function (a, k) { return a.concat(AAOS_DATA.works[k]); }, []) : []).forEach(function (w) {
      if (!w.coords || !w.coords.source) return; var h; try { h = new URL(w.coords.source).hostname.replace(/^www\./, ''); } catch (e) { return; }
      if (seen[h] === false) { seen[h] = true; out.push(h); }
    });
    return out;
  }
  var worldTop = null, worldBase = null, tilesOk = 0, tilesBad = 0;
  function tileSeen(ok) {
    if (ok) tilesOk++; else tilesBad++;

    if (!worldBase && tilesOk === 0 && tilesBad >= 3 && map && WorldRenderer && window.AAOS_WORLD) worldBase = new WorldRenderer({ pane: 'worldbase', masked: false }).addTo(map);
  }

  function wYears(w) {
    var m = String(w.years || w.year || '').match(/\d{4}/g);
    return m ? [parseInt(m[0], 10), parseInt(m[m.length - 1], 10)] : null;
  }
  function designers(w) { return (w.designed_by || []).map(function (id) { return M.byId[id]; }).filter(Boolean); }
  function wSchools(w) {
    var set = {};
    designers(w).forEach(function (n) { (n.schools || []).forEach(function (c) { set[c] = 1; }); });
    return Object.keys(set);
  }
  function wStyle(w) { return C.personStyle({ schools: wSchools(w) }); }
  function nm(n) { return n ? (n.name || n.id) : ''; }
  (function () {
    var lo = Infinity, hi = -Infinity;
    M.works.forEach(function (w) { var y = wYears(w); if (y) { lo = Math.min(lo, y[0]); hi = Math.max(hi, y[1]); } });
    if (isFinite(lo)) { yMin = lo; yMax = hi; }
    yFrom = yMin; yTo = yMax;
  })();
  function coordsOf(w) {
    if (!w.coords) return null;
    var lat = Number(w.coords.lat), lon = Number(w.coords.lon);
    return (isFinite(lat) && isFinite(lon)) ? [lat, lon] : null;
  }
  function passWork(w) {
    if (!A.passConf(w.conf)) return false;
    var ds = designers(w);
    if (!ds.some(function (n) { return A.passPerson(n); })) return false;
    var y = wYears(w);
    if (!y) return undated;
    return y[1] >= yFrom && y[0] <= yTo;
  }

  function glyph(o) {
    var s = o.size || 30, c = s / 2, r = o.r || 8.5, col = o.color;
    var op = o.opacity == null ? 1 : o.opacity;
    var built = o.status === 'built', plan = o.status === 'project' || o.status === 'competition';
    var h = '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" aria-hidden="true" style="overflow:visible">';
    if (o.hi) h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 6) + '" fill="#F1EAD8" fill-opacity=".78"/>';
    if (o.sel) h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 6.5) + '" fill="#F1EAD8" fill-opacity=".85" stroke="#8E3720" stroke-width="2.2"/>';
    if (o.mine) h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 5.5) + '" fill="#F1EAD8" fill-opacity=".8" stroke="#171512" stroke-width="1.6"/>';
    if (o.prec === 'address') h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 3.5) + '" fill="none" stroke="' + col + '" stroke-width="1.1" stroke-opacity="' + Math.max(op, .6) + '"/>';
    else if (o.prec === 'wikidata') h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 3.5) + '" fill="none" stroke="' + col + '" stroke-width="1.3" stroke-dasharray="1.6 2.6" stroke-linecap="round" stroke-opacity="' + Math.max(op, .6) + '"/>';
    h += '<path d="' + C.glyphPath(o.shape, c, c, r) + '" fill="' + (built ? col : '#F1EAD8') + '" fill-opacity="' + (built ? op : .92) + '" stroke="' + (o.hi ? '#171512' : col) + '" stroke-opacity="' + (o.hi ? 1 : Math.max(op, .75)) + '" stroke-width="' + (built ? (o.hi ? 1.8 : 1.2) : (plan ? 2 : 1.3)) + '"' + (plan ? ' stroke-dasharray="2.6 2"' : '') + '/>';
    return h + '</svg>';
  }
  function legendHtml() {
    var sw = function (shape, st, prec) { return glyph({ size: 26, r: 7, shape: shape, color: st, status: 'built', prec: prec }); };
    var e = C.schoolStyle('ETH');
    return '' +
      '<div>' + sw('circle', '#554E40') + sw('square', '#554E40') + sw('triangle', '#554E40') + sw('pentagon', '#554E40') + '<span>모양 = 설계 인물의 학교 (ETH 원 · EPFL 네모 · USI 삼각 · 복수·기타 오각형). 같은 학교 색(파랑·황토·초록)은 학교를 알리는 표시일 뿐 평가가 아님</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'project' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'unknown' }) + '<span>꽉 찬 면 = 준공 · 빈 면+점선 윤곽 = 계획안·공모안 · 빈 면+가는 실선 = 상태 미상</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', prec: 'address' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', prec: 'wikidata' }) + '<span>좌표 정밀도: 고리 없음 = 건물 · 실선 고리 = 주소 · 점선 고리 = 위키데이터(대략 위치)</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', opacity: 1 }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', opacity: .68 }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', opacity: .4 }) + '<span>진하기 A · B · C = 작품 출처 확신도</span></div>' +
      '<div><span class="map-cl lg">3</span><span>숫자 원 = 가까이 겹친 작품 묶음. 누르면 확대·펼침 (선택한 작품·인물의 작품은 묶이지 않음)</span></div>' +
      '<div><span class="map-schoolpin"><span class="map-pg">' + C.glyphSvg('circle', 12, '#1B3560') + '</span>ETH</span><span>학교 위치(기관 좌표가 있는 학교만)</span></div>' +
      '<div><svg width="54" height="34" viewBox="0 0 54 34" aria-hidden="true" style="overflow:visible"><defs><pattern id="lg-hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#554E40" stroke-width="1.1" stroke-opacity=".65"/></pattern></defs><path d="M3 18 L9 5 L24 3 L29 15 L16 23 Z" fill="url(#lg-hatch)" stroke="#554E40" stroke-width="1.8" stroke-dasharray="7 4"/><circle cx="42" cy="13" r="10" fill="url(#lg-hatch)" stroke="#554E40" stroke-width="1.8" stroke-dasharray="7 4"/><text x="27" y="33" text-anchor="middle" font-size="9" font-weight="700" fill="#171512">≈ 이름</text></svg><span>대략 위치(시·읍 단위, 정확한 주소 미확정): 굵은 점선 윤곽+빗금 면(스위스 자치체) 또는 점선 원(해외 도시). 가장자리의 “≈ 이름” 글자표만 붙고 점·고리는 없음. 면 안 어디인지는 모름</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', sel: true }) + '<span>선택한 작품·인물의 작품 (나머지는 흐려짐). 좌표가 없는 작품은 작품 목록에만 있음 (도시 중심으로 추정해 찍지 않음)</span></div>';
  }

  function setOffOpen(o) { o.classList.toggle('open', offOpen); var h = o.querySelector('[data-offopen]'); if (h) h.setAttribute('aria-expanded', String(offOpen)); }

  function phoneMap() { return window.innerWidth <= 800; }
  var MC = (/[#&]mcard=([a-z]+):([^&]+)/.exec(location.hash) || [])
  ;
  function cardEl() { return rootEl && rootEl.querySelector('#map-card'); }
  function closeCard() { var c = cardEl(); if (c && !c.hidden) { c.hidden = true; c.innerHTML = ''; } if (typeof hlClear === 'function') hlClear(); }
  function cardRow(w, extra, more) {
    var ds = designers(w).map(nm).join(', ');
    return '<button type="button" class="map-cardrow" data-cw="' + esc(w.id) + '"><b>' + esc(w.title_ko || w.title) + '</b>' + (w.title_ko && w.title ? '<em>' + esc(w.title) + '</em>' : '') +
      '<span>' + esc(w.years || w.year || '연도 미상') + (w.place ? ' · ' + esc(w.place) : '') + '</span>' + (ds ? '<span>' + esc(ds) + '</span>' : '') + (extra || '') + (more ? '<span class="map-cardmore">자세히 →</span>' : '') + '</button>';
  }
  function showCard(kind, head, works, note) {
    var c = cardEl(); if (!c) return;
    if (!shKeep) hlClear(); if (phoneMap() && shEl && shSt !== 'collapsed') shSet('collapsed');
    c.className = 'map-card ' + kind + (works.length > 1 ? ' list' : '');
    c.innerHTML = '<button type="button" class="map-cardx" data-cx="1" aria-label="카드 닫기">×</button>' + (head ? '<div class="map-cardhd">' + head + '</div>' : '') +
      '<div class="map-cardbody">' + works.map(function (w) { return cardRow(w, '', kind === 'pt'); }).join('') + '</div>' + (note ? '<p class="map-cardnote">' + note + '</p>' : '');
    c.hidden = false;
  }
  function pointCard(w) {
    var pr = w.coords && w.coords.precision, apx = pr && /approx|city|area|region/i.test(pr);
    showCard('pt', '', [w], apx ? '≈ 대략 위치 (좌표 정밀도: ' + esc(C.vocab('precision', pr)) + ')' : '');
  }
  function onCardClick(ev) {
    if (ev.target.closest('[data-cx]')) { ev.stopPropagation(); closeCard(); return; }
    var b = ev.target.closest('[data-cw]'); if (!b) return;
    var id = b.getAttribute('data-cw'); closeCard(); clickSel = id; A.select('work', id);
  }

  var SHQ = (/[#&]msh=(collapsed|half|expanded)/.exec(location.hash) || []), SHP = (/[#&]mpick=([^&]+)/.exec(location.hash) || []);
  var shSt = SHQ[1] || 'collapsed', shEl = null, shTimer = null, shDrag = null, shOffN = 0, shKeep = false, hlLayer = null, hlId = null, SH_COL = 72, SH_CAP = 150;
  function rmNow() { return REDUCED || document.documentElement.classList.contains('rm'); }
  function yearKey(w) { var y = wYears(w); return y ? y[0] : 99999; }
  function shMain() { return rootEl && rootEl.querySelector('.map-main'); }
  function shSet(st) {
    if (!shEl) return; shSt = st; shEl.setAttribute('data-st', st);
    var h = shEl.querySelector('.map-sh-handle'); if (h) h.setAttribute('aria-expanded', String(st !== 'collapsed'));
    var mn = shMain(), H = mn ? mn.clientHeight : 600;
    var vis = st === 'collapsed' ? SH_COL : st === 'half' ? Math.round(H * .45) : H;
    mn.style.setProperty('--shv', vis + 'px'); shEl.style.setProperty('--shpad', (st === 'half' ? Math.round(H * .55) : 8) + 'px');
    shEl.style.transform = '';
  }
  function shSnap(y, H) {
    var c = { expanded: 0, half: Math.round(H * .55), collapsed: H - SH_COL }, best = 'collapsed', bd = 1e9;
    Object.keys(c).forEach(function (k) { var d = Math.abs(c[k] - y); if (d < bd) { bd = d; best = k; } }); return best;
  }
  function shRefresh() {
    if (!shEl || !map || !phoneMap()) return;
    var b = map.getBounds(), sel = A.state.sel;
    var list = items.filter(function (o) { return b.contains(o.c); });
    list.sort(function (a, c) { return yearKey(a.w) - yearKey(c.w) || (a.w.title < c.w.title ? -1 : 1); });
    var n = list.length, cap = list.slice(0, SH_CAP);
    shEl.querySelector('#map-sh-title').textContent = '이 화면의 작품 ' + n + '개';
    shEl.querySelector('#map-sh-list').innerHTML = (n ? '' : '<p class="map-shnote">이 화면에는 작품이 없습니다. 지도를 움직이거나 줄여 보세요.</p>') + cap.map(function (o) {
      var w = o.w; return '<button type="button" class="map-shrow' + (hlId === w.id ? ' on' : '') + '" data-shw="' + esc(w.id) + '"><b>' + esc(w.title_ko || w.title) + '</b><span>' + esc(w.years || w.year || '연도 미상') + (w.place ? ' · ' + esc(w.place) : '') + '</span></button>';
    }).join('') + (n > cap.length ? '<p class="map-shnote">… 외 ' + (n - cap.length) + '개. 지도를 확대하면 더 보입니다.</p>' : '');
    shEl.querySelector('#map-sh-off').textContent = '지도 밖 작품 ' + shOffN + '건 · 좌표 미확정 ›';
    shEl.dataset.n = n;
    if (SHP[1] && !SHP.done) { SHP.done = 1; var pid = decodeURIComponent(SHP[1]); shPick(pid); }
  }
  function shSoon() { if (!shEl || !phoneMap()) return; clearTimeout(shTimer); shTimer = setTimeout(shRefresh, 150); }
  function hlClear() { if (hlLayer) hlLayer.clearLayers(); if (hlId) { hlId = null; if (shEl) { var r = shEl.querySelector('.map-shrow.on'); if (r) r.classList.remove('on'); } } }
  function hlAdd(o) {
    if (!map) return; if (!hlLayer) hlLayer = L.layerGroup().addTo(map); hlLayer.clearLayers(); hlId = o.w.id;
    L.marker(o.c, { icon: L.divIcon({ className: 'map-ringw', iconSize: [60, 60], iconAnchor: [30, 30], html: '<span class="map-ring' + (rmNow() ? '' : ' pulse') + '"><i></i><i></i></span>' }), interactive: false, keyboard: false, zIndexOffset: 3400 }).addTo(hlLayer);
  }
  function shPick(id) {
    var o = items.filter(function (x) { return x.w.id === id; })[0]; if (!o || !map) return;
    var t = targetOf(id), tz = (t && t.kind === 'exact') ? t.z : 15, z = Math.min(18, Math.max(map.getZoom(), tz));
    userMoved = true; shSet('collapsed');
    if (rmNow()) map.setView(o.c, z, { animate: false }); else map.flyTo(o.c, z, { duration: .4 });
    shKeep = true; pointCard(o.w); shKeep = false; hlAdd(o);
    var r = shEl.querySelector('.map-shrow.on'); if (r) r.classList.remove('on'); var rr = shEl.querySelector('[data-shw="' + id + '"]'); if (rr) rr.classList.add('on');
  }
  function shBind() {
    shEl = rootEl.querySelector('#map-sheet'); if (!shEl) return;
    var hd = shEl.querySelector('.map-sh-handle');
    var toggle = function () { shSet(shSt === 'collapsed' ? 'half' : shSt === 'half' ? 'expanded' : 'collapsed'); };
    hd.addEventListener('pointerdown', function (e) {
      if (!phoneMap()) return; var mn = shMain(), H = mn.clientHeight, y0 = shSt === 'expanded' ? 0 : shSt === 'half' ? Math.round(H * .55) : H - SH_COL;
      shDrag = { id: e.pointerId, sy: e.clientY, y0: y0, H: H, moved: false, y: y0 }; try { hd.setPointerCapture(e.pointerId); } catch (x) {}
    });
    hd.addEventListener('pointermove', function (e) {
      var d = shDrag; if (!d || e.pointerId !== d.id) return; var dy = e.clientY - d.sy;
      if (!d.moved) { if (Math.abs(dy) <= 10) return; d.moved = true; shEl.classList.add('drag'); }
      d.y = Math.max(0, Math.min(d.H - SH_COL, d.y0 + dy)); shEl.style.transform = 'translateY(' + d.y + 'px)';
    });
    var end = function (e) {
      var d = shDrag; if (!d || e.pointerId !== d.id) return; shDrag = null; shEl.classList.remove('drag');
      if (e.type === 'pointercancel' && !d.moved) return;
      if (d.moved) shSet(shSnap(d.y, d.H)); else toggle();
      shDrag = null; shEl.__noclick = Date.now();
    };
    hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
    hd.addEventListener('click', function (e) { if (shEl.__noclick && Date.now() - shEl.__noclick < 600) return; toggle(); });
    shEl.addEventListener('click', function (e) {
      if (shEl.__noclick && Date.now() - shEl.__noclick < 600) return;
      var r = e.target.closest && e.target.closest('[data-shw]'); if (r) { shPick(r.getAttribute('data-shw')); return; }
      if (e.target.closest && e.target.closest('[data-sh-off]')) A.setMapOff(true);
    });
    if (phoneMap()) shSet(shSt);
  }
  function mount(el) {
    rootEl = el;
    el.innerHTML =
      '<div class="map-wrap">' +
      '<div class="map-bar">' +
        '<button type="button" class="rt map-offbtn" id="map-offbtn">지도 밖 작품</button><button type="button" class="rt map-yrtog" id="map-yrtog" aria-expanded="false">연도 ▾</button>' +
        '<span class="map-yrgrp"><span class="map-yr"><b>연도</b> <input type="number" class="map-in" id="map-from" min="1800" max="2100" aria-label="시작 연도"> – <input type="number" class="map-in" id="map-to" min="1800" max="2100" aria-label="끝 연도"></span>' +
        '<label class="map-ck"><input type="checkbox" id="map-undated" checked> 연도 없는 작품도</label>' +
        '<button type="button" class="rt reset" id="map-yreset">연도 초기화</button></span>' +
        '<button type="button" class="rt" id="map-home">스위스 전체 보기</button>' +
        '<button type="button" class="rt" id="map-all" title="좌표가 있는 모든 작품이 한 화면에 들어오게 맞춤">전체 작품 보기</button>' +
        '<button type="button" class="rt map-keybtn" id="map-keybtn" aria-expanded="false" aria-controls="map-key">기호 설명</button>' +
        '<span class="map-count" id="map-count" role="status"></span>' +
      '</div>' +
      '<div class="map-guide" id="map-guide" role="status" hidden></div>' +
      '<div class="map-key" id="map-key" hidden><div class="lg">' + legendHtml() + '</div><button type="button" class="rt" data-keyoff="1">닫기</button></div>' +
      '<div class="map-main"><div class="map-cwrap"><div class="map-canvas" id="map-canvas"></div><div class="map-loading" id="map-loading" role="status"><i></i>지도 불러오는 중</div>' +
      '<div class="map-card" id="map-card" hidden></div>' +
      '<button type="button" class="map-edge" id="map-edge" hidden><span class="map-edgearrow" aria-hidden="true">➤</span><span>선택한 작품으로 이동</span></button></div>' +
      '<section class="map-sheet" id="map-sheet" data-st="collapsed" aria-label="이 화면의 작품 목록"><button type="button" class="map-sh-handle" aria-expanded="false"><i class="map-sh-grip" aria-hidden="true"></i><span id="map-sh-title">이 화면의 작품 0개</span></button><div class="map-sh-body"><button type="button" class="map-sh-offrow" id="map-sh-off" data-sh-off="1"></button><div id="map-sh-list"></div></div></section>' +
      '<aside class="map-off" id="map-off" aria-label="지도에 없는 작품" tabindex="-1"></aside></div>' +
      '</div>';
    var kb = el.querySelector('#map-keybtn'), kp = el.querySelector('#map-key');
    var keySet = function (on) { kp.hidden = !on; kb.setAttribute('aria-expanded', String(on)); };
    kb.addEventListener('click', function () { keySet(kp.hidden); });
    kp.addEventListener('click', function (e) { if (e.target.closest('[data-keyoff]')) { keySet(false); kb.focus({ preventScroll: true }); } });
    var fi = el.querySelector('#map-from'), ti = el.querySelector('#map-to');
    fi.value = yFrom; ti.value = yTo;
    var onYear = function () {
      var f = parseInt(fi.value, 10), t = parseInt(ti.value, 10);
      if (isFinite(f)) yFrom = f; if (isFinite(t)) yTo = t;
      render(false);
    };
    fi.addEventListener('input', onYear); ti.addEventListener('input', onYear);
    el.querySelector('#map-undated').addEventListener('change', function (ev) { undated = ev.target.checked; render(false); });
    el.querySelector('#map-yreset').addEventListener('click', function () { yFrom = yMin; yTo = yMax; fi.value = yFrom; ti.value = yTo; undated = true; el.querySelector('#map-undated').checked = true; render(false); });
    el.querySelector('#map-yrtog').addEventListener('click', function () { var o = el.querySelector('.map-wrap').classList.toggle('yr-open'); this.setAttribute('aria-expanded', String(o)); });
    el.querySelector('#map-offbtn').addEventListener('click', function () { A.setMapOff(true); });
    el.querySelector('#map-card').addEventListener('click', onCardClick);
    shBind();
    el.querySelector('#map-home').addEventListener('click', function () { if (map) { userMoved = false; fitCH(true); } });
    el.querySelector('#map-all').addEventListener('click', function () { if (map) fitAll(); });
    el.querySelector('#map-guide').addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('[data-goff]')) {
        var o = el.querySelector('#map-off'); if (window.innerWidth <= 800) { A.setMapOff(true); return; }
        if (o.scrollIntoView) o.scrollIntoView({ block: 'nearest' });
        o.scrollTop = 0; try { o.focus({ preventScroll: true }); } catch (e) { o.focus(); }
      }
    });
    el.querySelector('#map-off').addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('[data-offclose]')) { A.setMapOff(false); return; }
      if (ev.target.closest && ev.target.closest('[data-offtoggle]')) { offAll = !offAll; render(false); return; }
      var b = ev.target.closest && ev.target.closest('[data-w]');
      if (b) A.select('work', b.getAttribute('data-w'));
    });
    if (typeof L === 'undefined') {
      noL = true;
      el.querySelector('#map-canvas').innerHTML = '<div class="map-nolib">Leaflet 라이브러리를 불러오지 못했습니다(오프라인이거나 CDN 차단). 지도 밖 작품 목록은 오른쪽에서 볼 수 있습니다.</div>';
      return;
    }
    loadEl = el.querySelector('#map-loading');
    edgeEl = el.querySelector('#map-edge');
    edgeEl.addEventListener('click', function () { var sl = A.state.sel; if (sl && sl.kind === 'work') focusWork(sl.id, { force: true }); });
    el.querySelector('#map-canvas').addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-apxw]'); if (b) { if (map) map.closePopup(); clickSel = null; A.select('work', b.getAttribute('data-apxw')); } });
    ensureFilter();
    tryCreate();
    if (window.ResizeObserver) new ResizeObserver(function () { settle(); }).observe(el.querySelector('#map-canvas'));
    window.addEventListener('resize', settle);
  }

  function ensureFilter() {
    if (document.getElementById('aaos-paper-svg')) return;
    var d = document.createElement('div');
    d.id = 'aaos-paper-svg'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0" focusable="false"><filter id="aaos-paper" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="PR 0 0 0 0  0 PG 0 0 0  0 0 PB 0 0  0 0 0 1 0"/></filter></svg>'.replace('PR', '0.9260').replace('PG', '0.8980').replace('PB', '0.8340');
    document.body.appendChild(d);
  }

  function tryCreate() {
    if (map || noL || !rootEl) return;
    var cv = rootEl.querySelector('#map-canvas');
    if (!cv || cv.clientWidth < 50 || cv.clientHeight < 50) return;
    map = L.map(cv, { zoomControl: false, worldCopyJump: false, zoomSnap: .5, minZoom: 2, maxBounds: [[-80, -200], [84, 200]], maxBoundsViscosity: .7, clickTolerance: phoneMap() ? 10 : 3 });
    if (!phoneMap()) L.control.zoom({ zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(map);
    map.getContainer().addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("leaflet-marker-icon")) { e.preventDefault(); e.target.click(); }
    });
    ['mousedown', 'wheel', 'touchstart', 'keydown'].forEach(function (t) { cv.addEventListener(t, function () { userMoved = true; }, { passive: true }); });
    fitCH(false);

    tileLayer = L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/3857/{z}/{x}/{y}.jpeg', {
      minZoom: TILE_MINZ, maxZoom: 19, maxNativeZoom: 18, bounds: TILE_BOUNDS, keepBuffer: 6, updateWhenIdle: false, updateWhenZooming: false,
      attribution: '&copy; <a href="https://www.swisstopo.admin.ch/en/free-geodata-ogd" target="_blank" rel="noopener">Data: swisstopo</a>'
    });
    tileLayer.on('loading', function () { if (loadEl && tilesInView()) loadEl.classList.add('on'); });
    tileLayer.on('load', function () { if (loadEl) loadEl.classList.remove('on'); });
    tileLayer.on('tileerror', function () { if (loadEl) loadEl.classList.remove('on'); tileSeen(false); });
    tileLayer.on('tileload', function () { tileSeen(true); });
    tileLayer.addTo(map);
    map.on('zoomend moveend', function () { if (loadEl && !tilesInView()) loadEl.classList.remove('on'); });
    map.on('moveend', shSoon);

    map.createPane('feather'); map.getPane('feather').style.zIndex = 250; map.getPane('feather').style.pointerEvents = 'none';
    var NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), F = 12, P = '#E9E2CE';
    sv.setAttribute('viewBox', '0 0 100 100'); sv.setAttribute('preserveAspectRatio', 'none');
    var gd = [['t', 0, 0, 0, 1], ['b', 0, 1, 0, 0], ['l', 0, 0, 1, 0], ['r', 1, 0, 0, 0]], h = '<defs>';
    gd.forEach(function (g) { h += '<linearGradient id="mf-' + g[0] + '" x1="' + g[1] + '" y1="' + g[2] + '" x2="' + g[3] + '" y2="' + g[4] + '"><stop offset="0" stop-color="' + P + '" stop-opacity="1"/><stop offset="1" stop-color="' + P + '" stop-opacity="0"/></linearGradient>'; });
    h += '</defs><rect x="0" y="0" width="100" height="' + F + '" fill="url(#mf-t)"/><rect x="0" y="' + (100 - F) + '" width="100" height="' + F + '" fill="url(#mf-b)"/><rect x="0" y="0" width="' + F + '" height="100" fill="url(#mf-l)"/><rect x="' + (100 - F) + '" y="0" width="' + F + '" height="100" fill="url(#mf-r)"/>';
    sv.innerHTML = h;

    var B = TILE_BOUNDS;
    L.polygon([[[-85, -180], [-85, 180], [85, 180], [85, -180]], [[B[0][0], B[0][1]], [B[0][0], B[1][1]], [B[1][0], B[1][1]], [B[1][0], B[0][1]]]],
      { pane: 'feather', interactive: false, stroke: false, fillColor: P, fillOpacity: 1, fillRule: 'evenodd', smoothFactor: 0, noClip: false }).addTo(map);
    L.svgOverlay(sv, TILE_BOUNDS, { pane: 'feather', interactive: false }).addTo(map);
    addWorld();

    map.createPane('approx'); map.getPane('approx').style.zIndex = 300;
    apxRenderer = L.svg({ pane: 'approx', padding: 0.5 }).addTo(map);
    try {
      var dfs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      dfs.innerHTML = '<pattern id="aaos-hatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><rect width="7" height="7" fill="#F1EAD8" fill-opacity=".55"/><line x1="0" y1="0" x2="0" y2="7" stroke="#171512" stroke-width="1.7" stroke-opacity=".8"/></pattern>';
      dfs.innerHTML += '<pattern id="aaos-hatch-l" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="#171512" stroke-width="1" stroke-opacity=".35"/></pattern>';
      apxRenderer._container.insertBefore(dfs, apxRenderer._container.firstChild);
    } catch (e) {}
    apxLayer = L.layerGroup().addTo(map);
    if (Object.keys(AP.areas).length) map.attributionControl.addAttribution('Gemeindegrenzen &copy; swisstopo');
    schoolLayer = L.layerGroup().addTo(map);
    layer = L.layerGroup().addTo(map);
    spiderLayer = L.layerGroup().addTo(map);
    focusLayer = L.layerGroup().addTo(map);
    map.on('move zoomend resize', updateEdge);
    map.on('zoomend', function () { draw(true); });
    map.on('zoomstart click', clearSpider);
    map.on('zoomstart click', function () { if (phoneMap()) closeCard(); });
    render(false);
  }

  function settle() {
    if (fixTimer) clearTimeout(fixTimer);
    var run = function () {
      fixTimer = null;
      if (!rootEl || !rootEl.offsetParent) return;
      if (!map) { tryCreate(); if (!map) return; }
      map.invalidateSize({ animate: false });
      if (phoneMap() && shEl) shSet(shSt);
      if (!userMoved && !lastSelKey) fitCH(false);
      draw();
    };
    requestAnimationFrame(function () { requestAnimationFrame(run); fixTimer = setTimeout(run, 160); });
  }

  function tipHtml(w) {
    var ds = designers(w).map(nm).join(', ');
    return '<b>' + esc(w.title) + '</b><br>' + esc(w.years || w.year || '연도 미상') + (w.place ? ' · ' + esc(w.place) : '') + (ds ? '<br>' + esc(ds) : '');
  }

  var items = [], spiderLayer = null, CL_R = 28;
  function mkWork(o, ll) {
    var w = o.w, ss = wStyle(w), cs = C.confStyle(w.conf);
    var icon = L.divIcon({
      className: 'map-mk' + (o.dim ? ' dim' : '') + (o.mine ? ' mine' : ''),
      iconSize: [30, 30], iconAnchor: [15, 15],
      html: glyph({ shape: ss.shape, color: ss.color, status: w.status, prec: w.coords.precision, opacity: cs.opacity, sel: o.isSel, mine: o.mine && !o.isSel, r: (map && map.getZoom() >= 13) ? 11 : 8.5, hi: !!(map && map.getZoom() >= 13) })
    });
    var m = L.marker(ll || o.c, { icon: icon, title: w.title, alt: w.title, zIndexOffset: o.isSel ? 2000 : (o.mine ? 1000 : (cs.ink === 1 ? 100 : 0)), riseOnHover: true });
    m.bindTooltip(tipHtml(w), { direction: 'top', offset: [0, -12], className: 'map-tip' });
    m.on('click', function () { if (phoneMap()) { pointCard(w); return; } clickSel = w.id; A.select('work', w.id); });
    return m;
  }
  function clearSpider() { if (spiderLayer) spiderLayer.clearLayers(); }
  function spiderfy(cl) {
    clearSpider();
    var ctr = map.latLngToContainerPoint(cl.ll), n = cl.list.length;
    var rad = n <= 8 ? 40 : 40 + (n - 8) * 4;
    cl.list.forEach(function (o, i) {
      var ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
      var ll = map.containerPointToLatLng(L.point(ctr.x + rad * Math.cos(ang), ctr.y + rad * Math.sin(ang)));
      L.polyline([cl.ll, ll], { color: '#554E40', weight: 1.2, opacity: .7, interactive: false }).addTo(spiderLayer);
      var m = mkWork(o, ll); m.options.zIndexOffset += 500; m.addTo(spiderLayer);
    });
    L.circleMarker(cl.ll, { radius: 3, color: '#554E40', weight: 1, fillColor: '#554E40', fillOpacity: 1, interactive: false }).addTo(spiderLayer);
  }
  function clSize(n) { var s = n >= 20 ? 44 : n >= 8 ? 38 : 32; return phoneMap() ? Math.max(36, s) : s; }
  function clusterIcon(cl) {
    var s = clSize(cl.list.length), n = cl.list.length;
    return L.divIcon({ className: 'map-clw', iconSize: [s, s], iconAnchor: [s / 2, s / 2],
      html: '<span class="map-cl' + (cl.dim ? ' dim' : '') + '" style="width:' + s + 'px;height:' + s + 'px;line-height:' + (s - 4) + 'px">' + n + '</span>' });
  }
  function draw(noWorld) {
    if (!map) return;
    layer.clearLayers(); clearSpider(); markers = {}; lastCls = [];
    var z = map.getZoom(), R = z >= 17 ? 5 : CL_R, cls = [];
    mkBoxes = []; mkZoom = z; try { map.getContainer().dataset.z = z; } catch (e) {}
    try { map.getContainer().classList.toggle('map-lite', z >= 12); map.getContainer().classList.toggle('map-lite13', z >= 13); map.getContainer().classList.toggle('map-lite14', z >= 14); } catch (e) {}
    items.slice().sort(function (a, b) { return a.w.id < b.w.id ? -1 : 1; }).forEach(function (o) {
      if (o.keep) return;
      var p = map.project(L.latLng(o.c[0], o.c[1]), z), hit = null;
      for (var i = 0; i < cls.length; i++) { if (Math.hypot(cls[i].x - p.x, cls[i].y - p.y) <= R) { hit = cls[i]; break; } }
      if (hit) { hit.list.push(o); hit.sx += p.x; hit.sy += p.y; hit.x = hit.sx / hit.list.length; hit.y = hit.sy / hit.list.length; }
      else cls.push({ x: p.x, y: p.y, sx: p.x, sy: p.y, list: [o] });
    });
    items.forEach(function (o) { if (o.keep) { var m = mkWork(o); m.addTo(layer); markers[o.w.id] = m; var kp = map.project(L.latLng(o.c[0], o.c[1]), z); mkBoxes.push({ x: kp.x, y: kp.y, w: 15, h: 15, t: 'm' }); } });
    cls.forEach(function (cl) {
      if (cl.list.length === 1) { var o = cl.list[0], m1 = mkWork(o); m1.addTo(layer); markers[o.w.id] = m1; mkBoxes.push({ x: cl.x, y: cl.y, w: 13, h: 13, t: 'm' }); return; }
      var cs0 = clSize(cl.list.length); mkBoxes.push({ x: cl.x, y: cl.y, w: cs0 / 2 + 2, h: cs0 / 2 + 2, t: 'c' });
      cl.ll = map.unproject(L.point(cl.x, cl.y), z);
      cl.dim = cl.list.every(function (o) { return o.dim; });
      var m = L.marker(cl.ll, { icon: clusterIcon(cl), title: cl.list.length + '개 작품 묶음', alt: cl.list.length + '개 작품 묶음', zIndexOffset: 50 });
      var names = cl.list.slice(0, 6).map(function (o) { return esc(o.w.title); }).join('<br>');
      m.bindTooltip('<b>' + cl.list.length + '개 작품</b> (누르면 펼침)<br>' + names + (cl.list.length > 6 ? '<br>…' : ''), { direction: 'top', offset: [0, -14], className: 'map-tip' });
      m.on('click', function () {
        var b = L.latLngBounds(cl.list.map(function (o) { return o.c; }));
        var tiny = map.latLngToContainerPoint(b.getNorthEast()).distanceTo(map.latLngToContainerPoint(b.getSouthWest())) < 14;
        if (map.getZoom() >= 16 || (tiny && map.getZoom() >= 13)) { if (phoneMap()) showCard('cl', '<b>' + cl.list.length + '개 작품</b> (더 확대해도 갈라지지 않는 묶음)', cl.list.map(function (o) { return o.w; })); else spiderfy(cl); }
        else if (tiny) map.setView(cl.ll, 16, { animate: false });
        else if (phoneMap()) map.fitBounds(b, { paddingTopLeft: [70, 70], paddingBottomRight: [70, 70 + SH_COL], maxZoom: 17, animate: !rmNow(), duration: .4 });
        else map.fitBounds(b, { padding: [70, 70], maxZoom: 17, animate: false });
      });
      m.addTo(layer);
    });
    lastCls = cls.filter(function (c) { return c.list.length > 1; });
    if (z >= 14) workLabels(cls, z);
    drawApprox(z);
    if (!focusBusy) drawFocus(false);
    drawSchools();
    if (!noWorld) worldRedraw();
    updateEdge();
  }

  function workLabels(cls, z) {
    var placed = [], n = 0;
    function hit(b) { return mkBoxes.some(function (m) { return Math.abs(m.x - b.x) < m.w + b.w && Math.abs(m.y - b.y) < m.h + b.h; }) || placed.some(function (m) { return Math.abs(m.x - b.x) < m.w + b.w && Math.abs(m.y - b.y) < m.h + b.h; }); }
    var one = cls.filter(function (c) { return c.list.length === 1; }).map(function (c) { return { o: c.list[0], x: c.x, y: c.y }; });
    items.forEach(function (o) { if (o.keep) { var kp = map.project(L.latLng(o.c[0], o.c[1]), z); one.push({ o: o, x: kp.x, y: kp.y }); } });
    one.sort(function (a, b) { return (b.o.isSel ? 2 : b.o.mine ? 1 : 0) - (a.o.isSel ? 2 : a.o.mine ? 1 : 0); });
    var sz = map.getSize(), org = map.project(map.getCenter(), z).subtract(sz.divideBy(2));
    one.forEach(function (e) {
      if (e.o.isSel) return;
      var sx = e.x - org.x, sy = e.y - org.y; if (sx < -20 || sy < -20 || sx > sz.x + 20 || sy > sz.y + 20) return;
      var nm = e.o.w.title_ko || e.o.w.title || ''; if (nm.length > 20) nm = nm.slice(0, 19) + '…';
      var hw = (nm.length * 7.6 + 8) / 2, hh = 8, side = null, cands = [[1, 17 + hw], [-1, -(17 + hw)]];
      for (var i = 0; i < cands.length; i++) {
        var b = { x: e.x + cands[i][1], y: e.y, w: hw, h: hh };

        var clash = mkBoxes.some(function (m) { return !(Math.abs(m.x - e.x) < 1 && Math.abs(m.y - e.y) < 1) && Math.abs(m.x - b.x) < m.w + b.w && Math.abs(m.y - b.y) < m.h + b.h; }) || placed.some(function (m) { return Math.abs(m.x - b.x) < m.w + b.w && Math.abs(m.y - b.y) < m.h + b.h; });
        if (!clash) { side = cands[i]; placed.push(b); break; }
      }
      if (!side) return;
      var ll = map.unproject(L.point(e.x, e.y), z);
      L.marker(ll, { icon: L.divIcon({ className: 'map-wlw', iconSize: [0, 0], html: '<span class="map-wlab' + (side[0] < 0 ? ' left' : '') + (e.o.dim ? ' dim' : '') + '">' + esc(nm) + '</span>' }), interactive: false, keyboard: false, zIndexOffset: 400 }).addTo(layer);
      n++;
    });
    try { map.getContainer().dataset.workLabels = n; } catch (e) {}
  }
  function worldRedraw() { if (worldTop && map) worldTop._update(); if (worldBase && map) worldBase._update(); }

  function drawSchools() {
    if (!map || !schoolLayer) return;
    schoolLayer.clearLayers();
    var sel = A.state.sel, z = map.getZoom(), glyphOnly = !LAB_OLD && z < SCHOOL_GLYPH_Z, nOv = 0, nPin = 0;
    var cl = mkBoxes.filter(function (b) { return b.t === 'c'; });
    mkBoxes = mkBoxes.filter(function (b) { return b.t !== 's'; });
    M.nodes.forEach(function (n) {
      if (n.kind !== 'org' || n.org_kind === undefined || !n.coords || !(n.schools || []).length) return;
      if (!n.schools.some(function (c) { return A.passSchool(c); })) return;
      var lat = Number(n.coords.lat), lon = Number(n.coords.lon);
      if (!isFinite(lat) || !isFinite(lon)) return;
      var code = n.schools[0], ss = C.schoolStyle(code);
      var on = sel && sel.kind === 'org' && sel.id === n.id;
      var txt = code + (n.org_kind === 'department' ? ' ' + (n.city || '') : '');
      var m = L.marker([lat, lon], {
        icon: L.divIcon({ className: 'map-pinwrap', iconSize: [0, 0],
          html: '<span class="map-schoolpin' + (on ? ' on' : '') + (glyphOnly ? ' glyph' : '') + '" style="border-color:' + ss.color + '"><span class="map-pg">' + C.glyphSvg(ss.shape, 13, ss.color) + '</span>' + (glyphOnly ? '' : esc(txt)) + '</span>' }),
        title: n.name, alt: n.name, zIndexOffset: glyphOnly ? -100000 : 3000
      });
      m.on('click', function () { A.select('org', n.id); });
      m.addTo(schoolLayer);

      var p = map.project(L.latLng(lat, lon), z), bx;
      if (glyphOnly) bx = { x: p.x, y: p.y, w: 11, h: 11, t: 's' };
      else bx = { x: p.x, y: p.y - 0.85 * 22, w: (13 + 4 + txt.length * 8.6 + 14 + 4) / 2, h: 11, t: 's' };
      nPin++;
      if (cl.some(function (c) { return Math.abs(c.x - bx.x) < c.w + bx.w && Math.abs(c.y - bx.y) < c.h + bx.h; })) nOv++;
      mkBoxes.push(bx);
    });
    try { var ds = map.getContainer().dataset; ds.schoolPins = nPin; ds.schoolOverlapCluster = nOv; ds.schoolGlyphOnly = glyphOnly ? 1 : 0; } catch (e) {}
  }

  function apxArea(key) {
    if (apxCache[key]) return apxCache[key];
    var a = AP.areas[key]; if (!a) return null;
    var o = { key: key, a: a, cen: a.c, bounds: null, polys: null };
    if (a.k === 'muni') {
      o.polys = a.p.map(function (poly) { return poly.map(function (flat) { var r = []; for (var i = 0; i < flat.length; i += 2) r.push([flat[i], flat[i + 1]]); return r; }); });
      o.bounds = L.latLngBounds([a.b[0], a.b[1]], [a.b[2], a.b[3]]);
      var big = null, ba = -1;
      o.polys.forEach(function (poly) { var r = poly[0], ar = 0, cx = 0, cy = 0; for (var i = 0; i < r.length; i++) { var q = r[i], n = r[(i + 1) % r.length], f = q[1] * n[0] - n[1] * q[0]; ar += f; cx += (q[1] + n[1]) * f; cy += (q[0] + n[0]) * f; } if (Math.abs(ar) > ba) { ba = Math.abs(ar); big = ar ? [cy / (3 * ar), cx / (3 * ar)] : r[0]; } });
      if (big) o.cen = [Math.round(big[0] * 1e4) / 1e4, Math.round(big[1] * 1e4) / 1e4];
    } else o.bounds = L.latLng(a.c[0], a.c[1]).toBounds(AP.rCity * 1000 * 2.4);
    return (apxCache[key] = o);
  }
  function metersPerPx(lat, z) { return 40075016.686 * Math.cos(lat * Math.PI / 180) / (256 * Math.pow(2, z)); }
  function apxTagText(g) {
    var o = g.area, n = g.list.length, sel = g.list.filter(function (x) { return x.isSel; })[0];
    return '≈ ' + esc(o.a.n) + (sel ? ' — ' + esc(sel.w.title_ko || sel.w.title) : n > 1 ? ' · ' + n + '건' : '');
  }
  function apxTagPos(g, z) {
    var o = g.area, a = o.a;
    if (a.k === 'muni') {
      var best = null, ba = -1;
      o.polys.forEach(function (poly) { var r = poly[0], mx = 0, my = 0; r.forEach(function (q) { mx = Math.max(mx, q[1]); my = Math.max(my, q[0]); }); var ext = r.reduce(function (n, q) { return Math.max(n, q[0]); }, -90) - r.reduce(function (n, q) { return Math.min(n, q[0]); }, 90); if (ext > ba) { ba = ext; best = r; } });
      var top = best[0]; best.forEach(function (q) { if (q[0] > top[0]) top = q; });
      return L.latLng(top[0], top[1]);
    }
    var c = map.project(L.latLng(a.c[0], a.c[1]), z), rpx = Math.max(17, AP.rCity * 1000 / metersPerPx(a.c[0], z));
    return map.unproject(L.point(c.x, c.y - rpx), z);
  }
  function apxTip(g) {
    return '<b>≈ 대략 위치 · ' + esc(g.area.a.n) + ' 일대</b><br>' + g.list.slice(0, 5).map(function (o) { return esc(o.w.title_ko || o.w.title); }).join('<br>') + (g.list.length > 5 ? '<br>…' : '') + '<br><i>정확한 주소 미확정</i>';
  }
  function apxPick(g, ll) {
    if (phoneMap()) { showCard('apx', '<b>≈ 대략 위치 · ' + esc(g.area.a.n) + ' 일대</b>', g.list.map(function (o) { return o.w; }), '정확한 주소는 확정하지 못해 점선 영역으로만 표시합니다.'); return; }
    if (g.list.length === 1) { clickSel = g.list[0].w.id; A.select('work', g.list[0].w.id); return; }
    L.popup({ className: 'map-apxpop', offset: [0, -6] }).setLatLng(ll || g.area.cen).setContent('<b>≈ ' + esc(g.area.a.n) + ' 일대</b> — 정확한 주소 미확정<br>' + g.list.map(function (o) { return '<button type="button" class="map-apxbtn" data-apxw="' + esc(o.w.id) + '">' + esc(o.w.title_ko || o.w.title) + '</button>'; }).join('')).openOn(map);
  }
  function drawApprox(z) {
    if (!apxLayer) return;
    apxLayer.clearLayers();
    var apxPlaced = [], apxSkipped = 0;
    apxGroups.slice().sort(function (a, b) { return ((b.isSel ? 2 : b.mine ? 1 : 0) - (a.isSel ? 2 : a.mine ? 1 : 0)) || (b.list.length - a.list.length); }).forEach(function (g) {
      var o = g.area, a = o.a, hi = g.isSel || g.mine;
      var st = { pane: 'approx', renderer: apxRenderer, color: '#171512', weight: g.isSel ? 6 : hi ? 4 : 3, opacity: g.dim ? .5 : 1, dashArray: g.isSel ? '14 6' : '10 5', lineCap: 'butt',
        fillColor: z >= 11 ? 'url(#aaos-hatch-l)' : 'url(#aaos-hatch)', fill: z < 13, fillOpacity: g.dim ? .4 : 1, interactive: true, bubblingMouseEvents: false };
      var shape;
      if (a.k === 'muni') shape = L.polygon(o.polys, st);
      else { var rpx = Math.max(17, AP.rCity * 1000 / metersPerPx(a.c[0], z)); shape = L.circleMarker(a.c, L.extend({ radius: rpx }, st)); }
      shape.bindTooltip(apxTip(g), { sticky: true, direction: 'top', className: 'map-tip' });
      shape.on('click', function (ev) { apxPick(g, ev.latlng); });
      shape.addTo(apxLayer);
      var tp = apxTagPos(g, z), txt = apxTagText(g);
      var cp = map.project(tp, z), ab = { x: cp.x, y: cp.y + 9, w: 4 + txt.length * 3.3, h: 8, t: 'a' };
      if (!g.isSel && mkBoxes.concat(apxPlaced).some(function (m) { return m.t !== 's' && Math.abs(m.x - ab.x) < m.w + ab.w && Math.abs(m.y - ab.y) < m.h + ab.h; })) { apxSkipped++; return; }
      apxPlaced.push(ab);
      var gm = L.marker(tp, { icon: L.divIcon({ className: 'map-apxw' + (g.dim ? ' dim' : ''), iconSize: [0, 0], html: '<span class="map-apxtag' + (g.isSel ? ' sel' : '') + '">' + txt + '</span>' }),
        title: '대략 위치: ' + o.a.n + ' 일대 (' + g.list.map(function (x) { return x.w.title; }).join(', ') + ')', alt: '대략 위치 ' + o.a.n, zIndexOffset: -500 + (g.isSel ? 100 : 0) });
      gm.on('click', function () { apxPick(g); }); gm.bindTooltip(apxTip(g), { direction: 'top', offset: [0, -14], className: 'map-tip' });
      gm.addTo(apxLayer);
      mkBoxes.push(ab);
    });
    try { map.getContainer().dataset.apxLabelsSkipped = apxSkipped; } catch (e) {}
  }

  function targetOf(id) {
    for (var i = 0; i < items.length; i++) if (items[i].w.id === id) {
      var o = items[i], c = o.c, pr = o.w.coords.precision, inCH = TILE_BOUNDS[0][0] <= c[0] && c[0] <= TILE_BOUNDS[1][0] && TILE_BOUNDS[0][1] <= c[1] && c[1] <= TILE_BOUNDS[1][1];
      return { ll: L.latLng(c[0], c[1]), bounds: null, kind: 'exact', w: o.w, abroad: !inCH, z: !inCH ? 11 : pr === 'wikidata' ? 14 : 16 };
    }
    for (var j = 0; j < apxGroups.length; j++) for (var k = 0; k < apxGroups[j].list.length; k++) if (apxGroups[j].list[k].w.id === id) {
      var g = apxGroups[j], ar = g.area;
      return { ll: L.latLng(ar.cen[0], ar.cen[1]), bounds: ar.bounds, kind: 'approx', w: apxGroups[j].list[k].w, z: ar.a.k === 'muni' ? Math.max(9, Math.min(13, map.getBoundsZoom(ar.bounds, false, L.point(90, 90)))) : 11, group: g };
    }
    return null;
  }
  function inView(t) {
    var vb = map.getBounds().pad(-0.12);
    return t.bounds ? vb.contains(t.bounds) || (vb.contains(t.ll) && map.getBounds().contains(t.bounds)) : vb.contains(t.ll);
  }
  function setDs(k, v) { try { map.getContainer().dataset[k] = v; } catch (e) {} }
  function focusWork(id, opt) {
    opt = opt || {};
    if (!map || !id) return false;
    var t = targetOf(id); if (!t) { focusTarget = null; updateEdge(); return false; }
    var now = performance.now(), t0 = (selT0Id === id && now - selT0 < 4000) ? selT0 : now, seq = ++focusSeq;
    lastFocus = { id: id, t: now };
    focusBusy = true; pulsePending = true; userMoved = true; hideEdge();
    var an = !REDUCED, dur = 0.7;
    var need = opt.force ? true : (opt.fromMap ? !inView(t) : (!inView(t) || map.getZoom() < t.z - 0.01));
    var finished = false, onEnd = null, tStart = performance.now();
    function arrive() {
      if (finished || seq !== focusSeq) return; finished = true; focusBusy = false; if (typeof onEnd === 'function') map.off('moveend', onEnd);
      var vis = t.bounds ? map.getBounds().intersects(t.bounds) : map.getBounds().contains(t.ll);
      drawFocus(true); pulsePending = false;
      if (t.kind === 'exact') openNearCluster(t);
      var ms = Math.round((performance.now() - t0) * 10) / 10;
      setDs('focusId', id); setDs('focusMs', ms); setDs('focusMode', t.kind); setDs('focusMoved', need ? 1 : 0); setDs('focusVisible', vis ? 1 : 0); setDs('focusZoom', map.getZoom());
      updateEdge();
    }
    if (!need) { arrive(); return true; }
    onEnd = function () { if (an && performance.now() - tStart < 640) return; map.off('moveend', onEnd); setTimeout(arrive, 0); };
    map.on('moveend', onEnd);
    setTimeout(arrive, 1600);

    if (t.bounds && t.kind === 'approx') {
      if (an) map.flyToBounds(t.bounds, { padding: [90, 90], maxZoom: t.z, duration: dur }); else map.fitBounds(t.bounds, { padding: [90, 90], maxZoom: t.z, animate: false });
    } else {
      var cz = map.getZoom(), z = (t.abroad || cz < t.z) ? t.z : Math.min(cz, t.z + 3);
      if (an) map.flyTo(t.ll, z, { duration: dur }); else map.setView(t.ll, z, { animate: false });
    }
    return true;
  }
  function openNearCluster(t) {
    var p = map.latLngToContainerPoint(t.ll), best = null, bd = 1e9;
    lastCls.forEach(function (cl) { var q = map.latLngToContainerPoint(cl.ll), d = p.distanceTo(q); if (d < bd) { bd = d; best = cl; } });
    if (best && bd < 26) spiderfy(best);
  }
  function drawFocus(pulse) {
    if (!focusLayer || !map) return;
    focusLayer.clearLayers();
    var sel = A.state.sel; if (!sel || sel.kind !== 'work') { focusTarget = null; return; }
    var t = targetOf(sel.id); focusTarget = t; if (!t || t.kind === 'approx') return;
    var cls = 'map-ring' + (pulse && !REDUCED ? ' pulse' : '') + (t.kind === 'approx' ? ' apx' : '');
    L.marker(t.ll, { icon: L.divIcon({ className: 'map-ringw', iconSize: [60, 60], iconAnchor: [30, 30], html: '<span class="' + cls + '"><i></i><i></i></span>' }), interactive: false, keyboard: false, zIndexOffset: 3400 }).addTo(focusLayer);
    var size = map.getSize(), p = map.latLngToContainerPoint(t.ll), left = p.x > size.x - 260;
    L.marker(t.ll, { icon: L.divIcon({ className: 'map-flw', iconSize: [0, 0], html: '<span class="map-flabel' + (left ? ' left' : '') + '">' + (t.kind === 'approx' ? '≈ ' : '') + esc(t.w.title_ko || t.w.title) + (t.kind === 'approx' ? '<small>' + esc(t.group.area.a.n) + ' 일대 · 정확한 주소 미확정</small>' : '') + '</span>' }), interactive: false, keyboard: false, zIndexOffset: 3500 }).addTo(focusLayer);
  }
  function hideEdge() { if (edgeEl) edgeEl.hidden = true; }
  function updateEdge() {
    if (!edgeEl || !map) return;
    var t = focusTarget, sel = A.state.sel;
    if (!t || !sel || sel.kind !== 'work' || focusBusy) { edgeEl.hidden = true; return; }
    var vis = t.bounds ? map.getBounds().intersects(t.bounds) : map.getBounds().contains(t.ll);
    if (vis) { edgeEl.hidden = true; return; }
    var sz = map.getSize(), p = map.latLngToContainerPoint(t.ll);
    var x = Math.max(150, Math.min(sz.x - 110, p.x)), y = Math.max(28, Math.min(sz.y - 46, p.y));
    var ang = Math.atan2(p.y - y, p.x - x) * 180 / Math.PI;
    if (Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1) { edgeEl.hidden = true; return; }
    edgeEl.hidden = false; edgeEl.style.left = x + 'px'; edgeEl.style.top = y + 'px';
    edgeEl.querySelector('.map-edgearrow').style.transform = 'rotate(' + ang + 'deg)';
    edgeEl.setAttribute('data-vis', '0');
  }
  function render(allowMove) {
    var st = A.state, hl = A.highlight();
    var sel = st.sel;
    var dimMode = sel && (sel.kind === 'person' || sel.kind === 'work');
    var withC = [], without = [];
    M.works.forEach(function (w) {
      if (!passWork(w)) return;
      var c = coordsOf(w);
      if (c) withC.push({ w: w, c: c }); else without.push(w);
    });
    apxGroups = [];
    var gmap = {};
    without.forEach(function (w) {
      var ar = w.approx && AP.areas[w.approx.key]; if (!ar || noL) return;
      var o = apxArea(w.approx.key); if (!o) return;
      var isSel0 = !!(sel && sel.kind === 'work' && sel.id === w.id), mine0 = !!(dimMode && hl.has(w.id));
      var g = gmap[o.key] || (gmap[o.key] = { area: o, list: [], isSel: false, mine: false, dim: false }); if (!gmap[o.key].added) { gmap[o.key].added = 1; apxGroups.push(g); }
      g.list.push({ w: w, isSel: isSel0, mine: mine0 }); g.isSel = g.isSel || isSel0; g.mine = g.mine || mine0 || isSel0;
    });
    apxGroups.forEach(function (g) { g.dim = !!(dimMode && !g.mine); });
    var apxN = apxGroups.reduce(function (n, g) { return n + g.list.length; }, 0);
    var selMine = [];
    var isPerson = !!(sel && sel.kind === 'person');
    var pKey = isPerson ? sel.id : null;
    if (pKey !== offPersonKey) { if (offPersonKey !== null || pKey !== null) offAll = false; offPersonKey = pKey; }
    markers = {};
    items = withC.map(function (o) {
      var isSel = !!(sel && sel.kind === 'work' && sel.id === o.w.id);
      var mine = !!(dimMode && hl.has(o.w.id));
      if (mine) selMine.push(o.c);
      return { w: o.w, c: o.c, isSel: isSel, mine: mine, dim: !!(dimMode && !mine), keep: isSel || mine };
    });
    if (map) {
      draw();
    }

    var cov = (M.meta || {}).map_coverage;
    var cnt = rootEl.querySelector('#map-count');
    cnt.textContent = '지도 ' + withC.length + '점 · 지도 밖 ' + without.length + '건' + (cov ? ' (전체 좌표 ' + cov.with_coords + '/' + cov.works_total + ')' : '') + (apxN ? ' · 대략 ' + apxN + '건' : '');
    cnt.title = '대략 위치 = 좌표는 없지만 출처에 시·읍 이름이 있어 점선 영역으로만 표시한 작품(정확 좌표 집계에 넣지 않음)' + ((M.meta || {}).map_approx != null ? ' · 전체 ' + M.meta.map_approx + '건' : '');
    var off = rootEl.querySelector('#map-off');
    var guide = rootEl.querySelector('#map-guide');
    var listing = without, head = '지도 밖 작품 (' + without.length + ')', tog = '';
    if (isPerson) {
      var pname = nm(M.byId[sel.id]);
      var mineOn = withC.filter(function (o) { return hl.has(o.w.id); }).length;
      var mineOff = without.filter(function (w) { return hl.has(w.id); });
      var total = M.works.filter(function (w) { return hl.has(w.id); }).length;
      var apxMineN = mineOff.filter(function (w) { return w.approx && AP.areas[w.approx.key]; }).length;
      guide.hidden = false;
      guide.className = 'map-guide' + (total ? '' : ' none');
      guide.innerHTML = '<b>' + esc(pname) + '의 작품:</b> ' + (total ?
        '지도 위 <b>' + mineOn + '</b>' + (mineOff.length ? ' · <button type="button" class="map-goff" data-goff="1" title="지도 밖 목록으로 이동">지도 밖 <b>' + mineOff.length + '</b>' + (apxMineN ? ' (그중 대략 위치 ' + apxMineN + ')' : '') + ' ↓</button>' : '') :
        '등록된 작품 없음');
      if (total) {
        listing = offAll ? without : mineOff;
        head = offAll ? '지도 밖 작품 전체 (' + without.length + ')' : pname + '의 지도 밖 작품 (' + mineOff.length + ')';
        tog = '<button type="button" class="map-offtoggle" data-offtoggle="1" aria-pressed="' + offAll + '">' + (offAll ? esc(pname) + '의 작품만 보기' : '전체 보기 (' + without.length + ')') + '</button>';
      }
    } else { guide.hidden = true; guide.innerHTML = ''; }
    var nrw = window.innerWidth <= 800;
    shOffN = without.length; shSoon();
    var offbtn = rootEl.querySelector('#map-offbtn'); if (offbtn) offbtn.textContent = '지도 밖 작품 (' + without.length + ')';
    rootEl.classList.toggle('mo-open', nrw && !!st.mo);
    off.innerHTML = (nrw ? '<div class="map-offhd"><button type="button" data-offclose="1">← 돌아가기</button><h3>' + esc(head) + '</h3></div>' : '<h3>' + esc(head) + '</h3>') + tog + '<p class="map-offnote">좌표를 확정하지 못한 작품입니다. 도시 중심 좌표로 추정해 점으로 찍지 않습니다. 출처에 시·읍 이름이 있는 작품(≈ 표시)만 점선 영역으로 대략 보여 줍니다. 현재 필터가 적용됩니다.</p>' +
      (isPerson && !listing.length ? '<p class="map-offnote">지도 밖 작품이 없습니다.</p>' : '') +
      listing.map(function (w) {
        var isSel = sel && sel.kind === 'work' && sel.id === w.id, mine = dimMode && hl.has(w.id);
        return '<button type="button" class="map-offitem' + (isSel ? ' on' : '') + (mine ? ' mine' : '') + (dimMode && !mine ? ' dim' : '') + '" data-w="' + esc(w.id) + '">' +
          '<span class="map-offt">' + esc(w.title) + '</span> <span class="map-offy">' + esc(w.years || w.year || '연도 미상') + '</span>' +
          '<span class="map-offd">' + esc(designers(w).map(nm).join(', ')) + ' · ' + esc(C.vocab('status', w.status)) + '</span>' +
          (w.approx && AP.areas[w.approx.key] ? '<span class="map-offapx">≈ 대략 위치 · ' + esc(w.approx.name) + ' 일대 (지도에 점선 영역으로 표시, 정확한 주소 미확정)</span>' : '') +
          (w.coords_note_public ? '<span class="map-offn">' + esc(w.coords_note_public) + '</span>' :  '<span class="map-offn">주소 자료를 아직 찾지 못함</span>') + '</button>';
      }).join('');
    off.classList.toggle('open', offOpen);
    var offNone = !nrw && !listing.length && !offAll;
    if (rootEl.classList.contains('off-none') !== offNone) { rootEl.classList.toggle('off-none', offNone); if (map) map.invalidateSize({ animate: false }); }
    var onEl = off.querySelector('.on'); if (onEl && onEl.scrollIntoView) onEl.scrollIntoView({ block: 'nearest' });
    if (map && MC[1] && !MC.done && phoneMap()) {
      MC.done = 1; var mid = decodeURIComponent(MC[2]);
      setTimeout(function () {
        if (MC[1] === 'point') { var o = items.filter(function (x) { return x.w.id === mid; })[0]; if (o) { map.setView(o.c, 14, { animate: false }); pointCard(o.w); } }
        else if (MC[1] === 'list') { showCard('cl', '<b>' + mid.split(',').length + '개 작품</b> (더 확대해도 갈라지지 않는 묶음)', mid.split(',').map(function (id) { return M.works.filter(function (w) { return w.id === id; })[0]; }).filter(Boolean)); }
        else if (MC[1] === 'apx') { var g = apxGroups.filter(function (x) { return x.area.key === mid; })[0]; if (g) { map.setView(g.area.cen, 11, { animate: false }); apxPick(g); } }
      }, 700);
    }

    if (map && allowMove) {
      var key = sel ? sel.kind + ':' + sel.id : '';
      if (key !== lastSelKey) {
        lastSelKey = key;
        var apxMine = apxGroups.filter(function (g) { return g.mine; }).map(function (g) { return g.area.cen; });
        if (sel && sel.kind === 'person' && (selMine.length || apxMine.length)) {
          map.fitBounds(selMine.concat(apxMine), { padding: [60, 60], maxZoom: 12, animate: false });
        } else if (sel && sel.kind === 'work') {
          var fm = clickSel === sel.id; clickSel = null;
          focusWork(sel.id, { fromMap: fm });
        } else if (sel && sel.kind === 'org') {
          var n = M.byId[sel.id];
          if (n && n.coords) map.setView([Number(n.coords.lat), Number(n.coords.lon)], Math.max(map.getZoom(), 9), { animate: false });
        }
      }
    }
  }

  A.mapFocus = function (id) { if (!id || (lastFocus.id === id && performance.now() - lastFocus.t < 500)) return; if (map) focusWork(id, { force: true }); };
  (function () { var sel0 = A.select; A.select = function (k, id) { if (k === 'work') { selT0 = performance.now(); selT0Id = id; } return sel0.apply(A, arguments); }; })();
  A.registerView('map', {
    mount: mount,
    update: function (state, changed) {
      if (!map) tryCreate();
      if (map) map.invalidateSize({ animate: false });
      if (changed && (changed.indexOf('view') >= 0 || changed.indexOf('page') >= 0 || changed.indexOf('resize') >= 0)) settle();
      if (!firstDone) {
        firstDone = true;
        if (map) {
          fitCH(false);
          var mz = new URLSearchParams(location.search).get('mz');
          if (mz) { var q = mz.split(',').map(Number); if (q.length === 3 && q.every(isFinite)) { userMoved = true; map.setView([q[0], q[1]], q[2], { animate: false }); } }
        }
      }
      render(true);
    },
    legend: legendHtml
  });
})();
