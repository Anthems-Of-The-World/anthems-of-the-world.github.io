# Anthems of the World — website

Static site (HTML/CSS/JS, no build step) for the Facebook page **Anthems of the World**,
published on GitHub Pages at https://anthemsoftheworld.com/ (domain bought 19/12/2026 at Cloudflare Registrar, expires 19/12/2028; DNS at Cloudflare, records "DNS only"; the old address https://anthems-of-the-world.github.io/ redirects there) (repo `Anthems-Of-The-World/anthems-of-the-world.github.io`).
Language of the site: English. To update: edit, commit, push — the site refreshes in 1–2 minutes.

## Structure
- `index.html`, `css/style.css`, `js/app.js` — the site (hash routes: `#/`, `#/anthems`, `#/anthem/<slug>`, `#/map`).
- `data/anthems.json` — one entry per anthem. **This is the only file to edit when adding an anthem.**
- `data/site.json` — page name, tagline, Facebook and Messenger links.
- `data/posts.json` — two Facebook text posts shown on the site: the welcome post (home) and the
  "Musical Journey" post with the 14 categories (`#/journey`). Each anthem has a `theme` (01–14).
- `assets/flags/` — simplified flags of historical states (modern flags come from flagcdn.com).
- `tools/build_data.py` — rebuilds `anthems.json` from a CSV export of the Master Register
  (keeps hand-edited fields: `reel`, `history`, `lyrics`, `verify`). The CSV stays in `private/` (not committed).

## Adding a reel / anthem
In `data/anthems.json`, set `"reel"` to the Facebook reel link (e.g. `https://www.facebook.com/reel/1234567890`).
The anthem page then embeds it. `lyrics` is a list of stanzas; each stanza is a list of `["original", "translation"]`.

## Run locally
`python -m http.server 8765` in this folder, then open http://localhost:8765.

## Open points (to check — nothing here was invented)
- History texts and lyrics/translations: empty; to be filled only from verified sources
  (official or own translations, because some modern translations are copyrighted).
- Historical flags (USSR, Austria-Hungary, German Empire, Yugoslavia) are simplified drawings.
- Map: historical states are drawn on today's borders (approximation); Austria-Hungary covers AT, HU, CZ, SK, SI, HR, BA only.
- Banner/logo are drawn in CSS/SVG; the original Facebook banner and logo files could replace them.
