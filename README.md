# Plugg

En pluggsida för mig och mina kompisar: kalender, flashcards, instuderingsfrågor och klickfrågor.

## Starta lokalt

```bash
cd plugg
python3 -m http.server 8765
```

Öppna sedan http://localhost:8765. Sidan måste köras via en server och inte som en fil (`file://`), annars fungerar inte inloggningen.

## Supabase (inloggning och databas)

Sidan använder Supabase-projektet `plugg`. Inloggningen sker med e-post och lösenord.

1. **Databasen:** kör `supabase/setup.sql` i Supabase → **SQL Editor**. Den skapar tabellerna och reglerna.
2. **Ingen bekräftelse via e-post:** stäng av **Authentication → Sign In / Providers → Email → Confirm email**. Supabase gratis-mejl tillåter bara några få mejl per timme.
3. **Gör dig till admin:** skapa ditt konto på sidan och kör sedan raden längst ner i `setup.sql` med din e-postadress.
4. Uppgifterna för projektet finns i `supabase-config.js`. Töm dem för att köra sidan i demoläge.

## Filer

- `index.html` innehåller sidans struktur och inloggningsskärmen.
- `styles.css` styr utseendet. Färgerna ligger överst i filen.
- `app.js` styr menyn, sidorna, kalendern, ämnesväljaren och provväljaren.
- `study.js` innehåller pluggsidorna: Flashcards, Instuderingsfrågor och Klickfrågor.
- `admin.js` är adminpanelen där material läggs ut per ämne och prov.
- `store.js` sparar materialet i Supabase, eller i webbläsaren i demoläge.
- `sheet.js` läser in provkalendern från skolans Google Kalkylark.
- `auth.js` sköter inloggningen med e-post och lösenord via Supabase, med ett demoläge om Supabase inte är inställt.
- `supabase-config.js` innehåller projektets adress och publika nyckel.
- `supabase/setup.sql` skapar databasen och reglerna för vem som får göra vad.
- `data.js` innehåller ämnen, länken till provkalendern och orden som avgör ämnen.

## Säkerhet

- Bara inloggade kan läsa materialet. Bara de som finns i tabellen `admins` kan lägga till eller ta bort material.
- Reglerna gäller i databasen (Row Level Security) och kan inte kringgås från webbläsaren.
- Den publika nyckeln i `supabase-config.js` får ligga synligt. Den hemliga nyckeln (`sb_secret_…`) får aldrig läggas i koden.
- Vem som helst som hittar sidan kan skapa ett konto och läsa materialet, men inte ändra något.
