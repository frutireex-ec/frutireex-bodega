/* Rex · de dónde salen las frases con las que se entrena la red: la gramática (gramatica.mjs) y los días de trabajo inventados (tests/dias.mjs) */
import { FRASES, frase, azar } from "./gramatica.mjs";
import { fabrica } from "../tests/dias.mjs";
import { PIDE, COSAS } from "../app/red.js";
import { norm } from "../app/lenguaje.js"; import { DE_GEMINI } from "./frases-gemini.mjs";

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
export function partir(semilla = 11) { const R = azar(semilla), aprende = {}, examen = {}; for (const k of COSAS) { const ids = [...FRASES[k].keys()].sort(() => R() - 0.5), n = Math.max(1, Math.round(ids.length / 6)); examen[k] = ids.slice(0, n); aprende[k] = ids.slice(n); } return { aprende, examen }; }
/* Lo que más se dice, más se practica */
const PESO = { gasto: 2.2, entrada: 1.5, envio: 1.5, pedido: 1.3, corregir: 1.4, pagar: 1.2, deuda: 1.2, traspaso: 1.3, cerrar_caja: 1.2, existencias: 1.2, ver_ventas: 1.2, ver_gastos: 1.2, si: 0.5, no: 0.5, gracias: 0.4, saludo: 0.4, nombre: 0.6, lugar: 0.5, producto_nuevo: 0.6, se_puede: 0.7 };
const SUMA = COSAS.reduce((s, k) => s + (PESO[k] || 1), 0);
/* ia: qué parte sale de las frases que escribió Gemini (cada una se repite unas veces; al practicar se le tapan palabras distintas) */
export function juntar(cuantas, { semilla = 1, dias = 0.28, ia = 0, cual } = {}) {
  const R = azar(semilla * 77 + 5), vistas = new Set(), r = [], D = deDias(semilla * 100000 + 7), una = () => { let x = R() * SUMA; for (const k of COSAS) { x -= PESO[k] || 1; if (x <= 0) return k; } return COSAS[0]; }; let vueltas = 0;
  while (r.length < cuantas && vueltas++ < cuantas * 12) { let z; if (ia && R() < ia) { const k = una(), v = DE_GEMINI[k]; if (v && v.length) r.push({ t: v[Math.floor(R() * v.length)], k }); continue; } if (R() < dias) z = D.next().value; else { const k = una(); z = frase(R, k, cual && cual[k]); } const n = norm(z.t); if (!n || (vistas.has(n) && n.split(" ").length > 3) || vistas.has(n + "|3")) continue; if (vistas.has(n)) vistas.add(n + (vistas.has(n + "|2") ? "|3" : "|2")); vistas.add(n); r.push(z); } return r;
}
