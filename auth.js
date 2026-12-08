// Inloggning med e-post och lösenord via Supabase.
// Tills supabase-config.js är ifylld körs ett demoläge med en låtsasinloggning.
import { supabaseConfig } from "./supabase-config.js";

// Supabase-biblioteket ligger i repot (kontrollerat mot npm), så sidan är inte beroende av en extern CDN.
const SUPABASE_SCRIPT = "vendor/supabase-js-2.49.4/supabase.js";
const DEMO_KEY = "plugg-demo-user";
const MIN_PASSWORD = 8;

const el = {
  loginScreen: document.getElementById("login-screen"),
  loginForm: document.getElementById("login-form"),
  nameField: document.getElementById("name-field"),
  name: document.getElementById("login-name"),
  email: document.getElementById("login-email"),
  password: document.getElementById("login-password"),
  passwordHint: document.getElementById("password-hint"),
  submit: document.getElementById("login-submit"),
  modeButton: document.getElementById("login-mode"),
  demoButton: document.getElementById("demo-button"),
  loginMessage: document.getElementById("login-message"),
  app: document.getElementById("app"),
  userName: document.getElementById("user-name"),
  waitingScreen: document.getElementById("waiting-screen"),
  waitingName: document.getElementById("waiting-name"),
  waitingCheck: document.getElementById("waiting-check"),
  waitingLogout: document.getElementById("waiting-logout"),
  waitingMessage: document.getElementById("waiting-message"),
  logoutButton: document.getElementById("logout-button"),
};

// Begripliga felmeddelanden utan tekniska detaljer.
const ERROR_MESSAGES = {
  invalid_credentials: "Fel e-post eller lösenord.",
  user_already_exists: "Det finns redan ett konto med den e-postadressen. Logga in i stället.",
  email_exists: "Det finns redan ett konto med den e-postadressen. Logga in i stället.",
  weak_password: `Lösenordet är för svagt. Använd minst ${MIN_PASSWORD} tecken.`,
  email_not_confirmed: "E-postadressen är inte bekräftad än. Kolla din inkorg.",
  over_email_send_rate_limit: "För många försök just nu. Vänta en stund och försök igen.",
  over_request_rate_limit: "För många försök just nu. Vänta en stund och försök igen.",
  signup_disabled: "Det går inte att skapa nya konton just nu.",
};

function friendlyError(error) {
  if (error?.code && ERROR_MESSAGES[error.code]) return ERROR_MESSAGES[error.code];
  if (error?.name === "AuthRetryableFetchError" || error instanceof TypeError) {
    return "Ingen anslutning. Kontrollera internet och försök igen.";
  }
  return "Något gick fel. Försök igen.";
}

function showMessage(text, isError = false) {
  el.loginMessage.textContent = text;
  el.loginMessage.classList.toggle("error-text", isError);
}

function showLogin(message = "", isError = false) {
  setCurrentUser(null); // från app.js
  el.app.hidden = true;
  el.waitingScreen.hidden = true;
  el.loginScreen.hidden = false;
  showMessage(message, isError);
}

function showApp({ name, email, isAdmin }) {
  el.userName.textContent = name || email || "Okänd användare";
  el.loginScreen.hidden = true;
  el.waitingScreen.hidden = true;
  el.app.hidden = false;
  setCurrentUser({ name, email, isAdmin }); // från app.js – ritar om sidan
}

function afterLogout() {
  closeMenu({ returnFocus: false }); // från app.js
  el.email.focus();
}

/* ---------- Demoläge (ingen riktig inloggning) ---------- */

function startDemo() {
  const demoUser = { name: "Demoanvändare", email: "", isAdmin: true };
  const note = "Demoläge: Supabase är inte inställt, så allt sparas bara i den här webbläsaren.";
  const readDemo = () => { try { return localStorage.getItem(DEMO_KEY) === "1"; } catch (_) { return false; } };
  const writeDemo = (on) => {
    try { on ? localStorage.setItem(DEMO_KEY, "1") : localStorage.removeItem(DEMO_KEY); } catch (_) { /* ignorera */ }
  };

  Store.useLocal();
  el.demoButton.hidden = false;
  if (readDemo()) showApp(demoUser);
  else showLogin(note);

  el.demoButton.addEventListener("click", () => { writeDemo(true); showApp(demoUser); });
  el.logoutButton.addEventListener("click", () => {
    writeDemo(false);
    showLogin(note);
    closeMenu({ returnFocus: false });
    el.demoButton.focus();
  });
}

/* ---------- Riktig inloggning med Supabase ---------- */

// Laddar biblioteket först när det behövs (demoläget klarar sig utan).
function loadSupabaseLibrary() {
  if (window.supabase?.createClient) return Promise.resolve(window.supabase);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SUPABASE_SCRIPT;
    script.onload = () => (window.supabase?.createClient ? resolve(window.supabase) : reject(new Error("Supabase saknas")));
    script.onerror = () => reject(new Error("Kunde inte ladda Supabase"));
    document.head.appendChild(script);
  });
}

