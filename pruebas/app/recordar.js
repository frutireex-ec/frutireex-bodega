/* Rex · pedir un recordatorio, de cualquier manera: «el lunes recuérdame pagar la luz», «ponme un recordatorio para el martes de pedir los vasos»,
   «hay que ir al banco mañana, no me dejes olvidar». Devuelve la misma idea en un solo orden («Recuérdame pagar la luz el lunes») para que la memoria
   le saque la fecha. Y «recuérdame cuánto le pagamos a Ana» no es un recordatorio: devuelve la pregunta. */
import { norm } from "./lenguaje.js";
const DIA = "(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)", MES = "(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)",
  TIEMPO = `(?:(?:el |la |este |esta )?(?:pr[oó]xim[oa] |siguiente )?${DIA}(?: que viene| pr[oó]ximo| siguiente)?|pasado ma[nñ]ana|ma[nñ]ana|hoy(?: mismo| d[ií]a)?|(?:el )?(?:d[ií]a )?\\d{1,2}(?: de ${MES})?|(?:en|dentro de) (?:un|una|dos|tres|cuatro|cinco|seis|siete|ocho|diez|quince|\\d+) (?:d[ií]as?|semanas?|mes(?:es)?)|(?:en )?la (?:pr[oó]xima |otra )?semana(?: que viene| entrante)?|(?:a |en )?fin(?:es)? de(?:l)? mes)(?: (?:en|por) la (?:ma[nñ]ana|tarde|noche)| temprano)?`,
  DEBER = "(?:tengo que|tenemos que|hay que|me toca|nos toca|toca|debo|debemos)", R = (s, f = "i") => new RegExp(s, f);
/* las maneras de pedirlo: lo que va antes, y lo que sigue */
const PIDE = R(`^(|.*?[\\s,;:¿¡])(?:(?:me |nos )?(?:puedes|podr[ií]as) )?(?:(?:re|a)cu[eé]rd[ae](?:me|nos)|rec[oó]rd[aá](?:me|nos)|recordarme|recordarnos|(?:hazme|h[aá]game|hacerme|haceme) (?:acuerdo|acordar)|no (?:me|nos) dejes? (?:olvidar(?:me|nos)?|que (?:se )?(?:me |nos )?(?:olvide|olvidemos))|(?:que )?no se (?:me|nos) (?:vaya a olvidar|olvide)|(?:me|nos) (?:recuerd[ae]s|(?:haces|hagas) (?:acuerdo|acordar)|(?:puedes|podr[ií]as) (?:recordar|hacer (?:acuerdo|acordar))))(?:$|[\\s,:.;?!]+)(.*)$`),
  NOTA = R(`^(|.*?[\\s,;:¿¡])(?:(?:pon|haz|crea|an[oó]ta|ap[uú]nta|ag[eé]nda|progr[aá]ma|d[eé]ja|quiero|necesito)(?:me|nos)?\\s+(?:un |una |el |la |otro |otra )?recordatorio|(?:pon|haz|crea|progr[aá]ma|activa|quiero|necesito)(?:me|nos)?\\s+(?:una |la |otra )?alarma(?!\\s+del?\\s+(?:local|la\\s|negocio|\\d))|(?:pon|haz|crea|d[eé]ja)(?:me|nos)\\s+(?:un |otro )?aviso|(?:ag[eé]nda|progr[aá]ma)(?:me|nos)?)(?:$|[\\s,:.]+)(.*)$`),
  AVISA = R(`^(|.*?[\\s,;:¿¡])(?:av[ií]s[ae](?:me|nos)|(?:me|nos) avises|(?:an[oó]ta|ap[uú]nta)(?:me)?|ten(?:me)? presente|gr[aá]bate)\\s+(?:(?:que |para )?(${TIEMPO})\\s+)?(?:que |para que |de que )?(?:(${TIEMPO})\\s+)?${DEBER}\\s+(.*)$`),
  CONFECHA = R(`^(?:(?:para|de) )?(${TIEMPO})(?:\\s*[:,.]\\s*|\\s+(?:de|que|para)\\s+(?:que\\s+)?|\\s+(?=${DEBER})|$)(.*)$`),
  PREGUNTA = /^(?:(?:a|de|con|por|para|en|desde|hasta) )?(?:qué|qu[eé] (?:d[ií]a|fecha|hora|pagos|deudas|hab[ií]a)|cu[aá]nt|cu[aá]l|qui[eé]n|d[oó]nde|cuándo|cuando (?!.*\b(?:llegue|venga|abr[ao]|cierr[eao]|entre|salga|termine|vuelva|pase|sea|est[eé]|haya|tenga|vaya)[a-z]*\b))|^(?:(?:el|los|la|las) )?(?:precios?|ventas?|ganancias?|gastos?|saldos?|total|horarios?) (?:de(?:l)?|que|en)\b|^(?:los|las) (?:pagos|deudas)\b(?! del (?:lunes|martes|mi[eé]rcoles|jueves|viernes))/i,
  CUANDO = /\b(?:hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|semana|quincena|mes|tarde|noche|mediodia|a las?|el \d{1,2}|cuando|en cuanto|apenas|antes de|despues de|al (?:abrir|cerrar|llegar|salir)|(?:en|dentro de) (?:un|una|dos|tres|media|\d+)|cada)\b/,
  VERBO = /^(?:de |que )?[a-záéíóúñ]*(?:ar|er|ir|ír)(?:le|les|lo|la|los|las|se|me|nos)?(?![a-záéíóúñ])/i;
