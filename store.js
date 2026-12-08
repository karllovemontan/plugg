// Lagring av innehållet som admin lägger ut.
// Två lägen:
//   * Supabase (när man är inloggad på riktigt): allt sparas i databasen och alla ser samma material.
//   * Lokalt (demoläge): allt sparas i webbläsaren (localStorage), så bara du ser det.
// Resten av sidan använder Store.list (direkt, från minnet) och Store.add / Store.remove (väntar på servern).

const Store = (() => {
  const LOCAL_KEY = "plugg-data";
  const COLLECTIONS = ["events", "flashcards", "studyQuestions", "quizQuestions"];

  let client = null; // Supabase-klienten, eller null i demoläge
  let cache = emptyCache();

  function emptyCache() {
    return Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
  }

  function assertCollection(name) {
    if (!COLLECTIONS.includes(name)) throw new Error(`Okänd samling: ${name}`);
  }

  /* ---------- Lokalt läge ---------- */

  function loadLocal() {
    try {
      const data = JSON.parse(localStorage.getItem(LOCAL_KEY)) || {};
      const result = emptyCache();
      COLLECTIONS.forEach((c) => { if (Array.isArray(data[c])) result[c] = data[c]; });
      return result;
    } catch (_) {
      return emptyCache();
    }
  }

  function saveLocal() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(cache));
    } catch (_) {
      throw new Error("Kunde inte spara");
    }
  }

  function newLocalId() {
    return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  /* ---------- Supabase ---------- */

  // En rad i databasen → samma form som resten av sidan använder.
  function fromRow(row) {
    return { ...row.data, id: row.id, subject: row.subject, createdAt: row.created_at };
  }

  return {
    // Byt till Supabase och hämta allt material.
    async useSupabase(supabaseClient) {
      client = supabaseClient;
      await this.refresh();
    },

    // Byt till demoläge (material i webbläsaren).
    useLocal() {
      client = null;
      cache = loadLocal();
    },

    // Töm minnet, t.ex. vid utloggning.
    clear() {
      cache = emptyCache();
    },

    async refresh() {
      if (!client) { cache = loadLocal(); return; }
      const { data, error } = await client
        .from("items")
        .select("id, collection, subject, data, created_at")
        .order("created_at", { ascending: true });
      if (error) throw error;
      const next = emptyCache();
      data.forEach((row) => { if (next[row.collection]) next[row.collection].push(fromRow(row)); });
      cache = next;
    },

    list(name) {
      assertCollection(name);
      return [...cache[name]];
    },

    async add(name, item) {
      assertCollection(name);
      const { subject, ...rest } = item;

      if (!client) {
        const saved = { ...item, id: newLocalId(), createdAt: new Date().toISOString() };
        cache[name].push(saved);
        saveLocal();
        return saved;
      }

      const { data, error } = await client
        .from("items")
        .insert({ collection: name, subject, data: rest })
        .select("id, collection, subject, data, created_at")
        .single();
      if (error) throw error;
      const saved = fromRow(data);
      cache[name].push(saved);
      return saved;
    },

    // Anropar en databasfunktion (t.ex. list_users). Bara i Supabase-läge.
    async rpc(fn, args) {
      if (!client) throw new Error("Inte ansluten till Supabase");
      const { data, error } = await client.rpc(fn, args);
      if (error) throw error;
      return data;
    },

    isOnline() {
      return Boolean(client);
    },

    async remove(name, id) {
      assertCollection(name);
      if (client) {
        // Om reglerna nekar borttagningen blir inget fel, bara noll rader. Kontrollera därför svaret.
        const { data, error } = await client.from("items").delete().eq("id", id).select("id");
        if (error) throw error;
        if (!data.length) throw new Error("Inget togs bort");
      }
      cache[name] = cache[name].filter((item) => item.id !== id);
      if (!client) saveLocal();
    },
  };
})();

// Demoläge tills auth.js eventuellt byter till Supabase.
Store.useLocal();
