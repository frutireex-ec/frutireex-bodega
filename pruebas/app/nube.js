/* Rex · conexión con la hoja de Google (Apps Script). Funciona sin internet: guarda aquí y sube cuando vuelve la señal. */
import { base, dosMedidas, num, r3 } from "./lenguaje.js";
import { TIPOS, minimo, horaDe } from "./motor.js";
import { cuadrar, medioTxt } from "./cuentas.js";

export function leerEnlace(hash) {
  const m = String(hash || "").match(/c=([A-Za-z0-9_-]+)/); if (!m) return null;
  try { const s = m[1].replace(/-/g, "+").replace(/_/g, "/"), c = JSON.parse(atob(s + "===".slice((s.length + 3) % 4))); return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(c.u) && c.k ? { u: c.u, k: c.k } : null; } catch (e) { return null; }
}
export const hacerEnlace = c => "c=" + btoa(JSON.stringify(c)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function crearNube({ conexion, disp, avisar }) {
  let c = conexion || null; const est = { ok: null, ultimo: 0, msj: "" };
  async function pedir(op, datos, tiempo = 60000) {
    if (!c) return { ok: false, error: "sin_conexion", msj: "Este equipo todavía no está conectado a la hoja." };
    const ab = new AbortController(), id = setTimeout(() => ab.abort(), tiempo);
    try {
      const r = await fetch(c.u + "?app=bodega", { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ k: c.k, disp: disp(), op }, datos)), signal: ab.signal, credentials: "omit", redirect: "follow" });
      const j = await r.json(); est.ok = j.error !== "equipo"; est.ultimo = Date.now(); est.msj = j.ok ? "" : j.msj || ""; if (avisar) avisar(est); return j;
    } catch (e) { est.ok = false; est.msj = navigator.onLine === false ? "Sin internet" : ab.signal.aborted ? "La hoja tardó demasiado" : "No se pudo llegar a la hoja"; if (avisar) avisar(est); return { ok: false, error: "red", msj: est.msj }; } finally { clearTimeout(id); }
  }
  return { pedir, estado: est, conectada: () => !!c, conectar: x => { c = x; }, conexion: () => c };
}

