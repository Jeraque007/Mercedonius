"""
Build the Mercedonius year workbook (.xlsx) from the engine's JSON export.

    npx tsx scripts/export-calendar-year.ts 2780 print/output/auc2780.json
    python print/build_workbook.py print/output/auc2780.json Mercedonius-2027-Calendar.xlsx

Sheets: About · Year at a Glance · Months · Daily Details · Sky Events.
"""

import io
import json
import sys
from datetime import date, datetime
from pathlib import Path

from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.cell.rich_text import CellRichText, TextBlock
from openpyxl.cell.text import InlineFont
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.page import PageMargins
from PIL import Image as PILImage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "public" / "months"
ART_FILES = {
    0: "00-Mercedonius.jpg", 1: "01-Martius.jpg", 2: "02-Aprilis.jpg", 3: "03-Maius.jpg", 4: "04-Iunius.jpg",
    5: "05-Quintilis.jpg", 6: "06-Sextilis.jpg", 7: "07-September.jpg", 8: "08-October.jpg", 9: "09-November.jpg",
    10: "10-December.jpg", 11: "11-Ianuarius.jpg", 12: "12-Februarius.jpg", 13: "13-Intercalaris.jpg",
}
ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"]
PLANET = {"Saturn": "♄", "Sun": "☉", "Moon": "☽", "Mars": "♂", "Mercury": "☿", "Jupiter": "♃", "Venus": "♀"}
MOON_SYM = {"New Moon": "●", "First Quarter": "◐", "Full Moon": "○", "Last Quarter": "◑"}
ABBR = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

HEAD = "Times New Roman"
BODY = "Arial"
NAVY, GOLD, IVORY, INK = "18224A", "B8902F", "FBF7EC", "1C2340"
F_NAVY = PatternFill("solid", fgColor=NAVY)
F_IVORY = PatternFill("solid", fgColor=IVORY)
F_CELL = PatternFill("solid", fgColor="FFFDF6")
F_FULL = PatternFill("solid", fgColor="F6E7B0")
F_NEW = PatternFill("solid", fgColor="2B3560")
F_ECLIPSE = PatternFill("solid", fgColor="3B2350")
F_SEASON = PatternFill("solid", fgColor="D9EAD3")
F_YEAR = PatternFill("solid", fgColor="C9A243")
THIN = Side(style="thin", color="D9C48E")
GOLD_SIDE = Side(style="medium", color=GOLD)
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
TOP_LEFT = Alignment(horizontal="left", vertical="top", wrap_text=True)


def d(s):
    return date.fromisoformat(s[:10])


def t(instant):
    return datetime.fromisoformat(instant.replace("Z", "+00:00")).strftime("%H:%M")


def font(size=10, bold=False, color=INK, name=BODY, italic=False):
    return Font(name=name, size=size, bold=bold, color=color, italic=italic)


def setup_print(ws, fit_height=1):
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = fit_height
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    # 3 cm (1.18 in) clear at the top of every printed page for binding.
    ws.page_margins = PageMargins(left=0.4, right=0.4, top=1.18, bottom=0.4, header=0.3)
    ws.print_options.horizontalCentered = True


def art_image(month, px):
    im = PILImage.open(ART / ART_FILES[month]).convert("RGB").resize((px, px), PILImage.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88)
    buf.seek(0)
    img = XLImage(buf)
    img.width = img.height = px
    return img


def sign_changes(data):
    out, prev = {}, None
    for x in data["days"]:
        n = x["sunSign"]["name"]
        if prev and n != prev:
            out[x["gregorian"]] = n
        prev = n
    return out


def event_lines(day, ingress):
    lines = []
    if day["month"] == 1 and day["day"] == 1:
        lines.append(f"New Year · AUC {day['aucYear']}")
    for e in day["events"]:
        if e["kind"] == "moon":
            lines.append(f"{MOON_SYM[e['name']]} {e['name']} {t(e['instant'])}")
        else:
            lines.append(f"{e['name']} {t(e['instant'])}")
    if day["gregorian"] in ingress:
        lines.append(f"☉ enters {ingress[day['gregorian']]}")
    return lines


