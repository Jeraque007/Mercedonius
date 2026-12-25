"""
Build printable Mercedonius calendar pages (A4 landscape) as HTML, then PDF.

    npx tsx scripts/export-calendar-year.ts 2780 print/output/auc2780.json
    python print/build_calendar.py print/output/auc2780.json print/output/sample.html --months 1,5 --cover

Then print the HTML to PDF with Chrome (see print/README.md).

All dates, moon phases, seasons and eclipses come from the JSON export,
which comes from the app's engine. Times are UTC.
"""

import argparse
import html
import json
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "public" / "months"

MONTH_ART = {
    0: "00-Mercedonius.jpg", 1: "01-Martius.jpg", 2: "02-Aprilis.jpg", 3: "03-Maius.jpg",
    4: "04-Iunius.jpg", 5: "05-Quintilis.jpg", 6: "06-Sextilis.jpg", 7: "07-September.jpg",
    8: "08-October.jpg", 9: "09-November.jpg", 10: "10-December.jpg", 11: "11-Ianuarius.jpg",
    12: "12-Februarius.jpg", 13: "13-Intercalaris.jpg",
}
ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"]
PLANET_GLYPH = {"Saturn": "♄", "Sun": "☉", "Moon": "☽", "Mars": "♂", "Mercury": "☿", "Jupiter": "♃", "Venus": "♀"}
ZODIAC_GLYPH = {
    "Aries": "♈", "Taurus": "♉", "Gemini": "♊", "Cancer": "♋", "Leo": "♌", "Virgo": "♍",
    "Libra": "♎", "Scorpio": "♏", "Sagittarius": "♐", "Capricorn": "♑", "Aquarius": "♒", "Pisces": "♓",
}
TEXT = "\ufe0e"  # ask for the plain (non-emoji) form of a symbol
MONTH_ABBR = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
MONTH_FULL = ["", "January", "February", "March", "April", "May", "June", "July", "August",
              "September", "October", "November", "December"]
MONTH_SEASON_NOTE = {
    1: "The year opens at the March equinox: the first day of Martius is the UTC day on which the Sun crosses the equator northward.",
}


PLACE_WORDS = [
    ("N. & C. America", "North & Central America"), ("C. & S. America", "Central & South America"),
    ("N. America", "North America"), ("S. America", "South America"), ("C. America", "Central America"),
    ("E. Indies", "East Indies"), ("Mid East", "Middle East"), ("N. Z.", "New Zealand"), ("N.Z.", "New Zealand"),
    ("Indian Oc.", "Indian Ocean"), ("Dom. Rep.", "Dominican Republic"), ("S. Africa", "South Africa"),
    ("n. China", "northern China"), ("s. India", "southern India"),
]
DIRECTIONS = {"n": "northern", "s": "southern", "e": "eastern", "w": "western", "c": "central",
              "ne": "north-eastern", "nw": "north-western", "se": "south-eastern", "sw": "south-western"}


def plain_places(text: str) -> str:
    """NASA's compact region text in plain words: 'w & s Asia' -> 'western & southern Asia'."""
    import re
    for short, full in PLACE_WORDS:
        text = text.replace(short, full)
    return re.sub(r"\b(ne|nw|se|sw|n|s|e|w|c)\b(?=\s+(?:&|[A-Z]))", lambda m: DIRECTIONS[m.group(1)], text)


RULED = '<div class="ln"></div>' * 24  # ruled writing lines; the box clips what does not fit


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def glyph(ch: str) -> str:
    return f'<span class="sym">{ch}{TEXT}</span>'


def parse_iso(s: str) -> date:
    return date.fromisoformat(s[:10])


def utc_time(instant: str) -> str:
    return datetime.fromisoformat(instant.replace("Z", "+00:00")).strftime("%H:%M")


