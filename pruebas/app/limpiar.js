/* Rex · la frase en limpio, antes de entenderla. Quita el saludo, la muletilla, la palabra repetida y la despedida, y arregla la que llegó mal escrita
   cuando solo puede ser una («trasferensia», «paqeutes», «frutiya»). No toca cifras ni nombres. Lo que la persona dijo se guarda siempre como lo dijo. */
import { norm, singular, distancia, suena } from "./lenguaje.js"; import PAL from "./palabras.js";

/* ───────────── Palabras mal escritas ───────────── */
/* Las que no se tocan van ordenadas y sin repetir el comienzo que comparten: «casa», «casaca» → «0casa4ca» */
export const ENCOGE = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const estirar = s => { const r = []; let a = ""; for (const m of String(s).matchAll(/([0-9A-Z])([a-z]*)/g)) r.push(a = a.slice(0, ENCOGE.indexOf(m[1])) + m[2]); return r; };
/* { voc: "palabras que conoce, de la que más sale a la que menos", otras: "palabras de verdad que se parecen y no se cambian" } → función que devuelve la palabra bien escrita, o la misma */
export function corrector({ voc = "", otras = "" }) {
  const V = voc.split(" ").filter(Boolean), rango = new Map(), son = new Map(), borra = new Map(), largas = new Map(), O = new Set(estirar(otras));
  V.forEach((w, i) => { const x = norm(w); if (rango.has(x)) return; rango.set(x, { i, w }); const s = suena(x); if (!son.has(s)) son.set(s, x); const mete = (m, y) => { for (let k = 0; k < y.length; k++) { const d = y.slice(0, k) + y.slice(k + 1), v = m.get(d); if (!v) m.set(d, [x]); else if (!v.includes(x)) v.push(x); } }; if (x.length > 4) mete(borra, x); /* en las largas caben dos errores si suena casi igual: «trasferensia» */ if (x.length > 7) mete(largas, s); });
  const f = (w, sabe) => {
    const x = norm(w); if (x.length < 4 || !/^[a-z]+$/.test(x)) return w; if (rango.has(x)) return w; if (O.has(x) || rango.has(singular(x)) || sabe && sabe(x)) return w;
    const da = y => rango.get(y).w, s = son.get(suena(x)); if (s && Math.abs(s.length - x.length) < 3) return da(s); if (x.length < 5) return w;
    const c = new Set(borra.get(x) || []); for (let k = 0; k < x.length; k++) { const d = x.slice(0, k) + x.slice(k + 1); if (d.length > 4 && rango.has(d)) c.add(d); (borra.get(d) || []).forEach(y => c.add(y)); }
    let v = [...c].filter(y => distancia(x, y, 1) <= 1); if (!v.length && x.length > 7) { const z = suena(x), l = new Set(largas.get(z) || []); for (let k = 0; k < z.length; k++) { const d = z.slice(0, k) + z.slice(k + 1), y = son.get(d); if (y && y.length > 7) l.add(y); (largas.get(d) || []).forEach(q => l.add(q)); } v = [...l].filter(y => distancia(z, suena(y), 1) <= 1); }
    if (!v.length) return w; v.sort((a, b) => (b[0] === x[0]) - (a[0] === x[0]) || (b.length >= x.length) - (a.length >= x.length) || rango.get(a).i - rango.get(b).i);
    /* si puede ser más de una, solo cuando la primera se usa mucho más */
    const [a, b] = v; return !b || a[0] === x[0] && b[0] !== x[0] || a.length > x.length && b.length < x.length || singular(a) === singular(b) || rango.get(b).i > 3 * rango.get(a).i + 60 ? da(a) : w;
  };
  f.conoce = w => rango.has(norm(w)) || rango.has(singular(norm(w))); f.forma = w => { const r = rango.get(norm(w)); return r ? r.w : ""; }; return f;
}
let C = null; export const bienEscrita = () => C || (C = corrector(PAL));
const DEPENDE = /^(?:como|cuant[oa]s?|donde|cuando|quien(?:es)?|cual(?:es)?|porque|solo|hacia|sabia|seria|publico|practica|medico|numero|ultimo|termino|continuo|animo|calculo|deposito|transito|credito|debito|liquido|vario|secretaria|contabilidad)$/;
const TRATO = /^(?:don|dona|senor|senora|senorita|sr|sra|ing|ingeniero|doctora?|dr|tio|tia|maestro|vecin[oa]|llama|soy)$/;
/* como se escribe en WhatsApp */
const CORTAS = { q: "que", qe: "que", ke: "que", xq: "porque", pq: "porque", porq: "porque", xfa: "por favor", xfavor: "por favor", porfis: "por favor", tmb: "también", tb: "también", tbn: "también", pa: "para", dl: "del", ps: "pues", usd: "dólares", dls: "dólares", dol: "dólares", transf: "transferencia", transfe: "transferencia", trans: "transferencia", hoi: "hoy", boy: "voy", haora: "ahora", aora: "ahora", asta: "hasta", ases: "haces", aser: "hacer", valde: "balde", valdes: "baldes", baso: "vaso", basos: "vasos", cosina: "cocina", asucar: "azúcar", vodega: "bodega", caxa: "caja" };
/* sabe(palabra): si ya se conoce ese nombre. sabe.parecida(palabra): cómo se escribe el nombre de proveedor que se le parece («Inprenta» → «Imprenta»), o "" */
export function corregirPalabras(txt, sabe) {
  const f = bienEscrita(), t = String(txt), mayus = /\p{Ll}/u.test(t), otro = sabe && sabe.parecida; let antes = "";
  return t.replace(/\p{L}+/gu, (w, i) => {
    const a = antes, x = norm(w); antes = x; const pega = /\d/.test(t[i - 1] || "") || /\d/.test(t[i + w.length] || ""); if (x in CORTAS && !(w.length < 4 && pega)) return CORTAS[x]; if (x === "x" && !pega && !/\d\s*$/.test(t.slice(0, i))) return "por"; if (x === "d" && !pega && /^\s+\p{L}/u.test(t.slice(i + 1))) return "de"; if (x === "ay" && /^\s+(?:\d|que\b|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)/i.test(t.slice(i + 2))) return "hay"; if (x === "hay" && /^\s+(?:te|le|les|van?|vienen?|esta|están?)\b/i.test(t.slice(i + 3))) return /^H/.test(w) ? "Ahí" : "ahí"; if (w.length < 4) return w;
    if (otro && w.length > 4 && !(sabe(x)) && !f.conoce(w)) { const n = otro(x); if (n) { antes = norm(n); return n; } }
    /* un nombre propio en medio de la frase no se toca */
    if (mayus && i > 0 && /^\p{Lu}/u.test(w) && !/[.?!¿¡]\s*$/.test(t.slice(0, i)) || TRATO.test(a)) return w;
    const r = f(w, sabe); if (norm(r) === x) { /* «platano» → «plátano»: solo si la tilde no cambia el tiempo de un verbo («pague», «pagué») */ const z = w === w.toLowerCase() && !/[áéíóúñü]/.test(w) && !DEPENDE.test(x) ? f.forma(w) : ""; return z && z !== w && !/[áéíóú]$/.test(z) ? z : w; }
    antes = norm(r); return w.length > 1 && w === w.toUpperCase() ? r.toUpperCase() : /^\p{Lu}/u.test(w) ? r.charAt(0).toUpperCase() + r.slice(1) : r;
  });
}

