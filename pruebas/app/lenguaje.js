/* Rex · lenguaje: cómo se dicen los números, las medidas, los productos y los lugares en español de Ecuador.
   No usa internet ni IA: recibe lo que el agente entendió («2», «baldes», «fresa») y lo vuelve un dato exacto. */

export const r3 = n => Math.round((+n + Number.EPSILON) * 1000) / 1000;

/* Lo que se pregunta mil veces se calcula una sola: estas cuentas siempre dan lo mismo para la misma palabra, y así Rex contesta más rápido */
const recordando = (f, tope = 20000, largo = 300) => { const M = new Map(); return k => { let r = M.get(k); if (r === undefined) { r = f(k); if (k.length < largo) { if (M.size >= tope) M.clear(); M.set(k, r); } } return r; }; };
const norm0 = recordando(s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.,/ ]+/g, " ").replace(/(\D)[.,](?=\D|$)/g, "$1 ").replace(/\s+/g, " ").trim());
export function norm(s) { return norm0(s == null ? "" : typeof s === "string" ? s : String(s)); }
/* «baldes» → «balde», «luces» → «luz», «leches» → «leche» */
export function singular(w) { return w.length <= 3 ? w : singular0(w); }
const singular0 = recordando(w => {
  if (/ces$/.test(w)) return w.slice(0, -3) + "z";
  if (/(ones|ales|eles|iles|oles|ules|ores|eres|ares|ades|enes|anes|unes|ines|ises|eses)$/.test(w)) return w.slice(0, -2);
  if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
});
export const tokens = s => norm(s).split(" ").filter(Boolean).map(singular);

/* ───────────── Números ───────────── */
const UNI = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
  trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21,
  veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
const DEC = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const CEN = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400,
  quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
  /* así los escribe a veces la transcripción */ docientos: 200, docientas: 200, trecientos: 300, trecientas: 300, cuatrosientos: 400, seicientos: 600, seicientas: 600, sietecientos: 700, sietecientas: 700, nuevecientos: 900, nuevecientas: 900 };

export const NUMEROS = { UNI, DEC, CEN };

/* «2», «2,5», «1.200», «dos y medio», «media», «una docena», «mil doscientos» → número (o null) */
export function numero(x) {
  if (typeof x === "number") return isFinite(x) ? x : null;
  let s = norm(x);
  if (!s) return null;
  let m = s.match(/^(\d+)\s*\/\s*(\d+)$/); if (m && +m[2]) return +m[1] / +m[2];
  m = s.match(/^(\d+)\s+(\d)\s*\/\s*(\d)$/); if (m && +m[3]) return +m[1] + +m[2] / +m[3];
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return +s.replace(/\./g, "");          // 1.200 = mil doscientos
  if (/^\d+([.,]\d+)?$/.test(s)) return +s.replace(",", ".");
  let mult = 1;
  s = s.replace(/\bpar(es)? de\b|\bpar\b/g, () => { mult *= 2; return " "; }).replace(/\bdocenas?( de)?\b/g, () => { mult *= 12; return " "; }).trim();
  let extra = 0;
  s = s.replace(/\by (medio|media)\b/, () => { extra = 0.5; return " "; }).replace(/\by (un )?cuarto\b/, () => { extra = 0.25; return " "; }).trim();
  if (/^(medio|media)$/.test(s)) return 0.5 * mult;
  if (/^(un )?cuarto$/.test(s)) return 0.25 * mult;
  if (/^tres cuartos$/.test(s)) return 0.75 * mult;
  let tot = 0, cur = 0, vio = false;
  for (const w of s.split(/\s+/).filter(w => w && w !== "y" && w !== "de")) {
    if (/^\d+([.,]\d+)?$/.test(w)) { cur += +w.replace(",", "."); vio = true; }
    else if (w in UNI) { cur += UNI[w]; vio = true; } else if (w in DEC) { cur += DEC[w]; vio = true; } else if (w in CEN) { cur += CEN[w]; vio = true; }
    else if (w === "mil") { tot += (cur || 1) * 1000; cur = 0; vio = true; }
    else return null;
  }
  if (!vio) return mult > 1 ? (1 + extra) * mult : (extra || null);
  return (tot + cur + extra) * mult;
}

/* Número escrito como se lee en Ecuador: 1.234,5 */
export function num(n, dec) {
  n = +n || 0;
  if (dec == null) dec = Number.isInteger(r3(n)) || Math.abs(n) >= 100 ? 0 : Math.abs(n) < 1 ? 2 : 1;
  let s = Math.abs(n).toFixed(dec); if (dec > 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
  const [e, d] = s.split(".");
  return (n < 0 && +s !== 0 ? "−" : "") + e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? "," + d : "");
}
export function dinero(n) { const s = Math.abs(+n || 0).toFixed(2).split("."); return (n < -0.004 ? "−" : "") + "$" + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + s[1]; }
export function plural(w, n) {
  if (w === "galon") w = "galón";
  if (Math.abs(n) <= 1 && n !== 0) return w;
  return w.split(" ").map((x, i) => i ? x : (/[aeiouáéó]$/i.test(x) ? x + "s" : /z$/.test(x) ? x.slice(0, -1) + "ces" : /s$/.test(x) ? x : x.replace(/ón$/, "on") + "es")).join(" ");
}
/* «banano» → «bananos»; lo que ya está en plural o es una marca se queda igual */
export const enPlural = n => { const [w, ...r] = n.split(" "); return /[sbcfghjkmpqtvwx]$|^[A-ZÁÉÍÓÚÑ]/.test(w) ? n : [plural(w, 2), ...r].join(" "); };
/* «vasos Medium» → «vaso Medium», «tenedores armados» → «tenedor armado». Las marcas no cambian. */
export const enSingular = n => n.split(" ").map(w => /^[a-záéíóúñü]+$/.test(w) ? singular(w) : w).join(" ");
export const lista = a => a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + (/^h?i(?!e)/i.test(norm(a[a.length - 1])) ? " e " : " y ") + a[a.length - 1];
/* «la leche en polvo», «los vasos Medium», «el azúcar»: el artículo que le toca al nombre de un producto */
export const conArticulo = n => { const w = norm(String(n).split(" ")[0]), s = /s$/.test(w) && !/^(oasis)$/.test(w), u = singular(w), fem = /^(leche|nuez|sal|base|nutella|miel|torre|llave)$/.test(u) || (/a$/.test(u) && !/^(agua|mapa|dia)$/.test(u)) || (s && u === "agua"); return (s ? (fem ? "las " : "los ") : (fem ? "la " : "el ")) + n; };
export const CAP = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

