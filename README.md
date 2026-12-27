# Gelato Assistant – MVP 0.1

Assistente per gestire e bilanciare le ricette di gelateria artigianale. Funziona nel browser, su computer, tablet e telefono.

> **Attenzione:** ricette, ingredienti, coefficienti e formule inclusi sono **dimostrativi**. Non sono dati professionali validati.

## Avvio in locale

Serve [Node.js](https://nodejs.org) 22 o successivo. Non c'è nulla da installare o compilare.

```bash
npm start
```

Poi apri <http://localhost:8080>. L'app non si avvia con un doppio clic su `index.html`, perché i browser bloccano i moduli JavaScript aperti da file.

Test dei calcoli e dei dati:

```bash
npm test
```

## Pubblicazione

GitHub Pages può servire la cartella principale del repository così com'è: *Settings → Pages → Deploy from a branch → cartella `/ (root)`*.

## Dove sono i dati

Le ricette restano nel browser del dispositivo in uso e **non si sincronizzano** tra dispositivi. «Copia dei dati» permette di scaricarle e caricarle altrove. Cancellare i dati del browser elimina anche le ricette.

## Struttura

| Percorso | Contenuto |
| --- | --- |
| `js/config/balance.js` | **Coefficienti e formule di bilanciamento** |
| `js/config/catalog.js` | Categorie e campi degli ingredienti |
| `js/domain/` | Modello dati e calcoli, senza interfaccia |
| `js/data/seed.js` | Dati dimostrativi |
| `js/data/store.js` | Operazioni sui dati |
| `js/data/storage.js` | Salvataggio nel browser, sostituibile con un'API |
| `js/ui/` | Interfaccia: una vista per sezione in `views/` |
| `server.js` | Server per il solo uso locale |

HTML, CSS e JavaScript standard, senza dipendenze.

### Come si calcola il bilanciamento

I valori degli ingredienti sono per 100 g. Ogni parametro della ricetta è la media dei valori degli ingredienti, pesata sulle quantità. In `js/config/balance.js` si possono cambiare i coefficienti (`terms`) o indicare una formula propria (`compute`).
