/* Rex · varias cosas en una sola frase
   «¿Cuánto vendimos y cuánto gastamos ayer?», «¿cuánto se fue en fruta y en gas?», «ayer y anteayer», «anota 5 de taxi y dime cuánto queda en la caja».
   Aquí solo se parte la frase en preguntas sueltas; las contesta quien sabe. Lo que es una sola pregunta («¿qué día se vende más y qué día menos?») no se toca. */
import { norm } from "./lenguaje.js";
import { periodoDicho } from "./cuentas.js";

const INT = /^(?:cuant[oa]s?|cual(?:es)?|que|quien(?:es)?|como|cuando|donde)$/, PRE = /^(?:a|al|de|del|con|en|por|para|desde|hasta)$/, ART = /^(?:el|la|los|las|un|una)$/;
const ABRE = /^(?:(?:oye|rex|rexito|dime|dígame|digame|dinos|cu[eé]ntame|a ver|y|por favor|porfa|quiero saber|quisiera saber|necesito saber|me (?:puedes |podr[ií]as )?(?:dices|decir)|puedes decirme|sabes|mira|bueno|hola|entonces|ya|ah|espera|listo)[,.: ]+)+/i;
const VERBO = /^(?:se|hay|habia|hubo|queda[a-z]*|vend[a-z]*|gast[a-z]*|compr[a-z]*|pag[a-z]*|entr(?:o|a|aron|amos)|sali[a-z]*|sale[n]?|deb[a-z]*|cuesta[n]?|cost[a-z]*|vale[n]?|gan[a-z]*|tenemos|tengo|tiene[n]?|falta[a-z]*|llev[a-z]*|hemos|han|ha|cobr[a-z]*|deposit[a-z]*|retir[a-z]*|saca[a-z]*|fue|fueron|es|son|esta[n]?|lleg[a-z]*|necesit[a-z]*|mand[a-z]*|envi[a-z]*|ped[a-z]*|pid[a-z]*|hicimos|hace[n]?|di|dimos|paso|va[n]?|vamos|me|nos|te|hac[a-z]*|conviene|toca|recomiend[a-z]*|baj[a-z]*|sub[a-z]*)$/;
/* lo que pasó en unos días (se vendió, se gastó) y no lo que hay ahora (queda, se debe) */
const FLUJO = /\b(?:vend|gast|gan(?:a|o|amos)|compr|entr(?:o|aron|amos)|sali|pag(?:o|a|amos|ue|aron)|cobr|deposit|retir|sac(?:o|a|amos|aron)|mand|envi|lleg|pid|ped|hicimos|prepar)/;
const sinSignos = s => norm(s).replace(/[^a-z0-9$ñ]+/g, "");
const partes = s => String(s || "").replace(/[¿?¡!]/g, " ").replace(/,/g, " , ").replace(/[.;:]+(?=\s|$)/g, " , ").trim().split(/\s+/).filter(Boolean).map(w => ({ w, n: w === "," ? "," : sinSignos(w) }));
const une = v => v.map(x => x.w).join(" ").replace(/ ,/g, ",").replace(/^[, ]+|[, ]+$/g, "").replace(/\s+/g, " ");
const pd = v => { const t = v.map(x => x.n).join(" "), p = periodoDicho(t); return p; };
/* ¿los pedazos v[i..] empiezan (o v[..i] terminan) con un período? Devuelve cuántas palabras son */
const empieza = v => { for (let k = Math.min(6, v.length); k > 0; k--) { const t = v.slice(0, k).map(x => x.n).join(" ").replace(/^(?:(?:en|el|la|los|las|de|del|este|esta) )+/, z => /est[ea] $/.test(z) ? z.slice(z.search(/est[ea] $/)) : ""), p = t && periodoDicho(t); if (p && (p === t || p === t.replace(/^(?:el|la) /, "") || t.length - p.length < 2)) return k; } return 0; };
const termina = v => { for (let k = Math.min(6, v.length); k > 0; k--) { const s = v.slice(-k); if (empieza(s) === k) { let j = k; while (j < v.length && /^(?:en|el|la|del?|los|las)$/.test(v[v.length - j - 1].n) && j < k + 2) j++; return j; } } return 0; };
/* el período que se dijo en cualquier parte: [desde, hasta) */
const donde = v => { for (let i = 0; i < v.length; i++) { const k = empieza(v.slice(i)); if (k) return [i, i + k]; } return null; };
/* «¿ya pagamos la luz y el agua?», «¿hay leche y crema?» */ const SIONO = /^(?:ya|hay|tenemos|queda|quedan|falta|faltan|llego|llegaron|hubo)$/;
const conPregunta = v => { const i = v.length > 1 && PRE.test(v[0].n) ? 1 : 0; return !!v[i] && INT.test(v[i].n); };
const verboEn = v => v.findIndex((x, i) => i > 0 && VERBO.test(x.n) && !(i === 1 && x.n === "es"));

