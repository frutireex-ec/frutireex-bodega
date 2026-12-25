/* El programa de la hoja (servidor/Bodega.gs) con una hoja de Google de mentira: lo que se ve en Movimientos al corregir y al borrar. node hoja.test.mjs */
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
import { crearHerramientas } from "../app/herramientas.js"; import { filasHoja } from "../app/nube.js"; import { PRODUCTOS, LUGARES, PREPARACIONES } from "../app/catalogo.js";
const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url))); let bien = 0, mal = 0; const ok = (c, t) => { if (c) bien++; else { mal++; console.log("  ✗ " + t); } };
class Hoja {
  constructor(cab) { this.f = [cab.slice()]; }
  getLastRow() { return this.f.length; }
  appendRow(x) { this.f.push(x); }
  getRange(r, c, nr = 1, nc = 1) {
    const f = this.f, celda = (i, j) => (f[i] || [])[j] ?? "", pon = (i, j, v) => { (f[i] = f[i] || [])[j] = v; };
    if (typeof r === "string") return { setNumberFormat() {} };
    return { getValue: () => celda(r - 1, c - 1), getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => celda(r - 1 + i, c - 1 + j))), setValue: v => pon(r - 1, c - 1, v), setValues: vs => vs.forEach((x, i) => x.forEach((v, j) => pon(r - 1 + i, c - 1 + j, v))), setNumberFormat() {} };
  }
}
const P = { BODEGA_LIBRO_ID: "x" }, C = {}, hojas = {}, props = { getProperties: () => P, getProperty: k => P[k] ?? null, setProperty: (k, v) => { P[k] = v; } }, libro = { getSheetByName: n => hojas[n] || null };
const G = { console, Logger: { log() {} }, ZONA: "America/Guayaquil", props: () => props, SpreadsheetApp: { flush() {}, openById: () => libro }, PropertiesService: { getScriptProperties: () => props }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, CacheService: { getScriptCache: () => ({ get: k => C[k] || null, put: (k, v) => { C[k] = v; } }) }, ScriptApp: { getService: () => ({ getUrl: () => "" }) } };
vm.createContext(G); vm.runInContext(fs.readFileSync(path.join(RAIZ, "servidor/Bodega.gs"), "utf8") + "\nthis.HOJAS = BOD_HOJAS; this.COL = BOD_COL;", G); for (const [k, v] of Object.entries(G.HOJAS)) hojas[k] = new Hoja(v);
/* un equipo que registra y manda a la hoja */
const evs = []; let nuevos = [], t = Date.UTC(2026, 11, 24, 23), dicho = "";
const H = crearHerramientas({ cfg: { lugares: LUGARES, productos: PRODUCTOS, preps: PREPARACIONES, personas: ["Ana", "Yohana", "Marcela"].map(n => ({ n, ap: [] })), autoHoras: 12 }, eventos: () => evs, guardar: x => { x.forEach(e => { e.creado = t; }); evs.push(...x); nuevos.push(...x); }, lugar: () => "B", ponerLugar() {}, ahora: () => t, fuente: "voz", dicho: () => dicho });
const hacer = (n, a, d) => { dicho = d; t += 60000; const r = H[n](a), s = G.bodGuardar_({ desde: 0, eventos: nuevos.map(e => Object.assign(JSON.parse(JSON.stringify(e)), { filas: filasHoja(e, H) })) }, "Equipo de prueba", false); nuevos = []; ok(r.ok && s.ok && s.n === evs.length, `${n}: ${r.decir || r.pregunta}`); return r; };
const fila = i => { const f = hojas.Movimientos.f[i + 1] || [], [e, r, o] = G.COL.Movimientos; return { n: f[4], resp: f[r - 1], obs: f[o - 1], estado: f[e - 1] || "" }; };
hacer("registrar", { tipo: "envio", a: "Producción", items: [{ producto: "frutilla", cantidad: 2, medida: "baldes" }], responsable: "Ana" }, "saqué dos baldes de frutilla para producción, soy Ana"); ok(fila(0).n === 2 && fila(0).resp === "Ana" && !fila(0).estado, "el envío queda con su responsable: " + JSON.stringify(fila(0)));
hacer("corregir", { que: "cambiar", items: [{ producto: "frutilla", cantidad: 3, medida: "baldes" }] }, "no, eran tres"); ok(fila(0).estado === "CORREGIDO" && fila(1).n === 3 && /^Cambiado a las \d\d:\d\d, antes: 2 baldes de frutilla$/.test(fila(1).obs), "la fila vieja dice CORREGIDO y la nueva, qué decía antes: " + JSON.stringify([fila(0), fila(1)]));
hacer("responsable", { nombre: "Yohana" }, "Yohana"); ok(fila(0).estado === "CORREGIDO por Yohana" && /antes: 2 baldes de frutilla\. Cambiado por Yohana$/.test(fila(1).obs) && fila(1).resp === "Ana", "y quién hizo el cambio; el responsable del envío sigue siendo Ana: " + JSON.stringify([fila(0), fila(1)]));
hacer("corregir", { que: "anular" }, "borra eso"); hacer("responsable", { nombre: "Marcela" }, "fue Marcela"); ok(fila(1).estado === "ANULADO por Marcela" && fila(0).estado === "CORREGIDO por Yohana" && hojas.Movimientos.f.length === 3, "al borrar dice quién, y no se pierde nada: " + JSON.stringify([fila(0), fila(1)]));
ok(hojas.Eventos.f.length - 1 === evs.length && G.bodGuardar_({ desde: 0, eventos: [JSON.parse(JSON.stringify(evs[0]))] }, "Otro", false).repetidos.length === 1, "lo que ya estaba no se guarda dos veces");
console.log(`hoja: ${bien} bien, ${mal} mal`); if (mal) process.exitCode = 1;