/* ───────────── Medidas ───────────── */
const PESOS = { kg: 1, kilo: 1, kilogramo: 1, k: 1, g: 0.001, gr: 0.001, gramo: 0.001, lb: 0.45359, libra: 0.45359, quintal: 45.359, qq: 45.359, arroba: 11.34, onza: 0.02835, oz: 0.02835, tonelada: 1000 };
const LIQ = { l: 1, lt: 1, litro: 1, ml: 0.001, mililitro: 0.001, cc: 0.001, galon: 3.785, gal: 3.785 };
/* kilos, libras y litros valen lo mismo para todos los productos */
export const esPeso = w => w in PESOS || w in LIQ || w in UNID;
const UNID = { u: 1, un: 1, und: 1, uni: 1, unid: 1, unidad: 1, unidade: 1, pieza: 1, uno: 1, docena: 12, par: 2, ciento: 100 };
/* Otras formas de decir el mismo empaque */
const IGUAL = { tarro: "tarro", tarrina: "tarro", pomo: "frasco", bote: "frasco", botella: "botella", cajon: "caja", cartón: "caja", carton: "caja", cajita: "caja", cartone: "caja",
  bolsa: "funda", fundita: "fundita", saco: "saco", costal: "saco", bulto: "bulto", balde: "balde", valde: "balde", baldecito: "balde", cubeta: "cubeta", paca: "paca", fardo: "paca", paquetito: "paquete",
  jaba: "jaba", gaveta: "gaveta", canasto: "canasto", canasta: "canasto", lata: "lata", latita: "lata", olla: "olla", bandeja: "bandeja", rollo: "rollo", racimo: "racimo", mano: "mano", tanda: "tanda", recipiente: "recipiente", tacho: "recipiente", pote: "frasco", frasquito: "frasco" };

/* «kilitos» → «kilo», «baldecito» → «balde», «cajita» → «caja» */
const sinDim = w => { const m = w.match(/^(.{2,}?)(?:ec|c)?it([oa])$/); if (!m || w in IGUAL) return w; return [m[1] + m[2], m[1] + "e", m[1] + "o", m[1] + "a", m[1]].find(x => x in PESOS || x in LIQ || x in UNID || x in IGUAL || ["funda", "frasco", "paquete", "litro"].includes(x)) || w; };
/* Empaques que traen varios: si no se sabe cuántos, se pregunta */
const VARIOS = new Set(["caja", "paquete", "paca", "saco", "bulto", "jaba", "gaveta", "canasto", "cubeta", "funda", "fundita", "tanda", "balde", "bandeja", "racimo", "mano"]);
/* { q en unidad base, n, e (nombre del empaque o unidad), exacto } o { falta: "medida", opciones } o { desconocida: "saco" } */
export function medir(p, n, medida, cuantoTrae) {
  const w = sinDim(singular(norm(medida || "").replace(/^(de|en) /, "").split(" ")[0] || ""));
  const pack = nombre => (p.e || []).find(e => singular(norm(e[0])) === nombre);
  if (!w) {
    if (p.u === "u") return { q: r3(n), n, e: "unidad", exacto: true };
    return { falta: "medida", opciones: [...(p.e || []).map(e => plural(e[0], 2)), p.u === "kg" ? "kilos" : "litros"] };
  }
  const e = pack(w) || pack(singular(norm(IGUAL[w] || "")));
  if (!e && w === "tanda" && p.tanda > 0) return { q: r3(n * (cuantoTrae > 0 ? cuantoTrae : p.tanda)), n, e: "tanda", exacto: true };
  /* «95 fundas de delivery», «3 rollos de impresora»: la palabra es el producto mismo, no un empaque que trae varios */
  if (!e && p.u === "u" && [p.n, p.f || ""].some(x => singular(norm(x).split(" ")[0] || "") === w)) return { q: r3(n), n, e: "unidad", exacto: true };
  if (cuantoTrae > 0 && !(p.u === "kg" && w in PESOS) && !(p.u === "L" && w in LIQ)) return { q: r3(n * cuantoTrae), n, e: e ? e[0] : (IGUAL[w] || w), exacto: true, nuevo: !e || Math.abs(e[1] - cuantoTrae) > 1e-6 ? cuantoTrae : 0 };
  if (e) return { q: r3(n * e[1]), n, e: e[0], exacto: true };
  if (p.u === "kg" && w in PESOS) return { q: r3(n * PESOS[w]), n, e: w in { kg: 1, kilo: 1, kilogramo: 1, k: 1 } ? "kg" : (w === "lb" ? "libra" : w === "g" || w === "gr" ? "gramo" : w), exacto: true };
  if (p.u === "L" && w in LIQ) return { q: r3(n * LIQ[w]), n, e: w in { l: 1, lt: 1, litro: 1 } ? "L" : w, exacto: true };
  if (p.u === "u" && w in UNID) return { q: r3(n * UNID[w]), n: n * UNID[w], e: "unidad", exacto: true };
  /* «dos botellas de agua», «ochenta vasos»: la medida es la misma cosa que se cuenta, no un empaque */
  if (p.u === "u" && !VARIOS.has(IGUAL[w] || w)) return { q: r3(n), n, e: "unidad", exacto: true };
  /* litro de algo que se pesa (o kilo de algo que se mide): agua ≈ 1; se acepta marcado como aproximado */
  if (p.u === "kg" && w in LIQ) return { q: r3(n * LIQ[w]), n, e: w === "l" ? "L" : w, aprox: true };
  if (p.u === "L" && w in PESOS) return { q: r3(n * PESOS[w]), n, e: w, aprox: true };
  if (p.u !== "u" && w in UNID && (p.e || []).length === 1) return { q: r3(n * UNID[w] * p.e[0][1]), n: n * UNID[w], e: p.e[0][0], exacto: true };
  return { desconocida: IGUAL[w] || w };
}

