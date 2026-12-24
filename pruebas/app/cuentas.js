/* Rex · contabilidad.
   Junta el Control Financiero (la hoja de los dueños, que aquí solo se lee) con los gastos, las compras y los cierres que se registran en Rex.
   Igual que en el inventario, la IA solo entiende la pregunta: sumar, restar y comparar se hace aquí, con código. */
import { norm, num, dinero, lista, CAP, r3, indice, buscarProducto, medir, numero, singular, plural, distancia, enTitulo, tokens } from "./lenguaje.js";
import { vivos, diaDe, completados } from "./motor.js";

const DIA = 86400000;
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const r2 = n => Math.round((+n + Number.EPSILON) * 100) / 100;
/* «$45» o «$45,50»: los centavos solo cuando hay */
export const plata = n => dinero(n).replace(/,00$/, "");

/* ───────────── Fechas: texto AAAA-MM-DD, día de Ecuador ───────────── */
const aT = f => Date.parse(f + "T12:00:00Z"), deT = t => new Date(t).toISOString().slice(0, 10);
export const masDias = (f, n) => deT(aT(f) + n * DIA), entreDias = (a, b) => Math.round((aT(b) - aT(a)) / DIA), diaSem = f => new Date(aT(f)).getUTCDay();
const finDeMes = f => { const [a, m] = f.split("-").map(Number); return deT(Date.UTC(a, m, 0, 12)); }, unoDeMes = f => f.slice(0, 8) + "01", esFecha = f => /^\d{4}-\d{2}-\d{2}$/.test(f || "") && !isNaN(aT(f));
const anio = (f, hoy) => f.slice(0, 4) === hoy.slice(0, 4) ? "" : " de " + f.slice(0, 4);
export const fechaTxt = (f, hoy) => f === hoy ? "hoy" : f === masDias(hoy, -1) ? "ayer" : `el ${DIAS[diaSem(f)]} ${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}${anio(f, hoy)}`;
export const fechaEntera = f => `${DIAS[diaSem(f)]} ${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]} de ${f.slice(0, 4)}`;
const corta = (f, hoy) => `${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}${anio(f, hoy)}`;
/* «del 1 al 23 de noviembre», «en noviembre», «hoy» */
export function rangoTxt(d, h, hoy) {
  if (d === h) return fechaTxt(d, hoy); if (d === unoDeMes(d) && h === finDeMes(d)) return "en " + MESES[+d.slice(5, 7) - 1] + anio(d, hoy);
  if (d.slice(5) === "01-01" && h.slice(5) === "12-31" && d.slice(0, 4) === h.slice(0, 4)) return "en " + d.slice(0, 4);
  return d.slice(0, 7) === h.slice(0, 7) ? `del ${+d.slice(8)} al ${corta(h, hoy)}` : `del ${corta(d, hoy)} al ${corta(h, hoy)}`;
}
/* La IA a veces pasa la fecha en inglés aunque le hablen en español: «yesterday» es «ayer» */
const EN = [["day before yesterday", "anteayer"], ["yesterday", "ayer"], ["(?:today|tonight)", "hoy"], ["(?:last|previous) week", "semana pasada"], ["this week", "esta semana"], ["(?:last|previous) month", "mes pasado"], ["this month", "este mes"], ["this year", "este ano"], ["(?:last |this )?weekend", "fin de semana"], ["monday", "lunes"], ["tuesday", "martes"], ["wednesday", "miercoles"], ["thursday", "jueves"], ["friday", "viernes"], ["saturday", "sabado"], ["sunday", "domingo"], ["(\\d+|two|three) days ago", "hace $1 dias"]].map(([a, b]) => [new RegExp("\\b" + a + "\\b", "g"), b]);
export const enEspanol = t => /[a-z]{4}/.test(t) ? EN.reduce((s, [a, b]) => s.replace(a, b), t).replace(/hace two dias/, "hace 2 dias").replace(/hace three dias/, "hace 3 dias") : t;
const DSEM = "domingo|lunes|martes|miercoles|jueves|viernes|sabado", MESRE = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre", mesN = x => MESES.findIndex(m => m === x.replace("setiembre", "septiembre"));
/* El último día 20, el último lunes: siempre hacia atrás (nadie registra lo que todavía no pasa) */
const diaMes = (n, k, y, hoy) => { const a = y ? +y : k > +hoy.slice(5, 7) - 1 ? +hoy.slice(0, 4) - 1 : +hoy.slice(0, 4), f = `${a}-${String(k + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`; return n >= 1 && esFecha(f) && deT(aT(f)) === f ? f : null; };
const ultimoDia = (n, hoy) => { for (let i = 0; i < 62; i++) { const f = masDias(hoy, -i); if (+f.slice(8) === n) return f; } return null; }, ultimaSem = (d, desde) => masDias(desde, -((diaSem(desde) - d + 7) % 7));
/* «ayer», «la semana pasada», «noviembre», «los últimos 15 días» o fechas exactas → { d, h }. lim = { d, h }: lo primero y lo último que hay cargado */
export function periodo(a, hoy, lim = {}) {
  let m;
  const d0 = String(a.desde || "").trim(), h0 = String(a.hasta || "").trim(), ok = (d, h) => d <= h ? { d, h } : { d: h, h: d };
  if (esFecha(d0) || esFecha(h0)) return ok(esFecha(d0) ? d0 : lim.d || h0, esFecha(h0) ? h0 : hoy);
  if (/^\d{4}-\d{2}$/.test(d0)) return ok(d0 + "-01", finDeMes((/^\d{4}-\d{2}$/.test(h0) ? h0 : d0) + "-01"));
  if ((m = (d0 || String(a.periodo || "").trim()).match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2}|\d{4}))?$/))) { const f = diaMes(+m[1], +m[2] - 1, m[3] && (m[3].length === 2 ? "20" + m[3] : m[3]), hoy); if (f) return { d: f, h: f }; }
  const t = enEspanol(norm(a.periodo || d0 || "")), lunes = f => masDias(f, -((diaSem(f) + 6) % 7));
  if (/^desde (el |la )?/.test(t) && !/\b(hasta|al)\b/.test(t)) { const r = periodo({ periodo: t.replace(/^desde (el |la )?/, "") }, hoy, lim); return r && { d: r.d, h: hoy < r.d ? r.h : hoy }; }
  if (!t) return null; if (/^(hoy|dia)$|de hoy|el dia$/.test(t)) return { d: hoy, h: hoy }; if (/anteayer|antier|antes de ayer/.test(t)) return { d: masDias(hoy, -2), h: masDias(hoy, -2) }; if (/\bayer\b/.test(t)) return { d: masDias(hoy, -1), h: masDias(hoy, -1) };
  if ((m = t.match(/\bhace (\d+|una?|dos|tres|cuatro|cinco|seis|siete|ocho|diez|quince) (dia|semana)s?\b/))) { const f = masDias(hoy, -(numero(m[1]) || 1) * (m[2] === "semana" ? 7 : 1)); return { d: f, h: f }; }
  /* «del 14 al 20 de diciembre», «el 20 de diciembre», «el 20», «el lunes», «el sábado y el domingo», «el lunes de la semana pasada» */
  if ((m = t.match(new RegExp(`\\b(\\d{1,2})(?: de (${MESRE}))? (?:al?|hasta el) (\\d{1,2}) de (${MESRE})(?: del? (20\\d\\d))?`)))) { const h = diaMes(+m[3], mesN(m[4]), m[5], hoy), d = h && diaMes(+m[1], mesN(m[2] || m[4]), h.slice(0, 4), hoy); if (d && h) return ok(d, h); }
  if ((m = t.match(new RegExp(`\\b(\\d{1,2}|primero) de (${MESRE})(?: del? (20\\d\\d))?`)))) { const f = diaMes(m[1] === "primero" ? 1 : +m[1], mesN(m[2]), m[3], hoy); if (f) return { d: f, h: f }; }
  if ((m = t.match(/^(?:del? |el |dia |desde el )*(\d{1,2}) al (\d{1,2})$/))) { const h = ultimoDia(+m[2], hoy), d = h && ultimoDia(+m[1], h); if (d) return { d, h }; }
  if ((m = t.match(/^(?:el |dia |del )*(\d{1,2})$/)) && +m[1] >= 1 && +m[1] <= 31) { const f = ultimoDia(+m[1], hoy); if (f) return { d: f, h: f }; }
  const ds = t.match(new RegExp(`\\b(?:${DSEM})\\b`, "g")); if (ds) { const N = x => DSEM.split("|").indexOf(x), tope = /semana (pasada|anterior)|pasada semana/.test(t) ? masDias(lunes(hoy), -1) : masDias(hoy, -1), h = ultimaSem(N(ds[ds.length - 1]), tope); return { d: ds.length > 1 ? ultimaSem(N(ds[0]), h) : h, h }; }
  if (/ultimo dia|lo ultimo|ultima fecha/.test(t) && lim.h) return { d: lim.h, h: lim.h };
  if ((m = t.match(/(?:ultim[oa]s? )?(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|quince|treinta) (dia|semana|mes)/))) { const n = numero(m[1]) || 1; return m[2] === "mes" ? { d: masDias(deT(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7) - 1 - n, +hoy.slice(8), 12)), 1), h: hoy } : { d: masDias(hoy, 1 - n * (m[2] === "semana" ? 7 : 1)), h: hoy }; }
  if (/ultimo mes/.test(t)) return { d: masDias(hoy, -29), h: hoy }; if (/ultima semana/.test(t)) return { d: masDias(hoy, -6), h: hoy };
  if (/fin de semana/.test(t)) { const s = diaSem(hoy), sab = masDias(hoy, s === 0 ? -1 : s === 6 ? 0 : -(s + 1)); return { d: sab, h: masDias(sab, 1) > hoy ? hoy : masDias(sab, 1) }; }
  if (/semana (pasada|anterior)|pasada semana/.test(t)) { const l = masDias(lunes(hoy), -7); return { d: l, h: masDias(l, 6) }; } if (/esta semana|semana actual/.test(t)) return { d: lunes(hoy), h: hoy }; if (/semana/.test(t)) return { d: masDias(hoy, -6), h: hoy };
  if (/mes (pasado|anterior)|pasado mes/.test(t)) { const u = masDias(unoDeMes(hoy), -1); return { d: unoDeMes(u), h: u }; }
  const k = MESES.findIndex(x => new RegExp("\\b" + (x === "septiembre" ? "sep?tiembre" : x) + "\\b").test(t)); if (k >= 0) { const y = (t.match(/\b(20\d\d)\b/) || [])[1] || (k + 1 > +hoy.slice(5, 7) ? +hoy.slice(0, 4) - 1 : hoy.slice(0, 4)), d = `${y}-${String(k + 1).padStart(2, "0")}-01`; return { d, h: finDeMes(d) }; }
  if (/\bmes\b/.test(t)) return { d: unoDeMes(hoy), h: hoy }; if (/este ano|\bano\b/.test(t)) return { d: hoy.slice(0, 4) + "-01-01", h: hoy }; if ((m = t.match(/\b(20\d\d)\b/))) return { d: m[1] + "-01-01", h: m[1] + "-12-31" };
  if (/todo|siempre|historico|desde el (comienzo|inicio)|total/.test(t) && lim.d) return { d: lim.d, h: lim.h }; return null;
}