/* Una pregunta que trae dos adentro */
function dentro(s) {
  const v = partes(s), sola = [v], abre = conPregunta(v); if (v.length < 4 || !abre && !(SIONO.test(v[0].n) && /[?¿]/.test(s))) return sola;
  /* «entre el lunes y el miércoles», «del 1 y…» es un solo rango; «luz y agua» se ve abajo */
  if (/\b(?:entre|si)\b/.test(v.map(x => x.n).join(" "))) return sola;
  /* «los pros y contras», «lo bueno y lo malo»: van juntos */
  if (/\b(?:pros? y|contras? y|ventajas y|desventajas y|lo bueno y|lo malo y|mas o menos y|entradas y salidas|ida y vuelta|dia y noche|noche y dia|socios? y)\b/.test(v.map(x => x.n).join(" "))) return sola;
  /* a) dos preguntas: «cuánto vendimos y cuánto gastamos ayer» */
  for (let i = 1; i < v.length - 1; i++) {
    if (!abre || !/^(?:y|e|,)$/.test(v[i].n)) continue; let j = i + 1; while (j < v.length && /^(?:y|e|,|tambien|ademas)$/.test(v[j].n)) j++; let A = v.slice(0, i), B = v.slice(j); /* «cuánto vendimos y gastamos ayer» */ if (B.length && VERBO.test(B[0].n) && FLUJO.test(B.slice(0, 2).map(x => x.n).join(" ")) && INT.test(A[0].n) && A.length < 4 && verboEn(A) > 0) B = [A[0]].concat(B); if (!conPregunta(B)) continue;
    const tb = B.map(x => x.n).join(" "), vA = verboEn(A), vB = verboEn(B);
    /* «¿quién nos debe y cuánto?», «¿qué compramos y cuánto costó?», «¿qué día más y qué día menos?»: es la misma pregunta */
    if (B.length < 2 || /^(?:cuando|como|quien|donde|por que|con que|a quien|cuanto|cuantos?|cuantas?)(?: (?:fue|costo|salio|es|era|cuesta|cuestan|vale|costaron|fueron))?$/.test(tb) || /^(?:cual|que [a-z]+|quien)(?: se [a-z]+)?(?: el| la)? (?:menos|mas|peor|mejor)$/.test(tb)) return sola;
    if (vA < 0 && vB < 0) return sola;
    /* «cuántas Medium y cuántas Big se vendieron ayer»: el verbo es para las dos */
    if (vA < 0) A = A.concat(B.slice(vB));
    else if (vB < 0) { const p = PRE.test(B[0].n) ? 1 : 0, r = B.slice(p + 1); if (!r.length) return sola;
      if (PRE.test(r[0].n)) { let k = -1; A.forEach((x, q) => { if (x.n === r[0].n && q > 0) k = q; }); B = (k > 0 ? A.slice(0, k) : A.slice()).concat(r); }
      else { const d = donde(A); if (empieza(r) && d) B = A.slice(0, d[0]).concat(r); else return sola; } }
    /* el día que se dijo una sola vez vale para las dos, si las dos son de lo que pasó */
    const dA = donde(A), dB = donde(B), tA = A.map(x => x.n).join(" "), tB = B.map(x => x.n).join(" ");
    if (!dA && dB && FLUJO.test(tA)) A = A.concat(B.slice(...dB)); else if (dA && !dB && FLUJO.test(tB) && /^(?:en |de |a )?(?:cuant|que |cual)/.test(tB)) B = B.concat(A.slice(...dA));
    return [...dentro(une(A)), ...dentro(une(B))];
  }
  /* b) dos períodos: «ayer y anteayer», «en octubre y en noviembre» */
  for (let i = 2; i < v.length - 1; i++) {
    if (!/^(?:y|e|,)$/.test(v[i].n)) continue; const iz = termina(v.slice(0, i)); if (!iz || iz >= i) continue; const cab = v.slice(0, i - iz), P = [v.slice(i - iz, i)]; let j = i;
    while (j < v.length - 1 && /^(?:y|e|,)$/.test(v[j].n)) { const r = v.slice(j + 1), z = r.map(x => x.n).join(" ").match(/^(?:la|el) (?:pasad[oa]|anterior)\b/), u = z && P[0].map(x => x.n).join(" ").match(/\b(?:semana|mes|quincena|ano)\b/); /* «esta semana y la pasada» */ if (u) { P.push([r[0], { w: u[0], n: u[0] }, r[1]]); j += 3; continue; } const k = empieza(r); if (!k) break; let q = r.slice(0, k); if (P[0].length > 1 && P[0][0].n === "en" && q[0].n !== "en") q = [P[0][0]].concat(q); P.push(q); j += k + 1; }
    if (P.length > 1) { const cola = v.slice(j); return P.map(x => cab.concat(x, cola)); }
  }
  /* c) la misma pregunta para varias cosas: «en fruta, en gas y en taxi», «a Ana y a Luis», «la frutilla y la leche» */
  const y = v.reduce((k, x, i) => /^(?:y|e)$/.test(x.n) && i > 1 && i < v.length - 1 ? i : k, -1); if (y > 0) {
    const cola = (() => { const r = v.slice(y + 1), d = donde(r), /* «cuántas Medium y Big se vendieron ayer» */ q = r.findIndex((x, i) => i > 0 && VERBO.test(x.n)), c = [d ? d[0] : 0, q].filter(z => z > 0); return c.length ? r.length - Math.min(...c) : 0; })(), T = cola ? v.slice(v.length - cola) : [], fin = v.length - cola, der = v.slice(y + 1, fin); while (der.length && /^(?:el|la|en|los|las|,)$/.test(der[der.length - 1].n)) der.pop(); if (!der.length || der.length > 6) return sola;
    const p = PRE.test(der[0].n) ? der[0].n : ART.test(der[0].n) ? "art" : ""; const igual = n => n === p || p === "del" && n === "de" || p === "al" && n === "a" || p === "a" && n === "al" || p === "de" && n === "del"; let k = -1; for (let i = y - 1; i >= (p ? 1 : 0); i--) { const n = v[i].n; if (p && p !== "art" ? igual(n) : p === "art" ? ART.test(n) && !(i > 1 && PRE.test(v[i - 1].n) && v[i - 1].n === "de" && v.slice(0, i - 1).some((x, q) => q > 0 && ART.test(x.n))) : /^(?:en|con|a|de)$/.test(n) || INT.test(n)) { k = i; break; } }
    if (k < 0) return sola; /* «en fruta, en gas y en taxi»: desde el primero */ if (p && p !== "art") for (let i = k - 1; i > 1; i--) { if (v[i].n !== ",") continue; let q = -1; for (let z = i - 1; z > 0 && v[z].n !== ","; z--) if (igual(v[z].n)) q = z; if (q < 0 || i !== k - 1) break; k = q; i = k; }
    const cab = v.slice(0, p && p !== "art" ? k : p === "art" ? k : k + 1), izq = v.slice(p === "" ? k + 1 : k, y); if (!cab.length || !izq.length || izq.length > 14) return sola;
    /* lo de la izquierda puede traer varias, con coma */ const items = []; let c = []; izq.forEach(x => { if (x.n === ",") { if (c.length) items.push(c); c = []; } else c.push(x); }); if (c.length) items.push(c); items.push(der); if (items.length > 5 || items.some(x => x.every(z => /^\$?\d/.test(z.n)))) return sola;
    /* si el primero lleva preposición y los demás no («en fruta, gas y taxi»), se la llevan todos */ const pre = p && p !== "art" ? v[k] : null, IT = items.map(x => pre && !PRE.test(x[0].n) ? [pre].concat(x) : x); return IT.map(x => cab.concat(x, T));
  }
  return sola;
}

