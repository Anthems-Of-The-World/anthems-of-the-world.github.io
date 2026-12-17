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
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  };

  function socialButtons(cls = "") {
    let html = "";
    if (SITE.facebookUrl) html += `<a class="btn btn-gold ${cls}" href="${esc(SITE.facebookUrl)}" target="_blank" rel="noopener">${ICONS.fb} Follow on Facebook</a>`;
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
      <div class="t-en">${esc(a.titleEn)}</div>
      <div class="foot">${esc(foot)}</div>
    </a>`;
  }

  function setActiveNav(name) {
    document.querySelectorAll("[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === name));
  }

  // ---------- home ----------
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
    <svg class="skyline" viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="#060d20">
        <path d="M0 170V120h40v-8h120v8h20v50z"/>
        <path d="M50 112l60-22 60 22z"/>
        ${Array.from({ length: 8 }, (_, i) => `<rect x="${58 + i * 14}" y="114" width="6" height="40"/>`).join("")}
        <path d="M180 170v-40l14-10 14 10v40zM214 170V96l10-22 10 22v74zM240 170v-50h26v50z"/>
        <path d="M222 74l2-16 2 16z"/>
        <path d="M300 170v-30h500v30z"/>
        <path d="M330 140l40-50 40 50zM420 140l30-30 30 30z"/>
        <path d="M560 170v-60c0-30 40-30 40 0v60zM575 80h10v-20h-10z"/>
        <path d="M640 170v-36h60v36zM650 134l20-30 20 30z"/>
        <path d="M900 170v-40h20v-30h10v-26h8V44l6-24 6 24v30h8v26h10v30h20v40z"/>
        <path d="M1010 170v-30h12v-20h6v-14l5-16 5 16v14h6v20h12v30zM1070 170v-24h10v-14l5-14 5 14v14h10v24z"/>
        <path d="M1110 170v-34h90v34z"/>
      </g>
    </svg>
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
          <div class="btns">${socialButtons()}<a class="btn btn-ghost" href="#/anthems">Explore the anthems</a></div>
        </div>
      </section>
      ${POSTS.intro ? `<section class="wrap welcome">
        <h2 class="section-title">Welcome</h2>
        <blockquote class="post">
          ${POSTS.intro.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}
          <footer>Anthems of the World · ${fmtDate(POSTS.intro.date)} · <a href="${esc(POSTS.intro.url)}" target="_blank" rel="noopener">View on Facebook ↗</a></footer>
        </blockquote>
      </section>` : ""}
      <section class="wrap">
        <p class="about">${esc(SITE.about)}</p>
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
      app.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === state.cat)));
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
    app.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => { state.cat = b.dataset.cat; update(true); }));
    cont.addEventListener("change", () => { state.cont = cont.value; update(true); });
    q.addEventListener("input", () => { state.q = q.value.trim(); update(true); });
    update(false);
  }

  // ---------- anthem page ----------
  function reelEmbed(a) {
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

  // ---------- map ----------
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
      const lands = svg.append("g").selectAll("path").data(features).join("path").attr("d", path);

      function anthemsFor(f) {
        const list = territory[keyOf(f)] || [];
        if (mode === "modern") return list.filter((a) => a.category === "modern");
        if (mode === "past") return list.filter((a) => a.category !== "modern" && a.category !== "cultural");
        return list;
      }
      function paint() {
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
      lands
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
    const raw = location.hash.replace(/^#/, "") || "/";
    const [p, query] = raw.split("?");
    const parts = p.split("/").filter(Boolean);
    document.title = "Anthems of the World";
    if (parts[0] === "anthems") renderList(new URLSearchParams(query || ""));
    else if (parts[0] === "anthem" && parts[1]) renderAnthem(decodeURIComponent(parts[1]));
    else if (parts[0] === "map") renderMap();
    else if (parts[0] === "journey") renderJourney();
    else renderHome();
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  Promise.all([
    fetch("data/site.json", { cache: "no-cache" }).then((r) => r.json()),
    fetch("data/anthems.json", { cache: "no-cache" }).then((r) => r.json()),
    fetch("data/posts.json", { cache: "no-cache" }).then((r) => r.json()).catch(() => ({})),
  ]).then(([site, data, posts]) => {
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
