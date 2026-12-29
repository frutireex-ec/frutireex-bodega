/* Rex · aprende en el momento.
   Una lección es «cuando dicen esto, es aquello». Sale de lo que pasó de verdad: alguien pidió algo, se resolvió (casi siempre con Gemini) y nadie lo corrigió.
   La próxima vez que lo digan, o que digan algo parecido, la red propia ya lo entiende: contesta al instante, y también sin internet.
   Cuatro cuidados, para no aprender mal:
   · solo aprende lo que sabría repetir igual: si con esa clase el código arma otra cosa (otra cantidad, otra cuenta), no es una buena lección;
   · espera a lo que digan después: si lo corrigen o lo borran, la lección se suelta, aunque sea al otro día;
   · si la red estaba muy segura de otra cosa, hacen falta dos veces;
   · una respuesta suelta («Ana», «la caja», «tres») depende de la pregunta, y no se aprende. */
import { COSAS } from "./red.js"; import { norm, numero } from "./lenguaje.js"; import { DE_BODEGA } from "./solo.js";

const hay = v => !(v == null || v === "" || v === false || Array.isArray(v) && !v.length), cerca = (a, b) => { const x = numero(a), y = numero(b); return x == null || y == null ? x == null && y == null : Math.abs(x - y) < 0.005; };
const mismoTxt = (a, b) => { const x = norm(a || ""), y = norm(b || ""); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); }, largas = t => norm(t || "").split(/[^a-z0-9]+/).filter(w => w.length > 3);
/* Con qué se pagó, sin importar cómo lo escribió cada uno */
const medio = x => { const t = norm(x || ""); return !t ? "" : /guardad/.test(t) ? "guardado" : /pagar|pendiente|debiendo|cobrar/.test(t) ? "pendiente" : /caja|efectivo/.test(t) ? "caja" : /tarjeta/.test(t) ? "tarjeta" : /duen|personal|casa|bolsillo/.test(t) ? "dueños" : "banco"; };
/* Qué clases pudo ser, según la herramienta con que se resolvió */
const BODEGA = { registrar: a => [norm(a.tipo || "")], recibir: a => [a.no_aceptado ? "rechazar" : "recibir"], contar: () => ["conteo"], despachar: () => ["despachar"], avisar: () => ["aviso"], medida: () => ["medida"], gasto: () => ["gasto"], cierre_caja: () => ["cerrar_caja"], estoy_en: () => ["lugar"], consultar: () => ["existencias", "movimientos", "que_comprar", "al_dia"] };
const CONTA = { gasto: a => hay(a.abono) || medio(a.pagado_con) === "pendiente" ? ["deuda", "gasto"] : ["gasto", "deuda"], pagar: () => ["pagar"], ingreso: () => ["ingreso"], mover: () => ["traspaso"], caja: a => [/abr/.test(norm(a.que || "")) ? "abrir_caja" : "cerrar_caja"], saldo: () => ["contar_plata"], consultar: () => ["ver_ventas", "ver_gastos", "ver_ganancia", "ver_caja", "ver_dinero", "ver_deudas", "ver_precio", "margen", "cruce", "menu"], analizar: () => ["como_va", "por_que", "pronostico", "se_acaba", "que_comprar", "que_pasaria", "equilibrio", "meta", "consejo", "raro", "al_dia", "clima", "por_dia", "compara", "como_fue", "pagos", "alcanza", "pensar"],
  explica: () => ["explica"], encargo: () => ["encargo"], informe: () => ["informe"], preguntar_a: a => a.agente === "web" ? ["menu", "opiniones", "se_puede", "margen"] : ["existencias", "movimientos", "aviso"], mostrar: () => ["mostrar", "cargar"], pagina: a => [/bajar/.test(a.accion || "") ? "bajar" : "abrir_pagina"], memoria: a => [/olvid/.test(a.accion || "") ? "olvida" : /busc/.test(a.accion || "") ? "que_sabes" : "recuerda"] };