const FUENTE = { voz: "Voz (Rex)", whatsapp: "WhatsApp", foto: "Foto", pdf: "PDF", pantalla: "Pantalla", texto: "Escrito" };
/* Renglones para la pestaña «Movimientos», en el orden de sus columnas */
export function filasHoja(ev, H) {
  /* un registro que corrige a otro dice qué decía antes; quién lo cambió lo agrega la hoja cuando se sabe */
  const c0 = ev.corrige && H.cambios ? H.cambios(ev)[0] : null, cambio = c0 && c0.antes ? `Cambiado a las ${horaDe(c0.t)}, antes: ${c0.antes}${c0.quien ? ". Cambiado por " + c0.quien : ""}` : "";
  const P = H.producto, n = id => (H.lugar(id) || {}).n || "", F = FUENTE[ev.fuente] || ev.fuente || "", t = ev.t;
  const fila = (it, o) => { const p = it && P(it.p); return [t, t, o.mov, p ? p.n : "", it && it.n != null ? it.n : it ? it.q : "", it ? (it.e === "unidad" ? "unidad" : it.e || p.u) : "", it ? it.q : "", p ? (p.u === "u" ? "unidad" : p.u) : "", o.de || "", o.a || "", ev.resp || "", [ev.obs, cambio, ev.pq && ev.pq !== ev.resp ? "Para " + ev.pq : "", it && it.nota, ev.tipo === "entrada" && ev.pago ? (ev.pago === "PENDIENTE" ? "Queda por pagar" : "Se pagó " + medioTxt(ev.pago)) : ""].filter(Boolean).join(" · "), F, it && it.costo ? it.costo : "", ev.prov ? ev.prov + (ev.doc ? " · fact. " + ev.doc : "") : "", "", ev.id, ""]; };
  const mov = TIPOS[ev.tipo] || ev.tipo, its = ev.items || [];
  if (ev.tipo === "entrada") return its.map(i => fila(i, { mov, de: "Proveedor", a: n(ev.a) }));
  if (ev.tipo === "envio") return its.map(i => fila(i, { mov, de: n(ev.de), a: n(ev.a) }));
  if (ev.tipo === "recepcion") { const m = H.estado().movs.find(x => x.id === ev.id), tr = m && m.envio; if (ev.rechaza) return [fila(null, { mov: "No aceptado", de: tr ? n(tr.a) : "", a: tr ? n(tr.de) : "" })]; const r = its.map(i => fila(i, { mov, de: tr ? n(tr.de) : "", a: tr ? n(tr.a) : "" })); (m && m.faltan || []).forEach(f => { const x = fila({ p: f.p, q: f.q }, { mov: "Faltó en la llegada", de: tr ? n(tr.de) : "", a: tr ? n(tr.a) : "" }); r.push(x); }); return r; }
  if (["merma", "consumo", "venta"].includes(ev.tipo)) return its.map(i => fila(i, { mov, de: n(ev.de) }));
  if (ev.tipo === "preparacion") return its.map(i => fila(i, { mov, a: n(ev.en) })).concat((ev.usa || []).map(i => fila(i, { mov: "Usado para preparar", de: n(ev.en) })));
  if (ev.tipo === "conteo") return its.map(i => fila(i, { mov: ev.clase === "sobrante" ? "Sobrante" : mov, a: n(ev.en) }));
  if (ev.tipo === "pedido") return its.map(i => fila(i, { mov, de: n(ev.de), a: n(ev.a) }));
  /* el dinero va a sus propias pestañas, con las columnas del Control Financiero */
  if (ev.tipo === "gasto") return [[Date.parse(ev.f + "T17:00:00Z"), ev.cat, ev.prov || "", ev.det, ev.cant == null ? 1 : ev.cant, ev.um || "", ev.cant > 0 ? Math.round(ev.total / ev.cant * 100) / 100 : ev.total, "", ev.total, ev.pago === "PENDIENTE" ? "PENDIENTE" : "PAGADO", ev.pago === "PENDIENTE" ? "" : ev.pago, [ev.obs, cambio].filter(Boolean).join(" · "), n(ev.en), ev.resp || "", F, "", ev.id, ""]];
  if (ev.tipo === "cierre") { const c = cuadrar(ev); return [[Date.parse(ev.f + "T17:00:00Z"), n(ev.en), ev.venta, ev.fondo, ev.gastos, ev.contado, ev.transf, c.ventasEf, c.cobrado, c.dif, c.estado, ev.retiro, ev.queda, [ev.obs, cambio].filter(Boolean).join(" · "), ev.resp || "", "", ev.id, ""]]; }
  if (ev.tipo === "aviso") return [fila(null, { mov, a: (ev.para || []).map(n).join(", ") || "Todos" })];
  if (ev.tipo === "decision") return [fila(null, { mov: "Diferencia: " + ({ vuelve: "vuelve", llego: "sí llegó", perdido: "se perdió" }[ev.como] || ev.como) })];
  return [];
}
export const hojaDe = ev => ({ gasto: "Gastos", cierre: "Cierres" })[ev.tipo];
/* La pestaña «Inventario»: un renglón por producto, las dos medidas en cada lugar */
export function tablaInventario(H, cfg, cats) {
  const st = H.estado(), L = cfg.lugares, cab = ["Producto", "Categoría", ...L.map(l => l.n), "En camino", "Total", "Unidad", "Bajo el mínimo", "Actualizado"], filas = [];
  Object.values(st.prods).filter(p => p.act !== false).forEach(p => {
    if (!L.some(l => st.stock[l.id][p.id] != null) && !st.transito.some(t => t.queda.some(q => q.p === p.id))) return;
    const cam = st.transito.reduce((s, t) => s + t.queda.filter(q => q.p === p.id).reduce((z, q) => z + q.q, 0), 0), tot = r3(L.reduce((s, l) => s + (st.stock[l.id][p.id] || 0), 0) + cam);
    filas.push([p.n, (cats.find(c => c[0] === p.cat) || [, "Otros"])[1], ...L.map(l => st.stock[l.id][p.id] == null ? "sin contar" : dosMedidas(p, st.stock[l.id][p.id])), cam ? dosMedidas(p, cam) : "", tot, p.u === "u" ? "unidad" : p.u, L.filter(l => st.visto[l.id][p.id] && minimo(p, l) > 0 && st.stock[l.id][p.id] < minimo(p, l)).map(l => l.n).join(", "), ""]);
  });
  if (filas.length) filas[0][filas[0].length - 1] = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 16).replace("T", " ");
  return { cab, filas };
}
