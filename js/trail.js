// Phangan Wild Adventures — "the site is a trail".
// 1) Global trail: a dotted path drawn through the whole page as you scroll, a walker dot, stop markers;
//    sections reveal "out of the stop" when the walker reaches them.
// 2) Journey: pinned live map; camera flies route to route, real tracks draw, walker walks, panel follows.
// 3) Waybar: "where am I" navigator.
// All scroll-driven (no autoplay), works with native touch scroll (Android/iOS) and the smooth wheel from site.js.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const NS = "http://www.w3.org/2000/svg";
  const J = window.JOURNEY;
  const COL = { easy: "#9ED3A6", jungle: "#4FC1BE", wild: "#E9C27C", dev: "#E0873F", car: "#c9d1cc", boat: "#5cc3d6", soon: "#cfd6d2" };
  const STOP_TXT = {
    ru: { start: "Старт", about: "Идея", choose: "Уровни", routes: "Маршруты", gallery: "Фото", prepare: "Подготовка", prices: "Цены", book: "Финиш" },
    en: { start: "Start", about: "Idea", choose: "Levels", routes: "Routes", gallery: "Photos", prepare: "Prepare", prices: "Prices", book: "Finish" }
  };
  const JT = {
    ru: { intro: "Шесть приключений", introSub: "Листайте — камера проведёт по каждому маршруту острова. Нажмите номер, чтобы перейти сразу.", outro: "Все шесть маршрутов", outroSub: "От лёгких водопадов до дикого побережья. Сравните маршруты и цены или выберите уровень.", toPrices: "Сравнить цены", toLevels: "Выбрать уровень", details: "Маршрут подробно", soon: "Скоро", of: "из", lead: "Это главная часть маршрута. Листайте медленно: на карте рисуется каждая тропа, а справа — всё, что важно о ней знать.", note: { walk: "Трек по данным OpenStreetMap", car: "Схема: реальные точки, без трека тропы", dev: "Нижняя тропа по OSM — в разработке", soon: "Точка смотровой уточняется на месте" }, scale: "км", m: "м" },
    en: { intro: "Six adventures", introSub: "Scroll — the camera will take you along every route on the island. Tap a number to jump.", outro: "All six routes", outroSub: "From easy waterfalls to the wild coast. Compare routes and prices or choose your level.", toPrices: "Compare prices", toLevels: "Choose a level", details: "Route details", soon: "Soon", of: "of", lead: "This is the heart of the trail. Scroll slowly: each route draws itself on the map, and everything you need to know appears alongside.", note: { walk: "Track from OpenStreetMap data", car: "Schematic: real points, no trail track", dev: "Lower trail from OSM — in development", soon: "Viewpoint spot to be confirmed on site" }, scale: "km", m: "m" }
  };
  const ORDER = ["start", "about", "choose", "routes", "gallery", "prepare", "prices", "book"];
  const lang = () => (window.PWA && window.PWA.lang) || "ru";
  const isMobile = () => innerWidth < 768;

  // stable viewport height (ignores Android/iOS URL-bar jitter)
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;left:0;height:100svh;width:0;visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  let VH = probe.offsetHeight || innerHeight;

  /* =====================================================================
     1. GLOBAL TRAIL
     ===================================================================== */
  const host = document.createElement("div"); host.className = "trail-host"; host.setAttribute("aria-hidden", "true");
  document.body.appendChild(host);
  const tsvg = document.createElementNS(NS, "svg"); tsvg.classList.add("trail-svg"); host.appendChild(tsvg);
  const walker = document.createElement("div"); walker.className = "walker"; walker.innerHTML = "<i></i><b></b>"; host.appendChild(walker);
  $("#trail") && $("#trail").remove();

  let T = { pts: [], chunks: [], stops: [], gap: null, top: 0, end: 0 };
  let markers = [];

  const catmull = (P, per) => { const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } } out.push(P[P.length - 1].slice()); return out; };
  // seeded random: same shape on every load, different shape for every curl
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // organic curl from Q to R (never a perfect circle): squashed, leaning, wobbly loop — or a small hump.
  // Tangent-continuous at both ends; points carry a 3rd value (drive) interpolated Q[2]->R[2].
  function wildCurl(Q, R, T, N, r, rnd, bump, n = 52) {
    const out = [];
    const sx = 0.85 + 0.4 * rnd(), sy = 0.75 + 0.4 * rnd(), lean = (rnd() - 0.5) * 0.8, p1 = rnd() * 6.3, p2 = rnd() * 6.3, a1 = 0.1 + 0.14 * rnd(), a2 = 0.05 + 0.08 * rnd();
    for (let k = 1; k <= n; k++) {
      const t = k / n; let ox, oy;
      if (bump) { const sn = Math.sin(Math.PI * t); oy = r * 0.9 * sy * sn * sn * (1 + a1 * Math.sin(6 * t + p1)); ox = r * 0.35 * lean * Math.sin(2 * Math.PI * t); }
      else { const a0 = t * 2 * Math.PI, aa = a0 + lean * Math.sin(a0), m = 1 + a1 * Math.sin(2 * aa + p1) + a2 * Math.sin(3 * aa + p2); ox = r * sx * m * Math.sin(aa); oy = r * sy * m * (1 - Math.cos(aa)); }
      out.push([lerp(Q[0], R[0], t) + T[0] * ox + N[0] * oy, lerp(Q[1], R[1], t) + T[1] * ox + N[1] * oy, Q[2] != null ? lerp(Q[2], R[2], t) : 0]);
    }
    return out;
  }
  // replace the stretch vp[i+1..j] (about `adv` px of path) with a wild curl. N = side the curl bulges to (null = upward)
  function curlInto(vp, i, r, adv, N, rnd) {
    const bump = rnd() < 0.3; if (bump) adv = Math.max(adv, r * 3); else adv = clamp(adv, r * 0.35, r * 0.9);
    let j = i + 1, acc = 0; while (j < vp.length - 1 && acc < adv) { acc += Math.hypot(vp[j][0] - vp[j - 1][0], vp[j][1] - vp[j - 1][1]); j++; }
    const Q = vp[i], R = vp[j], tx = R[0] - Q[0], ty = R[1] - Q[1], tl = Math.hypot(tx, ty) || 1, T = [tx / tl, ty / tl];
    if (!N) { N = [T[1], -T[0]]; if (N[1] > 0) N = [-N[0], -N[1]]; }
    vp.splice(i + 1, j - i, ...wildCurl(Q, R, T, N, r, rnd, bump));
  }
  // hand-drawn wobble across a polyline (perpendicular, faded at both ends)
  function wobble(vp, amp, rnd) {
    const p1 = rnd() * 6.3, p2 = rnd() * 6.3; let L = 0; const ls = vp.map((q, i) => (L += i ? Math.hypot(q[0] - vp[i - 1][0], q[1] - vp[i - 1][1]) : 0));
    return vp.map((q, i) => {
      if (!i || i === vp.length - 1) return q;
      const a = vp[i - 1], b = vp[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      const e = Math.min(1, ls[i] / 120, (L - ls[i]) / 120), o = amp * e * (Math.sin(ls[i] / 31 + p1) * 0.65 + Math.sin(ls[i] / 13 + p2) * 0.35);
      return [q[0] - (ty / tl) * o, q[1] + (tx / tl) * o];
    });
  }
  function docTop(el) { return el.getBoundingClientRect().top + scrollY; }

  function buildTrail() {
    const W = document.documentElement.clientWidth, mob = isMobile();
    const gL = mob ? 14 : clamp(W * 0.028, 22, 44), gR = W - gL;
    const stops = ORDER.map((id) => {
      const sec = document.querySelector(`[data-stop="${id}"]`); if (!sec) return null;
      let y, x;
      if (id === "start") { const s = $("#trailStart i"); const r = s.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + scrollY + r.height / 2; }
      else {
        const ey = sec.querySelector(".eyebrow") || sec.querySelector("h2");
        y = ey ? docTop(ey) + (ey.offsetHeight || 30) / 2 : docTop(sec) + 120;
        if (id === "book") { const h = sec.querySelector("h2"); y = docTop(h) - (isMobile() ? 70 : 110); }
      }
      return { id, sec, y, x };
    }).filter(Boolean);
    // sides
    const side = mob ? () => gL : (i, id) => (id === "book" ? W / 2 : (i % 2 ? gL : gR));
    stops.forEach((s, i) => { if (s.id !== "start") s.x = side(i, s.id); s.side = s.x === gL ? "left" : s.x === gR ? "right" : "center"; });
    // journey gap: trail dives into the map
    const jr = $("#journey"); const gap = jr ? [docTop(jr), docTop(jr) + jr.offsetHeight - 10] : null;

    // ---- winding path. Each point: x,y (visual), d (scroll drive, monotonic), l (length)
    const pts = []; let entry = null;
    const wrap = document.querySelector(".wrap");
    const cL = wrap ? wrap.getBoundingClientRect().left + parseFloat(getComputedStyle(wrap).paddingLeft) : 80;
    const sideIn = mob ? 4 : clamp(cL - gL - 20, 10, 46), sideOut = mob ? 5 : Math.max(8, gL - 12);
    // obstacles = real content; crossings must pass through empty bands only
    const obs = $$("main h1, main h2, main h3, main p, main li, main figure, main img, main table, main .eyebrow, main a, main button")
      .filter((el) => !el.closest("#journey, .stop-mark, .drawer, #lb, .strip"))
      .map((el) => { const r = el.getBoundingClientRect(); return { t: r.top + scrollY, b: r.bottom + scrollY, l: r.left, r: r.right }; })
      .filter((o) => o.b - o.t > 2 && o.r > gL + 70 && o.l < gR - 70);
    // pinned (sticky) sections: their content covers the whole scroll span
    $$(".strip").forEach((el) => obs.push({ t: docTop(el), b: docTop(el) + el.offsetHeight, l: 0, r: W }));
    // add a piece: visual points + drive range [d0,d1] mapped by arc length
    const piece = (vp, d0, d1) => {
      let L = 0; const ls = vp.map((q, i) => (L += i ? Math.hypot(q[0] - vp[i - 1][0], q[1] - vp[i - 1][1]) : 0));
      vp.forEach((q, i) => { if (i === 0 && pts.length) return; pts.push({ x: q[0], y: q[1], d: L ? lerp(d0, d1, ls[i] / L) : d1 }); });
    };
    // side run: meander inside the gutter + small forward-moving curls
    const runSide = (x0, y0, y1, dir) => {
      const h = y1 - y0; if (h < 2) return;
      const ramp = (y) => { const e = Math.min(1, (y - y0) / 140, (y1 - y) / 140); return e <= 0 ? 0 : e * e * (3 - 2 * e); };
      const off = (y) => { const u = Math.sin((y - y0) / 68 + 0.6) * 0.72 + Math.sin((y - y0) / 29) * 0.28; return (u < 0 ? u * sideOut : u * sideIn) * dir * ramp(y); };
      const rnd = rng(Math.round(y0 * 7 + x0));
      const r = mob ? 0 : Math.min(18, (sideIn + sideOut) / 2 - 3);
      const n = r >= 9 ? Math.max(0, Math.floor((h - 260) / 650)) : 0;
      const vp = []; const m = Math.max(2, Math.ceil(h / 7));
      for (let i = 0; i <= m; i++) { const y = lerp(y0, y1, i / m); vp.push([x0 + off(y), y, y]); }
      // curls at jittered positions, processed bottom-up so indices stay valid
      for (let k = n; k >= 1; k--) {
        const my = y0 + (h * (k + (rnd() - 0.5) * 0.5)) / (n + 1); let i = 1; while (i < vp.length - 2 && vp[i][1] < my) i++;
        const room = dir > 0 ? cL - 12 - vp[i][0] : vp[i][0] - (W - cL + 12), rr = Math.min(r * (0.7 + 0.5 * rnd()), room / 3.1);
        if (rr >= 6) curlInto(vp, i, rr, 30 + 30 * rnd(), [dir, 0], rnd);
      }
      vp.forEach((q, i) => { if (i === 0 && pts.length) return; pts.push({ x: q[0], y: q[1], d: q[2] }); });
    };
    const crossing = (xa, ya, xb, yb, bandBot, center) => {
      const h = yb - ya, dx = xb - xa, dir = Math.sign(dx) || 1, ad = Math.abs(dx);
      const hb = bandBot - ya; // usable height for the swoops
      const sw = Math.min(46, hb * 0.18);
      const P = [[xa, ya], [xa + dir * Math.min(70, ad * 0.06), ya + hb * 0.42], [xa + dx * 0.3, ya + hb * 0.62 + sw], [xa + dx * 0.52, ya + hb * 0.5 - sw * 0.6], [xa + dx * 0.76, ya + hb * 0.72 + sw * 0.5], center ? [xb, yb - Math.min(90, hb * 0.4)] : [xb - dir * Math.min(60, ad * 0.05), ya + hb * 0.9], [xb, yb]];
      const rnd = rng(Math.round(ya * 3 + xa));
      for (let k = 2; k < P.length - 2; k++) P[k][1] += (rnd() - 0.5) * hb * 0.16;
      let vp = wobble(catmull(P, 26), mob ? 2 : 5, rnd);
      // 2-3 wild curls / humps on long crossings, one on short ones
      const cnt = ad > 520 ? 2 + (rnd() < 0.45 ? 1 : 0) : 1, fr = [];
      for (let k = 1; k <= cnt; k++) fr.push((k - 0.5 + (rnd() - 0.5) * 0.5) / cnt * 0.8 + 0.1);
      fr.reverse().forEach((f) => {
        const tx = xa + dx * f; let i = 1; while (i < vp.length - 2 && (vp[i][0] - tx) * dir < 0) i++;
        const r = Math.min(mob ? 0 : 46, (vp[i][1] - ya - 8) / 3.2) * (0.65 + 0.35 * rnd()); if (r < 12) return;
        curlInto(vp, i, r, r * (0.6 + 0.8 * rnd()), null, rnd);
      });
      piece(vp, ya, yb);
    };
    const bands = [];
    pts.push({ x: stops[0].x, y: stops[0].y, d: stops[0].y });
    for (let i = 1; i < stops.length; i++) {
      let c = pts[pts.length - 1]; const b = stops[i];
      const dir = (x) => (x < W / 2 ? 1 : -1);
      if (gap && c.y < gap[0] && b.y > gap[1]) {
        runSide(c.x, c.y, gap[0], dir(c.x)); const e = pts[pts.length - 1]; e.brk = true; const e0 = pts[pts.length - 2] || e;
        entry = { x: e.x, dx: e.x - e0.x, dy: e.y - e0.y || 1 }; // where the page trail hands over to the map approach
        pts.push({ x: c.x, y: gap[1], d: gap[1], resume: true }); c = pts[pts.length - 1];
      }
      if (Math.abs(c.x - b.x) < 2) { runSide(c.x, c.y, b.y, dir(c.x)); continue; }
      // empty band right above the stop's eyebrow
      const ey = b.sec.querySelector(".eyebrow") || b.sec.querySelector("h2");
      const bot = Math.min(b.y - 14, ey ? docTop(ey) - 18 : b.y - 30);
      let top = c.y + 20; obs.forEach((o) => { if (o.t < bot - 4 && o.b + 26 > top) top = Math.min(bot, o.b + 26); });
      if (bot - top < 110) top = Math.max(c.y + 4, bot - 110);
      bands.push([b.id, Math.round(top), Math.round(bot)]);
      if (top > c.y + 2) runSide(c.x, c.y, top, dir(c.x));
      crossing(c.x, top, b.x, b.y, bot, b.side === "center");
    }
    T.bands = bands;
    // tail after finish: short fade
    const last = pts[pts.length - 1]; pts.push({ x: last.x, y: last.y + 60, d: last.d + 60 });
    // cumulative length
    let L = 0; pts.forEach((p, i) => { if (i && !p.resume) L += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); p.l = L; });
    // chunks (~700px of path) for cheap repaint
    const chunks = []; let cur = null;
    pts.forEach((p) => {
      if (!cur || p.resume || p.l - cur.l0 > 700) { if (cur && !p.resume) cur.pts.push(p); cur = { pts: [], l0: p.l }; chunks.push(cur); }
      if (p.brk) { cur.pts.push(p); cur = null; return; }
      cur.pts.push(p);
    });
    T = { pts, chunks: chunks.filter((c) => c.pts.length > 1), stops, gap, top: stops[0].y, end: last.d, W, mob, bands, gL, entry };
    renderTrail();
  }

  function renderTrail() {
    host.style.height = "0px";
    const H = document.documentElement.scrollHeight;
    host.style.height = H + "px";
    tsvg.setAttribute("width", T.W); tsvg.setAttribute("height", H); tsvg.setAttribute("viewBox", `0 0 ${T.W} ${H}`);
    tsvg.innerHTML = "";
    const d = (c) => "M" + c.pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L");
        const gBase = document.createElementNS(NS, "g"); gBase.setAttribute("class", "t-base"); tsvg.appendChild(gBase);
    const gProg = document.createElementNS(NS, "g"); gProg.setAttribute("class", "t-prog"); tsvg.appendChild(gProg);
    T.chunks.forEach((c) => {
      const b = document.createElementNS(NS, "path"); b.setAttribute("d", d(c)); gBase.appendChild(b);
      const p = document.createElementNS(NS, "path"); p.setAttribute("d", d(c));
      p.style.strokeDashoffset = (c.l0 % 19).toFixed(1); p.style.display = "none"; gProg.appendChild(p);
      c.el = p; c.state = "";
    });
    // stop markers (HTML, crisp, composited)
    markers.forEach((m) => m.el.remove()); markers = [];
    const tx = STOP_TXT[lang()];
    T.stops.forEach((s, i) => {
      if (s.id === "start") return;
      const el = document.createElement("button"); el.className = `stop-mark ${s.side}`; el.type = "button";
      el.style.transform = `translate(${s.x}px,${s.y}px)` + (s.side === "right" ? " translateX(-100%)" : s.side === "center" ? " translateX(-50%)" : "");
      el.innerHTML = `<i>${String(i).padStart(2, "0")}</i><span>${tx[s.id]}</span>`;
      el.addEventListener("click", () => goStop(s.id));
      host.appendChild(el); markers.push({ el, s });
      s.sec.dataset.side = s.side;
    });
    buildWaybar();
    lastY = -1; tick();
  }

  // scroll drive -> point on the trail (binary search on monotonic d)
  function at(y) {
    const P = T.pts; if (!P.length) return { x: 0, y, l: 0 };
    let lo = 0, hi = P.length - 1;
    if (y <= P[0].d) return P[0]; if (y >= P[hi].d) return P[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].d <= y) lo = m; else hi = m; }
    const a = P[lo], b = P[hi]; if (b.resume) return a; const t = (y - a.d) / (b.d - a.d || 1);
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), l: lerp(a.l, b.l, t) };
  }
  // dash pattern 10/9 revealed up to length `rev` (no mask/clip: cheap, works with loops)
  function dashTo(off, rev) {
    if (rev <= 0) return "0 100000";
    let rem = rev + off; const a = []; let on = true;
    while (rem > 0) { const v = Math.min(on ? 10 : 9, rem); a.push(v.toFixed(1)); rem -= v; on = !on; }
    if (on) a[a.length - 1] = "100000"; else a.push("100000");
    if (a.length % 2) a.push("0");
    return a.join(" ");
  }

  /* ---------- reveal "out of the stop" ---------- */
  const reachedSet = new Set();
  let pending = [];
  function watchReveals() { pending = $$("[data-stop] .reveal:not(.in)"); }
  function show(el, delay) { if (el.classList.contains("in") || el._q) return; el._q = 1; setTimeout(() => { el.classList.add("in"); el._q = 0; }, reduce ? 0 : delay || 0); }
  function checkPending() {
    if (!pending.length) return;
    const lim = VH * 0.94; let k = 0;
    pending = pending.filter((el) => {
      if (el.classList.contains("in")) return false;
      const sec = el.closest("[data-stop]"); if (!sec || !reachedSet.has(sec.dataset.stop)) return true;
      const r = el.getBoundingClientRect(); if (r.height === 0 && r.width === 0) return true;
      if (r.top < lim) { show(el, 60 + (k++) * 85); return false; }
      return true;
    });
  }
  function reach(id, on) {
    const sec = document.querySelector(`[data-stop="${id}"]`); if (!sec) return;
    if (on && !reachedSet.has(id)) {
      reachedSet.add(id); sec.classList.add("reached");
      const m = markers.find((m) => m.s.id === id); m && m.el.classList.add("hit");
    }
  }

  /* ---------- per-frame ---------- */
  let lastY = -1, raf = 0;
  function tick() {
    raf = 0;
    const y = scrollY; if (y === lastY) return; lastY = y;
    const wy = clamp(y + VH * (T.mob ? 0.62 : 0.6), T.top, T.end);
    const p = at(wy);
    const inGap = T.gap && wy > T.gap[0] && wy < T.gap[1];
    walker.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
    walker.classList.toggle("hide", inGap || y + VH < T.top - 10 || wy <= T.top + 2);
    walker.classList.toggle("end", wy >= T.end - 70);
    T.chunks.forEach((c) => {
      const l1 = c.pts[c.pts.length - 1].l, d0 = c.pts[0].d, d1 = c.pts[c.pts.length - 1].d;
      const st = wy >= d1 ? "done" : wy <= d0 ? "todo" : "act";
      if (st !== c.state || st === "act") {
        c.el.style.display = st === "todo" ? "none" : "";
        if (st !== "todo") c.el.style.strokeDasharray = dashTo(c.l0 % 19, st === "done" ? l1 - c.l0 + 2 : Math.max(0, p.l - c.l0));
        c.state = st;
      }
    });
    T.stops.forEach((s) => { if (wy >= s.y - 4) reach(s.id, true); });
    checkPending();
    // hero start text fades when walking
    const st = $("#trailStart"); st && st.classList.toggle("gone", y > 40);
    updateWaybar(wy);
    journeyFrame();
  }
  const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener("scroll", req, { passive: true });

  /* =====================================================================
     2. WAYBAR (where am I)
     ===================================================================== */
  const bar = $("#waybar");
  function buildWaybar() {
    const tx = STOP_TXT[lang()];
    bar.innerHTML = `<div class="wb-track"><i class="wb-fill"></i></div>` + T.stops.map((s, i) =>
      `<button class="wb-dot" data-go="${s.id}" style="--i:${i}"><i></i><span>${tx[s.id]}</span></button>`).join("") +
      `<div class="wb-mob"><b class="wb-n">01</b><span class="wb-of">/ ${String(T.stops.length).padStart(2, "0")}</span><span class="wb-lbl"></span><i class="wb-mfill"></i></div>`;
    $$(".wb-dot", bar).forEach((b) => b.addEventListener("click", () => goStop(b.dataset.go)));
    bar.classList.add("ready");
  }
  function updateWaybar(wy) {
    const S = T.stops; if (!S.length) return;
    let k = 0; S.forEach((s, i) => { if (wy >= s.y - 4) k = i; });
    const next = S[Math.min(S.length - 1, k + 1)], cur = S[k];
    const frac = next === cur ? 1 : clamp((wy - cur.y) / (next.y - cur.y), 0, 1);
    const total = (k + frac) / (S.length - 1);
    $$(".wb-dot", bar).forEach((b, i) => { b.classList.toggle("on", i === k); b.classList.toggle("past", i < k); });
    const f = $(".wb-fill", bar); f && (f.style.transform = `scaleX(${total})`);
    const mf = $(".wb-mfill", bar); mf && (mf.style.transform = `scaleX(${total})`);
    const n = $(".wb-n", bar); if (n) n.textContent = String(k + 1).padStart(2, "0");
    const lb = $(".wb-lbl", bar); if (lb && lb.dataset.k !== String(k)) { lb.dataset.k = k; lb.textContent = STOP_TXT[lang()][cur.id]; lb.classList.remove("flip"); void lb.offsetWidth; lb.classList.add("flip"); }
    const inJ = jTop && scrollY > jTop - VH * 0.55 && scrollY < jTop + jH + 4;
    bar.classList.toggle("hidden", scrollY < VH * 0.5 || inJ || document.body.classList.contains("locked"));
  }
  function goStop(id) {
    const s = T.stops.find((s) => s.id === id); if (!s) return;
    const target = { getBoundingClientRect: () => ({ top: s.y - VH * 0.6 + 40 - scrollY }) };
    if (window.smoothTo) window.smoothTo(target); else scrollTo({ top: s.y - VH * 0.6 + 40, behavior: "smooth" });
  }

  /* =====================================================================
     3. JOURNEY — pinned live map
     ===================================================================== */
  const jr = $("#journey"), map = $("#jrMap"), panel = $("#jrPanel"), labels = $("#jrLabels"), steps = $("#jrSteps"), jsvg = $("#jrSvg"), legend = $("#jrLegend");
  const IDS = Object.keys(J.routes);
  const SEG = [{ k: "intro", len: 0.9 }, ...IDS.map((n) => ({ k: n, len: 1.5 })), { k: "outro", len: 1.0 }];
  const SEGTOT = SEG.reduce((a, s) => a + s.len, 0);
  const canvas = document.createElement("canvas"); canvas.className = "jr-canvas"; map.prepend(canvas); $("#jrCam") && $("#jrCam").remove();
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const imgs = {};
  const loadImg = (k, src) => { if (imgs[k]) return imgs[k]; const im = new Image(); im.decoding = "async"; im.src = src; im.onload = () => { im.ok = true; jDirty = true; reqJ(); }; imgs[k] = im; return im; };
  const base = loadImg("base", (window.devicePixelRatio || 1) > 1.5 || innerWidth > 1200 ? "assets/maps/island-base@3x.jpg" : "assets/maps/island-base@2x.jpg");
  // route geometry with cumulative lengths
  const RT = {};
  IDS.forEach((n) => {
    const r = J.routes[n]; let L = 0; const pts = r.track.map((p, i) => { if (i) L += Math.hypot(p[0] - r.track[i - 1][0], p[1] - r.track[i - 1][1]); return { x: p[0], y: p[1], l: L }; });
    const ptsAt = r.points.map((q) => { let best = 0, bd = 1e9; pts.forEach((p) => { const d = Math.hypot(p.x - q.p[0], p.y - q.p[1]); if (d < bd) { bd = d; best = p.l; } }); return { ...q, f: L ? best / L : 0 }; });
    RT[n] = { r, pts, L, ptsAt };
  });
  // detailed map tiles: assets/maps/detail/z{0..2}/{x}_{y}.jpg (z2 = 16 px per map unit); missing = open sea
  let DT = null; const tiles = new Map();
  fetch("assets/maps/detail/index.json").then((r) => r.json()).then((d) => {
    DT = { res: d.res, dims: d.dims, sea: Object.fromEntries(Object.entries(d.sea).map(([z, l]) => [z, new Set(l)])) };
    const [nx, ny] = DT.dims[0]; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) tile(0, x, y, true); // tiny fallback level, kept
    jDirty = true; reqJ();
  }).catch(() => {});
  function tile(z, x, y, keep) {
    const k = z + "/" + x + "_" + y; let im = tiles.get(k);
    if (im) { tiles.delete(k); tiles.set(k, im); return im; } // LRU touch
    if (DT.sea[z].has(y * DT.dims[z][0] + x)) return "sea";
    im = new Image(); im.decoding = "async"; im.keep = keep; im.onload = () => { im.ok = true; jDirty = true; reqJ(); };
    im.src = `assets/maps/detail/z${z}/${x}_${y}.jpg`; tiles.set(k, im);
    if (tiles.size > 140) for (const [kk, v] of tiles) { if (tiles.size <= 120) break; if (!v.keep) tiles.delete(kk); } // cap decoded memory (Android)
    return im;
  }
  function drawTile(z, x, y, X, Y, w, h) {
    const im = tile(z, x, y);
    if (im === "sea") { ctx.fillRect(X, Y, w, h); return; }
    if (im.ok) { ctx.drawImage(im, X, Y, w, h); return; }
    // not loaded yet: draw the matching quarter of the coarser tile
    for (let zz = z - 1, s = 2; zz >= 0; zz--, s *= 2) {
      const px = Math.floor(x / s), py = Math.floor(y / s), p = tile(zz, px, py);
      if (p === "sea") { ctx.fillRect(X, Y, w, h); return; }
      if (p.ok) { const q = 512 / s; ctx.drawImage(p, (x - px * s) * q, (y - py * s) * q, q, q, X, Y, w, h); return; }
    }
  }
  let MW = 0, MH = 0, FA = null, camOv = null, jDirty = true, jTop = 0, jH = 0, active = null, lastJ = -1;

  function layoutJourney() {
    if (!jr) return;
    VH = probe.offsetHeight || innerHeight;
    jr.style.height = `${SEGTOT * VH + VH}px`;
    const r = map.getBoundingClientRect(); MW = r.width; MH = r.height;
    canvas.width = Math.round(MW * dpr); canvas.height = Math.round(MH * dpr); canvas.style.width = MW + "px"; canvas.style.height = MH + "px";
    jsvg.setAttribute("width", MW); jsvg.setAttribute("height", MH);
    // fit area (where the camera centres things)
    FA = isMobile() ? { x: 44, y: 118, w: MW - 64, h: MH * 0.42 - 168 } : { x: 40, y: 140, w: MW - 80, h: MH - 220 };
    camOv = fit([0, 0, J.W, J.H], 0.04);
    jTop = docTop(jr); jH = jr.offsetHeight - VH;
    jDirty = true;
  }
  function fit(bb, pad, cap) {
    const bw = Math.max(bb[2] - bb[0], 14), bh = Math.max(bb[3] - bb[1], 14);
    let s = Math.min(FA.w / (bw * (1 + pad * 2)), FA.h / (bh * (1 + pad * 2)));
    if (cap) s = Math.min(s, cap);
    return { cx: (bb[0] + bb[2]) / 2, cy: (bb[1] + bb[3]) / 2, s };
  }
  function camFor(n) {
    const rt = RT[n], loc = rt.r.local;
    const pxPerUnit = loc ? 1800 / (loc[2] - loc[0]) : 3;
    const cap = Math.max(camOv.s * 1.4, (pxPerUnit / dpr) * 1.25);
    return fit(rt.r.bbox, isMobile() ? 0.16 : 0.22, cap);
  }
  const proj = (c, x, y) => [FA.x + FA.w / 2 + (x - c.cx) * c.s, FA.y + FA.h / 2 + (y - c.cy) * c.s];
  function flyCam(a, b, t) {
    const e = ease(t), d = Math.hypot(b.cx - a.cx, b.cy - a.cy);
    const s = Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)) * (1 - Math.min(0.45, d / 900) * Math.sin(Math.PI * e));
    return { cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e), s };
  }

  // state at journey progress (0..SEGTOT)
  function stateAt(p) {
    let acc = 0, i = 0; for (; i < SEG.length; i++) { if (p < acc + SEG[i].len || i === SEG.length - 1) break; acc += SEG[i].len; }
    const seg = SEG[i], u = clamp((p - acc) / seg.len, 0, 1);
    const prevCam = (k) => (k === "intro" ? camOv : camFor(k));
    if (seg.k === "intro") return { seg: "intro", cam: camOv, u, draw: {} };
    if (seg.k === "outro") { const from = camFor(IDS[IDS.length - 1]); const draw = {}; IDS.forEach((n) => (draw[n] = 1)); return { seg: "outro", cam: flyCam(from, camOv, clamp(u / 0.6, 0, 1)), u, draw }; }
    const n = seg.k, idx = IDS.indexOf(n), prev = idx === 0 ? "intro" : IDS[idx - 1];
    const cam = flyCam(prevCam(prev), camFor(n), clamp(u / 0.32, 0, 1));
    const draw = {}; IDS.forEach((m, j) => (draw[m] = j < idx ? 1 : 0));
    draw[n] = easeOut(clamp((u - 0.22) / 0.6, 0, 1));
    return { seg: n, cam, u, draw };
  }

  function drawMap(S) {
    const c = S.cam;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b211b"; ctx.fillRect(0, 0, MW, MH);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const [x0, y0] = proj(c, 0, 0);
    if (base.ok) ctx.drawImage(base, x0, y0, J.W * c.s, J.H * c.s);
    // one seamless detailed island map (tile pyramid), faded in as a whole when zoomed — no patch edges
    const zoom = c.s / camOv.s, a = clamp((zoom - 1.6) / 1.6, 0, 1);
    if (DT && a > 0.01) {
      const want = c.s * dpr; let z = 0; while (z < 2 && DT.res / 2 ** (2 - z) < want * 0.8) z++;
      const res = DT.res / 2 ** (2 - z), tu = 512 / res, [nx, ny] = DT.dims[z];
      const ux0 = c.cx - (FA.x + FA.w / 2) / c.s, uy0 = c.cy - (FA.y + FA.h / 2) / c.s;
      const tx0 = Math.max(0, Math.floor(ux0 / tu)), ty0 = Math.max(0, Math.floor(uy0 / tu));
      const tx1 = Math.min(nx - 1, Math.floor((ux0 + MW / c.s) / tu)), ty1 = Math.min(ny - 1, Math.floor((uy0 + MH / c.s) / tu));
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.fillStyle = "#0b211b";
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const [ax, ay] = proj(c, tx * tu, ty * tu), [bx, by] = proj(c, (tx + 1) * tu, (ty + 1) * tu);
        const X0 = Math.round(ax * dpr), Y0 = Math.round(ay * dpr), w = Math.round(bx * dpr) - X0, h = Math.round(by * dpr) - Y0;
        drawTile(z, tx, ty, X0, Y0, w, h);
      }
      ctx.restore();
    }
    // vignette
    const g = ctx.createRadialGradient(MW / 2, MH / 2, Math.min(MW, MH) * 0.35, MW / 2, MH / 2, Math.max(MW, MH) * 0.75);
    g.addColorStop(0, "rgba(11,33,27,0)"); g.addColorStop(1, "rgba(11,33,27,.55)"); ctx.fillStyle = g; ctx.fillRect(0, 0, MW, MH);
  }

  function partial(rt, f) {
    const target = rt.L * f, out = []; const P = rt.pts;
    for (let i = 0; i < P.length; i++) {
      if (P[i].l <= target) out.push(P[i]);
      else { const a = P[i - 1], b = P[i]; if (a) { const t = (target - a.l) / (b.l - a.l || 1); out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }); } break; }
    }
    return out;
  }
  function colOf(n) { const r = J.routes[n]; return r.kind === "dev" ? COL.dev : r.kind === "car" ? COL.car : r.kind === "soon" ? COL.soon : COL[r.cat]; }

  function drawVectors(S) {
    const c = S.cam, vb = [c.cx - (FA.x + FA.w / 2) / c.s, c.cy - (FA.y + FA.h / 2) / c.s, MW / c.s, MH / c.s];
    jsvg.setAttribute("viewBox", vb.map((v) => v.toFixed(3)).join(" "));
    let h = "";
    const poly = (pts) => pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
    IDS.forEach((n) => {
      const rt = RT[n], col = colOf(n), f = S.draw[n] || 0, cur = S.seg === n;
      // ghost full track
      h += `<polyline points="${poly(rt.pts)}" class="g ${cur ? "cur" : ""}" stroke="${col}"/>`;
      if (rt.r.ghost) h += `<polyline points="${rt.r.ghost.map((p) => p.join(",")).join(" ")}" class="g" stroke="${col}" style="opacity:.35"/>`;
      if (f > 0.001) {
        const pp = partial(rt, f);
        if (pp.length > 1) {
          h += `<polyline points="${poly(pp)}" class="halo"/>`;
          h += `<polyline points="${poly(pp)}" class="d ${rt.r.kind}" stroke="${col}"/>`;
          if (n === "06" && rt.r.zoneFrom != null) { const z = rt.pts.slice(rt.r.zoneFrom); const zp = z.filter((p) => p.l <= rt.L * f); if (zp.length > 1) h += `<polyline points="${poly(zp)}" class="zone"/>`; }
        }
        if (rt.r.boat && f >= 0.999) {
          const bt = cur ? clamp((S.u - 0.84) / 0.14, 0, 1) : 1;
          if (bt > 0) { const B = rt.r.boat; let L = 0; const bp = B.map((p, i) => { if (i) L += Math.hypot(p[0] - B[i - 1][0], p[1] - B[i - 1][1]); return { x: p[0], y: p[1], l: L }; });
            const pr = partial({ pts: bp, L }, bt); if (pr.length > 1) h += `<polyline points="${poly(pr)}" class="boat"/>`; }
        }
      }
    });
    jsvg.innerHTML = h;
  }

  // HTML labels / pins / walker on map
  let labelEls = [], pinEls = [], mWalker = null, placeEls = [];
  function buildMapUI() {
    labels.innerHTML = "";
    placeEls = J.places.filter((p) => p.l !== "Khao Ra").map((p) => { const e = document.createElement("span"); e.className = "jr-place"; e.textContent = p.l; labels.appendChild(e); return { e, p: p.p }; });
    pinEls = IDS.map((n) => { const rt = RT[n], st = rt.pts[0]; const e = document.createElement("button"); e.className = `jr-pin ${J.routes[n].kind === "soon" ? "" : J.routes[n].kind}`; /* 06 is a real route (only the viewpoint spot is tbc): solid pin like the others */ e.style.setProperty("--c", colOf(n));
      e.innerHTML = `<b>${n}</b><span>${window.CONTENT[lang()].routes[n].name}</span>`; e.addEventListener("click", () => go(n)); labels.appendChild(e);
      const mid = rt.pts[Math.floor(rt.pts.length / 2)]; return { e, n, p: [mid.x, mid.y] }; });
    labelEls = [];
    IDS.forEach((n) => RT[n].ptsAt.forEach((q) => { const e = document.createElement("span"); e.className = `jr-pt k-${q.k}`; e.style.setProperty("--c", colOf(n));
      e.innerHTML = `<i></i><em>${q.l[lang()]}</em>`; labels.appendChild(e); labelEls.push({ e, n, q }); }));
    mWalker = document.createElement("span"); mWalker.className = "jr-walker"; mWalker.innerHTML = "<i></i>"; labels.appendChild(mWalker);
  }
  function placeUI(S) {
    const c = S.cam, zoom = c.s / camOv.s, ov = S.seg === "intro" || S.seg === "outro";
    const inView = (x, y) => x > -40 && y > -40 && x < MW + 40 && y < MH + 40;
    placeEls.forEach(({ e, p }) => { const [x, y] = proj(c, p[0], p[1]); e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = ov && zoom < 1.3 && inView(x, y) ? 0.85 : 0; });
    // pins never touch: relax screen positions apart (06 and 02 sit close on the overview)
    const pp = pinEls.map(({ p }) => proj(c, p[0], p[1])), minD = isMobile() ? 50 : 60;
    for (let it = 0; it < 6; it++) for (let i = 0; i < pp.length; i++) for (let j = i + 1; j < pp.length; j++) {
      let dx = pp[j][0] - pp[i][0], dy = pp[j][1] - pp[i][1], d = Math.hypot(dx, dy);
      if (d >= minD) continue; if (d < 0.01) { dx = 0; dy = 1; d = 1; }
      const k = (minD - d) / 2 / d; pp[i][0] -= dx * k; pp[i][1] -= dy * k; pp[j][0] += dx * k; pp[j][1] += dy * k;
    }
    pinEls.forEach(({ e, n }, i) => { const [x, y] = pp[i]; e.style.transform = `translate(${x}px,${y}px)`; e.classList.toggle("flip", n === "06" || x > MW - 190);
      const show = ov ? 1 : 0; e.classList.toggle("vis", !!show && inView(x, y)); e.classList.toggle("lbl", S.seg === "intro" || S.seg === "outro"); });
    labelEls.forEach(({ e, n, q }) => { const [x, y] = proj(c, q.p[0], q.p[1]); e.style.transform = `translate(${x}px,${y}px)`; e.classList.toggle("flip", x > MW * 0.62);
      const on = S.seg === n && (S.draw[n] || 0) >= q.f - 0.02 && S.u > 0.2; e.classList.toggle("vis", on && inView(x, y)); });
    // walker on current route
    const n = S.seg; if (RT[n] && S.draw[n] > 0.001 && S.draw[n] < 1) {
      const pp = partial(RT[n], S.draw[n]); const l = pp[pp.length - 1]; const [x, y] = proj(c, l.x, l.y);
      mWalker.style.transform = `translate(${x}px,${y}px)`; mWalker.style.setProperty("--c", colOf(n)); mWalker.classList.add("vis");
    } else mWalker.classList.remove("vis");
    // scale bar (1 km = 900/15.69 units)
    const kmU = 900 / 15.69, opts = [0.1, 0.25, 0.5, 1, 2, 5]; let pick = opts[0]; opts.forEach((o) => { if (o * kmU * c.s <= 150) pick = o; });
    const t = JT[lang()]; const sb = $(".jr-scale", map);
    if (sb) { sb.querySelector("i").style.width = `${pick * kmU * c.s}px`; sb.querySelector("span").textContent = pick < 1 ? `${pick * 1000} ${t.m}` : `${pick} ${t.scale}`; }
  }

  // panel
  function panelHTML(k) {
    const P = window.PWA, L = window.CONTENT[lang()], t = JT[lang()];
    if (k === "intro" || k === "outro") {
      return `<div class="jp jp-${k}"><span class="jp-kick">${k === "intro" ? STOP_TXT[lang()].routes : "Finish line"}</span>
        <h3>${k === "intro" ? t.intro : t.outro}</h3><p>${k === "intro" ? t.introSub : t.outroSub}</p>
        <div class="jp-list">${IDS.map((n) => `<button data-jgo="${n}" style="--c:${colOf(n)}"><b>${n}</b><span>${L.routes[n].name}</span></button>`).join("")}</div>
        ${k === "outro" ? `<div class="jp-cta"><a class="btn" href="#prices"><span>${t.toPrices}</span>${P.ARROW}</a><a class="btn ghost" href="#choose"><span>${t.toLevels}</span>${P.ARROW}</a></div>` : ""}</div>`;
    }
    const r = L.routes[k], f = r.facts, jr_ = J.routes[k], kind = jr_.kind;
    const prof = jr_.profile ? profileSVG(jr_.profile, colOf(k)) : "";
    const ph = [r.hero, ...(r.inset || [])].slice(0, 3);
    return `<div class="jp" data-r="${k}">
      <div class="jp-top"><span class="jp-num">${k}<small>/06</small></span><span class="chip ${r.cat}">${P.CAT[r.cat]}</span>${kind === "dev" ? `<span class="chip warn">${L.status.dev}</span>` : ""}${kind === "soon" ? `<span class="chip soon">Coming soon</span>` : ""}</div>
      <h3>${r.name}</h3><p class="jp-tl">${r.tagline}</p>
      ${f ? `<div class="jp-facts"><div><span>${L.labels.duration}</span><b>${f.duration.split(" · ")[0]}</b></div><div><span>${L.labels.distance}</span><b>${f.distance}</b></div><div class="${r.cat}"><span>${L.labels.difficulty}</span>${P.dots(f.difficulty)}</div><div><span>${L.labels.price}</span><b class="jp-price">${f.price}</b></div></div>` : `<p class="jp-note">${r.note}</p>`}
      ${prof}
      <div class="jp-ph">${ph.map((p) => `<figure data-zoom data-key="${p}"><img src="${P.IMG(p, true)}" alt="" loading="lazy"></figure>`).join("")}</div>
      <div class="jp-cta">${f ? `<button class="btn" data-open="${k}"><span>${t.details}</span>${P.ARROW}</button>` : `<span class="btn ghost disabled"><span>${t.soon}</span></span>`}</div>
      <p class="jp-src">${t.note[kind]}</p></div>`;
  }
  function profileSVG(pr, col) {
    const W = 300, H = 64, dmax = pr[pr.length - 1][0], emax = Math.max(60, ...pr.map((p) => p[1])) * 1.1;
    const pts = pr.map(([d, e]) => [(d / dmax) * W, H - 6 - (e / emax) * (H - 14)]);
    const line = "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join("L");
    const top = pr.reduce((a, b) => (b[1] > a[1] ? b : a));
    return `<div class="jp-prof"><div class="jp-prof-h"><span>${window.CONTENT[lang()].labels.profile}</span><b>${top[1]} ${JT[lang()].m}</b></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><clipPath id="pc"><rect class="pc" width="0" height="${H}"/></clipPath><linearGradient id="pg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".5"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <path d="${line}" fill="none" stroke="rgba(246,243,234,.18)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
      <g clip-path="url(#pc)"><path d="${line}L${W},${H}L0,${H}Z" fill="url(#pg)"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></g></svg></div>`;
  }
  function setPanel(k) {
    if (active === k) return; const dir = active == null ? 1 : SEG.findIndex((s) => s.k === k) > SEG.findIndex((s) => s.k === active) ? 1 : -1;
    active = k;
    [...panel.children].forEach((old) => { if (old._leaving) return; old._leaving = 1; old.classList.add("leave"); old.style.setProperty("--dir", dir); setTimeout(() => old.remove(), 650); });
    const nu = document.createElement("div"); nu.className = "jp-wrap enter"; nu.style.setProperty("--dir", dir); nu.innerHTML = panelHTML(k);
    panel.appendChild(nu);
    requestAnimationFrame(() => requestAnimationFrame(() => nu.classList.remove("enter")));
    $$(".js-step", steps).forEach((b) => b.classList.toggle("on", b.dataset.k === k));
    const t = JT[lang()], kind = J.routes[k] ? J.routes[k].kind : null;
    legend.textContent = kind ? t.note[kind] : "";
  }
  function buildSteps() {
    steps.innerHTML = SEG.map((s) => s.k === "intro" || s.k === "outro" ? "" : `<button class="js-step" data-k="${s.k}" style="--c:${colOf(s.k)}"><b>${s.k}</b><i></i></button>`).join("");
    $$(".js-step", steps).forEach((b) => b.addEventListener("click", () => go(b.dataset.k)));
    if (!$(".jr-scale", map)) { const sc = document.createElement("div"); sc.className = "jr-scale"; sc.innerHTML = "<i></i><span></span>"; map.appendChild(sc); }
  }
  function go(n) {
    const i = SEG.findIndex((s) => s.k === n); let acc = 0; for (let j = 0; j < i; j++) acc += SEG[j].len;
    const p = (acc + SEG[i].len * 0.86) / SEGTOT; const y = jTop + p * jH;
    const target = { getBoundingClientRect: () => ({ top: y - scrollY }) };
    if (window.smoothTo) window.smoothTo(target); else scrollTo({ top: y, behavior: "smooth" });
  }
  window.journeyGo = go;

  // intro: the page trail keeps winding into the map and leads to pin 01
  let apSvg = null, ap = null;
  function approach(S) {
    if (!apSvg) {
      apSvg = document.createElementNS(NS, "svg"); apSvg.setAttribute("class", "jr-approach");
      apSvg.innerHTML = '<path class="b"/><path class="p"/>'; canvas.after(apSvg);
    }
    const en = T.entry || { x: T.gL || 30, dx: 0, dy: 1 }, key = `${MW}x${MH}x${en.x.toFixed(1)}`;
    if (!ap || ap.key !== key) {
      const mr = map.getBoundingClientRect();
      const ex = en.x - mr.left, k0 = clamp(en.dx / Math.abs(en.dy), -1.5, 1.5); // continue exactly from the page trail end, same heading
      const [px, py] = proj(camOv, pinEls[0].p[0], pinEls[0].p[1]);
      const dx = px - ex, mob = isMobile();
      const P = [[ex - k0 * 12, -12], [ex, 0], [ex + k0 * py * 0.12, py * 0.12], [ex + (mob ? 6 : 18), py * 0.28], [ex + dx * 0.22, py * 0.62], [ex + dx * 0.45, py * 0.5], [ex + dx * 0.68, py * 0.86], [px - dx * 0.12, py + (mob ? 30 : 55)], [px, py]];
      let vp = catmull(P, 30);
      const tx = ex + dx * 0.45; let i = 1; while (i < vp.length - 2 && vp[i][0] < tx) i++;
      const rr = rng(7); curlInto(vp, i, mob ? 14 : clamp(py * 0.09, 16, 32), 34, null, rr);
      vp = wobble(vp, mob ? 2 : 4, rr);
      let L = 0; const pts = vp.map((q, k) => { if (k) L += Math.hypot(q[0] - vp[k - 1][0], q[1] - vp[k - 1][1]); return { x: q[0], y: q[1], l: L }; });
      const d = "M" + vp.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join("L");
      apSvg.setAttribute("width", MW); apSvg.setAttribute("height", MH); apSvg.setAttribute("viewBox", `0 0 ${MW} ${MH}`);
      apSvg.children[0].setAttribute("d", d); apSvg.children[1].setAttribute("d", d);
      ap = { key, pts, L };
    }
    const intro = S.seg === "intro", f = intro ? easeOut(clamp(S.u / 0.8, 0, 1)) : 1;
    apSvg.classList.toggle("off", !intro);
    steps.classList.toggle("wait", intro);
    pinEls[0].e.classList.toggle("arrived", intro && f >= 1);
    if (!intro) return;
    apSvg.children[1].style.strokeDasharray = dashTo(0, f * ap.L);
    if (f > 0.002) { const pp = partial(ap, f), l = pp[pp.length - 1]; mWalker.style.transform = `translate(${l.x}px,${l.y}px)`; mWalker.style.setProperty("--c", "#E8D9BC"); mWalker.classList.add("vis"); }
  }
  function journeyFrame() {
    if (!jr || !FA) return;
    const y = scrollY; if (y === lastJ && !jDirty) return;
    if (y + VH < jTop - VH || y > jTop + jH + VH) { lastJ = y; return; }
    lastJ = y; jDirty = false;
    const p = clamp((y - jTop) / jH, 0, 1) * SEGTOT;
    const S = stateAt(p);
    drawMap(S); drawVectors(S); placeUI(S); approach(S); setPanel(S.seg);
    // step fills + profile progress
    $$(".js-step", steps).forEach((b) => { const k = b.dataset.k; const v = S.draw[k] || 0; b.style.setProperty("--p", v); b.classList.toggle("done", v >= 1); });
    const pc = $(".jp-wrap:not(.leave) .pc", panel); if (pc && S.draw[S.seg] != null) pc.setAttribute("width", (S.draw[S.seg] * 300).toFixed(1));
  }
  const reqJ = () => { lastJ = -1; req(); };

  /* =====================================================================
     boot / rebuild
     ===================================================================== */
  function rebuild() {
    VH = probe.offsetHeight || innerHeight;
    layoutJourney();
    buildTrail();
    buildSteps(); buildMapUI(); active = null; jDirty = true; lastJ = -1; lastY = -1;
    const lead = $("#jrLead"); if (lead) lead.textContent = JT[lang()].lead;
    watchReveals(); tick();
  }
  let lastW = innerWidth, lastH = VH, rt = 0;
  addEventListener("resize", () => {
    const h = probe.offsetHeight || innerHeight;
    if (innerWidth === lastW && Math.abs(h - lastH) < 120) return; // URL-bar show/hide on mobile
    lastW = innerWidth; lastH = h; clearTimeout(rt); rt = setTimeout(rebuild, 160);
  });
  // layout shifts (images/fonts) -> rebuild trail only
  let ro = 0, lastDocH = 0;
  new ResizeObserver(() => { const H = document.documentElement.scrollHeight; if (Math.abs(H - lastDocH) < 2) return; lastDocH = H; clearTimeout(ro); ro = setTimeout(() => { layoutJourney(); buildTrail(); }, 200); }).observe(document.body);
  addEventListener("pwa:render", () => { if (T.pts.length) { rebuild(); } });
  panel.addEventListener("click", (e) => { const b = e.target.closest("[data-jgo]"); if (b) go(b.dataset.jgo); });
  document.fonts && document.fonts.ready.then(rebuild);
  addEventListener("load", rebuild);
  rebuild();
})();
