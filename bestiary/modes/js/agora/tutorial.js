// =====================================================================
// AGORA · MODES PROTOTYPE — the teaching layer, shared by every mode page and by Parliament in the main game.
// A plain script (no imports or exports) so both an ES-module page and the classic-script main game can load it;
// it puts one object on window: AgoraTut.
//   deck(pages, opts)  a swipeable how-to sheet, one card a page; resolves when closed
//   coach(steps, opts) guided first steps: a spotlight on one part of the page and a speech bubble; a step can wait
//                      for the player to do the thing (wait: () => true when done) or just show a Next button
//   tip(key, card)     a short card the first time something appears (once per key, remembered)
//   seen(key) / mark(key) / reset()  what has been taught already (localStorage)
// Everything is drawn in its own elements with its own styles, so it sits above any page without touching it.
// =====================================================================
(function () {
  'use strict';
  if (window.AgoraTut) return;
  const K = k => 'agora-tut-' + k;
  const seen = k => { try { return localStorage.getItem(K(k)) === '1'; } catch (e) { return false; } };
  const mark = k => { try { localStorage.setItem(K(k), '1'); } catch (e) { /* private mode */ } };
  const reset = () => { try { Object.keys(localStorage).filter(k => k.startsWith('agora-tut-')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* */ } };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- styles
  const CSS = `
.at-sheet{position:fixed;inset:0;z-index:300;display:flex;align-items:flex-end;justify-content:center;background:rgba(4,3,8,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .25s}
.at-sheet.show{opacity:1}
@media (min-width:700px){.at-sheet{align-items:center}}
.at-deck{position:relative;width:min(520px,100%);max-height:min(92vh,760px);display:flex;flex-direction:column;background:linear-gradient(180deg,#1b1610 0%,#0f0c09 100%);border:1px solid rgba(226,183,102,.45);border-radius:22px 22px 0 0;box-shadow:0 -10px 60px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,230,170,.12);color:#efe4cf;font-family:inherit;transform:translateY(30px);transition:transform .35s cubic-bezier(.2,.9,.25,1.15);overflow:hidden}
@media (min-width:700px){.at-deck{border-radius:22px}}
.at-sheet.show .at-deck{transform:none}
.at-top{display:flex;align-items:center;gap:10px;padding:14px 16px 4px}
.at-top .at-k{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#e2b766;flex:1}
.at-x{background:none;border:0;color:#cbbd9f;font-size:24px;line-height:1;padding:4px 8px;cursor:pointer}
.at-track{display:flex;transition:transform .38s cubic-bezier(.25,.9,.3,1);touch-action:pan-y;flex:1;min-height:0}
.at-page{flex:0 0 100%;padding:6px 24px 10px;overflow:auto;box-sizing:border-box}
.at-art{height:150px;margin:4px auto 14px;display:flex;align-items:center;justify-content:center;position:relative}
.at-medal{width:118px;height:118px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:58px;background:radial-gradient(circle at 35% 30%,rgba(255,226,160,.28),rgba(226,183,102,.08) 55%,rgba(0,0,0,0) 70%),#1a140d;border:2px solid rgba(226,183,102,.6);box-shadow:0 0 0 6px rgba(226,183,102,.08),0 0 40px rgba(226,183,102,.25);animation:at-float 4s ease-in-out infinite}
.at-medal img{width:100%;height:100%;object-fit:cover;border-radius:50%}
.at-art .at-ring{position:absolute;width:150px;height:150px;border-radius:50%;border:1px dashed rgba(226,183,102,.35);animation:at-spin 24s linear infinite}
@keyframes at-float{50%{transform:translateY(-6px)}}
@keyframes at-spin{to{transform:rotate(360deg)}}
.at-page h3{margin:0 0 8px;font-size:23px;line-height:1.15;color:#f6d896;text-align:center;font-variant:small-caps;letter-spacing:.02em}
.at-page p{margin:0 0 10px;font-size:16.5px;line-height:1.5;text-align:center;color:#e8dcc4}
.at-page ul{margin:6px 0 10px;padding:0;list-style:none}
.at-page li{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;margin:0 0 6px;border-radius:10px;background:rgba(255,240,210,.045);border:1px solid rgba(226,183,102,.14);font-size:15px;line-height:1.4;text-align:left}
.at-page li b{color:#f6d896}
.at-page li .at-i{font-size:20px;line-height:1.1;flex:0 0 26px;text-align:center}
.at-dia{display:flex;gap:6px;justify-content:center;align-items:center;flex-wrap:wrap;margin:6px 0 12px}
.at-dia .at-cell{width:40px;height:40px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:20px;background:rgba(255,240,210,.06);border:1px solid rgba(226,183,102,.25)}
.at-dia .at-cell.hot{border-color:#e2b766;box-shadow:0 0 14px rgba(226,183,102,.45);background:rgba(226,183,102,.16)}
.at-dia .at-arrow{color:#e2b766;font-size:20px}
.at-foot{display:flex;align-items:center;gap:10px;padding:10px 16px calc(14px + env(safe-area-inset-bottom))}
.at-dots{display:flex;gap:6px;flex:1;justify-content:center}
.at-dots i{width:7px;height:7px;border-radius:50%;background:rgba(226,183,102,.28);transition:all .25s}
.at-dots i.on{width:20px;border-radius:4px;background:#e2b766}
.at-b{font:inherit;font-size:15px;padding:11px 18px;border-radius:12px;border:1px solid rgba(226,183,102,.5);background:rgba(255,240,210,.04);color:#efe4cf;cursor:pointer;min-width:84px}
.at-b.pri{background:linear-gradient(180deg,#f0c873,#c8963e);color:#1a1208;border-color:#f6d896;font-weight:700;box-shadow:0 4px 18px rgba(226,183,102,.35)}
.at-b[hidden]{visibility:hidden;display:inline-block}
.at-spot{position:fixed;z-index:290;border-radius:14px;pointer-events:none;box-shadow:0 0 0 9999px rgba(4,3,8,.66);transition:all .35s cubic-bezier(.25,.9,.3,1)}
.at-spot::after{content:'';position:absolute;inset:-5px;border-radius:17px;border:2px solid #f6d896;animation:at-pulse 1.6s ease-out infinite}
@keyframes at-pulse{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.08)}}
.at-block{position:fixed;inset:0;z-index:289}
.at-bub{position:fixed;z-index:295;width:min(340px,calc(100vw - 24px));background:linear-gradient(180deg,#221b12,#15110b);border:1px solid #e2b766;border-radius:16px;padding:14px 16px 12px;color:#efe4cf;box-shadow:0 12px 40px rgba(0,0,0,.6);transition:top .35s cubic-bezier(.25,.9,.3,1),left .35s cubic-bezier(.25,.9,.3,1),opacity .2s;font-family:inherit}
.at-bub .at-n{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#e2b766;margin-bottom:4px}
.at-bub b.at-t{display:block;font-size:18px;color:#f6d896;margin-bottom:4px}
.at-bub p{margin:0 0 10px;font-size:15px;line-height:1.45}
.at-bub .at-do{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#f6d896}
.at-bub .at-do::before{content:'👆';animation:at-tap 1.2s ease-in-out infinite}
@keyframes at-tap{50%{transform:translateY(-3px)}}
.at-bub .at-row{display:flex;gap:8px;justify-content:space-between;align-items:center}
.at-bub .at-skip{background:none;border:0;color:#a99f90;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:6px 0}
.at-tip{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));z-index:280;width:min(440px,calc(100vw - 20px));display:flex;gap:12px;align-items:flex-start;background:linear-gradient(180deg,#221b12,#15110b);border:1px solid rgba(226,183,102,.7);border-radius:16px;padding:12px 14px;color:#efe4cf;box-shadow:0 14px 40px rgba(0,0,0,.6);transform:translate(-50%,140%);transition:transform .45s cubic-bezier(.2,.9,.25,1.2);font-family:inherit}
.at-tip.up{bottom:auto;transform:translate(-50%,-12px);opacity:0;transition:transform .35s ease,opacity .35s ease}
.at-tip.show{transform:translate(-50%,0);opacity:1}
body:has(#modal.show,#arena3d.on) .at-tip{visibility:hidden}
.at-tip .at-ic{font-size:30px;line-height:1;flex:0 0 auto;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#1a140d;border:1px solid rgba(226,183,102,.5)}
.at-tip .at-n{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#e2b766}
.at-tip b{display:block;font-size:16px;color:#f6d896;margin:1px 0 3px}
.at-tip p{margin:0;font-size:14px;line-height:1.42}
.at-tip .at-ok{margin-left:auto;align-self:center;flex:0 0 auto}
@media (prefers-reduced-motion:reduce){.at-medal,.at-ring,.at-spot::after{animation:none}.at-track,.at-deck,.at-tip{transition:none}}
`;
  function style() { if (document.getElementById('at-css')) return; const s = document.createElement('style'); s.id = 'at-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; return d; };

  // ---------------------------------------------------------------- deck: the how-to sheet
  // a page: {icon (emoji) | img (url), title, text, list: [[icon, bold, rest]], dia: html}
  function pageHTML(p) {
    const art = p.img ? `<img src="${esc(p.img)}" alt="">` : p.svg || esc(p.icon || '✦');
    let h = `<div class="at-art"><span class="at-ring"></span><div class="at-medal">${art}</div></div><h3>${esc(p.title)}</h3>`;
    if (p.text) h += `<p>${esc(p.text)}</p>`;
    if (p.dia) h += `<div class="at-dia">${p.dia}</div>`;
    if (p.list) h += `<ul>${p.list.map(([i, b, r, svg]) => `<li><span class="at-i">${svg || esc(i)}</span><span><b>${esc(b)}</b> ${esc(r || '')}</span></li>`).join('')}</ul>`;
    if (p.after) h += `<p>${esc(p.after)}</p>`;
    return h;
  }
  let open = null;
  function deck(pages, opts = {}) {
    style(); if (open) open.close(false);
    return new Promise(done => {
      const sheet = el('at-sheet'), box = el('at-deck');
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', opts.title || 'How to play');
      box.innerHTML = `<div class="at-top"><span class="at-k">${esc(opts.title || 'How to play')}</span><button class="at-x" aria-label="Close">×</button></div>
        <div class="at-track">${pages.map(p => `<section class="at-page">${pageHTML(p)}</section>`).join('')}</div>
        <div class="at-foot"><button class="at-b" data-a="back">Back</button><div class="at-dots">${pages.map(() => '<i></i>').join('')}</div><button class="at-b pri" data-a="next">Next</button></div>`;
      sheet.appendChild(box); document.body.appendChild(sheet);
      const track = box.querySelector('.at-track'), dots = [...box.querySelectorAll('.at-dots i')], back = box.querySelector('[data-a="back"]'), nxt = box.querySelector('[data-a="next"]');
      let at = 0;
      const go = i => {
        at = Math.max(0, Math.min(pages.length - 1, i)); track.style.transform = `translateX(${-at * 100}%)`;
        dots.forEach((d, j) => d.classList.toggle('on', j === at)); back.hidden = at === 0;
        nxt.textContent = at === pages.length - 1 ? (opts.done || 'Got it') : 'Next';
        const pg = track.children[at]; if (pg) pg.scrollTop = 0;
      };
      const close = (finished = true) => {
        if (!sheet.parentNode) return; open = null; removeEventListener('keydown', key);
        sheet.classList.remove('show'); setTimeout(() => sheet.remove(), reduce() ? 0 : 260);
        if (finished && opts.key) mark(opts.key); done(finished && at === pages.length - 1);
      };
      const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1); };
      addEventListener('keydown', key);
      box.querySelector('.at-x').onclick = () => close();
      sheet.onclick = e => { if (e.target === sheet) close(); };
      back.onclick = () => go(at - 1);
      nxt.onclick = () => at === pages.length - 1 ? close() : go(at + 1);
      // swipe between pages
      let x0 = null, y0 = 0;
      track.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
      track.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(at + (dx < 0 ? 1 : -1)); });
      go(opts.start || 0); requestAnimationFrame(() => sheet.classList.add('show'));
      open = {close};
    });
  }

  // ---------------------------------------------------------------- coach: guided steps on the live page
  // a step: {el: css selector or () => element, title, text, wait: () => bool, doing: 'what to tap', next: 'Next' label,
  //          enter: () => {} (before showing), pad: px}
  let coaching = null;
  function coach(steps, opts = {}) {
    style(); if (coaching) coaching.stop();
    return new Promise(done => {
      const spot = el('at-spot'), bub = el('at-bub'), block = el('at-block');
      let i = -1, raf = 0, poll = 0, alive = true, target = null;
      const find = s => typeof s.el === 'function' ? s.el() : s.el ? document.querySelector(s.el) : null;
      const visible = t => t && t.getClientRects().length && getComputedStyle(t).visibility !== 'hidden';
      const place = () => {
        if (!alive) return; const s = steps[i];
        const t = find(s); target = visible(t) ? t : null;
        const pad = s.pad == null ? 8 : s.pad;
        if (target) {
          const r = target.getBoundingClientRect(), vh = innerHeight, vw = innerWidth;
          const top = Math.max(6, r.top - pad), left = Math.max(4, r.left - pad), w = Math.min(vw - 8, r.width + pad * 2), h = Math.min(vh - 12, r.height + pad * 2);
          Object.assign(spot.style, {top: top + 'px', left: left + 'px', width: w + 'px', height: h + 'px', opacity: 1});
          const bh = bub.offsetHeight || 150, bw = bub.offsetWidth || 320, below = top + h + 12, above = top - bh - 12;
          let by = below + bh < vh - 8 ? below : above > 8 ? above : Math.max(8, vh - bh - 12);
          const bx = Math.max(10, Math.min(vw - bw - 10, left + w / 2 - bw / 2));
          bub.style.top = by + 'px'; bub.style.left = bx + 'px';
        } else {
          Object.assign(spot.style, {top: innerHeight / 2 + 'px', left: innerWidth / 2 + 'px', width: '0px', height: '0px'});
          bub.style.top = Math.max(10, innerHeight / 2 - (bub.offsetHeight || 150) / 2) + 'px'; bub.style.left = Math.max(10, innerWidth / 2 - (bub.offsetWidth || 320) / 2) + 'px';
        }
        raf = requestAnimationFrame(place);
      };
      const show = n => {
        i = n; clearInterval(poll);
        if (i >= steps.length) return stop(true);
        const s = steps[i]; if (s.enter) s.enter();
        if (s.skipIf && s.skipIf()) return show(i + 1);
        const t = find(s); if (t && t.scrollIntoView && !s.noScroll) { const r = t.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 40) t.scrollIntoView({block: 'center', behavior: reduce() ? 'auto' : 'smooth'}); }
        // a step that waits for the player lets taps through to the page; a Next step holds the page still
        block.style.display = s.wait ? 'none' : 'block';
        bub.innerHTML = `<div class="at-n">${esc(opts.title || 'First steps')} · ${i + 1} of ${steps.length}</div><b class="at-t">${esc(s.title)}</b><p>${esc(s.text)}</p>
          <div class="at-row">${s.wait ? `<span class="at-do">${esc(s.doing || 'Your turn')}</span>` : '<span></span>'}<span style="display:flex;gap:6px;align-items:center"><button class="at-skip" data-a="skip">${i === steps.length - 1 ? '' : 'Skip the tour'}</button>${s.wait ? '' : `<button class="at-b pri" data-a="next">${esc(s.next || (i === steps.length - 1 ? 'Play' : 'Next'))}</button>`}</span></div>`;
        if (s.wait) poll = setInterval(() => { if (!alive) return; try { if (s.wait()) { clearInterval(poll); setTimeout(() => show(i + 1), s.delay == null ? 350 : s.delay); } } catch (e) { /* the page moved on */ } }, 200);
      };
      const stop = finished => {
        if (!alive) return; alive = false; coaching = null; cancelAnimationFrame(raf); clearInterval(poll);
        spot.remove(); bub.remove(); block.remove(); removeEventListener('keydown', key);
        if (opts.key && finished !== null) mark(opts.key); done(!!finished);
      };
      const key = e => { if (e.key === 'Escape') stop(false); };
      bub.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'skip') stop(false); else show(i + 1); };
      block.onclick = () => { bub.animate && !reduce() && bub.animate([{transform: 'scale(1)'}, {transform: 'scale(1.04)'}, {transform: 'scale(1)'}], {duration: 260}); };
      document.body.append(block, spot, bub); addEventListener('keydown', key);
      show(0); place();
      coaching = {stop: () => stop(null), get step() { return i; }};
    });
  }

  // ---------------------------------------------------------------- tip: once, the first time something appears
  const queue = []; let tipping = false;
  function tip(key, card) {
    if (!key || seen(key) || queue.some(q => q[0] === key)) return;
    style(); queue.push([key, card]); if (!tipping) nextTip();
  }
  function nextTip() {
    if (queue.length && document.querySelector('#modal.show,#arena3d.on,#act.on')) { tipping = true; setTimeout(nextTip, 500); return; } // never over a choice or a fight
    const q = queue.shift(); if (!q) { tipping = false; return; } tipping = true;
    const [key, c] = q; mark(key);
    const t = el('at-tip', `<div class="at-ic">${c.svg || esc(c.icon || '✦')}</div><div><div class="at-n">${esc(c.kicker || 'New')}</div><b>${esc(c.title)}</b><p>${esc(c.text)}</p></div><button class="at-b pri at-ok">Got it</button>`);
    document.body.appendChild(t);
    // On a match it hangs over the rivals' half, which nobody presses while planning: at the bottom it covered the shop and Fight.
    const under = sel => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r?.height ? r.bottom : 0; };
    const top = Math.max(under('#strip'), innerHeight > innerWidth ? Math.max(under('#tray'), under('#tray .quick-items')) : 0);
    if (top > 0 && top + t.offsetHeight < innerHeight * .62) { t.style.top = top + 8 + 'px'; t.classList.add('up'); }
    requestAnimationFrame(() => t.classList.add('show'));
    const go = () => { clearTimeout(tm); t.classList.remove('show'); setTimeout(() => { t.remove(); nextTip(); }, reduce() ? 0 : 420); };
    let tm; const wait = ms => { tm = setTimeout(() => document.querySelector('#modal.show,#arena3d.on,#act.on') ? wait(4000) : go(), ms); }; wait(c.ms || 12000); // hidden during a choice or a fight (CSS), so it waits its turn
    t.querySelector('.at-ok').onclick = go;
  }
  const busy = () => !!(open || coaching);

  window.AgoraTut = {deck, coach, tip, seen, mark, reset, busy, stopCoach: () => coaching && coaching.stop()};
})();
