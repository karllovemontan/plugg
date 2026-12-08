// Adminpanelen: välj ämne och lägg till prov, flashcards, instuderingsfrågor och klickfrågor.
// Använder state, SUBJECTS, getSubject, dot, escapeHtml, setSubject och route från app.js
// samt Store från store.js.

const ADMIN_TYPES = {
  events: { label: "Prov", empty: "Inga prov inlagda" },
  flashcards: { label: "Flashcards", empty: "Inga flashcards" },
  studyQuestions: { label: "Instuderingsfrågor", empty: "Inga instuderingsfrågor" },
  quizQuestions: { label: "Klickfrågor", empty: "Inga klickfrågor" },
};

const LIMITS = { short: 200, long: 2000 };

let adminTab = "events";
let adminMessage = null; // { text, error } – visas en gång efter omritning

/* ---------- Kompisar (medlemmar) ---------- */

// Laddas från databasen när adminpanelen öppnas. Bara i Supabase-läge.
let memberState = { status: "idle", users: [], message: null }; // status: idle | loading | ok | error

async function loadMembers() {
  memberState = { ...memberState, status: "loading" };
  try {
    memberState = { status: "ok", users: await Store.rpc("list_users"), message: memberState.message };
  } catch (error) {
    console.error("Kunde inte hämta konton:", error);
    memberState = { status: "error", users: [], message: null };
  }
  if (currentRoute() === "admin") route();
}

function memberRow(user, action) {
  const label = user.name || user.email;
  const buttonText = action === "approve" ? "Godkänn" : "Ta bort åtkomst";
  const buttonClass = action === "approve" ? "primary-button small-button" : "text-button danger";
  return `
    <li class="admin-item">
      <div class="admin-item-content">
        <strong>${escapeHtml(label)}</strong>
        <span class="muted">${escapeHtml(user.email)}</span>
      </div>
      ${user.admin ? '<span class="muted small-label">Admin</span>' : `
      <button type="button" class="${buttonClass}" data-member="${escapeAttr(user.id)}" data-member-action="${action}"
        aria-label="${buttonText}: ${escapeAttr(label)}">${buttonText}</button>`}
    </li>`;
}

function renderMembers() {
  if (!Store.isOnline()) return "";
  if (memberState.status === "idle" || memberState.status === "loading") {
    return `<section class="card admin members"><h2>Kompisar</h2><p class="muted" role="status">Hämtar konton…</p></section>`;
  }
  if (memberState.status === "error") {
    return `<section class="card admin members"><h2>Kompisar</h2>
      <p class="error-text" role="status">Det gick inte att hämta kontona.</p>
      <button type="button" class="secondary-button" data-members-refresh>Försök igen</button></section>`;
  }

  const pending = memberState.users.filter((u) => !u.member && !u.admin);
  const approved = memberState.users.filter((u) => u.member || u.admin);
  const message = memberState.message;
  memberState.message = null;

  return `
    <section class="card admin members">
      <h2>Kompisar</h2>
      <p class="muted">Bara godkända kompisar kommer åt sidan. Den som skapar ett konto hamnar här och väntar på ditt godkännande.</p>
      <p class="admin-status ${message?.error ? "error" : ""}" role="status" tabindex="-1" id="member-status">${message ? escapeHtml(message.text) : ""}</p>

      <div class="admin-section">
        <h3 class="admin-heading">Väntar på godkännande (${pending.length})</h3>
        ${pending.length ? `<ul class="admin-items">${pending.map((u) => memberRow(u, "approve")).join("")}</ul>`
          : '<p class="muted">Ingen väntar just nu.</p>'}
      </div>

      <div class="admin-section">
        <h3 class="admin-heading">Godkända (${approved.length})</h3>
        <ul class="admin-items">${approved.map((u) => memberRow(u, "remove")).join("")}</ul>
      </div>

      <button type="button" class="secondary-button" data-members-refresh>Uppdatera listan</button>
    </section>`;
}