async function startSupabase() {
  let createClient;
  try {
    ({ createClient } = await loadSupabaseLibrary());
  } catch (error) {
    showMessage("Det gick inte att ladda inloggningen. Kontrollera internet och ladda om sidan.", true);
    console.error("Kunde inte ladda Supabase:", error);
    return;
  }

  const supabase = createClient(supabaseConfig.url, supabaseConfig.publishableKey);
  let signUpMode = false;
  let currentUserId = null;

  function setMode(signUp) {
    signUpMode = signUp;
    el.nameField.hidden = !signUp;
    el.passwordHint.hidden = !signUp;
    el.password.autocomplete = signUp ? "new-password" : "current-password";
    el.submit.textContent = signUp ? "Skapa konto" : "Logga in";
    el.modeButton.textContent = signUp ? "Har du redan ett konto? Logga in" : "Inget konto? Skapa ett";
    showMessage("");
  }

  function showWaiting(user) {
    setCurrentUser(null);
    el.app.hidden = true;
    el.loginScreen.hidden = true;
    el.waitingScreen.hidden = false;
    el.waitingName.textContent = user.user_metadata?.name || user.email || "";
    el.waitingMessage.textContent = "";
  }

  // Kontrollerar om man är godkänd, hämtar material och visar sidan.
  async function enter(user, { force = false } = {}) {
    if (user.id === currentUserId && !force) return; // redan inne (t.ex. när sessionen förnyas)
    currentUserId = user.id;
    showMessage("Hämtar material…");
    try {
      const { data: isMember, error: memberError } = await supabase.rpc("is_member");
      if (memberError) throw memberError;
      if (!isMember) {
        showWaiting(user);
        return false;
      }
      const [{ data: adminRows, error: adminError }] = await Promise.all([
        supabase.from("admins").select("user_id").eq("user_id", user.id),
        Store.useSupabase(supabase),
      ]);
      if (adminError) throw adminError;
      showApp({
        name: user.user_metadata?.name || "",
        email: user.email,
        isAdmin: adminRows.length > 0,
      });
      return true;
    } catch (error) {
      console.error("Kunde inte hämta material:", error);
      currentUserId = null;
      showLogin("Det gick inte att hämta materialet. Ladda om sidan och försök igen.", true);
    }
  }

  el.loginForm.hidden = false;
  setMode(false);

  supabase.auth.onAuthStateChange((event, session) => {
    // Supabase rekommenderar att inte vänta på andra anrop direkt i den här funktionen.
    if (session?.user) setTimeout(() => enter(session.user), 0);
    else {
      currentUserId = null;
      Store.clear();
      showLogin();
    }
  });

  el.modeButton.addEventListener("click", () => setMode(!signUpMode));

  el.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    [el.name, el.email, el.password].forEach((f) => f.removeAttribute("aria-invalid"));

    const name = el.name.value.trim();
    const email = el.email.value.trim();
    const password = el.password.value;

    const fail = (field, text) => { field.setAttribute("aria-invalid", "true"); field.focus(); showMessage(text, true); };
    if (signUpMode && !name) return fail(el.name, "Skriv ditt namn.");
    if (!el.email.checkValidity() || !email) return fail(el.email, "Skriv en giltig e-postadress.");
    if (password.length < (signUpMode ? MIN_PASSWORD : 1)) {
      return fail(el.password, signUpMode ? `Lösenordet måste vara minst ${MIN_PASSWORD} tecken.` : "Skriv ditt lösenord.");
    }

    el.submit.disabled = true;
    showMessage(signUpMode ? "Skapar konto…" : "Loggar in…");
    try {
      if (signUpMode) {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
        if (error) throw error;
        // Om Supabase kräver bekräftelse via e-post finns ingen session än.
        if (!data.session) showMessage("Kontot är skapat. Bekräfta din e-post via länken i inkorgen och logga sedan in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      el.password.value = "";
    } catch (error) {
      console.error("Inloggning misslyckades:", error.code || error.name);
      showMessage(friendlyError(error), true);
    } finally {
      el.submit.disabled = false;
    }
  });

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Utloggning misslyckades:", error.code);
    afterLogout();
  }

  el.logoutButton.addEventListener("click", logout);
  el.waitingLogout.addEventListener("click", logout);

  el.waitingCheck.addEventListener("click", async () => {
    const { data } = await supabase.auth.getUser();
    if (!data?.user) return;
    el.waitingCheck.disabled = true;
    const approved = await enter(data.user, { force: true });
    el.waitingCheck.disabled = false;
    if (approved === false) el.waitingMessage.textContent = "Inte godkänd än. Försök igen lite senare.";
  });
}

const isConfigured = Boolean(supabaseConfig.url && supabaseConfig.publishableKey);

if (isConfigured) startSupabase();
else startDemo();