/* ───────────── Categorías ───────────── */
export const SE_GUARDA = new Set(["FRUTA", "MATERIA PRIMA", "INSUMOS", "BEBIDAS REVENTA", "LIMPIEZA"]);
const DE_CAT = { fruta: "FRUTA", base: "MATERIA PRIMA", prep: "MATERIA PRIMA", choco: "MATERIA PRIMA", top: "MATERIA PRIMA", chill: "MATERIA PRIMA", bebida: "BEBIDAS REVENTA", desc: "INSUMOS", limpieza: "LIMPIEZA", otro: "INSUMOS" };
export const GRUPO = c => ({ FRUTA: "MATERIA PRIMA", "MATERIA PRIMA": "MATERIA PRIMA", "BEBIDAS REVENTA": "MATERIA PRIMA", INSUMOS: "INSUMOS", LIMPIEZA: "INSUMOS", "EQUIPO Y MOBILIARIO": "EQUIPO / INVERSIÓN" })[c] || "GASTO OPERATIVO";
/* La categoría de un gasto que no es inventario, por lo que dijeron */
const PISTAS = [[/\b(taxi|carrera|moto|gasolina|flete|transporte|envio|bus|pasaje|parqueo|peaje|aceite de moto)\b/, "TRANSPORTE"], [/\b(sueldo|salario|dia trabajado|dias trabajados|jornal|quincena|turno|pago a|bono|decimo|horas extra)\b/, "COLABORADORES"], [/\b(almuerzo|almuerzos|comida|desayuno|merienda|cena|refrigerio)\b/, "ALIMENTACIÓN PERSONAL"], [/\b(arriendo|alquiler|renta del local)\b/, "ARRIENDO"], [/\b(luz|agua potable|internet|planilla|telefono|recarga|plan celular|gas)\b/, "SERVICIOS (LUZ/AGUA/INTERNET)"], [/\b(publicidad|marketing|influencer|volantes|redes|anuncio|sticker|stickers|impresion)\b/, "MARKETING"], [/\b(arreglo|reparacion|repuesto|mantenimiento|tecnico|plomero|electricista|cerrajero)\b/, "MANTENIMIENTO"], [/\b(permiso|notari[ao]|sri|municipio|bomberos|patente|tramite|abogado|contador[a]?)\b/, "TRÁMITES Y PERMISOS"], [/\b(comision|comisiones|interes)\b/, "COMISIONES BANCARIAS"], [/\b(licuadora|refrigeradora|congelador|balanza|batidora|mesa|silla|computadora|celular|horno|vitrina|parlante)\b/, "EQUIPO Y MOBILIARIO"]];
export function categoriaDe(txt, P) { const t = norm(txt); if (P) return DE_CAT[P.cat] || "INSUMOS"; for (const [re, c] of PISTAS) if (re.test(t)) return c; return "OTROS GASTOS"; }
/* Con qué se pagó, como se llama en el Control Financiero */
export function medioDe(x) { const t = norm(x || ""); if (!t) return ""; if (/pendient|deb(o|emos|iendo)|fiado|credito al|despues|por pagar/.test(t)) return "PENDIENTE"; if (/tarjeta/.test(t)) return "TARJETA DE CRÉDITO"; if (/transfer|banco|cuenta|deposit|deuna|de una|pichincha|pacifico|guayaquil|produbanco|austro|internacional|cooperativa/.test(t)) return "BANCO / TRANSFERENCIA (sin cuenta)"; if (/guardad/.test(t)) return "EFECTIVO GUARDADO"; if (/caja|cajon|efectivo|billete|monedas|suelto/.test(t)) return "CAJA DEL DÍA"; if (/duen|personal|bolsillo/.test(t)) return "DUEÑOS (personal)"; return ""; }
export const medioTxt = m => ({ "CAJA DEL DÍA": "con la caja", "EFECTIVO GUARDADO": "con efectivo guardado", "BANCO / TRANSFERENCIA (sin cuenta)": "por transferencia", "TARJETA DE CRÉDITO": "con tarjeta", "DUEÑOS (personal)": "por los dueños", PENDIENTE: "queda por pagar" })[m] || (m ? "con " + m : "");
/* Las cuentas del cierre: las mismas del Control Financiero */
export function cuadrar(c) { const ventasEf = r2(c.contado - c.fondo + c.gastos), cobrado = r2(ventasEf + c.transf), dif = r2(cobrado - c.venta); return { ventasEf, cobrado, dif, estado: Math.abs(dif) <= 0.25 ? "CUADRA" : dif > 0 ? "SOBRANTE" : "FALTANTE" }; }

