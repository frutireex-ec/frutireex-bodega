/* Rex · catálogo: productos, empaques, recetas y lugares.
   Parte del catálogo que ya se levantó con el equipo (codigo/src/catalog.js, conteo del 23-oct-2026) y le suma lo que hoy se cuenta
   en el local (aguas, quesos, chamoy dulce y salado, dulce de mora, tenedores armados, mango de la Babosa Chill).
   La hoja de Google manda: lo que se edita en «Productos», «Lugares» y «Personas» reemplaza a esto. Lo marcado con s:1 está por confirmar. */
import V8 from "../../codigo/src/catalog.js";
import { r3, num, plural, singular, norm, esPeso, medir } from "./lenguaje.js";

export const CATS = [["fruta", "Fruta"], ["base", "Crema y bases"], ["prep", "Preparados"], ["choco", "Chocolate"], ["top", "Toppings"], ["chill", "Chill"], ["bebida", "Bebidas"], ["desc", "Desechables"], ["limpieza", "Limpieza"], ["otro", "Otros"]];

/* Cuatro lugares. El segundo local aparece como «Local 2»: su nombre real se escribe en la hoja privada. */
export const LUGARES = [
  { id: "B", n: "Bodega", tipo: "bodega", de: [], sin: ["la bodega", "almacén", "bodega principal"] },
  { id: "P", n: "Producción", tipo: "produccion", de: ["B"], sin: ["producción", "la cocina", "cocina", "el taller", "los chicos de producción"] },
  { id: "L1", n: "Local Guayllabamba", tipo: "local", de: ["P", "B"], sin: ["guayllabamba", "el local", "local 1", "local uno", "primer local", "el local viejo"] },
  { id: "L2", n: "Local 2", tipo: "local", de: ["P", "B"], sin: ["segundo local", "local dos", "el local nuevo", "la segunda casita", "la nueva sucursal", "sucursal nueva"] }
];

const NUEVOS = [
  { id: "mango", n: "Mango", cat: "fruta", u: "kg", e: [["gaveta", 20], ["caja", 10], ["funda", 1]], c: 0, per: 4, s: 1, ruta: ["bodega", "produccion", "local"], min: {}, sin: ["mango", "mangos", "mango picado"] },
  { id: "dulce_mora", n: "Dulce de mora", cat: "prep", u: "kg", e: [["frasco", 1]], c: 0, per: 4, prep: 1, s: 1, ruta: ["produccion", "local"], min: { local: 0.5 }, sin: ["dulce de mora", "almibar de mora", "salsa de mora", "mermelada de mora"] },
  { id: "queso", n: "Queso", f: "quesos", cat: "base", u: "u", e: [["funda", 1]], c: 0, per: 10, s: 1, ruta: ["bodega", "local"], min: { local: 2 }, sin: ["queso", "quesos", "queso rallado", "queso crema"] },
  { id: "chamoy_dulce", n: "Chamoy dulce", f: "chamoy dulce", cat: "chill", u: "L", e: [["frasco", 0.4], ["botella", 0.4]], c: 0, s: 1, ruta: ["bodega", "local"], min: { local: 0.4 }, sin: ["chamoy dulce", "chamoi dulce"] },
  { id: "chamoy_salado", n: "Chamoy salado", f: "chamoy salado", cat: "chill", u: "L", e: [["frasco", 0.4], ["botella", 0.4]], c: 0, s: 1, ruta: ["bodega", "local"], min: { local: 0.4 }, sin: ["chamoy salado", "chamoi salado"] },
  { id: "agua", n: "Agua sin gas", f: "agua", cat: "bebida", u: "u", e: [["paca", 24], ["paquete", 12]], c: 0, s: 1, ruta: ["bodega", "local"], min: { local: 12 }, sin: ["agua", "aguas", "botella de agua", "botellas de agua", "agua sin gas"] },
  { id: "guitig", n: "Güitig", f: "Güitig", cat: "bebida", u: "u", e: [["paca", 12], ["paquete", 6]], c: 0, s: 1, ruta: ["bodega", "local"], min: { local: 12 }, sin: ["guitig", "guitigs", "agua con gas", "agua mineral", "witig", "wuitig", "huitig", "huitil", "guiti", "wii"] },
  { id: "tenedor_armado", n: "Tenedores armados", f: "tenedores armados", cat: "desc", u: "u", e: [["paquete", 50], ["funda", 50]], c: 0, prep: 1, s: 1, ruta: ["local"], min: { local: 100 }, sin: ["tenedor armado", "tenedores armados", "cubiertos armados", "cubierto armado"] }
];

