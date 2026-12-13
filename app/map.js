
(function () {
  'use strict';
  var A = window.AAOS, U = A.util, esc = U.esc, C = A.codes, M = A.model;
  var SW = [46.8, 8.2], ZOOM0 = 7, CH = [[45.82, 5.96], [47.81, 10.49]];

  var TILE_BOUNDS = [[45.398, 5.140], [48.231, 11.478]];
  var userMoved = false, tileLayer = null, loadEl = null, fixTimer = null;
  function fitCH(anim) { map.fitBounds(CH, { padding: [8, 8], animate: !!anim }); }
  function tilesInView() { return map.getZoom() >= TILE_MINZ && map.getBounds().intersects(TILE_BOUNDS); }
  function fitAll() {
    if (!items.length) return;
    userMoved = true;
    map.fitBounds(L.latLngBounds(items.map(function (o) { return o.c; })), { padding: [40, 40], animate: false });
  }
  var map = null, layer = null, schoolLayer = null, rootEl = null, noL = false;
  var yFrom = null, yTo = null, undated = true, yMin = 1900, yMax = 2026;
  var markers = {}, lastSelKey = null, firstDone = false;
  var offAll = new URLSearchParams(location.search).get('moff') === 'all';
  var offPersonKey = null;
  var LAB_OLD = new URLSearchParams(location.search).get('mlab') === 'old';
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
    if (o.sel) h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 6.5) + '" fill="#F1EAD8" fill-opacity=".85" stroke="#8E3720" stroke-width="2.2"/>';
    if (o.mine) h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 5.5) + '" fill="#F1EAD8" fill-opacity=".8" stroke="#171512" stroke-width="1.6"/>';
    if (o.prec === 'address') h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 3.5) + '" fill="none" stroke="' + col + '" stroke-width="1.1" stroke-opacity="' + Math.max(op, .6) + '"/>';
    else if (o.prec === 'wikidata') h += '<circle cx="' + c + '" cy="' + c + '" r="' + (r + 3.5) + '" fill="none" stroke="' + col + '" stroke-width="1.3" stroke-dasharray="1.6 2.6" stroke-linecap="round" stroke-opacity="' + Math.max(op, .6) + '"/>';
    h += '<path d="' + C.glyphPath(o.shape, c, c, r) + '" fill="' + (built ? col : '#F1EAD8') + '" fill-opacity="' + (built ? op : .92) + '" stroke="' + col + '" stroke-opacity="' + Math.max(op, .75) + '" stroke-width="' + (built ? 1.2 : (plan ? 2 : 1.3)) + '"' + (plan ? ' stroke-dasharray="2.6 2"' : '') + '/>';
    return h + '</svg>';
  }
  function legendHtml() {
    var sw = function (shape, st, prec) { return glyph({ size: 26, r: 7, shape: shape, color: st, status: 'built', prec: prec }); };
    var e = C.schoolStyle('ETH');
    return '' +
      '<div>' + sw('circle', '#554E40') + sw('square', '#554E40') + sw('triangle', '#554E40') + sw('pentagon', '#554E40') + '<span>모양 = 설계 인물의 학교 (ETH 원 · EPFL 네모 · USI 삼각 · 복수·기타 오각형). 같은 학교 색(파랑·황토·자주)은 학교를 알리는 표시일 뿐 평가가 아님</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'project' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'unknown' }) + '<span>꽉 찬 면 = 준공 · 빈 면+점선 윤곽 = 계획·공모 · 빈 면+가는 실선 = 상태 미상</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', prec: 'address' }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', prec: 'wikidata' }) + '<span>좌표 정밀도: 고리 없음 = 건물 · 실선 고리 = 주소 · 점선 고리 = 위키데이터(대략 위치)</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', opacity: 1 }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', opacity: .68 }) + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', opacity: .4 }) + '<span>진하기 A · B · C = 작품 출처 확신도</span></div>' +
      '<div><span class="map-cl lg">3</span><span>숫자 원 = 가까이 겹친 작품 묶음. 누르면 확대·펼침 (선택한 작품·인물의 작품은 묶이지 않음)</span></div>' +
      '<div><span class="map-schoolpin"><span class="map-pg">' + C.glyphSvg('circle', 12, '#1B3560') + '</span>ETH</span><span>학교 위치(기관 좌표가 있는 학교만)</span></div>' +
      '<div>' + glyph({ size: 26, r: 7, shape: 'circle', color: e.color, status: 'built', sel: true }) + '<span>선택한 작품·인물의 작품 (나머지는 흐려짐). 좌표가 없는 작품은 지도 옆 목록에만 있음 (도시 중심으로 추정해 찍지 않음)</span></div>';
  }

  function mount(el) {
    rootEl = el;
    el.innerHTML =
      '<div class="map-wrap">' +
      '<div class="map-bar">' +
        '<span class="map-yr"><b>연도</b> <input type="number" class="map-in" id="map-from" min="1800" max="2100" aria-label="시작 연도"> – <input type="number" class="map-in" id="map-to" min="1800" max="2100" aria-label="끝 연도"></span>' +
        '<label class="map-ck"><input type="checkbox" id="map-undated" checked> 연도 없는 작품도</label>' +
        '<button type="button" class="rt reset" id="map-yreset">연도 초기화</button>' +
        '<button type="button" class="rt" id="map-home">스위스 전체 보기</button>' +
        '<button type="button" class="rt" id="map-all" title="좌표가 있는 모든 작품이 한 화면에 들어오게 맞춤">전체 작품 보기</button>' +
        '<span class="map-count" id="map-count" role="status"></span>' +
      '</div>' +
      '<div class="map-guide" id="map-guide" role="status" hidden></div>' +
      '<div class="map-main"><div class="map-cwrap"><div class="map-canvas" id="map-canvas"></div><div class="map-loading" id="map-loading" role="status"><i></i>지도 불러오는 중</div></div>' +
      '<aside class="map-off" id="map-off" aria-label="지도에 없는 작품" tabindex="-1"></aside></div>' +
      '</div>';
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
    el.querySelector('#map-home').addEventListener('click', function () { if (map) { userMoved = false; fitCH(true); } });
    el.querySelector('#map-all').addEventListener('click', function () { if (map) fitAll(); });
    el.querySelector('#map-guide').addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('[data-goff]')) {
        var o = el.querySelector('#map-off'); if (o.scrollIntoView) o.scrollIntoView({ block: 'nearest' });
        o.scrollTop = 0; try { o.focus({ preventScroll: true }); } catch (e) { o.focus(); }
      }
    });
    el.querySelector('#map-off').addEventListener('click', function (ev) {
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
    map = L.map(cv, { zoomControl: true, worldCopyJump: false, zoomSnap: .5, minZoom: 2, maxBounds: [[-80, -200], [84, 200]], maxBoundsViscosity: .7 });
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
    schoolLayer = L.layerGroup().addTo(map);
    layer = L.layerGroup().addTo(map);
    spiderLayer = L.layerGroup().addTo(map);
    map.on('zoomend', function () { draw(true); });
    map.on('zoomstart click', clearSpider);
    render(false);
  }

  function settle() {
    if (fixTimer) clearTimeout(fixTimer);
    var run = function () {
      fixTimer = null;
      if (!rootEl || !rootEl.offsetParent) return;
      if (!map) { tryCreate(); if (!map) return; }
      map.invalidateSize({ animate: false });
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
      html: glyph({ shape: ss.shape, color: ss.color, status: w.status, prec: w.coords.precision, opacity: cs.opacity, sel: o.isSel, mine: o.mine && !o.isSel })
    });
    var m = L.marker(ll || o.c, { icon: icon, title: w.title, alt: w.title, zIndexOffset: o.isSel ? 2000 : (o.mine ? 1000 : (cs.ink === 1 ? 100 : 0)), riseOnHover: true });
    m.bindTooltip(tipHtml(w), { direction: 'top', offset: [0, -12], className: 'map-tip' });
    m.on('click', function () { A.select('work', w.id); });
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
  function clusterIcon(cl) {
    var n = cl.list.length, s = n >= 20 ? 44 : n >= 8 ? 38 : 32;
    return L.divIcon({ className: 'map-clw', iconSize: [s, s], iconAnchor: [s / 2, s / 2],
      html: '<span class="map-cl' + (cl.dim ? ' dim' : '') + '" style="width:' + s + 'px;height:' + s + 'px;line-height:' + (s - 4) + 'px">' + n + '</span>' });
  }
  function draw(noWorld) {
    if (!map) return;
    layer.clearLayers(); clearSpider(); markers = {};
    var z = map.getZoom(), R = z >= 17 ? 5 : CL_R, cls = [];
    mkBoxes = []; mkZoom = z;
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
      var cs0 = cl.list.length >= 20 ? 44 : cl.list.length >= 8 ? 38 : 32; mkBoxes.push({ x: cl.x, y: cl.y, w: cs0 / 2 + 2, h: cs0 / 2 + 2, t: 'c' });
      cl.ll = map.unproject(L.point(cl.x, cl.y), z);
      cl.dim = cl.list.every(function (o) { return o.dim; });
      var m = L.marker(cl.ll, { icon: clusterIcon(cl), title: cl.list.length + '개 작품 묶음', alt: cl.list.length + '개 작품 묶음', zIndexOffset: 50 });
      var names = cl.list.slice(0, 6).map(function (o) { return esc(o.w.title); }).join('<br>');
      m.bindTooltip('<b>' + cl.list.length + '개 작품</b> (누르면 펼침)<br>' + names + (cl.list.length > 6 ? '<br>…' : ''), { direction: 'top', offset: [0, -14], className: 'map-tip' });
      m.on('click', function () {
        var b = L.latLngBounds(cl.list.map(function (o) { return o.c; }));
        var tiny = map.latLngToContainerPoint(b.getNorthEast()).distanceTo(map.latLngToContainerPoint(b.getSouthWest())) < 14;
        if (map.getZoom() >= 16 || (tiny && map.getZoom() >= 13)) spiderfy(cl);
        else if (tiny) map.setView(cl.ll, 16, { animate: false });
        else map.fitBounds(b, { padding: [70, 70], maxZoom: 17, animate: false });
      });
      m.addTo(layer);
    });
    drawSchools();
    if (!noWorld) worldRedraw();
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
    cnt.textContent = '지도 ' + withC.length + '점 · 지도 밖 ' + without.length + '건' + (cov ? ' (전체 좌표 ' + cov.with_coords + '/' + cov.works_total + ')' : '');
    var off = rootEl.querySelector('#map-off');
    var guide = rootEl.querySelector('#map-guide');
    var listing = without, head = '지도 밖 작품 (' + without.length + ')', tog = '';
    if (isPerson) {
      var pname = nm(M.byId[sel.id]);
      var mineOn = withC.filter(function (o) { return hl.has(o.w.id); }).length;
      var mineOff = without.filter(function (w) { return hl.has(w.id); });
      var total = M.works.filter(function (w) { return hl.has(w.id); }).length;
      guide.hidden = false;
      guide.className = 'map-guide' + (total ? '' : ' none');
      guide.innerHTML = '<b>' + esc(pname) + '의 작품:</b> ' + (total ?
        '지도 위 <b>' + mineOn + '</b> · <button type="button" class="map-goff" data-goff="1" title="지도 밖 목록으로 이동">지도 밖 <b>' + mineOff.length + '</b> ↓</button>' :
        '등록된 작품 없음');
      if (total) {
        listing = offAll ? without : mineOff;
        head = offAll ? '지도 밖 작품 전체 (' + without.length + ')' : pname + '의 지도 밖 작품 (' + mineOff.length + ')';
        tog = '<button type="button" class="map-offtoggle" data-offtoggle="1" aria-pressed="' + offAll + '">' + (offAll ? esc(pname) + '의 작품만 보기' : '전체 보기 (' + without.length + ')') + '</button>';
      }
    } else { guide.hidden = true; guide.innerHTML = ''; }
    off.innerHTML = '<h3>' + esc(head) + '</h3>' + tog + '<p class="map-offnote">좌표를 확정하지 못한 작품입니다. 도시 중심 좌표로 추정해 찍지 않습니다. 현재 필터가 적용됩니다.</p>' +
      (isPerson && !listing.length ? '<p class="map-offnote">지도 밖 작품이 없습니다.</p>' : '') +
      listing.map(function (w) {
        var isSel = sel && sel.kind === 'work' && sel.id === w.id, mine = dimMode && hl.has(w.id);
        return '<button type="button" class="map-offitem' + (isSel ? ' on' : '') + (mine ? ' mine' : '') + (dimMode && !mine ? ' dim' : '') + '" data-w="' + esc(w.id) + '">' +
          '<span class="map-offt">' + esc(w.title) + '</span> <span class="map-offy">' + esc(w.years || w.year || '연도 미상') + '</span>' +
          '<span class="map-offd">' + esc(designers(w).map(nm).join(', ')) + ' · ' + esc(w.status || '') + '</span>' +
          (w.coords_note_public ? '<span class="map-offn">' + esc(w.coords_note_public) + '</span>' :  '<span class="map-offn">주소 자료를 아직 찾지 못함</span>') + '</button>';
      }).join('');
    var onEl = off.querySelector('.on'); if (onEl && onEl.scrollIntoView) onEl.scrollIntoView({ block: 'nearest' });

    if (map && allowMove) {
      var key = sel ? sel.kind + ':' + sel.id : '';
      if (key !== lastSelKey) {
        lastSelKey = key;
        if (sel && sel.kind === 'person' && selMine.length) {
          map.fitBounds(selMine, { padding: [60, 60], maxZoom: 12, animate: false });
        } else if (sel && sel.kind === 'work' && markers[sel.id]) {
          var ll = markers[sel.id].getLatLng();
          if (!map.getBounds().contains(ll)) map.setView(ll, Math.max(map.getZoom(), 10), { animate: false });
        } else if (sel && sel.kind === 'org') {
          var n = M.byId[sel.id];
          if (n && n.coords) map.setView([Number(n.coords.lat), Number(n.coords.lon)], Math.max(map.getZoom(), 9), { animate: false });
        }
      }
    }
  }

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