const U_TXT = { kg: "kg", L: "L", u: "u" };
/* 22,7 kg · 350 g · 1.200 unidades */
/* lo que se cuenta de uno en uno y tiene su propia palabra: «3 galones» de cloro, «2 rollos» de masking */
const suUno = p => p.u === "u" && !/s$/.test(norm(p.f || p.n || "").split(" ")[0]) ? ((p.e || []).find(e => e[1] === 1 && norm(e[0]) !== "unidad") || [])[0] || "" : "";
export function base(p, q) {
  const a = Math.abs(q), sg = q < -0.0005 ? "−" : "";
  if (p.u !== "u" && a > 0.0005 && a < 0.1) return sg + Math.round(a * 1000) + (p.u === "kg" ? " g" : " ml");
  return sg + num(a) + " " + (p.u === "u" ? (suUno(p) ? plural(suUno(p), a) : Math.abs(a - 1) < 1e-9 ? "unidad" : "unidades") : U_TXT[p.u]);
}
/* Lo mismo contado en empaques: «5 baldes», «1 caja y 3 unidades» (o "" si no hay un empaque que sirva) */
export function enEmpaques(p, q) {
  const a = Math.abs(q), sg = q < -0.0005 ? "−" : "";
  for (const e of [...(p.e || [])].sort((x, y) => y[1] - x[1])) {
    if (!(e[1] > 0) || a + 1e-6 < e[1] || (e[1] === 1 && p.u !== "u")) continue;   // «3 kg», no «3 fundas»
    const k = Math.floor(a / e[1] + 1e-6), resto = r3(a - k * e[1]);
    return sg + num(k, 0) + " " + plural(e[0], k) + (resto > 0.004 ? " + " + base(p, resto) : "");
  }
  return "";
}
/* Las dos medidas: «2 baldes (22,7 kg)» */
export function dosMedidas(p, q) { const a = enEmpaques(p, q), b = base(p, q); return a && a !== b ? a + " (" + b + ")" : b; }
/* Como se dijo: «2 baldes de frutilla» */
const MED_TXT = { kg: "kg", L: "litro", unidad: "" };
export function comoSeDijo(p, it) {
  const nom = p.f || p.n.toLowerCase();
  if (it.e && it.n != null && it.e !== "unidad") {
    const m = MED_TXT[it.e] != null ? MED_TXT[it.e] : it.e;
    return num(it.n, Number.isInteger(r3(it.n)) ? 0 : 2) + " " + (m === "kg" ? "kg" : plural(m, it.n)) + " de " + nom;
  }
  if (p.u === "u") return num(it.q, 0) + " " + (Math.abs(it.q) === 1 ? enSingular(nom) : enPlural(nom));
  return base(p, it.q) + " de " + nom;
}

/* ───────────── Búsqueda de productos ───────────── */
/* Como suena, no como se escribe: «Queila» y «Keyla», «Talia» y «Thalía» */
export const suenaA = x => norm(x).replace(/ /g, "").replace(/qu/g, "k").replace(/gu(?=[ei])/g, "g").replace(/c(?=[ei])/g, "s").replace(/ch/g, "x").replace(/c/g, "k").replace(/z/g, "s").replace(/v/g, "b").replace(/h/g, "").replace(/^j(?=u)/, "y").replace(/ll/g, "y").replace(/y(?![aeiou])/g, "i").replace(/(.)\1+/g, "$1");
let F0 = new Int32Array(64), F1 = new Int32Array(64), F2 = new Int32Array(64);
export function distancia(a, b, tope) {
  if (a === b) return 0; const n = a.length, m = b.length; if (Math.abs(n - m) > tope) return tope + 1;
  if (m + 1 > F0.length) { F0 = new Int32Array(m + 33); F1 = new Int32Array(m + 33); F2 = new Int32Array(m + 33); }
  let ant2 = F0, ant = F1, act = F2; for (let j = 0; j <= m; j++) ant[j] = j;
  for (let i = 1; i <= n; i++) {
    const x = a.charCodeAt(i - 1), x0 = i > 1 ? a.charCodeAt(i - 2) : -1; let min = act[0] = i;
    for (let j = 1; j <= m; j++) {
      const y = b.charCodeAt(j - 1); let v = ant[j - 1] + (x === y ? 0 : 1); if (ant[j] + 1 < v) v = ant[j] + 1; if (act[j - 1] + 1 < v) v = act[j - 1] + 1;
      if (i > 1 && j > 1 && x === b.charCodeAt(j - 2) && x0 === y && ant2[j - 2] + 1 < v) v = ant2[j - 2] + 1;
      act[j] = v; if (v < min) min = v;
    }
    if (min > tope) return tope + 1; const z = ant2; ant2 = ant; ant = act; act = z;
  }
  return ant[m];
}
/* «crema» y «krema», «boca» y «voca»: letras que suenan igual en Ecuador */
export const suena = recordando(w => w.replace(/v/g, "b").replace(/z|c(?=[ei])/g, "s").replace(/ll/g, "y").replace(/qu(?=[ei])/g, "k").replace(/c(?!h)/g, "k").replace(/h/g, "").replace(/g(?=[ei])/g, "j").replace(/x/g, "s").replace(/(.)\1/g, "$1"));
const VACIAS = new Set("de del la el los las un una para por con en y a al lo su sus mas".split(" "));

