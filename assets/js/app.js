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
  var P = {
    mono:    { key: "mono",    short: "캐논 흑백 소형",  brand: "CANON",   name: "캐논 흑백 레이저 소형 프린터",            price: 20000,  img: "assets/products/p2245.jpg", specs: ["월 100매 (흑백)", "3년 약정", "초과 흑백 10원"] },
    l6191:   { key: "l6191",   short: "엡손 L6191",       brand: "EPSON",   name: "엡손 L6191 A4 컬러 무한잉크 복합기",      price: 25000,  img: "assets/products/p2246.jpg", specs: ["월 100매", "5년 약정", "초과 흑백 10원 · 컬러 100원"] },
    hp8710:  { key: "hp8710",  short: "HP 8710",          brand: "HP",      name: "HP 오피스젯 8710 A4 무한잉크 복합기",     price: 30000,  img: "assets/products/p78.jpg",   specs: ["월 500매", "3년 약정", "팩스 내장"] },
    gx7192:  { key: "gx7192",  short: "캐논 GX7192",      brand: "CANON",   name: "캐논 GX7192 A4 무한잉크 복합기",          price: 35000,  img: "assets/products/p914.jpg",  specs: ["월 500매", "3년 약정", "초과 흑백 10원"] },
    kyo5526: { key: "kyo5526", short: "교세라 5526",      brand: "KYOCERA", name: "교세라 5526 A4 컬러 레이저 복합기",       price: 40000,  img: "assets/products/p1067.jpg", specs: ["흑백 100매 · 컬러 100매", "3년 약정", "초과 흑백 20원 · 컬러 100원"] },
    hp7740:  { key: "hp7740",  short: "HP 7740",          brand: "HP",      name: "HP 오피스젯 7740 A3 무한잉크 복합기",     price: 40000,  img: "assets/products/p786.jpg",  specs: ["월 500매", "3년 약정", "A3 · 팩스"] },
    d321:    { key: "d321",    short: "신도리코 D321",    brand: "SINDOH",  name: "신도리코 D321 A3 컬러 레이저 복합기",     price: 50000,  img: "assets/products/p1083.jpg", specs: ["흑백 1,000매 · 컬러 100매", "3년 약정", "팩스 옵션 +10,000원"] },
    c3226:   { key: "c3226",   short: "캐논 iR C3226",    brand: "CANON",   name: "캐논 iR C3226 A3 컬러 레이저 복합기",     price: 90000,  img: "assets/products/p595.jpg",  specs: ["흑백 1,000매 · 컬러 100매", "3년 약정", "자동 양면 · ADF"] },
    t250:    { key: "t250",    short: "HP T250",          brand: "HP",      name: "HP 디자인젯 T250 A1·A2 플로터",           price: 60000,  img: "assets/products/p1012.jpg", specs: ["기본 매수 없음", "3년 약정", "잉크 옵션 · 롤 용지 별도"] },
    t850:    { key: "t850",    short: "HP T850",          brand: "HP",      name: "HP 디자인젯 T850 A0 36인치 플로터",       price: 90000,  img: "assets/products/p2231.jpg", specs: ["기본 매수 없음", "3년 약정", "정품 잉크·용지 별도"] },
    z6ps:    { key: "z6ps",    short: "HP Z6PS",          brand: "HP",      name: "HP 디자인젯 Z6PS 포토플로터",             price: 100000, img: "assets/products/p2232.jpg", specs: ["기본 매수 없음", "3년 약정", "정품 잉크·용지 별도"] },
    t1600:   { key: "t1600",   short: "HP T1600",         brand: "HP",      name: "HP 디자인젯 T1600 A0 도면플로터",         price: 140000, img: "assets/products/p2240.jpg", specs: ["기본 매수 없음", "3년 약정", "정품 잉크·용지 별도"] }
  };

  var IND = {
    office:       { label: "일반 사무실",   tip: "포함 매수와 초과 단가를 먼저 비교하세요. 보증금 0원·설치비 0원은 모든 기종 공통입니다." },
    hospital:     { label: "병원·의원",     tip: "처방전·진료 서류는 흑백, 안내문만 컬러 — 대기 시간을 줄이는 빠른 첫 장이 중요합니다." },
    academy:      { label: "학원·공부방",   tip: "시험지·교재 대량 흑백과 학기 초 몰아치는 출력을 견뎌야 합니다." },
    tax:          { label: "세무·회계·법무", tip: "신고서·계약서 흑백 대량, 팩스·양면 스캔·보안 인쇄가 잦습니다." },
    construction: { label: "건설·설계",     tip: "A3 도면과 A0/A1 원도면이 필요하면 플로터를 함께 두는 것이 좋습니다." },
    design:       { label: "디자인·마케팅", tip: "제안서·시안은 컬러 비중이 높고 A3·포토 출력 품질이 중요합니다." }
  };
  var NEED = {
    mono: "흑백 문서",
    color: "컬러 인쇄",
    a3: "A3 자료·도면",
    plotter: "A0·A1 플로터"
  };

  function recommend(need, vol, industry) {
    if (need === "mono") {
      if (vol <= 100) return { main: "mono", alts: ["l6191", "kyo5526"], reason: "월 100매 이하 흑백 문서는 소형 흑백 레이저로 충분합니다. 보증금 0원·월 100매 포함." };
      if (vol <= 400) return { main: "kyo5526", alts: ["mono", "hp8710", "d321"], reason: "A4 컬러 레이저로 흑백 100매·컬러 100매가 포함됩니다. 컬러 자료가 가끔 필요할 때도 한 대로 해결됩니다." };
      return { main: "d321", alts: ["kyo5526", "hp7740", "c3226"], reason: "흑백 1,000매·컬러 100매가 포함된 A3 컬러 레이저. 월 500매를 넘는 흑백 출력에서 단가가 유리합니다." };
    }
    if (need === "color") {
      if (vol <= 100) return { main: "l6191", alts: ["mono", "hp8710", "kyo5526"], reason: "월 100매 이하 컬러 출력은 엡손 L6191 무한잉크(5년 약정·정품 잉크·소모품 무상)가 가장 경제적입니다." };
      if (vol <= 500) return { main: "hp8710", alts: ["l6191", "gx7192", "kyo5526"], reason: "월 500매가 포함된 A4 무한잉크 복합기. 팩스가 내장돼 사무실 공용기로 적합합니다." };
      return { main: "d321", alts: ["c3226", "gx7192", "kyo5526"], reason: "컬러 500매 이상은 대형 레이저 복합기 구간입니다. 신도리코 D321은 흑백 1,000매·컬러 100매가 포함됩니다." };
    }
    if (need === "a3") {
      if (vol <= 500) return { main: "hp7740", alts: ["d321", "c3226", "kyo5526"], reason: "A3 무한잉크 복합기. 월 500매가 포함돼 A3 자료·포스터를 경제적으로 출력합니다." };
      return { main: "d321", alts: ["c3226", "hp7740"], reason: "A3 컬러 레이저로 흑백 1,000매·컬러 100매가 포함됩니다. 월 500매를 넘는 A3 출력에 적합합니다." };
    }
    // plotter
    if (industry === "design") return { main: "z6ps", alts: ["t850", "t250", "t1600"], reason: "포토·시안 출력용 24인치 A1 포토플로터. 44인치 A0는 +60,000원입니다." };
    if (industry === "construction") return { main: "t850", alts: ["t250", "t1600", "z6ps"], reason: "건설·설계 현장의 A0 도면용 36인치 플로터. 정품 잉크·용지는 별도입니다." };
    return { main: "t250", alts: ["t850", "z6ps", "t1600"], reason: "A1·A2 도면을 위한 입문 플로터. 3년 약정·보증금 0원, 잉크 옵션과 롤 용지는 별도입니다." };
  }

  var state = { industry: "office", need: "color", vol: 500, pc: false, override: null };
  var calc = d.getElementById("calc");
  if (calc) {
    var elImg = d.getElementById("resImg");
    var elName = d.getElementById("resName");
    var elBrand = d.getElementById("resBrand");
    var elNum = d.getElementById("resNum");
    var elSpecs = d.getElementById("resSpecs");
    var elReason = d.getElementById("resReason");
    var elTip = d.getElementById("resTip");
    var elAddon = d.getElementById("resAddon");
    var elAlts = d.getElementById("resAlts");
    var elFor = d.getElementById("resFor");
    var volInput = d.getElementById("volRange");
    var volOut = d.getElementById("volOut");
    var volStep = d.getElementById("volStep");
    var pcInput = d.getElementById("addPc");
    var elLinks = d.querySelectorAll("[data-res-quote]");

    function fmt(n) { return Number(n).toLocaleString("ko-KR"); }

    function render() {
      var rec = recommend(state.need, state.vol, state.industry);
      var mainKey = state.override && P[state.override] ? state.override : rec.main;
      var pr = P[mainKey];
      var altKeys = [rec.main].concat(rec.alts).filter(function (k, i, arr) { return k !== mainKey && arr.indexOf(k) === i; }).slice(0, 3);

      elImg.src = pr.img;
      elImg.alt = pr.name;
      elName.textContent = pr.name;
      elBrand.textContent = pr.brand;
      elNum.textContent = fmt(pr.price);
      elSpecs.innerHTML = "";
      pr.specs.forEach(function (s) {
        var sp = d.createElement("span");
        sp.textContent = s;
        elSpecs.appendChild(sp);
      });
      elReason.textContent = (state.override && mainKey !== rec.main ? "다른 선택으로 변경됨 · " : "") + rec.reason;
      elTip.textContent = IND[state.industry].label + " 팁 · " + IND[state.industry].tip;

      elAlts.innerHTML = "";
      var label = d.createElement("span");
      label.textContent = "다른 선택";
      elAlts.appendChild(label);
      altKeys.forEach(function (k) {
        var b = d.createElement("button");
        b.type = "button";
        b.setAttribute("data-alt", k);
        b.textContent = P[k].short + " · " + fmt(P[k].price) + "원";
        b.addEventListener("click", function () {
          state.override = k;
          render();
        });
        elAlts.appendChild(b);
      });

      var suffix = state.need === "plotter" ? "" : " · 월 " + fmt(state.vol) + "매";
      elFor.textContent = IND[state.industry].label + " · " + NEED[state.need] + suffix;

      if (state.pc) {
        elAddon.hidden = false;
        elAddon.textContent = "함께 렌탈 · 사무용 PC 가성비 월 34,000원부터 (3년 약정 시 29,000원) · 노트북 월 40,000원부터";
      } else {
        elAddon.hidden = true;
      }

      var isPlotter = state.need === "plotter";
      if (volStep) volStep.classList.toggle("is-off", isPlotter);
      if (volInput) volInput.disabled = isPlotter;

      elLinks.forEach(function (a) {
        a.setAttribute("data-model", pr.name);
      });
    }

    calc.querySelectorAll(".seg button[data-val]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.getAttribute("data-group");
        var val = btn.getAttribute("data-val");
        state[group] = val;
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
