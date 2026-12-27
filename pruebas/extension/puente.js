/* Une la página de Rex con la extensión. Solo corre en la página de Rex. */
(() => {
  const V = chrome.runtime.getManifest().version, dice = m => postMessage(m, location.origin); document.documentElement.dataset.rexExt = V;
  addEventListener("message", e => {
    if (e.source !== window || e.origin !== location.origin || !e.data || e.data.rex !== "pide") return; const { id, op, d } = e.data;
    try { chrome.runtime.sendMessage({ op, d }, r => { const x = chrome.runtime.lastError; dice({ rex: "dice", id, r: x ? { ok: false, error: x.message } : r }); }); } catch (x) { dice({ rex: "dice", id, r: { ok: false, error: "La extensión se actualizó. Recarga esta página." } }); }
  });
  chrome.runtime.onMessage.addListener(m => { if (m && m.aviso) dice(Object.assign({ rex: "avisa" }, m)); }); dice({ rex: "avisa", aviso: "lista", v: V });
})();