/* Las maneras de nombrar un producto y cómo suenan: cambian solo si le cambian el nombre */
const formasDicho = recordando(k => [...new Set(k.split("\n").map(x => tokens(x).filter(w => !VACIAS.has(w)).join(" ")).filter(Boolean))].map(f => [f, suena(f.replace(/ /g, ""))]), 4000, 2000);
export function indice(prods) {
  const filas = [];
  for (const p of prods) {
    if (p.act === false) continue;
    for (const [f, s] of formasDicho(p.n + "\n" + (p.f || "") + "\n" + (p.sin || []).join("\n"))) filas.push({ id: p.id, f, t: f.split(" "), s });
  }
  return filas;
}
/* { id, conf (0–1), empate: [ids] } */
/* «cremita» → «crema», «fresitas» → «fresa»: solo si la palabra completa existe en la lista */
const sinCarino = (w, voc) => { const m = w.match(/^(.{2,}?)(?:ec|c)?it([oa])$/); return !m || voc.has(w) ? w : [m[1] + m[2], m[1] + "e", m[1] + "o", m[1] + "a", m[1]].find(x => voc.has(x)) || w; };
export function buscarProducto(idx, texto) {
  const r = buscarTal(idx, texto); if (r && r.id) return r; if (!/it[oa]s?\b/i.test(norm(texto))) return r;
  const voc = new Set(idx.flatMap(x => x.t)), t2 = tokens(texto).map(w => sinCarino(w, voc)).join(" "); return t2 === tokens(texto).join(" ") ? r : buscarTal(idx, t2) || r;
}
/* «¿cuánto quedó?» no es queso: estas palabras no son un producto mal dicho */
const NO_ES_COSA = /^(?:qued[oae]n?|quis[oe]|pued[oae]n?|pesos?|cuest[ae]n?|cost[oóae]n?|vend[eaio]n?|compr[aeo]n?|mand[aeo]n?|cobr[aeo]n?|tant[ao]s?|cuant[ao]s?|nuev[oa]s?|debe[n]?|falt[aeo]n?)$/;
function buscarTal(idx, texto) {
  const t = tokens(texto).filter(w => !VACIAS.has(w)); if (!t.length) return null;
  const junto = t.join(" "), son = suena(t.join("")), pts = new Map();
  const poner = (id, v) => { if (v > (pts.get(id) || 0)) pts.set(id, v); };
  for (const r of idx) {
    if (r.f === junto) { poner(r.id, 1); continue; }
    if (r.s === son) { poner(r.id, 0.97); continue; }
    const comunes = r.t.filter(w => t.includes(w) || (w.length >= 5 && t.some(x => x.length >= 5 && !NO_ES_COSA.test(x) && distancia(x, w, 1) <= 1))).length;
    if (comunes) {
      if (comunes === r.t.length) poner(r.id, 0.72 + 0.2 * comunes / t.length);            // todo el nombre está en lo dicho («frutilla bien madura»)
      else if (comunes === t.length) poner(r.id, 0.6 + 0.2 * comunes / r.t.length);        // dijo solo una parte («impalpable»)
      else poner(r.id, 0.35 + 0.2 * comunes / Math.max(r.t.length, t.length));
    }
    const tope = son.length >= 9 ? 2 : son.length >= 5 ? 1 : 0;
    if (tope && !(t.length === 1 && NO_ES_COSA.test(t[0]))) { const d = distancia(son, r.s, tope); if (d <= tope) poner(r.id, 0.86 - 0.08 * d); }
  }
  const o = [...pts.entries()].sort((a, b) => b[1] - a[1]); if (!o.length || o[0][1] < 0.5) return o.length ? { id: null, conf: 0, empate: o.slice(0, 3).map(x => x[0]) } : null;
  const empate = o.filter(x => o[0][1] - x[1] < 0.04 && o[0][1] < 0.97).map(x => x[0]);
  return { id: o[0][0], conf: o[0][1], empate: empate.length > 1 ? empate : [] };
}

/* ───────────── Lugares ───────────── */
/* «la bodega», «producción», «el local de Guayllabamba», «el local 2» */
export function hablaLugar(l, locales) {
  if (l.tipo === "bodega") { const x = /^bodega$/i.test(l.n) ? "la bodega" : "la " + l.n.charAt(0).toLowerCase() + l.n.slice(1); return { art: x, a: "a " + x, de: "de " + x, en: "en " + x }; }
  if (l.tipo === "produccion") { const x = l.n.charAt(0).toLowerCase() + l.n.slice(1); return { art: x, a: "a " + x, de: "de " + x, en: "en " + x }; }
  const resto = l.n.replace(/^local\s*/i, "").trim();
  const x = (locales || 1) <= 1 || !resto ? "local" : /^\d+$/.test(resto) ? "local " + resto : "local de " + resto.replace(/^de /i, "");
  return { art: "el " + x, a: "al " + x, de: "del " + x, en: "en el " + x };
}
export function buscarLugar(lugares, texto) {
  const t = norm(texto); if (!t) return null;
  const limpio = t.replace(/^(a|al|en|de|del|desde|hacia|para)\s+/, "").replace(/^(la|el|los|las)\s+/, "");
  let mejor = null, pts = 0;
  for (const l of lugares) {
    const formas = [l.id, l.n, ...(l.sin || [])].map(norm).filter(Boolean);
    for (const f of formas) {
      let v = 0;
      if (f === limpio || f === t) v = 3; else if ((" " + limpio + " ").includes(" " + f + " ") && f.length > 1) v = 2 + f.length / 100; else if (limpio.length > 3 && (" " + f + " ").includes(" " + limpio + " ")) v = 1.5;
      if (v > pts) { pts = v; mejor = l; } else if (v === pts && v && mejor !== l) mejor = v === 1.5 ? null : mejor;
    }
  }
  if (mejor) return mejor.id;
  if (/^(local|tienda|heladeria|punto de venta)$/.test(limpio)) { const ls = lugares.filter(l => l.tipo === "local"); return ls.length === 1 ? ls[0].id : null; }
  if (/^(cocina|taller|planta)$/.test(limpio)) { const p = lugares.find(l => l.tipo === "produccion"); return p ? p.id : null; }
  return null;
}