/* ───────────── Lo que se cuela al hablar ───────────── */
const P = "[\\s,.:;!…]+", REX = "rex(?:ito)?(?:\\s+(?:amigo|querido))?";
/* Al comienzo: el saludo, y lo que se dice antes de decir algo. «ya», «mira» o «listo» dicen algo por sí solas: se quitan solo con su coma */
const SOLA = `(?:oye|oiga|ey|hey|hola|${REX}|buen[oa]s?\\s+(?:d[ií]as|tardes|noches)|buenas|eh+|em+|ehm+|mmm+|(?:te|le)\\s+cuento(?:\\s+que)?|para\\s+que\\s+(?:quede|queda)\\s+(?:anotad[oa]|registrad[oa]|claro)|para\\s+que\\s+(?:lo|me)\\s+anotes|antes\\s+(?:de\\s+)?que\\s+(?:se\\s+)?me\\s+olvid[ea]|para\\s+que\\s+no\\s+se\\s+me\\s+olvide|una\\s+cosita|ver[aá]s|escucha(?:me)?|a\\s+ver|por\\s+favor|porfa(?:vor)?|disculpa(?:me)?|disculpe(?:me)?|amigo)`, COMA = "(?:ve|vea|mira|mire|ya|bueno|listo|qu[eé]\\s+tal|este|pues|entonces|una\\s+(?:cosa|pregunta|consulta)|otra\\s+cosa)";
const INICIO = new RegExp(`^[\\s,.¡!…]*(?:${SOLA}${P}|${COMA}(?:\\s*[,.:;!…]+\\s*|\\s+(?=(?:${COMA}\\s+)*${SOLA}${P})))+`, "i"), SIGUE = /^(?:¿\s*)?(?:eran?\b|fue(?:ron)?\b|son\b|es\b|me equivoqu|quise decir|corr[ei]|c[oó]mo (?:est[aá]s?|te va|le va|vas|andas|amaneci|te fue)|qu[eé] (?:tal|hay\b|m[aá]s\b|haces|cuentas)|todo bien|soy\b|habla\b|aqu[ií]\b|le saluda|te habla|a todos|rex\b|gracias\b)/i;
/* Al final: «gracias», «¿ya?», «eso nomás» */
const FINAL = new RegExp(`(?:[\\s,.;]+(?:(?:muchas\\s+)?gracias|eso\\s+no\\s?m[aá]s|eso\\s+es\\s+todo|eso\\s+ser[ií]a(?:\\s+todo)?|y\\s+ya|no\\s+te\\s+olvides|por\\s+fa(?:vor|vorcito)?|porfa(?:vor|vorcito)?|me\\s+copias|rex(?:ito)?)|[\\s,.;]*¿\\s*(?:ya|listo|ok|okey|vale|s[ií]|no|me\\s+copias|me\\s+copiaste|me\\s+entiendes|me\\s+entendiste|estamos|de\\s+acuerdo|cierto|verdad|est[aá]\\s+bien)\\s*\\?+|,\\s*(?:ya|listo|ok|okey|vale|no\\?))+[\\s.,!]*$`, "i");
/* En medio: «eh», «o sea», «digamos» no dicen nada nunca; «este» y «a ver», según lo que sigue */
const TRASEL = /((?:^|[\s,])(?:el|la|los|las|un|una|mi|su))\s+este(?=\s)[ ,.…]*/gi, NADA = /(^|[^\p{L}\d])(?:e+h+m*|e?m{2,}|o sea|osea|digamos|pues|ver[aá]s|este(?=\s*(?:,|\.{2,}|…)|\s+(?:del?|las?|los|el|al?|en|por|para|con|que|una?|uno|y|mis?|sus?|tus?|nuestr[oa]s?|guardad[oa]|es[ea]|eso|hay|no\s+(?:se|me|te|le|lo|la)|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|quince|veinte|treinta|cien|\d)(?:$|[\s,.\d])|\s+(?!(?:dia|d[ií]a|mapa|problema|tema|sistema|programa|clima|planeta)\b)(?:efectivo|[a-zñáéíóú]{2,}(?:a|ci[oó]n))(?:$|[\s,.;:?!])|\s+(?!(?:lunes|martes|mi[eé]rcoles|jueves|viernes|menos|entonces|antes|despu[eé]s)\b)[a-zñáéíóú]{4,}s(?:$|[\s,.;:?!]))|como que)(?=$|[^\p{L}\d])[ ,.…]*/giu, AVER = /(^|[\s,])a ver(?=$|[\s,.…])[ ,.…]*/gi, COMOES = /([\s,]+)c[oó]mo (?:es|se llama)(?=[\s,])[ ,]*/gi, PREGUNTA = /\b(?:dime|digame|saber|sabes|se|explica[a-z]*|cuenta[a-z]*|ver|mira|y|entiendo|recuerdas?|decir[a-z]*|pregunta[a-z]*|averigua|revisa|recuerdo|asi)$/;
const NUMS = /^(?:\d+(?:[.,:]\d+)*|una?|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci[a-z]+|veint[a-z]+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|[a-z]+cient[oa]s|quinient[oa]s|mil)$/, NUMERADO = /^(?:local|sucursal|tienda|mesa|numero|nro|factura|recibo|cuota|cheque|nota)$/;
/* «de de», «la bodega la bodega», «dos, dos baldes»: lo que se dijo dos veces cuenta una. «cinco cinco» se queda: puede ser 5,05 */
function sinEco(t) {
  const T = t.match(/[\p{L}\d]+(?:[.,:]\d+)*|[^\p{L}\d]+/gu) || [], W = i => norm(T[i] || ""), es = i => i < T.length && /[\p{L}\d]/u.test(T[i][0]), sep = i => i < T.length && /^\s*,?\s+[¿¡]?$/.test(T[i]);
  for (let i = es(0) ? 0 : 1; i < T.length; i += 2) for (const n of [2, 1]) { const k = 2 * n; if (!es(i + k) || !es(i + k + (n - 1) * 2)) continue; let ig = true; for (let j = 0; j < n && ig; j++) ig = W(i + 2 * j) === W(i + k + 2 * j) && sep(i + 2 * j + 1); if (!ig || !W(i)) continue; const a = W(i); if (n === 1 && (NUMS.test(a) && (NUMERADO.test(W(i - 2))) || NUMS.test(a) && !(/,/.test(T[i + 1]) && es(i + 4) && !/^(?:y|o|con|a)$/.test(W(i + 4)) && !NUMS.test(W(i + 4)) && /^\s+$/.test(T[i + 3])) || /^(?:no|si|ja)$/.test(a))) continue; if (n === 2 && (NUMS.test(a) || NUMS.test(W(i + 2)))) continue; T.splice(i, k); i -= 2; break; } return T.join("");
}
const palabrasDe = t => (norm(t).match(/[a-z0-9]+/g) || []).length;
/* sabe(palabra): los nombres, proveedores y productos que ya se conocen */
export function enLimpio(txt, { sabe, palabras = true } = {}) { let t = String(txt || "").trim(); for (let v = 0; v < 3; v++) { const a = pasada(t, sabe, palabras && !v); if (a === t) break; t = a; } return t; }
function pasada(o, sabe, palabras) {
  if (palabrasDe(o) < 2) return palabras ? corregirPalabras(o, sabe) : o; let t = palabras ? corregirPalabras(o, sabe) : o;
  /* «a este Ana», «Lácteos El este Prado» */
  if (sabe && sabe.nombre) t = t.replace(/(^|[\s,])este\s+(?=(\p{L}{3,}))/giu, (m, a, w) => sabe.nombre(norm(w)) ? a : m);
  const inicio = () => { const m = t.match(INICIO); if (m) { const r = t.slice(m[0].length); if (palabrasDe(r) > 1 && !SIGUE.test(r)) t = r; } };
  t = t.replace(TRASEL, "$1 ").replace(NADA, "$1").replace(NADA, "$1"); inicio(); for (let v = 0; v < 2; v++) t = t.replace(AVER, (m, a, i) => /\b(?:vamos|voy|ir|va|quiero|puedo|pasa|ven|vengo|fui|fuimos|haber)$/i.test(t.slice(0, i).trim()) ? m : a);
  /* «cómo es» entre comas, o después de un número o de «de», es una muletilla hasta en una pregunta */
  t = t.replace(/((?:\d|\b(?:de|del|a|al|la|el|los|las|con|en|por|m[aá]s|menos|y|cuenta|cu[aá]nt[oa]s?)))[\s,]+c[oó]mo es\s*,\s*/gi, "$1 ").replace(/\b(cu[aá]nt[oa]s?\s+(?:es|son|da|dan|sale))[\s,]+c[oó]mo es[\s,]+(?=\d|el |la )/gi, "$1 ").replace(/(^|[\s,])c[oó]mo es\s*,\s*(?=(?:anul|borr|elimin|quit|corrig|cambi|anot|registr|apunt|pon|pag|gast|compr|vend|le di|mand|cerr|cierr|abr)[a-záéíóú]*\b)/gi, "$1");
  if (!/[?¿]/.test(t)) for (let v = 0; v < 2; v++) t = t.replace(COMOES, (m, a, i) => i < 3 || PREGUNTA.test(norm(t.slice(0, i))) ? m : " ").replace(/^c[oó]mo es(?:\s*,\s*|\s+(?=(?:anot|registr|apunt|pon|pag|gast|compr|vend|le di|lleg|mand|elimin|borr|anul|quit|corrig|cambi|cerr|cierr|abr|eso |fue |eran |\d|.*\d|.*\b(?:d[oó]lar|centavos|gast|pagu|pagam|compr|anot|registr|dimos|cobr|deposit|saqu|retir|debemos))))/i, ""); inicio();
  { const m = t.match(FINAL); if (m) { const r = t.slice(0, t.length - m[0].length); if (palabrasDe(r) > 1 && !/^(?:no|s[ií]|listo|ya|ok|okey|bueno|muchas|perfecto|dale)\b/i.test(norm(r)) || palabrasDe(r) > 3) t = r + (/^\s*¿/.test(r) && !/\?/.test(r) ? "?" : ""); } }
  t = t.replace(/((?:transferencia|efectivo|caja|guardado|tarjeta|cooperativa|gastos|ventas|d[oó]lares|centavos|\d))\s+(?:ya|listo|ok)[.!]*$/i, "$1").replace(/(\d)\s*(?:por|x)\s*(?:100|ciento)(?=\s+(?:de|del|m[aá]s|menos)\b)/gi, "$1 por ciento");
  t = sinEco(t).replace(/\s+([,.;:?!])/g, "$1").replace(/([,;:])(?:\s*[,;:])+/g, "$1").replace(/\s+/g, " ").replace(/^[\s,.;:]+/, "").trim(); return t || o;
}