const TIPO = { B: "bodega", P: "produccion", L: "local" };
const base = V8.PRODUCTOS.map(p => {
  const q = { id: p.id, n: p.n, cat: p.cat, u: p.u, e: (p.e || []).map(x => x.slice()), c: p.c || 0, per: p.per || 0, prov: p.prov || "", dem: p.dem || 0, sin: (p.sin || []).slice(),
    ruta: (p.ruta || ["B", "L"]).map(x => TIPO[x]), min: { bodega: (p.min || {}).B || 0, produccion: (p.min || {}).P || 0, local: (p.min || {}).L || 0 } };
  if (p.f) q.f = p.f; if (p.prep) q.prep = 1; if (p.s) q.s = 1; if (p.top) q.top = p.top;
  return q;
});
/* «Godzilla» a secas, como sale en la lista de los domingos, es el recipiente grande */
base.filter(p => p.id === "tarro_godzilla").forEach(p => p.sin.push("godzilla"));
/* así se escribe casi siempre «grageas» cuando se dicta */
base.filter(p => p.id === "grageas").forEach(p => p.sin.push("grajeas", "grajea"));
/* «crema» a secas es la Crema Reex; «chocolate» a secas es el derretido, como lo dicen en el local */
export const PRODUCTOS = base.concat(NUEVOS.map(p => Object.assign({ prov: "", dem: 0 }, p, { min: Object.assign({ bodega: 0, produccion: 0, local: 0 }, p.min) })));

export const PREPARACIONES = Object.assign({}, V8.PREPARACIONES, {
  dulce_mora: { n: "Dulce de mora", tanda: "tanda", sale: 1.2, usa: { mora: 1.0, azucar: 0.6 } },
  tenedor_armado: { n: "Tenedores armados", tanda: "paquete", sale: 50, usa: { tenedor_blanco: 50, funda_tenedor: 50, servilleta: 50 } }
});
/* «Una tanda» rinde lo que dice la receta */
PRODUCTOS.forEach(p => { const r = PREPARACIONES[p.id]; if (r && r.tanda === "tanda" && r.sale > 0) p.tanda = r.sale; });
export const RECETAS = V8.RECETAS;
export const MENU = V8.MENU.concat([{ id: "babosa", n: "Babosa Chill", tam: { M: 5.5 } }]);
/* Lo que se vende no se guarda: si alguien lo nombra («se comieron 2 fresas con crema»), hay que decir qué insumos se usaron */
export const DEL_MENU = ["fresas con crema", "fresa con crema", "fresas con crema y chocolate", "copa", "copas", ...MENU.map(m => m.n).filter(n => n.split(" ").length > 1 || !/godzilla/i.test(n))];
export const CONTEO_BODEGA = V8.INVENTARIO_BODEGA.B;

