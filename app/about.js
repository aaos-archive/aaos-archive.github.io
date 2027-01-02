
(function () {
  'use strict';
  var A = window.AAOS, esc = A.util.esc;

  var SITE = A.SITE = {
    operator: 'aaos 운영자',
    correction: 'aaos.archive@gmail.com',
    correctionSubject: '[aaos 정정 요청]',
    purpose: '비상업 연구·교육용 아카이브'
  };
  function asOf() { var g = A.meta && A.meta.generated_at; return g ? String(g).slice(0, 10) : '미상'; }
  function noticeHtml() {
    return '<ul class="plain notice">' +
      '<li><b>성격:</b> ' + esc(SITE.purpose) + '입니다. 광고·유료 서비스·방문 통계가 없습니다.</li>' +
      '<li><b>운영:</b> ' + esc(SITE.operator) + '</li>' +
      '<li><b>데이터 기준일:</b> ' + esc(asOf()) + '</li>' +
      '<li><b>정정 요청:</b> ' + (SITE.correction ? '<a href="mailto:' + esc(SITE.correction) + '?subject=' + encodeURIComponent(SITE.correctionSubject || '') + '">' + esc(SITE.correction) + '</a>' : '전용 주소 — 공개 전 개설 예정') + '. 잘못된 사실, 출처, 개인 정보에 관한 요청을 받습니다.</li></ul>';
  }
  A.noticeHtml = noticeHtml;

  var regN = ((A.data && A.data.nodes) || []).filter(function (n) { return n.registration_basis && !/^P13/.test(n.registration_basis); }).length, reg13 = ((A.data && A.data.nodes) || []).filter(function (n) { return /^P13/.test(n.registration_basis || ''); }).length;
  var routeN = ((A.data && A.data.routes) || []).length, profN = ((A.data && A.data.nodes) || []).filter(function (n) { return n.profile; }).length;
  A.CHANGELOG = [
    { date: '2027-01-03', text: '관계망을 노선도로 바꿨습니다. 선 하나가 선생 한 명, 역이 배운 사람이고, 바탕의 구역은 기록이 있는 학교입니다. 두 학교 이상이면 구역이 겹친 곳에 놓입니다. 공동 저술과 해석 관계, 경향까지 그린 예전 그림은 위쪽 줄 끝의 “All relations”에 있습니다.' },
    { date: '2027-01-02', text: '학습 경로 5(Dolf Schnebli와 제자들)를 더했습니다. Herzog, de Meuron, Diener가 Schnebli에게 배우거나 조교로 일한 기록과 Schnebli가 Sert에게 배운 기록의 출처를 더 나은 것으로 바꾸고, Diener의 디플롬 연도를 1975년으로 고쳤습니다.' },
    { date: '2027-01-01', text: '폰 흐름도를 지도처럼 확대할 수 있게 했습니다. 두 손가락으로 벌릴수록 성, 전체 이름, 한글 이름과 연도, 사건 이름과 사람 사이의 선이 나타납니다. 손가락으로 할 수 있는 일을 하던 단추(창 크기, 확대·축소, “외 N” 등)를 폰에서 뺐습니다. 학습 경로 목록은 소개 맨 위로 합쳤습니다.' },
    { date: '2027-01-01', text: '폰 화면을 고쳤습니다. 관계망은 배운 사람(위)·고른 사람(가운데)·가르친 사람(아래)을 선으로 잇고 카드에 관계를 적습니다. 지나온 길을 보여 줍니다. 인물 창은 손가락을 따라 움직이고, 끝까지 내려도 이름 줄이 남아 다시 올릴 수 있습니다. 학습 경로와 방법론은 아래 “소개” 탭에 모았습니다.' },
    { date: '2027-01-01', text: '화면을 쓰기 쉽게 고쳤습니다. 인물 카드를 “누구에게 배웠나 / 누구를 가르쳤나 / 함께 일한 사람 / 재직”으로 묶고 원문 인용은 접었습니다. 폰에서는 카드가 반 높이로 열려 뒤의 그림과 아래 탭이 함께 보입니다. PC 위쪽 단추는 학교와 연도만 남기고 나머지는 “더 보기”에 넣었으며, 연도를 고르면 그 10년에 재직 기록이 있는 이름이 또렷해집니다. 관계망과 학습 경로에 한글 이름을 함께 적었고, 학습 경로 글 속의 이름을 누르면 인물 카드가 열립니다.' },
    { date: '2027-01-01', text: 'ETH의 역대 교수 명단(ETHistory)에서 1970년 이후의 설계·시공·역사·조경 교수 ' + reg13 + '명을 새로 넣었습니다. 퇴임 연도를 공식 자료에서 찾지 못한 사람은 비워 두었습니다.' },
    { date: '2026-12-30', text: 'ETH의 역대 교수 명단(ETHistory, ETH 웹 보관소 사본)과 대조해 ETH 교수 11명의 기록을 고쳤습니다. A. H. Steiner, Roth, Werner M. Moser, Waltenspühl, Custer, Camenzind, Jaray는 시작 연도를 새로 넣었고, 그중 Steiner와 Moser는 끝난 해도 넣었습니다. Campi, Studer, Henz, Ruchat-Roncati는 ETH 자료로 확인되어 확신도를 A로 올렸습니다. Roth의 끝난 해는 ETH 명단이 1970년, gta가 1971년으로 달라 명단을 따르고 둘 다 적었습니다. 이어서 Hofer의 끝난 해를 1980년에서 1979년으로 고치고, Inès Lamunière의 ETH 조교수 경력(1992–93)을 더했습니다.' },
    { date: '2026-12-29', text: 'ETH·EPFL에서 끝난 해를 몰라 점선으로 두었던 재직 기록을 다시 조사했습니다. 11명의 끝난 해를 넣고, 그중 Meili·Markus Peter·Steinmann은 임용 연도도 바로잡았습니다. Campi와 Studer의 끝난 해는 위키백과만 근거라 확신도를 C로 두었습니다. 고침: 기관을 세운 해를 재직 시작으로 그리던 오류(Gubler의 EPFL, Botta의 USI, Roth의 ETH)를 고쳤습니다.' },
    { date: '2026-12-23', text: '폰 흐름도: 학교 이름을 누르면 그 학교만 펼쳐, 한 줄에 한 사람씩 이름과 재직 막대를 함께 보여 줍니다. 고침: 끝난 해 기록이 없는 사람의 막대가 폰에서 2026년까지 이어져 지금도 재직 중인 것처럼 보였습니다. 이제 그 학교 현직으로 확인된 사람만 이어 그리고, 나머지는 점선과 “?”로 표시하며 사망한 해를 넘기지 않습니다.' },
    { date: '2026-12-23', text: '폰 흐름도 첫 화면: 왼쪽 연도를 단추 모양으로 바꾸고, 연도를 누르면 이름이 보인다는 안내 한 줄을 넣었습니다. 한 번 확대하면 안내는 사라집니다.' },
    { date: '2026-12-23', text: '인물 ' + ((A.data && A.data.nodes) || []).filter(function (n) { return n.kind === 'person'; }).length + '명과 학습 경로 ' + routeN + '편에 고정 주소 페이지를 만들었습니다(예: /people/aldo-rossi/, /routes/1/). 인물 패널과 경로 화면에 “고정 주소 페이지” 링크가 있고, 첫 화면에 인물 목록 링크가 있습니다. 스크립트 없이도 읽히며 원문 인용은 접어 둡니다. 함께 문장도 고쳤습니다: 사무소 직원 관계는 “의 사무소에서 근무함”으로, “(으)로”는 받침에 맞게 씁니다.' },
    { date: '2026-12-23', text: '지도를 열었다가 학습 경로·소개·방법론으로 옮기면 지도가 화면에 남던 오류와, 폰 지도에서 더보기의 “방법론”이 눌리지 않던 오류를 고쳤습니다.' },
    { date: '2026-12-23', text: '새 관계 유형 ‘배움’: 출처에 “제자”이거나 “~에게 배웠다”고만 적힌 관계를 가는 실선으로 보여 줍니다. 디플롬이나 조교였다는 뜻은 아닙니다. 흐름도에서는 1950년 이전에만 재직한 인물을 그림에서 빼고 “흐름도 밖 인물” 목록에 넣었습니다. 이름 줄임(de Meuron 등), 폰 관계망 카드의 긴 성 줄바꿈, 졸업 연도만 있는 지도 관계의 연도 표기도 고쳤습니다.' },
    { date: '2026-12-23', text: '첫 화면 정리: 학습 경로 ' + routeN + '편을 첫 화면 맨 위에 놓았습니다. 예전의 ‘추천 경로’는 ‘연결 강조’로 이름을 바꿨습니다. 모든 관계에 기간이 있다고 적었던 잘못된 문구를 고쳤고, 영어로 남아 있던 분류 이름을 한국어로 옮겼습니다.' },
    { date: '2026-12-14', text: '학습 경로와 인물 소개(P6-C/D): 위쪽 [학습 경로]에서 ' + routeN + '개 경로(학습 경로 1, Tendenza에서 Analoge Architektur까지)를 열 수 있고, 인물 ' + profN + '명의 패널 맨 위에 문장마다 사실·해석 표지, 확신도, 출처가 붙은 소개 상자를 더했습니다.' },
    { date: '2026-12-14', text: 'ETH 연보 1970–89 인물 추가(P6-B): 연보에 교수로 나오는 설계·역사이론 인물 ' + regN + '명을 더했습니다. 다른 인물과의 연결이 아직 없는 사람은 패널에 그렇게 적습니다.' },
    { date: '2026-12-14', text: '편향 표시(P6-A): 흐름도 연도 축 아래에 학교·연대별 자료 밀도 띠를 더했습니다(엷은 칸은 자료가 엷다는 뜻). 이름 크기의 기본을 같은 크기로 바꿨고(관계 수·후속 계보 수는 선택), 인물 패널에 확신도별 근거 줄을 넣었으며, 방법론 10절에 학교·연대별 한계 표를 넣었습니다.' },
    { date: '2026-12-14', text: 'USI 보충: USI 공식 인물 디렉터리 기준으로 현직 교수층에 USI를 더했습니다. 기존 인물 10명에 현직 표시를 붙이고, 새 인물 14명(현직 13명, 기존 인물과 이어진 명예교수 1명)을 넣었습니다. 현직은 이제 ' + curCounts().total + '명(흐름도 ' + curCounts().on_flow + '명, 흐름도 밖 ' + curCounts().list_only + '명)입니다.' },
    { date: '2026-12-14', text: '흐름도 이름 크기 기준 선택(관계 수 / 후속 계보 수)과 강사 표시(패널·점선 막대)를 더했습니다. 작은 화면에서는 인물을 고르면 패널로 이동하고 “흐름도로 돌아가기” 단추가 생깁니다.' },
    { date: '2026-12-14', text: '화면 정리: ‘현직 명단’을 ‘흐름도 밖 인물’ 패널(현직·그 밖 두 탭)로 넓혀 흐름도에 닿지 않던 인물에게도 두 번 클릭으로 닿게 했습니다. 웹 보관본 명단 관측은 한 줄로 묶고 공식 재직 기간 아래 “근거 보강”으로 접었습니다. 검색은 ü/ö/ä를 ue/oe/ae로 쓴 표기(Zuerich, Mueller)도 찾습니다.' },
    { date: '2026-12-14', text: '실무 계보 보강: 기존 인물의 사무소 근무·파트너·설립 관계 25건과 사무소 5곳을 더했습니다(대부분 확신도 C). 사무소 사이트로 7건을 B로 올렸고, 6명의 Wikidata ID를 확인했습니다.' },
    { date: '2026-12-14', text: 'ETH 재직 연도 보강: ETH 임명 발표, 연차보고서, 부고와 퇴임 기사로 시작·끝 연도를 채웠습니다(시작 +33, 끝 +11). 확신도 C 관계 26건을 학교·본인 공식 출처로 확인해 A·B로 올렸습니다. 임명 발표 연도는 착임 연도와 다를 수 있어 "추정"으로 표시합니다.' },
    { date: '2026-12-14', text: '실무 계보 추가: 데이터에 있는 건축가의 사무소에서 일한 뒤 ETH·EPFL·USI에서 가르친 사람 17명과 사무소 5곳, 사무소 근무 관계 27건. 새 출처는 대부분 확신도 C(위키백과·건축 데이터베이스)입니다.' },
    { date: '2026-12-14', text: '전시 사건 1건(Minimal-Tradition, 1996 밀라노 트리엔날레 스위스 섹션)과 Tendenza의 다른 이름 1건(Ticino School, 누가 그렇게 불렀는지와 함께)을 더했습니다. EPFL·USI 쪽 새 경향은 출처 기준(이름·묶은 사람·묶인 사람)을 채운 것이 없어 더하지 않았습니다.' },
    { date: '2026-12-14', text: '현직 교수층 추가: ETH·EPFL 공식 명단 기준 현직 40명(흐름도 13명, 현직 명단에만 27명), 확인일 2026-12-14. 당시 USI는 공식 명단에 접근하지 못해 빠졌습니다(아래 USI 보충 참고).' },
    { date: '2026-12-14', text: '첫 공개. 같은 날 시작한 베타를 마치고 검색엔진 색인을 허용했습니다. 공개 시점 규모: 인물 78명 · 관계 396건 · 작품 180건 · 사건 5개 · 경향 2개.' }
  ];
  function coordCreditCounts() {
    var C = A.COORD_CREDITS || {}, n = {}, seen = {};

    var W = window.AAOS_DATA && AAOS_DATA.works || {};
    Object.keys(W).forEach(function (k) { W[k].forEach(function (w) { if (seen[w.id] || !w.coords || !w.coords.source) return; seen[w.id] = 1; var h; try { h = new URL(w.coords.source).hostname.replace(/^www\./, ''); } catch (e) { return; } n[h] = (n[h] || 0) + 1; }); });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).map(function (h) { return esc(C[h] ? C[h].short : h) + ' ' + n[h] + '건'; }).join(', ');
  }

  function curCounts() { return (A.meta && A.meta.current_counts) || { total: 0, on_flow: 0, list_only: 0, visiting: 0, checked: [] }; }
  function currentHtml() {
    var c = curCounts(), chk = (c.checked || []).join(', ') || '미기재';
    var iso = (A.meta && A.meta.isolated_shared) || [], pre = ((A.meta && A.meta.pre_axis) || []).filter(function (id) { return iso.indexOf(id) < 0; }), o = { cur: iso.filter(function (id) { return A.isCurrent(id); }).length, other: 0, pre: pre.length }; o.other = iso.length - o.cur + pre.length;
    return '<ul class="plain">' +
      '<li>1970–89 ETH 연보(A)에 교수로 나오는 설계·역사이론 인물은 기존 인물과의 연결이 없어도 등록합니다.</li>' +
      '<li>ETH 역대 교수 명단(ETHistory)에 실린 1970년 이후의 건축 설계·시공·역사·조경 교수도 같은 방식으로 등록합니다(' + reg13 + '명, 2027-01-01). 고고학·문화재 보존·컴퓨터 설계 전공 교수는 이 아카이브의 범위 밖으로 보아 넣지 않았습니다. 이 규칙은 아직 ETH에만 적용했습니다. EPFL과 USI의 조경·구조 교수는 넣지 않아 학교 사이의 인원수를 비교할 수 없습니다.</li>' +
      '<li><b>범위:</b> ETH 건축학과와 EPFL 건축학과의 공식 교수 명단에서, 건축 설계·역사이론 계열의 정교수·부교수·조교수(정년 트랙 포함)를 넣었습니다. 객원교수는 “객원”으로 표시해 포함하고(Lütjens·Padmanabhan은 명단이 아니라 ETH 이사회의 2026년 12월 발표가 근거), 강사·연구원·명예교수는 넣지 않았습니다. 현재 ' + c.total + '명(그중 객원 ' + c.visiting + '명)입니다.</li>' +
      '<li><b>확인일과 재확인:</b> 현직 표시는 확인일(' + esc(chk) + ') 기준이며, 매년 한 번 다시 확인합니다. 공식 명단이 직급을 적지 않은 경우(ETH)에는 직급을 추정하지 않고 명단의 직함을 그대로 보여 줍니다. 생존 인물은 공식 페이지의 직업 정보만 쓰고 사진은 쓰지 않습니다.</li>' +
      '<li><b>USI:</b> USI 멘드리시오 건축 아카데미(Accademia di architettura)의 공식 인물 디렉터리(search.usi.ch, 2026-12-14 확인)에 실린 교수 직위 32명을 같은 기준으로 판정했습니다. 설계·역사이론 계열 현직 23명(기존 인물 10명 포함)을 넣었고, 조경·구조·제작 기술·경제사·철학 계열 6명과 기존 인물과 이어지지 않은 명예교수 1명은 넣지 않았습니다. 디렉터리에는 이름과 직위만 적혀 있어 재직 시작 연도는 없습니다. 새로 넣은 인물의 계열 판정은 주로 위키백과 등 다른 출처(확신도 C)에 기댑니다.</li>' +
      '<li><b>흐름도 밖 인물(현직 ' + o.cur + '명 · 그 밖 ' + o.other + '명):</b> 다른 인물과의 직접 관계도 없고 기관·사건을 다른 인물과 공유하지도 않는 인물 ' + (o.cur + o.other - o.pre) + '명은 흐름도의 혼잡을 막고 근거 없는 선을 긋지 않기 위해 이어 그리지 않고, 상단의 “흐름도 밖 인물” 패널에 모았습니다. 여기에 연도가 적힌 재직이 모두 1950년(흐름도 연도 축의 시작) 앞에서 끝난 인물 ' + o.pre + '명도 함께 둡니다(이름 옆 글 “1950년 이전 재직”). 이들은 막대를 축 가장자리에 붙여 그리지 않고, 목록에 재직 연도를 그대로 적습니다. 인물 패널·관계망·검색에는 그대로 있습니다. 탭은 둘입니다. <b>현직 ' + o.cur + '명</b>은 공식 명단에는 있으나 이 아카이브의 기존 인물·기관과 이어진 기록이 없어 흐름도에 놓지 않은 사람이고, <b>그 밖 ' + o.other + '명</b>은 현직 표지는 없는 사람으로, 기록이 기관에만 걸려 있고 다른 인물과 공유하는 기록이 없는 사람과 1950년 이전 재직 인물입니다(재직 연도가 있으면 흐름도에도 막대로 놓이며, 패널에 “흐름도에도 표시”로 적습니다). 이름 옆 글(“관계 기록 없음”, “다른 인물과 공유하는 기록 없음” 등)은 데이터에서 판단한 이유입니다. 두 번의 클릭(탭, 이름)으로 ' + (o.cur + o.other) + '명 모두의 인물 패널에 닿습니다. 근거 없는 연결을 만들지 않는다는 방법론(§1·§4)에 따른 것이며, 기록이 늘어 연결이 생기면 다음 빌드에서 흐름도로 올라옵니다. 이름을 누르면 같은 인물 패널이 열립니다. “현직만 보기”를 켜면 흐름도에서 현직이 아닌 이름이 흐려집니다.</li>' +
      '<li><b>웹 보관본 명단 관측:</b> ETH·EPFL의 옛 교수 명단 웹 보관본에 이름이 올라 있다는 기록은 “관측”으로 따로 묶습니다. 날짜는 명단이 실린 시점이지 임용·퇴임일이 아닙니다. 같은 인물·같은 기관의 관측은 한 줄(“웹 보관본 명단 관측 N회”)로 접고, 공식 재직 기간이 있으면 그 줄 아래 “근거 보강”으로 둡니다. 공식 기간이 없으면 관측이 유일한 연도 근거이므로 펼쳐 두고 “재직 확인 시점” 표지를 붙입니다. 흐름도 막대는 공식 기간 안의 관측점을 그리지 않습니다.</li></ul>';
  }
  function changelogHtml() {
    return '<p>현재 데이터 기준일: ' + esc(asOf()) + '</p><ul class="plain changelog">' + A.CHANGELOG.map(function (c) { return '<li><b>' + esc(c.date) + '</b> ' + esc(c.text) + '</li>'; }).join('') + '</ul>';
  }

  A.stageText = function () {
    var s = A.meta && A.meta.site; if (!s || !s.beta) return '';
    return '베타 · 데이터 기준일 ' + asOf() + ' · 정정 요청 ' + SITE.correction;
  };
  A.stageHtml = function () {
    var t = A.stageText(); if (!t) return '';
    return '<p class="stage-line" role="note"><b>베타</b> · 데이터 기준일 ' + esc(asOf()) + ' · 정정 요청 <a href="mailto:' + esc(SITE.correction) + '?subject=' + encodeURIComponent(SITE.correctionSubject || '') + '">' + esc(SITE.correction) + '</a></p>';
  };

  function counts() {
    var m = A.meta, E = A.model.edges, c = { A: 0, B: 0, C: 0 }, it = 0;
    E.forEach(function (e) { if (c[e.conf] != null) c[e.conf]++; if (A.codes.isInterp(e)) it++; });
    return { m: m, conf: c, interp: it, edges: E.length };
  }
  function sw(shape, color) { return A.codes.glyphSvg(shape, 14, color || 'none', color || '#171512'); }

  function limitsHtml() {
    var L = A.meta && A.meta.limits; if (!L) return '';
    var rows = L.schools.map(function (s) { return '<tr><th scope="row">' + esc(s.code) + '</th><td>' + s.people + '</td><td>' + s.relations + '</td><td>' + s.per_person.toFixed(1) + '</td><td>' + Math.round(s.c_ratio * 100) + '%</td><td>' + s.off_flow + '</td></tr>'; }).join('');
    var dec = L.taught_by_decade, mx = Math.max.apply(null, dec.map(function (d) { return d.n; })) || 1;
    var dh = dec.map(function (d) { return '<th scope="col">' + d.decade + '년대</th>'; }).join(''), dd = dec.map(function (d) { return '<td' + (d.n < mx * .25 ? ' class="thin" title="자료 엷음(최대 연대의 25% 미만)"' : '') + '>' + d.n + '</td>'; }).join('');
    return '<h4>이 아카이브의 한계(빌드 때 자동 계산)</h4>' +
      '<p><b>빈 곳은 사람이 적었다는 뜻이 아니라 자료가 엷다는 뜻입니다.</b> 아래 표는 이 아카이브가 어디에 치우쳐 있는지를 숫자로 보여 줍니다.</p>' +
      '<table class="lim"><caption>학교별 (학교 소속 = 그 학교에서 가르쳤거나 배운 관계가 있는 인물)</caption><thead><tr><th scope="col">학교</th><th scope="col">인물 수</th><th scope="col">관계 수</th><th scope="col">1인당 관계</th><th scope="col">C 비율</th><th scope="col">흐름도 밖 인원</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<table class="lim"><caption>재직 시작 연대별 가르침 관계 수 (연도 있는 것)</caption><thead><tr>' + dh + '</tr></thead><tbody><tr>' + dd + '</tr></tbody></table>' +
      '<p class="note">관계 수 = 그 학교 소속 인물이 어느 한쪽인 공개 관계(해석 층 포함, 검증 전 단서 제외). 한 사람이 두 학교에 걸치면 양쪽에 셉니다. 흐름도 밖 인원 = 다른 인물·기관·사건과 공유하는 기록이 없어 흐름도 밖에 둔 인원입니다. 시대 편향: 1970–80년대 기록이 2000년대 이후보다 훨씬 적은 것은 그 시기의 연보를 구하지 못해서이기도 합니다(ETH 1995–2001 연보 미확보). 흐름도 위쪽의 자료 밀도 띠가 같은 내용을 학교별로 보여 줍니다. 띠에서 USI의 1996년 설립 전 칸은 “설립 전”으로 비워 두고, 2020년대 칸이 엷은데 현직 명단 인물이 있으면 “현직 시작 연도 미상”으로 따로 표시합니다(현직 명단 인물은 재직 시작 연도가 없어 칸에 세어지지 않습니다).</p>';
  }

  A.introHtml = function () {
    var k = counts(), m = k.m, st = A.codes.schoolStyle;
    var schools = A.codes.schools.map(function (c) { return '<span class="pill">' + A.codes.glyphSvg(st(c).shape, 12, st(c).color) + ' ' + esc(c) + '</span>'; }).join('');
    var routeBtns = Object.keys(A.routes).map(function (r) {
      var d = { rossi: 'Aldo Rossi에서 조교·파트너 관계를 따라 Analoge Architektur로 귀속된 사람들까지', tend75: '1975년 ETH 전시와 데이터상 참여·기획 관계가 있는 인물', analog: 'Analoge Architektur 1987·1989 전시·도록과 연결된 인물' }[r] || '';
      return '<button type="button" class="route-card" data-enter="flow:' + esc(r) + '"><b>' + esc(A.routes[r].label) + '</b><span>' + esc(d) + '</span></button>';
    }).join('');
    return '<div class="pg pg-intro">' +
      '<h2 tabindex="-1">스위스 건축 교육 계보</h2>' + A.stageHtml() +

      '<p class="lead">ETH Zürich 건축과를 중심으로 EPFL, USI(멘드리시오)까지, 누가 누구에게서 배우고 가르쳤는지를 <b>출처와 확신도와 함께</b> 기록한 아카이브입니다. 모든 관계에 출처와 확신도를 붙이고, 기간은 출처에서 알 수 있을 때만 적습니다. 해석(경향 귀속)은 사실과 나누어 보입니다.</p>' +

      (A.routeCardsHtml && routeN ? '<h3>학습 경로</h3><p class="note">누가 누구에게서 배우고 가르쳤는지를 순서대로 읽는 글 ' + routeN + '편입니다.</p>' + A.routeCardsHtml() : '') +
      (A.permalinks && A.permalinks() ? '<p class="note permalink-list">고정 주소 페이지: <a href="/people/">인물 목록</a> · <a href="/routes/">학습 경로 목록</a></p>' : '') +
      '<p class="stat">' + schools + ' <span>인물 ' + esc(m.people_count) + '명 · 관계 ' + esc(m.relations_merged) + '건 · 작품 ' + esc(m.works_count) + '건 · 사건 ' + esc(m.event_count) + '개 · 경향 ' + esc(A.model.tendencies.length) + '개</span> <span class="note">(ETH 중심 시범판, 1970–현재 · 방법론의 데이터 한계 참조)</span></p>' +
      '<h3>세 입구</h3>' +

      '<div class="doors">' +
      '<button type="button" class="door" data-enter="flow"><b>흐름도</b><span>시간 위에 학교(ETH · EPFL · USI)별 재직 기간과 경향 덩어리를 놓습니다. “언제 무엇이 있었나”</span></button>' +
      '<button type="button" class="door" data-enter="net"><b>관계망</b><span>사제·조교·파트너 관계를 지하철 노선도처럼 그립니다. 선 하나가 선생 한 명이고, 역을 누르면 그 사람의 노선으로 바뀝니다. “누가 누구에게서 배웠나”</span></button>' +
      '<button type="button" class="door" data-enter="map"><b>지도</b><span>작품의 위치와 학교의 위치. 좌표가 없는 작품은 지도 밖 목록에 따로 보이고, 출처에 시·읍 이름이 있으면 점선 영역으로 대략 표시됩니다. “어디에 무엇을 지었나”</span></button>' +
      '</div>' +
      '<h3>연결 강조</h3><p class="note">정해 둔 인물과 그 사이의 선만 흐름도에서 진하게 보여 줍니다. 데이터에 있는 관계만 씁니다. 위쪽 필터 줄에서 해제할 수 있습니다.</p>' +
      '<div class="routes">' + routeBtns + '</div>' +
      '<h3>읽는 법 세 가지</h3>' +

      '<ul class="plain"><li><b>실선·꽉 찬 면 = 사실</b>(출처 있음), <b>점선·빗금 = 해석</b>(누가 그렇게 묶었는가). 색은 좋고 나쁨을 뜻하지 않습니다.</li>' +
      '<li><b>선과 막대의 진하기 = 확신도</b> A(진함) · B · C(옅음).</li>' +
      '<li><b>이름 크기는 기본이 같은 크기</b>입니다. 크기가 자료량을 영향력처럼 보이게 하지 않으려는 선택입니다. 흐름도에서 관계 수나 후속 계보 수로 바꿀 수 있고, 그 숫자는 중요도가 아니라 기록량입니다. 모든 항목은 이름을 누르면 열리는 패널의 출처 링크로 한 번 더 가면 원문에 닿습니다.</li></ul>' +
      '<p class="more"><button type="button" class="rt" data-showpage="about">방법론 읽기 — 수록 기준, 확신도, 사실과 해석, 저작권 원칙, 한계</button></p>' +
      '<footer class="site-notice" aria-label="사이트 고지">' + noticeHtml() + '</footer>' +
      '</div>';
  };

  A.aboutHtml = function () {
    var k = counts(), m = k.m;
    var cf = ['A', 'B', 'C'].map(function (c) { return c + ' ' + k.conf[c] + '건'; }).join(' · ');
    var h = '<div class="pg pg-about">' +
      '<h2 tabindex="-1">방법론</h2>' +
      '<p class="lead">이 화면이 무엇을 어떤 기준으로 그리는지, 어디까지가 사실이고 어디부터가 해석인지, 무엇이 비어 있는지를 적습니다. 아래 문장은 모두 프로젝트 문서에서 가져왔습니다.</p>' +
      '<nav class="toc" aria-label="이 페이지의 차례"><a href="#" data-jump="a1">원칙</a> · <a href="#" data-jump="a2">수록 기준</a> · <a href="#" data-jump="a3">확신도</a> · <a href="#" data-jump="a4">사실과 해석</a> · <a href="#" data-jump="a5">날짜 근거</a> · <a href="#" data-jump="a6">출처와 인용</a> · <a href="#" data-jump="a7">저작권</a> · <a href="#" data-jump="a8">공개·내부 메모</a> · <a href="#" data-jump="a9">표기</a> · <a href="#" data-jump="a10">한계</a> · <a href="#" data-jump="a11">자료 출처와 이용 조건</a> · <a href="#" data-jump="a12">현직 교수층</a> · <a href="#" data-jump="a13">사이트 고지</a> · <a href="#" data-jump="a14">변경 기록</a></nav>' +

      '<section id="a1"><h3>1. 원칙</h3>' +
      '<ul class="plain"><li>사실은 기록하고, 글은 요약하며, 이미지는 링크합니다.</li>' +
      '<li>모든 관계에 출처와 확신도를 붙입니다. 기간은 출처에서 알 수 있을 때만 적고, 모르면 “연도 미기재”로 둡니다.</li>' +
      '<li>해석(경향 귀속, 영향)은 사실과 분리하며, 주장한 텍스트나 사건을 반드시 출처로 둡니다.</li>' +
      '<li>AI가 기억으로 채운 데이터는 금지입니다. 순서는 수집 → 원시 데이터 → 검토 → 정식 데이터입니다.</li></ul>' +
      '<p>정식 항목에는 모두 출처 URL이 1개 이상 있어야 합니다.</p></section>' +

      '<section id="a2"><h3>2. 수록 기준</h3>' +
      '<ul class="plain"><li><b>핵심층:</b> 1970년부터 현재까지 ETH 건축과(D-ARCH)의 정교수·부교수·객원교수. 국적은 묻지 않고, 스위스 제도 안에서의 활동을 기준으로 합니다.</li>' +
      '<li><b>1차 주변층:</b> 핵심층의 조교, 디플롬 지도 학생, 사무소 파트너 가운데 독립된 업적이 확인되는 사람.</li>' +
      '<li><b>작품:</b> 인물당 대표작 3–5개(실현되지 않은 공모전안 포함).</li>' +
      '<li><b>경향:</b> 출처가 분명한 2–3개만.</li></ul>' +
      '<p>EPFL과 멘드리시오(USI)는 2026-12-09에 시범 범위로 앞당겨 포함했습니다. 학교 확장과 1995–2001년 공백은 다음 단계(P4)로 남아 있습니다.</p>' +
      '<p class="note">지금 화면의 건수: 인물 ' + esc(m.people_count) + '명, 병합된 관계 ' + esc(m.relations_merged) + '건, 작품 ' + esc(m.works_count) + '건, 텍스트 ' + esc(m.text_count) + '건, 사건 ' + esc(m.event_count) + '개, 경향 ' + esc(A.model.tendencies.length) + '개. 이름만 있고 항목이 아직 없는 인물이 ' + esc(m.stub_count) + '명 있습니다.</p></section>' +

      '<section id="a3"><h3>3. 확신도 A · B · C</h3>' +
      '<table class="def"><tbody>' +
      '<tr><th><span class="chip A">A</span></th><td>1차 또는 공식 출처</td></tr>' +
      '<tr><th><span class="chip B">B</span></th><td>신뢰할 만한 2차 출처</td></tr>' +
      '<tr><th><span class="chip C">C</span></th><td>단일 출처이거나 약한 출처</td></tr>' +
      '<tr><th>?</th><td>미확인</td></tr></tbody></table>' +
      '<p>확신도는 그 행이 근거한 원문 출처의 등급입니다. 날짜 하나를 계산했다고 행 전체의 등급을 낮추지 않습니다.</p>' +
      '<p>화면에서는 색이 아니라 선·막대의 진하기로 나타냅니다(A 진함, B 중간, C 옅음). 필터에서 등급별로 끌 수 있습니다.</p>' +
      '<p class="note">지금 표시되는 병합 관계 ' + esc(k.edges) + '건의 확신도 분포: ' + esc(cf) + '.</p></section>' +

      '<section id="a4"><h3>4. 사실과 해석</h3>' +
      '<p>재직, 사제·조교, 공동 작업, 전시 참여처럼 출처에 적힌 것은 <b>사실</b>이고 실선과 꽉 찬 면으로 그립니다. 경향 귀속과 영향 주장은 <b>해석</b>이고 점선과 빗금으로 그립니다. 해석 관계는 사실(예: 누구의 세미나에서 가르쳤다)에 쓰지 않습니다. 해석 층은 필터에서 끌 수 있습니다.</p>' +
      '<p><b>배움</b>은 출처에 “제자”이거나 “~에게 배웠다”고만 적힌 관계입니다. 디플롬이나 조교였다는 뜻은 아닙니다. 출처에 적힌 사실이므로 실선이지만, 조교·디플롬·박사 지도보다 가는 선으로 그립니다. 방향은 배운 사람에서 가르친 사람 쪽이며, 사제 계보(조교·디플롬·박사) 수와 연결 강조에는 넣지 않습니다.</p>' +
      '<p>경향은 근거의 강도에 따라 세 단계로 기록합니다.</p>' +
      '<table class="def"><tbody>' +
      '<tr><th>① 사실</th><td>경향을 만든 사건에 참여하거나(출품자 명단), 선언문·도록을 쓰거나, 전시를 기획한 것. 출처에 적힌 사실입니다.</td></tr>' +
      '<tr><th>② 귀속 (본인·동시대)</th><td>당사자나 동시대 문헌(도록 서문, 동시대 비평문)이 그 경향의 일원으로 부른 것. 데이터에는 “본인 주장”과 “동시대 문헌”을 나누어 적습니다.</td></tr>' +
      '<tr><th>③ 귀속 (후대 연구)</th><td>연구자가 사후에 분류한 것.</td></tr></tbody></table>' +
      '<p>② ③에는 “누가 그렇게 불렀는가”를 반드시 남깁니다. 같은 사람에게 저자마다 다른 귀속이 있으면 모두 따로 기록하고, 어느 쪽이 맞는지 판정하지 않습니다. 해석 관계에는 원문 인용이 필수입니다. 경향 항목에는 정의 출처가 필수입니다.</p>' +
      '<p>흐름도에서 경향 덩어리의 시간 범위는 사실만으로 정합니다: 정의 사건의 연도, 그 사건·도록과 연결된 ①단계 사실 관계의 연도, 정의 기간. 귀속(②③)의 연도는 덩어리의 위치에 쓰지 않고 라벨의 “누가 묶었나”에만 적습니다.</p>' +
      '<p>이 화면의 연표 형식은 건축 연표 다이어그램에서 형식만 빌렸고 분류 체계는 빌리지 않았습니다. 출처 없이 사람을 어떤 흐름에 넣지 않습니다. 학교별 검은 면은 재직 기록이라는 사실 축이고, 경향 덩어리는 그 위에 겹치는 해석 층입니다.</p></section>' +

      '<section id="a5"><h3>5. 날짜 근거: 적힌 날짜와 계산한 날짜</h3>' +
      '<table class="def"><tbody>' +
      '<tr><th>적힌 날짜</th><td>출처에 적혀 있는 날짜</td></tr>' +
      '<tr><th>계산한 날짜</th><td>다른 기록에서 계산한 날짜 (패널에 “추정”으로 표시)</td></tr></tbody></table>' +
      '<p>날짜의 정밀도(정확한 날짜 · 연 단위 · 대략 · 미상)는 따로 기록합니다.</p>' +
      '<p>흐름도의 재직 막대에서 점선 끝은 연도 추정, 흐려지는 끝은 연도 미기재입니다. 폰에서는 끝난 해 기록이 없는 막대를 점선으로 그립니다. 그해까지 재직했다는 뜻이 아니라 언제 끝났는지 모른다는 뜻입니다. 재직 연도가 없는 인물은 흐름도에 배치하지 않고 아래 목록으로만 보여 줍니다.</p>' +
      '<p>웹 보관본의 날짜에서 구한 재직 기간은 하한값입니다.</p></section>' +

      '<section id="a6"><h3>6. 출처와 인용</h3>' +
      '<p>모든 관계에서 두 번 클릭 안에 출처에 닿는 것을 목표로 합니다: 이름 누르기 → 패널의 출처 링크.</p>' +
      '<p>인물과 학습 경로는 고정 주소 페이지(/people/…, /routes/…)가 있습니다. 페이지 맨 아래 “이 페이지 인용하기” 상자에 저자(aaos 운영자)·제목·주소·자료 기준일을 적어 두었으니 그대로 인용할 수 있습니다. 소개 글이 없고, 기록된 관계가 3건 미만이거나 확신도 A·B 출처가 하나도 없는 인물의 페이지는 열리지만 검색 엔진에는 알리지 않습니다(noindex). 기록이 늘면 규칙에 따라 자동으로 바뀝니다.</p>' +
      '<p>텍스트는 제목·서지·링크만 싣고 본문은 넣지 않습니다. 사건 항목의 원문 인용은 25단어 이하입니다.</p>' +
      '<p>원문을 우리가 갖고 있지 않아 한국어 요약으로만 적은 경우는 인용으로 치지 않고, 누가 읽고 전달했는지를 적으며, 확신도는 A로 두지 않습니다.</p>' +
      '<p>파트너 관계·공저처럼 대칭인 관계는 출처가 달라도 하나의 선으로 합치되, 모든 출처를 그 선에 보존합니다.</p></section>' +

      '<section id="a7"><h3>7. 저작권 원칙</h3>' +
      '<ul class="plain"><li><b>사진:</b> 자기 촬영, Wikimedia Commons(CC), 허락받은 것만. 나머지는 링크.</li>' +
      '<li><b>도면:</b> 게재하지 않고 아카이브 링크.</li>' +
      '<li><b>텍스트:</b> 요약·짧은 인용·링크. 전문 번역은 하지 않습니다.</li>' +
      '<li>위키백과 문장을 통째로 옮기지 않으며, 근거 확인용 짧은 인용만 출처와 함께 둡니다(CC BY-SA). 구조화된 사실은 Wikidata(CC0)를 씁니다.</li>' +
      '<li>로고·화면 캡처는 쓰지 않습니다.</li>' +
      '<li><b>생존 인물:</b> 공적 직업 정보만 다룹니다. 사망 기록이 없는 인물은 생년월일 대신 <b>태어난 해만</b> 보입니다. 정정 요청은 아래 “사이트 고지”의 창구로 받습니다.</li></ul>' +
      '<p>이 뷰어는 이미지를 싣지 않고 링크로만 잇습니다.</p>' +
      '<p class="note">지도의 바탕은 swisstopo 지도이며 화면에 “© Data: swisstopo”를 표시합니다.</p>' +
      '<p class="note">스위스 밖과 낮은 확대의 세계 윤곽(해안선·국경·도시 이름)은 Natural Earth(퍼블릭 도메인) 자료이며 화면에 “© Natural Earth”를 표시합니다.</p></section>' +

      '<section id="a8"><h3>8. 공개 메모와 내부 메모</h3>' +
      '<p>작업 과정과 판정 근거를 담은 자유 서술은 <b>내부 메모</b>이고, 공개용 문장은 출처에 이미 적힌 사실을 평이하게 되풀이한 <b>공개 메모</b>로 따로 둡니다. 공개본에는 공개 메모만 나갑니다.' +  '</p>' +
      '<p>검증 전 단서는 뷰어에서 기본으로 숨기고, 공개 빌드에서는 아예 제외합니다.</p></section>' +

      '<section id="a9"><h3>9. 표기</h3>' +
      '<p>본문은 한국어, 고유명사는 원어(한국어 발음)로 적습니다. 한국어 표기는 국립국어원 외래어 표기법을 기준으로 하고, 국내 관용 표기가 다르면 별칭으로 저장합니다. 적용 언어는 활동 지역이나 학교가 아니라 이름의 언어로 정합니다.</p>' +
      '<p>국립국어원 용례를 쓰거나 사용자가 확정한 표기만 확정이고, 세칙만 적용한 표기는 잠정입니다.</p>' +

      '<h4>이름 크기 기준과 강사 표시</h4>' +
      '<p>흐름도의 이름 크기는 기본이 <b>같은 크기</b>입니다(크기가 자료량을 영향력처럼 보이게 하지 않으려는 선택). 필터 줄에서 두 기준으로 바꿀 수 있습니다(주소 sz=deg, sz=desc. 예전에 공유한 sz=desc 주소는 그대로 열립니다). <b>기록된 관계 수</b>(sz=deg)는 그 사람이 어느 한쪽인 관계 건수입니다. <b>후속 계보 수</b>는 그 사람에서 한 단계로 이어진 서로 다른 인물 수입니다. 센 것은 ① 그 사람의 조교로 일한 사람, ② 그 사람의 지도로 졸업설계를 한 사람, ③ 그 사람이 설립했거나 파트너인 사무소에서 일한 것으로 기록된 사람(그 사람 자신은 제외)입니다. 해석 층(귀속·연관)은 세지 않고, 두 단계 이상 이어지는 계보도 세지 않으며, 확신도 필터(A·B·C)를 따릅니다. 단계는 0명 / 1–2명 / 3–5명 / 6명 이상의 네 가지입니다. 이 숫자는 중요도 평가가 아니며 자료량, 특히 ETH 쪽 기록이 많은 편중의 영향을 받습니다(조교·지도 기록이 있는 학교일수록 커집니다).</p>' +
      '<p>강사(Lehrbeauftragter, Dozent)·객원 강사·객원 교수 기록이 있는 인물은 패널에 직위 원문과 함께 “강사(원문) ETH 1985–1987”처럼 적고, 흐름도에서는 교수 재직 막대보다 가는 점선으로 그립니다. 정식 교수 재직과 섞지 않습니다.</p></section>' +

      '<section id="a10"><h3>10. 데이터의 한계</h3>' +
      '<ul class="plain"><li><b>시범 규모입니다.</b> 인물·학교 확장과 1995–2001년 공백은 다음 단계로 남아 있습니다.</li>' +
      '<li><b>ETH 연차보고서 공백:</b> 1995–2001년과 1972년 이전의 보고서를 찾지 못했습니다. 이 구간에 임용·퇴임한 교수는 누락되었을 가능성이 높고, 이 시기 임용은 대개 나중 보고서의 경력 기록으로만 드러납니다.</li>' +
      '<li><b>“없다”가 아니라 “받은 문서에 없다”입니다.</b> 이 화면에 없는 사람이나 관계는 없었다는 뜻이 아니라, 이번에 모은 문서에서 확인되지 않았다는 뜻입니다.</li>' +
      '<li><b>이름 크기를 관계 수·후속 계보 수로 바꾸면 그 크기는 기록량입니다.</b> 관계가 적은 인물은 덜 중요해서가 아니라 기록이 적어서 작게 보일 수 있습니다.</li>' +
      '<li>재직 연도가 없는 인물은 흐름도에 배치하지 못합니다.</li>' +
      '<li><b>지도의 위치는 두 종류입니다.</b> 정확한 좌표(건물·주소·위키데이터)가 있는 작품은 점 모양 표지로 찍습니다. 좌표가 없어도 <b>출처에 시·읍 이름이 적혀 있고 작품 확신도가 A 또는 B</b>이면 그 자치체(스위스) 또는 도시(해외) 전체를 <b>굵은 점선 윤곽과 빗금 면(해외는 점선 원)</b>으로 대략 보여 줍니다. 면의 가장자리에 “≈ 이름” 글자표만 붙고 점이나 고리는 찍지 않습니다. 이 영역은 작품이 그 안 어딘가에 있다는 뜻일 뿐 정확한 위치가 아니며, 개인 주택도 시·읍 단위보다 세밀하게 표시하지 않습니다. 출처에 지명이 없거나 지명을 자료로 확인하지 못한 작품은 지도에 올리지 않고 “지도 밖” 목록에 둡니다. 도시 중심 좌표로 추정한 점은 찍지 않으며, 정확 좌표 비율(지도 표시율)에도 이 영역을 넣지 않습니다. (2026-12-14, 사용자 요청으로 규칙을 바꿈. 이전 규칙은 지명만 있는 작품을 지도에 올리지 않는 것이었습니다.)</li>' +
      '<li>연차보고서 인용문은 OCR 텍스트라 원문의 OCR 오류가 그대로 남아 있을 수 있습니다.</li>' +
      '<li>경향은 출처가 분명한 것만 다루며, 경향 귀속은 저자마다 다를 수 있어 어느 쪽이 맞는지 판정하지 않습니다.</li>' +
      '<li>다른 인물과의 직접 관계가 없는 인물이 있습니다. 기관·사건을 다른 인물과 공유하는지는 따로 셉니다.</li></ul>' +
      limitsHtml() +
      '</section>' +
      '<section id="a11"><h3>11. 자료 출처와 이용 조건</h3>' +
      '<ul class="plain">' +
      '<li>인물·학력·관계의 근거는 ETH Research Collection, gta Archiv(ETH), e-periodica 등의 서지 정보이며, 항목마다 출처 링크를 둡니다. 원문 이미지와 전문은 싣지 않습니다.</li>' +
      '<li>e-periodica 기사는 복제하지 않고 출처 페이지로 연결합니다(개인·비상업 이용과 링크 허용 조건).</li>' +
      '<li>gta Archiv 자료는 “gta Archiv / ETH Zürich, 소장 단위, 청구기호” 형식으로 인용합니다.</li>' +
      '<li>식별자는 Wikidata(CC0)를, 짧은 인용은 Wikipedia(CC BY-SA 4.0)를 출처와 함께 씁니다.</li>' +
      '<li>대략 위치 영역의 스위스 자치체 경계는 swisstopo(swissBOUNDARIES3D, 무료 공개 지리데이터)를 geo.admin.ch API로 받아 단순화한 것이며 화면에 “Gemeindegrenzen © swisstopo”를 표시합니다. 이 데이터의 이용 조건은 모든 목적의 무료 이용과 출처 표시입니다. 해외 도시 중심 점은 Natural Earth(퍼블릭 도메인) 또는 Wikidata(CC0)입니다.</li>' +
      '<li>작품 좌표는 출처마다 표기합니다: ' + coordCreditCounts() + '. 지도 출처 줄과 작품 패널의 좌표 항목에 같은 표기를 둡니다. OpenStreetMap 데이터는 ODbL 1.0으로 이용할 수 있습니다.</li>' +
      '<li>USI 현직 교수 명단은 USI 공식 인물 디렉터리(Università della Svizzera italiana, Accademia di architettura, 2026-12-14 확인)에서 이름과 직위만 옮겼습니다. 연락처는 저장하지 않았습니다.</li>' +
      '<li>지도 바탕은 swisstopo(“© Data: swisstopo”)와 Natural Earth(퍼블릭 도메인)입니다. swisstopo 지리데이터는 OGD 조건(모든 목적 무료 이용, 출처 표기 필수, 과도한 이용 금지)을 따릅니다.</li>' +
      '<li>글꼴 Oswald·Pretendard는 SIL Open Font License 1.1, 지도 라이브러리 Leaflet은 BSD 2-Clause 라이선스입니다.</li>' +
      '<li>이용 조건 확인일은 2026-12-14입니다. ETH Research Collection 메타데이터는 CC0, 본문은 비상업 이용 허용(InC-NC)입니다. gta Archiv 온라인 목록의 재사용 조건은 아직 확인하지 못했습니다(기관 문의 예정).</li></ul></section>' +

      '<section id="a12"><h3>12. 현직 교수층</h3>' + currentHtml() + '</section>' +
      '<section id="a13"><h3>13. 사이트 고지</h3>' + noticeHtml() + '</section>' +
      '<section id="a14"><h3>14. 변경 기록</h3>' + changelogHtml() + '</section>' +
      '<p class="more"><button type="button" class="rt" data-showpage="intro">소개로 돌아가기</button> <button type="button" class="rt" data-enter="flow">흐름도 열기</button></p>' +
      '</div>';
    return h;
  };

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-jump]'); if (!a) return;
    e.preventDefault();
    var t = document.getElementById(a.dataset.jump); if (t) t.scrollIntoView({ block: 'start' });
  });
})();
