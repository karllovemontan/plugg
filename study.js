// Pluggsidorna: Flashcards, Instuderingsfrågor och Klickfrågor.
// Visar materialet för valt prov plus ämnets material som inte hör till något särskilt prov.
// Använder state, getSubject, dot, escapeHtml, currentTest, testLine och route från app.js.

// Sidans läge (vilket kort, vilka svar som visas osv.). Nollställs när prov eller sida byts.
let study = { key: null };

function studyKey(page) {
  return `${page}|${state.subject}|${state.testKey || ""}`;
}

function studyItems(type) {
  return Store.list(type).filter((item) =>
    item.subject === state.subject && (!item.testKey || item.testKey === state.testKey));
}

// Startar om sidans läge om man har bytt ämne, prov eller sida.
function ensureStudy(page, type, extra) {
  const items = studyItems(type);
  // Nyckeln innehåller även materialets id:n, så nytt material i adminpanelen syns direkt.
  const key = `${studyKey(page)}|${items.map((i) => i.id).join(",")}`;
  if (study.key !== key) study = { key, items, ...extra(items) };
  return study;
}

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function studyHeader(title) {
  const s = getSubject(state.subject);
  return `
    <h2>${title} ${dot(s.color)} <span class="muted">${s.name}</span></h2>
    <p>${testLine()}</p>`;
}

function emptyStudy(title, what) {
  const adminHint = state.user?.isAdmin
    ? `<p><a class="link" href="#/admin">Lägg till ${what} i adminpanelen</a></p>`
    : "";
  return `
    <section class="card">
      ${studyHeader(title)}
      <p class="muted">Det finns inga ${what} för det här provet än.</p>
      ${adminHint}
    </section>`;
}

// Ritar om sidan och sätter tillbaka fokus på samma knapp.
function rerender(focusSelector) {
  route();
  if (focusSelector) el.main.querySelector(focusSelector)?.focus();
}

/* ---------- Flashcards ---------- */

function renderFlashcards() {
  const s = ensureStudy("flashcards", "flashcards", (items) => ({ order: items, index: 0, flipped: false }));
  if (!s.order.length) return emptyStudy("Flashcards", "flashcards");

  const card = s.order[s.index];
  const side = s.flipped ? "Baksida" : "Framsida";
  const text = s.flipped ? card.back : card.front;

  return `
    <section class="card">
      ${studyHeader("Flashcards")}
      <p class="muted study-count">Kort ${s.index + 1} av ${s.order.length}</p>
      <button type="button" class="flashcard ${s.flipped ? "flipped" : ""}" data-study="flip"
        aria-label="${side}: ${escapeAttr(text)}. Tryck för att vända kortet.">
        <span class="flashcard-side" aria-hidden="true">${side}</span>
        <span class="flashcard-text" aria-hidden="true">${escapeHtml(text)}</span>
        <span class="flashcard-hint" aria-hidden="true">Tryck för att vända</span>
      </button>
      <div class="study-controls">
        <button type="button" class="secondary-button" data-study="prev" ${s.index === 0 ? "disabled" : ""}>‹ Föregående</button>
        <button type="button" class="secondary-button" data-study="shuffle">Blanda</button>
        <button type="button" class="secondary-button" data-study="next" ${s.index === s.order.length - 1 ? "disabled" : ""}>Nästa ›</button>
      </div>
    </section>`;
}

function bindFlashcards() {
  el.main.querySelectorAll("[data-study]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.study;
      if (action === "flip") study.flipped = !study.flipped;
      if (action === "prev" && study.index > 0) { study.index--; study.flipped = false; }
      if (action === "next" && study.index < study.order.length - 1) { study.index++; study.flipped = false; }
      if (action === "shuffle") { study.order = shuffled(study.order); study.index = 0; study.flipped = false; }
      rerender();
      // Behåll fokus på samma knapp. Blev den inaktiverad (första/sista kortet) får kortet fokus.
      const again = el.main.querySelector(`[data-study="${action}"]`);
      (again && !again.disabled ? again : el.main.querySelector('[data-study="flip"]'))?.focus();
    });
  });
}

