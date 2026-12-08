// Plugg – skal för sidan: meny, sidor, kalender och ämnesväljare.

const PAGES = {
  kalender: { title: "Kalender", render: renderCalendar },
  flashcards: { title: "Flashcards", render: renderFlashcards, bind: bindFlashcards },
  instuderingsfragor: { title: "Instuderingsfrågor", render: renderStudyQuestions, bind: bindStudyQuestions },
  klickfragor: { title: "Klickfrågor", render: renderQuiz, bind: bindQuiz },
  admin: { title: "Admin", render: () => (state.user?.isAdmin ? renderAdmin() : noAccess()) },
};

const MONTHS = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const WEEKDAYS = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];

const state = {
  user: null, // sätts av auth.js via setCurrentUser
  subject: loadSubject(),
  calendarMonth: startOfMonth(new Date()),
  sheetEvents: [],
  sheetStatus: "loading", // "loading" | "ok" | "error"
  testKey: loadTestKey(), // provet man tränar inför
};

const el = {
  menuButton: document.getElementById("menu-button"),
  menu: document.getElementById("menu"),
  backdrop: document.getElementById("backdrop"),
  main: document.getElementById("main"),
  title: document.getElementById("page-title"),
  subjectList: document.getElementById("subject-list"),
  currentSubject: document.getElementById("current-subject"),
  testList: document.getElementById("test-list"),
  testPanel: document.getElementById("test-panel"),
  testPanelTitle: document.getElementById("test-panel-title"),
  testPanelClose: document.getElementById("test-panel-close"),
};

/* ---------- Meny ---------- */

function openMenu() {
  el.menu.classList.add("open");
  el.menu.setAttribute("aria-hidden", "false");
  el.menu.inert = false;
  el.backdrop.hidden = false;
  el.menuButton.setAttribute("aria-expanded", "true");
  el.menuButton.setAttribute("aria-label", "Stäng menyn");
  el.menu.querySelector("a").focus();
}

function closeMenu({ returnFocus = true } = {}) {
  el.menu.classList.remove("open");
  el.menu.setAttribute("aria-hidden", "true");
  el.menu.inert = true;
  el.backdrop.hidden = true;
  el.menuButton.setAttribute("aria-expanded", "false");
  el.menuButton.setAttribute("aria-label", "Öppna menyn");
  closeTestPanel({ returnFocus: false });
  if (returnFocus) el.menuButton.focus();
}

/* ---------- Provpanel bredvid menyn ---------- */

const narrowScreen = window.matchMedia("(max-width: 600px)");

const PANEL_GAP = 8;

// Placerar rutan bredvid valt ämne och ser till att den får plats på skärmen.
function positionTestPanel() {
  if (el.testPanel.hidden) return;
  const anchor = el.subjectList.querySelector("input:checked")?.closest("label") || el.subjectList;
  const anchorRect = anchor.getBoundingClientRect();
  const menuRect = el.menu.getBoundingClientRect();
  const topLimit = document.querySelector(".topbar").getBoundingClientRect().bottom + PANEL_GAP;
  const panel = el.testPanel.style;

  if (narrowScreen.matches) {
    // Ingen plats bredvid menyn: lägg rutan ovanpå menyn, ovanför ämneslistan.
    panel.left = `${PANEL_GAP}px`;
    panel.width = `${menuRect.width - PANEL_GAP * 2}px`;
  } else {
    panel.left = `${menuRect.right + PANEL_GAP}px`;
    panel.width = "";
  }
  const roomAbove = anchorRect.top - topLimit - PANEL_GAP;
  panel.maxHeight = narrowScreen.matches && roomAbove > 200
    ? `${roomAbove}px`
    : `${window.innerHeight - topLimit - PANEL_GAP}px`;

  // Överkanten i höjd med ämnet, men flytta upp rutan om den annars går utanför nederkanten.
  const height = el.testPanel.offsetHeight;
  let top = narrowScreen.matches ? anchorRect.top - height - PANEL_GAP : anchorRect.top - 8;
  top = Math.min(top, window.innerHeight - height - PANEL_GAP);
  panel.top = `${Math.max(top, topLimit)}px`;
}