def moon_svg(name: str, size: float = 4.2) -> str:
    """A small moon disc, lit as seen from the northern hemisphere."""
    r = 10
    lit, dark, edge = "#fbf3dc", "#1b2547", "#b8860b"
    if name == "New Moon":
        body = f'<circle r="{r}" fill="{dark}" stroke="{edge}" stroke-width="1.3"/>'
    elif name == "Full Moon":
        body = f'<circle r="{r}" fill="{lit}" stroke="{edge}" stroke-width="1.3"/>'
    else:
        right = name == "First Quarter"
        sweep = 1 if right else 0
        body = (
            f'<circle r="{r}" fill="{dark}"/>'
            f'<path d="M0 -{r} A{r} {r} 0 0 {sweep} 0 {r} Z" fill="{lit}"/>'
            f'<circle r="{r}" fill="none" stroke="{edge}" stroke-width="1.3"/>'
        )
    return f'<svg class="moon" viewBox="-11 -11 22 22" style="width:{size}mm;height:{size}mm">{body}</svg>'


def month_days(data, month):
    return [d for d in data["days"] if d["month"] == month]


def sign_changes(data):
    """Map gregorian ISO date -> sign the Sun enters that UTC day."""
    out, prev = {}, None
    for d in data["days"]:
        name = d["sunSign"]["name"]
        if prev is not None and name != prev:
            out[d["gregorian"]] = name
        prev = name
    return out


def day_cell(d, ingress, is_first_cell):
    g = parse_iso(d["gregorian"])
    greg = f'{g.day} {MONTH_ABBR[g.month]}' if (g.day == 1 or is_first_cell) else str(g.day)
    greg_cls = "greg month-start" if g.day == 1 else "greg"
    items = []
    if d["month"] == 1 and d["day"] == 1:
        items.append(f'<div class="ev ev-year">New Year · AUC {d["aucYear"]}</div>')
    for e in d["events"]:
        t = utc_time(e["instant"])
        if e["kind"] == "moon":
            items.append(f'<div class="ev ev-moon">{moon_svg(e["name"])}<span>{esc(e["name"])} <b>{t}</b></span></div>')
        elif e["kind"] == "season":
            items.append(f'<div class="ev ev-season">{esc(e["name"])} <b>{t}</b></div>')
        elif e["kind"] == "eclipse":
            items.append(f'<div class="ev ev-eclipse">{esc(e["name"])} <b>{t}</b></div>')
    if d["gregorian"] in ingress:
        sign = ingress[d["gregorian"]]
        items.append(f'<div class="ev ev-sign">{glyph("☉")} enters {esc(sign)} {glyph(ZODIAC_GLYPH[sign])}</div>')
    has_eclipse = any(e["kind"] == "eclipse" for e in d["events"])
    cls = "cell" + (" cell-eclipse" if has_eclipse else "") + (" cell-newyear" if d["month"] == 1 and d["day"] == 1 else "")
    return f"""
      <div class="{cls}">
        <div class="cell-top"><span class="mday">{d["day"]}</span><span class="{greg_cls}">{greg}</span></div>
        <div class="cell-events">{''.join(items)}</div>
        <div class="cell-foot">{glyph(PLANET_GLYPH[d["planet"]])}</div>
      </div>"""


