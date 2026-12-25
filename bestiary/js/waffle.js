// Shows a creature's joke entry (lore.js) under its real myth. The entries are fetched the first time someone asks:
// the address is built here, so that tools/modulepreload.js doesn't fetch them on every visit.
const file = './lore' + '.js';
let entries;
export async function fillWaffle(node, id) {
  node.dataset.waffle = id; node.replaceChildren();
  try { entries ||= (await import(file)).LORE; } catch { return; } // offline before it was ever fetched: the myth is enough
  if (node.dataset.waffle !== id || !entries[id]) return;
  const [kind, text] = entries[id], add = (tag, words) => node.append(Object.assign(document.createElement(tag), {textContent: words}));
  node.classList.add('waffle');
  node.replaceChildren(); add('small', 'Faculty of Applied Waffle'); add('b', kind); add('p', text);
}