/* ¿Lo que armaría el código con esa clase es lo mismo que se hizo? */
export function igualBodega(v, n, a, idDe) {
  if (!v || !v.length || v.some(x => x[0] !== n)) return false; const b = v[0][1] || {}, firma = x => (x.items || []).map(i => `${idDe(i.producto) || norm(i.producto)}:${numero(i.cantidad)}`).sort().join();
  if (n === "registrar" || n === "contar") return norm(b.tipo || "") === norm(a.tipo || "") && firma(a) !== "" && firma(a) === firma(b) && (!hay(a.a) || !hay(b.a) || mismoTxt(a.a, b.a)) && !(a.tipo === "envio" && hay(a.a) !== hay(b.a)) && hay(a.observacion) === hay(b.observacion) && (!hay(a.proveedor) || mismoTxt(a.proveedor, b.proveedor));
  if (n === "recibir") return !!a.no_aceptado === !!b.no_aceptado && firma(a) === firma(b) && hay(a.novedad || a.observacion) === hay(b.novedad || b.observacion); if (n === "consultar") return norm(b.que || "") === norm(a.que || "") && hay(a.producto) === hay(b.producto) && hay(a.persona) === hay(b.persona); if (n === "gasto") return cerca(a.total, b.total); if (n === "medida") return cerca(a.cuanto_trae, b.cuanto_trae) && hay(b.producto); return true;
}
export function igualConta(e, n, a) {
  if (!e || e.n !== n) return false; const b = e.a || {}, mismo = k => hay(a[k]) === hay(b[k]) && (!hay(a[k]) || mismoTxt(a[k], b[k])), VAGO = /^(?:hoy|ahora|este mes|esta semana|mes|semana|actual|siempre|todo|total)?$/;
  if (/^(?:gasto|pagar|ingreso)$/.test(n)) { if (!cerca(a.total, b.total) || !cerca(a.abono, b.abono) || hay(b.pagado_con) && medio(a.pagado_con) !== medio(b.pagado_con) || hay(b.entra_a) && medio(a.entra_a) !== medio(b.entra_a) || !!a.por_cobrar !== !!b.por_cobrar) return false; const de = new Set(largas([a.detalle, a.proveedor, a.persona, a.a_quien, a.de_quien, a.observacion, a.medida, a.clase].join(" "))), w = largas([b.detalle, b.proveedor, b.persona, b.a_quien, b.de_quien].join(" ")); return w.filter(x => ![...de].some(y => y.slice(0, 5) === x.slice(0, 5))).length <= (w.length > 2 ? 1 : 0); }
  if (n === "mover") return cerca(a.monto, b.monto) && medio(a.de) === medio(b.de) && medio(a.a) === medio(b.a); if (n === "saldo") return cerca(a.monto, b.monto) && medio(a.cuenta) === medio(b.cuenta); if (n === "caja") return ["fondo", "venta", "efectivo", "transferencias", "queda", "gastos"].every(k => cerca(a[k], b[k])); if (n === "consultar" || n === "analizar") return norm(a.que || "") === norm(b.que || "") && ["producto", "proveedor", "categoria", "por", "promedio", "pagado_con", "cuenta"].every(mismo) && (norm(a.periodo || "") === norm(b.periodo || "") || VAGO.test(norm(a.periodo || "")) && VAGO.test(norm(b.periodo || ""))) && !hay(a.desde) === !hay(b.desde); if (n === "preguntar_a") return a.agente === b.agente; return true;
}
/* Lo que contesta una pregunta o cierra la conversación no enseña nada */
const NOENSENA = /^(?:responsable|confirmar|soy|terminar|motivo|resolver|alarma|saludo|recados|oficina|producto_nuevo|sigue|esperar)$/;

