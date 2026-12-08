// Läser in provkalendern från skolans Google Kalkylark.
// Arket är ett veckoschema: kolumn A = vecka, B = datum ("17/8-21/8"), C–G = måndag–fredag.

const Sheet = (() => {
  const WEEKDAY_COLUMNS = [2, 3, 4, 5, 6]; // måndag–fredag

  function csvUrl() {
    const { id, gid } = SCHEDULE_SHEET;
    return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?tqx=out:csv&gid=${encodeURIComponent(gid)}`;
  }

  // Enkel CSV-läsare som klarar citattecken och kommatecken inuti celler.
  function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  // Läsåret börjar i augusti: höstterminen hör till startåret, vårterminen till året efter.
  function schoolYearStart(today = new Date()) {
    return today.getMonth() >= 6 ? today.getFullYear() : today.getFullYear() - 1;
  }

  function yearForMonth(month) {
    const start = schoolYearStart();
    return month >= 7 ? start : start + 1;
  }

  // "17/8-21/8" → måndagens datum.
  function mondayFromRange(text) {
    const match = /^\s*(\d{1,2})\/(\d{1,2})/.exec(text || "");
    if (!match) return null;
    const day = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return new Date(yearForMonth(month), month - 1, day);
  }

  // Reserv om datumet saknas: måndagen i ISO-veckan.
  function mondayFromWeek(weekText) {
    const week = Number(weekText);
    if (!Number.isInteger(week) || week < 1 || week > 53) return null;
    const year = week >= 30 ? schoolYearStart() : schoolYearStart() + 1;
    const jan4 = new Date(year, 0, 4);
    const monday = new Date(jan4);
    monday.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
    return monday;
  }

  // Gissar ämne utifrån orden i texten. Ändra listorna i SUBJECT_KEYWORDS i data.js.
  function guessSubject(title) {
    const words = title.toLowerCase().split(/[^a-zåäöéü]+/).filter(Boolean);
    for (const [subject, rules] of Object.entries(SUBJECT_KEYWORDS)) {
      const hit = words.some((w) =>
        (rules.words || []).includes(w) || (rules.prefixes || []).some((p) => w.startsWith(p)));
      if (hit) return subject;
    }
    return null;
  }

  function toEvents(rows) {
    const events = [];
    rows.slice(1).forEach((row) => {
      const monday = mondayFromRange(row[1]) || mondayFromWeek(row[0]);
      if (!monday) return;
      WEEKDAY_COLUMNS.forEach((col, offset) => {
        const title = (row[col] || "").trim();
        if (!title) return;
        const date = new Date(monday);
        date.setDate(monday.getDate() + offset);
        events.push({ date: isoDate(date), title, subject: guessSubject(title), source: "sheet" });
      });
    });
    return events;
  }

  async function load() {
    const response = await fetch(csvUrl(), { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return toEvents(parseCsv(await response.text()));
  }

  return { load, guessSubject };
})();
