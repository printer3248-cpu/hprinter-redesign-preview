/* ==========================================================================
   마이프린터 리뉴얼 시안 — 인터랙션
   1) 헤더 스크롤 상태 · 모바일 메뉴
   2) 기종 탭 필터 (+ 종류별 요금 카드에서 필터 연동)
   3) 업종별 빠른 추천 탭
   4) 30초 맞춤 렌탈 가이드 계산기 (실제 상품·요금 기반 추천 로직)
   5) 스크롤 등장 효과
   ========================================================================== */
(function () {
  "use strict";
  var d = document;
  var root = d.documentElement;
  root.classList.add("js");

  /* ---------- 1. Header ---------- */
  var header = d.getElementById("siteHeader");
  function onScroll() {
    if (!header) return;
    if (window.scrollY > 8) header.classList.add("is-scrolled");
    else header.classList.remove("is-scrolled");
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var menuBtn = d.getElementById("menuBtn");
  var mnav = d.getElementById("mobileNav");
  function closeMenu() {
    if (!mnav || !menuBtn) return;
    mnav.classList.remove("is-open");
    menuBtn.setAttribute("aria-expanded", "false");
  }
  if (menuBtn && mnav) {
    menuBtn.addEventListener("click", function () {
      var open = mnav.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    mnav.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMenu();
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
  }

  /* ---------- 2. Lineup filter tabs ---------- */
  var tabs = Array.prototype.slice.call(d.querySelectorAll(".tab[data-cat]"));
  var cards = Array.prototype.slice.call(d.querySelectorAll(".pcard[data-cat]"));
  var emptyMsg = d.getElementById("gridEmpty");

  function applyFilter(cat, opts) {
    opts = opts || {};
    var shown = 0;
    cards.forEach(function (c) {
      var match = cat === "all" || c.getAttribute("data-cat") === cat;
      if (match) { c.removeAttribute("hidden"); shown++; }
      else { c.setAttribute("hidden", ""); }
    });
    tabs.forEach(function (t) {
      var active = t.getAttribute("data-cat") === cat;
      t.setAttribute("aria-selected", active ? "true" : "false");
      t.setAttribute("tabindex", active ? "0" : "-1");
    });
    if (emptyMsg) emptyMsg.hidden = shown !== 0;
    if (typeof revealCheck === "function") revealCheck();
    if (opts.scroll) {
      var target = d.getElementById("lineup");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      applyFilter(t.getAttribute("data-cat"), { scroll: false });
    });
  });
  d.querySelectorAll("[data-filter]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      applyFilter(el.getAttribute("data-filter"), { scroll: true });
    });
  });
  d.querySelectorAll("[data-filter-jump]").forEach(function (el) {
    el.addEventListener("click", function () {
      applyFilter(el.getAttribute("data-filter-jump"), { scroll: true });
    });
  });

  /* ---------- 3. Industry tabs ---------- */
  var indTabs = Array.prototype.slice.call(d.querySelectorAll(".ind-tab[data-ind]"));
  indTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var key = tab.getAttribute("data-ind");
      indTabs.forEach(function (t) {
        var active = t === tab;
        t.setAttribute("aria-selected", active ? "true" : "false");
        t.setAttribute("tabindex", active ? "0" : "-1");
      });
      d.querySelectorAll(".ind-panel[data-ind]").forEach(function (p) {
        if (p.getAttribute("data-ind") === key) p.removeAttribute("hidden");
        else p.setAttribute("hidden", "");
      });
    });
  });
  indTabs.forEach(function (t, i) {
    t.addEventListener("keydown", function (e) {
      var dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : (e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0);
      if (!dir) return;
      e.preventDefault();
      var next = indTabs[(i + dir + indTabs.length) % indTabs.length];
      next.focus();
      next.click();
    });
  });

  // 업종 패널의 "이 업종으로 30초 가이드" 버튼 → 계산기 업종 선택 후 이동
  d.querySelectorAll(".js-calc-ind").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-ind");
      var target = d.querySelector('.seg button[data-group="industry"][data-val="' + key + '"]');
      if (target) target.click();
      var calcEl = d.getElementById("calc");
      if (calcEl) calcEl.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  /* ---------- 4. 계산기 ---------- */
  // 추천 로직 (2026-12-29 사용자 확정 기준)
  //  - 처음부터 장비 방식(잉크젯 / 레이저 / A0·A1 플로터)을 고르고, 출력량으로 방식이 자동 전환되지 않는다.
  //  - 잉크젯 복합기는 팩스 추가 요금 0원(무료). 팩스 옵션 +10,000원은 대형 A3 레이저 복합기에만 적용.
  //  - 잉크젯 A4: <1,000매 HP 9010 / 1,000~3,000매 HP 8710 (대안 엡손 L6191·캐논 GX7192)
  //  - 잉크젯 A3: <2,000매 HP 7720(A3 스캔 불가·용지함 1개) / 2,000~4,000매 HP 7740
  //  - 레이저 저출력: A4 ≤100매 캐논 흑백 소형 / A4 <500매 교세라 5526 / A3 <500매 신도리코 D321
  //  - 레이저 대형 A3 (월 500매 이상): 디자인·마케팅(<2,000매) 리코 IM C2000 / 그 외(<2,000매) 캐논 iR C3226
  //    / 학원·공부방 또는 2,000매 이상 신도리코 D450
  //  - 플로터: 디자인·마케팅 HP Z6PS / 건설·설계 HP T850 / 기본 입문 HP T250
  var P = {
    // 잉크젯 (팩스 무료)
    l6191:   { key: "l6191",   short: "엡손 L6191",     brand: "EPSON",   kind: "inkjet", fax: "free",   name: "엡손 L6191 A4 컬러 무한잉크 복합기",       price: 25000,  img: "assets/products/p2246.jpg?v=20261229c", specs: ["월 100매 · 5년 약정", "정품 잉크·소모품 무상", "A4 컬러 무한잉크"] },
    hp9010:  { key: "hp9010",  short: "HP 9010",        brand: "HP",      kind: "inkjet", fax: "free",   name: "HP 오피스젯 프로 9010 A4 무한잉크 복합기", price: 30000,  img: "assets/products/p946.jpg?v=20261229c",  specs: ["월 1,000매 미만 추천", "기본 500매 · 3년 약정", "A4 무한잉크 복합기"] },
    hp8710:  { key: "hp8710",  short: "HP 8710",        brand: "HP",      kind: "inkjet", fax: "free",   name: "HP 오피스젯 8710 A4 무한잉크 복합기",      price: 30000,  img: "assets/products/p78.jpg?v=20261229c",   specs: ["월 1,000~3,000매 추천", "기본 500매 · 3년 약정", "A4 무한잉크 복합기"] },
    gx7192:  { key: "gx7192",  short: "캐논 GX7192",    brand: "CANON",   kind: "inkjet", fax: "free",   name: "캐논 GX7192 A4 무한잉크 복합기",           price: 35000,  img: "assets/products/p914.jpg?v=20261229c",  specs: ["A4 무한잉크 · 3년 약정", "기본 500매", "실속 A4 컬러"] },
    hp7720:  { key: "hp7720",  short: "HP 7720",        brand: "HP",      kind: "inkjet", fax: "free",   name: "HP 오피스젯 7720 A3 무한잉크 복합기",      price: 35000,  img: "assets/products/p801.jpg?v=20261229c",  specs: ["월 100~2,000매 미만", "A3 인쇄 가능 · A3 스캔 불가", "용지함 1개 · 기본 500매"] },
    hp7740:  { key: "hp7740",  short: "HP 7740",        brand: "HP",      kind: "inkjet", fax: "free",   name: "HP 오피스젯 7740 A3 무한잉크 복합기",      price: 40000,  img: "assets/products/p786.jpg?v=20261229c",  specs: ["월 100~4,000매", "A3 인쇄·스캔 · ADF", "기본 500매 · 3년 약정"] },
    // 레이저 (팩스 option = 대형 A3 레이저만 +10,000원 / none = 팩스 미지원)
    mono:    { key: "mono",    short: "캐논 흑백 소형", brand: "CANON",   kind: "laser",  fax: "none",   name: "캐논 흑백 레이저 소형 프린터",             price: 20000,  img: "assets/products/p2245.jpg?v=20261229c", specs: ["월 100매(흑백) · 3년 약정", "초과 흑백 10원", "A4 흑백 전용"] },
    kyo5526: { key: "kyo5526", short: "교세라 5526",    brand: "KYOCERA", kind: "laser",  fax: "none",   name: "교세라 5526 A4 컬러 레이저 복합기",        price: 40000,  img: "assets/products/p1067.jpg?v=20261229c", specs: ["흑백 100매 · 컬러 100매", "3년 약정", "A4 컬러 레이저"] },
    d321:    { key: "d321",    short: "신도리코 D321",  brand: "SINDOH",  kind: "laser",  fax: "option", name: "신도리코 D321 A3 컬러 레이저 복합기",      price: 50000,  img: "assets/products/p1083.jpg?v=20261229c", specs: ["흑백 1,000매 · 컬러 100매", "3년 약정", "실속 A3 컬러 레이저"] },
    c2000:   { key: "c2000",   short: "리코 IM C2000",  brand: "RICOH",   kind: "laser",  fax: "option", name: "리코 IM C2000 A3 컬러 레이저 복합기",      price: 70000,  img: "assets/products/p910.jpg?v=20261229c",  specs: ["흑백 1,000매 · 컬러 100매", "3년 약정", "화질 좋은 디자인용 A3"] },
    c3226:   { key: "c3226",   short: "캐논 iR C3226",  brand: "CANON",   kind: "laser",  fax: "option", name: "캐논 iR C3226 A3 컬러 레이저 복합기",      price: 90000,  img: "assets/products/p595.jpg?v=20261229c",  specs: ["흑백 1,000매 · 컬러 100매", "3년 약정", "자동 양면 · ADF"] },
    d450:    { key: "d450",    short: "신도리코 D450",  brand: "SINDOH",  kind: "laser",  fax: "option", name: "신도리코 D450 A3 컬러 레이저 복합기",      price: 100000, img: "assets/products/p799.jpg?v=20261229c",  specs: ["흑백 1,000매 · 컬러 100매", "3년 약정", "고속 · 대량 출력"] },
    // 플로터
    t250:    { key: "t250",    short: "HP T250",        brand: "HP",      kind: "plotter", fax: "na",    name: "HP 디자인젯 T250 A1·A2 플로터",           price: 60000,  img: "assets/products/p1012.jpg?v=20261229c", specs: ["기본 매수 없음", "3년 약정", "잉크 옵션 · 롤 용지 별도"] },
    t850:    { key: "t850",    short: "HP T850",        brand: "HP",      kind: "plotter", fax: "na",    name: "HP 디자인젯 T850 A0 36인치 플로터",       price: 90000,  img: "assets/products/p2231.jpg?v=20261229c", specs: ["기본 매수 없음", "3년 약정", "정품 잉크·용지 별도"] },
    z6ps:    { key: "z6ps",    short: "HP Z6PS",        brand: "HP",      kind: "plotter", fax: "na",    name: "HP 디자인젯 Z6PS 포토플로터",             price: 100000, img: "assets/products/p2232.jpg?v=20261229c", specs: ["기본 매수 없음", "3년 약정", "정품 잉크·용지 별도"] },
    t1600:   { key: "t1600",   short: "HP T1600",       brand: "HP",      kind: "plotter", fax: "na",    name: "HP 디자인젯 T1600 A0 도면플로터",         price: 140000, img: "assets/products/p2240.jpg?v=20261229c", specs: ["기본 매수 없음", "3년 약정", "정품 잉크·용지 별도"] }
  };

  // 추가 매수 요금 (2026-12-29 사용자 확정 기준) — 컬러 출력량 기준
  //  · 잉크젯: 기본 매수 초과 시 1,000매 단위 올림 +10,000원 (HP 9010·8710·7720·7740·GX7192 500매 / 엡손 L6191 100매)
  //    → 기본 500매 기준 500매 +0원, 600~1,500매 +10,000원, 1,600~2,500매 +20,000원, 2,600~3,500매 +30,000원
  //  · 컬러 레이저: 기본 컬러 100매 초과 시 100매마다 +8,000원 (교세라 5526·신도리코 D321·리코 C2000·캐논 C3226·신도리코 D450)
  //  · 캐논 흑백 소형(mono)·플로터는 추가 매수 요금 없음
  //    inc = 기본 포함 컬러 매수, unit = 과금 단위 매수, fee = 단위당 추가 요금
  P.l6191.over   = { inc: 100, unit: 1000, fee: 10000 };
  P.hp9010.over  = { inc: 500, unit: 1000, fee: 10000 };
  P.hp8710.over  = { inc: 500, unit: 1000, fee: 10000 };
  P.gx7192.over  = { inc: 500, unit: 1000, fee: 10000 };
  P.hp7720.over  = { inc: 500, unit: 1000, fee: 10000 };
  P.hp7740.over  = { inc: 500, unit: 1000, fee: 10000 };
  P.kyo5526.over = { inc: 100, unit: 100,  fee: 8000 };
  P.d321.over    = { inc: 100, unit: 100,  fee: 8000 };
  P.c2000.over   = { inc: 100, unit: 100,  fee: 8000 };
  P.c3226.over   = { inc: 100, unit: 100,  fee: 8000 };
  P.d450.over    = { inc: 100, unit: 100,  fee: 8000 };

  var IND = {
    office:       { label: "일반 사무실",   tip: "포함 매수와 초과 단가를 먼저 비교하세요. 보증금 0원·설치비 0원은 모든 기종 공통입니다." },
    hospital:     { label: "병원·의원",     tip: "처방전·진료 서류는 흑백, 안내문만 컬러 — 대기 시간을 줄이는 빠른 첫 장이 중요합니다." },
    academy:      { label: "학원·공부방",   tip: "시험지·교재 대량 흑백과 학기 초 몰아치는 출력을 견뎌야 합니다." },
    tax:          { label: "세무·회계·법무", tip: "신고서·계약서 흑백 대량, 팩스·양면 스캔·보안 인쇄가 잦습니다." },
    construction: { label: "건설·설계",     tip: "A3 도면과 A0/A1 원도면이 필요하면 플로터를 함께 두는 것이 좋습니다." },
    design:       { label: "디자인·마케팅", tip: "제안서·시안은 컬러 비중이 높고 A3·포토 출력 품질이 중요합니다." }
  };
  var TYPE_LABEL = { inkjet: "잉크젯", laser: "레이저", plotter: "A0·A1 플로터" };
  var FAX_FEE = 10000;

  function recommend(st) {
    var ind = st.industry, vol = st.vol, paper = st.paper;

    if (st.type === "plotter") {
      if (ind === "design") return { main: "z6ps", alts: ["t850", "t250", "t1600"], reason: "포토·시안 출력용 24인치 A1 포토플로터. 44인치 A0는 +60,000원입니다." };
      if (ind === "construction") return { main: "t850", alts: ["t250", "t1600", "z6ps"], reason: "건설·설계 현장의 A0 도면용 36인치 플로터. 정품 잉크·용지는 별도입니다." };
      return { main: "t250", alts: ["t850", "z6ps", "t1600"], reason: "A1·A2 도면을 위한 입문 플로터. 3년 약정·보증금 0원, 잉크 옵션과 롤 용지는 별도입니다." };
    }

    if (st.type === "inkjet") {
      if (paper === "A4") {
        if (vol < 1000) {
          return { main: "hp9010", alts: ["hp8710", "l6191", "gx7192"],
            reason: "월 1,000매 미만 A4 잉크젯은 HP 9010을 추천합니다. 기본 500매·3년 약정 기준이며, 잉크젯 복합기는 팩스가 추가 요금 없이 무료로 제공됩니다." +
              (vol <= 100 ? " 월 100매 이하 초소량이면 '다른 선택'의 엡손 L6191(25,000원·5년 약정)이 더 경제적입니다." : "") };
        }
        return { main: "hp8710", alts: ["hp9010", "gx7192", "l6191"],
          reason: "월 1,000~3,000매 A4 잉크젯은 HP 8710을 추천합니다. 기본 500매·3년 약정, 팩스 무료." +
            (vol > 3000 ? " 월 3,000매를 넘는 대량 출력은 잉크젯보다 대형 레이저가 유리하니 '레이저'를 선택해 비교해 보세요." : "") };
      }
      // A3 잉크젯
      if (vol < 2000) {
        return { main: "hp7720", alts: ["hp7740"],
          reason: "가벼운 A3 인쇄 위주(월 2,000매 미만)에는 HP 7720이 맞습니다. A3 인쇄는 가능하지만 A3 스캔은 안 되고 용지함이 1개입니다. A3 스캔·양면이 필요하면 '다른 선택'의 HP 7740을 보세요. 잉크젯 복합기라 팩스는 무료입니다." };
      }
      return { main: "hp7740", alts: ["hp7720"],
        reason: "월 2,000~4,000매 A3 출력에는 HP 7740을 추천합니다. A3 인쇄·스캔·ADF와 팩스가 모두 포함됩니다." +
          (vol > 4000 ? " 월 4,000매를 넘으면 추가 매수 옵션이나 대형 레이저를 함께 상담받으세요." : "") };
    }

    // 레이저 — 월 500매 미만(소형·A4 / 실속 A3)
    if (vol < 500) {
      if (paper === "A4") {
        if (vol <= 100) {
          return { main: "mono", alts: ["kyo5526", "d321"],
            reason: "월 100매 이하 흑백 소량은 캐논 흑백 레이저 소형 프린터가 가장 경제적입니다. 월 100매(흑백)·3년 약정 기준입니다." };
        }
        return { main: "kyo5526", alts: ["mono", "d321", "c3226"],
          reason: "월 500매 미만 A4 컬러 레이저는 교세라 5526을 추천합니다. 흑백 100매·컬러 100매가 포함됩니다. 출력이 더 많아지면 '다른 선택'의 신도리코 D321·캐논 iR C3226으로 비교해 보세요." };
      }
      return { main: "d321", alts: ["c3226", "d450", "kyo5526"],
        reason: "월 500매 미만 A3 컬러 레이저는 신도리코 D321이 실속 선택입니다. 흑백 1,000매·컬러 100매 포함·3년 약정." };
    }

    // 레이저 — 대형 A3 컬러 레이저 (월 500매 이상)
    if (ind === "academy") {
      return { main: "d450", alts: ["c2000", "c3226", "d321"],
        reason: "학원·공부방은 빠른 속도와 대량 출력이 중요해 신도리코 D450을 추천합니다. 흑백 1,000매·컬러 100매 포함, 월 500~5,000매 대량 구간용입니다." };
    }
    if (vol >= 2000) {
      return { main: "d450", alts: ["c3226", "c2000", "d321"],
        reason: "월 2,000~5,000매 대량 출력 구간에는 신도리코 D450을 추천합니다. 흑백 1,000매·컬러 100매 포함·3년 약정." };
    }
    if (ind === "design") {
      return { main: "c2000", alts: ["c3226", "d450", "d321"],
        reason: "디자인·마케팅은 컬러 화질이 중요해 리코 IM C2000을 추천합니다. 흑백 1,000매·컬러 100매 포함, 월 500~2,000매 컬러 구간에 맞는 대형 A3 레이저입니다." };
    }
    return { main: "c3226", alts: ["c2000", "d450", "d321"],
      reason: "월 500~2,000매 컬러 구간에는 캐논 iR C3226을 추천합니다. 흑백 1,000매·컬러 100매 포함, 자동 양면·ADF를 갖춘 대형 A3 레이저입니다." };
  }

  var state = { industry: "office", type: "inkjet", paper: "A4", vol: 500, fax: false, pc: false, override: null };
  var calc = d.getElementById("calc");
  if (calc) {
    var elImg = d.getElementById("resImg");
    var elName = d.getElementById("resName");
    var elBrand = d.getElementById("resBrand");
    var elNum = d.getElementById("resNum");
    var elSpecs = d.getElementById("resSpecs");
    var elReason = d.getElementById("resReason");
    var elWarn = d.getElementById("resWarn");
    var elTip = d.getElementById("resTip");
    var elAddon = d.getElementById("resAddon");
    var elAlts = d.getElementById("resAlts");
    var elBreak = d.getElementById("resBreak");
    var elFor = d.getElementById("resFor");
    var elVat = d.getElementById("resVat");
    var volInput = d.getElementById("volRange");
    var volOut = d.getElementById("volOut");
    var volStep = d.getElementById("volStep");
    var paperStep = d.getElementById("paperStep");
    var pcInput = d.getElementById("addPc");
    var elLinks = d.querySelectorAll("[data-res-quote]");

    function fmt(n) { return Number(n).toLocaleString("ko-KR"); }
    function faxFeeOf(p) { return (state.fax && p.fax === "option") ? FAX_FEE : 0; }
    // 추가 매수 요금: 컬러 출력량(vol)이 기본 포함 매수(inc)를 넘은 만큼 과금 단위(unit)마다 fee
    //  · 잉크젯(unit 1000): 초과분을 1,000매 단위로 올림(Math.ceil) — 600매만 넘어도 +10,000원
    //  · 컬러 레이저(unit 100): 기존대로 초과 100매 단위(Math.floor) +8,000원
    function overFeeOf(p) {
      if (!p.over) return 0;
      var extra = Math.max(0, state.vol - p.over.inc);
      if (extra <= 0) return 0;
      if (p.over.unit === 1000) return Math.ceil(extra / p.over.unit) * p.over.fee;
      return Math.floor(extra / p.over.unit) * p.over.fee;
    }
    function priceOf(k) { return P[k].price + faxFeeOf(P[k]) + overFeeOf(P[k]); }

    function render() {
      var rec = recommend(state);
      var mainKey = state.override && P[state.override] ? state.override : rec.main;
      var pr = P[mainKey];
      var altKeys = [rec.main].concat(rec.alts).filter(function (k, i, arr) { return k !== mainKey && arr.indexOf(k) === i; }).slice(0, 3);

      elImg.src = pr.img;
      elImg.alt = pr.name;
      elName.textContent = pr.name;
      elBrand.textContent = pr.brand;
      var ovFee = overFeeOf(pr);
      var faxFee = faxFeeOf(pr);
      elNum.textContent = fmt(pr.price + ovFee + faxFee);

      // 가격 아래 내역: 기본 X원 + 추가 매수 Y원 (+ 팩스 Z원) = 합계
      if (elBreak) {
        var brParts = ["기본 " + fmt(pr.price) + "원", "추가 매수 " + fmt(ovFee) + "원"];
        if (faxFee) brParts.push("팩스 " + fmt(faxFee) + "원");
        var brText = brParts.join(" + ") + " = " + fmt(pr.price + ovFee + faxFee) + "원";
        if (pr.over) {
          brText += " (기본 컬러 " + fmt(pr.over.inc) + "매 포함" +
            (state.vol > pr.over.inc ? " · 초과 " + fmt(state.vol - pr.over.inc) + "매" : "") + ")";
        } else if (pr.kind === "laser") {
          brText += " (흑백 전용 · 컬러 추가 요금 없음)";
        } else {
          brText += " (플로터 · 잉크·용지 별도, 추가 매수 없음)";
        }
        elBreak.textContent = brText;
      }

      elSpecs.innerHTML = "";
      var specList = pr.specs.slice();
      var faxChip = "";
      if (pr.kind === "inkjet") faxChip = state.fax ? "팩스 무료 포함" : "팩스 무료";
      else if (pr.kind === "laser" && pr.fax === "option") faxChip = state.fax ? "팩스 옵션 +10,000원 포함" : "팩스 옵션 +10,000원";
      else if (pr.kind === "laser" && pr.fax === "none" && state.fax) faxChip = "팩스 기능 없음";
      if (faxChip) specList.push(faxChip);
      if (pr.over) specList.push("기본 컬러 " + fmt(pr.over.inc) + "매 포함 · 초과 " + fmt(pr.over.unit) + (pr.over.unit === 1000 ? "매 단위 올림 +" : "매당 +") + fmt(pr.over.fee) + "원");
      else if (pr.kind === "laser") specList.push("흑백 전용 · 컬러 추가 요금 없음");
      specList.forEach(function (s) {
        var sp = d.createElement("span");
        sp.textContent = s;
        elSpecs.appendChild(sp);
      });

      elReason.textContent = (state.override && mainKey !== rec.main ? "다른 선택으로 변경됨 · " : "") + rec.reason;
      elTip.textContent = IND[state.industry].label + " 팁 · " + IND[state.industry].tip;

      if (elWarn) {
        if (state.fax && pr.kind === "laser" && pr.fax !== "option") {
          elWarn.hidden = false;
          elWarn.textContent = "이 기종은 팩스 옵션이 없습니다. 팩스를 쓰려면 잉크젯 복합기(팩스 무료)로 바꾸거나, '다른 선택'의 대형 A3 레이저(팩스 옵션 +10,000원)를 골라 주세요.";
        } else {
          elWarn.hidden = true;
          elWarn.textContent = "";
        }
      }
      if (elVat) elVat.textContent = "VAT 별도";

      elAlts.innerHTML = "";
      var label = d.createElement("span");
      label.textContent = "다른 선택";
      elAlts.appendChild(label);
      altKeys.forEach(function (k) {
        var b = d.createElement("button");
        b.type = "button";
        b.setAttribute("data-alt", k);
        b.textContent = P[k].short + " · " + fmt(priceOf(k)) + "원" + (faxFeeOf(P[k]) ? " (팩스 포함)" : "");
        b.addEventListener("click", function () {
          state.override = k;
          render();
        });
        elAlts.appendChild(b);
      });

      var isPlotter = state.type === "plotter";
      var forText = TYPE_LABEL[state.type] + " · " + IND[state.industry].label;
      if (!isPlotter) {
        forText += " · " + state.paper + " · 월 컬러 " + fmt(state.vol) + "매";
        if (state.fax) forText += " · 팩스 필요";
      }
      elFor.textContent = forText;

      if (paperStep) paperStep.hidden = isPlotter;
      if (volStep) volStep.classList.toggle("is-off", isPlotter);
      if (volInput) volInput.disabled = isPlotter;

      if (state.pc) {
        elAddon.hidden = false;
        elAddon.textContent = "함께 렌탈 · 사무용 PC 가성비 월 34,000원부터 (3년 약정 시 29,000원) · 노트북 월 40,000원부터";
      } else {
        elAddon.hidden = true;
      }

      elLinks.forEach(function (a) {
        a.setAttribute("data-model", pr.name);
      });
    }

    calc.querySelectorAll(".seg button[data-val]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.getAttribute("data-group");
        var val = btn.getAttribute("data-val");
        if (group === "fax") state.fax = (val === "yes");
        else state[group] = val;
        state.override = null;
        calc.querySelectorAll('.seg button[data-group="' + group + '"]').forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        render();
      });
    });

    if (volInput) {
      volInput.addEventListener("input", function () {
        state.vol = parseInt(volInput.value, 10) || 100;
        state.override = null;
        volOut.textContent = fmt(state.vol) + "매";
        render();
      });
    }
    if (pcInput) {
      pcInput.addEventListener("change", function () {
        state.pc = pcInput.checked;
        render();
      });
    }
    render();
  }

  /* ---------- 5. Reveal ---------- */
  // 기본 상태는 항상 보임. 첫 화면 아래(스크롤 전 화면 밖)에 있는 요소만 .pre로 살짝 숨겼다가
  // 화면에 들어오는 순간 .pre를 떼는 방식이라, JS·관찰자 문제로 내용이 가려지는 일이 없다.
  var revealEls = Array.prototype.slice.call(d.querySelectorAll(".reveal"));
  function revealCheck() {
    var vh = window.innerHeight || 800;
    revealEls.forEach(function (el) {
      if (!el.classList.contains("pre")) return;
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.95 && r.bottom > -60) el.classList.remove("pre");
    });
  }
  if (revealEls.length && "IntersectionObserver" in window) {
    var vh0 = window.innerHeight || 800;
    revealEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top >= vh0) el.classList.add("pre");
    });
    var raf = 0;
    var onRevealScroll = function () {
      if (raf) return;
      raf = window.requestAnimationFrame(function () { raf = 0; revealCheck(); });
    };
    window.addEventListener("scroll", onRevealScroll, { passive: true });
    window.addEventListener("resize", onRevealScroll);
    revealCheck();
  }
})();
