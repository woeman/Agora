// Saga is a trial build behind a password (Will, Dec 22). The title asks for it; saga.html and agora.html?mode=saga
// load this first and send anyone who hasn't entered it back to the title. One correct entry is remembered on the device.
// This is a curtain, not security: the site is static and the repo is public, so anyone reading the source can get past it.
(() => {
  const KEY = 'agora-saga-open', plain = s => s.toLowerCase().replace(/[^a-z]/g, '');
  const stores = () => ['localStorage', 'sessionStorage'].flatMap(n => { try { return [window[n]]; } catch { return []; } });
  const open = () => stores().some(s => { try { return s.getItem(KEY) === '1'; } catch { return false; } });
  window.sagaLock = {
    open,
    // Capitals, spaces and any kind of dash are forgiven: phones like to add them.
    enter(word) {
      if (plain(word) !== plain('agora-saga')) return false;
      for (const s of stores()) try { s.setItem(KEY, '1'); break; } catch { /* storage full or blocked */ }
      return true;
    },
  };
  const page = location.pathname.split('/').pop(), mode = new URLSearchParams(location.search).get('mode') || '';
  const saga = /^saga(\.html)?$/.test(page) || /^agora(\.html)?$/.test(page) && /^(saga|boss-)/.test(mode);
  if (saga && !open()) location.replace('../../index.html?saga=locked');
})();