/* ───────────── Números en letras (para que Rex diga EXACTAMENTE lo que quedó registrado) ───────────── */
const L1 = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
const L10 = { 3: "treinta", 4: "cuarenta", 5: "cincuenta", 6: "sesenta", 7: "setenta", 8: "ochenta", 9: "noventa" }, L100 = { 1: "ciento", 2: "doscientos", 3: "trescientos", 4: "cuatrocientos", 5: "quinientos", 6: "seiscientos", 7: "setecientos", 8: "ochocientos", 9: "novecientos" };
export function enLetras(n, fem) {
  n = Math.round(n); if (n >= 1000000) return num(n, 0);
  const menor = x => { if (x < 30) return L1[x]; if (x < 100) return L10[Math.floor(x / 10)] + (x % 10 ? " y " + L1[x % 10] : ""); if (x === 100) return "cien"; return L100[Math.floor(x / 100)] + (x % 100 ? " " + menor(x % 100) : ""); };
  let s = n < 1000 ? menor(n) : (Math.floor(n / 1000) === 1 ? "mil" : menor(Math.floor(n / 1000)).replace(/uno$/, "ún").replace("treinta y ún", "treinta y un") + " mil") + (n % 1000 ? " " + menor(n % 1000) : "");
  return fem ? s.replace(/cientos/g, "cientas").replace(/quinientos/g, "quinientas").replace(/uno$/, "una") : s;
}
const FEM = /^(cajas?|fundas?|funditas?|latas?|ollas?|bandejas?|pacas?|cubetas?|botellas?|tandas?|manos?|unidad|unidades|jabas?|gavetas?|tapas?|servilletas?|aguas?|onzas?|libras?|tarrinas?|bolsas?|entradas?|llegadas?|mermas?|preparaciones|diferencias?|horas?)$/i;
const UN = { kg: ["kilo", "kilos"], L: ["litro", "litros"], g: ["gramo", "gramos"], ml: ["mililitro", "mililitros"] };
/* «$1.663,50» → «mil seiscientos sesenta y tres dólares con cincuenta centavos» */
const dolares = t => t.replace(/([−-])?\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?!\d)/g, (x, neg, ent, dec) => {
  const n = +ent.replace(/\./g, ""), c = dec ? +(dec.length === 1 ? dec + "0" : dec) : 0, un = s => s.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un"), C = c ? un(enLetras(c)) + (c === 1 ? " centavo" : " centavos") : "", D = n >= 1e6 ? num(n, 0) + " de dólares" : un(enLetras(n)) + (n === 1 ? " dólar" : " dólares");
  return (neg ? "menos " : "") + (!n && c ? C : D + (C ? " con " + C : ""));
});
/* «2 baldes de frutilla» → «dos baldes de frutilla»; «5,5 kg» → «cinco kilos y medio»; «1 caja» → «una caja». Las horas y fechas no se tocan. */
/* después de un punto la cifra dicha empieza con mayúscula: «…a nombre de Ana. Una paca no estaba» */
export const hablado = t => enLetrasTodo(String(t || "").replace(/([.!?]\s+)(?=\$?\d)/g, "$1\u0001")).replace(/\u0001(.?)/g, (m, c) => c.toUpperCase());
function enLetrasTodo(t) {
  return dolares(String(t || "").replace(/\bunos (?=\$1(?:[,. ]|$))/g, "")).replace(/\b([1-9]\d*),(\d+) % (?=m[áa]s\b|menos\b)/g, (x, a, b) => Math.round(+(a + "." + b)) + " % ") /* al hablar, «nueve por ciento menos», no «ocho coma seis» */.replace(/(\d) %/g, "$1 por ciento").replace(/(\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)|(−|-)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(?:\s*(kg|L|g|ml)(?![a-záéíóúñ]))?(\s+([A-Za-zÁÉÍÓÚáéíóúñÑ]+))?/g, (todo, fecha, neg, ent, dec, u, resto, sig) => {
    if (fecha) return todo; const n = +ent.replace(/\./g, ""), d = dec ? +("0." + dec) : 0, v = n + d, m = neg ? "menos " : ""; resto = resto || "";
    if (u) { const [s, p] = UN[u]; if (!d) return m + (n === 1 ? "un " + s : enLetras(n) + " " + p) + resto; const f = d === 0.5 ? "medio" : d === 0.25 ? "cuarto" : ""; if (f && n === 0) return m + (f === "medio" ? "medio " + s : "un cuarto de " + s) + resto; if (f) return m + (n === 1 ? "un " + s : enLetras(n) + " " + p) + " y " + (f === "medio" ? "medio" : "un cuarto") + resto; if (u === "kg" || u === "L") { const x = Math.round(d * 1000), y = enLetras(x) + (u === "kg" ? " gramo" : " mililitro") + (x === 1 ? "" : "s"); return m + (n === 0 ? y : (n === 1 ? "un " + s : enLetras(n) + " " + p) + " y " + y) + resto; } return m + enLetras(n) + " coma " + (dec[0] === "0" ? "cero " + enLetras(+dec) : enLetras(+dec)) + " " + p + resto; }
    const fem = !!sig && FEM.test(sig), w = sig ? resto : ""; /* «veintisiete y medio por ciento» */ if (d === 0.5 && sig === "por") return m + (n ? enLetras(n) + " y medio" : "medio") + w; if (d === 0.5 && sig) return m + (n === 0 ? (fem ? "media" : "medio") + w.replace(/s$/, "") : n === 1 ? (fem ? "una" : "un") + w.replace(/s$/, "") + " y " + (fem ? "media" : "medio") : enLetras(n, fem) + w + " y " + (fem ? "media" : "medio")); if (d) return m + enLetras(n) + " coma " + (dec[0] === "0" ? "cero " + enLetras(+dec) : enLetras(+dec)) + resto;
    /* «del veintiuno al veintiséis», «uno con faltante»: después no viene la cosa que se cuenta */ const suelto = /^(?:al|del?|m[áa]s|menos|o|u|y|e|a|con|sin|en|por|para|que|ni|no|es|est[áa]|fue|cuadra|cuadran|entre|desde|hasta)$/.test(sig || "");
    return m + (v === 1 && sig ? (fem ? "una" : suelto ? "uno" : "un") : (sig && !fem && !suelto ? enLetras(n).replace(/veintiuno$/, "veintiún").replace(/uno$/, "un") : enLetras(n, fem))) + resto;
  });
}
/* Cantidades dichas con su medida: «doce baldes» → [12, "balde"]. Sirve para comprobar que Rex dijo lo mismo que quedó guardado. */
export function cantidadesDichas(t, medidas) {
  const w = norm(String(t).replace(/[.,;:!?¡¿](?=\s|$)/g, " punto ")).split(" "), out = [], esNum = x => /^\d/.test(x) || x in UNI || x in DEC || x in CEN || x === "mil" || x === "medio" || x === "media", CHICA = { gramo: "kilo", mililitro: "litro" };
  let antes = null; /* «un kilo y trescientos gramos» es una sola cantidad: 1,3 kilos */
  for (let i = 0; i < w.length; i++) {
    if (!esNum(w[i])) continue; let j = i, s = [], dec = ""; while (j < w.length && (esNum(w[j]) || (w[j] === "y" && esNum(w[j + 1] || "") && !/^(medio|media)$/.test(w[j + 1])))) s.push(w[j++]);
    let n = numero(s.join(" ")); if (n != null && w[j] === "coma" && esNum(w[j + 1] || "")) { /* «cero coma siete kilos» */ for (j++; j < w.length && esNum(w[j]); j++) dec += w[j] === "cero" ? "0" : numero(w[j]); n = parseFloat(n + "." + dec) || n; }
    let fin = j - 1, sig = singular(w[j] || "");
    if (n != null && medidas.has(sig)) {
      if (w[j + 1] === "y" && /^(medio|media)$/.test(w[j + 2] || "") && !medidas.has(singular(w[j + 3] || ""))) { n += 0.5; fin = j + 2; }
      if (CHICA[sig]) { n /= 1000; sig = CHICA[sig]; if (antes && antes.m === sig && antes.fin === i - 2 && w[i - 1] === "y" && n < 1) { antes.x[0] = r3(antes.x[0] + n); antes = null; i = Math.max(i, fin); continue; } }
      const x = [r3(n), sig]; out.push(x); antes = { x, m: sig, fin: j };
    }
    i = Math.max(i, fin);
  }
  return out;
}