export function crearAprendiz({ instinto, memoria, bodega = null, conta = null, ahora = () => Date.now(), al = () => {} }) {
  const L = { ultimas: [], noSirven: 0 }; let esperan = [], dudas = [];
  /* La clase que explica lo que se hizo: con ella el código haría lo mismo solo */
  L.claseDe = (zona, txt, n, a) => { const f = (zona === "conta" ? CONTA : BODEGA)[n]; if (!f) return ""; for (const k of f(a || {})) { if (!COSAS.includes(k)) continue; try { if (zona === "conta" ? conta && igualConta(conta().entender(txt, { que: k, seguro: 0.99, margen: 0.9 }), n, a || {}) : bodega && (/^(?:despachar|rechazar)$/.test(k) || igualBodega(bodega().solo.como(txt, k), n, a || {}, bodega().solo.idDe))) return k; } catch (e) { console.warn("aprendiz", e); } } return ""; };
  const leer = z => instinto.leer(z.txt, z.zona === "conta" ? {} : { solo: DE_BODEGA });
  function aprende(z) {
    const r = leer(z); if (!r || r.que === z.clase && r.seguro >= 0.9) return null;
    if (r.que !== z.clase && r.seguro >= 0.9) { const w = new Set(largas(z.txt)), d = dudas.find(y => y.clase === z.clase && (y.k === z.k || largas(y.txt).filter(x => w.has(x)).length >= Math.max(2, w.size * 0.5))); if (!d) { dudas.push({ k: z.k, txt: z.txt, clase: z.clase, zona: z.zona, id: z.ids[0] }); if (dudas.length > 30) dudas.shift(); return null; } dudas = dudas.filter(y => y !== d); if (d.k !== z.k) memoria.aprenderFrase(d.txt, d.clase, { id: d.id, priv: priv(z) }); }
    const x = memoria.aprenderFrase(z.txt, z.clase, { id: z.ids[0], priv: priv(z) }); if (!x || x.sabia) return null; const u = { txt: z.txt, clase: z.clase, antes: r.que, t: ahora(), ids: z.ids }; L.ultimas = L.ultimas.concat(u).slice(-12); al("aprendio", u); return u;
  }
  /* Lo de dinero solo llega a los equipos de los dueños */
  const priv = z => z.zona === "conta" || /^(?:gasto|cerrar_caja)$/.test(z.clase);
  const cierra = f => { const v = esperan.filter(f); esperan = esperan.filter(z => !f(z)); return v.filter(z => z.ok && !z.no).map(aprende).filter(Boolean); };
  /* Se llama cada vez que una frase usó una herramienta: { zona, txt, n, a, r, abierta: contestaba una pregunta, sola: la resolvió sin Gemini } */
  L.vio = o => {
    const t = ahora(), k = norm(o.txt || ""), n = o.n, a = o.a || {}, r = o.r || {}; if (!k) return;
    if (n === "corregir" && /anul|borr/.test(norm(a.que || "")) && r.ok || n === "confirmar" && (a.si === false || /^(?:no|false)$/.test(norm(String(a.si))))) { L.solto([r.id, a.id]); const u = esperan[esperan.length - 1]; if (u && t - u.t < 3 * 60000 && !(r.id && u.ok && !u.ids.includes(r.id))) esperan.pop(); return; }
    const u = esperan.find(z => z.k === k); if (u) { if (r.id) u.ids.push(...String(r.id).split(",")); if (r.ok) u.ok = true; if (u.n !== n || norm(u.a.tipo || "") !== norm(a.tipo || "")) u.no = true; return; }
    /* contestaron lo que faltaba y quedó: la frase del comienzo estaba bien entendida */
    const p = esperan[esperan.length - 1]; if (p && !p.ok && (n === p.n || n === "confirmar") && r.ok) { p.ok = true; if (r.id) p.ids.push(...String(r.id).split(",")); }
    cierra(z => z.ok || t - z.t > 3 * 60000); const W = k.split(" ").length; if (o.abierta || NOENSENA.test(n) || W < 3 || W > 32 || r.ok === false && !r.pregunta || r.error) return;
    const clase = L.claseDe(o.zona, o.txt, n, a); if (!clase) { L.noSirven++; return; } esperan.push({ k, txt: String(o.txt).trim(), zona: o.zona, n, a, clase, t, ok: !!r.ok, ids: r.id ? String(r.id).split(",") : [] });
  };
  /* Pasó un rato y nadie dijo que estaba mal */
  L.latido = () => cierra(z => ahora() - z.t > (z.ok ? 15000 : 3 * 60000)); L.fin = () => cierra(() => true); L.esperan = () => esperan.length; L.olvidar = () => { esperan = []; };
  /* Anularon ese registro: lo que se aprendió con él ya no vale */
  L.solto = ids => { const v = new Set(ids.filter(Boolean).flatMap(x => String(x).split(","))); if (!v.size) return; esperan = esperan.filter(z => !z.ids.some(i => v.has(i))); dudas = dudas.filter(z => !v.has(z.id)); L.ultimas = L.ultimas.filter(z => { if (!z.ids.some(i => v.has(i))) return true; if (instinto.suelta) instinto.suelta(z.txt); return false; }); };
  return L;
}