/* ---------- Instuderingsfrågor ---------- */
// En fråga i taget: skriv ditt svar, jämför med facit och bedöm själv om du kunde det.

function freshQuestionRound(order) {
  return { order, index: 0, draft: "", revealed: false, results: [] };
}

function renderStudyQuestions() {
  const s = ensureStudy("instuderingsfragor", "studyQuestions", (items) => freshQuestionRound(items));
  if (!s.items.length) return emptyStudy("Instuderingsfrågor", "instuderingsfrågor");

  // Sammanfattning när alla frågor är besvarade.
  if (s.index >= s.order.length) {
    const known = s.results.filter((r) => r.knew).length;
    const missed = s.results.filter((r) => !r.knew);
    const missedList = missed.length
      ? `<p class="muted">Frågor att öva mer på:</p>
         <ul class="missed-list">${missed.map((r) => `<li>${escapeHtml(r.item.question)}</li>`).join("")}</ul>`
      : `<p class="muted">Du kunde alla – snyggt!</p>`;
    return `
      <section class="card">
        ${studyHeader("Instuderingsfrågor")}
        <div class="quiz-result" role="status">
          <p class="quiz-score">Du kunde ${known} av ${s.order.length}</p>
        </div>
        ${missedList}
        <div class="study-controls start">
          ${missed.length ? `<button type="button" class="primary-button" data-qa="missed">Öva på de jag missade</button>` : ""}
          <button type="button" class="secondary-button" data-qa="restart">Börja om</button>
          <button type="button" class="secondary-button" data-qa="shuffle">Börja om i blandad ordning</button>
        </div>
      </section>`;
  }

  const q = s.order[s.index];
  const answerBlock = s.revealed
    ? `<div class="compare">
         <div>
           <p class="compare-label">Ditt svar</p>
           <div class="answer mine">${s.draft.trim() ? escapeHtml(s.draft) : '<span class="muted">Du skrev inget svar.</span>'}</div>
         </div>
         <div>
           <p class="compare-label">Facit</p>
           <div class="answer">${escapeHtml(q.answer)}</div>
         </div>
       </div>
       <p class="self-check-label" id="self-check-label">Kunde du det?</p>
       <div class="study-controls start" role="group" aria-labelledby="self-check-label">
         <button type="button" class="primary-button" data-qa="knew">Ja, jag kunde det</button>
         <button type="button" class="secondary-button" data-qa="missed-one">Inte riktigt</button>
       </div>`
    : `<form id="qa-form" class="qa-form">
         <label for="qa-answer" class="compare-label">Ditt svar</label>
         <textarea id="qa-answer" rows="4" maxlength="2000" placeholder="Skriv ditt svar här…">${escapeHtml(s.draft)}</textarea>
         <div class="study-controls start">
           <button type="submit" class="primary-button">Visa svar</button>
         </div>
         <p class="muted small-label">Tips: ⌘/Ctrl + Enter visar svaret.</p>
       </form>`;

  return `
    <section class="card">
      ${studyHeader("Instuderingsfrågor")}
      <p class="muted study-count">Fråga ${s.index + 1} av ${s.order.length}</p>
      <p class="quiz-question" id="qa-question">${escapeHtml(q.question)}</p>
      <div role="status" class="visually-hidden">${s.revealed ? "Facit visas." : ""}</div>
      ${answerBlock}
    </section>`;
}

function bindStudyQuestions() {
  const form = el.main.querySelector("#qa-form");
  if (form) {
    const textarea = form.querySelector("#qa-answer");
    textarea.addEventListener("input", () => { study.draft = textarea.value; });
    textarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      study.draft = textarea.value;
      study.revealed = true;
      rerender('[data-qa="knew"]');
    });
  }

  el.main.querySelectorAll("[data-qa]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.qa;
      if (action === "knew" || action === "missed-one") {
        study.results.push({ item: study.order[study.index], knew: action === "knew" });
        study.index++;
        study.draft = "";
        study.revealed = false;
      }
      if (action === "restart") Object.assign(study, freshQuestionRound(study.items));
      if (action === "shuffle") Object.assign(study, freshQuestionRound(shuffled(study.items)));
      if (action === "missed") Object.assign(study, freshQuestionRound(study.results.filter((r) => !r.knew).map((r) => r.item)));
      rerender("#qa-answer, [data-qa]");
    });
  });
}

