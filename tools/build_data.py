"""Build data/anthems.json from a CSV export of the Master Register.

Usage:  python tools/build_data.py private/master-register-YYYY-MM-DD.csv

Only public fields go into the JSON (no audio sources, rights notes or Drive links).
Fields edited by hand in data/anthems.json (reel, history, lyrics, verify, ...) are kept
when the script runs again: rows are matched by "slug".
"""
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "anthems.json"

# Per episode: slug, flag, map territories (ISO 3166 numeric, as in world-atlas), continents,
# category, card colours. flag: "cdn:xx" = flagcdn.com image, "local:name" = assets/flags/name.svg
META = {
    "001": dict(slug="greece", flag="cdn:gr", map=["300"], continents=["Europe"], colors=["#0d5eaf", "#06305c"]),
    "002": dict(slug="soviet-union-1944", flag="local:ussr",
                map=["643", "804", "112", "498", "233", "428", "440", "268", "051", "031", "398", "860", "795", "417", "762"],
                continents=["Europe", "Asia"], colors=["#b3121a", "#4a0608"]),
    "003": dict(slug="new-zealand", flag="cdn:nz", map=["554"], continents=["Oceania"], colors=["#1a3a7a", "#0a1838"]),
    "004": dict(slug="mongolia", flag="cdn:mn", map=["496"], continents=["Asia"], colors=["#c4272f", "#0f3a7d"]),
    "005": dict(slug="thailand", flag="cdn:th", map=["764"], continents=["Asia"], colors=["#2d2a4a", "#a51931"]),
    "006": dict(slug="united-states", flag="cdn:us", map=["840"], continents=["North America"], colors=["#3c3b6e", "#14132e"]),
    "007": dict(slug="japan", flag="cdn:jp", map=["392"], continents=["Asia"], colors=["#26324a", "#bc002d"]),
    "008": dict(slug="czechoslovakia", flag="cdn:cz", map=["203", "703"], continents=["Europe"], colors=["#11457e", "#0a2440"]),
    "009": dict(slug="austria-hungary", flag="local:austria-hungary",
                map=["040", "348", "203", "703", "705", "191", "070"], continents=["Europe"], theme="03", colors=["#5b4a1e", "#1e1a10"]),
    "010": dict(slug="israel", flag="cdn:il", map=["376"], continents=["Asia"], colors=["#0038b8", "#0a1f52"]),
    "011": dict(slug="brazil", flag="cdn:br", map=["076"], continents=["South America"], colors=["#009c3b", "#002776"]),
    "012": dict(slug="india", flag="cdn:in", map=["356"], continents=["Asia"], colors=["#c96a10", "#0b5a2c"]),
    "013": dict(slug="nigeria", flag="cdn:ng", map=["566"], continents=["Africa"], colors=["#008751", "#03301c"]),
    "014": dict(slug="haiti", flag="cdn:ht", map=["332"], continents=["North America"], colors=["#00209f", "#7a0a1e"]),
    "015": dict(slug="peru", flag="cdn:pe", map=["604"], continents=["South America"], colors=["#b3121f", "#3d0a0f"]),
    "016": dict(slug="iran", flag="cdn:ir", map=["364"], continents=["Asia"], colors=["#239f40", "#8a1a1a"]),
    "017": dict(slug="yugoslavia", flag="local:yugoslavia",
                map=["705", "191", "070", "688", "499", "807", "XKX"], continents=["Europe"], colors=["#1c3f94", "#0c1d45"]),
    "018": dict(slug="china", flag="cdn:cn", map=["156"], continents=["Asia"], colors=["#de2910", "#5c0f06"]),
    "019": dict(slug="kazakhstan", flag="cdn:kz", map=["398"], continents=["Asia"], colors=["#00a3c4", "#0b3a4a"]),
    "020": dict(slug="bangladesh", flag="cdn:bd", map=["050"], continents=["Asia"], colors=["#006a4e", "#5a0d16"]),
    "021": dict(slug="zadok-the-priest", flag="img:zadok-the-priest-cover.webp", cardSub="Inspiration for the Champions League anthem", imageAlt="Episode 021 cover: Zadok the Priest, from royal coronations to football glory", map=["826"], continents=["Europe"],
                category="royal", colors=["#5a1a6e", "#1c0b26"]),
    "022": dict(slug="sweden", flag="cdn:se", map=["752"], continents=["Europe"], colors=["#006aa7", "#04304c"]),
    "023": dict(slug="german-empire", flag="local:german-empire", map=["276"], continents=["Europe"], theme="03",
                colors=["#3a3a3a", "#5c0a0a"]),
    "024": dict(slug="australia", flag="cdn:au", map=["036"], continents=["Oceania"], colors=["#012169", "#0a1238"]),
    "026": dict(slug="tunisia", flag="cdn:tn", map=["788"], continents=["Africa"], colors=["#c8102e", "#4a0610"]),
    "025": dict(slug="ukraine", flag="cdn:ua", map=["804"], continents=["Europe"], colors=["#0057b7", "#6b5600"]),
    # The 1942/1943 date of the decree differs between Mexican government sources (INAH/AGN: 1942, SEGOB: 1943)
    "038": dict(slug="mexico", flag="cdn:mx", map=["484"], continents=["North America"], colors=["#006847", "#7a0f1c"],
                override=dict(languages="Spanish", dates="Competition 1853; first performed 15 September 1854; official version 1942–43")),
    "037": dict(slug="argentina", flag="cdn:ar", map=["032"], continents=["South America"], colors=["#4f8fc4", "#12305a"],
                override=dict(languages="Spanish")),
    "036": dict(slug="naoero", flag="cdn:nr", map=["520"], continents=["Oceania"], colors=["#002b7f", "#0b1f4d"], cardTitle="Naoero",
                override=dict(languages="Nauruan (Naoero)", dates="Adopted 1968; words revised by law 12 May 2026", lyricist="Margaret Hendrie (original words); revised by law 2026")),
    "035": dict(slug="portugal", flag="cdn:pt", map=["620"], continents=["Europe"], colors=["#046a38", "#7a0f16"],
                override=dict(languages="Portuguese", dates="Written 1890; adopted 19 June 1911; official version approved 4 September 1957")),
    "034": dict(slug="adeste-fideles", flag="img:adeste-fideles-nativity.webp", map=[], continents=[], category="cultural", theme="13",
                cardTitle="Adeste Fideles", imageAlt="Christmas Nativity (AI-generated illustration)", colors=["#3a2a14", "#0c0d0f"],
                override=dict(languages="Latin original; instrumental performance", dates="18th century; early manuscript 1750; English translation 1841, familiar form 1852",
                              composer="Traditionally attributed to John Francis Wade", lyricist="Traditionally attributed to John Francis Wade; English translation by Frederick Oakeley")),
    "033": dict(slug="ethiopia", flag="cdn:et", map=["231"], continents=["Africa"], colors=["#078930", "#0b3d1c"], override=dict(languages="Amharic", dates="Adopted 1992; Constitution Art. 4 (1995); Proclamation 673/2010, 22 May 2010")),
    "032": dict(slug="paraguay", flag="cdn:py", map=["600"], continents=["South America"], colors=["#d52b1e", "#0038a8"], override=dict(languages="Spanish")),
    "031": dict(slug="finland", flag="cdn:fi", map=["246"], continents=["Europe"], colors=["#003580", "#0b1f4d"], override=dict(languages="Finnish (Swedish original)")),
    "030": dict(slug="liberia", flag="cdn:lr", override=dict(languages="English"), map=["430"], continents=["Africa"], colors=["#002868", "#6a0a1e"]),
    "029": dict(slug="uruguay", flag="cdn:uy", override=dict(composer="Francisco José Debali (with Fernando Quijano)"), map=["858"], continents=["South America"], colors=["#0038a8", "#0a1a40"]),
    "028": dict(slug="silent-night", flag="img:silent-night-truce-1914.webp", map=["040"], continents=["Europe"], category="cultural", theme="13",
                cardTitle="Stille Nacht", imageAlt="Christmas Truce 1914 (Frederic Villiers, Illustrated London News, 1915)",
                colors=["#34363b", "#0c0d0f"]),
    "027": dict(slug="angola", flag="cdn:ao", map=["024"], continents=["Africa"], colors=["#cc092f", "#1a1a1a"]),
}