window.addEventListener("resize", positionTestPanel);

function openTestPanel() {
  el.testPanel.hidden = false;
  positionTestPanel();
  // På mobil täcker panelen menyn, så fokus flyttas dit.
  if (narrowScreen.matches) el.testPanelClose.focus();
}

function closeTestPanel({ returnFocus = true } = {}) {
  if (el.testPanel.hidden) return;
  el.testPanel.hidden = true;
  if (returnFocus) el.subjectList.querySelector("input:checked")?.focus();
}

// Klick utanför rutan (men i menyn) stänger den, som en vanlig undermeny.
el.menu.addEventListener("click", (e) => {
  if (!e.target.closest("#subject-list")) closeTestPanel({ returnFocus: false });
});

el.testPanelClose.addEventListener("click", () => closeTestPanel());

el.menu.inert = true;
el.menuButton.addEventListener("click", () => (el.menu.classList.contains("open") ? closeMenu() : openMenu()));
el.backdrop.addEventListener("click", () => closeMenu());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && el.menu.classList.contains("open")) closeMenu();
});
el.menu.addEventListener("click", (e) => {
  if (e.target.closest("a")) closeMenu({ returnFocus: false });
});

/* ---------- Ämnen ---------- */

function loadSubject() {
  try {
    const saved = localStorage.getItem("plugg-subject");
    if (SUBJECTS.some((s) => s.id === saved)) return saved;
  } catch (_) { /* localStorage kan vara blockerat */ }
  return SUBJECTS[0].id;
}

function saveSubject(id) {
  try { localStorage.setItem("plugg-subject", id); } catch (_) { /* ignorera */ }
}

function getSubject(id) {
  return SUBJECTS.find((s) => s.id === id);
}

// För värden inuti HTML-attribut (escapeHtml räcker inte för citattecken).
function escapeAttr(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function dot(color) {
  return `<span class="dot" style="--dot:${color}" aria-hidden="true"></span>`;
}

function renderSubjectPicker() {
  el.subjectList.innerHTML = SUBJECTS.map((s) => `
    <label class="subject-option">
      <input type="radio" name="subject" value="${s.id}" ${s.id === state.subject ? "checked" : ""}>
      ${dot(s.color)}
      <span>${s.name}</span>
    </label>`).join("");

  el.subjectList.querySelectorAll("input").forEach((input) => {
    input.addEventListener("change", () => setSubject(input.value));
    input.addEventListener("click", () => openTestPanel());
  });
}

// Byter ämne överallt (menyn, toppfältet och sidan som visas).
function setSubject(id) {
  if (!getSubject(id)) return;
  state.subject = id;
  saveSubject(id);
  el.subjectList.querySelectorAll("input").forEach((input) => { input.checked = input.value === id; });
  setTestKey(defaultTestKey(id));
  renderCurrentSubject();
  renderTestPicker();
  positionTestPanel();
  route();
}

/* ---------- Prov att träna inför ---------- */

const MATERIAL_TYPES = ["flashcards", "studyQuestions", "quizQuestions"];

function loadTestKey() {
  try { return localStorage.getItem("plugg-test"); } catch (_) { return null; }
}

function setTestKey(key) {
  state.testKey = key;
  try {
    if (key) localStorage.setItem("plugg-test", key);
    else localStorage.removeItem("plugg-test");
  } catch (_) { /* ignorera */ }
}

// Stabil nyckel för ett prov. Prov från arket saknar id, så datum + namn används.
function eventKey(event) {
  return event.id ? `admin:${event.id}` : `sheet:${event.date}:${event.title}`;
}

function testsFor(subject) {
  const today = isoDate(new Date());
  return [...state.sheetEvents, ...Store.list("events")]
    .filter((e) => e.subject === subject)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ key: eventKey(e), date: e.date, title: e.title, past: e.date < today }));
}

