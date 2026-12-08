// Inställningar från ditt Firebase-projekt (Projektinställningar → Dina appar → Webbapp).
// De här värdena är inte hemliga – de är gjorda för att ligga i webbsidan.
// Skyddet av data sköts av Firebase-reglerna, som vi sätter upp med adminpanelen.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: "",
};

// Google-konton (e-post) som får använda adminpanelen.
// Obs: det här styr bara vad som visas. Det riktiga skyddet blir Firestore-reglerna.
export const adminEmails = [
  // "din.adress@gmail.com",
];
