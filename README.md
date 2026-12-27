# app

Raccolta di web app, una per cartella. Ogni app ha il proprio link diretto; non c'è una pagina con l'elenco.

| Cartella | App | Link |
| --- | --- | --- |
| [`gelab/`](gelab/README.md) | Gelato Assistant: ricette e bilanciamento per gelateria | <https://davidesantoro84.github.io/app/gelab/> |

## Uso in locale

Serve [Node.js](https://nodejs.org) 22 o successivo. Non c'è nulla da installare.

```bash
npm start
```

Poi apri l'app dal suo indirizzo, per esempio <http://localhost:8080/gelab/>. Per eseguire i test di tutte le app:

```bash
npm test
```

## Pubblicazione

A ogni modifica su `main`, il workflow `.github/workflows/pubblica.yml` esegue i test e, solo se riescono, pubblica il sito. In *Settings → Pages* la voce **Source** deve essere **GitHub Actions**.
