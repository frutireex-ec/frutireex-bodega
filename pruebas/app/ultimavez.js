/* Rex contabilidad · preguntas por un registro, no por un total: «¿ya pagamos la luz?», «¿cuándo le pagamos a Huerta?», «¿con qué se pagó el arriendo?», «¿a quién le compramos los vasos?».
   Aquí se reconoce qué preguntan y de qué; la respuesta la arma cuentas.js con lo que está anotado. */
import { norm } from "./lenguaje.js"; import { cosaDe } from "./derato.js";

const VERBO = "(?:pag(?:ue|amos|o|aron|ad[oa]s?|aste)|compr(?:e|amos|o|aron|ad[oa]s?|aste)|cancel(?:e|amos|o|aron|ad[oa]s?)|abon(?:e|amos|o|aron)|(?:di|dimos|dio|dieron|dado)|gast(?:e|amos|o|aron)|deposit(?:e|amos|o|aron)|traj(?:o|eron|imos)|cost(?:o|aron)|hic(?:e|imos)|hizo|hicieron)", SE = "(?:(?:se|le|les|nos|me|lo|la|los|las|ya|hemos|ha|han|he|habia|habiamos|fue|fueron|ultimamente) )*";
const FORMAS = [
  /* «¿cuándo fue la última vez que compramos vasos?», «¿qué día pagamos el arriendo?», «¿hace cuánto no compramos cloro?» */
  ["cuando", new RegExp(`^(?:cuando|que dia|en que fecha|que fecha|(?:hace|desde hace) cuanto(?: tiempo)?|desde cuando)(?: (?:fue|es))?(?: la ultima vez)?(?: que)?(?: no)? ${SE}${VERBO}\\b(.*)$`)],
  ["cuando", new RegExp(`^(?:cual (?:fue|es) )?la ultima vez que ${SE}${VERBO}\\b(.*)$`)],
  ["cuando", /^(?:cuando|que dia) (?:fue|es|se hizo) (?:el |la )?(?:ultim[oa] )?(?:pago|compra|abono) (?:de|del|a|al)\b(.*)$/],
  ["con_que", new RegExp(`^(?:con que|de donde|de que (?:cuenta|plata|dinero)|como) ${SE}${VERBO}\\b(.*)$`)],
  ["a_quien", new RegExp(`^(?:a|con) (?:quien|que proveedor|cual proveedor) ${SE}(?:compr|pag)[a-z]*\\b(.*)$`)],
  ["quien", new RegExp(`^quien(?:es)? ${SE}${VERBO}\\b(.*)$`)], ["quien", /^quien (?:anoto|registro) (?:el |la )?(?:pago|gasto|compra)?\s*(?:de|del)?\b(.*)$/],
  ["cuanto", /^(?:en |de |a )?cuanto (?:quedo|quedaron|queda|estaba|habiamos puesto|anote|anotamos|anotaste) (?:lo de(?:l| la| los| las)? |(?=(?:el|la|los|las) ))(?!.*\b(?:caja|banco|efectivo|cooperativa|ganancia|utilidad|venta|ventas|plata|dinero|resultado)\b)(.*)$/],
  ["cuanto", /^(?:cuanto|en cuanto|de cuanto|a cuanto) (?:fue|costo|salio|es) (?:el|la) ultim[oa] (?:pago|compra|factura|planilla|recibo|cuenta|gasto|vez)(?: que (?:pagamos|compramos|pague|compre))?\b(.*)$/],
  ["cuanto", new RegExp(`^(?:a |en )?cuanto ${SE}${VERBO} (?:por |de |en )?(.*?) ?la ultima vez\\b(.*)$`)], ["cuanto", new RegExp(`^la ultima vez cuanto ${SE}${VERBO}\\b(.*)$`)]
];
/* «¿ya pagamos la luz?»: solo si de verdad pregunta. «Ya pagamos la luz» cuenta algo */
const YA = [new RegExp(`^(?:y )?(?:ya |todavia no |aun no )?${SE}${VERBO}\\b(.*)$`), /^(?:y )?(?:ya )?(?:esta|quedo|estan|quedaron) (?:pagad[oa]s?|cancelad[oa]s?)\b(.*)$/, /^(?:y )?(?:el|la|los|las) (.*?) (?:ya )?(?:esta|estan|quedo|se pago|se pagaron|se cancelo)(?: ya)? ?(?:pagad[oa]s?|cancelad[oa]s?)?(?: ya)?$/];
const CUANDO = /\b(?:hoy|ayer|anteayer|antier|(?:en )?(?:esta|la) semana(?: pasada)?|(?:en )?(?:este|el) mes(?: pasado)?|(?:en )?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)|(?:el )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?: pasado)?|esta quincena)\b/;
const CORTA = /\b(?:la ultima vez|ultimamente|por ultima vez|por favor|porfa|porfis|please|rex|ya|nomas|nada mas|no mas|tu sabes|sabes|en total)\b/g, OTRA = /\b(?:mas (?:barat|economic|comod)[oa]s?|mejor precio|(?:mas|menos|mejor|peor|igual) .*\bque\b|o (?:aguanta|aguantamos|espero|esperamos|mejor|todavia)|(?:el |los )?cierres?|(?:la )?caja (?:de |del |ayer|hoy|este|esta|el )|hay que|toca|debemos|debo|vence|va a|vamos a|conviene|deberia|por que|mas que|menos que|promedio|total|si |ingredientes)\b|^(?:y )?(?:ya )?(?:(?:se|nos|me|hemos) )?(?:gast|vend|compr|pag)[a-z]* (?:mucho |un poco |algo )?(?:mas|menos|igual|demasiado|mucho|poco|de mas|de menos)\b|\b(?:que no (?:sea|fue|es|era)|aunque|cada (?:dia|semana|mes)|(?:hizo|hicieron) (?:bajar|subir|vender|que)|(?:bajar|subir|vender|bajaron|subieron) (?:las? |los? )?(?:ventas?|gastos?|precios?))\b/;

