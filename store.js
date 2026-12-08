// Lagring av innehållet som admin lägger ut.
// Just nu sparas allt i webbläsaren (localStorage), så bara du ser det.
// När Firebase är inställt byts innehållet i den här filen mot Firestore –
// resten av sidan använder bara Store.list / Store.add / Store.remove.

const Store = (() => {
  const KEY = "plugg-data";
  const COLLECTIONS = ["events", "flashcards", "studyQuestions", "quizQuestions"];

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY)) || {};
      COLLECTIONS.forEach((c) => { if (!Array.isArray(data[c])) data[c] = []; });
      return data;
    } catch (_) {
      return Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
    }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function assertCollection(name) {
    if (!COLLECTIONS.includes(name)) throw new Error(`Okänd samling: ${name}`);
  }

  function newId() {
    return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  return {
    list(name) {
      assertCollection(name);
      return load()[name];
    },
    add(name, item) {
      assertCollection(name);
      const data = load();
      const saved = { ...item, id: newId(), createdAt: new Date().toISOString() };
      data[name].push(saved);
      if (!save(data)) throw new Error("Kunde inte spara");
      return saved;
    },
    remove(name, id) {
      assertCollection(name);
      const data = load();
      data[name] = data[name].filter((item) => item.id !== id);
      if (!save(data)) throw new Error("Kunde inte spara");
    },
  };
})();