function bindMembers() {
  if (!Store.isOnline()) return;
  if (memberState.status === "idle") loadMembers();

  el.main.querySelectorAll("[data-members-refresh]").forEach((btn) => {
    btn.addEventListener("click", () => { loadMembers(); });
  });

  el.main.querySelectorAll("[data-member]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const approve = btn.dataset.memberAction === "approve";
      const user = memberState.users.find((u) => u.id === btn.dataset.member);
      if (!user) return;
      if (!approve && !window.confirm(`Ta bort ${user.name || user.email}s åtkomst till sidan?`)) return;
      btn.disabled = true;
      try {
        await Store.rpc("set_member", { target: user.id, approved: approve });
        memberState.message = { text: approve ? `${user.name || user.email} är godkänd.` : "Åtkomsten är borttagen." };
      } catch (error) {
        console.error("Kunde inte ändra medlem:", error);
        memberState.message = { text: "Det gick inte. Försök igen.", error: true };
      }
      await loadMembers();
      el.main.querySelector("#member-status")?.focus();
    });
  });
}

/* ---------- Formulär ---------- */

function field({ name, label, type = "text", required = true, textarea = false, max = LIMITS.short }) {
  const id = `f-${name}`;
  const req = required ? "required" : "";
  const input = textarea
    ? `<textarea id="${id}" name="${name}" rows="3" maxlength="${max}" ${req}></textarea>`
    : `<input id="${id}" name="${name}" type="${type}" ${type === "text" ? `maxlength="${max}"` : ""} ${req}>`;
  return `
    <div class="field">
      <label for="${id}">${label}${required ? "" : ` <span class="muted">(valfritt)</span>`}</label>
      ${input}
    </div>`;
}

// Väljer vilket prov materialet hör till.
function testSelect() {
  const tests = testsFor(state.subject);
  const selected = tests.some((t) => t.key === state.testKey) ? state.testKey : "";
  const options = tests.map((t) => `
    <option value="${escapeAttr(t.key)}" ${t.key === selected ? "selected" : ""}>
      ${escapeHtml(t.title)} – ${formatDate(t.date)}${t.past ? " (har varit)" : ""}
    </option>`).join("");
  return `
    <div class="field">
      <label for="f-testKey">Prov</label>
      <select id="f-testKey" name="testKey">
        <option value="">Inget särskilt prov</option>
        ${options}
      </select>
    </div>`;
}

function formFields(type) {
  if (MATERIAL_TYPES.includes(type)) return testSelect() + typeFields(type);
  return typeFields(type);
}

function typeFields(type) {
  switch (type) {
    case "events":
      return field({ name: "date", label: "Datum", type: "date" }) +
        field({ name: "title", label: "Vad är provet på?" });
    case "flashcards":
      return field({ name: "front", label: "Framsida (fråga eller begrepp)" }) +
        field({ name: "back", label: "Baksida (svar eller förklaring)", textarea: true, max: LIMITS.long });
    case "studyQuestions":
      return field({ name: "question", label: "Fråga" }) +
        field({ name: "answer", label: "Svar", textarea: true, max: LIMITS.long });
    case "quizQuestions": {
      const options = [0, 1, 2, 3].map((i) => `
        <div class="option-row">
          <input type="radio" id="f-correct-${i}" name="correct" value="${i}" ${i === 0 ? "checked" : ""}>
          <label for="f-correct-${i}" class="visually-hidden">Alternativ ${i + 1} är rätt svar</label>
          <label for="f-option-${i}" class="visually-hidden">Alternativ ${i + 1}</label>
          <input id="f-option-${i}" name="option${i}" type="text" maxlength="${LIMITS.short}"
            placeholder="Alternativ ${i + 1}${i < 2 ? "" : " (valfritt)"}" ${i < 2 ? "required" : ""}>
        </div>`).join("");
      return field({ name: "question", label: "Fråga" }) + `
        <fieldset class="field options">
          <legend>Svarsalternativ – markera det rätta</legend>
          ${options}
        </fieldset>`;
    }
    default:
      return "";
  }
}

// Läser och kontrollerar formuläret. Returnerar { item } eller { error, fieldName }.
function readForm(type, form) {
  const result = readTypeForm(type, form);
  if (result.error || !MATERIAL_TYPES.includes(type)) return result;

  const testKey = String(new FormData(form).get("testKey") || "");
  if (testKey && !testsFor(state.subject).some((t) => t.key === testKey)) {
    return { error: "Provet finns inte längre. Välj ett annat.", fieldName: "testKey" };
  }
  return { item: { ...result.item, testKey: testKey || null } };
}

