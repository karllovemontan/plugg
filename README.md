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
3. **Bara kompisar:** kör `supabase/members.sql`. Då kan vem som helst skapa ett konto, men bara de du godkänner under **Kompisar** i adminpanelen kommer åt materialet.
4. **Gör dig till admin:** skapa ditt konto på sidan och kör sedan raden längst ner i `setup.sql` med din e-postadress.
5. Uppgifterna för projektet finns i `supabase-config.js`. Töm dem för att köra sidan i demoläge.

## Uppdatera sidan

GitHub Pages publicerar automatiskt efter varje push. Höj versionsnumret (`?v=2` → `?v=3`) på filerna i `index.html` vid varje ändring, annars kan webbläsare visa den gamla versionen i upp till 10 minuter.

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
- `vendor/supabase-js-2.49.4/` innehåller Supabase-biblioteket, hämtat från npm och kontrollerat mot npm:s kontrollsumma. Det ligger i repot så att sidan inte är beroende av en extern CDN.

## Säkerhet

- Bara godkända kompisar (och admin) kan läsa materialet. Bara de som finns i tabellen `admins` kan lägga till eller ta bort material.
- Reglerna gäller i databasen (Row Level Security) och kan inte kringgås från webbläsaren.
- En säkerhetsregel (Content-Security-Policy) i `index.html` tillåter bara kod från sidan själv och anrop till Supabase och skolans Google-ark. Lägg till nya adresser där om sidan ska prata med något annat.
- Supabase kräver lösenord på minst 8 tecken.
- Den publika nyckeln i `supabase-config.js` får ligga synligt. Den hemliga nyckeln (`sb_secret_…`) får aldrig läggas i koden.
- Vem som helst som hittar sidan kan skapa ett konto, men ser bara "Väntar på godkännande" tills admin godkänner kontot.