/* La frase → las preguntas que trae (una, si es una sola) */
export function preguntasDe(txt) {
  const s = String(txt || "").trim().replace(ABRE, ""), F = s.split(/\?\s*(?=\S)/).map(x => x.trim().replace(/^[¿\s]*(?:y|e|adem[aá]s|tambi[eé]n)\s+(?=\S)/i, "")).filter(Boolean); if (F.length > 3) return [s];
  const R = F.flatMap((x, i) => { const v = dentro(x).map(z => typeof z === "string" ? z : une(z)); return v; }).map(x => x.trim()).filter(Boolean); if (R.length < 2 || R.length > 5) return [s];
  /* «¿Cuánto vendimos ayer? ¿Y cuánto gastamos?»: el día sigue siendo ayer */
  if (F.length > 1) for (let i = 1; i < R.length; i++) { const a = partes(R[i - 1]), b = partes(R[i]), da = donde(a); if (da && !donde(b) && FLUJO.test(b.map(x => x.n).join(" ")) && FLUJO.test(a.map(x => x.n).join(" "))) R[i] = R[i] + " " + une(a.slice(...da)); }
  return R.map(x => "¿" + x.charAt(0).toLowerCase() + x.slice(1).replace(/[?.\s]+$/, "") + "?");
}

/* «Anota 5 de taxi con la caja y dime cuánto queda» → [la orden, la pregunta], o null */
export function ordenYPregunta(txt) {
  const s = String(txt || "").trim(), m = s.match(/^(.{6,}?)[,.;]?\s+(?:y\s+|e\s+)?(?:(?:luego|despu[eé]s|de paso|tambi[eé]n|adem[aá]s|ah[ií])\s+)?(?:me\s+)?(?:dime|d[ií]game|dinos|cu[eé]ntame|dices|mu[eé]strame|av[ií]same)\s+(?:a ver\s+)?((?:(?:a|de|con|en|por|para)\s+)?(?:cu[aá]nt[oa]s?|cu[aá]l(?:es)?|qu[eé]|qui[eé]n(?:es)?|c[oó]mo|cu[aá]ndo|d[oó]nde)\b.{3,})$/i) || s.match(/^([^¿?]{6,}?)[,.;]?\s+(?:y\s+)?¿\s*(?:y\s+)?((?:(?:a|de|con|en|por|para)\s+)?(?:cu[aá]nt[oa]s?|cu[aá]l(?:es)?|qu[eé]|qui[eé]n(?:es)?|c[oó]mo|cu[aá]ndo|d[oó]nde)\b[^¿?]{3,}\?)$/i) || /* dictado, sin comas ni signos: «pagué 5 de taxi con la caja cuánto queda en la caja» */ s.match(/^([^¿?]*\d[^¿?]*?|[^¿?]{12,}?)[,.;]?\s+(?:y\s+)?(cu[aá]nt[oa]s?\s+(?:(?:hay|queda|quedan|llevamos|tenemos|debemos|falta|va|vamos|se debe|le debemos|sobra)\b|(?:efectivo|plata|dinero|caja)\b)[^¿?]*\??)$/i); if (!m) return null;
  const a = m[1].trim(), n = partes(a); if (!n.length || conPregunta(n) || /[¿?]/.test(a) || /^(?:oye|rex|a ver|por favor|ya|bueno|listo|y|ah|espera|hola|buen[oa]s? (?:d[ií]as?|tardes?|noches?)|gracias|[\s,.]+)+$/i.test(a)) return null;
  return [a, "¿" + m[2].trim().replace(/[?.\s]+$/, "") + "?"];
}
