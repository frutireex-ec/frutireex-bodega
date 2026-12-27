/* Rex · conexión con la hoja de Google (Apps Script). Funciona sin internet: guarda aquí y sube cuando vuelve la señal. */
import { base, dosMedidas, num, r3, CAP } from "./lenguaje.js";
import { TIPOS, minimo, horaDe, diaDe, gasto } from "./motor.js";
import { filaMedida } from "./catalogo.js";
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
  /* dinero que no es gasto (pagos de deudas, ingresos, traspasos, lo contado en cada cuenta), las ventas que se cargaron y lo que Rex recuerda */
  if (["pago", "ingreso", "traspaso", "apertura", "arqueo"].includes(ev.tipo)) { const x = ({ pago: [ev.det || "Pago de deuda", ev.total, ev.con, ev.prov || ""], ingreso: [ev.det || mov, ev.total, ev.de || "", ev.entra], traspaso: [ev.det || mov, ev.monto, ev.de, ev.a], apertura: ["Fondo para abrir", ev.fondo, "", "CAJA DEL DÍA"], arqueo: ["Contado en ese momento", ev.monto, "", ev.cuenta] })[ev.tipo]; return [[Date.parse(ev.f + "T17:00:00Z"), mov, x[0], x[1], x[2], x[3], [ev.obs, cambio].filter(Boolean).join(" · "), ev.resp || "", F, "", ev.id, ""]]; }
  if (ev.tipo === "ventas") return (ev.filas || []).map(x => [Date.parse(ev.f + "T17:00:00Z"), x[0], x[1], x[3], x[2], ev.archivo || "", ev.resp || "", "", ev.id, ""]);
  if (ev.tipo === "memoria" && ev.texto) return [[t, ev.texto, { apodo: "Otro nombre", regla: "Regla", dato: "Dato", pagina: "Página permitida", camino: "Camino aprendido" }[ev.clase] || "Dato", ev.priv ? "Solo contabilidad" : "Todos", ev.quien || "", F, "", ev.id, ""]];
  if (ev.tipo === "recado") return [fila(null, { mov, a: (H.lugar(ev.para) || {}).n || CAP(ev.para || "") })];
  if (ev.tipo === "aviso") return [fila(null, { mov, a: (ev.para || []).map(n).join(", ") || "Todos" })];
  if (ev.tipo === "decision") return [fila(null, { mov: "Diferencia: " + ({ vuelve: "vuelve", llego: "sí llegó", perdido: "se perdió" }[ev.como] || ev.como) })];
  return [];
}
export const hojaDe = ev => ({ gasto: "Gastos", cierre: "Cierres", pago: "Dinero", ingreso: "Dinero", traspaso: "Dinero", apertura: "Dinero", arqueo: "Dinero", ventas: "Ventas", memoria: "Memoria" })[ev.tipo];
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

/* ───────────── Las pestañas que se arman solas: Entregas, Novedades, Uso diario y Medidas ─────────────
   Cada renglón lleva su clave en la última columna: si ya está en la hoja se cambia ahí mismo, si no se agrega. Solo van los que tocó algún registro nuevo. */
