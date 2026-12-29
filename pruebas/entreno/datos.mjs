/* Rex · de dónde salen las frases con las que se entrena la red: la gramática (gramatica.mjs) y los días de trabajo inventados (tests/dias.mjs) */
import { FRASES, HASTA, frase, azar, ensuciar, LISTAS } from "./gramatica.mjs";
import { fabrica } from "../tests/dias.mjs";
import { PIDE, COSAS } from "../app/red.js";
import { norm } from "../app/lenguaje.js"; import { DE_GEMINI as G1 } from "./frases-gemini.mjs"; import { DE_GEMINI_2 as G2 } from "./frases-gemini-2.mjs";

export const DE_GEMINI = Object.fromEntries(COSAS.map(k => [k, [...new Set([...(G1[k] || []), ...(G2[k] || [])])]]));

/* De la herramienta que debe usar el agente a lo que se está pidiendo */
export function claseDe(herr) {
  if (!herr) return ""; const [n, a = {}] = herr; if (n === "registrar") return PIDE[a.tipo] ? a.tipo : ""; if (n === "recibir") return a.no_aceptado ? "rechazar" : "recibir"; if (n === "contar") return "conteo"; if (n === "despachar") return "despachar"; if (n === "avisar") return "aviso"; if (n === "medida") return "medida"; if (n === "gasto") return "gasto"; if (n === "corregir") return "corregir";
  if (n === "consultar") return /^(inventario|faltantes)$/.test(a.que) ? "existencias" : "movimientos"; return "";
}
/* Frases de los días inventados, con su clase */
export function* deDias(semilla) {
  for (let s = semilla; ; s++) { const F = fabrica({ semilla: s }); for (const ses of F.dia().sesiones) for (const x of ses) { const k = claseDe((x.herr || [])[0]); if (k) yield { t: x.t, k }; if (x.luego) { const z = claseDe(x.luego.herr); if (z) yield { t: x.luego.t, k: z }; } } }
}
/* Los renglones que se guardan para el examen: uno de cada seis de cada clase (la red nunca los ve) */
export function partir(semilla = 11) {
  const R = azar(semilla), aprende = {}, examen = {}, nuevos = {}; for (const k of COSAS) { const ids = [...Array(HASTA[k]).keys()].sort(() => R() - 0.5), n = Math.max(1, Math.round(ids.length / 6)); examen[k] = ids.slice(0, n); aprende[k] = ids.slice(n); }
  /* de los renglones que se sumaron después también se guarda uno de cada seis, aparte */ for (const k of COSAS) { const ids = [...FRASES[k].keys()].slice(HASTA[k]).sort(() => R() - 0.5), n = Math.round(ids.length / 6); nuevos[k] = ids.slice(0, n); aprende[k] = aprende[k].concat(ids.slice(n)); } return { aprende, examen, nuevos };
}
/* Lo que más se dice, más se practica */
const PESO = { gasto: 2.2, entrada: 1.5, envio: 1.5, pedido: 1.3, corregir: 1.4, pagar: 1.2, deuda: 1.2, traspaso: 1.3, cerrar_caja: 1.2, existencias: 1.2, ver_ventas: 1.2, ver_gastos: 1.2, si: 0.5, no: 0.5, gracias: 0.4, saludo: 0.4, nombre: 0.6, lugar: 0.5, producto_nuevo: 0.6, se_puede: 0.7 };
const SUMA = COSAS.reduce((s, k) => s + (PESO[k] || 1), 0);
/* La misma frase con otro producto, otra persona, otra cantidad u otro empaque: lo que se pide no cambia, y así la red no se aprende la frase de memoria */
const COSITAS = "frutilla fresa fresas frutillas crema chantilly leche durazno duraznos mora moras mango mangos plátano plátanos platano banano chocolate oreo oreos masmelos maní mani vasos tapas cucharitas cucharas servilletas azúcar azucar hielo manjar gomitas granola coco queso".split(" "), GENTE = LISTAS.PERSONAS.map(x => x.toLowerCase()), ENVASES = ["balde|baldes", "caja|cajas", "funda|fundas", "lata|latas", "paquete|paquetes", "kilo|kilos", "libra|libras", "litro|litros", "tarro|tarros", "saco|sacos", "canasto|canastos", "bolsa|bolsas"].map(x => x.split("|")), CUANTOS = "dos tres cuatro cinco seis siete ocho nueve diez once doce quince veinte treinta cuarenta cincuenta cien".split(" ");
export function variar(R, t) {
  const uno = v => v[Math.floor(R() * v.length)], cambia = {}; return t.replace(/[\p{L}]+|\d+(?:[.,]\d+)?/gu, w => {
    const x = w.toLowerCase(), may = x !== w, pon = y => { cambia[x] = y; return may ? y.charAt(0).toUpperCase() + y.slice(1) : y; }; if (cambia[x]) return pon(cambia[x]);
    if (COSITAS.includes(x) && R() < 0.55) return pon(uno(COSITAS)); if (GENTE.includes(x) && R() < 0.6) { cambia[x] = uno(LISTAS.PERSONAS); return may ? cambia[x] : cambia[x].toLowerCase(); } if (CUANTOS.includes(x) && R() < 0.6) return pon(uno(CUANTOS)); if (/^\d/.test(x) && R() < 0.6) return pon(R() < 0.3 ? `${1 + Math.floor(R() * 60)},${uno(["50", "25", "75", "80"])}` : String(1 + Math.floor(R() * (R() < 0.6 ? 30 : 400)))); const e = ENVASES.find(z => z.includes(x)); if (e && R() < 0.5) return pon(uno(ENVASES)[e.indexOf(x)]); return w; });
}
/* ia: qué parte sale de las frases que escribió Gemini (cada una se repite unas veces, con otros datos y con los tropiezos del dictado; al practicar se le tapan palabras distintas) */
export function juntar(cuantas, { semilla = 1, dias = 0.28, ia = 0, cual } = {}) {
  const R = azar(semilla * 77 + 5), vistas = new Set(), r = [], D = deDias(semilla * 100000 + 7), una = () => { let x = R() * SUMA; for (const k of COSAS) { x -= PESO[k] || 1; if (x <= 0) return k; } return COSAS[0]; }; let vueltas = 0;
  while (r.length < cuantas && vueltas++ < cuantas * 12) { let z; if (ia && R() < ia) { const k = una(), v = DE_GEMINI[k]; if (v && v.length) { let t = v[Math.floor(R() * v.length)]; if (R() < 0.6) t = variar(R, t); if (R() < 0.5) t = ensuciar(R, t, 0.7); r.push({ t, k }); } continue; } if (R() < dias) z = D.next().value; else { const k = una(); z = frase(R, k, cual && cual[k]); } const n = norm(z.t); if (!n || (vistas.has(n) && n.split(" ").length > 3) || vistas.has(n + "|3")) continue; if (vistas.has(n)) vistas.add(n + (vistas.has(n + "|2") ? "|3" : "|2")); vistas.add(n); r.push(z); } return r;
}