def side_panel(data, month, days):
    first, last = parse_iso(days[0]["gregorian"]), parse_iso(days[-1]["gregorian"])
    if first.year == last.year:
        span = f"{first.day} {MONTH_FULL[first.month]} – {last.day} {MONTH_FULL[last.month]} {last.year}"
    else:
        span = f"{first.day} {MONTH_FULL[first.month]} {first.year} – {last.day} {MONTH_FULL[last.month]} {last.year}"
    signs = []
    for d in days:
        n = d["sunSign"]["name"]
        if not signs or signs[-1] != n:
            signs.append(n)
    sign_line = " → ".join(f'{glyph(ZODIAC_GLYPH[s])} {s}' for s in signs)

    moon_rows, sky_rows = [], []
    for d in days:
        g = parse_iso(d["gregorian"])
        when = f'{d["monthName"]} {d["day"]} · {g.day} {MONTH_ABBR[g.month]}'
        for e in d["events"]:
            t = utc_time(e["instant"])
            if e["kind"] == "moon":
                moon_rows.append(f'<tr><td>{moon_svg(e["name"], 3.4)}</td><td>{esc(e["name"])}</td><td>{when}</td><td class="t">{t}</td></tr>')
            elif e["kind"] == "season":
                sky_rows.append(f'<div class="sky"><b>{esc(e["name"])}</b> — {when}, {t} UTC</div>')
            else:
                vis = plain_places(e.get("visibility", ""))
                path = ""
                if "[" in vis:
                    vis, path = vis.split("[", 1)
                    path = path.rstrip("]")
                sky_rows.append(
                    f'<div class="sky sky-eclipse"><b>{esc(e["name"])}</b> — {when}, {t} UTC'
                    f'<br><span>Seen from {esc(vis.strip().rstrip(","))}.'
                    + (f' {esc(path.strip())}.' if path else "") + "</span></div>"
                )
    note = MONTH_SEASON_NOTE.get(month, "")
    return f"""
    <aside class="side">
      <div class="art"><img src="{(ART / MONTH_ART[month]).as_uri()}" alt=""></div>
      <div class="side-body">
        <div class="mensis">Mensis {ROMAN[month]} · AUC {days[0]["aucYear"]}</div>
        <div class="span">{span}</div>
        <div class="signs">Sun: {sign_line}</div>
        <table class="moons">{''.join(moon_rows)}</table>
        {''.join(sky_rows)}
        {f'<p class="note">{esc(note)}</p>' if note else ''}
      </div>
      <div class="notes"><div class="notes-label">Notes</div>{RULED}</div>
    </aside>"""


def month_page(data, month, ingress):
    days = month_days(data, month)
    order = [days[i] for i in range(7)]
    head = "".join(
        f'<div class="wd"><span class="wd-glyph">{glyph(PLANET_GLYPH[d["planet"]])}</span>'
        f'<span class="wd-latin">{esc(d["dies"])}</span><span class="wd-en">{esc(d["weekday"])}</span></div>'
        for d in order
    )
    cells = "".join(day_cell(d, ingress, i == 0) for i, d in enumerate(days))
    name = days[0]["monthName"]
    return f"""
  <section class="page month">
    {side_panel(data, month, days)}
    <main class="grid-wrap">
      <header class="title-row">
        <h1>{esc(name)}</h1>
        <div class="title-meta">Twenty-eight days · four weeks · every month begins on {esc(order[0]["dies"])}</div>
      </header>
      <div class="weekdays">{head}</div>
      <div class="grid">{cells}</div>
      <footer class="foot">Times are UTC. Moon phases, equinoxes and solstices computed by the Mercedonius engine; eclipses from NASA GSFC predictions (F. Espenak). Gregorian dates in the top-right of each day. mercedonius.sae963.com</footer>
    </main>
  </section>"""


WEEKDAY_ORDER = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
DIES = {"Sunday": "Dies Solis", "Monday": "Dies Lunae", "Tuesday": "Dies Martis", "Wednesday": "Dies Mercurii",
        "Thursday": "Dies Iovis", "Friday": "Dies Veneris", "Saturday": "Dies Saturni"}
SPECIAL_TEXT = {
    "Year Day": ("Thirteen months of twenty-eight days make 364 days, one short of the solar year. "
                 "Year Day closes the year and belongs to no month, so the months stay exactly four weeks long."),
    "Leap Day": ("Added only when the next March equinox falls 366 days after this year's began. "
                 "It follows Year Day and, like it, stands outside the months."),
}