/* ───────────── Ida y vuelta con la hoja ───────────── */
const partir = (s, sep) => String(s || "").split(sep).map(x => x.trim()).filter(Boolean);
const nn = s => { const v = parseFloat(String(s).replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return isFinite(v) ? v : 0; };
const esc = n => String(r3(n)).replace(".", ",");

export function minimosDe(p, lugares) { const m = {}; lugares.forEach(l => { const v = (p.min || {})[l.id] != null ? p.min[l.id] : (p.min || {})[l.tipo] || 0; if (v) m[l.id] = v; }); return m; }

export function paraHoja(lugares = LUGARES) {
  return {
    Lugares: lugares.map(l => [l.id, l.n, l.tipo, (l.de || []).join(", "), (l.sin || []).join(", "), "SÍ"]),
    Productos: PRODUCTOS.map(p => { const m = minimosDe(p, lugares); return [p.id, p.n, (CATS.find(c => c[0] === p.cat) || [, "Otros"])[1], p.u, (p.e || []).map(e => e[0] + " = " + esc(e[1])).join("; "), (p.sin || []).join(", "), Object.keys(m).map(k => k + " = " + esc(m[k])).join("; "), p.c ? esc(p.c) : "", p.prov || "", p.per || "", "SÍ"]; }),
    Ajustes: [
      ["horas_sin_confirmar", "12", "Un envío que nadie confirma en estas horas se da por recibido completo (queda marcado)."],
      ["silencio_segundos", "12", "Segundos de silencio para que Rex cierre la conversación."],
      ["voz", "Fola", "Voz de Rex en Gemini Live."],
      ["modelo_voz", "gemini-4-live", "Modelo de voz en vivo. gemini-4-live es gratis; gemini-live-1 necesita facturación activada."],
      ["confirmar_llegada", "SÍ", "SÍ = lo que se envía queda «en camino» hasta que lo confirmen en el otro lugar. NO = entra de inmediato."]
    ]
  };
}
/* ───────────── La tabla de medidas (pestaña «Medidas») ─────────────
   Un renglón por empaque: «Oreo · caja · 12 · fundas». Aquí se ve y se cambia cuánto trae cada uno; Rex convierte con esto. */
const UNI_HOJA = { kg: "kilos", L: "litros", u: "unidades" };
/* «15 kg» también son «15 fundas» o «33,1 libras» */
export function mismoQue(p, e) {
  const v = (p.e || []).filter(x => x[0] !== e[0] && x[1] > 0 && x[1] < e[1] && Math.abs(e[1] / x[1] - Math.round(e[1] / x[1])) < 0.002).sort((a, b) => b[1] - a[1]).slice(0, 1).map(x => `${num(e[1] / x[1], 0)} ${plural(x[0], Math.round(e[1] / x[1]))}`);
  if (p.u === "kg") v.push(`${num(e[1] / 0.45359237, 1)} libras`); return v.join(", ");
}
export const filaMedida = (p, m, q, ok, quien) => [p.n, m, esc(q), UNI_HOJA[p.u] || "unidades", mismoQue(p, [m, q]), ok ? "SÍ" : "POR CONFIRMAR", quien || "", p.id + "|" + m];
export const medidasParaHoja = productos => productos.filter(p => p.act !== false).flatMap(p => (p.e || []).filter(e => e[1] > 0).map(e => filaMedida(p, e[0], e[1], !p.s)));
/* Pone en cada producto los empaques que dice la tabla. La unidad puede ser kilos, libras, litros, unidades u otro empaque del mismo producto («12 fundas») */
export function ponerMedidas(productos, filas) {
  const porId = new Map(productos.map(p => [p.id, p])), porN = new Map(productos.map(p => [norm(p.n), p])), de = new Map();
  (filas || []).forEach(f => { const p = porId.get(String(f.id || "").split("|")[0].trim()) || porN.get(norm(f.p)), m = norm(f.m).split(" ")[0], n = typeof f.t === "number" ? f.t : nn(f.t); if (!p || !m || !(n > 0)) return; if (!de.has(p)) de.set(p, []); de.get(p).push({ m: String(f.m).trim().toLowerCase(), n, u: singular(norm(f.u).split(" ")[0] || ""), ok: /^(si|s|x|ok|confirmado|1|verdadero)$/.test(norm(f.ok)), quien: f.quien || "" }); });
  de.forEach((v, p) => {
    const e = [], base = { kg: "kilo", L: "litro", u: "unidad" }[p.u], lista = v.slice(); for (let k = 0; k < 4 && lista.length; k++) for (let i = lista.length - 1; i >= 0; i--) { const x = lista[i], u = x.u || base; let q = null; if (u === base || esPeso(u)) { const z = medir({ u: p.u, e: [], n: p.n }, x.n, u); q = z.q > 0 && !z.falta ? z.q : null; } else { const o = e.find(z => singular(norm(z[0])) === u); if (o) q = r3(x.n * o[1]); } if (q > 0) { e.push([x.m, q]); lista.splice(i, 1); } }
    if (!e.length) return; const pos = m => v.findIndex(x => x.m === m); e.sort((a, b) => pos(a[0]) - pos(b[0])); p.e = e; p.medidas = 1; p.seguro = Object.fromEntries(v.map(x => [x.m, x.ok])); p.dijo = Object.fromEntries(v.filter(x => x.quien).map(x => [x.m, x.quien]));
  }); return productos;
}
export function lugaresDeHoja(f) {
  return (f || []).filter(l => l.id && l.n).map(l => ({ id: l.id.trim(), n: l.n.trim(), tipo: /bod/i.test(l.tipo) ? "bodega" : /prod|coc/i.test(l.tipo) ? "produccion" : "local", de: partir(l.de, /[,;]/), sin: partir(l.sin, /[,;]/) }));
}
export function personasDeHoja(f) { return (f || []).filter(p => p.n).map(p => ({ n: p.n.trim(), ap: partir(p.ap, /[,;]/), lugar: (p.lugar || "").trim() })); }
export function productosDeHoja(f) {
  const porId = Object.fromEntries(PRODUCTOS.map(p => [p.id, p]));
  return (f || []).filter(p => p.id && p.n).map(p => {
    const b = porId[p.id.trim()] || {}, cat = (CATS.find(c => c[1].toLowerCase() === String(p.cat).trim().toLowerCase() || c[0] === p.cat) || ["otro"])[0], min = {};
    partir(p.min, ";").forEach(x => { const [k, v] = x.split("="); if (k && v) min[k.trim()] = nn(v); });
    const u = /^(kg|kilo)/i.test(p.u) ? "kg" : /^l/i.test(p.u) ? "L" : "u";
    return Object.assign({}, b, { id: p.id.trim(), n: p.n.trim(), f: b.n === p.n.trim() ? b.f : undefined, cat, u, e: partir(p.e, ";").map(x => { const [k, v] = x.split("="); return [String(k).trim().toLowerCase(), nn(v)]; }).filter(e => e[0] && e[1] > 0),
      sin: partir(p.sin, ","), min, c: nn(p.c), prov: p.prov || "", per: nn(p.per), act: p.act !== false, ruta: b.ruta || ["bodega", "local"] });
  });
}
