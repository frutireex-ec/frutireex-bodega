/* Rex · motor de inventario.
   Todo lo que pasa es un EVENTO que nunca se borra (entrada, envio, recepcion, merma, consumo, venta, preparacion, conteo, pedido, decision,
   aviso, gasto, cierre, producto, anula). El inventario se vuelve a calcular desde los eventos, en el orden en que pasaron las cosas y no en el que llegaron:
   una nota de voz de ayer que se importa hoy cae en su lugar, y un conteo posterior la absorbe. La IA nunca suma ni resta: eso se hace aquí.

   Evento: { id, t, tipo, de, a, en, items: [{ p, q, n, e, nota }], ref, resp, obs, fuente, … }   (q siempre en la unidad base del producto) */
import { r3 } from "./lenguaje.js";

const EPS = 0.0005;
export const FUERA = ["producto", "dato", "anula"];   // eventos que no son movimientos
/* Lo que lleva Rex contabilidad y lo que recuerda Rex: no mueve productos, así que el inventario no lo mira */
const DE_CUENTAS = new Set(["pago", "ingreso", "traspaso", "apertura", "arqueo", "ventas", "memoria", "aprendio", "recado_visto"]), ajeno = e => DE_CUENTAS.has(e.tipo) || !!e.conta && e.tipo !== "recado";
export const TIPOS = {
  entrada: "Entrada", envio: "Envío", recepcion: "Llegada", merma: "Dañado o botado", consumo: "Consumo", venta: "Venta", preparacion: "Preparación",
  conteo: "Conteo", pedido: "Pedido", pedido_fin: "Pedido cerrado", decision: "Diferencia resuelta", aviso: "Aviso", gasto: "Gasto", cierre: "Cierre de caja", producto: "Producto nuevo", anula: "Anulación", recado: "Recado", pago: "Pago de deuda", ingreso: "Ingreso", traspaso: "Dinero movido", apertura: "Apertura de caja", arqueo: "Dinero contado", ventas: "Reporte de ventas", memoria: "Memoria", aprendio: "Aprendizaje"
};
/* Día de Ecuador (UTC-5, sin horario de verano): AAAA-MM-DD */
export const diaDe = t => new Date(t - 5 * 3600000).toISOString().slice(0, 10);
export const horaDe = t => new Date(t - 5 * 3600000).toISOString().slice(11, 16);

/* Un evento está vivo si ninguna anulación viva lo apunta (anular una anulación lo revive). */
export function vivos(evs) {
  const contra = new Map(), memo = new Map();
  evs.forEach(e => { if (e.tipo === "anula" && e.ref) { if (!contra.has(e.ref)) contra.set(e.ref, []); contra.get(e.ref).push(e.id); } });
  const vivo = id => { if (memo.has(id)) return memo.get(id); memo.set(id, true); const v = !(contra.get(id) || []).some(vivo); memo.set(id, v); return v; };
  return vivo;
}

/* Lo que se agregó después a un registro: { id → { resp, obs, pago, caja, prov (quién lo vendió o lo trajo), entrega (quién lo entregó en la mano) } } */
export function completados(evs, vivo) {
  const m = new Map(); evs.filter(e => e.tipo === "dato" && vivo(e.id) && e.ref).sort((a, b) => a.t - b.t).forEach(e => { const d = m.get(e.ref) || {}; ["resp", "pago", "caja", "prov", "entrega", "recibe", "rev"].forEach(k => { if (e[k]) d[k] = e[k]; }); if (e.obs) d.obs = d.obs ? d.obs + ". " + e.obs : e.obs; m.set(e.ref, d); }); return m;
}

