/* Rex contabilidad · corregir algo que se anotó hace rato, nombrándolo: «lo del taxi eran seis», «el flete fue por transferencia», «a Ana le di 22, no 20».
   Aquí solo se reconoce de cuál registro hablan y qué cambia. El cambio lo hace contador.js, y dice en voz alta cómo quedó. */
import { norm, singular, numero } from "./lenguaje.js"; import { temasDe } from "./memoria.js";

const FUE = "(?:fue(?:ron)?|eran?|es|son|cost(?:o|aron)|sali(?:o|eron)|val(?:io|ieron)|se pag(?:o|aron)|l[oa]s? pag(?:ue|amos)|(?:va|van|iba|iban))", RUIDO = "(?:oye|oiga|rex|rexito|ay|uy|ah|eh|este|no|perdon|disculpa|disculpe|mira|mire|bueno|espera|escucha|escuchame|ve|vea|veras|fijate|a ver|por favor|porfa|ya|y|sabes que|una cosa|una cosita|listo|hola|amigo|pues)";
/* «corrige…», «cambia…», «me equivoqué en…» */
const PIDE = new RegExp(`^(?:${RUIDO} )*(?:corrig[a-z]*|corregir|correccion|cambi[a-z]*|modific[a-z]*|arregla(?:me|lo)|rectific[a-z]*|me (?:equivoque|confundi)|(?:lo )?(?:puse|anote|dije|registre|esta|quedo) mal)\\b`);
/* «lo del taxi fueron…», «el gasto de los focos era…» */
const LODE = new RegExp(`^(?:${RUIDO} )*(?:corrige )?(?:l[oa]|el gasto|el registro|el pago|la compra|eso) (?:del?|a) .{3,60}?\\b${FUE}\\b`), ELFUE = new RegExp(`^(?:${RUIDO} )*(?:el|la|los|las|ese|esa|esos|esas) .{3,60}?\\b${FUE}\\b`), NIEGA = new RegExp(`\\bno (?:(?:le|les|se) (?:di|dimos|pague|pagamos|dio)|${FUE})\\b`);
const NUEVO = new RegExp(`^(?:${RUIDO} )*(?:(?:hoy|ayer|anteayer) )?(?:pag(?:ue|amos|o)|gast(?:e|amos|o)|compr(?:e|amos|o)|se (?:pago|gasto|compro)|anota(?:me|le)?|apunta(?:me|le)?|registra(?:me)?|ponle|ponme|le (?:di|dimos|pague|pagamos)|di|dimos)\\b`);
/* dicen con qué se pagó, no qué cosa es */
const MEDIO = new Set("caja dia efectivo guardado transferencia tarjeta credito banco cooperativa ahorro cuenta gasto pago registro compra dolar dolares centavo centavos plata dinero trabajado trabajo semana quincena local sucursal corrige cambia favor verdad".split(" "));
export const cosaDe = (...v) => temasDe(v.filter(Boolean).join(" ")).filter(w => !MEDIO.has(w) && !/^\d/.test(w));