/* ---------- Klickfrågor ---------- */

// Blandar svarsalternativen i varje fråga, så att rätt svar inte hamnar på samma ställe varje gång.
// Originalet i databasen ändras inte – bara kopian som visas.
function withShuffledOptions(questions) {
  return questions.map((q) => {
    const order = shuffled(q.options.map((_, i) => i));
    return { ...q, options: order.map((i) => q.options[i]), correct: order.indexOf(q.correct) };
  });
}

function renderQuiz() {
  const s = ensureStudy("klickfragor", "quizQuestions", (items) => ({ order: withShuffledOptions(items), index: 0, picked: null, score: 0 }));
  if (!s.order.length) return emptyStudy("Klickfrågor", "klickfrågor");

  // Resultat när alla frågor är besvarade.
  if (s.index >= s.order.length) {
    const total = s.order.length;
    const praise = s.score === total ? "Alla rätt – snyggt!" : s.score >= total / 2 ? "Bra jobbat!" : "Fortsätt öva, du fixar det!";
    return `
      <section class="card">
        ${studyHeader("Klickfrågor")}
        <div class="quiz-result" role="status">
          <p class="quiz-score">Du fick ${s.score} av ${total} rätt</p>
          <p class="muted">${praise}</p>
        </div>
        <div class="study-controls start">
          <button type="button" class="primary-button" data-quiz="restart">Börja om</button>
          <button type="button" class="secondary-button" data-quiz="shuffle">Börja om i blandad ordning</button>
        </div>
      </section>`;
  }

  const q = s.order[s.index];
  const answered = s.picked !== null;
  const options = q.options.map((option, i) => {
    let cls = "";
    let note = "";
    if (answered && i === q.correct) { cls = "correct"; note = '<span class="visually-hidden"> (rätt svar)</span>'; }
    else if (answered && i === s.picked) { cls = "wrong"; note = '<span class="visually-hidden"> (ditt svar)</span>'; }
    return `
      <li><button type="button" class="quiz-option ${cls}" data-option="${i}" ${answered ? "disabled" : ""}>
        ${escapeHtml(option)}${note}
      </button></li>`;
  }).join("");

  const isRight = answered && s.picked === q.correct;
  const feedback = answered
    ? `<p class="quiz-feedback ${isRight ? "right" : "wrong"}">${isRight ? "Rätt!" : `Fel – rätt svar är ${escapeHtml(q.options[q.correct])}.`}</p>`
    : "";
  const last = s.index === s.order.length - 1;

  return `
    <section class="card">
      ${studyHeader("Klickfrågor")}
      <p class="muted study-count">Fråga ${s.index + 1} av ${s.order.length} · ${s.score} rätt hittills</p>
      <p class="quiz-question">${escapeHtml(q.question)}</p>
      <ul class="quiz-list">${options}</ul>
      <div role="status">${feedback}</div>
      ${answered ? `<div class="study-controls start"><button type="button" class="primary-button" data-quiz="next">${last ? "Se resultat" : "Nästa fråga ›"}</button></div>` : ""}
    </section>`;
}

function bindQuiz() {
  el.main.querySelectorAll("[data-option]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (study.picked !== null) return;
      study.picked = Number(btn.dataset.option);
      if (study.picked === study.order[study.index].correct) study.score++;
      rerender('[data-quiz="next"]');
    });
  });
  el.main.querySelectorAll("[data-quiz]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.quiz;
      if (action === "next") { study.index++; study.picked = null; }
      if (action === "restart" || action === "shuffle") {
        study.order = withShuffledOptions(action === "shuffle" ? shuffled(study.items) : study.items);
        study.index = 0; study.picked = null; study.score = 0;
      }
      rerender('[data-option="0"], [data-quiz="restart"]');
    });
  });
}
