# gelab

Raccolta di web app, una per cartella. Sito: <https://davidesantoro84.github.io/gelab/>

| Cartella | App |
| --- | --- |
| [`gelateria/`](gelateria/README.md) | Gelato Assistant: ricette e bilanciamento per gelateria |

## Uso in locale

Serve [Node.js](https://nodejs.org) 22 o successivo. Non c'è nulla da installare.

```bash
npm start
```

Poi apri <http://localhost:8080>. Per eseguire i test di tutte le app:

```bash
npm test
```

## Pubblicazione

A ogni modifica su `main`, il workflow `.github/workflows/pubblica.yml` esegue i test e, solo se riescono, pubblica il sito. In *Settings → Pages* la voce **Source** deve essere **GitHub Actions**.