const CRUDO = { crema_reex: "chantilly", choco_derretido: "choco_negro" };
const mal = (pregunta, mas) => Object.assign({ ok: false, pregunta }, mas);
const pct = x => num(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + " %";

/* ctx: { cfg, eventos(), ahora? } · H: herramientas del inventario */
export function crearCuentas({ ctx, H }) {
  let crudo = null, memo = null; const hoyF = () => diaDe(ctx.ahora ? ctx.ahora() : Date.now());
  const C = { poner(r) { crudo = r; memo = null; }, hay: () => !!crudo, sello: () => (crudo && crudo.sello) || "", crudo: () => crudo, limpiar() { memo = null; } };

  /* De qué producto del inventario habla un texto («FRUTILLA DEL CAMPO», «LECHE (10 CAJAS)»). Primero, cómo lo escriben en la hoja: «COBERCH» es la cobertura
     de chocolate; y lo que solo se parece («PAPEL HIGIÉNICO» no es el de la impresora, «ENVASES NUEVO» no son huevos). */
  const memoP = new Map(), DICEN = [[/\b(atomizador|papel hig[a-z]*|almo[a-z]*dil[a-z]*|tinta|envases?|pistacho|moldes?|velas?|fumigar)\b/, null], [/\b(coberch?|cobertura)\b.*\bblanc[oa]\b/, "choco_blanco"], [/\b(coberch?|cobertura)\b/, "choco_negro"], [/\brollos? termicos?\b|\bpapel (de )?(la )?impresora\b/, "rollo_impresora"], [/\bvasos?\b.*\b12 ?(onzas?|oz)\b/, "vaso12"], [/\bvasos?\b.*\b(9|10) ?(onzas?|oz)\b/, "vaso9"], [/^bandejas? de cremas?$/, "chantilly"]];
  function deQue(idx, txt) {
    if (memoP.has(txt)) return memoP.get(txt); const dn = norm(txt), D0 = DICEN.find(x => x[0].test(dn)); if (D0 && (!D0[1] || H.producto(D0[1]))) { memoP.set(txt, D0[1]); return D0[1]; }
    const limpio = String(txt).replace(/\([^)]*\)/g, " ").replace(/^ajuste\b/i, ""), r = buscarProducto(idx, limpio); let id = r && r.id && !r.empate.length ? r.id : null;
    if (!id) { const w = new Set(tokens(limpio)), v = idx.filter(x => x.t.every(z => w.has(z)) && x.f.length > 2).sort((a, b) => b.t.length - a.t.length || b.f.length - a.f.length); if (v.length) id = v[0].id; }
    id = CRUDO[id] || id; memoP.set(txt, id); return id;
  }
  /* Todo junto y ordenado. Se rehace solo si llegó algo nuevo. */
  function base() {
    const evs = ctx.eventos(), k = evs.length + "|" + (ctx.version ? ctx.version() : 0) + "|" + C.sello(); if (memo && memo.k === k) return memo;
    const prods = H.estado().prods, idx = indice(Object.values(prods)), vivo = vivos(evs), D = crudo || { ventas: [], gastos: [], cierres: [], catalogo: [], categorias: [], saldos: [] }, b = { k, idx }, datos = completados(evs, vivo); if (memo && memo.nP !== idx.length) memoP.clear(); b.nP = idx.length;
    b.cat = new Map(D.catalogo.map(x => [x[0], { cod: x[0], n: x[1], cat: x[2], linea: x[3], vaso: x[4], precio: x[5] }]));
    b.ventas = D.ventas.map(v => { const c = b.cat.get(v[1]) || {}; return { f: v[0], cod: v[1], total: v[2], cant: v[3], n: c.n || v[4] || v[1], linea: c.linea || "", vasos: c.vaso ? v[3] : 0 }; });
    const cant = (id, n, um) => { if (!id || n == null || !prods[id]) return null; const m = medir(prods[id], n, norm(um || "") === "unidad" && prods[id].u !== "u" && !(prods[id].e || []).some(e => e[0] === "unidad") ? "" : um || ""); return m && m.q > 0 ? m.q : null; };
    /* Cuánto producto es de verdad cada fila de la hoja. Muchas no traen la medida: «vasos, 1, $43,85» es una caja, no un vaso. Se toma la medida escrita si da
       un precio creíble; si no está escrita, la que da un precio parecido al de siempre (la base o el empaque principal). Si ninguna calza, no se adivina. */
    const cerca = (x, ref, k) => x > 0 && ref > 0 && x / ref >= 1 / k && x / ref <= k, fila = D.gastos.map(g => { const id = SE_GUARDA.has(g[2]) ? deQue(idx, g[4]) : null, P = id && prods[id], mezcla = /,| y | m[aá]s /i.test(String(g[4]).replace(/\([^)]*\)/g, "")); let q = null; /* «MASKIN Y OTRAS COSAS» no dice cuánto costó el masking */ if (P && g[9] > 0 && !mezcla) { const entre = String(g[4]).match(/\((\d+)\s+([a-záéíóú]+)\)/i); q = g[6] ? cant(id, g[5], g[6]) : null; if (!q && entre && g[5] === 1) q = cant(id, +entre[1], entre[2]); if (q && P.c > 0 && !cerca(g[9] / q, P.c, 3)) q = null; } const e = q && (P.e || []).find(z => Math.abs(z[1] * g[5] - q) < 0.002 && z[1] !== 1); return { id, q, mezcla, emp: e ? e[0] : "" }; });
    const vu = new Map(); fila.forEach((x, i) => { if (x.q) (vu.get(x.id) || vu.set(x.id, []).get(x.id)).push(D.gastos[i][9] / x.q); }); const refDe = id => { const v = (vu.get(id) || []).slice().sort((x, y) => x - y); return v.length > 2 ? v[v.length >> 1] : (prods[id] || {}).c || 0; };
    fila.forEach((x, i) => { const g = D.gastos[i], P = x.id && prods[x.id]; if (!P || x.q || x.mezcla || !/^(unidad(es)?|und?|u)?$/.test(norm(g[6] || "")) || !(g[5] > 0) || !(g[9] > 0)) return; const ref = refDe(x.id), e = (P.e || [])[0], ops = [g[5]].concat(e && e[1] !== 1 ? [r3(g[5] * e[1])] : []); if (!ref) { if (ops.length === 1) x.q = g[5]; return; } const m = ops.map(q => [Math.abs(Math.log(g[9] / q / ref)), q]).sort((a, b) => a[0] - b[0])[0]; if (m[0] <= Math.log(1.6)) { x.q = m[1]; if (m[1] !== g[5]) x.emp = e[0]; } });
    b.gastos = D.gastos.map((g, i) => { const c = g[2], id = fila[i].id; return { id: "h" + g[0], de: "hoja", f: g[1], cat: c, prov: g[3], det: g[4], cant: g[5], um: g[6], vu: g[7], iva: g[8], total: g[9], est: g[10], fp: g[11], pago: g[12], obs: g[13], grupo: g[14] || GRUPO(c), p: id, q: fila[i].q, emp: fila[i].emp }; });
    b.compras = []; b.cierres = D.cierres.map(c => ({ de: "hoja", f: c[0], venta: c[1], fondo: c[2], gastos: c[3], contado: c[4], transf: c[5], dif: c[6], estado: c[7], retiro: c[8], queda: c[9], obs: c[10], l: "" }));
    evs.forEach(e => {
      if (!vivo(e.id)) return; const dt = datos.get(e.id) || {}, resp = dt.resp || e.resp || "";
      if (e.tipo === "gasto") b.gastos.push({ id: e.id, de: "rex", f: e.f || diaDe(e.t), t: e.t, cat: e.cat, prov: e.prov || "", det: e.det, cant: e.cant == null ? null : e.cant, um: e.um || "", total: e.total, est: e.pago === "PENDIENTE" ? "PENDIENTE" : "PAGADO", pago: e.pago === "PENDIENTE" ? "" : e.pago, obs: e.obs || "", grupo: GRUPO(e.cat), p: e.p || null, q: e.q || null, resp, compra: e.compra || "", l: e.en || "" });
      else if (e.tipo === "entrada") { const s = (e.items || []).reduce((x, i) => x + (i.costo || 0), 0), total = e.total > 0 ? e.total : s > 0 && (e.items || []).every(i => i.costo > 0) ? r2(s) : null; b.compras.push({ id: e.id, t: e.t, f: diaDe(e.t), prov: e.prov || "", a: e.a, items: e.items || [], total, resp, pago: dt.pago || e.pago || "" }); }
      else if (e.tipo === "cierre") b.cierres.push({ id: e.id, de: "rex", t: e.t, f: e.f || diaDe(e.t), venta: e.venta, fondo: e.fondo, gastos: e.gastos, contado: e.contado, transf: e.transf, dif: cuadrar(e).dif, estado: cuadrar(e).estado, retiro: e.retiro, queda: e.queda, obs: e.obs || "", l: e.en || "", resp });
    });
    b.cierres.sort((x, y) => x.f < y.f ? -1 : x.f > y.f ? 1 : 0); b.gastos.sort((x, y) => x.f < y.f ? -1 : x.f > y.f ? 1 : 0);
    /* Ventas por día: las del reporte del sistema; si ese día no está cargado, la del cierre que se hizo en Rex */
    b.dias = new Map(); const dia = f => { if (!b.dias.has(f)) b.dias.set(f, { f, total: 0, cant: 0, vasos: 0, de: "hoja" }); return b.dias.get(f); };
    b.ventas.forEach(v => { const d = dia(v.f); d.total = r2(d.total + v.total); d.cant = r3(d.cant + v.cant); d.vasos = r3(d.vasos + v.vasos); });
    b.cierres.forEach(c => { if (!(c.venta > 0)) return; const y = b.dias.get(c.f); if (c.de === "hoja" ? !y : !y || y.de === "rex" || c.l && primerLocal() !== c.l) { const d = dia(c.f); if (!y) d.de = c.de === "hoja" ? "cierre" : "rex"; d.total = r2(d.total + c.venta); } });
    const fs = [...b.dias.keys()].sort(), fg = b.gastos.map(g => g.f), hechos = b.cierres.filter(c => c.contado != null).map(c => c.f); b.limV = { d: fs[0], h: fs[fs.length - 1] }; b.limG = { d: fg[0], h: fg[fg.length - 1] }; b.limC = { d: hechos[0], h: hechos[hechos.length - 1] };
    memo = b; return b;
  }
  const primerLocal = () => (ctx.cfg.lugares.find(l => l.tipo === "local") || {}).id;
  C.base = base; C.hoy = hoyF; C.deQue = txt => deQue(base().idx, txt);

  const per = (a, lim) => { const hoy = hoyF(), p = periodo(a, hoy, lim); return p || (lim.h ? { d: unoDeMes(lim.h), h: lim.h, supuse: true } : { d: unoDeMes(hoy), h: hoy, supuse: true }); };
  const hastaDonde = (que, lim) => lim.h ? ` Lo último cargado es ${fechaTxt(lim.h, hoyF()).replace(/^(hoy|ayer)$/, "de $1").replace(/^el /, "del ")}.` : ` Todavía no hay ${que} en la contabilidad.`;
  /* Si se pide más allá de lo que está cargado, se dice: la cifra es solo de los días que hay */
  const corto = (p, lim, que) => lim.h && p.h > lim.h && p.d <= lim.h && entreDias(lim.h, p.h < hoyF() ? p.h : hoyF()) > 1 ? ` Ojo: ${que} solo están hasta ${fechaTxt(lim.h, hoyF())}.` : "";

  /* ───────────── Ventas ───────────── */
  const SIN = { grande: "big", grandes: "big", pequeno: "medium", pequena: "medium", pequenos: "medium", pequenas: "medium", mediano: "medium", mediana: "medium", midium: "medium", mediun: "medium", chico: "medium", chica: "medium", fresa: "reex", fresas: "reex", platano: "split", durazno: "tropical", vaso: "", vasos: "", bandeja: "godzilla" };
  function cuales(b, txt) {
    const w = norm(txt).split(" ").map(x => x in SIN ? SIN[x] : singular(x)).filter(x => x && !/^(de|la|el|los|las|con|y)$/.test(x)); if (!w.length) return null;
    const v = [...b.cat.values()].filter(c => { const n = norm(c.n).split(" ").map(singular); return w.every(x => n.some(z => z === x || (x.length > 4 && distancia(z, x, 1) <= 1))); }); if (v.length) return { cods: new Set(v.map(c => c.cod)), n: v.length === 1 ? v[0].n : lista(v.slice(0, 4).map(c => c.n)) + (v.length > 4 ? " y otros" : "") };
    const l = [...new Set([...b.cat.values()].map(c => c.linea))].find(x => x && w.every(z => norm(x).split(" ").map(singular).includes(z))); return l ? { cods: new Set([...b.cat.values()].filter(c => c.linea === l).map(c => c.cod)), n: l.toLowerCase() } : null;
  }
  C.ventas = a => {
    const b = base(), p = per(a, b.limV), hoy = hoyF(); let fil = null; if (a.producto) { fil = cuales(b, a.producto); if (!fil) return mal(`«${a.producto}» no está en el catálogo de ventas. Están: ${lista([...b.cat.values()].filter(c => c.cat === "MENU" && c.vaso).slice(0, 14).map(c => c.n))}.`); }
    const filas = b.ventas.filter(v => v.f >= p.d && v.f <= p.h && (!fil || fil.cods.has(v.cod))), dias = [...b.dias.values()].filter(d => d.f >= p.d && d.f <= p.h && d.total > 0).sort((x, y) => x.f < y.f ? -1 : 1), R = rangoTxt(p.d, p.h, hoy);
    if (fil ? !filas.length : !dias.length) return { ok: true, vacio: true, decir: `No hay ventas ${fil ? "de " + fil.n + " " : ""}cargadas ${R}.` + hastaDonde("ventas", b.limV) };
    const total = r2(fil ? filas.reduce((s, v) => s + v.total, 0) : dias.reduce((s, d) => s + d.total, 0)), cant = r3(filas.reduce((s, v) => s + v.cant, 0)), vasos = r3(filas.reduce((s, v) => s + v.vasos, 0)), nd = fil ? new Set(filas.map(v => v.f)).size : dias.length, deRex = dias.filter(d => d.de === "rex").length;
    const t = [fil ? `${CAP(R)} se vendieron ${num(cant, 0)} de ${fil.n}: ${plata(total)}.` : `${CAP(R)} se vendió ${plata(total)}${nd > 1 ? ` en ${nd} días, ${plata(r2(total / nd))} por día` : ""}${vasos ? `, con ${num(vasos, 0)} vasos` : ""}.`];
    const por = norm(a.por || (nd > 1 ? "dia" : "producto")).replace(/ /g, "_"), xProd = /product|menu|vaso|linea|tipo/.test(por), xDsem = /dia_(de_)?(la_)?semana/.test(por); if (!fil && nd > 2 && !xProd && !xDsem) { const m = dias.reduce((x, y) => y.total > x.total ? y : x), n = dias.reduce((x, y) => y.total < x.total ? y : x); t.push(`El mejor día fue ${fechaTxt(m.f, hoy)} con ${plata(m.total)}; el más bajo, ${fechaTxt(n.f, hoy)} con ${plata(n.total)}.`); }
    /* contra algo parecido: el mes contra el mes, y si no, los mismos días de la semana (un lunes no se compara con un domingo) */
    const h1 = p.h > b.limV.h ? b.limV.h : p.h, usado = entreDias(p.d, h1) + 1, uno = p.d === unoDeMes(p.d), entero = uno && h1 === finDeMes(p.d), mesA = unoDeMes(masDias(unoDeMes(p.d), -1)), corre = 7 * Math.ceil(usado / 7); let d2, h2, contra, antes = null;
    if (entero) { d2 = mesA; h2 = finDeMes(mesA); contra = rangoTxt(d2, h2, hoy); } else if (uno && usado > 7 && h1.slice(0, 7) === p.d.slice(0, 7)) { d2 = mesA; h2 = mesA.slice(0, 8) + String(Math.min(+h1.slice(8), +finDeMes(mesA).slice(8))).padStart(2, "0"); contra = rangoTxt(d2, h2, hoy); } else { d2 = masDias(p.d, -corre); h2 = masDias(h1, -corre); contra = usado === 1 ? `el ${DIAS[diaSem(d2)]} anterior` : usado <= 7 ? "los mismos días de la semana anterior" : rangoTxt(d2, h2, hoy); }
    if (!a.por && usado > 0 && b.limV.d && d2 >= b.limV.d) { const s = r2(fil ? b.ventas.filter(v => v.f >= d2 && v.f <= h2 && fil.cods.has(v.cod)).reduce((x, v) => x + v.total, 0) : [...b.dias.values()].filter(d => d.f >= d2 && d.f <= h2).reduce((x, d) => x + d.total, 0)); if (s > 0) { antes = s; const c = (total - s) / s; t.push(Math.abs(c) < 0.01 ? `Casi igual que ${contra} (${plata(s)}).` : `Es ${pct(Math.abs(c))} ${c > 0 ? "más" : "menos"} que ${contra} (${plata(s)}).`); } }
    /* desglose */
    let tabla = null; const junta = (g, k) => { const m = new Map(); g.forEach(v => { const x = k(v), y = m.get(x) || { k: x, total: 0, cant: 0, n: 0 }; y.total = r2(y.total + v.total); y.cant = r3(y.cant + (v.cant || 0)); y.n++; m.set(x, y); }); return [...m.values()]; };
    if (/product|menu|vaso/.test(por) || /linea|tipo/.test(por)) { const v = junta(filas, x => /linea|tipo/.test(por) ? enTitulo(x.linea || "Otros") : x.n).sort((x, y) => y.total - x.total), S = v.reduce((s, x) => s + x.total, 0); if (v.length) { const z = `${fil || !a.por ? "Lo que más se vendió" : `Lo que más se vendió ${R}`}: ${lista(v.slice(0, 3).map(x => `${x.k} (${num(x.cant, 0)}, ${plata(x.total)})`))}.`; if (v.length > 1 || !fil) { if (a.por && !fil) t.splice(0, t.length, z, `En total, ${plata(total)}${nd > 1 ? ` en ${nd} días` : ""}.`); else t.push(z); } tabla = { cab: [/linea|tipo/.test(por) ? "Línea" : "Producto", "Cantidad", "Total", "Parte"], filas: v.map(x => [x.k, num(x.cant, 0), dinero(x.total), pct(x.total / S)]) }; } }
    else { const f = /semana/.test(por) && !/dia/.test(por) ? "semana" : /mes/.test(por) ? "mes" : /dia_(de_)?(la_)?semana/.test(por) ? "dsem" : "dia", g = fil ? junta(filas, v => v.f).map(x => ({ f: x.k, total: x.total, cant: x.cant })) : dias.map(d => ({ f: d.f, total: d.total, cant: d.vasos }));
      if (f === "dia") { if (g.length > 1) tabla = { cab: ["Día", fil ? "Cantidad" : "Vasos", "Total"], filas: g.sort((x, y) => x.f < y.f ? 1 : -1).map(x => [CAP(DIAS[diaSem(x.f)]) + " " + +x.f.slice(8) + "/" + x.f.slice(5, 7), x.cant ? num(x.cant, 0) : "", dinero(x.total)]) }; }
      else { const v = junta(g, x => f === "mes" ? x.f.slice(0, 7) : f === "dsem" ? diaSem(x.f) : masDias(x.f, -((diaSem(x.f) + 6) % 7))).sort((x, y) => f === "dsem" ? (x.k + 6) % 7 - (y.k + 6) % 7 : x.k < y.k ? 1 : -1), nk = k => f === "mes" ? CAP(MESES[+k.slice(5) - 1]) + anio(k, hoy) : f === "dsem" ? CAP(DIAS[k]) : "Semana del " + corta(k, hoy);
        if (f === "dsem") { const z = v.slice().sort((x, y) => y.total / y.n - x.total / x.n); t.unshift(`En promedio, el mejor día es el ${DIAS[z[0].k]} (${plata(r2(z[0].total / z[0].n))}) y el más flojo, el ${DIAS[z[z.length - 1].k]} (${plata(r2(z[z.length - 1].total / z[z.length - 1].n))}).`); }
        tabla = { cab: [f === "mes" ? "Mes" : f === "dsem" ? "Día" : "Semana", "Días", "Total", "Por día"], filas: v.map(x => [nk(x.k), num(x.n), dinero(x.total), dinero(x.total / x.n)]) }; } }
    if (deRex) t.push(`${deRex === 1 ? "Un día viene" : deRex + " días vienen"} del cierre hecho en Rex, no del reporte del sistema.`);
    return { ok: true, decir: t.join(" ") + corto(p, b.limV, "las ventas"), tabla, valor: total, antes, rango: p };
  };

  /* ───────────── Gastos ───────────── */
  const deRexTxt = v => { const x = v.filter(g => g.de !== "hoja"), s = r2(x.reduce((z, g) => z + g.total, 0)); return x.length ? ` Incluye ${plata(s)} anotados en Rex que todavía no están en el Control Financiero.` : ""; };
  /* Todos los gastos: los de la hoja, los anotados en Rex y las compras de la bodega que nadie ha pasado a contabilidad */
  function todos() { const b = base(); if (b.todos) return b.todos; const E = C.emparejar(); b.todos = b.gastos.concat(E.sinGasto.filter(c => c.total > 0).map(c => ({ id: c.id, de: "bodega", f: c.f, t: c.t, cat: catDe(c), prov: c.prov, det: H.resumenItems(c.items), cant: null, um: "", total: c.total, est: c.pago === "PENDIENTE" ? "PENDIENTE" : c.pago ? "PAGADO" : "", pago: c.pago === "PENDIENTE" ? "" : c.pago, obs: "", grupo: GRUPO(catDe(c)), p: c.items.length === 1 ? c.items[0].p : null, ps: c.items.map(i => i.p), q: c.items.length === 1 ? c.items[0].q : null, emp: c.items.length === 1 && c.items[0].e !== "unidad" ? c.items[0].e : "", resp: c.resp }))).sort((x, y) => x.f < y.f ? -1 : x.f > y.f ? 1 : 0); return b.todos; }
  const catDe = c => { const P = c.items.map(i => H.producto(i.p)).filter(Boolean); return P.length ? DE_CAT[P[0].cat] || "INSUMOS" : "INSUMOS"; }; C.catDe = catDe;
  C.gastos = a => {
    const b = base(), p = per(a, b.limG), hoy = hoyF(), R = rangoTxt(p.d, p.h, hoy); let v = todos().filter(g => g.f >= p.d && g.f <= p.h), que = "";
    if (a.categoria) { const c = norm(a.categoria), k = [...new Set(todos().map(g => g.cat))].filter(x => { const n = norm(x); return n === c || n.split(" ").some(z => singular(z) === singular(c)) || c.split(" ").every(z => n.includes(singular(z))); }), g2 = /materia prima/.test(c) ? "MATERIA PRIMA" : /operativ/.test(c) ? "GASTO OPERATIVO" : ""; v = v.filter(g => k.includes(g.cat) || (g2 && g.grupo === g2)); que = g2 === "MATERIA PRIMA" ? " en materia prima (con la fruta y las bebidas)" : g2 && !k.length ? " en gastos operativos" : " en " + (k.length ? lista(k.map(x => x.toLowerCase())) : a.categoria); }
    if (a.producto) { const id = deQue(b.idx, a.producto), n = norm(a.producto); v = v.filter(g => (id && (g.p === id || (g.ps || []).includes(id))) || norm(g.det).includes(n)); que = " en " + (id && H.producto(id) ? H.nombreCorto(H.producto(id)) : String(a.producto).toLowerCase()); }
    if (a.proveedor) { const n = norm(a.proveedor); v = v.filter(g => norm(g.prov).includes(n) || norm(g.det).includes(n) || (n.length > 4 && distancia(norm(g.prov).split(" ")[0], n, 1) <= 1)); que += " con " + enTitulo(a.proveedor); }
    if (!v.length) return { ok: true, vacio: true, decir: `No hay gastos${que} anotados ${R}.` + hastaDonde("gastos", b.limG) };
    const total = r2(v.reduce((s, g) => s + g.total, 0)), junta = k => { const m = new Map(); v.forEach(g => { const x = k(g) || "Sin dato", y = m.get(x) || { k: x, total: 0, n: 0 }; y.total = r2(y.total + g.total); y.n++; m.set(x, y); }); return [...m.values()].sort((x, y) => y.total - x.total); }, t = [`${CAP(R)} se gastó ${plata(total)}${que} en ${v.length} ${v.length === 1 ? "registro" : "registros"}.`];
    /* cuánto es de lo vendido, si las ventas y los gastos llegan hasta el mismo día */
    const vh = [...b.dias.keys()].filter(f => f >= p.d && f <= p.h).sort().pop(), gh = b.gastos.map(g => g.f).filter(f => f >= p.d && f <= p.h).pop(), vt = vh && gh && Math.abs(entreDias(vh, gh)) <= 2 && entreDias(p.d, p.h) >= 5 ? [...b.dias.values()].filter(d => d.f >= p.d && d.f <= p.h).reduce((s, d) => s + d.total, 0) : 0; if (vt > 0 && total / vt >= 0.01) t.push(`Es el ${pct(total / vt)} de lo que se vendió (${plata(r2(vt))}).`);
    const por = norm(a.por || (a.categoria || a.producto || a.proveedor ? "detalle" : "categoria")); let tabla;
    if (/detalle|registro|lista/.test(por)) { const qs = v.filter(g => g.q > 0), mismo = qs.length > 1 && qs.every(g => g.p === qs[0].p); if (mismo) { const P = H.producto(qs[0].p); t.push(`Son ${H.cuanto(P, r3(qs.reduce((s, g) => s + g.q, 0)))} de ${H.nombreCorto(P)}${qs.length < v.length ? " (en los registros que dicen cuánto)" : ""}.`); } tabla = { cab: ["Fecha", "Detalle", "Proveedor", "Total"], filas: v.slice().reverse().slice(0, 60).map(g => [+g.f.slice(8) + "/" + g.f.slice(5, 7), CAP(g.det.toLowerCase()) + (g.cant && g.um ? ` (${num(g.cant, g.cant % 1 ? 2 : 0)} ${plural(g.um.toLowerCase(), g.cant)})` : ""), enTitulo(g.prov || ""), dinero(g.total)]) }; }
    else if (/mes|dia|semana/.test(por)) { const g = junta(x => /mes/.test(por) ? x.f.slice(0, 7) : /semana/.test(por) ? masDias(x.f, -((diaSem(x.f) + 6) % 7)) : x.f).sort((x, y) => x.k < y.k ? 1 : -1); tabla = { cab: [/mes/.test(por) ? "Mes" : /semana/.test(por) ? "Semana del" : "Día", "Registros", "Total"], filas: g.map(x => [/mes/.test(por) ? CAP(MESES[+x.k.slice(5) - 1]) + anio(x.k, hoy) : corta(x.k, hoy), num(x.n), dinero(x.total)]) }; }
    else { const g = junta(x => /prov|quien|persona/.test(por) ? enTitulo(x.prov) : x.cat.charAt(0) + x.cat.slice(1).toLowerCase()); t.push(`Lo que más pesa: ${lista(g.filter(x => x.k !== "Sin dato").slice(0, 3).map(x => `${x.k.toLowerCase() === x.k || /prov/.test(por) ? x.k : x.k.toLowerCase()} (${plata(x.total)}, ${pct(x.total / total)})`))}.`); tabla = { cab: [/prov|quien|persona/.test(por) ? "Proveedor" : "Categoría", "Registros", "Total", "Parte"], filas: g.map(x => [x.k, num(x.n), dinero(x.total), pct(x.total / total)]) }; }
    return { ok: true, decir: t.join(" ") + deRexTxt(v) + corto(p, b.limG, "los gastos"), tabla, valor: total, rango: p };
  };

  /* ───────────── Ganancia de un período ───────────── */
  C.resultado = a => {
    const b = base(), lim = { d: b.limV.d, h: b.limV.h }, p = per(a, lim), hoy = hoyF(), R = rangoTxt(p.d, p.h, hoy), ventas = r2([...b.dias.values()].filter(d => d.f >= p.d && d.f <= p.h).reduce((s, d) => s + d.total, 0)), g = todos().filter(x => x.f >= p.d && x.f <= p.h), S = k => r2(g.filter(x => x.grupo === k).reduce((s, x) => s + x.total, 0));
    if (!ventas && !g.length) return { ok: true, vacio: true, decir: `No hay ventas ni gastos cargados ${R}.` + hastaDonde("ventas", b.limV) };
    const mp = S("MATERIA PRIMA"), ins = S("INSUMOS"), op = S("GASTO OPERATIVO"), eq = S("EQUIPO / INVERSIÓN"), gasto = r2(g.filter(x => x.grupo !== "EQUIPO / INVERSIÓN").reduce((s, x) => s + x.total, 0)), queda = r2(ventas - gasto), P = x => ventas ? pct(x / ventas) : "", t = [`${CAP(R)} entraron ${plata(ventas)} por ventas y salieron ${plata(gasto)}: ${queda >= 0 ? "quedan" : "faltan"} ${plata(Math.abs(queda))}${ventas ? ` (${P(queda)} de lo vendido)` : ""}.`, `La materia prima se llevó ${plata(mp)}${ventas ? ` (${P(mp)})` : ""}.`];
    /* con muchos menos gastos que en los otros meses, lo que «queda» no es ganancia: es que falta anotar */
    if (ventas && entreDias(p.d, p.h) >= 9) { const meses = []; let m = unoDeMes(p.d); for (let i = 0; i < 5; i++) { m = unoDeMes(masDias(m, -1)); const f = finDeMes(m), v = [...b.dias.values()].filter(d => d.f >= m && d.f <= f).reduce((s, d) => s + d.total, 0), x = todos().filter(z => z.f >= m && z.f <= f && z.grupo !== "EQUIPO / INVERSIÓN").reduce((s, z) => s + z.total, 0); if (v > 0 && x > 0) meses.push(x / v); } if (meses.length > 1) { const n = meses.sort((x, y) => x - y)[meses.length >> 1]; if (gasto / ventas < n / 2) t.splice(1, 0, `Pero esa ganancia no es real: hay anotado muy poco gasto (${P(gasto)} de la venta, y lo normal es ${pct(n)}).`); } }
    /* gastos que todo negocio tiene y aquí nadie anotó: la ganancia real es menor */
    const tiene = c => g.some(x => x.cat === c), falta = [["ARRIENDO", "arriendo"], ["SERVICIOS (LUZ/AGUA/INTERNET)", "luz, agua o internet"], ["COLABORADORES", "sueldos"]].filter(x => !tiene(x[0])).map(x => x[1]); if (ventas && falta.length && entreDias(p.d, p.h) >= 13) t.push(`Ojo: en ese período no hay anotado ${lista(falta).replace(/ y ([^y]*)$/, " ni $1")}, así que la ganancia de verdad es menor.`);
    return { ok: true, decir: t.join(" ") + deRexTxt(g) + corto(p, b.limV, "las ventas") + corto(p, b.limG, "los gastos"), valor: queda, tabla: { cab: ["", "Total", "De lo vendido"], filas: [["Ventas", dinero(ventas), ""], ["Materia prima", dinero(mp), P(mp)], ["Insumos y limpieza", dinero(ins), P(ins)], ["Gastos del negocio", dinero(op), P(op)], [queda >= 0 ? "Queda" : "Falta", dinero(queda), P(queda)]].concat(eq ? [["Equipos (aparte)", dinero(eq), ""]] : []) }, rango: p };
  };

  /* ───────────── Caja ───────────── */
  C.caja = a => {
    const b = base(), lim = b.limC, p = per(a, lim), hoy = hoyF(), R = rangoTxt(p.d, p.h, hoy), v = b.cierres.filter(c => c.f >= p.d && c.f <= p.h && c.contado != null), sin = b.cierres.filter(c => c.f >= p.d && c.f <= p.h && c.contado == null && c.venta > 0); if (!v.length) return { ok: true, vacio: true, decir: `No hay cierres de caja ${R}.` + (sin.length ? ` Hay ${sin.length} ${sin.length === 1 ? "día con ventas" : "días con ventas"} sin cerrar.` : "") + hastaDonde("cierres", lim) };
    const nL = c => c.l && H.lugar(c.l) ? H.lugar(c.l).n : ""; if (v.length === 1) { const c = v[0]; return { ok: true, valor: c.dif, rango: p, decir: `${CAP(fechaTxt(c.f, hoy))}${nL(c) ? ", " + nL(c) + "," : ""} el sistema dijo ${plata(c.venta)}. En caja había ${plata(c.contado)} con ${plata(c.fondo)} de fondo, ${plata(c.transf || 0)} en transferencias y ${plata(c.gastos || 0)} de gastos: ${c.estado === "CUADRA" ? "cuadra" : `${c.dif > 0 ? "sobran" : "faltan"} ${plata(Math.abs(c.dif))}`}.${c.resp ? ` Cerró ${c.resp}.` : ""}` }; }
    const F = v.filter(c => c.estado === "FALTANTE"), S = v.filter(c => c.estado === "SOBRANTE"), s = x => r2(x.reduce((z, c) => z + Math.abs(c.dif || 0), 0)), neto = r2(s(S) - s(F)); return { ok: true, valor: neto, rango: p, decir: `${CAP(R)} hay ${v.length} cierres: ${v.length - F.length - S.length} cuadran, ${F.length} con faltante (${plata(s(F))}) y ${S.length} con sobrante (${plata(s(S))}). En total ${neto === 0 ? "queda en cero" : `${neto < 0 ? "faltan" : "sobran"} ${plata(Math.abs(neto))}`}.${sin.length ? ` ${sin.length === 1 ? "Queda un día" : `Quedan ${sin.length} días`} con ventas y sin cerrar.` : ""}`, tabla: { cab: ["Día", "Vendido", "Cobrado", "Diferencia"], filas: v.slice().reverse().slice(0, 45).map(c => [CAP(DIAS[diaSem(c.f)]) + " " + +c.f.slice(8) + "/" + c.f.slice(5, 7) + (nL(c) ? " · " + nL(c) : ""), dinero(c.venta), dinero(r2(c.venta + (c.dif || 0))), c.estado === "CUADRA" ? "cuadra" : (c.dif > 0 ? "+" : "") + dinero(c.dif)]) } };
  };

  /* ───────────── Dinero y deudas ───────────── */
  C.dinero = () => {
    const b = base(), S = (crudo && crudo.saldos) || [], deb = todos().filter(g => g.est === "PENDIENTE"), tot = r2(deb.reduce((s, g) => s + g.total, 0)); if (!S.length) return { ok: true, vacio: true, decir: "No tengo los saldos de las cuentas." + (tot ? ` Por pagar hay ${plata(tot)}.` : "") };
    const de = re => { const x = S.find(z => re.test(z[0])); return x ? x[1] : null; }, total = de(/^TOTAL DINERO/i), libre = de(/^DINERO REAL/i); return { ok: true, valor: libre, decir: `La hoja calcula ${plata(total)} disponibles${libre != null && libre !== total ? ` y ${plata(libre)} libres después de las deudas` : ""}.${tot ? ` Por pagar: ${plata(tot)}.` : ""}${crudo.sinInicio ? ` Pero esos saldos no son reales todavía: nadie ha puesto con cuánto empezaba cada cuenta${crudo.saldosDesde ? " el " + corta(crudo.saldosDesde, hoyF()) : ""}.` : ""}`, tabla: { cab: ["Dónde", "Saldo"], filas: S.map(x => [x[0].replace(/\s*\(.*\)$/, ""), dinero(x[1])]) } };
  };
  C.por_pagar = () => { const v = todos().filter(g => g.est === "PENDIENTE"), s = r2(v.reduce((x, g) => x + g.total, 0)), hoy = hoyF(); return v.length ? { ok: true, valor: s, decir: `Se deben ${plata(s)}: ${lista(v.slice(0, 5).map(g => `${plata(g.total)} de ${g.det.toLowerCase()}, ${fechaTxt(g.f, hoy).replace(/^el /, "del ").replace(/^(hoy|ayer)$/, "de $1")}`))}.`, tabla: v.length > 1 ? { cab: ["Fecha", "Detalle", "Proveedor", "Total"], filas: v.map(g => [corta(g.f, hoy), CAP(g.det.toLowerCase()), enTitulo(g.prov), dinero(g.total)]) } : null } : { ok: true, vacio: true, decir: "No hay nada pendiente de pago." }; };

  /* A cuánto se ha comprado un producto */
  C.precios = a => {
    const b = base(), id = deQue(b.idx, a.producto || ""), P = id && H.producto(id), hoy = hoyF(); if (!P) return mal(a.producto ? `«${a.producto}» no está en la lista de la bodega.` : "¿De qué producto?");
    const v = todos().filter(g => g.p === id && g.q > 0 && g.total > 0).map(g => ({ f: g.f, u: g.total / g.q, prov: g.prov, g })); if (!v.length) return { ok: true, vacio: true, decir: `No hay compras de ${H.nombreCorto(P)} con precio y cantidad.` };
    const ult = v.slice(-12), emp = (P.e || []).find(e => e[1] !== 1 && ult.filter(x => x.g.emp === e[0] || (x.g.um && singular(norm(x.g.um)) === norm(e[0]))).length > ult.length / 3) || (P.u === "u" && P.e && P.e[0]) || null, k = emp ? emp[1] : 1, uTxt = emp ? emp[0] : P.u === "kg" ? "kilo" : P.u === "L" ? "litro" : "unidad", pr = x => plata(r2(x.u * k)), u = v[v.length - 1], ant = v.slice(0, -1), prom = ant.length ? ant.slice(-8).reduce((s, x) => s + x.u, 0) / Math.min(8, ant.length) : null, c = prom ? (u.u - prom) / prom : 0;
    return { ok: true, valor: r2(u.u * k), sube: Math.abs(c) > 0.6 ? 0 : c, antes: prom ? r2(prom * k) : null, medida: (uTxt === "unidad" ? "cada uno" : (/a$/.test(uTxt) ? "la " : "el ") + uTxt), f: u.f, decir: `La última compra de ${H.nombreCorto(P)} fue ${fechaTxt(u.f, hoy)}, a ${pr(u)} ${uTxt === "unidad" ? "cada uno" : (/a$/.test(uTxt) ? "la " : "el ") + uTxt}.${prom ? Math.abs(c) < 0.03 ? " Al mismo precio de siempre." : Math.abs(c) > 0.6 ? ` Antes consta a ${plata(r2(prom * k))}: revisa si era la misma presentación.` : ` Antes se pagaba ${plata(r2(prom * k))}: ${c > 0 ? "subió" : "bajó"} ${pct(Math.abs(c))}.` : ""}`, tabla: { cab: ["Fecha", "Por " + uTxt, "Proveedor", "Total"], filas: v.slice(-20).reverse().map(x => [corta(x.f, hoy), dinero(x.u * k), enTitulo(x.prov), dinero(x.g.total)]) } };
  };

  /* Hasta cuándo está cargado cada cosa */
  C.alDia = () => { const b = base(), hoy = hoyF(), f = l => l.h ? { f: l.h, dias: Math.max(0, entreDias(l.h, hoy)) } : null, sin = b.cierres.filter(c => c.contado == null && c.venta > 0); return { ventas: f(b.limV), gastos: f(b.limG), cierre: f(b.limC), sinCerrar: sin.map(c => c.f) }; };
  C.al_dia = () => { const x = C.alDia(), hoy = hoyF(), t = (n, z) => z ? `${n} hasta ${fechaTxt(z.f, hoy)}` : `${n}, nada`; return { ok: true, decir: `Contabilidad tiene ${lista([t("ventas", x.ventas), t("gastos", x.gastos), t("cierres", x.cierre)])}.${x.sinCerrar.length ? ` Hay ${x.sinCerrar.length} ${x.sinCerrar.length === 1 ? "día" : "días"} con ventas y sin cierre de caja.` : ""}` }; };
  /* Lo vendido en los últimos días con datos (para el gráfico) */
  C.ultimosDias = n => { const b = base(); if (!b.limV.h) return []; const r = []; for (let i = n - 1; i >= 0; i--) { const f = masDias(b.limV.h, -i), d = b.dias.get(f); r.push({ f, total: d ? d.total : 0, ds: diaSem(f) }); } return r; };

  /* ───────────── Contabilidad ↔ bodega ─────────────
     Cada compra que entró a la bodega se busca entre los gastos, y cada gasto de algo que se guarda se busca entre las entradas.
     Primero por el registro (si el gasto se anotó desde la compra), luego por el total y al final por producto y fecha. */
  C.emparejar = () => {
    const b = base(); if (b.pares) return b.pares; const usados = new Set(), sinGasto = [], conGasto = [], desdeB = b.compras.length || ctx.eventos().length ? diaDe(Math.min(...ctx.eventos().filter(e => e.t > 0).map(e => e.t))) : null, cerca = (g, c, a, z) => { const d = entreDias(c.f, g.f); return d >= a && d <= z; };
    b.compras.slice().sort((x, y) => x.t - y.t).forEach(c => {
      const libres = b.gastos.filter(g => !usados.has(g.id)), hechos = []; let g = libres.find(x => x.compra === c.id);
      if (!g && c.total > 0) g = libres.slice().sort((x, y) => Math.abs(entreDias(c.f, x.f)) - Math.abs(entreDias(c.f, y.f))).find(x => cerca(x, c, -5, 7) && Math.abs(x.total - c.total) <= Math.max(0.05, c.total * 0.02) && (c.items.some(i => i.p === x.p) || (x.prov && c.prov && norm(x.prov).split(" ")[0] === norm(c.prov).split(" ")[0])));
      const otra = (g, i) => g.q > 0 && Math.abs(g.q - i.q) > Math.max(0.05 * i.q, 0.01); if (g) { usados.add(g.id); conGasto.push({ c, gs: [g], distinto: c.items.length === 1 && g.p === c.items[0].p && otra(g, c.items[0]) ? [{ g, i: c.items[0] }] : [] }); return; }
      c.items.forEach(i => { const v = libres.filter(x => !usados.has(x.id) && x.p === i.p && cerca(x, c, -3, 4)).sort((x, y) => (Math.abs((x.q || 0) - i.q) - Math.abs((y.q || 0) - i.q)) || Math.abs(entreDias(c.f, x.f)) - Math.abs(entreDias(c.f, y.f))), x = v.find(z => !z.q || Math.abs(z.q - i.q) <= Math.max(0.05 * i.q, 0.01)) || v[0]; if (x) { usados.add(x.id); hechos.push({ g: x, i }); } });
      if (hechos.length === c.items.length && hechos.length) conGasto.push({ c, gs: hechos.map(h => h.g), distinto: hechos.filter(h => otra(h.g, h.i)) }); else sinGasto.push(hechos.length ? Object.assign({}, c, { items: c.items.filter(i => !hechos.some(h => h.i === i)), total: null, parcial: true }) : c);
    });
    const noEntro = desdeB ? b.gastos.filter(g => g.p && SE_GUARDA.has(g.cat) && g.total > 0 && g.f > desdeB && !usados.has(g.id) && !g.compra) : []; return b.pares = { sinGasto, conGasto, noEntro, desdeB };
  };
  /* «¿Lo que se compró entró a la bodega?», contestado de los dos lados */
  C.cuadre = () => {
    const E = C.emparejar(), hoy = hoyF(), n = E.conGasto.length, t = []; if (!E.desdeB || (!base().compras.length && !E.noEntro.length)) return { ok: true, vacio: true, decir: `Todavía no hay compras anotadas en la bodega para comparar con contabilidad.${E.desdeB ? ` La bodega tiene registros desde ${fechaTxt(E.desdeB, hoy)}` : ""}${E.desdeB && base().limG.h ? ` y los gastos están cargados hasta ${fechaTxt(base().limG.h, hoy)}.` : E.desdeB ? "." : ""}` };
    const mal2 = E.conGasto.filter(x => x.distinto.length).length, que = v => lista(v.slice(-4).reverse().map(g => `${plata(g.total)} de ${g.det.toLowerCase()} (${corta(g.f, hoy)})`)); t.push(!E.noEntro.length && !E.sinGasto.length && !mal2 ? `Sí: ${n === 1 ? "la compra está" : `las ${n} compras están`} en la bodega y en contabilidad.` : `No todo. ${n - mal2 === 1 ? "Una compra coincide" : `${n - mal2} compras coinciden`} en los dos lados.`);
    if (E.noEntro.length) t.push(`${E.noEntro.length === 1 ? "Se pagó y no consta que haya entrado" : "Se pagaron y no consta que hayan entrado"}: ${que(E.noEntro)}.`); E.conGasto.filter(x => x.distinto.length).slice(-3).forEach(x => x.distinto.forEach(d => { const P = H.producto(d.i.p); t.push(`De ${H.nombreCorto(P)} se pagaron ${H.cuanto(P, d.g.q)} y entraron ${H.cuanto(P, d.i.q)} (${corta(x.c.f, hoy)}).`); }));
    if (E.sinGasto.length) t.push(`${E.sinGasto.length === 1 ? "Entró y falta su gasto en contabilidad" : "Entraron y falta su gasto en contabilidad"}: ${lista(E.sinGasto.slice(-4).reverse().map(c => `${H.resumenItems(c.items)}${c.total ? ` por ${plata(c.total)}` : ""}`))}.`); return { ok: true, decir: t.join(" ") };
  };
  C.compras = a => { const b = base(), lim = { d: b.compras.length ? b.compras[0].f : undefined, h: b.compras.length ? b.compras[b.compras.length - 1].f : undefined }, p = per(a, lim), hoy = hoyF(), R = rangoTxt(p.d, p.h, hoy); let v = b.compras.filter(c => c.f >= p.d && c.f <= p.h); if (a.producto) { const id = deQue(b.idx, a.producto); v = v.filter(c => c.items.some(i => i.p === id)); } if (a.proveedor) v = v.filter(c => norm(c.prov).includes(norm(a.proveedor)));
    if (!v.length) return { ok: true, vacio: true, decir: `No hay entradas de proveedores registradas ${R}${a.producto ? " de " + a.producto : ""}.` }; const s = r2(v.reduce((x, c) => x + (c.total || 0), 0)), sinP = v.filter(c => !c.total).length; return { ok: true, valor: s, decir: `${CAP(R)} ${v.length === 1 ? "entró 1 compra" : `entraron ${v.length} compras`}${s ? ` por ${plata(s)}` : ""}.${sinP ? ` ${sinP === 1 ? "Una no tiene" : sinP + " no tienen"} precio.` : ""}`, tabla: { cab: ["Fecha", "Qué entró", "Proveedor", "Total"], filas: v.slice().reverse().slice(0, 40).map(c => [corta(c.f, hoy), H.resumenItems(c.items), c.prov, c.total ? dinero(c.total) : "sin precio"]) } }; };
  /* Cuánto vale lo que hay: la existencia por el último costo conocido */
  C.valor = a => {
    const st = H.estado(), L = ctx.cfg.lugares.filter(l => !a.lugar || l.id === a.lugar), sinC = new Set(), filas = L.map(l => { let s = 0, n = 0; Object.keys(st.stock[l.id]).forEach(p => { const q = st.stock[l.id][p], c = costo(p, st); if (!(q > 0.0005)) return; n++; if (c > 0) s += q * c; else sinC.add(p); }); return { l, s: r2(s), n }; }), T = r2(filas.reduce((s, x) => s + x.s, 0));
    if (!filas.some(x => x.n)) return { ok: true, valor: 0, vacio: true, decir: `Todavía no hay nada contado ${filas.length === 1 ? H.habla(filas[0].l.id).en : "en ningún lugar"}, así que no se puede valorar.` };
    return { ok: true, valor: T, decir: `Lo que hay ${filas.length === 1 ? H.habla(filas[0].l.id).en : "en total"} vale unos ${plata(T)} al costo.${filas.length > 1 ? ` ${CAP(lista(filas.filter(x => x.s > 0).map(x => `${H.habla(x.l.id).en} ${plata(x.s)}`)))}.` : ""}${sinC.size ? ` No cuenta ${sinC.size} ${sinC.size === 1 ? "producto" : "productos"} sin precio.` : ""}`, tabla: { cab: ["Lugar", "Productos", "Vale"], filas: filas.map(x => [x.l.n, num(x.n), dinero(x.s)]) } };
  };
  const costo = (p, st) => { const c0 = (H.producto(p) || {}).c || 0; if (st.costos[p] > 0 && (!c0 || (st.costos[p] < c0 * 4 && st.costos[p] > c0 / 4))) return st.costos[p]; const v = b0().filter(g => g.p === p && g.q > 0 && g.total > 0), u = v[v.length - 1]; if (u) return u.total / u.q; const P = H.producto(p) || {}; if (P.c > 0) return P.c; const r = (ctx.cfg.preps || {})[p]; return r && r.sale ? Object.keys(r.usa).reduce((s, k) => s + r.usa[k] * (costo(k, st) || 0), 0) / r.sale : 0; }, b0 = () => base().gastos; C.costo = p => costo(p, H.estado());
  return C;
}