def special_page(data, ingress):
    days = [d for d in data["days"] if d["month"] == 0]
    first, last = parse_iso(days[0]["gregorian"]), parse_iso(days[-1]["gregorian"])
    next_start = date.fromordinal(last.toordinal() + 1)
    next_weekday = WEEKDAY_ORDER[(WEEKDAY_ORDER.index(days[-1]["weekday"]) + 1) % 7]
    title = " & ".join(d["specialDay"] for d in days)
    span = (f"{first.day} {MONTH_FULL[first.month]} {first.year}" if first == last
            else f"{first.day} – {last.day} {MONTH_FULL[last.month]} {last.year}")

    cards = []
    for d in days:
        g = parse_iso(d["gregorian"])
        extras = []
        for e in d["events"]:
            t = utc_time(e["instant"])
            if e["kind"] == "moon":
                extras.append(f'<div class="sp-ev">{moon_svg(e["name"], 5)} {esc(e["name"])} <b>{t} UTC</b></div>')
            else:
                extras.append(f'<div class="sp-ev"><b>{esc(e["name"])}</b> {t} UTC</div>')
        if d["gregorian"] in ingress:
            sign = ingress[d["gregorian"]]
            extras.append(f'<div class="sp-ev">{glyph("☉")} enters {esc(sign)} {glyph(ZODIAC_GLYPH[sign])}</div>')
        cards.append(f"""
        <div class="sp-card">
          <div class="sp-glyph">{glyph(PLANET_GLYPH[d["planet"]])}</div>
          <div class="sp-name">{esc(d["specialDay"])}</div>
          <div class="sp-dies">{esc(d["dies"])} · {esc(d["weekday"])}</div>
          <div class="sp-date">{g.day} {MONTH_FULL[g.month]} {g.year}</div>
          <div class="sp-rule"></div>
          <p class="sp-text">{esc(SPECIAL_TEXT[d["specialDay"]])}</p>
          <div class="sp-facts">
            <div><span class="k">Planet</span>{esc(d["planet"])}</div>
            <div><span class="k">Chakra</span>{esc(d["chakraSanskrit"])} · {esc(d["chakraEnglish"])}</div>
            <div><span class="k">Sun</span>{glyph(ZODIAC_GLYPH[d["sunSign"]["name"]])} {esc(d["sunSign"]["name"])}</div>
            <div><span class="k">Moon</span>{esc(d["moonPhase"])} · {d["moonIllumination"]:.0f}% lit</div>
          </div>
          {''.join(extras)}
          <div class="sp-write">{RULED}</div>
        </div>""")

    moon_rows = []
    for d in days:
        for e in d["events"]:
            if e["kind"] == "moon":
                g = parse_iso(d["gregorian"])
                moon_rows.append(f'<tr><td>{moon_svg(e["name"], 3.4)}</td><td>{esc(e["name"])}</td>'
                                 f'<td>{esc(d["specialDay"])} · {g.day} {MONTH_ABBR[g.month]}</td><td class="t">{utc_time(e["instant"])}</td></tr>')
    return f"""
  <section class="page month special">
    <aside class="side">
      <div class="art"><img src="{(ART / MONTH_ART[0]).as_uri()}" alt=""></div>
      <div class="side-body">
        <div class="mensis">Extra menses · AUC {days[0]["aucYear"]}</div>
        <div class="span">{span}</div>
        <div class="signs">Sun: {glyph(ZODIAC_GLYPH[days[0]["sunSign"]["name"]])} {esc(days[0]["sunSign"]["name"])}</div>
        <table class="moons">{''.join(moon_rows)}</table>
        <p class="note">The weekday cycle never pauses: it runs through these days, so each new year's months begin one or two weekdays later than the last.</p>
      </div>
      <div class="notes"><div class="notes-label">Notes</div>{RULED}</div>
    </aside>
    <main class="grid-wrap">
      <header class="title-row">
        <h1>{esc(title)}</h1>
        <div class="title-meta">The days outside the months</div>
      </header>
      <div class="sp-cards">{''.join(cards)}</div>
      <div class="sp-next">
        <div class="sp-next-k">AUC {days[0]["aucYear"] + 1} begins</div>
        <div class="sp-next-v">{next_weekday} {next_start.day} {MONTH_FULL[next_start.month]} {next_start.year} · Martius 1 · {DIES[next_weekday]}</div>
        <div class="sp-next-s">the day of the March equinox · every month of AUC {days[0]["aucYear"] + 1} begins on {DIES[next_weekday]}</div>
      </div>
      <footer class="foot">Times are UTC. Computed by the Mercedonius engine. mercedonius.sae963.com</footer>
    </main>
  </section>"""