# Anthems on the Facebook page that are not (yet) in the Master Register.
EXTRA = []

HAND_FIELDS = ("reel", "cover", "history", "lyrics", "verify", "notes", "alsoThemes")


def clean_lang(s):
    return re.sub(r"\s*/\s*English translation", "", s).strip()


def main(csv_path):
    rows = list(csv.reader(open(csv_path, encoding="utf-8")))
    head = rows[0]
    idx = {name: i for i, name in enumerate(head)}

    old = {}
    if OUT.exists():
        for a in json.loads(OUT.read_text(encoding="utf-8"))["anthems"]:
            old[a["slug"]] = a

    out = []
    for r in rows[1:]:
        ep = r[idx["Episode"]].strip()
        if not ep.isdigit():
            continue  # backlog / research rows are not published
        if ep not in META:
            print(f"WARNING: episode {ep} ({r[idx['Country / Entity']]}) has no META entry; skipped")
            continue
        m = dict(META[ep])
        override = m.pop("override", {})  # public wording where the register has working notes
        era = r[idx["Era"]].strip()
        category = m.pop("category", None) or ("modern" if era.startswith("Current") else "historical")
        # theme = number of the 14 thematic categories (Facebook post of 6 Dec 2026 / register CAT-xx)
        theme = m.pop("theme", None) or {"modern": "01", "royal": "08"}.get(category, "02")
        entry = dict(
            slug=m.pop("slug"),
            episode=ep,
            country=r[idx["Country / Entity"]].strip(),
            nativeName=r[idx["Native name"]].strip(),
            category=category,
            theme=theme,
            titleEn=r[idx["Anthem title"]].strip(),
            titleOriginal=r[idx["Original title"]].strip(),
            dates=r[idx["Version / dates"]].strip(),
            languages=clean_lang(r[idx["Languages"]]),
            composer=r[idx["Composer"]].strip(),
            lyricist=r[idx["Lyrics"]].strip(),
            **m,
        )
        entry.update(override)
        out.append(entry)
    out.sort(key=lambda a: a["episode"])
    out.extend(EXTRA)

    for a in out:
        prev = old.get(a["slug"], {})
        for f in HAND_FIELDS:
            if prev.get(f):
                a[f] = prev[f]
        a.setdefault("reel", "")
        a.setdefault("history", "")
        a.setdefault("lyrics", [])

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({"anthems": out}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(out)} anthems to {OUT}")


if __name__ == "__main__":
    main(sys.argv[1])
