/* Rex · frases de plata enredadas, puestas en claro.
   La gente no dice «anota un gasto de 17»: dice «le di veinte al del gas y me devolvió tres». Aquí una frase así se cambia por otra que dice lo mismo de la manera simple («pagué 17 de gas»),
   y lo que se resumió queda en la observación, para que se pueda revisar. Las restas y las sumas las hace el código, nunca la IA. Si la frase no calza bien, no se toca.
   enredos(frase, { iva, personas }) → { txt, obs } o { pregunta, cada, entre } o null */
import { CUANTO, trozos, montos } from "./entender.js"; import { norm, singular, num } from "./lenguaje.js";

const r2 = x => Math.round(x * 100) / 100, pl = v => r2(v) % 1 ? r2(v).toFixed(2).replace(".", ",") : String(r2(v)), plata = v => "$" + num(r2(v), r2(v) % 1 ? 2 : 0).replace(/^(\d+),(\d)$/, "$1,$20");
const cifras = s => montos(trozos(s)).filter(m => !m.fecha && !m.neg), valor = s => { const v = cifras(s); return v.length === 1 ? v[0].v : null; };
const armar = T => T.map(z => z.o).join(" ").replace(/\$ (?=\d)/g, "$").replace(/ (?=[,.;:?!])/g, "").replace(/\s+/g, " ").trim(), R = (s, f = "iu") => new RegExp(s, f);
/* La misma frase con otra cifra en el lugar de la única que tiene */
const conCifra = (s, v) => { const T = trozos(s), M = montos(T).filter(m => !m.fecha && !m.neg); if (M.length !== 1) return ""; return armar([...T.slice(0, M[0].i), { o: pl(v) }, .../* «mil cincuenta» escrito 1050 y sin decir dólares se leería diez con cincuenta */ (M[0].cierto || v >= 1000 && !/\d/.test(T.slice(M[0].i, M[0].j).map(z => z.o).join("")) ? [{ o: "dólares" }] : []), ...T.slice(M[0].j)]); };
const PAGA = /\b(?:di|dimos|pague|pagamos|gaste|gastamos|compre|compramos|entregue|entregamos|mande|mandamos|puse|lleve)\b/, MEDIO = "(?:con|por|x|desde|de|en) (?:la |el |los |las |mi |una )?(?:caja|efectivo guardado|efectivo|transferencia|transfe|transf|tarjeta|banco|cuenta|registradora|plata guardada|guardado|deuna|pichincha|cooperativa|guayaquil|produbanco|pac[ií]fico)(?: \\p{L}+)?", COLA = `((?:,? ?(?:y )?(?:todo )?${MEDIO})?)`;
const QUIEN = "(?:(?:el |la )?(?:don|do[ñn]a|se[ñn]or|se[ñn]ora) \\p{L}+(?: \\p{Lu}\\p{L}+)?|(?:el|la) (?:se[ñn]or|se[ñn]ora) de(?:l| la| las| los)? \\p{L}+|\\p{Lu}\\p{L}+(?: \\p{Lu}\\p{L}+){0,2})", aQuien = q => /^el /i.test(q) ? "al " + q.slice(3) : "a " + q;
const COMPRA = q => q.replace(/^(?:el|la|los|las) /i, "");