/* ───────────── Respaldo: ¿lo que anotó un agente está de verdad en lo que dijo la persona? ───────────── */
/* «quince kilos y medio de frutilla» a veces se transcribe «15 kg en medio de frutilla» */
const yMedio = t => String(t).replace(/\b(kgs?|kilos?|litros?|l|libras?|lb|baldes?|cajas?|fundas?|canastos?|sacos?|latas?|frascos?|racimos?|cubetas?|paquetes?)(\.?) (?:en|e|hay|i|ya) (medi[oa])(?= de (?!la\b|el\b|los\b|las\b)|[\s.,;]*$)/gi, "$1$2 y $3");
const separado = t => norm(yMedio(t).replace(/½/g, " y medio ").replace(/¼/g, " y cuarto ").replace(/(\d)\s*[.,](?=\s|$)/g, "$1 ")).replace(/(\d)([a-z])/g, "$1 $2").split(" ").filter(Boolean);
/* Todos los números de un texto: «2 kg y medio» → 2, 2,5 y 0,5; «kilo y cuarto» → 1,25 */
export function numerosEn(texto) {
  const w = separado(texto), out = new Set(), esN = x => x != null && (/^\d+([.,/]\d+)*$/.test(x) || x in UNI || x in DEC || x in CEN || /^(mil|medio|media|cuarto|docenas?|par|pares)$/.test(x)), cola = i => { if (w[i] !== "y") return 0; if (/^(medio|media)$/.test(w[i + 1] || "")) return 0.5; if (w[i + 1] === "cuarto" || (w[i + 1] === "un" && w[i + 2] === "cuarto")) return 0.25; return w[i + 1] === "tres" && w[i + 2] === "cuartos" ? 0.75 : 0; };
  for (let i = 0; i < w.length; i++) {
    if (esN(w[i]) || w[i] === "tres") for (let j = i; j < Math.min(w.length, i + 6); j++) { if (!esN(w[j]) && !/^(y|de|cuartos)$/.test(w[j])) break; const n = numero(w.slice(i, j + 1).join(" ")); if (n == null) continue; out.add(r3(n)); if (i === j && /^\d{1,3}\.\d{3}$/.test(w[i])) out.add(r3(+w[i])); /* «1.200 kg» */ if (w[j + 1] && !esN(w[j + 1])) { const x = cola(j + 2); if (x) out.add(r3(n + x)); } }
    else if (!esN(w[i - 1])) { const x = cola(i + 1); if (x) out.add(1 + x); }
  }
  return out;
}
const canon = w => { w = sinDim(singular(w)); return w in PESOS ? "p" + PESOS[w] : w in LIQ ? "l" + LIQ[w] : w in UNID ? "u" : IGUAL[w] || w; };
export function medidaEn(texto, medida) {
  const m = singular(norm(medida || "").split(" ")[0] || ""); if (!m) return true; const c = canon(m); if (c === "u") return true;
  /* «para» no es una paca mal oída, ni «mando» una mano, ni «saca» un saco */
  return separado(texto).some(x => canon(x) === c || (m.length > 3 && x.length > 3 && !/^(para|cada|saca|sacas|sacan|mando|manda|mandan|pasa|pasan|paga|lava|lavan|bote|boto|botan)$/.test(x) && distancia(singular(x), m, 1) <= 1));
}
/* Qué cantidad y qué medida van con un producto en lo que dijo la persona. formas = maneras de nombrarlo (["frutilla", "fresa"…]).
   → [{ n, m, como }] · como: "medida" («2 baldes de fresa», «fresa, 1 kilo y medio») · "heredada" («3 cajas de leche y 2 de durazno») · "contado" («4 vasos», «agua 18») */
