// Salvataggio nel browser. Per passare a un'API basta un altro oggetto
// con gli stessi metodi asincroni load() e save().
// NON CAMBIARE: con un'altra chiave gli utenti non ritroverebbero le proprie ricette.
export const STORAGE_KEY = 'gelato-assistant';

export const localStorageAdapter = {
  async load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return { unreadable: true };
    }
  },
  async save(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  },
  /** Mette da parte dati illeggibili, invece di sovrascriverli. */
  async setAside() {
    localStorage.setItem(`${STORAGE_KEY}-da-recuperare`, localStorage.getItem(STORAGE_KEY));
  },
  /** Avvisa quando un'altra scheda del browser modifica i dati. */
  onExternalChange(callback) {
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY || e.key === null) callback();
    });
  },
};
