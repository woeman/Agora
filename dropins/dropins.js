/* Drop-in loader (AI-GUIDE.md). Reads dropins/manifest.json, which GitHub rebuilds after every merge, so files
   that ChatGPT, Gemini or Grok add to a drop-in folder show up without a code change.
   Plain script: load it with <script src="dropins/dropins.js"></script> (or ../dropins/dropins.js from a sub-page).
     DROPINS.ready            Promise of the manifest ({slots:{}} if it's missing or offline)
     DROPINS.list(slot)       [{name, path, group?}] for a slot id in dropins/slots.json (empty if none)
     DROPINS.url(pathOrItem)  the address of a file, from any page
     DROPINS.json(slot)       Promise of every JSON file in a slot, read and joined (arrays are flattened)
     DROPINS.text(item)       Promise of one file's text
   A file that fails to load is skipped quietly; the app always keeps its own built-in content. */
(function () {
  if (window.DROPINS) return;
  var me = document.currentScript && document.currentScript.src;
  var root = me ? new URL("../", me).href : new URL("./", location.href).href;
  var man = { slots: {} };
  var ready = fetch(root + "dropins/manifest.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : { slots: {} }; })
    .catch(function () { return { slots: {} }; })
    .then(function (m) { man = m && m.slots ? m : { slots: {} }; return man; });
  function url(p) { return root + (typeof p === "string" ? p : p.path); }
  function list(slot) { return (man.slots[slot] || []).slice(); }
  function get(item, as) {
    if (item.data !== undefined) return Promise.resolve(as === "json" ? item.data : JSON.stringify(item.data));
    return fetch(url(item)).then(function (r) { if (!r.ok) throw r.status; return as === "json" ? r.json() : r.text(); });
  }
  function json(slot) {
    return ready.then(function () {
      return Promise.all(list(slot).map(function (it) {
        return get(it, "json").then(function (d) { return { item: it, data: d }; }, function () { return null; });
      }));
    }).then(function (rs) {
      var out = [];
      rs.forEach(function (r) { if (!r || r.data == null) return; if (Array.isArray(r.data)) out.push.apply(out, r.data); else out.push(r.data); });
      return out;
    });
  }
  window.DROPINS = { root: root, ready: ready, list: list, url: url, json: json, text: function (it) { return get(it, "text"); } };
})();