def month_list(data):
    rows = []
    for m in range(1, 14):
        d = next(x for x in data["days"] if x["month"] == m and x["day"] == 1)
        g = parse_iso(d["gregorian"])
        rows.append(f'<li><span class="ml-n">{ROMAN[m]}</span><span class="ml-name">{esc(d["monthName"])}</span>'
                    f'<span class="ml-date">from {g.day} {MONTH_ABBR[g.month]} {g.year}</span></li>')
    return f'<ol class="month-list">{"".join(rows)}</ol>'


def cover_page(data):
    first, last = parse_iso(data["firstDay"]), parse_iso(data["lastDay"])
    special = [d for d in data["days"] if d["month"] == 0]
    special_txt = " and ".join(
        f'{d["specialDay"]} ({parse_iso(d["gregorian"]).day} {MONTH_FULL[parse_iso(d["gregorian"]).month]} {parse_iso(d["gregorian"]).year})'
        for d in special
    )
    return f"""
  <section class="page cover">
    <div class="cover-art"><img src="{(ART / MONTH_ART[0]).as_uri()}" alt=""></div>
    <div class="cover-text">
      <div class="cover-kicker">The thirteen-month calendar</div>
      <h1 class="cover-title">Mercedonius</h1>
      <div class="cover-year">AUC {data["aucYear"]}</div>
      <div class="cover-span">{first.day} {MONTH_FULL[first.month]} {first.year} – {last.day} {MONTH_FULL[last.month]} {last.year}</div>
      <div class="cover-rule"></div>
      <p>Thirteen months of twenty-eight days, each exactly four weeks long, so every date falls on the same weekday in every month.
      The year begins at the March equinox. {esc(special_txt)} stand outside the months.</p>
      {month_list(data)}
      <p>Each day carries its classical planet and Latin name, the Moon's principal phases, the Sun's passage through the zodiac, the equinoxes and solstices, and this year's eclipses.</p>
    </div>
  </section>"""


