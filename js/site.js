// Phangan Wild Adventures — site logic (vanilla). Content comes from content.js (shared with the PDF deck).
(() => {
  const UI = {
    ru: {
      nav: { routes: "Маршруты", map: "Фото", prepare: "Подготовка", prices: "Цены", book: "Бронирование" },
      hero: { kicker: "Koh Phangan · Thailand", cta: "Выбрать приключение" },
      routes: { kicker: "Маршруты", title: "Шесть глав <em>дикого острова</em>", more: "Маршрут подробно" },
      gallery: { kicker: "Остров вблизи", title: "Реальные места <em>наших троп</em>" },
      book: { title: "Остров <em>ждёт</em>", pdf: "Скачать каталог PDF" },
      foot: { credits: "Фото, карты и лицензии" },
      close: "Закрыть", more: "Подробнее", catWhat: "Что это значит", catWho: "Кому подходит", catFeel: "Чего ждать", catRoutes: "Маршруты категории", back: "Назад к", soonBtn: "Скоро", map: "Схема маршрута", prof: "Профиль высоты", gal: "Фото маршрута"
    },
    en: {
      nav: { routes: "Routes", map: "Photos", prepare: "Prepare", prices: "Prices", book: "Booking" },
      hero: { kicker: "Koh Phangan · Thailand", cta: "Choose your adventure" },
      routes: { kicker: "Routes", title: "Six chapters <em>of a wild island</em>", more: "Route details" },
      gallery: { kicker: "Up close", title: "The real places <em>on our trails</em>" },
      book: { title: "The island <em>is waiting</em>", pdf: "Download PDF catalogue" },
      foot: { credits: "Photos, maps & licences" },
      close: "Close", more: "Details", catWhat: "What it means", catWho: "Who it suits", catFeel: "What to expect", catRoutes: "Routes in this category", back: "Back to", soonBtn: "Soon", map: "Route map", prof: "Elevation profile", gal: "Route photos"
    }
  };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const IMG = (k, thumb) => `assets/${thumb ? "thumb" : "img"}/${k.replace("/", "__")}.jpg`;
  const CAT = { easy: "Easy Adventure", jungle: "Jungle Explorer", wild: "Wild Expedition" };
  const dots = (v) => `<span class="dots" aria-label="${v}/5">${[1, 2, 3, 4, 5].map((i) => `<i class="${v >= i ? "f" : v >= i - .5 ? "h" : ""}"></i>`).join("")}</span>`;
  const diffTxt = (v) => (Number.isInteger(v) ? `${v}/5` : `${Math.floor(v)}–${Math.ceil(v)}/5`);
  const ARROW = `<i class="btn-ico"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg></i>`;
  let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem("pwa-lang") || (navigator.language || "ru").slice(0, 2);
  if (!["ru", "en"].includes(lang)) lang = "en";
  let L, U;
  const cap = (k) => { const c = (window.CREDITS || []).find((x) => x.key === k); return c ? (lang === "ru" ? c.cap_ru : c.cap_en) : ""; };
  const get = (o, p) => p.split(".").reduce((a, k) => a && a[k], o);

  function render() {
    L = window.CONTENT[lang]; U = UI[lang];
    document.documentElement.lang = lang;
    $$(".lang span").forEach((s) => s.classList.toggle("on", s.dataset.l === lang));
    const T = {
      bookBtn: lang === "ru" ? "Забронировать через агента" : "Book via your travel agent",
      nav: U.nav, hero: { ...U.hero, sub: L.coverSub },
      about: { kicker: L.conceptKicker, title: L.conceptTitle.replace("<br>", " "), lead: L.conceptLead, quote: L.conceptQuote },
      trail: { start: lang === "ru" ? "Старт маршрута · листайте вниз" : "Trail start · scroll down" },
      choose: { kicker: L.chooseKicker, title: L.chooseTitle }, routes: U.routes, map: { kicker: L.mapKicker, title: L.mapTitle.replace("<br>", " "), note: L.mapNote },
      gallery: U.gallery, prep: { kicker: L.prepKicker, title: L.prepTitle }, cmp: { kicker: L.cmpKicker, title: L.cmpTitle, note: L.cmpNote },
      book: { ...U.book, lead: L.finalLead, cta: L.finalCta }, foot: U.foot
    };
    $$("[data-i18n]").forEach((el) => (el.textContent = get(T, el.dataset.i18n) || ""));
    $$("[data-i18n-html]").forEach((el) => (el.innerHTML = get(T, el.dataset.i18nHtml) || ""));
    $("#heroMeta").innerHTML = L.coverMeta.map((m) => `<span>${m}</span>`).join("");
    $("#principles").innerHTML = L.principles.map(([n, h, p]) => `<div class="principle reveal"><b>${n}</b><h4>${h}</h4><p>${p}</p></div>`).join("");

    // bento categories (asymmetric)
    const size = { easy: "", jungle: "", wild: "" };
    $("#bento").innerHTML = ["easy", "jungle", "wild"].map((k) => { const c = L.cats[k]; return `
      <figure class="bcard shell ${size[k]} ${k} reveal" data-cat="${k}" tabindex="0" role="button" aria-label="${c.name}"><div class="core">
        <img src="${IMG(c.photo)}" alt="" loading="lazy"><div class="sh"></div>
        <span class="chip ${k} tag">${c.routes}</span>
        <div class="txt"><h3>${c.name}</h3><p>${c.text}</p>
          <div class="meta"><div class="price">${c.from}<small>${L.perPerson} · ${c.fit}</small></div>${dots(c.diff)}</div>
          <span class="cat-more">${U.more}${ARROW}</span></div>
      </div></figure>`; }).join("");

    // chapters
    const R = L.routes;
    if ($("#chapters")) $("#chapters").innerHTML = Object.keys(R).map((n) => {
      const r = R[n], f = r.facts, soon = n === "06", dev = n === "04";
      const chips = `<span class="chip ${r.cat}">${CAT[r.cat]}</span>${dev ? `<span class="chip warn">${L.status.dev}</span>` : ""}${soon ? `<span class="chip soon">Coming soon</span>` : ""}`;
      const facts = f ? `<div class="facts"><div><span>${L.labels.duration}</span>${f.duration.split(" · ")[0]}</div><div><span>${L.labels.distance}</span>${f.distance}</div><div class="${r.cat}"><span>${L.labels.difficulty}</span>${dots(f.difficulty)}</div><div><span>${L.labels.price}</span>${f.price}</div></div>` : `<p class="note" style="margin:24px 0 32px">${r.note}</p>`;
      const side = (r.inset || []).map((p) => `<figure class="shell reveal" data-zoom data-key="${p}"><div class="core"><img src="${IMG(p, true)}" alt="${cap(p)}" loading="lazy"></div></figure>`).join("");
      return `<article class="chapter" id="route-${n}">
        <div class="chapter-media" data-zoom data-key="${r.hero}"><img src="${IMG(r.hero)}" alt="${r.heroCap}" loading="lazy"></div><div class="chapter-shade"></div>
        <div class="chapter-inner"><div>
          <div class="chapter-num reveal" aria-hidden="true">${n}</div>
          <div class="chips reveal">${chips}</div>
          <h3 class="reveal">${r.name}</h3><div class="tl reveal">${r.tagline}</div>
          <p class="intro reveal">${r.intro}</p>
          <div class="reveal">${facts}</div>
          ${soon ? "" : `<button class="btn ghost reveal" data-open="${n}"><span>${U.routes.more}</span>${ARROW}</button>`}
        </div><div class="chapter-side">${side}</div></div>
      </article>`;
    }).join("");

    // map list + hotspots
    const numCls = (n) => (n === "04" ? "dev" : n === "06" ? "soon" : R[n].cat);
    const stat = (n) => (n === "04" ? `<span class="st">${L.status.dev}</span>` : n === "06" ? `<span class="st" style="color:#cfd6d2">${L.status.soon}</span>` : "");
    if ($("#rlist")) $("#rlist").innerHTML = Object.keys(R).map((n) => `<li data-r="${n}"><button data-goto="${n}"><span class="rnum ${numCls(n)}">${n}</span><span><span class="nm">${R[n].name}</span><span class="ct" style="display:block">${CAT[R[n].cat]}</span></span>${stat(n)}</button></li>`).join("");
    if ($("#islandImg")) $("#islandImg").src = `assets/maps/island${lang === "en" ? ".en" : ""}.jpg`;
    $$(".hot").forEach((h) => h.remove());
    Object.entries(window.PINS || {}).forEach(([n, [x, y]]) => {
      const b = document.createElement("button"); b.className = "hot"; b.style.left = x + "%"; b.style.top = y + "%"; b.dataset.goto = n; b.dataset.r = n; b.setAttribute("aria-label", R[n].name);
      if ($("#mapframe")) $("#mapframe").appendChild(b);
    });

    // gallery strip
    const stripKeys = ["paradise-waterfall/pw-pool", "bamboo-wai-nam/hy-rock-view", "than-sadet/ts-cascade", "phaeng-domsila/ds-panorama", "bottle-beach/bottle-wide", "paradise-waterfall/pw-fall", "bamboo-wai-nam/hy-rock-drone", "than-sadet/ts-tree", "bamboo-wai-nam/hy-bamboo", "than-sadet/ts-beach-headland", "paradise-waterfall/pw-red", "bamboo-wai-nam/hy-aerial-rocks", "phaeng-domsila/phaeng-flow", "jungle-viewpoint/khaora-trail"];
    $("#strip").innerHTML = stripKeys.map((k, i) => `<figure class="${i % 3 === 0 ? "w" : "n"} reveal" data-zoom data-key="${k}"><div class="shell"><div class="core"><img src="${IMG(k, true)}" alt="${cap(k)}" loading="lazy"></div></div><figcaption>${cap(k)}</figcaption></figure>`).join("");

    // prepare
    $("#prepGrid").innerHTML = [[L.bringTitle, L.bring], [L.reqTitle, L.req], [L.safeTitle, L.safe]].map(([h, items]) => `<div class="prep-card shell reveal"><div class="core"><h4>${h}</h4><ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul></div></div>`).join("");

    // prices
    const C = L.cmpCols;
    $("#ptable").innerHTML = `<div class="prow h" role="row">${C.map((c) => `<span>${c}</span>`).join("")}</div>` + Object.keys(R).map((n) => { const r = R[n], f = r.facts; return `<div class="prow ${r.cat}" role="row">
      <span class="nm"><span class="rnum ${numCls(n)}">${n}</span><span>${r.name}${stat(n)}</span></span>
      <span><span class="lbl">${C[1]}</span>${CAT[r.cat]}</span><span><span class="lbl">${C[2]}</span>${f ? f.duration.split(" · ")[0] : "—"}</span>
      <span><span class="lbl">${C[3]}</span>${f ? dots(f.difficulty) : "—"}</span><span><span class="lbl">${C[4]}</span>${f ? f.age : "—"}</span>
      <span class="pr"><span class="lbl">${C[5]}</span>${f ? f.price.replace(/ \(.*\)/, "") : "—"}</span></div>`; }).join("");

    $("#pdfLink").href = `assets/downloads/Phangan_Wild_Adventures_${lang.toUpperCase()}.pdf`;
    $("#credits").innerHTML = `<p>${L.creditsLead}</p>` + (window.CREDITS || []).map((c) => `<p>${lang === "ru" ? c.cap_ru : c.cap_en} — ${c.author}, ${c.license}. <a href="${c.url}" target="_blank" rel="noopener">Wikimedia Commons</a></p>`).join("");
    observe(); if (window.sizeGallery) sizeGallery();
    window.PWA = { lang, L, U, IMG, cap, dots, CAT, ARROW, openRoute, openLightbox: (el) => openLightbox(el) };
    dispatchEvent(new CustomEvent("pwa:render"));
  }

  // category drawer
  let fromCat = null;
  function openCat(k) {
    const c = L.cats[k], R = L.routes; fromCat = k;
    const card = (n) => { const r = R[n], f = r.facts, soon = !f, dev = n === "04";
      return `<button class="rcard" ${soon ? `data-soon="${n}"` : `data-open-in="${n}"`}>
        <span class="rc-img"><img src="${IMG(r.hero, true)}" alt="" loading="lazy"></span>
        <span class="rc-txt"><span class="rc-top"><span class="chip ${r.cat}">Route ${n}</span>${dev ? `<span class="chip warn">${L.status.dev}</span>` : ""}${soon ? `<span class="chip soon">Coming soon</span>` : ""}</span>
          <span class="rc-name">${r.name}</span><span class="rc-tl">${r.tagline}</span>
          ${f ? `<span class="rc-facts"><span>${f.duration.split(" · ")[0]}</span><span>${f.distance}</span><span>${f.price}</span></span>` : ""}
          <span class="rc-go">${soon ? U.soonBtn : U.routes.more}${ARROW}</span></span></button>`; };
    $("#drawerPanel").innerHTML = `
      <button class="dr-close" data-close aria-label="${U.close}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="dr-hero" data-zoom data-key="${c.photo}"><img src="${IMG(c.photo)}" alt=""></div>
      <div class="dr-body ${k}">
        <span class="chip ${k}">${c.routes}</span>
        <h3>${c.name}</h3>
        <div class="cat-sum"><div><span>${L.labels.difficulty}</span>${dots(c.diff)}</div><div><span>${L.labels.fitness}</span><b>${c.fit}</b></div><div><span>${L.labels.price}</span><b>${c.from} · ${L.perPerson}</b></div></div>
        <div class="h5">${U.catWhat}</div><p class="lead">${c.long}</p>
        <div class="dr-cols" style="margin-top:36px">
          <div><div class="h5">${U.catWho}</div><ul class="ticks">${c.forWho.map((x) => `<li>${x}</li>`).join("")}</ul></div>
          <div><div class="h5">${U.catFeel}</div><ul class="ticks">${c.feel.map((x) => `<li>${x}</li>`).join("")}</ul></div>
        </div>
        <div class="h5" style="margin-top:48px">${U.catRoutes}</div>
        <div class="rcards">${c.routeIds.map(card).join("")}</div>
      </div>`;
    showDrawer();
  }
  function showDrawer() {
    $("#drawer").classList.add("open"); $("#drawer").setAttribute("aria-hidden", "false"); document.body.classList.add("locked");
    $("#drawerPanel").scrollTop = 0;
  }

  // drawer
  function openRoute(n, viaCat) {
    if (!viaCat) fromCat = null;
    const r = L.routes[n], f = r.facts; if (!f) return;
    const dev = n === "04";
    const prof = ["02", "03", "04", "05"].includes(n) ? `<div class="dr-prof"><div class="h5">${U.prof}</div><img src="assets/maps/profile-${n}.svg" alt=""></div>` : "";
    $("#drawerPanel").innerHTML = `
      <button class="dr-close" data-close aria-label="${U.close}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      ${fromCat ? `<button class="dr-back" data-back-cat="${fromCat}"><svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg>${U.back} ${L.cats[fromCat].name}</button>` : ""}
      <div class="dr-hero" data-zoom data-key="${r.hero}"><img src="${IMG(r.hero)}" alt="${r.heroCap}"></div>
      <div class="dr-body">
        <div style="display:flex;gap:10px;flex-wrap:wrap"><span class="chip ${r.cat}">Route ${n}</span><span class="chip ${r.cat}">${CAT[r.cat]}</span>${dev ? `<span class="chip warn">${L.status.dev}</span>` : ""}</div>
        <h3>${r.name}</h3><div class="tl">${r.tagline}</div><p class="lead">${r.intro}</p>
        <div class="dr-stats">
          ${[["duration", f.duration], ["distance", f.distance], ["gain", f.gain], ["walk", f.walk], ["difficulty", diffTxt(f.difficulty)], ["age", f.age], ["fitness", f.fitness], ["price", f.price]].map(([k, v]) => `<div><span>${L.labels[k]}</span><b>${v}</b></div>`).join("")}
        </div>
        ${r.variants ? `<div class="variants">${r.variants.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div>` : ""}
        <div class="dr-cols"><div><div class="h5">${L.labels.programme}</div><ol class="steps">${r.programme.map((s) => `<li>${s}</li>`).join("")}</ol></div>
          <div><div class="h5">${L.labels.safety}</div><p class="safety ${dev ? "warn" : ""}">${r.safety}</p><p class="prelim">${L.prelim}</p></div></div>
        <div class="dr-map"><div class="h5">${U.map}</div><div class="shell"><div class="core"><img src="assets/maps/route-${n}${lang === "en" ? ".en" : ""}.jpg" alt="${U.map}" loading="lazy"></div></div><p class="cap">${r.mapCap}</p>${prof}</div>
        <div class="dr-gal">${[r.hero, ...(r.inset || []), ...(r.gallery || [])].map((p) => `<figure class="shell" data-zoom data-key="${p}"><div class="core"><img src="${IMG(p, true)}" alt="${cap(p)}" loading="lazy"></div><figcaption>${cap(p)}</figcaption></figure>`).join("")}</div>
      </div>`;
    showDrawer(); history.replaceState(null, "", `#route-${n}`);
  }
  function closeDrawer() { $("#drawer").classList.remove("open"); $("#drawer").setAttribute("aria-hidden", "true"); document.body.classList.remove("locked"); }

  // reveal on view
  let io;
  function observe() {
    io && io.disconnect();
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    $$(".reveal:not(.in)").filter((el) => !(document.body.classList.contains("has-trail") && el.closest("[data-stop]"))).forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el); });
  }

  // events
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]:not(.menu a)');
    if (a && a.getAttribute("href").length > 1) { const el = document.querySelector(a.getAttribute("href")); if (el) { e.preventDefault(); smoothTo(el); return; } }
    if (e.target.closest("#bookBtn")) { e.preventDefault(); const b = $("#bookBtn"); b.classList.remove("ping"); void b.offsetWidth; b.classList.add("ping"); return; }
    const z = e.target.closest("[data-zoom]"); if (z && !z.closest(".bcard")) { openLightbox(z); return; }
    const oc = e.target.closest("[data-cat]"); if (oc) { openCat(oc.dataset.cat); return; }
    const oi = e.target.closest("[data-open-in]"); if (oi) { openRoute(oi.dataset.openIn, true); return; }
    const bc = e.target.closest("[data-back-cat]"); if (bc) { openCat(bc.dataset.backCat); return; }
    const so = e.target.closest("[data-soon]"); if (so) { closeDrawer(); setTimeout(() => (window.journeyGo ? window.journeyGo(so.dataset.soon) : smoothTo(document.getElementById("route-" + so.dataset.soon))), 450); return; }
    const t = e.target.closest("[data-open],[data-close],[data-goto],#lang,#burger,.menu a");
    if (!t) return;
    if (t.dataset.open) openRoute(t.dataset.open);
    else if (t.hasAttribute("data-close")) closeDrawer();
    else if (t.dataset.goto) { const n = t.dataset.goto; if (L.routes[n].facts) openRoute(n); else (window.journeyGo ? window.journeyGo(n) : smoothTo(document.getElementById("route-" + n))); }
    else if (t.id === "lang") { lang = lang === "ru" ? "en" : "ru"; localStorage.setItem("pwa-lang", lang); render(); }
    else if (t.id === "burger" || t.matches(".menu a")) {
      if (t.matches(".menu a")) { e.preventDefault(); smoothTo(document.querySelector(t.getAttribute("href"))); } const open = !$("#menu").classList.contains("open"); $("#menu").classList.toggle("open", open); $("#burger").setAttribute("aria-expanded", open); $("#menu").setAttribute("aria-hidden", !open); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); if (e.key === "Enter" && e.target.dataset && e.target.dataset.cat) openCat(e.target.dataset.cat); });
  // hover sync between map list and hotspots
  document.addEventListener("mouseover", (e) => { const t = e.target.closest("[data-r]"); $$("[data-r]").forEach((x) => x.classList.toggle("on", !!t && x.dataset.r === t.dataset.r)); });
  // nav becomes solid after hero
  new IntersectionObserver(([e]) => $("#nav").classList.toggle("solid", !e.isIntersecting), { threshold: 0.15 }).observe($("#hero"));
  // pinned horizontal gallery: vertical scroll drives the strip sideways
  const gal = $("#gallery"), trk = $("#strip"), bar = $("#stripBar"); let gDist = 0, gTick = 0;
  function sizeGallery() {
    gDist = Math.max(0, trk.scrollWidth - innerWidth);
    gal.style.height = `${gDist + innerHeight}px`; moveGallery();
  }
  function moveGallery() {
    gTick = 0; const p = gDist ? Math.min(1, Math.max(0, (scrollY - gal.offsetTop) / gDist)) : 0;
    trk.style.transform = `translate3d(${-p * gDist}px,0,0)`; bar.style.transform = `scaleX(${p})`;
  }
  addEventListener("scroll", () => { if (!gTick) gTick = requestAnimationFrame(moveGallery); }, { passive: true });
  addEventListener("resize", sizeGallery);
  window.sizeGallery = sizeGallery;

  // ---------- lightbox ----------
  let lbList = [], lbI = 0;
  function openLightbox(el) {
    const scope = el.closest("#drawerPanel, .chapter, #strip, .jp") || document;
    const seen = new Set(); lbList = $$("[data-zoom]", scope).map((x) => x.dataset.key).filter((k) => !seen.has(k) && seen.add(k));
    lbI = Math.max(0, lbList.indexOf(el.dataset.key)); showLb(); $("#lb").classList.add("open"); $("#lb").setAttribute("aria-hidden", "false");
  }
  function showLb() {
    const k = lbList[lbI], im = $("#lbImg"); im.classList.remove("in");
    const n = new Image(); n.onload = () => { im.src = n.src; requestAnimationFrame(() => im.classList.add("in")); }; n.src = IMG(k);
    $("#lbCap").textContent = cap(k); $("#lbCount").textContent = `${lbI + 1} / ${lbList.length}`;
    $("#lb").classList.toggle("single", lbList.length < 2);
  }
  const lbStep = (d) => { lbI = (lbI + d + lbList.length) % lbList.length; showLb(); };
  const lbClose = () => { $("#lb").classList.remove("open"); $("#lb").setAttribute("aria-hidden", "true"); };
  $("#lb").addEventListener("click", (e) => { if (e.target.closest(".lb-prev")) lbStep(-1); else if (e.target.closest(".lb-next")) lbStep(1); else if (!e.target.closest("#lbImg")) lbClose(); });
  document.addEventListener("keydown", (e) => { if (!$("#lb").classList.contains("open")) return; if (e.key === "ArrowLeft") lbStep(-1); if (e.key === "ArrowRight") lbStep(1); if (e.key === "Escape") { e.stopImmediatePropagation(); lbClose(); } }, true);
  let tx = 0; $("#lb").addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
  $("#lb").addEventListener("touchend", (e) => { const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) lbStep(d < 0 ? 1 : -1); });

  // ---------- smooth scrolling ----------
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  let target = scrollY, cur = scrollY, raf = 0, tween = null;
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  function loop() {
    if (tween) {
      const t = Math.min(1, (performance.now() - tween.t0) / tween.d), k = t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
      cur = tween.from + (tween.to - tween.from) * k; scrollTo(0, cur);
      if (t >= 1) { target = cur; tween = null; raf = 0; return; }
    } else {
      cur += (target - cur) * 0.085; if (Math.abs(target - cur) < 0.4) { cur = target; scrollTo(0, cur); raf = 0; return; } scrollTo(0, cur);
    }
    raf = requestAnimationFrame(loop);
  }
  function smoothTo(el) {
    if (!el) return; const to = Math.min(maxY(), Math.max(0, el.getBoundingClientRect().top + scrollY - (el.id === "top" ? 0 : 0)));
    if (reduce) { scrollTo(0, to); return; }
    cur = scrollY; tween = { from: cur, to, t0: performance.now(), d: Math.min(1800, Math.max(900, Math.abs(to - cur) * 0.35)) };
    if (!raf) raf = requestAnimationFrame(loop);
  }
  window.smoothTo = smoothTo;
  if (finePointer && !reduce) {
    document.documentElement.style.scrollBehavior = "auto";
    addEventListener("wheel", (e) => {
      if (e.ctrlKey || document.body.classList.contains("locked") || $("#lb").classList.contains("open")) return;
      if (e.target.closest(".drawer-panel, .menu")) return;
      e.preventDefault(); tween = null;
      if (!raf) { cur = scrollY; target = scrollY; }
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      target = Math.min(maxY(), Math.max(0, target + dy * 1.05));
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: false });
    addEventListener("scroll", () => {
      if (raf && Math.abs(scrollY - cur) > 3 && cur <= maxY()) { cancelAnimationFrame(raf); raf = 0; tween = null; } // scrollbar/keys/programmatic scroll wins
      if (!raf) { cur = target = scrollY; }
    }, { passive: true });
  }

  render(); sizeGallery(); addEventListener("load", sizeGallery);
  const m = location.hash.match(/^#route-(\d\d)$/); if (m && L.routes[m[1]].facts) openRoute(m[1]);
})();
