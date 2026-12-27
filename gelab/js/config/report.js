// Pulsante «Segnala»: prepara il link che apre una nuova sessione di Claude Code su questo repository.
const NEW_SESSION_URL = 'https://claude.ai/code/new';
const REPOSITORY = 'davidesantoro84/app';

// Il testo viaggia dentro il link: un limite evita indirizzi troppo lunghi.
export const REPORT_MAX_LENGTH = 1500;

const INSTRUCTIONS = `Correggi questo problema solo nell'app della cartella gelab/, senza modificare le altre app. Fai tutto tu, in quest'ordine:
1. Leggi CLAUDE.md, trova la causa e correggila. Non perdere i dati salvati dagli utenti.
2. Esegui npm test: tutti i test devono riuscire.
3. Fai commit e push direttamente su main: ti autorizzo a farlo, senza altri rami né pull request.
4. Aspetta che il workflow «Testa e pubblica» riesca.
5. Controlla che la correzione sia online e funzioni su https://davidesantoro84.github.io/app/gelab/
6. Solo dopo questo controllo mandami una notifica push di Claude Code (strumento PushNotification). Non mandare email.
Se qualcosa ti blocca, spiegamelo qui e non mandare la notifica di fine lavoro.`;

export function reportUrl(text) {
  const params = new URLSearchParams({
    repo: REPOSITORY,
    q: `Segnalazione sull'app gelab (Gelato Assistant):\n\n${text.trim()}\n\n---\n${INSTRUCTIONS}`,
  });
  // %20 al posto di «+»: gli spazi vengono letti bene ovunque.
  return `${NEW_SESSION_URL}?${params.toString().replaceAll('+', '%20')}`;
}
