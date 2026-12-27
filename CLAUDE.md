# Regole del repository

Raccolta di web app statiche, una cartella ciascuna, pubblicate su GitHub Pages. Ogni app ha il proprio link diretto: `https://davidesantoro84.github.io/app/<cartella>/`

## Come lavorare
- Lavora sempre da `main`: fai commit e push direttamente lì. Non creare altri rami o pull request, se non richiesti.
- Prima di ogni push esegui `npm test`. Non saltare, disattivare o indebolire un test per pubblicare.
- Il push su `main` avvia `.github/workflows/pubblica.yml`: testa tutte le app e pubblica solo se i test riescono. Dopo il push controlla che il workflow sia riuscito.
- L'utente non è esperto di GitHub: rispondi in italiano, con parole semplici; se deve fare qualcosa, spiegalo un passaggio alla volta.

## Struttura
- `index.html`: solo un rinvio a `gelab/` per i vecchi link. Non creare una pagina con l'elenco delle app: l'utente non la vuole.
- `<app>/`: un'app, con `index.html` e test in `<app>/tests/*.test.js`. Oggi c'è `gelab/` (Gelato Assistant).
- `tests/`: controlli validi per tutto il repository.
- `server.js`: server solo per l'uso in locale (`npm start`).

## Aggiungere un'app
1. Crea la cartella con `index.html`, `tests/` e un `README.md`.
2. Aggiungi cartella e link diretto alla tabella nel `README.md` principale, non in `index.html`.
3. Usa solo percorsi relativi: il sito sta sotto `/app/`.
4. Privilegia HTML, CSS e JavaScript standard, senza dipendenze né compilazione. L'interfaccia è in italiano e deve funzionare anche sul telefono.

## Dati degli utenti: non perderli
- I dati stanno nel `localStorage` del browser, condiviso da tutte le app del sito: ogni app usa una chiave propria, che inizia con il suo nome.
- Eccezione: `gelab` usa la chiave `gelato-assistant`. Non cambiarla mai.
- Se cambia il formato dei dati salvati, converti quelli esistenti e aggiungi un test della conversione.
- Non usare `localStorage.clear()`: cancellerebbe i dati di tutte le app.
- Non togliere da `index.html` il rinvio a `gelab/`, che conserva la parte `#/…` dei vecchi link: serve alle icone già salvate sui telefoni.