const N1 = "(?:\\d[\\d.,/]*|mil|medi[oa]|cuarto|docenas?|par|" + Object.keys(Object.assign({}, UNI, DEC, CEN)).filter(x => x !== "cero").join("|") + "|cero)", NN = `${N1}(?: (?:y )?${N1})*?`, COLA = "(?: y (?<c>medi[oa]|un cuarto|cuarto|tres cuartos))?", MEDIDAS = new Set([...Object.keys(PESOS), ...Object.keys(LIQ), "caja", "paquete", "paca", "saco", "bulto", "jaba", "gaveta", "canasto", "cubeta", "funda", "fundita", "tanda", "balde", "bandeja", "racimo", "mano", "lata", "olla", "frasco", "tarro", "rollo", "botella", "recipiente", "unidad"]);
const mas = c => !c ? 0 : /^medi/.test(c) ? 0.5 : /tres/.test(c) ? 0.75 : 0.25, partes = t => norm(yMedio(t).replace(/½/g, " y medio ").replace(/¼/g, " y cuarto ").replace(/[\n:]+/g, " , ").replace(/([.;!?¡¿]+)(?=\s|$)/g, " PUNTO ").replace(/,(?=\s|$)/g, " COMA ").replace(/(\d)\s*(?=[a-záéíóúñ])/gi, "$1 ")).split(" ").filter(Boolean).map(x => x === "punto" ? "." : x === "coma" ? "," : x);
export function dichos(texto, formas) {
  const fs = [...new Set(formas.map(f => tokens(f).filter(w => !VACIAS.has(w)).join(" ")).filter(Boolean))].sort((a, b) => b.length - a.length), voc = [...new Set(fs.flatMap(f => f.split(" ")))].filter(w => w.length >= 5), out = [];
  /* «ocho latas de leche condensada» no habla de «leche»: los nombres más largos de otros productos se tapan (formas.otras) */
  const tapa = [...new Set(formas.otras || [])].filter(g => !fs.includes(g) && fs.some(f => g.length > f.length && (" " + g + " ").includes(" " + f + " "))).sort((a, b) => b.length - a.length).map(g => new RegExp(" " + g.split(" ").map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(?: (?:de|en|la|el|con))* ") + "(?= )", "g"));
  const w = partes(texto).map(x => { if (x === "." || x === "," || x in UNI || x in DEC || x in CEN) return x; /* «tres» no es plural */ const y = singular(x), c = sinDim(y), k = c === "bote" ? "" : IGUAL[c] || c; /* «boté 5 guineos» es botar, no un frasco */ if (MEDIDAS.has(k) && !voc.includes(y)) return k; if (y.length >= 5 && !voc.includes(y)) { const v = voc.find(z => distancia(z, y, 1) <= 1); if (v) return v; const q = y.match(/^(.{2,}?)(?:ec|c)?it([oa])$/); if (q) { const u = fs.flatMap(f => f.split(" ")).find(z => z === q[1] + q[2] || z === q[1] + "e" || z === q[1] + "a" || z === q[1] + "o"); if (u) return u; } } return y; });
  const MD = "(?:" + [...MEDIDAS].sort((a, b) => b.length - a.length).join("|") + ")", oraciones = w.join(" ").split(" . "), pon = (n, m, como, crudo) => { if (n != null && isFinite(n)) out.push(Object.assign({ n: r3(n), m: m || "", como }, como === "medida" && !crudo && n === 1 ? { sup: true } : {})); /* sup: «la olla de chocolate», nadie dijo «una» */ if (/^\d{1,3}\.\d{3}$/.test(crudo || "")) out.push({ n: r3(+crudo), m: m || "", como }); }, sigue = (t, x, n, k) => { const b = t.slice(0, x.index); return new RegExp(`(?: |^)${N1}(?: y)?${n ? "" : "(?: de)?"}$`).test(b) || (k && /^(medi|un cuarto|cuarto|tres cuartos)/.test(n || "") && new RegExp(` (?:${[...MEDIDAS].join("|")}) y$`).test(b)); }; /* ¿el número empezó antes? */
  /* «cuatro vasos medium, cuatro baldes y medio de frutilla»: los vasos ya tienen su cantidad, dichos como «vasos medium» o solo como «medium»; los baldes son de lo que sigue */
  for (const o of oraciones) { const ya = new Set(); for (const f of fs) {
    const t = tapa.reduce((s, re) => s.replace(re, " otracosa"), " " + o + " "), P = "(?<p>" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, " (?:(?:de|en|con|para) )?(?:la |el )?") + ")", /* «leche en polvo» */ ART = "(?: la| el| los| las)?", VERBO = "(?: ,)?(?: (?:es|son|eran?|hay|queda|quedan|sobro|sobraron|tengo|van|,))*", fin = x => x.index + x[0].lastIndexOf(x.groups.p) + x.groups.p.length;
    const todo = (re, g) => { let x; const R = new RegExp(re, "g"); while ((x = R.exec(t))) { g(x, x.groups); R.lastIndex = x.index + 1; } };
    /* 2 kilos y medio (grandes) de fresa · 1 caja durazno · kilo y medio de crema · la olla de chocolate */
    todo(` (?:(?<n>${NN})(?: de)? )?(?<m>${MD})${COLA}(?: [a-z]+)? de${ART} ${P} | (?<n2>${NN}) (?<m2>${MD}) ${P.replace("?<p>", "?<p2>")} `, (x, g) => { if (g.p2) { x.groups.p = g.p2; g.p = g.p2; g.n = g.n2; g.m = g.m2; } if (sigue(t, x, g.n)) return; ya.add(fin(x)); pon((g.n ? numero(g.n) : 1) + mas(g.c), g.m, "medida", g.n); });
    /* 3 cajas de leche y 2 de durazno */
    todo(` (?<n>${NN}) de${ART} ${P} `, (x, g) => { if (sigue(t, x, g.n, 1)) return; ya.add(fin(x)); if (/docena|par/.test(g.n)) return pon(numero(g.n), "", "contado"); const antes = t.slice(0, x.index).match(new RegExp(`.* (${MD})(?= )`)); if (antes) pon(numero(g.n), antes[1], "heredada"); });
    /* 4 vasos big */
    todo(` (?<n>${NN}) ${P} `, (x, g) => { if (sigue(t, x, g.n, 1)) return; const a = t.slice(0, x.index).match(/([a-z]+)$/); if (a && MEDIDAS.has(a[1])) return; ya.add(fin(x)); pon(numero(g.n), "", "contado"); });
    /* fresa, 1 kilo y medio · la crema es kilo y cuarto · durazno 2 latas · agua 18. Si la cantidad ya venía antes del producto, lo que sigue es de otro. */
    const despues = x => x.index + 1 + x.groups.p.length;
    todo(` ${P}${VERBO} (?:(?<n>${NN}) )?(?<m>${MD})${COLA}(?! de )(?! y (?:medi[oa]|un cuarto|cuarto|tres cuartos) )(?= )`, (x, g) => { if (!ya.has(despues(x))) pon((g.n ? numero(g.n) : 1) + mas(g.c), g.m, "medida", g.n); });
    todo(` ${P}${VERBO} (?<n>${NN})(?= (?!${MD}|de ))`, (x, g) => { if (!ya.has(despues(x))) pon(numero(g.n), "", "contado"); });
  } }
  return out;
}
/* «hice 5 kilos», «mándame 2 paquetes de cada uno»: la medida que siempre acompaña a ese número en el mensaje ("" si no hay, o si va con varias) */
export function medidaDeNumero(texto, n) {
  const w = partes(texto).map(x => { if (x === "." || x === "," || x in UNI || x in DEC || x in CEN) return x; const c = sinDim(singular(x)), k = IGUAL[c] || c; return MEDIDAS.has(k) ? k : x; }), esN = x => x != null && (/^\d+([.,]\d+)*$/.test(x) || x in UNI || x in DEC || x in CEN || /^(mil|medio|media)$/.test(x)), pares = [];
  const cola = i => { if (w[i] !== "y") return 0; if (/^medi[oa]$/.test(w[i + 1] || "")) return 0.5; if (w[i + 1] === "cuarto" || (w[i + 1] === "un" && w[i + 2] === "cuarto")) return 0.25; return w[i + 1] === "tres" && w[i + 2] === "cuartos" ? 0.75 : 0; };
  for (let i = 0; i < w.length; i++) {
    if (esN(w[i])) { let j = i + 1; while (esN(w[j]) || (w[j] === "y" && esN(w[j + 1]) && !/^medi/.test(w[j + 1]))) j++; let v = numero(w.slice(i, j).join(" ")); if (v == null) { i = j - 1; continue; } let m = MEDIDAS.has(w[j]) ? w[j] : ""; if (m) v += cola(j + 1); else if (cola(j)) { v += cola(j); j += /^(un|tres)$/.test(w[j + 1]) ? 3 : 2; if (MEDIDAS.has(w[j])) m = w[j]; } pares.push([v, m]); i = j - 1; }
    else if (MEDIDAS.has(w[i]) && cola(i + 1)) pares.push([1 + cola(i + 1), w[i]]);
  }
  const si = pares.filter(x => Math.abs(x[0] - n) < 0.002); return si.length && si[0][1] && si.every(x => x[1] === si[0][1]) ? si[0][1] : "";
}
/* 700 gramos y 0,7 kilos son lo mismo */
export function mismaCantidad(n1, m1, n2, m2) {
  if (Math.abs(n1 - n2) < 0.002) return true; const u = m => sinDim(singular(norm(m || "").split(" ")[0] || "")), a = u(m1), b = u(m2);
  for (const T of [PESOS, LIQ]) if (a in T && b in T) return Math.abs(n1 * T[a] - n2 * T[b]) <= Math.max(0.002, 0.01 * Math.abs(n1 * T[a])); return false;
}
/* «la crema no vino», «no llegó la crema», «faltó la leche», «vino sin tapas» */
export function noLlego(texto, formas) {
  const fs = [...new Set(formas.map(f => tokens(f).filter(w => !VACIAS.has(w)).join(" ")).filter(Boolean))]; if (!fs.length) return false; const t = " " + partes(texto).map(x => x in UNI ? x : singular(x)).join(" ") + " ", V = "(?:vino|vinieron|vinieran|llego|llegaron|trajo|trajeron|mando|mandaron|estaba|estaban|aparecio)", A = "(?: la| el| los| las| lo)?";
  return fs.some(f => { const P = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, " (?:de )?"); return new RegExp(` ${P}(?: (?!pero|y|,|\\.)[a-z]+){0,2} no (?:me |nos )?${V} | no (?:me |nos )?${V}${A} ${P} | falt(?:o|aron|a|an)(?: la| el| los| las) ${P} | sin${A} ${P} `).test(t); });
}
/* «DESCARTABLES EL VALLE» → «Descartables El Valle» */
/* «a la señora de los vasos», en medio de la frase: el artículo con minúscula («La Favorita» se queda igual) */
export const enMedio = s => enTitulo(s).replace(/^(La|El|Los|Las|Un|Una|Mi|Su) (?=[a-zñáéíóú])/, m => m.toLowerCase());
export const enTitulo = s => { s = String(s || "").trim(); return s && s === s.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(s) ? s.toLowerCase().replace(/(^|[\s.&-])([a-záéíóúñ])/g, (x, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y|E)(?= )/g, x => x.toLowerCase()) : s; };

