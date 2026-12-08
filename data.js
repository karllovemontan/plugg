// Data för sidan.

// Ämnen och deras färger på plupparna.
const SUBJECTS = [
  { id: "so", name: "SO", color: "#1f9d55" },
  { id: "matte", name: "Matte", color: "#f2c200" },
  { id: "engelska", name: "Engelska", color: "#2563eb" },
  { id: "no", name: "NO", color: "#111111" },
  { id: "svenska", name: "Svenska", color: "#dc2626" },
];

// Prov, flashcards och frågor läggs ut via adminpanelen och sparas i store.js.

// Skolans provkalender (Google Kalkylark som är delat med alla som har länken).
const SCHEDULE_SHEET = {
  id: "1LrBRRntRXWxUog1D1OlyYCs3Qm-PMcOknpe7yn97iqg",
  gid: "0",
};

// Ord som avgör vilket ämne ett prov i provkalendern hör till.
// "words" måste matcha ett helt ord, "prefixes" räcker att ordet börjar med.
// Prov som inte matchar något får en grå plupp (t.ex. idrott, musik, moderna språk).
const SUBJECT_KEYWORDS = {
  matte: { words: ["ma"], prefixes: ["matematik", "matte"] },
  engelska: { words: ["en", "eng"], prefixes: ["engelsk"] },
  svenska: { words: ["sv"], prefixes: ["svensk"] },
  no: { words: ["no"], prefixes: ["biologi", "fysik", "kemi", "teknik"] },
  so: { words: ["so", "sam", "valet"], prefixes: ["geografi", "historia", "religion", "samhäll"] },
};