function readTypeForm(type, form) {
  const data = new FormData(form);
  const get = (name) => String(data.get(name) || "").trim();
  const missing = (fieldName, text) => ({ error: text, fieldName });

  switch (type) {
    case "events": {
      const date = get("date");
      const title = get("title");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return missing("date", "Välj ett datum.");
      if (!title) return missing("title", "Skriv vad provet är på.");
      return { item: { date, title } };
    }
    case "flashcards": {
      const front = get("front");
      const back = get("back");
      if (!front) return missing("front", "Fyll i framsidan.");
      if (!back) return missing("back", "Fyll i baksidan.");
      return { item: { front, back } };
    }
    case "studyQuestions": {
      const question = get("question");
      const answer = get("answer");
      if (!question) return missing("question", "Skriv en fråga.");
      if (!answer) return missing("answer", "Skriv ett svar.");
      return { item: { question, answer } };
    }
    case "quizQuestions": {
      const question = get("question");
      if (!question) return missing("question", "Skriv en fråga.");
      const raw = [0, 1, 2, 3].map((i) => get(`option${i}`));
      const correctIndex = Number(get("correct"));
      if (!raw[0] || !raw[1]) return missing(raw[0] ? "option1" : "option0", "Fyll i minst två svarsalternativ.");
      if (!raw[correctIndex]) return missing(`option${correctIndex}`, "Det rätta svaret kan inte vara tomt.");
      // Ta bort tomma alternativ och räkna om vilket som är rätt.
      const options = raw.filter(Boolean);
      return { item: { question, options, correct: options.indexOf(raw[correctIndex]) } };
    }
    default:
      return { error: "Okänd typ." };
  }
}

/* ---------- Listor ---------- */

function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function testLabel(item) {
  if (!item.testKey) return `<span class="muted small-label">Inget särskilt prov</span>`;
  const test = testsFor(item.subject).find((t) => t.key === item.testKey);
  return `<span class="muted small-label">Prov: ${test ? escapeHtml(test.title) : "finns inte längre i provkalendern"}</span>`;
}

function itemContent(type, item) {
  return itemBody(type, item) + (MATERIAL_TYPES.includes(type) ? testLabel(item) : "");
}

function itemBody(type, item) {
  const e = escapeHtml;
  switch (type) {
    case "events":
      return `<strong>${e(item.title)}</strong><span class="muted">${formatDate(item.date)}</span>`;
    case "flashcards":
      return `<strong>${e(item.front)}</strong><span class="muted">${e(item.back)}</span>`;
    case "studyQuestions":
      return `<strong>${e(item.question)}</strong><span class="muted">${e(item.answer)}</span>`;
    case "quizQuestions":
      return `<strong>${e(item.question)}</strong>
        <ul class="quiz-options">${item.options.map((o, i) =>
          `<li class="${i === item.correct ? "correct" : ""}">${e(o)}${i === item.correct ? ' <span class="visually-hidden">(rätt svar)</span><span aria-hidden="true">✓</span>' : ""}</li>`).join("")}</ul>`;
    default:
      return "";
  }
}

function itemTitle(type, item) {
  return item.title || item.front || item.question || "";
}

function itemsFor(type) {
  const items = Store.list(type).filter((i) => i.subject === state.subject);
  if (type === "events") return items.sort((a, b) => a.date.localeCompare(b.date));
  return items.reverse(); // nyast först
}

/* ---------- Sidan ---------- */

