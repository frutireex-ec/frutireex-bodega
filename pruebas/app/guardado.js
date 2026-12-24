/* Rex · lo que se guarda en este equipo (IndexedDB). Si el navegador no lo permite, trabaja en memoria y avisa. */
export async function abrirGuardado(nombre = "rex-bodega") {
  let db = null; const mem = { eventos: new Map(), kv: new Map() };
  if (nombre) try { db = await new Promise((ok, no) => { const r = indexedDB.open(nombre, 1); r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains("eventos")) d.createObjectStore("eventos", { keyPath: "id" }); if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv"); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error("bloqueado")); setTimeout(() => no(new Error("tarda demasiado")), 4000); }); } catch (e) { console.warn("Sin IndexedDB:", e && e.message); }
  const tx = (st, modo, f) => new Promise((ok, no) => { const t = db.transaction(st, modo), s = t.objectStore(st); let r; try { r = f(s); } catch (e) { return no(e); } t.oncomplete = () => ok(r && "result" in r ? r.result : undefined); t.onerror = t.onabort = () => no(t.error); });
  return {
    enMemoria: !db,
    todos: () => db ? tx("eventos", "readonly", s => s.getAll()) : Promise.resolve([...mem.eventos.values()]),
    poner: evs => db ? tx("eventos", "readwrite", s => { evs.forEach(e => s.put(e)); }) : Promise.resolve(evs.forEach(e => mem.eventos.set(e.id, e))),
    soloEstos: evs => db ? tx("eventos", "readwrite", s => { s.clear(); evs.forEach(e => s.put(e)); }) : Promise.resolve(void (mem.eventos.clear(), evs.forEach(e => mem.eventos.set(e.id, e)))),
    leer: k => db ? tx("kv", "readonly", s => s.get(k)) : Promise.resolve(mem.kv.get(k)),
    escribir: (k, v) => db ? tx("kv", "readwrite", s => { s.put(v, k); }) : Promise.resolve(void mem.kv.set(k, v)),
    borrar: () => db ? Promise.all([tx("eventos", "readwrite", s => { s.clear(); }), tx("kv", "readwrite", s => { s.clear(); })]) : Promise.resolve(void (mem.eventos.clear(), mem.kv.clear()))
  };
}