const chico = s => /^[A-ZÁÉÍÓÚÑ]{2,}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1),
  /* «oye Rex, por favor», «necesito que», «no te olvides de»: no dicen nada del recordatorio */
  sinSaludo = t => t.replace(/^[\s¿¡]*(?:(?:oye|rex|rexito|hola|bueno|mira|a ver|por favor|porfa(?:vor)?|ya|ok|listo|y|ah|eh|este|necesito que|quiero que|me gustar[ií]a que|puedes|podr[ií]as|no (?:te |se te )?olvid[ae]s?(?: de)?)[\s,]+)*/i, "").replace(/[\s,;:]+$/, ""),
  sinDeber = t => t.replace(R(`^(?:que\\s+)?${DEBER}\\s+`), ""), sinCortes = t => t.trim().replace(/^(?:(?:por favor|porfa(?:vor)?|este|eh|rex)[\s,]*)+/i, "").replace(/[\s,]+(?:por favor|porfa(?:vor)?|gracias|rex)$/i, "").trim();
/* «el próximo martes» y «el martes que viene» son el martes; «agéndame X para el martes», también */
const parejo = t => t.replace(R(`\\b(?:el |la )?(?:pr[oó]xim[oa]|siguiente|est[ea]) (?=${DIA}\\b)`, "gi"), "el ").replace(R(`\\b(${DIA}) (?:que viene|pr[oó]ximo|siguiente)\\b`, "gi"), "$1").replace(R(`\\bpara (${TIEMPO})(?=$|[\\s,.])`, "gi"), "$1").replace(/\s+/g, " ").trim();
export function recordar(txt) {
  const limpio = String(txt || "").trim().replace(/[.?!]+$/, ""), pide = /[¿?]/.test(txt); if (!limpio) return null;
  const arma = (c, q, antes) => { c = sinCortes(sinDeber(sinCortes(c))).replace(/^(?:de|que) /i, ""); return c.length > 2 ? { texto: "Recuérdame " + parejo([c, q, antes && chico(antes)].filter(Boolean).join(" ")) } : null; };
  let m = limpio.match(NOTA); if (m) { const f = m[2].match(CONFECHA), c = (f ? f[2] : m[2]).replace(/^(?:de|que|para)\s+(?:que\s+)?/i, ""), pre = sinSaludo(m[1]); if (!pre || CUANDO.test(norm(pre))) return arma(c, f && f[1], pre); }
  m = limpio.match(AVISA); if (m && (!sinSaludo(m[1]) || CUANDO.test(norm(m[1])))) return arma(m[4], m[2] || m[3], sinSaludo(m[1]));
  m = limpio.match(PIDE); if (!m) return null; const pre = sinSaludo(m[1]), sig = sinCortes(m[2]);
  if (!sig) return pre.split(/\s+/).length > 1 ? (f => f ? arma(f[2], f[1]) : arma(pre))(pre.match(R(`^(${TIEMPO})\\s+(?=${DEBER})(.*)$`))) : null;
  /* «¿me recuerdas el precio de la crema?» pregunta; «¿me recuerdas pagar la luz?» pide un aviso */
  if (PREGUNTA.test(sig) || pide && !VERBO.test(sig) && !CUANDO.test(norm(pre)) && !R(`^(?:que )?${TIEMPO}\\s`).test(sig)) return { pregunta: "¿" + sig.replace(/^(?:los|las) pagos\b/i, "qué pagos vienen").replace(/^(?:los|las) deudas\b/i, "qué deudas hay") + "?" };
  if (pre && !CUANDO.test(norm(pre))) return null;
  /* «recuérdame que el martes tengo que pagar» */ const f = sig.replace(/^(?:de|que) /i, "").match(R(`^(${TIEMPO})\\s+(${DEBER}\\s+.*)$`)); return f ? arma(f[2], f[1], pre) : arma(sig, "", pre);
}
