/* Anthems of the World — static site (no build step). Data: data/anthems.json, data/site.json */
(() => {
  "use strict";

  const CATEGORIES = {
    modern: "Modern nations",
    historical: "Historical nations & empires",
    royal: "Royal anthems",
    cultural: "Cultural & special",
  };
  const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "Oceania", "South America"];
  const WORLD_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

  const app = document.getElementById("app");
  let SITE = {};
  let ANTHEMS = [];
  let POSTS = {};
  // Facebook image series: same grid and viewer, separate data and address.
  const SERIES = {
    "did-you-know": { nav: "dyk", dir: "dyk", items: [], title: "Did You Know?", kicker: "DID YOU KNOW?", sub: "One country, one short fact about its anthem. From our Facebook series.", fbText: "Watch the reel on Facebook ↗", sort: (a, b) => (b.no || 0) - (a.no || 0) },
    "national-days": { nav: "days", dir: "days", items: [], title: "National Days of the World", kicker: "NATIONAL DAYS OF THE WORLD", sub: "Celebrating national days and independence anniversaries. Many nations. One world.", fbText: "View on Facebook ↗", sort: (a, b) => (b.date || "").localeCompare(a.date || "") },
  };
  const seriesAnthem = (d) => ANTHEMS.find((x) => (d.anthem ? x.slug === d.anthem : x.country === d.country));
  let worldCache = null;

  // ---------- helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const flagSrc = (a) => {
    const [kind, code] = (a.flag || "").split(":");
    if (kind === "cdn") return `https://flagcdn.com/w320/${code}.png`;
    if (kind === "local") return `assets/flags/${code}.svg`;
    if (kind === "img") return `assets/images/${code}`;
    return "assets/favicon.svg";
  };
  const titleOf = (a) => a.cardTitle || a.country;
  const flagTag = (a, cls = "flag", lazy = true) => (a.flag || "").startsWith("img:")
    ? `<img class="${cls} art" src="${flagSrc(a)}" alt="${esc(a.imageAlt || titleOf(a))}"${lazy ? ' loading="lazy"' : ""}>`
    : `<img class="${cls}" src="${flagSrc(a)}" alt="Flag: ${esc(a.country)}"${lazy ? ' loading="lazy"' : ""}>`;
  const byEpisode = (a, b) => (a.episode ?? "999").localeCompare(b.episode ?? "999");
  const newestFirst = (a, b) => (b.episode ?? "999").localeCompare(a.episode ?? "999");
  const fmtDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const themesOf = (a) => [a.theme, ...(a.alsoThemes || [])].filter(Boolean);
  const themeName = (code) => (POSTS.journey?.categories || []).find((c) => c.code === code)?.name || "";
  const normalize = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const ICONS = {
    fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.3C16.7 2.3 15.7 2.2 14.6 2.2 12.2 2.2 10.6 3.6 10.6 6.3v2.2H8v3.6h2.6V22H14v-9.9h2.7l.4-3.6z"/></svg>',
    msg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C6.4 2 2 6.1 2 11.6c0 2.9 1.2 5.4 3.2 7.1V22l3-1.7c1.2.3 2.5.5 3.8.5 5.6 0 10-4.1 10-9.6S17.6 2 12 2zm1 12.9-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8z"/></svg>',
    yt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5zM10 8.5v7l6-3.5z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 8.5a5 5 0 0 1 0 7M18.3 5.7a9 9 0 0 1 0 12.6"/></svg>',
    stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 6h12v12H6z"/></svg>',
  };

  function socialButtons(cls = "") {
    let html = "";
    if (SITE.facebookUrl) html += `<a class="btn btn-gold ${cls}" href="${esc(SITE.facebookUrl)}" target="_blank" rel="noopener">${ICONS.fb} Follow on Facebook</a>`;
    if (SITE.youtubeUrl) html += `<a class="btn btn-gold ${cls}" href="${esc(SITE.youtubeUrl)}" target="_blank" rel="noopener">${ICONS.yt} YouTube channel</a>`;
    if (SITE.messengerUrl) html += `<a class="btn btn-ghost ${cls}" href="${esc(SITE.messengerUrl)}" target="_blank" rel="noopener">${ICONS.msg} Message us</a>`;
    return html;
  }

  function card(a) {
    const foot = [a.episode ? `Episode ${Number(a.episode)}` : "New", CATEGORIES[a.category]].filter(Boolean).join(" · ");
    const orig = a.titleOriginal && a.titleOriginal !== a.titleEn ? `<div class="t-orig" dir="auto">${esc(a.titleOriginal)}</div>` : "";
    return `<a class="card" href="#/anthem/${esc(a.slug)}" style="--c1:${esc(a.colors?.[0] || "")};--c2:${esc(a.colors?.[1] || "")}">
      ${a.reel ? `<span class="play" title="Reel available">${ICONS.play}</span>` : ""}
      <div class="kicker">ANTHEMS OF THE WORLD</div>
      <div class="country">${esc(titleOf(a))}</div>
      ${flagTag(a)}
      ${orig}
      <div class="t-en">${esc(a.cardSub || a.titleEn)}</div>
      <div class="foot">${esc(foot)}</div>
    </a>`;
  }

  function setActiveNav(name) {
    document.querySelectorAll("[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === name));
  }

  // ---------- home ----------
  // Sunset landscape of world monuments in three layers: far (hazy), middle (translucent), front (dark, rim-lit).
  function landscapeSVG() {
    const onion = (cx, base, w, h) =>
      `M${cx - w / 2} ${base}C${cx - w / 2} ${base - h * 0.45} ${cx - w * 0.78} ${base - h * 0.62} ${cx} ${base - h}` +
      `C${cx + w * 0.78} ${base - h * 0.62} ${cx + w / 2} ${base - h * 0.45} ${cx + w / 2} ${base}Z`;
    // Colosseum: three storeys of arches and an attic with small windows; the outer ring is broken on the right.
    const arches = [];
    const limits = [214, 196, 172];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) {
      const x = 30 + i * 18, yb = 276 - r * 20;
      if (x + 11 < limits[r]) arches.push(`M${x} ${yb}v-9a5.5 5.5 0 0 1 11 0v9z`);
    }
    for (let i = 0; i < 7; i++) arches.push(`M${34 + i * 18} 208h6v6h-6z`);
    const tiers = [];
    for (let k = 0; k < 5; k++) {
      const cx = 640, w = 62 - k * 10, y = 262 - k * 19;
      tiers.push(`M${cx - w * 0.3} ${y + 19}V${y + 8}h${w * 0.6}V${y + 19}z`);
      tiers.push(`M${cx - w / 2 - 6} ${y + 4}Q${cx - w / 2 + 4} ${y + 7} ${cx - w / 4} ${y}H${cx + w / 4}Q${cx + w / 2 - 4} ${y + 7} ${cx + w / 2 + 6} ${y + 4}L${cx + w / 2 - 4} ${y + 9}H${cx - w / 2 + 4}z`);
    }
    const cols = Array.from({ length: 8 }, (_, i) => `M${262 + i * 21} 246V216h9v30z`).join("");
    return `
    <svg class="skyline" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".35" stop-color="#f6b25a" stop-opacity=".9"/><stop offset="1" stop-color="#e0703a" stop-opacity="0"/></radialGradient>
        <linearGradient id="front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2142"/><stop offset="1" stop-color="#070b1c"/></linearGradient>
        <linearGradient id="mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3a68"/><stop offset="1" stop-color="#241d40"/></linearGradient>
        <filter id="haze" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.4"/></filter>
        <filter id="brush" x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7"/>
          <feDisplacementMap in="SourceGraphic" scale="2.6"/>
        </filter>
      </defs>
      <circle cx="640" cy="236" r="120" fill="url(#sun)" opacity=".75"/>
      <circle cx="640" cy="236" r="34" fill="#ffd78c" opacity=".55"/>

      <g class="far" fill="#7a5a86" opacity=".52" filter="url(#haze)">
        <path d="M0 262C90 236 170 246 260 240S430 226 520 236 720 232 820 226 1010 214 1100 226 1200 232 1200 232V300H0z"/>
        <path d="M512 262V232h138v30zM548 232c0-26 14-38 33-50 19 12 33 24 33 50z"/>
        <path d="M578 186l3-14 3 14zM520 232v-44h7v44zM635 232v-44h7v44zM520 188l3.5-8 3.5 8zM635 188l3.5-8 3.5 8z"/>
        <path d="M590 262C636 240 682 212 706 190H730C754 212 800 240 846 262z"/>
        <path d="M706 190 692 205 702 202 709 210 717 201 725 209 733 201 744 205 730 190z" fill="#f3e6ee" opacity=".8"/>
        <path d="M1040 236l20-14 18 6 22-16 20 8 22-12 20 6 38-6V262h-160z"/>
        <path d="M1060 222v-8h5v8zM1098 212v-8h5v8zM1140 210v-8h5v8z"/>
      </g>

      <g class="pyramids" fill="#6e4f7e" opacity=".7" filter="url(#haze)">
        <path d="M70 262 190 156 310 262zM250 262 340 186 430 262zM410 262 450 226 490 262z"/>
        <path d="M190 156 226 262M340 186 366 262M450 226 462 262" fill="none" stroke="#f2a65e" stroke-opacity=".45" stroke-width="1.2"/>
      </g>

      <g class="mid" fill="url(#mid)" opacity=".78" filter="url(#brush)" stroke="#f0a050" stroke-opacity=".18" stroke-width=".7">
        <path fill-rule="evenodd" d="M22 282V200Q80 192 150 197L152 216 166 218 170 236 186 240 190 256 214 260 220 282z${arches.join("")}"/>
        <path d="M22 200h130M22 218h150M22 238h166M22 258h192" fill="none" stroke="#f0a050" stroke-opacity=".22" stroke-width="1"/>
        <path d="M740 282C770 250 790 214 812 182C824 164 838 150 852 146C866 150 874 168 884 190C900 222 930 246 990 270L1000 282z"/>
        <path d="M752 282c10-14 22-26 40-34h30c10 8 16 18 18 34z"/>
        <path d="M700 282C716 262 730 246 748 238C760 242 770 250 778 262z"/>
        <path d="M758 252h10v-6l5-5 5 5v6h8v-6l5-5 5 5v6h10v-5l5-5 5 5v5h9v-4l4-4 4 4v4h6v30h-81z"/>
        <path d="M748 266C790 262 830 262 868 268M744 274C790 270 836 270 884 276M760 258C792 256 820 256 846 260" fill="none" stroke="#f0a050" stroke-opacity=".35" stroke-width="1"/>
        <path d="${tiers.join("")}"/>
        <path d="M639 167l1-16 1 16zM640 168v-3"/>
        <path d="M1012 282v-52h56v52z"/>
        <path d="${onion(1040, 222, 30, 42)}M1036 180l4-10 4 10z"/>
        <path d="M1015 230v-16h14v16zM1051 230v-16h14v16z"/>
        <path d="${onion(1022, 214, 20, 28)}${onion(1058, 214, 20, 28)}"/>
        <path d="M1112 284V176h26v108z"/>
        <path d="M1108 178l17-40 17 40zM1124 140l1-14 1 14z"/>
        <circle cx="1125" cy="194" r="7" fill="#c98a4a" opacity=".55" stroke="none"/>
      </g>

      <g class="front" fill="url(#front)" filter="url(#brush)" stroke="#f6a85a" stroke-opacity=".32" stroke-width=".9">
        <path d="M0 300V288C140 276 240 290 380 286S640 278 760 284 1040 276 1200 288V300z"/>
        <path d="M140 300C168 282 196 266 226 258L240 254H442L458 258C478 266 496 280 520 300z"/>
        <path d="M252 254V246h178v8z"/>
        <path fill-rule="evenodd" d="${cols}"/>
        <path d="M250 216V206h182v10z"/>
        <path d="M250 206 341 186 432 206z"/>
        <path d="M462 294C464 282 472 276 486 275H526L528 260C528 250 535 245 543 245C551 245 556 250 557 258L560 266 556 271 557 281H584V294z"/>
        <path d="M531 260 527 276H536z"/>
        <path d="M684 292V256h5v36zM711 292V256h5v36zM680 262h40v4h-40z"/>
        <path d="M670 250Q700 255 730 250L728 245Q700 249 672 245z"/>
        <path d="M864 292l3-26-8-10h3l7 8 4-6h3l-5 8-1 26z"/>
        <path d="M838 256C844 247 858 244 869 245C883 243 899 246 905 255C893 259 853 260 838 256z"/>
        <path d="M898 292V256h52v36zM901 256V238c0-5 3-8 6-8s6 3 6 8v18zM918 256V228c0-5 3-8 6-8s6 3 6 8v28zM935 256V238c0-5 3-8 6-8s6 3 6 8v18z"/>
        <path d="M899 244h16v1.8h-16zM899 252h16v1.8h-16zM916 236h16v1.8h-16zM916 246h16v1.8h-16zM933 244h16v1.8h-16zM933 252h16v1.8h-16z" stroke="none"/>
        <path d="M955 300V262h52v38z"/>
        <path d="M963 262h36l-4-8h-28z"/>
        <path d="M972 254 976 214Q979 206 984 206Q989 206 990 214L992 254z"/>
        <path d="M986 212 994 184 998 185 992 214z"/>
        <path d="M993 184c0-6 2-10 3-13 2 3 4 7 3 13z" fill="#f6b25a" stroke="none" opacity=".85"/>
        <path d="M976 206l-3-6 5 3 1-6 3 5 3-6 1 6 4-4-1 6z"/>
        <path d="M60 300c4-30 8-50 12-60 4 10 8 30 12 60zM96 300c3-22 6-36 9-42 3 6 6 20 9 42z"/>
        <path d="M1150 300c4-28 8-46 12-54 4 8 8 26 12 54z"/>
      </g>
    </svg>`;
  }

  function heroSVG() {
    // Globe lines + a skyline of monuments (Parthenon, Kremlin-style towers, Thai prang) in silhouette.
    return `
    <svg class="globe" viewBox="0 0 200 200" aria-hidden="true">
      <defs><radialGradient id="gg" cx="40%" cy="35%" r="65%"><stop offset="0" stop-color="#3a6cc0"/><stop offset=".7" stop-color="#132a5e"/><stop offset="1" stop-color="#0a1733" stop-opacity="0"/></radialGradient></defs>
      <circle cx="100" cy="100" r="96" fill="url(#gg)"/>
      <g fill="none" stroke="#d4af37" stroke-opacity=".35" stroke-width=".6">
        <circle cx="100" cy="100" r="90"/><ellipse cx="100" cy="100" rx="45" ry="90"/><ellipse cx="100" cy="100" rx="75" ry="90"/>
        <path d="M10 100h180M20 60h160M20 140h160M45 28h110M45 172h110"/>
      </g>
    </svg>
    ${landscapeSVG()}
    <div class="stars"></div>`;
  }

  function renderHome() {
    setActiveNav("home");
    const modern = ANTHEMS.filter((a) => a.category === "modern").length;
    const cultural = ANTHEMS.filter((a) => a.category === "cultural").length;
    const hist = ANTHEMS.length - modern - cultural;
    const continents = new Set(ANTHEMS.flatMap((a) => a.continents || [])).size;
    const latest = [...ANTHEMS].sort(newestFirst).slice(0, 8);
    app.innerHTML = `
      <section class="hero">
        ${heroSVG()}
        <div class="hero-inner">
          <h1><span class="big">ANTHEMS</span><span class="of">OF THE</span><span class="big">WORLD</span></h1>
          <p class="sections">Modern Nations • Historical Nations &amp; Empires</p>
          <p class="tag">${esc(SITE.tagline)}</p>
          <button class="btn btn-gold motto-btn" type="button"></button>
          <div class="btns">${socialButtons()}<a class="btn btn-ghost" href="#/anthems">Explore the anthems</a></div>
        </div>
      </section>
      <section class="wrap welcome">
        <h2 class="section-title">Welcome</h2>
        <blockquote class="post">
          ${(SITE.bio || []).map((p) => `<p>${esc(p)}</p>`).join("")}
          <footer>Anthems of the World · <a href="${esc(SITE.facebookUrl)}" target="_blank" rel="noopener">View on Facebook ↗</a></footer>
        </blockquote>
      </section>
      <section class="wrap">
        <div class="stats">
          <div class="stat"><b>${ANTHEMS.length}</b><span>Anthems</span></div>
          <div class="stat"><b>${modern}</b><span>Modern nations</span></div>
          <div class="stat"><b>${hist}</b><span>Historical &amp; royal</span></div>
          ${cultural ? `<div class="stat"><b>${cultural}</b><span>Cultural &amp; special</span></div>` : ""}
          <div class="stat"><b>${continents}</b><span>Continents</span></div>
        </div>
        ${POSTS.journey ? `<div class="center"><a class="btn btn-ghost" href="#/journey">Our journey: 14 categories</a></div>` : ""}
      </section>
      <section class="wrap">
        <h2 class="section-title">Latest anthems</h2>
        <p class="section-sub">One reel for every anthem — flag, title, lyrics and history.</p>
        <div class="grid">${latest.map(card).join("")}</div>
        <div class="center"><a class="btn btn-ghost" href="#/anthems">See all ${ANTHEMS.length} anthems</a> <a class="btn btn-ghost" href="#/map">Open the world map</a></div>
      </section>`;
    bindMotto(app.querySelector(".motto-btn"));
  }

  // Spoken motto: plays only when asked (browsers block sound on page load), stops on a second press or on leaving the page.
  let mottoAudio = null;
  function stopMotto() { if (mottoAudio) { mottoAudio.pause(); mottoAudio = null; } }
  function bindMotto(btn) {
    const show = (on) => { btn.innerHTML = `${on ? ICONS.stop : ICONS.sound} Our Motto`; btn.setAttribute("aria-label", on ? "Stop our motto" : "Listen to our motto"); };
    show(false);
    btn.addEventListener("click", () => {
      if (mottoAudio) { stopMotto(); show(false); return; }
      const audio = mottoAudio = new Audio("assets/audio/our-motto.mp3");
      const done = () => { if (mottoAudio === audio) { mottoAudio = null; show(false); } };
      audio.addEventListener("ended", done);
      show(true);
      audio.play().catch(done);
    });
  }

  // ---------- catalogue ----------
  function renderList(params) {
    setActiveNav("anthems");
    const state = { cat: params.get("cat") || "", cont: params.get("cont") || "", q: params.get("q") || "", theme: params.get("theme") || "" };
    app.innerHTML = `
      <section class="wrap">
        <h1 class="section-title">The anthems</h1>
        <p class="section-sub">National, royal and imperial anthems of modern and historical nations.</p>
        <div class="filters" role="search">
          <button class="chip" data-cat="">All</button>
          ${Object.entries(CATEGORIES).map(([k, v]) => `<button class="chip" data-cat="${k}">${v}</button>`).join("")}
          <select id="cont" aria-label="Continent"><option value="">All continents</option>${CONTINENTS.map((c) => `<option>${c}</option>`).join("")}</select>
          <input id="q" type="search" placeholder="Search country, title, composer…" aria-label="Search">
        </div>
        <p class="count" id="count"></p>
        <p class="count" id="theme-note"></p>
        <div class="grid" id="grid"></div>
      </section>`;
    const grid = app.querySelector("#grid");
    const count = app.querySelector("#count");
    const cont = app.querySelector("#cont");
    const q = app.querySelector("#q");
    cont.value = state.cont;
    q.value = state.q;

    function update(pushUrl) {
      app.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === state.cat && !(state.theme && !state.cat))));
      const needle = normalize(state.q);
      const list = ANTHEMS.filter((a) =>
        (!state.cat || a.category === state.cat) &&
        (!state.cont || (a.continents || []).includes(state.cont)) &&
        (!state.theme || themesOf(a).includes(state.theme)) &&
        (!needle || normalize([a.country, a.nativeName, a.titleEn, a.titleOriginal, a.composer, a.lyricist, a.languages].join(" ")).includes(needle))
      ).sort(byEpisode);
      grid.innerHTML = list.length ? list.map(card).join("") : `<p class="empty">No anthem matches these filters yet.</p>`;
      count.textContent = `${list.length} of ${ANTHEMS.length} anthems`;
      app.querySelector("#theme-note").innerHTML = state.theme
        ? `Category ${esc(state.theme)} · ${esc(themeName(state.theme))} — <a href="#" id="clear-theme">show all categories</a>` : "";
      app.querySelector("#clear-theme")?.addEventListener("click", (e) => { e.preventDefault(); state.theme = ""; update(true); });
      if (pushUrl) {
        const p = new URLSearchParams();
        if (state.cat) p.set("cat", state.cat);
        if (state.cont) p.set("cont", state.cont);
        if (state.q) p.set("q", state.q);
        if (state.theme) p.set("theme", state.theme);
        const h = "#/anthems" + (p.toString() ? "?" + p : "");
        history.replaceState(null, "", h);
      }
    }
    app.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => { state.cat = b.dataset.cat; state.theme = ""; update(true); }));
    cont.addEventListener("change", () => { state.cont = cont.value; update(true); });
    q.addEventListener("input", () => { state.q = q.value.trim(); update(true); });
    update(false);
  }

  // ---------- anthem page ----------
  function reelEmbed(a) {
    // "cover": Facebook does not let this reel play inside other sites, so show its cover, linked to Facebook.
    // Remove the field from data/anthems.json to go back to the normal player.
    if (a.reel && a.cover) {
      return `<a class="reel-cover" href="${esc(a.reel)}" target="_blank" rel="noopener" aria-label="Play the ${esc(a.country)} reel on Facebook">
          <img src="${esc(a.cover)}" width="810" height="1440" alt="Cover of the ${esc(a.country)} reel">
          <span class="play">${ICONS.play}</span>
        </a>
        <a class="reel-link" href="${esc(a.reel)}" target="_blank" rel="noopener">Watch on Facebook ↗</a>`;
    }
    if (a.reel) {
      const src = "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(a.reel) + "&show_text=false&width=380";
      return `<iframe class="reel-frame" src="${esc(src)}" title="Reel: ${esc(a.country)}" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>
        <a class="reel-link" href="${esc(a.reel)}" target="_blank" rel="noopener">Watch on Facebook ↗</a>`;
    }
    return `<div class="card reel-placeholder" style="--c1:${esc(a.colors?.[0] || "")};--c2:${esc(a.colors?.[1] || "")}">
        <div class="kicker">ANTHEMS OF THE WORLD</div>
        <div class="country">${esc(titleOf(a))}</div>
        ${flagTag(a, "flag", false)}
        <div class="note">The reel will appear here soon.</div>
        <div class="foot">Anthems of the World</div>
      </div>
      ${SITE.facebookUrl ? `<a class="reel-link" href="${esc(SITE.facebookUrl)}" target="_blank" rel="noopener">See all reels on Facebook ↗</a>` : ""}`;
  }

  function lyricsHTML(a) {
    const stanzas = Array.isArray(a.lyrics) ? a.lyrics : [];
    if (!stanzas.length) return `<p class="soon">Lyrics and English translation coming soon.</p>`;
    return `<div class="lyrics">${stanzas.map((st) =>
      st.map(([o, t]) => `<div class="or" dir="auto">${esc(o)}</div><div class="tr">${esc(t)}</div>`).join("")
    ).join('<div class="stanza-gap"></div>')}</div>`;
  }

  function renderAnthem(slug) {
    setActiveNav("anthems");
    const a = ANTHEMS.find((x) => x.slug === slug);
    if (!a) {
      app.innerHTML = `<section class="wrap"><p class="empty">Anthem not found. <a href="#/anthems">Back to all anthems</a></p></section>`;
      return;
    }
    document.title = `${titleOf(a)} — ${a.titleEn} · Anthems of the World`;
    const facts = [
      ["Composer", a.composer], ["Lyrics", a.lyricist], ["In use", a.dates], ["Language", a.languages],
    ].filter(([, v]) => v);
    const related = ANTHEMS.filter((x) => x.slug !== a.slug && (x.continents || []).some((c) => (a.continents || []).includes(c)))
      .sort(newestFirst).slice(0, 4);
    app.innerHTML = `
      <section class="wrap">
        <a class="back" href="#/anthems">← All anthems</a>
        <div class="anthem">
          <div class="reel-box">${reelEmbed(a)}</div>
          <article>
            <h1>${esc(titleOf(a))}</h1>
            ${a.cardTitle ? `<div class="native">${esc(a.country)}</div>` : a.nativeName && a.nativeName !== a.country ? `<div class="native" dir="auto">${esc(a.nativeName)}</div>` : ""}
            <div class="titles">
              ${a.titleOriginal && a.titleOriginal !== a.titleEn ? `<div class="o" dir="auto">${esc(a.titleOriginal)}</div>` : ""}
              <div class="e">${esc(a.titleEn)}</div>
              <div class="badges">
                ${a.episode ? `<span class="badge">Episode ${Number(a.episode)}</span>` : ""}
                ${themesOf(a).filter(themeName).length ? themesOf(a).filter(themeName).map((t) => `<a class="badge" href="#/anthems?theme=${esc(t)}">${esc(t)} · ${esc(themeName(t))}</a>`).join("") : `<span class="badge">${esc(CATEGORIES[a.category] || "")}</span>`}
                ${(a.continents || []).map((c) => `<span class="badge">${esc(c)}</span>`).join("")}
              </div>
            </div>
            ${facts.length ? `<dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd dir="auto">${esc(v)}</dd>`).join("")}</dl>` : ""}
            <h2>The story</h2>
            ${a.history ? a.history.split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join("") : `<p class="soon">The history of this anthem is coming soon.</p>`}
            ${Object.entries(SERIES).map(([key, sr]) => sr.items.slice().sort(sr.sort).filter((d) => seriesAnthem(d) === a).map((d) => `<a class="dyk-link" href="#/${key}/${esc(d.id)}"><span>${esc(sr.kicker)}</span> ${esc(d.title || "A short fact about this anthem")} →</a>`).join("")).join("")}
            <h2>Lyrics &amp; translation</h2>
            ${lyricsHTML(a)}
            <div class="btns" style="justify-content:flex-start;margin-top:2rem">${socialButtons()}</div>
          </article>
        </div>
        ${related.length ? `<div class="more"><h2 class="section-title">More from ${esc((a.continents || [])[0] || "the world")}</h2><div class="grid">${related.map(card).join("")}</div></div>` : ""}
      </section>`;
  }

  // ---------- journey (long Facebook post of 6 Dec 2026) ----------
  function renderJourney() {
    setActiveNav("journey");
    const j = POSTS.journey;
    if (!j) { renderHome(); return; }
    const counts = {};
    ANTHEMS.forEach((a) => themesOf(a).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    app.innerHTML = `
      <section class="wrap journey">
        <h1 class="section-title">${esc(j.title)}</h1>
        <p class="section-sub">From our Facebook page · ${fmtDate(j.date)} · <a href="${esc(j.url)}" target="_blank" rel="noopener">View the post ↗</a></p>
        <div class="prose">${j.before.map((p, i) => `<p${i === 0 ? ' class="lead"' : ""}>${esc(p)}</p>`).join("")}</div>
        <div class="themes">
          ${j.categories.map((c) => {
            const n = counts[c.code] || 0;
            return `<${n ? `a href="#/anthems?theme=${esc(c.code)}"` : "div"} class="theme${n ? " has" : ""}">
              <span class="num">${esc(c.code)}</span>
              <h3>${esc(c.name)}</h3>
              <p>${esc(c.text)}</p>
              <span class="status">${n ? `${n} anthem${n > 1 ? "s" : ""} — explore →` : "Coming soon"}</span>
            </${n ? "a" : "div"}>`;
          }).join("")}
        </div>
        <div class="prose">${j.after.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        <p class="sign">ANTHEMS OF THE WORLD<br><span>Every Nation Has a Voice. Every Anthem Tells a Story.</span></p>
        <div class="btns">${socialButtons()}</div>
      </section>`;
  }

  // ---------- did you know ----------
  function renderSeries(key, id) {
    const sr = SERIES[key];
    setActiveNav(sr.nav);
    document.title = `${sr.title} · Anthems of the World`;
    const items = sr.items.slice().sort(sr.sort);
    app.innerHTML = `
      <section class="wrap dyk">
        <h1 class="section-title">${esc(sr.title)}</h1>
        <p class="section-sub">${esc(sr.sub)}</p>
        ${items.length ? `<div class="dyk-grid" data-series="${key}">${items.map((d) => `
          <a class="dyk-tile" href="#/${key}/${esc(d.id)}" aria-label="${esc(d.country)}: ${esc(d.title || sr.title)}">
            <img src="assets/${sr.dir}/${esc(d.image)}" alt="${esc(d.alt || d.country)}" loading="lazy">
          </a>`).join("")}</div>` : `<p class="empty">The first posts are coming soon.</p>`}
      </section>`;
    const d = id && sr.items.find((x) => x.id === id);
    if (d) openSeries(key, d);
  }

  let seriesCleanup = null;
  function closeSeries() { if (seriesCleanup) { seriesCleanup(); seriesCleanup = null; } }

  function openSeries(key, d) {
    closeSeries();
    const sr = SERIES[key];
    const a = seriesAnthem(d);
    const box = document.createElement("div");
    box.className = "dyk-view";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", `${sr.title} ${d.country}`);
    box.innerHTML = `
      <div class="dyk-panel">
        <button class="dyk-close" aria-label="Close">×</button>
        <img src="assets/${sr.dir}/${esc(d.image)}" alt="${esc(d.alt || d.country)}">
        <div class="dyk-text">
          <div class="kicker">${esc(sr.kicker)}</div>
          <h2>${esc(d.country)}${d.countryLocal ? ` <small>${esc(d.countryLocal)}</small>` : ""}</h2>
          ${(d.text || "").split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("")}
          ${d.source ? `<p class="src">Source: <a href="${esc(d.source)}" target="_blank" rel="noopener">${esc(d.sourceName || new URL(d.source).hostname)}</a></p>` : ""}
          <div class="links">
            ${a ? `<a class="btn btn-gold" href="#/anthem/${esc(a.slug)}">Listen to the anthem</a>` : ""}
            ${d.fb ? `<a class="btn btn-ghost" href="${esc(d.fb)}" target="_blank" rel="noopener">${esc(d.fb.includes("/reel/") ? sr.fbText : "View on Facebook ↗")}</a>` : ""}
          </div>
        </div>
      </div>`;
    const close = () => { closeSeries(); if (location.hash.startsWith(`#/${key}/`)) history.replaceState(null, "", `#/${key}`); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    box.addEventListener("click", (e) => { if (e.target === box || e.target.closest(".dyk-close")) close(); });
    document.addEventListener("keydown", onKey);
    seriesCleanup = () => { box.remove(); document.removeEventListener("keydown", onKey); };
    document.body.appendChild(box);
    box.querySelector(".dyk-close").focus();
  }

  // ---------- map ----------
  // States too small for the map file: shown as a dot once they have an anthem. id: [name, longitude, latitude]
  const SMALL_STATES = {
    "020": ["Andorra", 1.6, 42.55], "028": ["Antigua and Barbuda", -61.8, 17.1], "048": ["Bahrain", 50.55, 26.05],
    "052": ["Barbados", -59.55, 13.2], "132": ["Cabo Verde", -23.6, 15.1], "174": ["Comoros", 43.35, -11.7],
    "212": ["Dominica", -61.35, 15.4], "296": ["Kiribati", 173, 1.4], "308": ["Grenada", -61.7, 12.1],
    "336": ["Vatican City", 12.45, 41.9], "438": ["Liechtenstein", 9.55, 47.15], "462": ["Maldives", 73.5, 4.2],
    "470": ["Malta", 14.4, 35.9], "480": ["Mauritius", 57.55, -20.3], "492": ["Monaco", 7.4, 43.75],
    "520": ["Naoero (formerly Nauru)", 166.93, -0.53], "583": ["Micronesia", 158.2, 6.9], "584": ["Marshall Islands", 171.2, 7.1],
    "585": ["Palau", 134.6, 7.5], "659": ["Saint Kitts and Nevis", -62.75, 17.3], "662": ["Saint Lucia", -61, 13.9],
    "670": ["Saint Vincent and the Grenadines", -61.2, 13.25], "674": ["San Marino", 12.45, 43.95], "678": ["São Tomé and Príncipe", 6.6, 0.2],
    "690": ["Seychelles", 55.45, -4.65], "702": ["Singapore", 103.8, 1.35], "776": ["Tonga", -175.2, -21.2],
    "798": ["Tuvalu", 179.2, -8.5], "882": ["Samoa", -172.1, -13.75],
  };
  function renderMap() {
    setActiveNav("map");
    app.innerHTML = `
      <section class="wrap">
        <h1 class="section-title">World map</h1>
        <p class="section-sub">Click a country to hear its anthem. Historical states are shown on today's borders.</p>
        <div class="filters">
          <button class="chip" data-mode="all" aria-pressed="true">All anthems</button>
          <button class="chip" data-mode="modern" aria-pressed="false">Modern nations</button>
          <button class="chip" data-mode="past" aria-pressed="false">Historical &amp; royal</button>
        </div>
        <div class="map-box" id="mapbox"><div class="map-error">Loading the map…</div><div class="map-tip" id="tip"></div></div>
        <div class="map-legend"><span><i style="background:var(--gold)"></i>Modern anthem</span><span><i style="background:#b0702e"></i>Historical or royal anthem only</span><span><i style="background:repeating-linear-gradient(45deg,#d4af37 0 3px,#b0702e 3px 6px)"></i>Both</span><span><i style="background:#26365a"></i>Coming later</span></div>
        <div class="map-pick" id="pick"></div>
      </section>`;
    const box = app.querySelector("#mapbox");
    const tip = app.querySelector("#tip");
    const pick = app.querySelector("#pick");
    let mode = "all";

    const load = worldCache ? Promise.resolve(worldCache) : fetch(WORLD_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    load.then((world) => {
      worldCache = world;
      if (!window.d3 || !window.topojson) throw new Error("map libraries not loaded");
      const features = topojson.feature(world, world.objects.countries).features;
      const keyOf = (f) => f.id || (f.properties?.name === "Kosovo" ? "XKX" : "");
      const territory = {};
      ANTHEMS.forEach((a) => (a.map || []).forEach((id) => (territory[id] ||= []).push(a)));

      const W = 960, H = 500;
      const proj = d3.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: "Sphere" });
      const path = d3.geoPath(proj);
      const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", "World map of anthems");
      // Stripes for countries that have both a modern and a historical anthem (e.g. Kazakhstan: own anthem + USSR)
      const pat = svg.append("defs").append("pattern").attr("id", "both-stripes").attr("patternUnits", "userSpaceOnUse")
        .attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)");
      pat.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#d4af37");
      pat.append("rect").attr("width", 3).attr("height", 6).attr("fill", "#b0702e");
      svg.append("path").attr("class", "grat").attr("d", path(d3.geoGraticule10()));
      svg.append("path").attr("class", "sphere").attr("d", path({ type: "Sphere" }));
      const small = Object.entries(SMALL_STATES).filter(([id]) => territory[id] && !features.some((f) => f.id === id))
        .map(([id, [name, lon, lat]]) => ({ id, properties: { name }, at: proj([lon, lat]) }));
      const circles = () => svg.append("g").selectAll("circle").data(small).join("circle").attr("cx", (f) => f.at[0]).attr("cy", (f) => f.at[1]);
      // The wide invisible touch area lies under the countries, so it never takes their clicks
      const halos = circles();
      const lands = svg.append("g").selectAll("path").data(features).join("path").attr("d", path);
      const dots = circles();

      function anthemsFor(f) {
        const list = territory[keyOf(f)] || [];
        if (mode === "modern") return list.filter((a) => a.category === "modern");
        if (mode === "past") return list.filter((a) => a.category !== "modern" && a.category !== "cultural");
        return list;
      }
      function paint() {
        halos.attr("class", (f) => (anthemsFor(f).length ? "halo" : "off"));
        dots.attr("class", (f) => {
          const list = anthemsFor(f);
          if (!list.length) return "off";
          return list.some((a) => a.category === "modern" || a.category === "cultural") ? "dot" : "dot hist";
        });
        lands.attr("class", (f) => {
          const list = anthemsFor(f);
          if (!list.length) return "land";
          const now = list.some((a) => a.category === "modern" || a.category === "cultural");
          const past = list.some((a) => a.category !== "modern" && a.category !== "cultural");
          return now && past ? "land has both" : now ? "land has" : "land has hist";
        });
      }
      paint();

      const place = (ev) => {
        const r = box.getBoundingClientRect();
        tip.style.left = Math.min(ev.clientX - r.left + 12, r.width - 220) + "px";
        tip.style.top = ev.clientY - r.top + 12 + "px";
      };
      d3.selectAll([...halos, ...lands, ...dots])
        .on("mousemove", (ev, f) => {
          const list = anthemsFor(f);
          const name = f.properties?.name || "";
          tip.innerHTML = list.length ? `<b>${esc(name)}</b><br>${list.map((a) => esc(a.country === name ? a.titleEn : `${a.country}: ${a.titleEn}`)).join("<br>")}` : esc(name);
          tip.style.display = name ? "block" : "none";
          place(ev);
        })
        .on("mouseleave", () => { tip.style.display = "none"; })
        .on("click", (ev, f) => {
          const list = anthemsFor(f);
          if (!list.length) return;
          if (list.length === 1) { location.hash = `#/anthem/${list[0].slug}`; return; }
          pick.innerHTML = `<h3>${esc(f.properties?.name || "")}</h3><div class="grid">${list.sort(byEpisode).map(card).join("")}</div>`;
          pick.scrollIntoView({ behavior: "smooth", block: "start" });
        });

      box.querySelector(".map-error")?.remove();
      box.prepend(svg.node());
      app.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => {
        mode = b.dataset.mode;
        app.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        pick.innerHTML = "";
        paint();
      }));
    }).catch((err) => {
      box.innerHTML = `<div class="map-error">The map could not be loaded (${esc(err.message)}). <a href="#/anthems">Browse the list instead</a>.</div>`;
    });
  }

  // ---------- router ----------
  function route() {
    stopMotto();
    closeSeries(); // the viewer sits outside #app, so every page change must remove it
    const raw = location.hash.replace(/^#/, "") || "/";
    const [p, query] = raw.split("?");
    const parts = p.split("/").filter(Boolean);
    document.title = "Anthems of the World";
    if (parts[0] === "anthems") renderList(new URLSearchParams(query || ""));
    else if (parts[0] === "anthem" && parts[1]) renderAnthem(decodeURIComponent(parts[1]));
    else if (parts[0] === "map") renderMap();
    else if (parts[0] === "journey") renderJourney();
    else if (Object.hasOwn(SERIES, parts[0])) {
      const id = parts[1] && decodeURIComponent(parts[1]);
      const d = id && document.querySelector(`.dyk-grid[data-series="${parts[0]}"]`) && SERIES[parts[0]].items.find((x) => x.id === id);
      if (d) { openSeries(parts[0], d); return; } // the grid is already behind the viewer
      renderSeries(parts[0], id);
    }
    else renderHome();
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  Promise.all([
    fetch("data/site.json", { cache: "no-cache" }).then((r) => r.json()),
    fetch("data/anthems.json", { cache: "no-cache" }).then((r) => r.json()),
    fetch("data/posts.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({})),
    fetch("data/didyouknow.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({ posts: [] })),
    fetch("data/nationaldays.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({ posts: [] })),
  ]).then(([site, data, posts, dyk, days]) => {
    SERIES["did-you-know"].items = dyk.posts || [];
    SERIES["national-days"].items = days.posts || [];
    SITE = site;
    POSTS = posts;
    ANTHEMS = data.anthems;
    document.getElementById("footer-social").innerHTML = socialButtons();
    window.addEventListener("hashchange", route);
    route();
  }).catch((err) => {
    app.innerHTML = `<section class="wrap"><p class="empty">Could not load the anthem data (${esc(err.message)}).</p></section>`;
  });
})();