CSS = """
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Cormorant Garamond', Georgia, serif; color: #1c2340; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.sym { font-family: 'Segoe UI Symbol', 'Noto Sans Symbols 2', 'DejaVu Sans', sans-serif; font-style: normal; }
/* Top binding margin: a plain band in the page's own colour for punching
   or wire binding; the design sits in the area below it. */
.page { padding-top: var(--bind); width: 297mm; height: 210mm; overflow: hidden; page-break-after: always; break-after: page; position: relative; }
.page:last-child { page-break-after: auto; break-after: auto; }

/* Month page */
.month { display: grid; grid-template-columns: 86mm 1fr; background: #fbf7ec; }
.side { background: radial-gradient(ellipse at 50% 0%, #1d2c5c 0%, #0d1530 55%, #080d20 100%); color: #e9dcb4; padding: 6mm 7mm 5mm; display: flex; flex-direction: column; gap: 2.6mm; min-height: 0; }
.art { border: 0.6mm solid #c9a243; box-shadow: 0 0 0 0.5mm #0d1530, 0 0 0 0.9mm #8a6a1f; line-height: 0; }
.art img { width: 100%; aspect-ratio: 1; object-fit: cover; display: block; }
.side-body { display: flex; flex-direction: column; gap: 1.6mm; font-size: 8.8pt; line-height: 1.22; }
.mensis { font-family: 'Cinzel', serif; font-weight: 600; letter-spacing: 0.18em; font-size: 8pt; color: #d9b45a; text-transform: uppercase; }
.span { font-size: 11.5pt; font-weight: 600; color: #f6ebc8; }
.signs { font-size: 9pt; color: #d8cba4; }
.signs .sym { color: #e6c15e; }
.moons { border-collapse: collapse; width: 100%; font-size: 8.6pt; margin-top: 0.5mm; }
.moons td { padding: 0.55mm 1mm 0.55mm 0; border-bottom: 0.2mm solid rgba(201,162,67,0.25); vertical-align: middle; }
.moons td:first-child { width: 5mm; line-height: 0; }
.moons .t { text-align: right; color: #f3d98a; font-weight: 600; }
.sky { font-size: 8.6pt; color: #f3e6bd; padding-top: 0.5mm; }
.sky b { color: #f3d98a; }
.sky-eclipse span { color: #cdbf98; font-style: italic; font-size: 8pt; }
.notes { flex: 1; min-height: 12mm; border-top: 0.3mm solid rgba(201,162,67,0.45); overflow: hidden; }
.ln { height: 6.5mm; border-bottom: 0.25mm solid rgba(201,162,67,0.35); }
.notes-label { font-family: 'Cinzel', serif; font-size: 6.5pt; letter-spacing: 0.2em; color: #a8893f; text-transform: uppercase; padding-top: 1mm; }
.moons .t, .greg, .ev b, .mday, .sky, .span, .moons td, .cover-span, .ml-date { font-variant-numeric: lining-nums tabular-nums; }
.month-list { list-style: none; padding: 0; margin: 0 0 3mm; columns: 2; column-gap: 6mm; font-size: 9.4pt; }
.month-list li { display: grid; grid-template-columns: 7mm 1fr; break-inside: avoid; padding: 0.6mm 0; border-bottom: 0.2mm solid rgba(201,162,67,0.22); }
.ml-n { font-family: 'Cinzel', serif; font-size: 7pt; color: #c9a243; grid-row: span 2; padding-top: 0.6mm; }
.ml-name { font-family: 'Cinzel', serif; font-weight: 600; letter-spacing: 0.05em; color: #f3e2ad; font-size: 8.6pt; }
.ml-date { font-size: 8pt; font-style: italic; color: #b9ab86; }
.note { margin: 0.5mm 0 0; font-style: italic; font-size: 8pt; color: #bfb08a; }

.grid-wrap { padding: 5mm 8mm 4mm 7mm; display: flex; flex-direction: column; min-height: 0; }
.title-row { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 0.5mm solid #b8902f; padding-bottom: 1.5mm; margin-bottom: 2mm; }
.title-row h1 { margin: 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 25pt; letter-spacing: 0.14em; color: #18224a; }
.title-meta { font-style: italic; font-size: 10pt; color: #6b5a2c; }
.weekdays { display: grid; grid-template-columns: repeat(7, 1fr); gap: 1.4mm; margin-bottom: 1.4mm; }
.wd { text-align: center; background: #18224a; color: #efd78f; border-radius: 1.2mm; padding: 1.2mm 0.5mm 1mm; display: flex; flex-direction: column; line-height: 1.1; }
.wd-glyph { font-size: 11pt; color: #f2cf6a; }
.wd-latin { font-family: 'Cinzel', serif; font-weight: 600; font-size: 7.6pt; letter-spacing: 0.06em; }
.wd-en { font-size: 7.6pt; color: #c8bfa0; font-style: italic; }
.grid { flex: 1; display: grid; grid-template-columns: repeat(7, 1fr); grid-template-rows: repeat(4, 1fr); gap: 1.4mm; min-height: 0; }
.cell { position: relative; background: #fffdf6; border: 0.3mm solid #d9c48e; border-radius: 1.2mm; padding: 1.1mm 1.4mm; display: flex; flex-direction: column; overflow: hidden; }
.cell-top { display: flex; justify-content: space-between; align-items: flex-start; }
.mday { font-family: 'Cinzel', serif; font-weight: 700; font-size: 17pt; line-height: 1; color: #18224a; }
.greg { font-size: 8.5pt; color: #8a7340; font-weight: 600; }
.greg.month-start { color: #18224a; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
.cell-events { margin-top: 1mm; display: flex; flex-direction: column; gap: 0.7mm; font-size: 7.4pt; line-height: 1.12; }
.ev { color: #2b3560; }
.ev b { font-weight: 700; color: #6b4e12; }
.ev-moon { display: flex; align-items: center; gap: 1mm; }
.ev-moon .moon { flex: none; }
.ev-season { color: #7a4f00; font-weight: 600; }
.ev-sign { color: #5b4a20; font-style: italic; }
.ev-sign .sym { color: #a37b1c; font-style: normal; }
.ev-eclipse { color: #fff4d0; background: #1d1430; border-radius: 0.8mm; padding: 0.5mm 0.8mm; font-weight: 600; }
.ev-eclipse b { color: #f5c94e; }
.ev-year { font-family: 'Cinzel', serif; font-size: 6.8pt; font-weight: 700; letter-spacing: 0.05em; color: #fff; background: linear-gradient(90deg, #8a6a1f, #c9a243); border-radius: 0.8mm; padding: 0.5mm 0.8mm; }
.cell-eclipse { border-color: #8a6a1f; box-shadow: inset 0 0 0 0.3mm #c9a243; }
.cell-newyear { border-color: #b8902f; box-shadow: inset 0 0 0 0.3mm #c9a243; }
.cell-foot { margin-top: auto; text-align: right; font-size: 8pt; color: #c9b27a; }
.foot { margin-top: 2mm; font-size: 6.8pt; color: #8b7d5a; font-style: italic; text-align: center; }

/* Year Day & Leap Day */
.sp-cards { flex: 1; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4mm; min-height: 0; margin-top: 2mm; }
.sp-card { background: #fffdf6; border: 0.4mm solid #c9a243; box-shadow: inset 0 0 0 0.8mm #fffdf6, inset 0 0 0 1.1mm #e3d09a; border-radius: 1.6mm; padding: 5mm 7mm 4mm; display: flex; flex-direction: column; align-items: center; text-align: center; min-height: 0; }
.sp-glyph { font-size: 22pt; color: #b8902f; line-height: 1; }
.sp-name { font-family: 'Cinzel', serif; font-weight: 700; font-size: 20pt; letter-spacing: 0.12em; color: #18224a; margin-top: 1.5mm; }
.sp-dies { font-family: 'Cinzel', serif; font-size: 9pt; letter-spacing: 0.08em; color: #6b5a2c; }
.sp-date { font-size: 13pt; font-weight: 600; margin-top: 1mm; font-variant-numeric: lining-nums; }
.sp-rule { width: 30mm; height: 0.4mm; background: linear-gradient(90deg, transparent, #c9a243, transparent); margin: 2.5mm 0; }
.sp-text { margin: 0 0 2.5mm; font-size: 9.6pt; line-height: 1.32; font-style: italic; color: #3a3f5c; }
.sp-facts { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 1mm 4mm; font-size: 8.8pt; text-align: left; font-variant-numeric: lining-nums; }
.sp-facts .k { display: block; font-family: 'Cinzel', serif; font-size: 6.6pt; letter-spacing: 0.12em; color: #a8893f; text-transform: uppercase; }
.sp-ev { margin-top: 1.5mm; font-size: 9pt; display: flex; align-items: center; gap: 1.5mm; }
.sp-ev b { color: #6b4e12; font-variant-numeric: lining-nums; }
.sp-write { flex: 1; width: 100%; margin-top: 2.5mm; min-height: 8mm; overflow: hidden; }
.sp-write .ln { border-bottom-color: #e2d09c; }
.sp-next { margin-top: 3mm; background: #18224a; color: #efd78f; border-radius: 1.4mm; padding: 2.5mm 5mm; text-align: center; }
.sp-next-k { font-family: 'Cinzel', serif; font-size: 7pt; letter-spacing: 0.2em; text-transform: uppercase; color: #c9a243; }
.sp-next-v { font-family: 'Cinzel', serif; font-weight: 600; font-size: 12pt; letter-spacing: 0.05em; color: #fff3c8; font-variant-numeric: lining-nums; }
.sp-next-s { font-style: italic; font-size: 9pt; color: #cdbf98; }

/* Cover */
.cover { display: grid; grid-template-columns: 180mm 1fr; background: #080d20; color: #eadcb2; }
.cover-art { height: 180mm; line-height: 0; }
.cover-art img { width: 180mm; height: 180mm; object-fit: cover; display: block; }
.cover-text { padding: 6mm 10mm 6mm 9mm; display: flex; flex-direction: column; background: linear-gradient(180deg, #111a3a, #080d20); }
.cover-kicker { font-family: 'Cinzel', serif; letter-spacing: 0.2em; font-size: 7.5pt; color: #c9a243; text-transform: uppercase; }
.cover-title { margin: 3mm 0 0; font-family: 'Cinzel', serif; font-size: 21pt; letter-spacing: 0.12em; color: #f3d98a; font-weight: 700; }
.cover-year { font-family: 'Cinzel', serif; font-size: 30pt; color: #fff3c8; letter-spacing: 0.08em; margin-top: 1mm; }
.cover-span { font-style: italic; font-size: 11pt; color: #d8c79a; margin-top: 1mm; }
.cover-rule { height: 0.5mm; background: linear-gradient(90deg, #c9a243, transparent); margin: 4.5mm 0 4mm; }
.cover-text p { font-size: 9.6pt; line-height: 1.38; margin: 0 0 3mm; color: #e0d3ad; }
"""