export function tablasHoja(H, cfg, eventos, desde = 0, ahora = Date.now()) {
  const st = H.estado(), n = id => (H.lugar(id) || {}).n || "", por = new Map(eventos.map(e => [e.id, e])), toca = eventos.filter(e => !e.n || e.n > desde), ids = new Set(), usos = new Map(), meds = new Map(), QUE = { merma: "dañado o botado", consumo: "gastado o regalado", venta: "vendido", preparacion: "usado para preparar", conteo: "usado o vendido, según el conteo", perdido: "se perdió" }, FU = { voz: "Voz (Rex)", whatsapp: "WhatsApp", foto: "Foto", pdf: "PDF", pantalla: "Pantalla", texto: "Escrito" };
  const mira = (e, k = 0, an = false) => {
    if (!e || k > 3) return; ids.add(e.id); if (e.ref) { ids.add(e.ref); if (["anula", "dato", "decision"].includes(e.tipo)) mira(por.get(e.ref) || (String(e.ref).startsWith("auto_") ? { id: e.ref, tipo: "recepcion", ref: e.ref.slice(5) } : null), k + 1, an || e.tipo === "anula"); }
    const uso = (l, v, t) => (v || []).forEach(i => { if (l && i && i.p) { const c = [diaDe(t), l, i.p].join("|"); usos.set(c, usos.get(c) || an); } }); /* en cero solo va lo que se anuló */ if (["merma", "consumo", "venta"].includes(e.tipo)) uso(e.de, e.items, e.t); else if (e.tipo === "preparacion") uso(e.en, e.usa, e.t); else if (e.tipo === "conteo") uso(e.en, e.items, e.t); else if (["recepcion", "decision"].includes(e.tipo)) { const m = st.movs.find(x => x.id === e.id), tr = m && (m.envio || (m.dif && { de: m.dif.de })); if (tr) uso(tr.de, m.faltan || (m.dif && m.dif.items), e.t); }
    if (e.tipo === "producto" && e.med) meds.set(e.prod.id + "|" + e.med.m, e);
  }; toca.forEach(e => mira(e)); st.movs.forEach(m => { if (m.ev.auto && ahora - m.t < 26 * 3600000) { ids.add(m.ev.ref); ids.add(m.id); } });
  const cuandoL = (t0, t) => t == null ? "" : (diaDe(t) === diaDe(t0) ? "" : diaDe(t).slice(8) + "/" + diaDe(t).slice(5, 7) + " ") + horaDe(t), vivas = H.entregas({ ids }), hay = new Set(vivas.map(x => x.id)), fecha = t => Date.parse(diaDe(t) + "T17:00:00Z");
  const entrega = (x, estado) => [fecha(x.t), x.tipo === "entrada" ? "" : horaDe(x.t), cuandoL(x.t, x.llego), x.tipo === "entrada" ? "Proveedor" : n(x.de), n(x.a), H.resumenItems(x.items), [x.envio, x.entrego && x.entrego !== x.envio ? "entregó " + x.entrego : ""].filter(Boolean).join(", "), x.recibio, estado || x.estado, [x.obs, x.novedad].filter(Boolean).join(". "), FU[x.fuente] || x.fuente || "", x.id];
  const Entregas = vivas.slice().reverse().map(x => entrega(x)); ids.forEach(id => { const e = por.get(id); if (!e || !["envio", "entrada"].includes(e.tipo) || hay.has(id)) return; const a = st.anulo[id]; if (a) Entregas.push(entrega({ id, tipo: e.tipo, t: e.t, de: e.de, a: e.a, items: (e.items || []).filter(i => H.producto(i.p)), envio: e.tipo === "envio" ? e.resp || "" : e.prov || "", entrego: "", recibio: e.tipo === "entrada" ? e.resp || "" : "", llego: null, obs: e.obs || "", novedad: "", fuente: e.fuente }, (/^(Corregido|Completado)/.test(a.obs) ? "Corregido" : "Anulado") + (a.resp ? " por " + a.resp : ""))); });
  const per = H.percances().filter(x => ids.has(x.id)), hayP = new Set(per.map(x => x.id)), Novedades = per.map(x => [fecha(x.t), horaDe(x.t), n(x.l), x.que, x.items, x.de === "proveedor" ? "Proveedor" : n(x.de), x.envio, x.recibio, x.nota, x.fin, x.id]); ids.forEach(id => { const e = por.get(id), a = st.anulo[id]; if (e && a && !hayP.has(id) && (e.tipo === "merma" || e.tipo === "recepcion" && (e.obs || e.rechaza || e.items) || e.tipo === "entrada" && e.obs)) Novedades.push([fecha(e.t), horaDe(e.t), n(e.de || e.a), "Se anuló", "", "", "", e.resp || "", e.obs || "", "Anulado" + (a.resp ? " por " + a.resp : ""), id]); });
  const Uso = [...usos.keys()].sort().map(k => { const [d, l, p] = k.split("|"), t0 = Date.parse(d + "T05:00:00Z"), g = gasto(st, t0, t0 + 86400000, l).find(x => x.p === p), P = H.producto(p), q = g ? g.q : 0, c = st.costos[p] || (P || {}).c || 0; return !P || !(Math.abs(q) > 0.0005 || usos.get(k)) ? null : [t0 + 12 * 3600000, n(l), P.n, H.cuanto(P, q, l), q, P.u === "u" ? "unidades" : P.u, g ? Object.keys(g.por).filter(x => Math.abs(g.por[x]) > 0.0005).map(x => QUE[x] || x).join(", ") : "", c > 0 ? Math.round(q * c * 100) / 100 : "", k]; }).filter(Boolean);
  const Medidas = [...meds.values()].map(e => { const p = H.producto(e.prod.id), d = st.datos.get(e.id) || {}, x = p && (p.e || []).find(z => z[0] === e.med.m); return x ? filaMedida(p, x[0], x[1], !!(d.resp || e.resp), d.resp || e.resp || "") : null; }).filter(Boolean);
  return Object.fromEntries(Object.entries({ Entregas, Novedades, "Uso diario": Uso, Medidas }).filter(x => x[1].length));
}