/* → { dato, cosa, periodo } o null */
export function preguntaUltima(txt, { pregunta = /[¿?]/.test(txt) } = {}) {
  let t = norm(txt).replace(/[¿?.,;:!¡"«»]+/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?:oye|rex|rexito|ya|bueno|a ver|dime|sabes|y|por favor|porfa|una pregunta|oiga|disculpa|me dices|me puedes decir|quiero saber) )+(?=\S)/, m => /\bya $/.test(m) ? "ya " : ""); if (!t || t.split(" ").length > 16 || OTRA.test(t) || /\d/.test(t)) return null;
  /* «¿en noviembre pagamos el internet?» */ { const m = t.match(new RegExp(`^(${CUANDO.source.replace(/^\\\\b|\\\\b$/g, "")}) (?=\\S)(.*)$`)); if (m && m[2] && !/^(?:cuant|que )/.test(m[2])) t = `${m[2]} ${m[1]}`; }
  let dato = "", r = ""; for (const [d, re] of FORMAS) { const m = t.match(re); if (m) { dato = d; r = m.slice(1).filter(Boolean).join(" "); break; } }
  /* «¿compro leche hoy?» pregunta si comprar, no si ya se compró */ if (/^(?:y )?compro\b/.test(t) && !/\bcompr[oó]\b/i.test(String(txt).replace(/\bcompro\b/gi, ""))) return null;
  if (!dato && pregunta && !/^(?:cuant|que |cual|como |donde|quien|por que|a cuanto|cuando|en que)/.test(t)) for (const re of YA) { const m = t.match(re); if (m) { dato = "ya"; r = m[1] || ""; break; } }
  if (!dato) return null; const per = (r.match(CUANDO) || [])[0] || ""; r = r.replace(CUANDO, " ").replace(CORTA, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?:a|al|de|del|por|en|para|con) )?(?:(?:el|la|los|las|lo|un|una|unos|unas) )?(?:(?:pago|compra|planilla|recibo|factura) (?:de|del) (?:(?:la|el|los|las) )?)?/, "").replace(/^(?:del?|a) /, "").replace(/\b(?:ultim[oa]s?|esta|este) /g, "").replace(/^(?:(?:paquete|caja|balde|funda|saco|lata|kilo|litro|galon|frasco|canasto|paca|cubeta|racimo|rollo|botella)s? de )/, "").trim();
  /* el nombre, como lo dijeron: «Lucía», no «lucia» */ const L = new Map(String(txt).split(/[^\p{L}\d]+/u).filter(Boolean).map(w => [norm(w), w])), dicho = r.split(" ").map(w => L.get(w) || w).join(" "), aQuien = /\b(?:le|les)\b.*\ba(?:l)? /.test(t) && /^(?:cuando|con_que|ya|cuanto|quien)$/.test(dato);
  return { dato, dicho, aQuien, cosa: cosaDe(r).length && cosaDe(r).length < 5 ? r : "", periodo: per.replace(/^en /, ""), compra: /\b(?:compr|traj)/.test(t) };
}