/* cfg = { lugares, productos, autoHoras }   →   estado calculado hasta «ahora» */
export function calcular(eventos, cfg, ahora = Date.now()) {
  const lug = cfg.lugares.map(l => l.id), autoMs = (cfg.autoHoras == null ? 12 : cfg.autoHoras) * 3600000;
  const vistos = new Set(), evs = [];
  for (const e of eventos) if (e && e.id && !vistos.has(e.id)) { vistos.add(e.id); evs.push(e); }
  const vivo = vivos(evs);
  const st = { t: ahora, stock: {}, transito: [], pedidos: [], diferencias: [], conteos: {}, visto: {}, movs: [], salidas: [], prods: {}, costos: {}, avisos: [], recados: [], n: evs.length };
  lug.forEach(l => { st.stock[l] = {}; st.conteos[l] = {}; st.visto[l] = {}; });
  cfg.productos.forEach(p => { st.prods[p.id] = p; });
  /* productos creados o corregidos por voz: valen desde siempre (así una nota vieja también los reconoce) */
  evs.filter(e => e.tipo === "producto" && vivo(e.id) && e.prod).sort((a, b) => a.t - b.t).forEach(e => {
    const b = st.prods[e.prod.id]; let p = e.prod; /* si la tabla «Medidas» de la hoja es más nueva que lo que aprendió Rex, manda la hoja */
    if (p.e && b && b.medidas && cfg.leido) { const hace = cfg.leido - (e.creado || e.t); if (hace > 90000) p = Object.assign({}, p, { e: b.e.concat(hace < 86400000 ? p.e.filter(x => !b.e.some(y => y[0] === x[0])) : []) }); } st.prods[p.id] = Object.assign({}, b || {}, p); });

  /* lo que se completó después (quién fue, una observación, con qué se pagó) se pega al registro original */
  const datos = completados(evs, vivo);
  const conLlegada = new Set(evs.filter(e => e.tipo === "recepcion" && vivo(e.id)).map(e => e.ref));
  const cola = evs.filter(e => vivo(e.id) && e.tipo !== "anula" && e.tipo !== "dato" && !ajeno(e)).map(e => datos.has(e.id) ? Object.assign({}, e, datos.get(e.id), { obs: [e.obs, datos.get(e.id).obs].filter(Boolean).join(". ") || undefined }) : e);
  /* Un envío que nadie confirmó en «autoHoras» se da por recibido completo, a esa hora, y queda marcado. */
  if (autoMs > 0) evs.forEach(e => { if (e.tipo === "envio" && vivo(e.id) && !e.directo && !conLlegada.has(e.id) && e.t + autoMs <= ahora) cola.push(Object.assign({ id: "auto_" + e.id, tipo: "recepcion", ref: e.id, t: e.t + autoMs, auto: true }, (d => d ? { resp: d.resp, obs: d.obs } : {})(datos.get("auto_" + e.id)))); }); /* si después dicen quién lo recibió, el nombre se le pone igual */
  const orden = { envio: 0, entrada: 0, preparacion: 1, recepcion: 2, conteo: 3 };
  cola.sort((a, b) => a.t - b.t || (orden[a.tipo] ?? 1) - (orden[b.tipo] ?? 1) || (a.n || 1e9) - (b.n || 1e9) || (a.id < b.id ? -1 : 1));

  const trans = new Map(), peds = new Map(), difs = new Map();
  const mas = (l, p, q) => { if (!st.stock[l]) return; st.stock[l][p] = r3((st.stock[l][p] || 0) + q); if (q > EPS) st.visto[l][p] = true; };
  const gasta = (l, p, q, por, e) => { mas(l, p, -q); if (q > EPS || q < -EPS) st.salidas.push({ t: e.t, l, p, q: r3(q), por, ref: e.id }); };
  const sumar = items => { const m = new Map(); (items || []).forEach(i => { if (i && i.p && isFinite(i.q)) m.set(i.p, r3((m.get(i.p) || 0) + +i.q)); }); return m; };

  for (const e of cola) {
    const mov = { ev: e, id: e.id, t: e.t, tipo: e.tipo };
    if (e.tipo === "entrada") { sumar(e.items).forEach((q, p) => mas(e.a, p, q)); (e.items || []).forEach(i => { if (i.costo > 0 && i.q > 0) st.costos[i.p] = r3(i.costo / i.q); }); }
    else if (e.tipo === "envio") {
      const m = sumar(e.items); m.forEach((q, p) => mas(e.de, p, -q));
      if (e.directo) m.forEach((q, p) => mas(e.a, p, q));
      else trans.set(e.id, { id: e.id, t: e.t, de: e.de, a: e.a, resp: e.resp || "", para: e.pq || "", queda: m, items: e.items, obs: e.obs || "" });
      /* un envío puede atender varios pedidos del mismo lugar: se reparte en orden, sin contar dos veces lo mismo */
      const resta = new Map(m); [e.ref, ...(e.refs || [])].filter(r => r && peds.has(r)).forEach(ref => { const pd = peds.get(ref); resta.forEach((q, p) => { if (!(q > EPS) || !pd.queda.has(p)) return; const hay = pd.queda.get(p), r = r3(hay - q); if (r > EPS && !e.cierra) pd.queda.set(p, r); else pd.queda.delete(p); resta.set(p, Math.max(0, r3(q - hay))); }); pd.atendido = e.id; if (e.cierra || !pd.queda.size) pd.fin = "despachado"; });
    }
    else if (e.tipo === "recepcion") {
      const tr = trans.get(e.ref);
      if (!tr) { mov.nota = "sin_envio"; st.movs.push(mov); continue; }
      mov.envio = tr;
      if (e.rechaza) { tr.queda.forEach((q, p) => mas(tr.de, p, q)); trans.delete(e.ref); }
      else {
        const llego = e.items ? sumar(e.items) : new Map(tr.queda), faltan = [];
        /* lo que llegó de más también salió de donde lo mandaron, aunque nadie lo haya anotado al salir */
        llego.forEach((q, p) => { mas(tr.a, p, q); const z = r3(q - (tr.queda.get(p) || 0)); if (z > EPS) { mas(tr.de, p, -z); (mov.demas = mov.demas || []).push({ p, q: z }); } });
        tr.queda.forEach((q, p) => { const f = r3(q - (llego.get(p) || 0)); if (f > EPS) faltan.push({ p, q: f }); });
        trans.delete(e.ref);
        if (faltan.length) {
          mov.faltan = faltan;
          if (e.falta === "vuelve") faltan.forEach(f => mas(tr.de, f.p, f.q));
          else if (e.falta === "espera") trans.set(e.ref, Object.assign({}, tr, { queda: new Map(faltan.map(f => [f.p, f.q])), resto: true }));
          else if (e.falta === "perdido") faltan.forEach(f => st.salidas.push({ t: e.t, l: tr.de, p: f.p, q: f.q, por: "perdido", ref: e.id }));
          else difs.set(e.id, { id: e.id, t: e.t, de: tr.de, a: tr.a, items: faltan, envio: e.ref, salio: tr.items });
        }
      }
    }
    else if (e.tipo === "decision") {
      const d = difs.get(e.ref);
      if (d) { difs.delete(e.ref); mov.dif = d;
        if (e.como === "vuelve") d.items.forEach(f => mas(d.de, f.p, f.q)); else if (e.como === "llego") d.items.forEach(f => mas(d.a, f.p, f.q)); else d.items.forEach(f => st.salidas.push({ t: e.t, l: d.de, p: f.p, q: f.q, por: "perdido", ref: e.id })); }
    }
    else if (e.tipo === "merma" || e.tipo === "consumo" || e.tipo === "venta") sumar(e.items).forEach((q, p) => gasta(e.de, p, q, e.tipo, e));
    else if (e.tipo === "preparacion") {
      sumar(e.usa).forEach((q, p) => gasta(e.en, p, q, "preparacion", e));
      /* lo que se lava o se pica no aparece de la nada: «hay» = de lo que ya había, «ya» = estaba ahí sin anotar, un lugar = lo trajeron de allá */
      (e.items || []).forEach(i => { if (!i || !i.p || !isFinite(i.q)) return; if (!i.o) mas(e.en, i.p, i.q); else if (st.stock[i.o]) { mas(i.o, i.p, -i.q); mas(e.en, i.p, i.q); } else { const h = Math.max(0, (st.stock[e.en] || {})[i.p] || 0); mas(e.en, i.p, i.o === "ya" && i.q > h ? r3(i.q - h) : 0); } });
    }
    else if (e.tipo === "conteo") {
      mov.lineas = [];
      sumar(e.items).forEach((real, p) => {
        /* lo que venía en camino hacia aquí ya está físicamente en lo contado */
        trans.forEach((tr, id) => { if (tr.a === e.en && tr.queda.has(p) && tr.t < e.t) { mas(e.en, p, tr.queda.get(p)); tr.queda.delete(p); tr.contado = true; if (!tr.queda.size) trans.delete(id); } });
        const antes = st.stock[e.en] && st.stock[e.en][p] != null ? st.stock[e.en][p] : null, dif = r3(real - (antes || 0)), primero = !st.conteos[e.en][p];
        if (st.stock[e.en]) st.stock[e.en][p] = r3(real);
        if (st.visto[e.en]) st.visto[e.en][p] = true;
        st.conteos[e.en][p] = { t: e.t, q: r3(real), dif, resp: e.resp || "", id: e.id };
        mov.lineas.push({ p, antes, real: r3(real), dif, primero });
        /* lo que falta al contar es lo que se usó o se vendió desde el conteo anterior (el primer conteo solo fija el punto de partida) */
        if (!primero && Math.abs(dif) > EPS) st.salidas.push({ t: e.t, l: e.en, p, q: r3(-dif), por: "conteo", ref: e.id });
      });
    }
    else if (e.tipo === "pedido") peds.set(e.id, { id: e.id, t: e.t, de: e.de, a: e.a, resp: e.resp || "", items: e.items, queda: sumar(e.items), obs: e.obs || "" });
    else if (e.tipo === "pedido_fin") { const pd = peds.get(e.ref); if (pd) { pd.fin = e.motivo || "cerrado"; mov.pedido = pd; } }
    else if (e.tipo === "aviso") st.avisos.push(e);
    else if (e.tipo === "recado") { st.recados.push(e); continue; }
    st.movs.push(mov);
  }
  /* «¿ya entró lo que compró contabilidad?» se contesta solo cuando la bodega anota esa entrada */
  { const vistos = new Set(evs.filter(e => e.tipo === "recado_visto" && vivo(e.id)).map(e => e.ref)); st.recados = st.recados.filter(r => !vistos.has(r.id) && !(r.clase === "entrada" && st.movs.some(m => m.tipo === "entrada" && m.t > r.t - 2 * 86400000 && (r.items || []).some(i => (m.ev.items || []).some(j => j.p === i.p))))); }
  const plano = m => [...m.entries()].map(([p, q]) => ({ p, q }));
  /* si queda completo lo que dijeron, se muestra como lo dijeron: «8 latas», no «8 kg» */
  const dicho = x => plano(x.queda).map(q => { const o = (x.items || []).filter(i => i.p === q.p); return o.length === 1 && o[0].e && o[0].n != null && Math.abs(o[0].q - q.q) < 0.001 ? Object.assign({}, q, { n: o[0].n, e: o[0].e }) : q; });
  st.transito = [...trans.values()].map(t => Object.assign({}, t, { queda: dicho(t) }));
  st.pedidos = [...peds.values()].filter(p => !p.fin && p.queda.size).map(p => Object.assign({}, p, { queda: dicho(p) }));
  /* lo que faltó se dice en el empaque en que salió: «falta una caja», «faltan nueve libras» */
  const enLoQueSalio = (f, its) => { const o = (its || []).filter(i => i.p === f.p); if (o.length !== 1 || !o[0].e || !(o[0].n > 0) || !(o[0].q > 0)) return f; const n = f.q / (o[0].q / o[0].n), k = Math.round(n * 4) / 4; return k > 0 && Math.abs(n - k) < 0.02 ? Object.assign({}, f, { n: k, e: o[0].e }) : f; };
  st.diferencias = [...difs.values()].map(d => Object.assign({}, d, { items: d.items.map(f => enLoQueSalio(f, d.salio)) }));
  st.anulados = evs.filter(e => !vivo(e.id)).map(e => e.id);
  /* quién anuló o corrigió cada registro, y cuándo */
  st.anulo = {}; evs.forEach(e => { if (e.tipo === "anula" && e.ref && vivo(e.id)) st.anulo[e.ref] = { t: e.t, resp: (datos.get(e.id) || {}).resp || e.resp || "", obs: e.obs || "", id: e.id }; });
  /* lo que alguien borró (lo corregido no cuenta: ahí está el registro nuevo). Se muestra con el nombre de quien lo borró. */
  { const con = new Set(evs.filter(e => e.corrige && vivo(e.id)).map(e => e.corrige)), por = new Map(evs.map(e => [e.id, e])); st.borrados = evs.filter(e => e.tipo === "anula" && vivo(e.id) && por.has(e.ref) && !ajeno(por.get(e.ref)) && por.get(e.ref).tipo !== "recado" && !con.has(e.ref) && !/^(Corregido|Completado|Se volvió a cerrar)|junto con su envío$/.test(e.obs || "")).map(e => ({ id: e.id, t: e.t, resp: (datos.get(e.id) || {}).resp || e.resp || "", motivo: e.obs || "", ev: por.get(e.ref) })); }
  st.datos = datos; st.negativos = []; lug.forEach(l => Object.keys(st.stock[l]).forEach(p => { if (st.stock[l][p] < -EPS) st.negativos.push({ l, p, q: st.stock[l][p] }); }));
  return st;
}

