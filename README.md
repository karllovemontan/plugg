# Plugg

En pluggsida för mig och mina kompisar: kalender, flashcards, instuderingsfrågor och klickfrågor.

## Starta lokalt

```bash
cd plugg
python3 -m http.server 8765
```

Öppna sedan http://localhost:8765. Sidan måste köras via en server och inte som en fil (`file://`), annars fungerar inte inloggningen.

## Ställ in Google-inloggning (Firebase)

1. Gå till https://console.firebase.google.com och skapa ett projekt, till exempel `plugg`. Google Analytics behövs inte.
2. **Build → Authentication → Get started → Sign-in method → Google →** aktivera, välj en e-postadress för support och spara.
3. **Projektinställningar (kugghjulet) → Dina appar → Webb (`</>`)** och registrera en app. Hosting behövs inte än.
4. Kopiera `apiKey`, `authDomain`, `projectId` och `appId` från koden som visas och klistra in dem i `firebase-config.js`.
5. `localhost` är godkänd från början. När sidan läggs ut på nätet lägger du till den adressen under **Authentication → Settings → Authorized domains**.

## Filer

- `index.html` innehåller sidans struktur och inloggningsskärmen.
- `styles.css` styr utseendet. Färgerna ligger överst i filen.
- `app.js` styr menyn, sidorna, kalendern, ämnesväljaren och provväljaren.
- `study.js` innehåller pluggsidorna: Flashcards, Instuderingsfrågor och Klickfrågor.
- `admin.js` är adminpanelen där material läggs ut per ämne och prov.
- `store.js` sparar materialet, just nu i webbläsaren (localStorage).
- `sheet.js` läser in provkalendern från skolans Google Kalkylark.
- `auth.js` sköter Google-inloggningen via Firebase, med ett demoläge tills Firebase är inställt.
- `firebase-config.js` innehåller inställningarna för Firebase-projektet och admin-adresserna.
- `data.js` innehåller ämnen, länken till provkalendern och orden som avgör ämnen.

## Säkerhet

Inloggningen visar vem som är inne. Den döljer bara sidan i webbläsaren, och det räcker inte för att skydda data. När adminpanelen byggs sparas innehållet i Firebase, och då styr Firebase-reglerna vem som får läsa och skriva.
