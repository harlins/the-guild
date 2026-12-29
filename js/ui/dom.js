/** Membuat elemen. Teks selalu masuk sebagai teks, tidak pernah sebagai HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
export const $ = (id) => document.getElementById(id);
const format = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
export const num = (n) => format.format(Math.round(n) || 0);
export const signed = (n) => (Math.round(n) > 0 ? `+${num(n)}` : num(n).replace('-', '\u2212'));
export const price1 = (n) => n.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(Math.floor(m % 60)).padStart(2, '0')}`;
