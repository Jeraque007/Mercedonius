# Printed calendars

Everything here is built from the app's own engine, so a printed calendar
always agrees with the app.

1. Export a year (AUC year; 2780 = 20 March 2027 – 19 March 2028):

       npx tsx scripts/export-calendar-year.ts 2780 print/output/auc2780.json

2. Pages for print (A4 landscape), as HTML:

       python print/build_calendar.py print/output/auc2780.json print/output/calendar.html --cover --special
       # --months 1,5 builds only those months; --special adds the Year Day / Leap Day page
       # --bind 30 is the plain top margin for binding, in mm (default 30)

   Then save it as PDF with Chrome. The fonts (Cinzel, Cormorant Garamond; SIL Open Font
   License) are in print/fonts, so no network is needed:

       chrome --headless=new --no-pdf-header-footer --virtual-time-budget=20000 \
         --print-to-pdf=print/output/calendar.pdf print/output/calendar.html

3. The workbook (About, Year at a Glance, Months, Daily Details, Sky Events):

       python print/build_workbook.py print/output/auc2780.json Mercedonius-2027-Calendar.xlsx

Every page keeps a 3 cm plain band at the top for binding (the workbook prints with a
3 cm top margin too). Times are UTC. Month artwork comes from `public/months/`.
`print/output/` is not committed.