FONTS = ROOT / "print" / "fonts"


def font_faces():
    """Cinzel and Cormorant Garamond (SIL Open Font License), kept in print/fonts so printing needs no network."""
    faces = [("Cinzel", "normal", "Cinzel.woff2"), ("Cormorant Garamond", "normal", "CormorantGaramond.woff2"),
             ("Cormorant Garamond", "italic", "CormorantGaramond-Italic.woff2")]
    return "".join(
        f"@font-face {{ font-family: '{fam}'; font-style: {style}; font-weight: 300 900; "
        f"src: url('{(FONTS / f).as_uri()}') format('woff2'); }}"
        for fam, style, f in faces
    )


def build(data, months, cover, special, bind_mm):
    ingress = sign_changes(data)
    pages = []
    if cover:
        pages.append(cover_page(data))
    for m in months:
        pages.append(month_page(data, m, ingress))
    if special:
        pages.append(special_page(data, ingress))
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Mercedonius AUC {data["aucYear"]}</title>
<style>{font_faces()}:root {{ --bind: {bind_mm}mm; }}{CSS}</style></head><body>{''.join(pages)}</body></html>"""


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("json")
    ap.add_argument("out")
    ap.add_argument("--months", default="1,2,3,4,5,6,7,8,9,10,11,12,13")
    ap.add_argument("--cover", action="store_true")
    ap.add_argument("--special", action="store_true", help="add the Year Day / Leap Day page")
    ap.add_argument("--bind", type=float, default=30, help="top binding margin in mm (default 30)")
    a = ap.parse_args()
    data = json.loads(Path(a.json).read_text(encoding="utf-8"))
    months = [int(x) for x in a.months.split(",") if x]
    Path(a.out).write_text(build(data, months, a.cover, a.special, a.bind), encoding="utf-8")
    print("wrote", a.out)