/* registros(): lo anotado aquí y sin borrar, del más viejo al más nuevo · extraer(frase): cifras, medio de pago, persona · abierto: lo que Rex está preguntando ahora */
export function deRato(txt, { registros, extraer, ahora, abierto, dia = t => new Date(t - 5 * 3600000).toISOString().slice(0, 10) }) {
  const t = norm(txt).replace(/[.,;:!¡"«»]+/g, " ").replace(/\s+/g, " ").trim(); if (!t || /[¿?]/.test(txt) || t.split(" ").length > 28) return null;
  const pide = PIDE.test(t), lode = LODE.test(t); if (!pide && !lode && !ELFUE.test(t) && !/\bno\b/.test(t)) return null;
  const x = extraer(txt), v = x.montos.filter(m => !m.neg).map(m => m.v), viejos = x.montos.filter(m => m.neg).map(m => m.v), niega = NIEGA.test(t) || viejos.length > 0; if (!(v.length || x.cantidad || x.pago || x.f && (lode || pide))) return null;
  /* «el almuerzo costó 13»: sin un «no», un «lo de» o un «corrige», es un gasto nuevo. «Los focos fueron con la caja», sin cifra, es de los que ya están */
  if (!pide && !lode && !niega && !(!v.length && !x.cantidad && x.pago)) return null;
  /* «pagué 67, no, 66 de luz» se corrige solo en la misma frase: es un gasto nuevo */
  if (!pide && NUEVO.test(t)) return null;
  const w = cosaDe(t), R = registros().filter(e => /^(?:gasto|ingreso|pago)$/.test(e.tipo) && ahora - e.t < 4 * 86400000), hoy = dia(ahora); if (!w.length && !x.persona) return null;
  const toca = e => { const z = new Set(cosaDe(e.det, e.prov)), n = w.filter(q => z.has(q)).length; return x.persona && norm(e.prov || "") === norm(x.persona) ? n + 1 : x.p && e.p === x.p ? Math.max(n, 1) : n; };
  const P = R.map(e => ({ e, n: toca(e), igual: viejos.concat(v.length > 1 ? v.slice(0, -1) : []).some(m => Math.abs(m - (e.total != null ? e.total : e.monto)) < 0.005) ? 1 : 0, hoy: dia(e.t) === hoy ? 1 : 0 })).filter(p => p.n); if (!P.length) return null;
  P.sort((a, b) => b.n - a.n || b.igual - a.igual || b.hoy - a.hoy || b.e.t - a.e.t); const u = P[0];
  /* «a Ana le di 22, no 20»: es una corrección si lo anotado eran 20 */
  if (!pide && !lode && niega && !u.igual && !NIEGA.test(t)) return null;
  /* contestan por lo que está preguntando ahora, no por lo de antes */
  if (abierto && abierto.a) { const z = new Set(cosaDe(abierto.a.detalle, abierto.a.proveedor, abierto.a.persona, abierto.a.a_quien)); const n = w.filter(q => z.has(q)).length + (x.persona && norm(abierto.a.persona || "") === norm(x.persona) ? 1 : 0); if (n >= u.n || !z.size) return null; }
  /* lo de otro día, solo si lo dicen claro */
  if (!u.hoy && !u.igual && !(lode && /\b(?:era|eran|fue|fueron)\b/.test(t)) && !pide) return null;
  /* «el taxi seis y los focos doce»: son dos cambios, que los separe la IA */
  if (v.length > 1 && P.some(p => p.e !== u.e && p.n && !w.filter(q => cosaDe(p.e.det, p.e.prov).includes(q)).every(q => cosaDe(u.e.det, u.e.prov).includes(q)))) return null;
  const a = { que: "cambiar" }, era = u.e.total != null ? u.e.total : u.e.monto, nuevos = v.filter(m => Math.abs(m - era) > 0.005);
  if (x.cantidad && x.total == null) a.cantidad = x.cantidad; else if (v.length) a.total = nuevos.length ? nuevos[nuevos.length - 1] : era; if (x.pago && x.pago !== "PENDIENTE") a.pagado_con = x.pago; if (x.f && (lode || pide) && x.f !== u.e.f) a.fecha = x.f; if (Object.keys(a).length < 2) return null;
  const iguales = P.filter(p => p.n === u.n && p.igual === u.igual && p.hoy === u.hoy); if (iguales.length > 1) return { a: Object.assign(a, { ids: iguales.slice(0, 4).map(p => p.e.id) }), e: null }; return { a: Object.assign(a, { id: u.e.id }), e: u.e };
}

/* «¿Cuál?» … «el de quince», «el primero», «el de la caja»: de los que se nombraron, cuál es */
export function cualDe(txt, lista, extraer) {
  const t = norm(txt).replace(/[.,;:!¡]+/g, " ").replace(/\s+/g, " ").trim(), x = extraer(txt), solo = v => v.length === 1 ? v[0] : null, k = /\b(?:primer[oa]?|1ro)\b/.test(t) ? 0 : /\bsegund[oa]\b/.test(t) ? 1 : /\btercer[oa]?\b/.test(t) ? 2 : /\b(?:ultim[oa]|mas reciente)\b/.test(t) ? lista.length - 1 : -1; if (k >= 0) return lista[k] || null;
  const m = x.montos.map(z => z.v).concat(x.cantidad || [], numero(t) || []); return (m.length && solo(lista.filter(e => m.some(q => Math.abs(q - (e.total != null ? e.total : e.monto)) < 0.005)))) || (x.pago && solo(lista.filter(e => (e.pago || e.con || e.entra) === x.pago))) || (x.f && solo(lista.filter(e => e.f === x.f))) || (z => z.length && solo(lista.filter(e => z.some(q => cosaDe(e.det, e.prov).includes(q)))))(cosaDe(t)) || null;
}

/* «¿cuánto gastamos hoy en focos?»: lo que nombran después de «en», «de» o «por» */
const FIN = /\b(?:(?:al?|por|cada)(?: la)? (?:dia|semana|mes|quincena|ano)|diario|diarios|diariamente|semanal(?:es|mente)?|mensual(?:es|mente)?|en promedio|mas o menos|hoy|ayer|anteayer|antier|esta|este|estos|estas|la semana|el mes|el ano|en (?:total|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)|desde|hasta|el (?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)|con (?:la|el|una)|por transferencia|en efectivo|del? (?:la caja|efectivo|banco)|por favor|porfa|rex|nomas|ya)\b.*$/;
export function enQueCosa(txt) {
  /* «en promedio en compras», «en compras de fruta»: la cosa es la fruta */
  const t = norm(txt).replace(/[¿?.,;:!¡]+/g, " ").replace(/\s+/g, " ").replace(/\ben promedio\b/g, " ").replace(/\b(?:las? )?compras? (?:de|del) (?!(?:la|esta|cada|hoy|ayer|este|el|los|noviembre|diciembre)\b)/g, "").replace(/\s+/g, " ").trim(), m = /* «¿cuánto nos cuestan las servilletas al mes?» */ t.match(/\bcuesta[n]? (?:(?:el|la|los|las|un|una|unos|unas) )?(?!al |a la |por |cada )(.+?) (?:al|por|cada|a la) (?:mes|semana|dia)\b/) || t.match(/\b(?:gast[a-z]*|pag[a-z]*|fue|fueron|ido|va|van|sali[a-z]*|costo|costaron|invert[a-z]*)\b.*?\b(?:en|por|de)\s+(?:(?:el|la|los|las|lo|un|una|unos|unas|del?|puros?|puras?)\s+)*(.+)$/); if (!m) return ""; const r = m[1].replace(FIN, "").trim().replace(/(?: (?:en|de|del|con|por|para|a|al|el|la|los|las|y|que))+$/, ""), w = cosaDe(r); return w.length && w.length < 5 ? r : "";
}
export const calzaCosa = (r, g) => { const w = cosaDe(r); if (!w.length) return false; const z = new Set(cosaDe(g.det, g.prov)); return w.every(q => z.has(q) || z.has(singular(q))); };