/* Mínimo de un producto en un lugar (por lugar o por tipo de lugar) */
export function minimo(p, lugar) { const m = p.min || {}; return m[lugar.id] != null ? m[lugar.id] : m[lugar.tipo] || 0; }
export function bajos(st, cfg, lugarId) {
  const r = [];
  cfg.lugares.forEach(l => { if (lugarId && l.id !== lugarId) return; Object.values(st.prods).forEach(p => { if (p.act === false) return; const m = minimo(p, l); if (!(m > 0)) return; const hay = st.stock[l.id][p.id]; if (hay == null || !st.visto[l.id][p.id]) return; if (hay < m - EPS) r.push({ l: l.id, p: p.id, hay, min: m, agotado: hay <= EPS }); }); });
  return r.sort((a, b) => a.hay / a.min - b.hay / b.min);
}
/* Lo que se gastó (vendido, usado, preparado, dañado, regalado) entre dos momentos */
export function gasto(st, desde, hasta, lugarId) {
  const m = new Map();
  st.salidas.forEach(s => { if (s.t < desde || s.t >= hasta || (lugarId && s.l !== lugarId)) return; const k = s.l + "|" + s.p, g = m.get(k) || { l: s.l, p: s.p, q: 0, por: {} }; g.q = r3(g.q + s.q); g.por[s.por] = r3((g.por[s.por] || 0) + s.q); m.set(k, g); });
  return [...m.values()].filter(g => Math.abs(g.q) > EPS).sort((a, b) => b.q - a.q);
}

