# Gelato Assistant – MVP 0.1

Assistente per gestire e bilanciare le ricette di gelateria artigianale. Funziona nel browser, su computer, tablet e telefono.

> **Attenzione:** ricette, ingredienti, coefficienti e formule inclusi sono **dimostrativi**. Non sono dati professionali validati.

**Apri l'app: <https://davidesantoro84.github.io/gelab/>**

## Dove sono i dati

Le ricette restano nel browser del dispositivo in uso e **non si sincronizzano** tra dispositivi. «Copia dei dati» permette di scaricarle e caricarle altrove. Cancellare i dati del browser elimina anche le ricette.

## Struttura

| Percorso | Contenuto |
| --- | --- |
| `js/config/balance.js` | **Coefficienti e formule di bilanciamento** |
| `js/config/catalog.js` | Categorie e campi degli ingredienti |
| `js/config/sugars.js` | POD e PAC per tipo di zucchero, per le stime |
| `js/domain/` | Modello dati e calcoli, senza interfaccia |
| `js/data/seed.js` | Dati dimostrativi |
| `js/data/store.js` | Operazioni sui dati |
| `js/data/storage.js` | Salvataggio nel browser, sostituibile con un'API |
| `js/ocr/` | Lettura del testo nelle foto, sul dispositivo |
| `js/ui/` | Interfaccia: una vista per sezione in `views/` |
| `vendor/ocr/` | Motore e modelli per leggere le foto (vedi `LEGGIMI.md`) |

HTML, CSS e JavaScript standard. L'unica parte di terzi è il lettore delle foto, incluso in `vendor/ocr/`: non c'è nulla da installare.

### Come si calcola il bilanciamento

I valori degli ingredienti sono per 100 g. Ogni parametro della ricetta è la media dei valori degli ingredienti, pesata sulle quantità. In `js/config/balance.js` si possono cambiare i coefficienti (`terms`) o indicare una formula propria (`compute`).

### Come si legge un'etichetta

La foto resta sul dispositivo: non serve alcun servizio esterno.

1. `js/ocr/` trova i riquadri di testo e li legge.
2. `js/domain/label.js` ricompone le righe, riconosce le voci e controlla che i valori tornino con le calorie.
3. `js/domain/estimate.js` stima ciò che l'etichetta non riporta: altri solidi (carboidrati non zuccherini, fibre e sale), acqua (il resto fino a 100 g), POD e PAC (dal tipo di zuccheri; il sale non è considerato).

L'utente controlla i numeri prima di salvare. I valori stimati sono indicati in `label.estimated`.

## Uso in locale

Serve [Node.js](https://nodejs.org) 22 o successivo. Non c'è nulla da installare.

```bash
npm start
```

Poi apri <http://localhost:8080/>. Per eseguire i test:

```bash
npm test
```

## Pubblicazione

A ogni modifica su `main`, il workflow `.github/workflows/pubblica.yml` esegue i test e, solo se riescono, pubblica il sito. In *Settings → Pages* la voce **Source** deve essere **GitHub Actions**.
