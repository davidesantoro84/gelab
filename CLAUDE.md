# Regole del repository

Contiene una sola app: Gelato Assistant, web app statica pubblicata su GitHub Pages all'indirizzo `https://davidesantoro84.github.io/gelab/`. Non aggiungere altre app né sottocartelle per altre app.

## Come lavorare
- Lavora sempre da `main`: fai commit e push direttamente lì. Non creare altri rami o pull request, se non richiesti.
- Prima di ogni push esegui `npm test`. Non saltare, disattivare o indebolire un test per pubblicare.
- Il push su `main` avvia `.github/workflows/pubblica.yml`: esegue i test e pubblica solo se riescono. Dopo il push controlla che il workflow sia riuscito e che il sito funzioni.
- L'utente non è esperto di GitHub: rispondi in italiano, con parole semplici. Fai tutto tu; se serve un suo clic, indica solo quello, con il link.

## Struttura
- `index.html`, `css/`, `js/`, `icon.svg`: l'app, nella cartella principale. I dettagli di `js/` sono nel `README.md`.
- `404.html`: pagina non trovata; rinvia all'app i vecchi link `/gelab/gelab/`.
- `tests/`: test dell'app e del repository.
- `server.js`: server solo per l'uso in locale (`npm start`).

## Codice
- HTML, CSS e JavaScript standard, senza dipendenze né compilazione. Unica eccezione: `vendor/ocr/`, il lettore delle foto delle etichette, scelto perché funziona sul telefono, gratis e senza inviare le foto. L'interfaccia è in italiano e deve funzionare anche sul telefono.
- Usa percorsi relativi: il sito sta sotto `/gelab/`. Fa eccezione `404.html`, che risponde a qualsiasi indirizzo.
- Non rimettere il pulsante «Segnala»: l'utente non lo vuole.

## Dati degli utenti: non perderli
- I dati stanno nel `localStorage` del browser, con la chiave `gelato-assistant`. Non cambiarla mai.
- Se cambia il formato dei dati salvati, converti quelli esistenti e aggiungi un test della conversione.
- Non usare `localStorage.clear()`: lo spazio è condiviso con gli altri siti di `davidesantoro84.github.io`.
- Non togliere da `404.html` il rinvio, che conserva la parte `#/…` dei vecchi link: serve alle icone già salvate sui telefoni.
