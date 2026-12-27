# Regole del repository

Raccolta di web app statiche, una cartella ciascuna, pubblicate su GitHub Pages: https://davidesantoro84.github.io/gelab/

## Come lavorare
- Lavora, fai commit e push direttamente su `main`. Non creare altri rami o pull request, se non richiesti.
- Prima di ogni push esegui `npm test`. Non saltare, disattivare o indebolire un test per pubblicare.
- Il push su `main` avvia `.github/workflows/pubblica.yml`: testa tutte le app e pubblica solo se i test riescono. Dopo il push controlla che il workflow sia riuscito.
- L'utente non è esperto di GitHub: rispondi in italiano, con parole semplici; se deve fare qualcosa, spiegalo un passaggio alla volta.

## Struttura
- `index.html`: pagina principale con l'elenco delle app.
- `<app>/`: un'app, con `index.html` e test in `<app>/tests/*.test.js`.
- `tests/`: controlli validi per tutto il repository.
- `server.js`: server solo per l'uso in locale (`npm start`).

## Aggiungere un'app
1. Crea la cartella con `index.html`, `tests/` e un `README.md`.
2. Aggiungila all'elenco in `index.html` e nel `README.md` principale.
3. Usa solo percorsi relativi: il sito sta sotto `/gelab/`.
4. Privilegia HTML, CSS e JavaScript standard, senza dipendenze né compilazione. L'interfaccia è in italiano e deve funzionare anche sul telefono.

## Dati degli utenti: non perderli
- I dati stanno nel `localStorage` del browser, condiviso da tutte le app del sito: ogni app usa una chiave propria, che inizia con il suo nome.
- Eccezione: `gelateria` usa la chiave `gelato-assistant`. Non cambiarla mai.
- Se cambia il formato dei dati salvati, converti quelli esistenti e aggiungi un test della conversione.
- Non usare `localStorage.clear()`: cancellerebbe i dati di tutte le app.
- Non togliere da `index.html` il rinvio dei vecchi link `#/…` a `gelateria/`: serve alle icone già salvate sui telefoni.
