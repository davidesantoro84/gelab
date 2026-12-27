class SafeHtml {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function render(value) {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (value instanceof SafeHtml) return value.text;
  return String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

/** Template HTML: i valori inseriti vengono sempre resi innocui. */
export const html = (strings, ...values) =>
  new SafeHtml(strings.reduce((out, s, i) => out + render(values[i - 1]) + s));

export const setHtml = (element, content) => { element.innerHTML = render(content); };
