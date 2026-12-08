// Google-inloggning via Firebase Authentication.
// Tills firebase-config.js är ifylld körs ett demoläge med en låtsasinloggning.
import { firebaseConfig, adminEmails } from "./firebase-config.js";

const FIREBASE_VERSION = "10.12.2";
const DEMO_KEY = "plugg-demo-user";
const DEMO_USER = { displayName: "Demoanvändare", photoURL: null, isDemo: true };

const el = {
  loginScreen: document.getElementById("login-screen"),
  loginButton: document.getElementById("login-button"),
  loginMessage: document.getElementById("login-message"),
  app: document.getElementById("app"),
  avatar: document.getElementById("user-avatar"),
  userName: document.getElementById("user-name"),
  logoutButton: document.getElementById("logout-button"),
};

// Begripliga felmeddelanden utan tekniska detaljer.
const ERROR_MESSAGES = {
  "auth/popup-closed-by-user": "Inloggningen avbröts.",
  "auth/cancelled-popup-request": "Inloggningen avbröts.",
  "auth/popup-blocked": "Webbläsaren blockerade inloggningsfönstret. Tillåt popup-fönster och försök igen.",
  "auth/network-request-failed": "Ingen anslutning. Kontrollera internet och försök igen.",
  "auth/unauthorized-domain": "Den här adressen är inte godkänd i Firebase än.",
};

function showMessage(text) {
  el.loginMessage.textContent = text;
}

// Berättar för app.js vem som är inloggad (null = utloggad).
function publishUser(user) {
  if (!user) { setCurrentUser(null); return; }
  const email = (user.email || "").toLowerCase();
  const isAdmin = Boolean(user.isDemo) || adminEmails.some((a) => a.toLowerCase() === email);
  setCurrentUser({ name: user.displayName || user.email || "Okänd användare", email, isAdmin });
}

function showLogin() {
  publishUser(null);
  el.app.hidden = true;
  el.loginScreen.hidden = false;
  el.loginButton.disabled = false;
}

function showApp(user) {
  const name = user.displayName || user.email || "Okänd användare";
  el.userName.textContent = name;

  if (user.photoURL) {
    el.avatar.src = user.photoURL;
    el.avatar.alt = `Inloggad som ${name}`;
    el.avatar.hidden = false;
  } else {
    el.avatar.hidden = true;
  }

  publishUser(user);
  el.loginScreen.hidden = true;
  el.app.hidden = false;
}

function afterLogout() {
  closeMenu({ returnFocus: false }); // från app.js
  el.loginButton.focus();
}

/* ---------- Demoläge (ingen riktig inloggning) ---------- */

function readDemo() {
  try { return localStorage.getItem(DEMO_KEY) === "1"; } catch (_) { return false; }
}

function writeDemo(loggedIn) {
  try {
    if (loggedIn) localStorage.setItem(DEMO_KEY, "1");
    else localStorage.removeItem(DEMO_KEY);
  } catch (_) { /* ignorera */ }
}

function startDemo() {
  const demoNote = "Demoläge: inloggningen är på låtsas tills Firebase är inställt.";

  if (readDemo()) showApp(DEMO_USER);
  else { showLogin(); showMessage(demoNote); }

  el.loginButton.addEventListener("click", () => {
    writeDemo(true);
    showApp(DEMO_USER);
  });

  el.logoutButton.addEventListener("click", () => {
    writeDemo(false);
    showLogin();
    showMessage(demoNote);
    afterLogout();
  });
}

/* ---------- Riktig inloggning med Firebase ---------- */

async function startFirebase() {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  let firebaseApp, firebaseAuth;
  try {
    [firebaseApp, firebaseAuth] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
    ]);
  } catch (error) {
    showMessage("Det gick inte att ladda inloggningen. Kontrollera internet och ladda om sidan.");
    console.error("Kunde inte ladda Firebase:", error);
    return;
  }

  const { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } = firebaseAuth;
  const auth = getAuth(firebaseApp.initializeApp(firebaseConfig));
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  onAuthStateChanged(auth, (user) => {
    if (user) showApp(user);
    else { showLogin(); showMessage(""); }
  });

  el.loginButton.addEventListener("click", async () => {
    el.loginButton.disabled = true;
    showMessage("Loggar in…");
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      showMessage(ERROR_MESSAGES[error.code] || "Det gick inte att logga in. Försök igen.");
      console.error("Inloggning misslyckades:", error.code);
      el.loginButton.disabled = false;
    }
  });

  el.logoutButton.addEventListener("click", async () => {
    try {
      await signOut(auth);
      afterLogout();
    } catch (error) {
      console.error("Utloggning misslyckades:", error.code);
    }
  });
}

const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId);

if (isConfigured) startFirebase();
else startDemo();