def day_fill(day):
    kinds = {e["kind"] for e in day["events"]}
    names = {e["name"] for e in day["events"]}
    if "eclipse" in kinds:
        return F_ECLIPSE, "FFF4D0"
    if day["month"] == 1 and day["day"] == 1:
        return F_YEAR, "FFFFFF"
    if "season" in kinds:
        return F_SEASON, INK
    if "Full Moon" in names:
        return F_FULL, INK
    if "New Moon" in names:
        return F_NEW, "FFFFFF"
    return F_CELL, INK


# ── About ──────────────────────────────────────────────────────────────────
def build_about(wb, data):
    ws = wb.active
    ws.title = "About"
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 3
    ws.column_dimensions["B"].width = 30
    ws.column_dimensions["C"].width = 92
    first, last = d(data["firstDay"]), d(data["lastDay"])
    ws["B2"] = f"MERCEDONIUS · AUC {data['aucYear']}"
    ws["B2"].font = font(26, True, NAVY, HEAD)
    ws["B3"] = f"{first.day} {first.strftime('%B %Y')} – {last.day} {last.strftime('%B %Y')} · {data['length']} days"
    ws["B3"].font = font(12, False, "6B5A2C", HEAD, italic=True)

    ws["B5"] = "First day of the year (Martius 1)"
    ws["B5"].font = font(10, True)
    ws["C5"] = first
    ws["C5"].number_format = "dddd d mmmm yyyy"
    ws["C5"].font = font(10, True, "0000FF")
    ws["C5"].alignment = Alignment(horizontal="left")
    ws["C6"] = ("The UTC date of the March equinox, from the Mercedonius engine. "
                "Daily Details computes every Gregorian date from this cell.")
    ws["C6"].font = font(9, italic=True, color="6B5A2C")

    rows = [
        ("How the year works", None),
        ("Thirteen months", "Martius, Aprilis, Maius, Iunius, Quintilis, Sextilis, September, October, November, December, "
                            "Ianuarius, Februarius and Intercalaris: each exactly 28 days, four full weeks."),
        ("Same weekday every month", f"Every month begins on {data['days'][0]['dies']} ({data['days'][0]['weekday']}) this year, "
                                     "so a date falls on the same weekday in every month."),
        ("Days outside the months", "Year Day closes the year; Leap Day follows it in leap years. The weekday cycle runs "
                                    "through both, so next year's months begin on a different weekday."),
        ("Year start", "Martius 1 is the UTC date on which the Sun crosses the equator northward (the March equinox). "
                       "AUC year = Gregorian year of that equinox + 753."),
        ("", None),
        ("Symbols", None),
        ("○  ●  ◐  ◑", "Full Moon, New Moon, First Quarter, Last Quarter, with the exact UTC time."),
        ("♄ ☉ ☽ ♂ ☿ ♃ ♀", "Planet of the weekday: Saturn, Sun, Moon, Mars, Mercury, Jupiter, Venus (Dies Saturni … Dies Veneris)."),
        ("☉ enters …", "The day the Sun moves into the next tropical zodiac sign (UTC)."),
        ("Colours", "Gold: New Year · pale gold: Full Moon · navy: New Moon · green: equinox or solstice · purple: eclipse."),
        ("", None),
        ("Sources", None),
        ("Dates, Moon, Sun", "Computed by the Mercedonius engine (mercedonius.sae963.com): Meeus, Astronomical Algorithms. "
                             "Moon phases agree with published times to within a few minutes; equinoxes and solstices "
                             "to within about 10 minutes."),
        ("Eclipses", "NASA GSFC eclipse predictions by Fred Espenak (eclipse.gsfc.nasa.gov). Times converted from TD to UTC."),
        ("Times", "All times are UTC. Add your time zone's offset (e.g. +2 h for South Africa)."),
        ("Daily astronomy", "Sun and Moon signs, constellation, phase and illumination are for 12:00 UTC on each day."),
    ]
    r = 8
    for k, v in rows:
        if v is None and k:
            ws.cell(r, 2, k).font = font(12, True, GOLD, HEAD)
            ws.cell(r, 2).border = Border(bottom=GOLD_SIDE)
            ws.cell(r, 3).border = Border(bottom=GOLD_SIDE)
        elif k:
            ws.cell(r, 2, k).font = font(10, True)
            ws.cell(r, 2).alignment = Alignment(vertical="top")
            c = ws.cell(r, 3, v)
            c.font = font(10)
            c.alignment = TOP_LEFT
            ws.row_dimensions[r].height = 28 if len(v) > 95 else 16
        r += 1
    img = art_image(0, 260)
    ws.add_image(img, "E2")
    ws.column_dimensions["D"].width = 3
    setup_print(ws)


