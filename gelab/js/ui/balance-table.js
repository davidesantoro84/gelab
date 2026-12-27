import { formatGrams, formatValue } from './format.js';
import { html } from './html.js';

/** Tabella di bilanciamento, condivisa da dettaglio e calcolatore. */
export const balanceTable = (balance) => html`
  <table class="balance">
    <thead><tr><th scope="col">Parametro</th><th scope="col" class="num">Su 100 g</th><th scope="col" class="num">Nella ricetta</th></tr></thead>
    ${[true, false].map((main) => html`<tbody class="${main ? 'main' : 'secondary'}">
      ${balance.filter((p) => p.main === main).map((p) => html`<tr data-parameter="${p.id}">
        <th scope="row">${p.label}${p.hint && html`<small>${p.hint}</small>`}</th>
        <td class="num strong">${formatValue(p.value, p.unit)}</td>
        <td class="num muted">${p.grams === null ? '–' : formatGrams(p.grams)}</td>
      </tr>`)}
    </tbody>`)}
  </table>
  <p class="notice">Calcolo indicativo: coefficienti e formule sono dimostrativi e non validati.</p>`;