/* Revisión antes de guardar. Devuelve avisos; quien registra decide si confirma. No bloquea: lo que ya pasó, pasó. */
export function revisar(ev, st, cfg) {
  const av = [], sale = ev.tipo === "envio" || ev.tipo === "merma" || ev.tipo === "consumo" || ev.tipo === "venta" ? ev.de : null, m = new Map();
  (ev.items || []).forEach(i => m.set(i.p, r3((m.get(i.p) || 0) + i.q)));
  if (sale) m.forEach((q, p) => { const hay = st.stock[sale][p]; if (hay == null || !st.conteos[sale][p]) av.push({ tipo: "sin_conteo", p, l: sale }); else if (hay + EPS < q) av.push({ tipo: "no_alcanza", p, l: sale, hay, pide: q }); });
  if (ev.tipo === "preparacion") { const u = new Map(); (ev.usa || []).forEach(i => u.set(i.p, r3((u.get(i.p) || 0) + i.q))); u.forEach((q, p) => { const hay = st.stock[ev.en][p]; if (hay != null && st.conteos[ev.en][p] && hay + EPS < q) av.push({ tipo: "no_alcanza", p, l: ev.en, hay, pide: q }); }); }
  /* cantidad rara: más del triple de lo más grande que se ha movido de ese producto en ese mismo tipo de movimiento */
  if (ev.tipo !== "conteo" && ev.tipo !== "pedido") m.forEach((q, p) => {
    let max = 0, n = 0; st.movs.forEach(x => { if (x.tipo !== ev.tipo) return; (x.ev.items || []).forEach(i => { if (i.p === p) { n++; if (i.q > max) max = i.q; } }); });
    if (n >= 3 && q > max * 3 + EPS) av.push({ tipo: "mucho", p, q, max });
  });
  /* precio raro: cuatro veces más o menos que la última compra de lo mismo. Casi siempre es un número mal oído («1,63» por «63») */
  if (ev.tipo === "entrada") { const cuesta = (e, p) => { const v = (e.items || []).filter(i => i.p === p), q = v.reduce((s, i) => s + i.q, 0), c = v.reduce((s, i) => s + (i.costo || 0), 0) || (v.length === (e.items || []).length && e.total > 0 ? e.total : 0); return q > 0 && c > 0 ? c / q : 0; };
    m.forEach((q, p) => { const hoy = cuesta(ev, p); if (!hoy) return; const a = st.movs.filter(x => x.tipo === "entrada" && x.id !== ev.id && cuesta(x.ev, p) > 0).pop(); if (!a) return; const era = cuesta(a.ev, p), r = hoy / era; if (r > 4 || r < 0.25) av.push({ tipo: "precio", p, era: Math.round(era * q * 100) / 100, hoy: Math.round(hoy * q * 100) / 100 }); }); }
  /* repetido: lo mismo, entre los mismos lugares, en los últimos 10 minutos; o en la última hora y media si llegó por otro lado
     (lo dijeron a Rex y también lo mandaron por WhatsApp o en una foto) */
  const huella = x => [x.tipo, x.de || "", x.a || "", x.en || "", (x.items || []).map(i => i.p + ":" + r3(i.q)).sort().join(",")].join("|"), h = huella(ev);
  const igual = st.movs.find(x => x.ev !== ev && x.id !== ev.id && Math.abs(x.t - ev.t) <= ((x.ev.fuente || "") !== (ev.fuente || "") && [x.ev.fuente, ev.fuente].some(f => f === "whatsapp" || f === "foto" || f === "pdf") ? 90 : 10) * 60000 && huella(x.ev) === h);
  if (igual) av.push({ tipo: "repetido", ref: igual.id, t: igual.t, resp: igual.ev.resp || "", fuente: igual.ev.fuente || "" });
  return av;
}
