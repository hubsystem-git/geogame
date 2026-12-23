// Tiny helpers for building HTML and SVG elements. Text is always added as text, never as markup.
function set(el, props) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'checked' || key === 'disabled' || key === 'value' || key === 'hidden') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  return el;
}
const add = (el, kids) => { el.append(...kids.flat(3).filter(k => k != null && k !== false)); return el; };

export const h = (tag, props, ...kids) => add(set(document.createElement(tag), props), kids);
export const svg = (tag, props, ...kids) => add(set(document.createElementNS('http://www.w3.org/2000/svg', tag), props), kids);

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(done => setTimeout(done, ms));