/* Lo que se cuela al hablar y no dice nada: «eh», «mmm», «o sea», «pues», y las palabras que el dictado repite («partir partir») */
export const aseo = t => String(t || "").replace(/\b(?:ke|qe)\b/g, "que").replace(/\b(?:m{2,}|e+h+m*|ehm+|o sea|digamos|como que|pues|no ?mas(?= |$)(?! (?:de|que))|please|verdad|verás|veras)\b/g, " ").replace(/\b(por favor|porfa(?:vor)?|gracias|de una)\s*$/g, " ").replace(/\s+/g, " ").trim().replace(/\b([a-z]{2,}(?: [a-z]{2,})?) \1\b/g, "$1");

/* ¿Ahí dice ese nombre? Va como palabra entera, o como el comienzo de una larga: «Ana» no está en «semana», «Manuel» sí en «Don Manuel» */
export function nombra(x, n) { const parte = z => norm(z || "").split(/[^a-z0-9]+/).filter(Boolean), T = parte(x), N0 = parte(n), N1 = N0.filter(w => !/^(?:don|dona|senora?|sr|sra|la|el|los|las|del?|al?)$/.test(w)), N = N1.length ? N1 : N0; return N.length > 0 && N.every(w => T.some(z => z === w || w.length > 3 && z.startsWith(w))); }
