// A tiny music on/off button in the bottom-left corner of every Agora screen (Will, Dec 18: "an insanely tiny
// music button in the bottom left or bottom right"). One tap. The choice is the same stored preference every page
// reads ('agora-bestiary-music-v1'), so it is remembered between visits. A page with its own music engine sets
// window.agoraMusicToggle (returns the new on/off state); otherwise only the preference changes.
const KEY = 'agora-bestiary-music-v1';
const read = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
const icon = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="16" r="2.5" fill="currentColor"/>${on ? '' : '<path d="M3 3l18 18" stroke="currentColor" stroke-width="2.4"/>'}</svg>`;
function mount() {
  if (document.getElementById('musicChip')) return;
  const b = document.createElement('button');
  b.id = 'musicChip'; b.type = 'button';
  const paint = on => { b.innerHTML = icon(on); b.setAttribute('aria-pressed', String(on)); b.title = b.ariaLabel = on ? 'Music on · tap to turn off' : 'Music off · tap to turn on'; b.classList.toggle('off', !on); };
  b.onclick = e => {
    e.stopPropagation();
    let on;
    if (typeof window.agoraMusicToggle === 'function') on = window.agoraMusicToggle();
    else { on = !read(); try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} }
    paint(on ?? read());
  };
  b.addEventListener('pointerdown', e => e.stopPropagation());
  const css = document.createElement('style');
  css.textContent = `#musicChip{position:fixed;left:max(2px,env(safe-area-inset-left));bottom:max(2px,env(safe-area-inset-bottom));z-index:2147483000;
    width:18px;height:18px;padding:2px;border:0;border-radius:50%;background:#0b1a24b3;color:#e8d3a3;opacity:.55;cursor:pointer;line-height:0}
    #musicChip:hover,#musicChip:focus-visible{opacity:1}#musicChip.off{color:#9aa3a8}#musicChip svg{width:100%;height:100%}`;
  document.head.append(css); document.body.append(b);
  paint(read());
  addEventListener('storage', e => { if (e.key === KEY) paint(read()); });
  window.agoraMusicSync = () => paint(read());
}
if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