# ── Year at a Glance ───────────────────────────────────────────────────────
def build_glance(wb, data, ingress):
    ws = wb.create_sheet("Year at a Glance")
    ws.sheet_view.showGridLines = False
    per_row, block_w, gap = 5, 7, 1
    for b in range(per_row):
        for c in range(block_w):
            ws.column_dimensions[get_column_letter(2 + b * (block_w + gap) + c)].width = 5.2
        ws.column_dimensions[get_column_letter(2 + b * (block_w + gap) + block_w)].width = 1.6
    ws.column_dimensions["A"].width = 1.6
    ws["B1"] = f"MERCEDONIUS · AUC {data['aucYear']} · THE YEAR AT A GLANCE"
    ws["B1"].font = font(18, True, NAVY, HEAD)
    first, last = d(data["firstDay"]), d(data["lastDay"])
    ws["B2"] = (f"{first.day} {first.strftime('%B %Y')} – {last.day} {last.strftime('%B %Y')}. "
                "Large number: Mercedonius day. Small: Gregorian date. Colours: see the key at the end.")
    ws["B2"].font = font(9, italic=True, color="6B5A2C")
    ws.row_dimensions[1].height = 26

    weekdays = [x for x in data["days"][:7]]
    top = 4
    block_h = 11  # title, weekday header, 4 × (day row + Gregorian row), spacer
    for m in range(1, 14):
        bi = m - 1
        r0 = top + (bi // per_row) * block_h
        c0 = 2 + (bi % per_row) * (block_w + gap)
        days = [x for x in data["days"] if x["month"] == m]
        g0, g1 = d(days[0]["gregorian"]), d(days[-1]["gregorian"])
        ws.merge_cells(start_row=r0, start_column=c0, end_row=r0, end_column=c0 + 6)
        cell = ws.cell(r0, c0, f"{ROMAN[m]} · {days[0]['monthName'].upper()}   {g0.day} {ABBR[g0.month]} – {g1.day} {ABBR[g1.month]}")
        cell.font = font(9.5, True, "FFFFFF", HEAD)
        cell.fill = F_NAVY
        cell.alignment = CENTER
        for i, w in enumerate(weekdays):
            c = ws.cell(r0 + 1, c0 + i, f"{PLANET[w['planet']]} {w['weekday'][:2]}")
            c.font = font(7, True, GOLD)
            c.alignment = CENTER
        for x in days:
            row = r0 + 2 + ((x["day"] - 1) // 7) * 2
            col = c0 + (x["day"] - 1) % 7
            fill, color = day_fill(x)
            g = d(x["gregorian"])
            top_cell = ws.cell(row, col, x["day"])
            top_cell.font = font(10, True, color, HEAD)
            bot = ws.cell(row + 1, col, f"{g.day} {ABBR[g.month]}" if (g.day == 1 or x["day"] == 1) else g.day)
            bot.font = font(6.5, False, color if color != INK else "8A7340")
            for c in (top_cell, bot):
                c.fill = fill
                c.alignment = CENTER
            top_cell.border = Border(left=THIN, right=THIN, top=THIN)
            bot.border = Border(left=THIN, right=THIN, bottom=THIN)
            notes = event_lines(x, ingress)
            if notes:
                from openpyxl.comments import Comment
                top_cell.comment = Comment("\n".join(notes), "Mercedonius")
        for k in range(4):
            ws.row_dimensions[r0 + 2 + k * 2].height = 15
            ws.row_dimensions[r0 + 3 + k * 2].height = 10

    # Days outside the months, and the key, in the two free slots.
    r0 = top + 2 * block_h
    c0 = 2 + 3 * (block_w + gap)
    ws.merge_cells(start_row=r0, start_column=c0, end_row=r0, end_column=c0 + 6)
    h = ws.cell(r0, c0, "DAYS OUTSIDE THE MONTHS")
    h.font = font(9.5, True, "FFFFFF", HEAD)
    h.fill = F_NAVY
    h.alignment = CENTER
    rr = r0 + 1
    for x in [x for x in data["days"] if x["month"] == 0]:
        g = d(x["gregorian"])
        ws.merge_cells(start_row=rr, start_column=c0, end_row=rr, end_column=c0 + 6)
        c = ws.cell(rr, c0, f"{x['specialDay']} · {x['dies']} · {g.day} {g.strftime('%B %Y')}")
        c.font = font(8.5, True)
        c.fill = F_CELL
        c.alignment = CENTER
        rr += 1

    c0 = 2 + 4 * (block_w + gap)
    ws.merge_cells(start_row=r0, start_column=c0, end_row=r0, end_column=c0 + 6)
    h = ws.cell(r0, c0, "KEY")
    h.font = font(9.5, True, "FFFFFF", HEAD)
    h.fill = F_NAVY
    h.alignment = CENTER
    key = [(F_YEAR, "FFFFFF", "New Year (Martius 1)"), (F_FULL, INK, "Full Moon"), (F_NEW, "FFFFFF", "New Moon"),
           (F_SEASON, INK, "Equinox or solstice"), (F_ECLIPSE, "FFF4D0", "Eclipse")]
    for i, (fill, color, label) in enumerate(key):
        r = r0 + 1 + i
        sw = ws.cell(r, c0, "")
        sw.fill = fill
        sw.border = BOX
        ws.merge_cells(start_row=r, start_column=c0 + 1, end_row=r, end_column=c0 + 6)
        ws.cell(r, c0 + 1, label).font = font(8.5)
    ws.cell(r0 + 7, c0, "Hover a coloured day for its times.").font = font(7.5, italic=True, color="6B5A2C")
    setup_print(ws)


# ── Months (one printable page each) ───────────────────────────────────────
def build_months(wb, data, ingress):
    ws = wb.create_sheet("Months")
    ws.sheet_view.showGridLines = False
    ws.column_dimensions["A"].width = 2
    ws.column_dimensions["B"].width = 40
    ws.column_dimensions["C"].width = 2
    for c in range(4, 11):
        ws.column_dimensions[get_column_letter(c)].width = 19
    weekdays = data["days"][:7]
    r = 1
    breaks = []
    for m in range(1, 14):
        days = [x for x in data["days"] if x["month"] == m]
        g0, g1 = d(days[0]["gregorian"]), d(days[-1]["gregorian"])
        if m > 1:
            breaks.append(r - 1)
        ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=10)
        c = ws.cell(r, 4, days[0]["monthName"].upper())
        c.font = font(26, True, NAVY, HEAD)
        c.alignment = Alignment(horizontal="left", vertical="center")
        ws.row_dimensions[r].height = 36
        ws.cell(r, 2, f"MENSIS {ROMAN[m]} · AUC {days[0]['aucYear']}").font = font(10, True, GOLD, HEAD)
        span = (f"{g0.day} {g0.strftime('%B')} – {g1.day} {g1.strftime('%B %Y')}" if g0.year == g1.year
                else f"{g0.day} {g0.strftime('%B %Y')} – {g1.day} {g1.strftime('%B %Y')}")
        ws.cell(r + 1, 2, span).font = font(11, True, INK, HEAD)
        for i, w in enumerate(weekdays):
            c = ws.cell(r + 1, 4 + i, f"{PLANET[w['planet']]}  {w['dies']}\n{w['weekday']}")
            c.font = font(9, True, "F2CF6A", HEAD)
            c.fill = F_NAVY
            c.alignment = CENTER
            c.border = BOX
        ws.row_dimensions[r + 1].height = 30
        for x in days:
            row = r + 2 + (x["day"] - 1) // 7
            col = 4 + (x["day"] - 1) % 7
            g = d(x["gregorian"])
            fill, color = day_fill(x)
            greg_color = "8A7340" if fill is F_CELL or fill is F_FULL or fill is F_SEASON else color
            parts = [
                TextBlock(InlineFont(rFont=HEAD, sz=16, b=True, color=NAVY if color == INK else color), str(x["day"])),
                TextBlock(InlineFont(rFont=BODY, sz=8, color=greg_color), f"     {g.day} {ABBR[g.month]}"),
            ]
            ev = event_lines(x, ingress)
            if ev:
                parts.append(TextBlock(InlineFont(rFont=BODY, sz=8.5, b=fill is not F_CELL, color=color), "\n" + "\n".join(ev)))
            c = ws.cell(row, col)
            c.value = CellRichText(*parts)
            c.fill = fill
            c.alignment = TOP_LEFT
            c.border = BOX
        for k in range(4):
            ws.row_dimensions[r + 2 + k].height = 112
        # Art and the month's sky summary on the left.
        ws.add_image(art_image(m, 280), f"B{r + 2}")
        notes = []
        for x in days:
            g = d(x["gregorian"])
            for e in x["events"]:
                notes.append(f"{e['name']}: {x['monthName']} {x['day']} ({g.day} {ABBR[g.month]}), {t(e['instant'])} UTC")
        c = ws.cell(r + 6, 2, "\n".join(notes))
        c.font = font(8.5, False, INK)
        c.alignment = TOP_LEFT
        ws.merge_cells(start_row=r + 6, start_column=2, end_row=r + 6, end_column=10)
        ws.row_dimensions[r + 6].height = max(15, 12 * len(notes))
        r += 8
    from openpyxl.worksheet.pagebreak import Break
    for b in breaks:
        ws.row_breaks.append(Break(id=b))
    setup_print(ws, fit_height=0)


# ── Daily Details ──────────────────────────────────────────────────────────
def build_daily(wb, data, ingress):
    ws = wb.create_sheet("Daily Details")
    ws.sheet_view.showGridLines = False
    ws["A1"] = f"MERCEDONIUS · AUC {data['aucYear']} · DAILY DETAILS"
    ws["A1"].font = font(16, True, NAVY, HEAD)
    ws["A2"] = ("Gregorian Date = About!C5 + (Day of Year − 1). Weekday cycle is continuous across month and year "
                "boundaries. Sun, Moon and phase are for 12:00 UTC; event times are UTC.")
    ws["A2"].font = font(9, italic=True, color="6B5A2C")
    headers = ["Day of Year", "Gregorian Date", "Mercedonius Month", "Day", "AUC Year", "Weekday", "Latin Weekday",
               "Planet", "Chakra (Sanskrit)", "Chakra (English)", "Frequency (Hz)", "Tropical Sun Sign",
               "Sun in Constellation (IAU)", "Moon Sign", "Moon Phase", "Moon Lit (%)", "Events (UTC)"]
    widths = [10, 15, 18, 9, 9, 11, 14, 11, 16, 14, 12, 16, 20, 14, 16, 11, 60]
    hr = 4
    for i, (h, w) in enumerate(zip(headers, widths), start=1):
        c = ws.cell(hr, i, h)
        c.font = font(9.5, True, "FFFFFF")
        c.fill = F_NAVY
        c.alignment = CENTER
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[hr].height = 30
    alt = PatternFill("solid", fgColor="F7F1E1")
    for x in data["days"]:
        r = hr + x["index"]
        month = x["monthName"] or "Outside the months"
        day = x["specialDay"] or x["day"]
        vals = [x["index"], f"=About!$C$5+A{r}-1", month, day, x["aucYear"], x["weekday"], x["dies"],
                f"{PLANET[x['planet']]} {x['planet']}", x["chakraSanskrit"], x["chakraEnglish"], x["frequencyHz"],
                f"{x['sunSign']['icon']} {x['sunSign']['name']}", x["sunConstellation"]["name"],
                f"{x['moonSign']['icon']} {x['moonSign']['name']}", x["moonPhase"], x["moonIllumination"] / 100,
                "; ".join(event_lines(x, ingress))]
        for i, v in enumerate(vals, start=1):
            c = ws.cell(r, i, v)
            c.font = font(9)
            c.alignment = Alignment(vertical="center", horizontal="left" if i in (3, 17) else "center")
            if x["index"] % 2 == 0:
                c.fill = alt
        ws.cell(r, 2).number_format = "ddd d mmm yyyy"
        ws.cell(r, 16).number_format = "0%"
        if x["events"] or x["gregorian"] in ingress or (x["month"] == 1 and x["day"] == 1):
            ws.cell(r, 17).font = font(9, True, "6B4E12")
    ws.freeze_panes = ws.cell(hr + 1, 3)
    ws.auto_filter.ref = f"A{hr}:{get_column_letter(len(headers))}{hr + len(data['days'])}"
    ws.print_title_rows = f"{hr}:{hr}"
    setup_print(ws, fit_height=0)


# ── Sky Events ─────────────────────────────────────────────────────────────
def build_events(wb, data):
    ws = wb.create_sheet("Sky Events")
    ws.sheet_view.showGridLines = False
    ws["A1"] = f"MERCEDONIUS · AUC {data['aucYear']} · SKY EVENTS"
    ws["A1"].font = font(16, True, NAVY, HEAD)
    ws["A2"] = ("Moon phases, equinoxes and solstices: Mercedonius engine. Eclipses: NASA GSFC (F. Espenak). "
                "Times in UTC.")
    ws["A2"].font = font(9, italic=True, color="6B5A2C")
    headers = ["Gregorian Date", "Time (UTC)", "Mercedonius Date", "Event", "Type", "Where it is seen / detail"]
    widths = [16, 11, 22, 26, 12, 90]
    for i, (h, w) in enumerate(zip(headers, widths), start=1):
        c = ws.cell(4, i, h)
        c.font = font(9.5, True, "FFFFFF")
        c.fill = F_NAVY
        c.alignment = CENTER
        ws.column_dimensions[get_column_letter(i)].width = w
    by_date = {x["gregorian"]: x for x in data["days"]}
    r = 5
    for e in data["events"]:
        x = by_date[e["instant"][:10]]
        merc = f"{x['monthName']} {x['day']}" if x["month"] else x["specialDay"]
        kind = {"moon": "Moon", "season": "Season", "eclipse": "Eclipse"}[e["kind"]]
        vals = [d(e["instant"]), t(e["instant"]), merc, e["name"], kind, e.get("visibility", "")]
        for i, v in enumerate(vals, start=1):
            c = ws.cell(r, i, v)
            c.font = font(9, e["kind"] != "moon")
            c.alignment = Alignment(vertical="center", wrap_text=(i == 6))
        ws.cell(r, 1).number_format = "ddd d mmm yyyy"
        if e["kind"] == "eclipse":
            for i in range(1, 7):
                ws.cell(r, i).fill = PatternFill("solid", fgColor="EFE6F5")
        elif e["kind"] == "season":
            for i in range(1, 7):
                ws.cell(r, i).fill = PatternFill("solid", fgColor="E8F2E4")
        r += 1
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:F{r - 1}"
    setup_print(ws, fit_height=0)


def main(src, out):
    data = json.loads(Path(src).read_text(encoding="utf-8"))
    ingress = sign_changes(data)
    wb = Workbook()
    build_about(wb, data)
    build_glance(wb, data, ingress)
    build_months(wb, data, ingress)
    build_daily(wb, data, ingress)
    build_events(wb, data)
    wb.save(out)
    print("wrote", out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