export function enredos(texto, o = {}) {
  const t = String(texto || "").trim().replace(/[.\s]+$/, ""), n = norm(t); if (!t || /[¿?]/.test(t) || !/\d|\b(?:un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci|veint|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|mil)/.test(n)) return null; let m;
  const iva = o.iva > 0 ? +o.iva : 15;

  /* ── «45 más IVA» ── */
  if ((m = t.match(R(`^(.*?)(${CUANTO})(?:,)? (?:m[aá]s|\\+)(?: el)? iva\\b(?: \\d+ ?%)?(.*)$`))) && valor(m[2]) > 0) { const v = valor(m[2]); return { txt: `${m[1]}${pl(v * (1 + iva / 100))} dólares${m[3]}`.replace(/\s+/g, " ").trim(), obs: `${plata(v)} más IVA (${iva} %)` }; }

  /* ── «le di 20 al del gas y me devolvió 3», «di 20 para globos y me sobraron 4,50» ── */
  if (m = t.match(R(`^(.*?)[,;]? (?:y |pero |aunque )?(?:ya )?(?:me|nos) (devolvi[oó]|devolvieron|regres[oó]|regresaron|dieron|dio|sobr[oó]|sobraron|qued[oó]|quedaron) (?:de (?:vuelto|cambio) |(?:el|un) (?:vuelto|cambio) de |vuelto (?:de )?)?(${CUANTO})( de (?:vuelto|cambio))?${COLA}$`))) {
    const base = m[1], y = valor(m[3]), M = cifras(base), sinVuelto = /^(?:di|qued)/.test(norm(m[2])) && !/\b(?:vuelto|cambio)\b/.test(n.slice(norm(base).length)); if (PAGA.test(norm(base)) && M.length === 1 && y > 0 && M[0].v > y && !sinVuelto) {
      let b = conCifra(base, M[0].v - y), z; if (b) { const c = CUANTO; if (z = b.match(R(`^(.*?)(?:le|les) (?:di|dimos|entregu[eé]|entregamos) (${c}) al? (?:(?:chico|se[ñn]or|se[ñn]ora|man|joven) )?(?:del?|de la|de los|de las) (.+)$`))) b = `${z[1]}pagué ${z[2]} de ${COMPRA(z[3])}`; else if (z = b.match(R(`^(.*?)(?:le |les )?(?:di|dimos|mand[eé]|mandamos|puse|llev[eé]|entregu[eé]) (${c})(?: a (${QUIEN}))? (?:para|pa) (?:que (?:compre|compren|traiga|traigan) |comprar |traer |las compras de |lo de )?(.+)$`))) b = `${z[1]}gasté ${z[2]} en ${COMPRA(z[4])}`; return { txt: b + m[5], obs: `Se dieron ${plata(M[0].v)} y ${/^(?:sobr|qued)/.test(norm(m[2])) ? "sobraron" : "devolvieron"} ${plata(y)}` }; } } }

  /* ── «los vasos costaban 15 pero me dejaron en 12» ── */
  if (m = t.match(R(`^((?:(?:oye|rex|mira|bueno|ya|hoy|ayer),? )*)(.+?) (?:me |nos )?(?:costaba[n]?|val[ií]a[n]?|estaba[n]? (?:en|a)|ped[ií]a[n]?|era[n]?|cobraba[n]?|sal[ií]a[n]?(?: en| a)?|\\p{L}{2,}(?:aba|ava)n?) (${CUANTO}),? (?:pero |y |aunque |mas )*(?:me |nos )?(?:lo |la |los |las )?(?:dejaron|dej[oó]|hicieron|hizo|rebajaron|rebaj[oó]|bajaron|baj[oó]|dieron) (?:en |a |por )(${CUANTO})${COLA}$`))) { const a = valor(m[3]), b = valor(m[4]); if (a > b && b > 0 && !PAGA.test(norm(m[2]))) return { txt: `${m[1]}compré ${COMPRA(m[2])} en ${pl(b)} dólares${m[5]}`, obs: `Costaba ${plata(a)} y lo dejaron en ${plata(b)}` }; }

  /* ── «don Manuel trajo 5 baldes de frutilla a 18 cada uno, le pagué con la caja» ── */
  if (m = t.match(R(`^((?:(?:oye|rex|mira|bueno|ya|hoy|ayer|vino),? )*)(${QUIEN}) (?:ya )?(?:me |nos )?(?:traj[oe]|dej[oó]|entreg[oó]|vendi[oó]) (.+?)[,;]? (?:y )?(?:ya )?(?:le |les )(pagu[eé]|pagamos|di|dimos|cancel[eé]|cancelamos)(.*)$`))) { const cosa = m[3], cola = m[5].trim(), M = cifras(cola); if (!M.length && R(`^(?:todo |de una |enseguida |ahi mismo )*${MEDIO}$`).test(cola)) return { txt: `${m[1]}compré ${cosa} ${aQuien(m[2])} ${cola}`, obs: "" }; if (M.length === 1 && cifras(cosa).length && R(`^${CUANTO}(?: ${MEDIO})?$`).test(cola)) return { txt: `${m[1]}compré ${cosa.replace(R(` (?:a|en|por) ${CUANTO}(?: (?:cada un[oa]|c/u|el balde|la caja|el kilo|la libra))?$`), "")} ${aQuien(m[2])} por ${cola}`, obs: cosa.match(/\d/) ? "Trajo " + cosa : "" };
    if (M.length === 2) { const d = cola.match(R(`^(${CUANTO})( ${MEDIO})? y (?:le |les |nos )?(?:qued[eéoó]|quedamos|queda|quedan|falt[oó]|faltan|falta) (?:debiendo |pendientes? |por pagar |a deber )?(${CUANTO})(?: pendientes?| por pagar| debiendo)?$`)); if (d) return { txt: `${m[1]}compré ${cosa.replace(R(`,? (?:a|en|por) ${CUANTO}(?: (?:cada un[oa]|c/u|el balde|la caja|el kilo|la libra))?$`), "")} ${aQuien(m[2])}, pagué ${d[1]}${d[2] || ""} y quedé debiendo ${d[3]}`, obs: "" }; } }

  /* ── «se compró un extintor por 35 y quedamos debiendo 10»: ya se dieron 25 ── */
  if (m = t.match(R(`^(.*?\\b(?:compr[eéoó]|compramos|se compr[oó]|gast[eé]|gastamos)(?!\\p{L}).*?) (?:en|por|a|de|cost[oó]|vale) (${CUANTO})(.*?)[,;]? (?:y |pero )(?:le |les |nos )?(?:qued[eéoó]|quedamos|queda|quedan|quedaron|falta|faltan|faltaron) (?:debiendo |pendientes? |por pagar |a deber )(${CUANTO})${COLA}$`))) { const a = valor(m[2]), d = valor(m[4]); if (a > d && d > 0 && !cifras(m[3]).length && !/\b(?:pague|di|dimos|pagamos|abone)\b/.test(norm(m[1] + m[3]))) return { txt: `${m[1].replace(/\bse compr[oó]\b/i, "compré")}, son ${pl(a)} dólares${m[3]}, di ${pl(a - d)} de anticipo${m[5]}`, obs: "" }; }

  /* ── «pagué 50 de frutilla, 30 con la caja y 20 por transferencia», «la mitad con la caja y la mitad por transferencia» ── */
  if (m = t.match(R(`^((?:(?:oye|rex|mira|bueno|ya|hoy|ayer),? )*(?:pagu[eé]|pagamos|gast[eé]|gastamos|compr[eé]|compramos|se pag[oó]|se gast[oó]) )(.*?)[,:;]? (?:y )?(${CUANTO}|(?:la )?mitad|una parte) (${MEDIO})(?:,| y|, y) (?:(?:la|lo|el|los) )?(?:otr[oa]s? )?(${CUANTO}|(?:la )?(?:otra )?mitad|(?:el )?resto|(?:lo )?dem[aá]s|otra parte) (${MEDIO})$`))) { const M = cifras(m[2]), T0 = M.length === 1 ? M[0].v : null, mit = /mitad/i, a = mit.test(m[3]) ? T0 && T0 / 2 : valor(m[3]), b = mit.test(m[5]) ? T0 && T0 / 2 : /resto|dem[aá]s|parte/i.test(m[5]) ? T0 && a && T0 - a : valor(m[5]); if (T0 && a > 0 && b > 0 && Math.abs(a + b - T0) < 0.011) { const x = conCifra(m[2], a), y = conCifra(m[2], b); if (x && y) return { txt: `${m[1]}${x} ${m[4]} y pagué ${y.replace(/^(?=\d)/, "")} ${m[6]}`, obs: `Parte de ${plata(T0)}`, dos: true }; } }

  /* ── «pagué 12 de almuerzo, eran 4 almuerzos de 3» ── */
  if (m = t.match(R(`^(.*?\\b(?:pagu[eé]|pagamos|gast[eé]|gastamos|compr[eé]|compramos) )(${CUANTO}) (?:de|en|por) (.+?),? (?:eran|fueron|son) (${CUANTO}) (\\p{L}+(?: \\p{L}+)?) (?:de|a|en) (${CUANTO})(?: cada un[oa]| c/u)?${COLA}$`))) { const T0 = valor(m[2]), c = valor(m[4]), p = valor(m[6]); if (T0 && c && p && Math.abs(c * p - T0) < 0.02) return { txt: `${m[1]}${num(c)} ${m[5]} a ${pl(p)} cada uno${m[7]}`, obs: "" }; }

  /* ── «una licuadora de 90 en tres cuotas de 30» ── */
  if ((m = t.match(R(`^(.*) (?:en|a) (${CUANTO}) (cuotas|pagos|plazos|letras)(?: (?:de|a) (${CUANTO})(?: cada una| c/u)?)?(.*)$`))) && cifras(m[1]).length === 1 && !cifras(m[5]).length) { const a = cifras(m[1])[0].v, c = valor(m[2]), p = m[4] ? valor(m[4]) : r2(a / c), cola = norm(m[5]), base = conCifra(m[1], a); if (a > 0 && c > 1 && p > 0 && base && Math.abs(c * p - a) < Math.max(1, a * 0.03)) { const ya = /\b(?:pague|di|pagamos|dimos)(?: ya)? (?:la|una) (?:primera|cuota)/.test(cola), pago = (m[5].match(R(MEDIO)) || [""])[0]; return { txt: (ya ? `${base.replace(R(` (?:de|en|por) (${CUANTO})`), ", son $1")}, di ${pl(p)} de anticipo ${pago}` : `${base}, queda por pagar`).trim(), obs: `En ${num(c)} ${m[3].toLowerCase()} de ${plata(p)}` }; } }

  /* ── «retiré 100 de la caja y dejé 45» ── */
  if ((m = t.match(R(`^(.*?\\b(?:retir[eé]|retiramos|saqu[eé]|sacamos|guard[eé]|guardamos|deposit[eé]|depositamos)(?!\\p{L}).*?)[,;]? y (?:dej[eé]|dejamos|quedaron|quedan|queda) (${CUANTO})(?: en la caja| de (?:fondo|sueltos|cambio)| para (?:ma[ñn]ana|sueltos|cambio))*$`))) && cifras(m[1]).length === 1) return { txt: m[1], obs: `Quedaron ${plata(valor(m[2]))} en la caja` };

  /* ── «efectivo 200 contado con el fondo de 45» ── */
  if ((m = t.match(R(`^(.*?)[,;]? ?(?:ya )?(?:contado |contando |incluid[oa]s? |incluyendo |sumado |sumando )(?:con )?(?:el |los |las )?(?:fondo|sueltos|base)(?: de| que (?:son|es|eran))? (${CUANTO})(.*)$`))) && /\b(?:efectivo|caja|vend)/.test(norm(m[1])) && valor(m[2]) > 0) return { txt: `${m[1]}, con ${pl(valor(m[2]))} de fondo${m[3]}`, obs: "", fondo: valor(m[2]) };

  /* ── «les pagué 15 a Luis, a Ana y a Rosa»: ¿a cada uno, o entre los tres? ── */
  if (o.personas && !/\b(?:cada un[oa]|c u|a cada|entre l[oa]s|en total|total)\b/.test(n) && (m = t.match(R(`^((?:(?:oye|rex|mira|bueno|ya|hoy|ayer),? )*(?:le|les) (?:pagu[eé]|pagamos|di|dimos) )(${CUANTO})( .*)?$`)))) { const P = o.personas(m[3] || ""), v = valor(m[2]); if (P.length > 1 && v > 0 && !cifras(m[3] || "").length) return { pregunta: `¿${plata(v)} a cada uno, o ${plata(v)} entre ${P.length === 2 ? "los dos" : `los ${num(P.length)}`}?`, cada: P.map(p => `le pagué ${pl(v)} a ${p}`), entre: P.map(p => `le pagué ${pl(v / P.length)} a ${p}`), cola: ((m[3] || "").match(R(MEDIO)) || [""])[0] }; }
  void singular; return null;
}