function renderAdmin() {
  const subject = getSubject(state.subject);
  const items = itemsFor(adminTab);
  const message = adminMessage;
  adminMessage = null;

  const subjectButtons = SUBJECTS.map((s) => `
    <button type="button" class="pill" data-admin-subject="${s.id}" aria-pressed="${s.id === state.subject}">
      ${dot(s.color)}<span>${s.name}</span>
    </button>`).join("");

  const typeButtons = Object.entries(ADMIN_TYPES).map(([key, t]) => `
    <button type="button" class="tab" data-admin-tab="${key}" aria-pressed="${key === adminTab}">${t.label}</button>`).join("");

  const list = items.length
    ? `<ul class="admin-items">${items.map((item) => `
        <li class="admin-item">
          <div class="admin-item-content">${itemContent(adminTab, item)}</div>
          <button type="button" class="text-button danger" data-admin-delete="${item.id}"
            aria-label="Ta bort ${escapeAttr(itemTitle(adminTab, item))}">Ta bort</button>
        </li>`).join("")}</ul>`
    : `<p class="muted">${ADMIN_TYPES[adminTab].empty} i ${subject.name} än.</p>`;

  return `${renderMembers()}
    <section class="card admin">
      <h2>Adminpanel</h2>
      <p class="muted">Välj ämne och lägg till material att plugga med.
      ${state.user?.email ? "Allt sparas på nätet, så alla godkända kompisar ser det." : "Demoläge: allt sparas bara i den här webbläsaren."}</p>

      <div class="admin-section">
        <h3 class="admin-heading">Ämne</h3>
        <div class="pill-row" role="group" aria-label="Ämne">${subjectButtons}</div>
      </div>

      <div class="admin-section">
        <h3 class="admin-heading">Typ av material</h3>
        <div class="tab-row" role="group" aria-label="Typ av material">${typeButtons}</div>
      </div>

      <form id="admin-form" class="admin-form" novalidate>
        <h3 class="admin-heading">${ADMIN_TYPES[adminTab].label}: lägg till i ${dot(subject.color)} ${subject.name}</h3>
        ${formFields(adminTab)}
        <button type="submit" class="primary-button">Lägg till</button>
        <p id="admin-status" class="admin-status ${message?.error ? "error" : ""}" role="status" tabindex="-1">${message ? escapeHtml(message.text) : ""}</p>
      </form>

      <div class="admin-section">
        <h3 class="admin-heading">${ADMIN_TYPES[adminTab].label} i ${subject.name} (${items.length})</h3>
        ${list}
      </div>
    </section>`;
}

function showStatus(text, isError) {
  const status = el.main.querySelector("#admin-status");
  status.textContent = text;
  status.classList.toggle("error", isError);
}

function bindAdmin() {
  bindMembers();

  el.main.querySelectorAll("[data-admin-subject]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSubject(btn.dataset.adminSubject);
      el.main.querySelector(`[data-admin-subject="${btn.dataset.adminSubject}"]`)?.focus();
    });
  });

  el.main.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adminTab = btn.dataset.adminTab;
      route();
      el.main.querySelector(`[data-admin-tab="${adminTab}"]`)?.focus();
    });
  });

  el.main.querySelectorAll("[data-admin-delete]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!window.confirm("Vill du ta bort det här? Det går inte att ångra.")) return;
      btn.disabled = true;
      try {
        await Store.remove(adminTab, btn.dataset.adminDelete);
        adminMessage = { text: "Borttaget." };
        renderTestPicker();
        route();
      } catch (error) {
        console.error("Kunde inte ta bort:", error);
        btn.disabled = false;
        showStatus("Det gick inte att ta bort. Försök igen.", true);
      }
      el.main.querySelector("#admin-status")?.focus();
    });
  });

  const form = el.main.querySelector("#admin-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    form.querySelectorAll("[aria-invalid]").forEach((f) => f.removeAttribute("aria-invalid"));

    const result = readForm(adminTab, form);
    if (result.error) {
      showStatus(result.error, true);
      const bad = result.fieldName && form.elements[result.fieldName];
      if (bad) { bad.setAttribute("aria-invalid", "true"); bad.focus(); }
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    showStatus("Sparar…", false);
    try {
      await Store.add(adminTab, { ...result.item, subject: state.subject });
    } catch (error) {
      // Behåll det som är ifyllt så att man kan försöka igen.
      console.error("Kunde inte spara:", error);
      submit.disabled = false;
      showStatus("Det gick inte att spara. Kontrollera internet och försök igen.", true);
      return;
    }
    adminMessage = { text: "Tillagt!" };
    renderTestPicker();
    route();
    el.main.querySelector("#admin-form input, #admin-form textarea, #admin-form select")?.focus();
  });
}
