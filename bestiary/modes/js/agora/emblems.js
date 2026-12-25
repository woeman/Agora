// One hand-drawn line emblem for each relic, god, statesman and choice, so nothing falls back to the device's own emoji
// (which look different on every phone, and some of which, like Hammurabi's cuneiform, many phones cannot draw at all).
const P = {
  // relics
  mjolnir: 'M4.5 4.5h15v6.5h-15ZM10.5 11v9.5h3V11M9 20.5h6',
  fleece: 'M12 8c-2 0-3 2-3 4 0 4 1.5 8 3 8s3-4 3-8c0-2-1-4-3-4ZM9 10C7 5 2 6 3 11c.6 3 4 3 4 .5 0-1.5-1.6-1.6-2-.6M15 10c2-5 7-4 6 1-.6 3-4 3-4 .5 0-1.5 1.6-1.6 2-.6',
  gyges: 'M12 10a6 6 0 1 0 .01 0ZM9 3h6l2 2.6L12 10 7 5.6Z',
  aegis: 'M12 2.5 20 5v7c0 5-4 8-8 9.5C8 20 4 17 4 12V5ZM9 10h.01M15 10h.01M9 14.5c2 1.7 4 1.7 6 0',
  pomegranate: 'M12 7.5a6.8 6.8 0 1 0 .01 0ZM9.5 7.5 8 3l2.5 1.5L12 2.2l1.5 2.3L16 3l-1.5 4.5M10 12.5h.01M14 12.5h.01M12 15h.01M9.5 17h.01M14.5 17h.01',
  draupnir: 'M12 2.5a6.8 6.8 0 1 0 .01 0ZM12 6a3.3 3.3 0 1 0 .01 0ZM7 18v3M12 18.7V22M17 18v3',
  tripod: 'M6 4.5h12L16.5 10h-9ZM8 10 5 21M16 10l3 11M12 10v11M7 15.5h10',
  tablet: 'M6 3h12l1 3v12l-1 3H6l-1-3V6ZM8 8h3l1-1M14 8h2M8 12h2l1 1M13 12h3M8 16h4M14 16l2-1',
  pandora: 'M8.5 3h7M10 3v3c-4 2-5.3 5-4.3 9 .8 3.4 3.3 5.5 6.3 5.5s5.5-2.1 6.3-5.5c1-4-.3-7-4.3-9V3M6 11h12',
  gungnir: 'M4 20 15 9M13.5 5.5 20.5 3.5l-2 7-5 .5Z',
  cauldron: 'M3.5 9h17M5 9c0 7 2 11 7 11s7-4 7-11M7.5 19 6 21.5M16.5 19l1.5 2.5M9 6c0-1.3 1.2-1.3 1.2-3M13.5 6c0-1.3 1.2-1.3 1.2-3',
  sampo: 'M12 8a4 4 0 1 0 .01 0ZM12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.5 2.5M16.2 16.2l2.5 2.5M5.3 18.7l2.5-2.5M16.2 7.8l2.5-2.5',
  eye: 'M2.5 10c5-6 14-6 19 0-5 5-14 5-19 0ZM12 7.3a2.6 2.6 0 1 0 .01 0ZM10.5 14 9.5 20.5M13 14c1 4.5 4.5 5.5 6 3.5 1-1.8-1.7-3-2.5-1',
  medusa: 'M12 8.5a4.5 5.5 0 1 0 .01 0ZM10 13h.01M14 13h.01M10.5 16.5h3M9 9.5C7 8.5 8 5 5.5 4M12 8.5c0-2-1.2-3.5 0-6M15 9.5c2-1 1-4.5 3.5-5.5M7.5 12.5C5 12.5 5 9.5 2.5 10M16.5 12.5c2.5 0 2.5-3 5-2.5',
  // gods
  zeus: 'M14 2 5 13.5h6L9 22l10-13h-6Z',
  odin: 'M2.5 15c3-1 4-4.5 7.5-5.5 1-3 4.5-4 6.5-2L21 8.5l-4 2c0 5-4.5 8-9.5 8L3.5 21l2-4.5ZM15 8.5h.01',
  ra: 'M12 7.5a4.5 4.5 0 1 0 .01 0ZM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M5 19l1.7-1.7M17.3 6.7 19 5',
  ishtar: 'M12 2l1.8 5.6L19 5l-2.6 5.2L22 12l-5.6 1.8L19 19l-5.2-2.6L12 22l-1.8-5.6L5 19l2.6-5.2L2 12l5.6-1.8L5 5l5.2 2.6Z',
  marduk: 'M12 2.5 18 10H6ZM12 10v11.5M8.5 21.5h7M12 13.5l3 2M12 13.5l-3 2',
  dagda: 'M3.5 9h17M5 9c0 7 2 11 7 11s7-4 7-11M7.5 19 6 21.5M16.5 19l1.5 2.5M9 6c0-1.3 1.2-1.3 1.2-3M13.5 6c0-1.3 1.2-1.3 1.2-3',
  // statesmen
  solon: 'M12 3v18M8 21h8M5 7h14M5 7l-3 7h6ZM19 7l-3 7h6Z',
  cicero: 'M5 3.5h11a3 3 0 0 1 3 3v14H8a3 3 0 0 1-3-3ZM9 9h6M9 12.5h6M9 16h4',
  hammurabi: 'M7 21V8c0-7 10-7 10 0v13M4.5 21h15M10.5 8h3M9.5 12h5M9.5 15h5M9.5 18h5',
  cyrus: 'M6 7.5h12M6 16.5h12M6 7.5c-2.7 0-2.7 9 0 9s2.7-9 0-9M18 7.5c2.7 0 2.7 9 0 9M10.5 10.5h5M10.5 13.5h4',
  themistocles: 'M2.5 14h17l2.5-4c0 6-3 9-8 9H8c-3.5 0-5.5-2-5.5-5ZM11 14V3.5L17 11h-6M7 19l-1 3M11 19l-1 3M15 19l-1 3',
  hatshepsut: 'M12 12.5C6.5 9 9 2.5 12 2.5s5.5 6.5 0 10ZM12 12.5v9M6.5 13.5h11',
  pericles: 'M3 9l9-6 9 6ZM5.5 9v9M10 9v9M14 9v9M18.5 9v9M3 21h18M4 18h16',
  cleopatra: 'M4.5 19h15M5 19 3.5 8l4.5 4.5L12 5l4 7.5L20.5 8 19 19M12 5c-1-1-1-2.5 0-3',
  ashoka: 'M12 3a9 9 0 1 0 .01 0ZM12 10a2 2 0 1 0 .01 0ZM12 3v7M12 14v7M3 12h7M14 12h7M5.6 5.6l5 5M13.4 13.4l5 5M5.6 18.4l5-5M13.4 10.6l5-5',
  augustus: 'M12 21C4 19 3 11 6 4M12 21c8-2 9-10 6-17M5 9l3 1M4.5 13l3.5.5M6 17l3-.5M19 9l-3 1M19.5 13l-3.5.5M18 17l-3-.5',
  // the Black Land
  field: 'M12 21.5V9M12 9c-2-1.5-2-4.5 0-7 2 2.5 2 5.5 0 7ZM12 13c-2.5.2-4-1.3-4-3.7 2.5 0 4 1.3 4 3.7ZM12 13c2.5.2 4-1.3 4-3.7-2.5 0-4 1.3-4 3.7ZM12 17c-2.5.2-4-1.3-4-3.7 2.5 0 4 1.3 4 3.7ZM12 17c2.5.2 4-1.3 4-3.7-2.5 0-4 1.3-4 3.7ZM4 21.5h16',
  // the senate, the works and the vault
  law: 'M7 3.5h12v14a3 3 0 0 1-3 3H5a3 3 0 0 0 3-3v-14M5 20.5a3 3 0 0 1-3-3h6M11 8h5M11 11.5h5M11 15h3',
  book: 'M12 6.5C9.5 4.8 6 4.5 3 5v13c3-.5 6.5-.2 9 1.5 2.5-1.7 6-2 9-1.5V5c-3-.5-6.5-.2-9 1.5ZM12 6.5v13',
  basket: 'M3 9h18l-2 11H5ZM7.5 9 11 3.5M16.5 9 13 3.5M9 12.5v4M12 12.5v4M15 12.5v4',
  bricks: 'M3 6h18v12H3ZM3 12h18M9 6v6M15 6v6M6 12v6M12 12v6M18 12v6',
  wages: 'M12 4c4 0 7 1.2 7 3s-3 3-7 3-7-1.2-7-3 3-3 7-3ZM5 7v5c0 1.8 3 3 7 3s7-1.2 7-3V7M5 12v5c0 1.8 3 3 7 3s7-1.2 7-3v-5',
  tools: 'M3.5 8.5l5-5L13 8l-5 5ZM11 10l9 9-1.5 1.5-9-9M4 21l6-6',
  refuse: 'M5 21V3.5h9V21M3 21h13M17 12h5M20 9.5l2.5 2.5-2.5 2.5M11 12.5h.01',
  tide: 'M2 9c3.3-3.5 6.7 3.5 10 0s6.7 3.5 10 0M2 15c3.3-3.5 6.7 3.5 10 0s6.7 3.5 10 0',
  camel: 'M3 20c0-6 1-8 3-8 1-3 3-3 4 0 1-3 3-3 4 0 2 0 2.5-2 2.5-6h3L21 8h-3c0 5-.5 7-2.5 8v4M7 16v4',
  compass: 'M12 3a9 9 0 1 0 .01 0ZM15.5 8.5l-2 5-5 2 2-5Z',
};
export const emblemArt = (id, cls = '') => P[id] ? `<svg class="emb${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[id]}"/></svg>` : '';
export const EMBLEMS = Object.keys(P);
// the emoji the rule cards (howto.js) and layers (layers.js) are written with, and the emblem each one stands for
export const EMOJI = {'📜': 'tablet', '⚡': 'zeus', '🏺': 'pandora', '⚖': 'solon', '🐪': 'camel', '🏛': 'law', '🗿': 'pericles', '🧭': 'compass', '🌊': 'tide', '🌾': 'field', '🧱': 'bricks', '⛁': 'wages', '📖': 'book', '🛒': 'basket', '🦁': 'tools'};