function materialCount(testKey) {
  return MATERIAL_TYPES.reduce((sum, type) => sum + Store.list(type).filter((i) => i.testKey === testKey).length, 0);
}

function currentTest() {
  return testsFor(state.subject).find((t) => t.key === state.testKey) || null;
}

// Närmaste kommande prov i ämnet.
function defaultTestKey(subject) {
  return testsFor(subject).find((t) => !t.past)?.key ?? null;
}

function renderTestPicker() {
  const subject = getSubject(state.subject);
  el.testPanelTitle.textContent = `Prov i ${subject.name}`;
  if (state.sheetStatus === "loading") {
    el.testList.innerHTML = `<p class="muted small">Hämtar prov…</p>`;
    return;
  }
  const tests = testsFor(state.subject);
  if (!tests.length) {
    el.testList.innerHTML = `<p class="muted small">Inga prov i ${subject.name} i provkalendern.</p>`;
    return;
  }

  el.testList.innerHTML = tests.map((t) => `
    <label class="test-option ${t.past ? "past" : ""}">
      <input type="radio" name="test" value="${escapeAttr(t.key)}" ${t.key === state.testKey ? "checked" : ""}>
      <span class="test-text">
        <span class="test-title">${escapeHtml(t.title)}</span>
        <span class="test-date">${formatDate(t.date)}${t.past ? " · har varit" : ""}</span>
        ${materialCount(t.key) > 0 ? `<span class="material-badge"><span class="material-dot" aria-hidden="true"></span>Material finns</span>` : ""}
      </span>
    </label>`).join("");

  el.testList.querySelectorAll("input").forEach((input) => {
    input.addEventListener("change", () => {
      setTestKey(input.value);
      route();
    });
  });
  positionTestPanel();
}

// Anropas av auth.js när någon loggar in eller ut.
function setCurrentUser(user) {
  state.user = user;
  document.getElementById("admin-link").hidden = !user?.isAdmin;
  if (user && !currentTest()) setTestKey(defaultTestKey(state.subject));
  renderTestPicker(); // materialet kan ha laddats, så "Material finns" uppdateras
  route();
}

function renderCurrentSubject() {
  const s = getSubject(state.subject);
  el.currentSubject.innerHTML = `${dot(s.color)}<span>${s.name}</span>`;
  el.currentSubject.setAttribute("aria-label", `Ämne: ${s.name}`);
}

/* ---------- Sidor ---------- */

function testLine() {
  const t = currentTest();
  if (!t) return `<span class="muted">Inget prov valt. Välj prov i menyn.</span>`;
  return `Tränar inför: <strong>${escapeHtml(t.title)}</strong> <span class="muted">(${formatDate(t.date)})</span>`;
}

function noAccess() {
  return `
    <section class="card">
      <h2>Ingen behörighet</h2>
      <p class="muted">Adminpanelen är bara för den som lägger ut material.</p>
    </section>`;
}

/* ---------- Kalender ---------- */

function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function isoDate(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function renderCalendar() {
  const month = state.calendarMonth;
  const today = isoDate(new Date());
  const firstWeekday = (month.getDay() + 6) % 7; // måndag = 0
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  const allEvents = [...state.sheetEvents, ...Store.list("events")];
  let cells = "";
  for (let i = 0; i < firstWeekday; i++) cells += `<div class="day empty" aria-hidden="true"></div>`;

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(month.getFullYear(), month.getMonth(), day);
    const iso = isoDate(date);
    const events = allEvents.filter((e) => e.date === iso);
    const eventHtml = events.map((e) => {
      const s = getSubject(e.subject);
      return `<li class="event">${eventDot(e)}<span class="event-title">${escapeHtml(e.title)}</span></li>`;
    }).join("");
    cells += `
      <div class="day ${iso === today ? "today" : ""}" role="gridcell" aria-label="${day} ${MONTHS[month.getMonth()]}${events.length ? `, ${events.length} prov` : ""}">
        <span class="day-number">${day}</span>
        ${eventHtml ? `<ul class="events">${eventHtml}</ul>` : ""}
      </div>`;
  }

  return `
    <section class="card calendar">
      <div class="calendar-header">
        <button class="icon-button" data-cal="prev" aria-label="Föregående månad">‹</button>
        <h2 class="calendar-title">${MONTHS[month.getMonth()]} ${month.getFullYear()}</h2>
        <button class="icon-button" data-cal="next" aria-label="Nästa månad">›</button>
      </div>
      <div class="calendar-grid" role="grid" aria-label="Provkalender">
        ${WEEKDAYS.map((w) => `<div class="weekday" role="columnheader">${w}</div>`).join("")}
        ${cells}
      </div>
      ${monthList(allEvents, month)}
      ${calendarNote()}
    </section>`;
}

function eventDot(event) {
  const s = getSubject(event.subject);
  return s ? dot(s.color) : `<span class="dot dot-other" aria-hidden="true"></span>`;
}

// Lista med månadens prov under kalendern (provnamnen får inte plats i rutorna på mobil).
function monthList(events, month) {
  const prefix = isoDate(month).slice(0, 7);
  const inMonth = events.filter((e) => e.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date));
  if (!inMonth.length) return "";
  const today = isoDate(new Date());
  return `
    <h3 class="month-list-title">Prov i ${MONTHS[month.getMonth()]}</h3>
    <ul class="month-list">${inMonth.map((e) => `
      <li class="${e.date < today ? "past" : ""}">
        ${eventDot(e)}
        <span class="month-list-date">${Number(e.date.slice(8))} ${MONTHS[month.getMonth()].slice(0, 3)}</span>
        <span class="month-list-title-text">${escapeHtml(e.title)}${getSubject(e.subject) ? ` <span class="visually-hidden">(${getSubject(e.subject).name})</span>` : ""}</span>
      </li>`).join("")}
    </ul>`;
}

function calendarNote() {
  if (state.sheetStatus === "loading") return `<p class="muted note" role="status">Hämtar provkalendern…</p>`;
  if (state.sheetStatus === "error") return `<p class="note error-text" role="status">Det gick inte att hämta provkalendern. Kontrollera internet och ladda om sidan.</p>`;
  return `<p class="muted note">Proven hämtas från skolans provkalender. Grå plupp = övrigt ämne.</p>`;
}

async function loadSheet() {
  try {
    state.sheetEvents = await Sheet.load();
    state.sheetStatus = "ok";
  } catch (error) {
    console.error("Kunde inte hämta provkalendern:", error);
    state.sheetStatus = "error";
  }
  if (!currentTest()) setTestKey(defaultTestKey(state.subject));
  renderTestPicker();
  route();
}

function bindCalendar() {
  el.main.querySelectorAll("[data-cal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const step = btn.dataset.cal === "next" ? 1 : -1;
      state.calendarMonth = new Date(state.calendarMonth.getFullYear(), state.calendarMonth.getMonth() + step, 1);
      route();
      el.main.querySelector(`[data-cal="${btn.dataset.cal}"]`).focus();
    });
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ---------- Routing ---------- */

function currentRoute() {
  const key = location.hash.replace(/^#\/?/, "");
  return PAGES[key] ? key : "kalender";
}

function route() {
  const key = currentRoute();
  const page = PAGES[key];
  el.title.textContent = page.title;
  document.title = `${page.title} – Plugg`;
  el.main.innerHTML = page.render();
  if (key === "kalender") bindCalendar();
  page.bind?.();
  if (key === "admin" && state.user?.isAdmin) bindAdmin();

  el.menu.querySelectorAll("a").forEach((a) => {
    if (a.dataset.route === key) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

window.addEventListener("hashchange", () => {
  route();
  el.main.focus();
});

renderSubjectPicker();
renderCurrentSubject();
renderTestPicker();
route();
loadSheet();
