/* Rex · orquestador y microagentes.
   Cada microagente es un archivo de texto en ../agentes (sus instrucciones y qué herramientas puede usar). Aquí se arma lo que recibe cada uno:
   · Voz en vivo: UN solo agente (cada salto entre agentes suma segundos) con las instrucciones de «voz» + las del lugar donde está el equipo.
   · WhatsApp, fotos y PDF: orquestador → especialistas → auditor (código). Devuelven PROPUESTAS; una persona las aprueba. */
import { declaraciones, crearHerramientas } from "./herramientas.js";
import { bajos, diaDe, horaDe } from "./motor.js";
import { lista, CAP, num, numero, r3, norm, medir, distancia, hablado, cantidadesDichas, singular, buscarLugar, numerosEn, medidaEn, medidaDeNumero, dichos, mismaCantidad, noLlego, enTitulo, indice, buscarProducto, tokens, plural, suenaA } from "./lenguaje.js";
import { relevantes } from "./whatsapp.js";

export function leerSkill(txt) {
  const m = String(txt).match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/), r = { texto: (m ? m[2] : txt).trim(), herramientas: [] }; if (m) m[1].split("\n").forEach(l => { const k = l.indexOf(":"); if (k > 0) { const c = l.slice(0, k).trim(), v = l.slice(k + 1).trim(); r[c] = /^\[.*\]$/.test(v) ? v.slice(1, -1).split(",").map(x => x.trim()).filter(Boolean) : v; } });
  return r;
}
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const fechaLarga = t => { const d = new Date(t - 5 * 3600000); return DIAS[d.getUTCDay()] + " " + diaDe(t) + " " + horaDe(t); };

const S = (d, m) => Object.assign({ type: "STRING", description: d }, m);
const NUM = d => ({ type: "NUMBER", description: d }), NMSJ = { type: "ARRAY", items: { type: "INTEGER" }, description: "Números de los mensajes de donde sale" };
/* Tipo de hecho → la herramienta con la que se anota */
const HECHO = { envio: ["registrar", "envio"], llegada: ["recibir"], compra: ["registrar", "entrada"], preparacion: ["registrar", "preparacion"], danado: ["registrar", "merma"], consumo: ["registrar", "consumo"], pedido: ["registrar", "pedido"], conteo: ["contar"], sobrante: ["contar"], aviso: ["avisar"] };
const CORTO = { bodega: "bodega", produccion: "producción", local: "locales", compras: "compras", conteos: "conteos", avisos: "avisos" };

export function crearAgentes({ skills, ctx, nube, H }) {
  const SK = Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, leerSkill(v)]));
  const cfg = () => ctx.cfg;
  const nomL = id => (cfg().lugares.find(l => l.id === id) || {}).n;

  function productosTxt(corto) {
    return Object.values(H.estado().prods).filter(p => p.act !== false).map(p => {
      const otros = (p.sin || []).filter(x => { const a = norm(x), b = norm(p.n); return a.length > 3 && !b.includes(a) && !a.includes(b) && !a.endsWith("s"); }).slice(0, corto ? 2 : 4);
      return p.n + (otros.length ? " (" + otros.join(", ") + ")" : "") + (p.e && p.e.length ? ": " + p.e.map(e => e[0] + " " + num(e[1], e[1] % 1 ? 2 : 0) + " " + (p.u === "u" ? "u" : p.u)).join(", ") : "") + (p.u === "u" ? " [unidades]" : p.u === "L" ? " [litros]" : " [kilos]");
    }).join("\n");
  }
  const personasTxt = () => (cfg().personas || []).map(p => p.n + (p.ap && p.ap.length ? " (" + p.ap.join(", ") + ")" : "") + (p.lugar ? " — " + p.lugar : "")).join("; ");
  const lugaresTxt = () => cfg().lugares.map(l => l.n + (l.sin && l.sin.length ? " (también: " + l.sin.slice(0, 5).join(", ") + ")" : "")).join("; ");
  function situacion(l) {
    const st = H.estado(), t = [], si = (v, f, tope) => v.slice(0, tope).map(f).join("; "), vi = l ? st.transito.filter(x => x.a === l) : [], va = st.transito.filter(x => !vi.includes(x)), pi = l ? st.pedidos.filter(x => x.de === l) : [], otros = st.pedidos.filter(x => !pi.includes(x));
    if (vi.length) t.push("VIENE HACIA AQUÍ y nadie ha dicho que llegó: " + si(vi, x => H.viaje(x, l), 6) + ".");
    if (va.length) t.push("En camino a otros lugares: " + si(va, x => H.viaje(x, l), 6) + ".");
    if (pi.length) t.push("LE PIDEN A ESTE LUGAR: " + si(pi, p => H.solicita(p, l), 6) + ".");
    if (otros.length) t.push("Pedidos a otros lugares: " + si(otros, p => H.solicita(p, l), 5) + ".");
    if (st.diferencias.length) t.push("Diferencias por resolver: " + st.diferencias.slice(0, 4).map(d => "falta " + H.resumenItems(d.items) + " " + H.habla(d.a).en).join("; ") + ".");
    const b = l ? bajos(st, cfg(), l).slice(0, 8) : []; if (b.length) t.push("Bajo el mínimo aquí: " + b.map(x => H.nombreCorto(H.producto(x.p))).join(", ") + ".");
    const u = st.movs.filter(m => m.tipo !== "producto").slice(-4).reverse(); if (u.length) t.push("Últimos registros: " + u.map(m => horaDe(m.t) + " " + H.describir(m, true)).join("; ") + "."); /* sin nombres: el responsable se pregunta cada vez */
    return t.join("\n");
  }
  const deLugar = l => { const x = cfg().lugares.find(z => z.id === l); return x ? SK[x.tipo] : null; };

  /* Lo que sabe la voz en vivo al empezar cada conversación */
  function instruccionVoz() {
    const l = ctx.lugar(), sk = deLugar(l), aqui = l ? nomL(l) : "";
    return [SK.voz.texto, sk ? "\nLO QUE SABES DE ESTE LUGAR\n" + sk.texto : "",
      "\nAHORA\nEs " + fechaLarga(ctx.ahora ? ctx.ahora() : Date.now()) + "." + (aqui ? " Este equipo está en: " + aqui + ". Si no dicen de dónde, es de aquí." : " No se sabe en qué lugar está este equipo: pregúntalo si hace falta y usa estoy_en."),
      "Lugares: " + lugaresTxt() + ".", personasTxt() ? "Equipo: " + personasTxt() + ". Puede haber gente nueva." : "",
      oficina() ? "Este equipo es de los DUEÑOS. Para ventas, gastos, ganancias, caja, deudas, precios de compra, la página web, o comparar lo que se pagó con lo que entró a la bodega («¿lo que se compró entró?», «¿qué no cuadra?»), usa la herramienta oficina con la pregunta completa." : "Si preguntan por ventas, ganancias o cuentas, di que eso lo ven los dueños en la Oficina.", situacion(l),
      "\nPRODUCTOS (nombre, otros nombres, cuánto trae cada empaque)\n" + productosTxt(true)].filter(Boolean).join("\n");
  }
  /* En el equipo de los dueños, la voz también puede preguntarle a la Oficina */
  const oficina = () => ctx.oficina ? ctx.oficina() : null, misHerramientas = () => oficina() ? SK.voz.herramientas.concat("oficina") : SK.voz.herramientas;
  /* el número de factura solo se lee en las fotos: por voz no hace falta */
  const herramientasVoz = () => declaraciones(cfg(), misHerramientas()).map(d => d.name === "registrar" ? Object.assign({}, d, { parameters: Object.assign({}, d.parameters, { properties: (({ documento, ...o }) => o)(d.parameters.properties) }) }) : d);
  async function aOficina(a) { const q = await oficina().preguntar(a.pregunta, { voz: true }); if (!q) return { ok: false, pregunta: "¿Qué quieres saber?" }; return { ok: !q.mal, decir: q.mal ? "" : q.r, error: q.mal ? q.r : undefined, datos: q.tabla ? [q.tabla.cab.join(" | ")].concat(q.tabla.filas.slice(0, 12).map(f => f.join(" | "))) : undefined }; }
  /* Palabras para el transcriptor: productos, empaques, lugares y nombres */
  function vocabulario() {
    const v = new Set(["Rex", "Oye Rex", "Fruti Reex"]); Object.values(H.estado().prods).forEach(p => { v.add(p.n); (p.sin || []).slice(0, 6).forEach(x => v.add(x)); (p.e || []).forEach(e => v.add(e[0])); });
    cfg().lugares.forEach(l => v.add(l.n)); (cfg().personas || []).forEach(p => { v.add(p.n); (p.ap || []).forEach(a => v.add(a)); }); return [...v].filter(x => x && x.length < 60).slice(0, 900);
  }

  /* ───────────── Conversación por escrito (y respaldo cuando no hay voz en vivo) ───────────── */
  let hist = [], hiloT = [];
  async function conversar(texto) {
    let cerro = false; const sigue = () => { hiloT = cerro ? [] : hiloT.concat(texto).slice(-3); };
    hist.push({ role: "user", parts: [{ text: texto }] }); if (hist.length > 24) hist = hist.slice(-24); while (hist.length && (hist[0].role !== "user" || !hist[0].parts[0].text)) hist.shift();
    const pasos = [];
    for (let v = 0; v < 5; v++) {
      const r = await nube.pedir("ia", { sistema: instruccionVoz(), contents: hist, herramientas: herramientasVoz(), temp: 0.2, max: 2048 }); if (!r.ok) { hist.pop(); throw new Error(r.msj || "Sin respuesta"); }
      hist.push({ role: "model", parts: r.partes }); const fs = r.partes.filter(p => p.functionCall); if (!fs.length) { sigue(); const u = pasos.length && pasos[pasos.length - 1].r, falta = /\?/.test(r.texto || "") ? "" : u ? (u.pregunta ? " " + u.pregunta : "") : (x => x && " " + x)(vieneAqui(texto)); return { texto: (r.texto || "") + falta, pasos }; }
      const res = []; for (const p of fs) { const f = p.functionCall; if (f.name === "oficina" && oficina()) { const o = await aOficina(f.args || {}); pasos.push({ n: f.name, a: f.args, r: o }); res.push({ functionResponse: { name: f.name, id: f.id, response: paraDecir(o) } }); continue; } dichoAhora = texto; const o = guardia(f.name, f.args || {}, texto, hiloT.join(" . ")) || usar(f.name, f.args || {}); dichoAhora = ""; if (o.ok && CAMBIA.has(f.name)) cerro = true; pasos.push({ n: f.name, a: f.args, r: o }); res.push({ functionResponse: { name: f.name, id: f.id, response: paraDecir(o, f.name) } }); } hist.push({ role: "user", parts: res });
      if (fs.some(p => p.functionCall.name === "terminar")) { sigue(); return { texto: "", pasos }; }
    }
    sigue();
    return { texto: pasos.length ? (pasos[pasos.length - 1].r.decir || pasos[pasos.length - 1].r.pregunta || "") : "", pasos };
  }
  function usar(n, a) { try { if (!SK.voz.herramientas.includes(n) || typeof H[n] !== "function") return { ok: false, error: "Esa herramienta no existe." }; return H[n](a || {}); } catch (e) { console.error(e); return { ok: false, error: "Algo falló al registrar; pide que lo repitan." }; } }

  /* A la voz se le pasan las cantidades en letras, para que diga exactamente eso y no lo que creyó oír. */
  const enVoz = r => { const o = {}; ["ok", "requiere", "falta", "pista", "error"].forEach(k => { if (r[k] !== undefined) o[k] = r[k]; }); ["decir", "quedan", "alerta", "diferencias", "pregunta"].forEach(k => { if (r[k]) o[k] = hablado(r[k]); }); if (r.datos && r.datos.length) o.datos = r.datos.slice(0, 25); if (r.envios) o.envios = r.envios; return o; };
  /* Lo que recibe la voz: un solo texto para decir, que ya termina en la pregunta. Separado en partes, a veces se olvidaba de preguntar. */
  const paraDecir = (v, n) => { const o = {}; ["ok", "requiere", "pista", "error", "datos", "envios"].forEach(k => { if (v[k] !== undefined) o[k] = v[k]; }); o.di = [v.decir, v.quedan, v.alerta, v.diferencias, v.pregunta].filter(Boolean).join(" "); if (v.ok === false && v.pregunta && CAMBIA.has(n) && n !== "responsable") o.guardado = "NO. Todavía no se guardó nada: di solo la pregunta de «di»."; return o; };
  let dichoHoy = [], dichoAhora = ""; ctx.dicho = () => dichoAhora;
  /* ── El segundo oído ── Gemini entiende el audio por un lado y lo transcribe por otro. Antes de guardar se comparan los dos:
     si el agente puso una medida que nadie dijo se quita, y si los dos oyeron cantidades distintas, se pregunta. */
  const AFIRMA = /\b(si+|claro|dale|correcto|exacto|eso|asi|confirm[a-z]*|hazlo|igual|ok|okey|okay|ya|listo|aja|bueno|anota[a-z]*|registra[a-z]*|de una|esta bien|obvio|simon|cierto|perfecto|por favor|corrig[a-z]*)\b/;
  /* ── El nombre ── Cada registro tiene su responsable y puede ser otro cada vez. El agente recuerda toda la conversación y podría repetir el de antes:
     por eso el nombre solo vale si se dijo en ESTE pedido. Si no se dijo, se borra y Rex lo pregunta. */
  const CAMBIA = new Set(["registrar", "recibir", "despachar", "resolver", "contar", "corregir", "avisar", "responsable", "gasto", "cierre_caja"]);
  const PRESENTA = /\b(soy|habla|me llamo|mi nombre es|a nombre de|responsables?|encargad[oa]s?|a cargo|llev[oa]|llevan|llevaron|lo manda|la manda|va con|van con|manda con|mand[oe] con|con (el|la|don|dona) (?!caja|tarjeta|efectivo|plata|dinero|cuenta|transferencia|banco|moto|camioneta|carro|taxi|crema|leche|fruta|fresa|frutilla)[a-z]{3,}|fue (el |la |don |dona )?[a-z]{4,}|(lo|la|los|las) (hizo|hace|recibio|recibe|recibo|conto|preparo|trajo|saco|mando|manda|envio|envia|entrego|entrega)|sor[a-z]{3,})\b/;
  const formas = n => { const p = (cfg().personas || []).find(x => x.n === n); return [n, ...((p && p.ap) || [])].map(x => norm(x).split(" ")[0]).filter(x => x.length > 1); };
  const suena = (w, f) => w === f || (f.length > 3 && Math.abs(w.length - f.length) <= 2 && distancia(w, f, f.length > 4 ? 2 : 1) <= (f.length > 4 ? 2 : 1));
  /* un apodo corto («Rosi») tiene que sonar igual: «cosí» no es ella */
  /* suelto: el agente ya entendió ese nombre y la transcripción trae algo casi igual («Yona» por «Joha») */
  const loDijo = (n, t, suelto) => { const w = norm(t).split(" "), de = norm(n).split(" ")[0]; return formas(n).some(f => w.some(x => !suelto && f !== de && f.length < 5 ? suenaA(x) === suenaA(f) : suena(x, f))); };
  /* «envíale eso a Marcela», «lo que pidió Marcela», «Marcela dice que…»: ella lo recibe; «lo lleva Marcela», «soy Marcela»: ella lo hace */
  const recibe = (n, t) => { const f = formas(n).join("|"); return new RegExp(`\\b(?:a|para|de|pidio|pide|pidieron|solicito|solicita|dice|dijo|quiere|necesita) (?:el |la |don |dona )?(?:${f})\\b|\\b(?:${f}) (?:pidio|pide|solicito|solicita|dice|dijo|quiere|necesita|esta (?:pidiendo|solicitando))\\b`).test(t) && !new RegExp(`\\b(?:soy|habla|lleva|llevo|con|manda|mando|responsable(?: es)?) (?:el |la |don |dona )?(?:${f})\\b|\\b(?:${f}) (?:se )?(?:lo |la |los |las )?(?:lleva|llevo|manda|mando)\\b`).test(t); };
  /* «el mismo» solo si lo dijeron de una persona: «para el mismo local» no cuenta */
  const MISMO = /\b(el|la) mism[oa]( de antes| persona| responsable| encargad[oa])?$|\b(el|la) mism[oa] (de antes|persona|responsable|encargad[oa])\b|\b(lleva|llevo|fue|es|responsable|hizo) (el|la) mism[oa]\b/;
  /* «salo» y «Saúl»: las mismas consonantes. Solo en una respuesta corta: en una frase larga, «sale» no es Saúl */
  const hueso = w => w.replace(/qu|[cq]/g, "k").replace(/z/g, "s").replace(/v/g, "b").replace(/ll/g, "y").replace(/[aeiouhwy]/g, "").replace(/(.)\1+/g, "$1"), loOyo = (n, t, o) => loDijo(n, t, true) || norm(o).split(" ").length <= 3 && norm(o).split(" ").some(w => formas(n).some(f => hueso(f).length > 1 && hueso(f) === hueso(w))) || norm(o).split(" ").length <= 4 && formas(n).some(f => ["", "fue", "es", "soy", "el", "la", "con"].some(pre => { const a = pre + f, b = norm(o).replace(/ /g, ""); return a.length > 4 && distancia(a, b, 2) <= (a.length > 6 ? 2 : 1); })) || norm(o).split(" ").length <= 7 && formas(n).some(f => { const h = hueso(f); return h.length > 3 && norm(o).split(" ").map(hueso).join("").replace(/(.)\1+/g, "$1").includes(h); }); /* «pues aún» es «fue Saúl»; «lo lleva marca ella» es «lo lleva Marcela» */
  let fraseHecha = null, dudaDe = "";
  function elNombre(n, a, oyo, hilo) {
    const OTRA = /^(el|la|los|las|ella?) mism[oa]|^igual|^tambien|^(el|ella) tambien/, k = n === "responsable" ? "nombre" : "responsable", todo = [hilo, oyo].filter(Boolean).join(" . "), t = norm(todo), dice = norm(a[k] || ""); if (n !== "responsable" && /^(el|la|los|las) mism[oa]|^igual\b/.test(dice) && !MISMO.test(t)) delete a.responsable; const x = dice && !OTRA.test(dice) && !/^yo\b|^(no se|nadie)/.test(dice) ? H.persona(a[k]) : "";
    /* quién lo envió y quién lo recibe: se oyen los dos en la misma frase y a veces el agente los cambia o se olvida de uno */
    if (n === "recibir" && t) { const e = a.envia ? H.persona(a.envia) : "", p = H.papeles(todo, [x, e]); if (p.envia) { a.envia = p.envia; if (x === p.envia && p.recibe !== x) delete a.responsable; } else if (e && !loDijo(e, todo, true)) delete a.envia; if (p.recibe && !a.responsable) a.responsable = p.recibe; }
    if (n === "responsable" && a.envia && t) { const e = H.persona(a.envia); if ((cfg().personas || []).some(z => z.n === e) && !loOyo(e, todo, oyo) && !/^(el|la) mism[oa]/.test(norm(a.envia))) delete a.envia; if (!a.nombre && !a.envia) return { ok: false, pregunta: "¿Quién lo envió?", oido: true }; if (!a.nombre) return null; }
    if (n === "responsable") { /* contestaron un nombre; si es la misma frase del registro y ahí no está, nadie lo dijo todavía */
      if (x && oyo && fraseHecha === norm(oyo) && !loDijo(x, oyo) && !PRESENTA.test(norm(oyo))) return { ok: false, pregunta: "¿Quién es el responsable?", oido: true };
      /* los dos oídos no coinciden (el agente entendió «Saúl» y la transcripción dice «para»): se pregunta, no se adivina */
      const antes = dudaDe; dudaDe = ""; if (x && t && (cfg().personas || []).some(z => z.n === x) && !loOyo(x, todo, oyo) && !(antes === x && AFIRMA.test(norm(oyo))) && !(x === H.ultimoResponsable() && /\b(mism[oa]|tambien|igual)\b/.test(norm(oyo)))) { const o = H.parecido(oyo); if (o !== x) { if (norm(oyo).split(" ").length > 4) return { ok: false, pregunta: "¿Quién es el responsable?", oido: true }; if (!o) dudaDe = x; return { ok: false, pregunta: `¿Dijiste ${x}${o ? " o " + o : ""}?`, oido: true, pista: "Llama otra vez a responsable con el nombre que confirmen." }; } } return null;
    }
    if (t && (n === "despachar" || n === "registrar" && norm(a.tipo) === "envio")) { if (x && recibe(x, t)) { a.persona = a.persona || x; delete a.responsable; } const q = !a.persona && (cfg().personas || []).find(z => recibe(z.n, t)); if (q) a.persona = q.n; if (a.persona && !loDijo(H.persona(a.persona), todo, true) && !H.estado().pedidos.some(p => p.resp === H.persona(a.persona))) delete a.persona; }
    /* «lo lleva Ana», pero el agente entendió a otra persona del equipo: se pregunta */
    if (x && t && !loDijo(x, todo, true) && (cfg().personas || []).some(z => z.n !== x && loDijo(z.n, todo))) delete a.responsable;
    /* «le pagué veinte a Luis»: Luis es quien cobró, no quien lo anota */
    if (n === "gasto" && x && formas(x).some(f => new RegExp("\\b(?:a|para) (?:el |la |don |dona )?" + f + "\\b|\\bde " + f + "\\b").test(t)) && !formas(x).some(f => new RegExp("\\b(?:soy|habla|lo pag[a-z]+|pago) (?:el |la |don |dona )?" + f + "\\b").test(t))) { if (!a.proveedor) a.proveedor = x; delete a.responsable; }
    if (a.responsable && x && (t ? !loDijo(x, todo, true) && !PRESENTA.test(t) : x === H.ultimoResponsable())) delete a.responsable;
    /* «lo lleva Saúl», «soy Luis»: si es del equipo y el agente se olvidó de pasarlo */
    if (!a.responsable && t) { const busca = re => { const m = t.match(re), q = m && (cfg().personas || []).find(z => formas(z.n).includes(m[1])); return q ? q.n : ""; }, soy = /\b(?:soy|me llamo|habla|mi nombre es|aqui) (?:el |la |don |dona )?([a-z]+)/, va = /\b(?:lleva|llevo|va con|manda con|mando con|mande con|con) (?:el |la |don |dona )?([a-z]+)/; const q = (n === "registrar" || n === "despachar" ? busca(va) : "") || busca(soy); if (q) a.responsable = q; else delete a.responsable; }
    fraseHecha = norm(oyo || ""); return null;
  }
  /* La fecha que se oyó manda sobre la que puso el agente. «Por el día de ayer» es el día trabajado, no el día en que se pagó. */
  const DIAX = "anteayer|antier|antes de ayer|ayer|lunes|martes|miercoles|jueves|viernes|sabado|domingo", DELDIA = new RegExp("\\b(?:por|de) (?:el |los |del |su |sus )?(?:dias?|turnos?|trabajo|jornal) (?:que trabajo |trabajado )?(?:de |del |el )*(" + DIAX + ")\\b"), FECHA = new RegExp("\\b(anteayer|antier|antes de ayer|ayer|hace (?:\\d+|una?|dos|tres|cuatro|cinco|seis) (?:dias?|semanas?)|(?<=\\b(?:el|del|este) )(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)|\\d{1,2} de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))\\b");
  function laFecha(n, a, oyo) {
    let t = norm(oyo); const w = n === "gasto" && t.match(DELDIA); if (w) { a.del_dia = w[1]; delete a.fecha; t = t.replace(w[0], " "); }
    const m = t.match(FECHA); if (m) a.fecha = m[1];
  }
  /* «¿quién borró lo del durazno?»: si nombran un solo producto y el agente no lo pasó, se agrega */
  function afinar(a, oyo) { if (!oyo || a.producto || !/cambio|mov|camino/.test(norm(a.que || ""))) return; const con = new Set(tokens(oyo)), M = [...new Set(indice(Object.values(H.estado().prods)).filter(r => r.f.length > 3 && r.t.every(w => con.has(w))).map(r => r.id))]; if (M.length === 1) a.producto = M[0]; }
  /* los productos que se nombran enteros en lo que se oyó */
  const nombrados = oyo => { const con = new Set(tokens(oyo || "")); return [...new Set(indice(Object.values(H.estado().prods)).filter(r => r.f.length > 2 && r.t.every(w => con.has(w))).map(r => r.id))]; };
  /* el agente escribió mal un producto («Hueos») y la transcripción sí lo trae: vale lo que se oyó */
  function losDichos(a, oyo) { if (!oyo || !(a.items || []).length) return; const idx = indice(Object.values(H.estado().prods)), va = i => H.estado().prods[i.producto] ? i.producto : (r => r && (r.id || (r.empate || []).length && "?"))(buscarProducto(idx, i.producto || "")), mal = a.items.filter(i => !va(i)); if (mal.length !== 1) return; const ya = new Set(a.items.map(va)), M = nombrados(oyo).filter(p => !ya.has(p)); if (M.length === 1) mal[0].producto = M[0]; }
  /* «las servilletas que piden están un poco mojadas», dicho por quien las tiene que mandar: no es corregir el pedido, es una observación para el envío */
  const QUEPIDEN = /\b(que|lo que) (me |nos |le |les |te )?(esta[n]? )?(pid[a-z]*|solicit[a-z]*|quier[a-z]*|necesit[a-z]*)\b/;
  const deLoQuePiden = (n, a, oyo) => n === "corregir" && !!a.observacion && !(a.items || []).length && !/anul|borr|elimin/.test(norm(a.que || "")) && QUEPIDEN.test(norm(oyo || "")) && H.estado().pedidos.some(p => p.de === ctx.lugar());
  const YA_SALE = /\b(mand[a-z]*|envi[a-z]*|despach[a-z]*|llev[a-z]*|sale|salen|sali[a-z]*|sac[oa]|saque|va|van|ahi (te|le|les)|list[oa]s?|ya estan?|entreg[a-z]*)\b/;
  function guardia(n, a, oyo, hilo) {
    if (n === "consultar") { afinar(a, oyo); return null; } losDichos(a, oyo);
    if (oyo && a.confirmado && !AFIRMA.test(norm(oyo))) a.confirmado = false; /* nadie dijo que sí */
    /* de dónde lo trajeron, solo si lo dijeron o si contestaron que sí a esa pregunta */
    if (oyo && a.sale_de && n === "registrar") { const t = norm([hilo, oyo].filter(Boolean).join(" . ")); if (!/\b(bodega|produccion|local|proveed[a-z]*|compr[a-z]*|mercado|aqui|ahi|alli|estaba[a-z]*|habia[a-z]*|traj[a-z]*|traid[a-z]*|vin[a-z]+|sac[a-z]+|saque)\b/.test(t) && !AFIRMA.test(t)) delete a.sale_de; }
    if (oyo && (n === "gasto" || n === "cierre_caja" || (n === "corregir" && a.fecha))) laFecha(n, a, [hilo, oyo].filter(Boolean).join(" . "));
    if (CAMBIA.has(n)) { const p = elNombre(n, a, oyo, hilo); if (p) return p; }
    /* «las servilletas que piden…»: de varios pedidos, el que tiene ese producto */
    if (n === "despachar" && !a.persona && !a.a && oyo) { const M = new Set(nombrados(oyo)), ps = H.estado().pedidos.filter(p => p.queda.some(q => M.has(q.p) || M.has(({ chantilly: "crema_reex", choco_negro: "choco_derretido" })[q.p]))); if (ps.length === 1) a.pedido = ps[0].id; }
    /* «los dos baldes que piden están con la frutilla pequeña»: contaron cómo están, no que ya salieron */
    if (n === "despachar" && a.observacion && oyo && !YA_SALE.test(norm(oyo))) a.consulta = true;
    if (!oyo || !["registrar", "contar", "recibir", "corregir"].includes(n)) return null; IDX = indice(Object.values(H.estado().prods)); const todo = [hilo, oyo].filter(Boolean).join(" . "), t = norm(oyo), tp = norm(a.tipo), lug = (n === "registrar" ? (tp === "entrada" ? a.a || "bodega" : tp === "envio" ? a.de : tp === "pedido" ? a.de || "bodega" : a.de || a.a) : a.lugar) || "", l = buscarLugar(cfg().lugares, lug) || ctx.lugar(), enBodega = l ? tipoL(l) === "bodega" : true, seCorrige = /\b(digo|perdon|mejor dicho|o sea|corrijo|equivoque|no)\b/.test(t), preg = [];
    /* «…del proveedor, soy Ana» suena a «Soriana» */
    if (a.proveedor) { const p = norm(a.proveedor).replace(/ /g, ""), q = (cfg().personas || []).find(x => [x.n, ...(x.ap || [])].some(z => { const m = norm(z).replace(/ /g, ""), pre = p.slice(0, -m.length); return m.length > 2 && p.endsWith(m) && /^so/.test(pre) && pre.length <= 4 && distancia(pre, "soy", 2) <= 2; })); if (q) { a.responsable = a.responsable || q.n; delete a.proveedor; } }
    /* «pídele a producción…», «dile a la bodega que mande…»: ese es el que tiene que mandar */
    if (n === "registrar" && norm(a.tipo) === "pedido") { const m = t.match(/\b(?:pide(?:le|les|lo)?|pidele|dile|diles|encarga(?:le)?|que) a (?:la |el |los de |los chicos de )?([a-z]+(?: (?:de )?[a-z0-9]+)?)/), x = m && (buscarLugar(cfg().lugares, m[1]) || buscarLugar(cfg().lugares, m[1].split(" ")[0])), aqui = ctx.lugar(); if (x && aqui && x !== aqui) { a.de = nomL(x); const p0 = buscarLugar(cfg().lugares, a.a || ""); if (!p0 || p0 === x) a.a = nomL(aqui); } }
    /* «saqué dos paquetes de servilletas para producción», dicho en la bodega: van hacia allá, no se gastaron */
    if (n === "registrar" && tp === "consumo" && /\b(saqu?[eo]|saca(mos|ron|n)?|llev[a-z]*|mand[a-z]*|envi[a-z]*|despach[a-z]*|pas[eo])\b/.test(t) && !/\b(gast|us|consum|ocup|emple|acab|termin)[a-z]*\b/.test(t)) { const m = t.match(/\b(?:para|hacia|a|al) (?:la |el |los de |los chicos de )?([a-z]+(?: (?:de )?[a-z0-9]+)?)/), para = m && (buscarLugar(cfg().lugares, m[1]) || buscarLugar(cfg().lugares, m[1].split(" ")[0])), aqui = buscarLugar(cfg().lugares, a.de || "") || ctx.lugar(); if (para && aqui && para !== aqui) { a.tipo = "envio"; a.a = nomL(para); a.de = nomL(aqui); } }
    /* «crema» y «chocolate» a secas son lo ya preparado (en la bodega, el sistema sabe que son la de batir y la cobertura) */
    aSecas(a.items, todo);
    /* «son más», sin decir cuántos: el agente no puede sumar por su cuenta */
    if (n === "corregir" && /\b(mas|menos|otr[oa]s)\b/.test(t) && !numerosEn(oyo).size) { const i = (a.items || []).find(z => numero(z.cantidad) > 0); if (i) { const { x } = formasDe(i.producto); return { ok: false, pregunta: `¿Cuánto es en total de ${x ? H.nombreCorto(x) : i.producto}?`, oido: true }; } }
    if (n === "recibir") { rechazoParcial(a, oyo, l); ceros(a, oyo, l); }
    /* «llegaron diez cajas de vasos» en la bodega, sin ningún envío en camino: es una compra que entra */
    if (n === "recibir" && l && tipoL(l) === "bodega" && !a.no_aceptado && !a.de && (a.items || []).some(i => numero(i.cantidad) > 0) && !H.estado().transito.some(z => z.a === l)) { const b = { tipo: "entrada", a: nomL(l), items: a.items, responsable: a.responsable, observacion: a.novedad }; return guardia("registrar", b, oyo, hilo) || usar("registrar", b); }
    /* «ya llegaron los vasos»: tiene que venir eso en camino, no otra cosa */
    if (n === "recibir" && !a.no_aceptado) {
      const nombran = x => { const con = new Set(tokens(x)); return [...new Set(IDX.filter(r => r.t.every(w => con.has(w)) && r.f.length > 3).map(r => r.id))]; }, M0 = nombran(oyo), M = M0.length || !hilo || !AFIRMA.test(t) ? M0 : nombran(hilo), tr = H.estado().transito.filter(z => (!l || z.a === l)), tiene = z => z.queda.some(q => M.includes(q.p) || M.some(m => ({ crema_reex: "chantilly", choco_derretido: "choco_negro" })[m] === q.p)), va = tr.filter(tiene);
      if (M0.length && tr.length && !va.length && !(a.items || []).some(i => numero(i.cantidad) > 0)) return { ok: false, pregunta: `En camino viene ${lista(tr.slice(0, 2).map(z => H.resumenEnvio(z)))}, no ${lista(M.slice(0, 3).map(m => H.nombreCorto(H.producto(m))))}. ¿Qué fue lo que llegó, y cuánto?`, oido: true };
      if (M.length && va.length === 1 && tr.length > 1 && !a.envio) a.envio = va[0].id;
      /* «llegó lo de Ana»: con varios en camino, el que ella mandó */
      if (tr.length > 1 && !a.envio) { const de = tr.filter(z => z.resp && new RegExp(`\\b(?:de|con|trajo|mando|envio|lleva|llevo) (?:el |la |don |dona )?(?:${formas(z.resp).join("|")})\\b`).test(t)); if (de.length === 1) a.envio = de[0].id; }
      /* «llegó el chocolate pero la crema no vino», con dos envíos que traían crema: es el que traía chocolate */
      if (M.length && tr.length > 1 && !a.envio) { const EQ = { crema_reex: "chantilly", choco_derretido: "choco_negro" }, trae = (z, m) => z.queda.some(q => q.p === m || q.p === EQ[m]), si = M.filter(m => { const x = H.producto(m); return tr.some(z => trae(z, m)) && !noLlego(oyo, [x.n, x.f || "", ...(x.sin || [])].filter(Boolean)); }), v2 = si.length ? tr.filter(z => si.every(m => trae(z, m))) : []; if (v2.length === 1) a.envio = v2[0].id; }
      /* algo que no venía en ningún envío y que el otro oído no escuchó: se pregunta */
      if (tr.length && !a.confirmado) { const raro = (a.items || []).find(i => { const { x, f } = formasDe(i.producto); return x && numero(i.cantidad) > 0 && !tr.some(z => z.queda.some(q => q.p === x.id || ({ crema_reex: "chantilly", choco_derretido: "choco_negro" })[x.id] === q.p)) && !dichos(todo, f).length; }); if (raro) { const { x } = formasDe(raro.producto); return { ok: false, pregunta: `En el envío no ${/s$/.test(H.nombreCorto(x)) ? "venían" : "venía"} ${H.nombreCorto(x)}. ¿También llegó, y cuánto?`, oido: true }; } }
    }
    /* cuánto es de verdad (en kilos, litros o unidades): «una tanda de crema» y «2 kilos de crema» son lo mismo */
    const real = (x, n, m) => { if (!x || n == null) return null; const r = medir(x, n, m || (x.u === "u" ? "unidad" : "")); return r.q != null ? r.q : null; }, igualDe = (x, d, n, m) => { if (mismaCantidad(d.n, d.m, n, m)) return true; if (!d.m || !m) return false; const p = real(x, d.n, d.m), q = real(x, n, m); return p != null && q != null && Math.abs(p - q) <= Math.max(0.002, 0.01 * p); };
    (a.items || []).concat(a.usa || []).forEach(i => {
      const c = numero(i.cantidad), { x, f } = formasDe(i.producto), u = x ? x.u === "u" : false; let ds = dichos(oyo, f); if (!ds.length && hilo) ds = dichos(hilo, f); const va = ds.filter(d => c != null && igualDe(x, d, c, i.medida)), d = va.find(z => z.m) || va[0];
      /* «llegaron tres baldes, uno muy maduro» → 2 y 1: los renglones del mismo producto se suman antes de comparar */
      if (!d && x && c != null) { const mios = (a.items || []).filter(z => { const o = formasDe(z.producto).x; return o && o.id === x.id; }); if (mios.length > 1) { const t = mios.reduce((k, z) => k + (real(x, numero(z.cantidad), z.medida || i.medida) || 0), 0); if (ds.some(z => { const q = real(x, z.n, z.m || i.medida); return q != null && Math.abs(q - t) <= Math.max(0.002, 0.01 * t); })) return; } }
      if (d && Math.abs(d.n - c) > 0.002) return; /* 700 gramos = 0,7 kilos */
      if (d && d.m) { if (!i.medida || (!medidaEn(d.m, i.medida) && !(seCorrige && medidaEn(oyo, i.medida)))) i.medida = d.m; return; }
      const cuales = () => { const w = singular(norm(i.medida).split(" ")[0]); preg.push(`¿Son ${num(c, 0)} ${c === 1 ? "unidad" : "unidades"} o ${num(c, 0)} ${plural(w, c)} de ${H.nombreCorto(x)}?`); };
      if (d) { if (i.medida && n !== "corregir" && canonico(i.medida) !== "unidad") { /* de la bodega nadie saca tres vasos sueltos: se pregunta */ if (enBodega && u && c <= 12 && Math.min(...(x.e || []).map(e => e[1]).filter(v => v > 1), Infinity) >= 50 && isFinite(Math.min(...(x.e || []).map(e => e[1]).filter(v => v > 1), Infinity))) return cuales(); delete i.medida; } return; }
      if (c === 0 && n === "contar" && ds.length && ds.every(z => z.n > 0)) { const z = ds.find(q => q.m) || ds[0]; preg.push(`¿No queda nada de ${x ? H.nombreCorto(x) : i.producto}, o hay ${num(z.n, z.n % 1 ? 2 : 0)}${z.m ? " " + plural(z.m, z.n) : ""}?`); return; }
      /* el mismo producto con otro número: uno de los dos oyó mal */
      const otro = ds.find(z => !u || Number.isInteger(z.n)); if (otro && c > 0 && !numerosEn(oyo).has(r3(c)) && !seCorrige) { const nom = x ? H.nombreCorto(x) : i.producto; preg.push(`¿Fueron ${num(c, c % 1 ? 2 : 0)} o ${num(otro.n, otro.n % 1 ? 2 : 0)} de ${nom}?`); return; }
      if (i.medida && u && n !== "corregir" && norm(todo).split(" ").length > 2 && !medidaEn(todo, i.medida) && canonico(i.medida) !== "unidad") {
        if (!enBodega) delete i.medida; /* en los locales, los vasos y las aguas se cuentan de uno en uno */
        else if (ds.length || f.some(z => { const w = tokens(z), con = new Set(tokens(oyo)); return w.length && w.every(q => con.has(q)); })) cuales();
      }
    });
    return preg.length ? { ok: false, pregunta: preg[0], oido: true } : null;
  }
  /* «la funda de grageas vino abierta, no la recibo; el oreo sí»: se devuelve solo eso, no todo el envío */
  function rechazoParcial(a, texto, l, X = H) {
    if (!a.no_aceptado) return; const tr = X.estado().transito.filter(z => !l || z.a === l), z = a.envio ? tr.find(q => q.id === a.envio) : tr.length === 1 ? tr[0] : null; if (!z || z.queda.length < 2) return;
    const frases = norm(String(texto).replace(/[.;\n]+/g, " PUNTO ").replace(/\b(pero|aunque|en cambio)\b/gi, " PUNTO ")).split(" punto "), NO = /\b(no (la|lo|las|los|se|me|te)? ?(recib|acept|quier)[a-z]*|devuel[a-z]*|rechaz[a-z]*|abiert[oa]s?)\b/, nombra = (q, f) => { const x = H.producto(q.p), con = new Set(tokens(f)); return [x.n, x.f || "", ...(x.sin || [])].some(y => { const w = tokens(y); return w.length && w.every(k => con.has(k)); }); };
    if (frases.some(f => NO.test(f) && /\b(pedido|envio|todo|nada)\b/.test(f))) return; const no = z.queda.filter(q => frases.some(f => NO.test(f) && nombra(q, f))); if (!no.length || no.length === z.queda.length) return;
    delete a.no_aceptado; a.items = no.map(q => ({ producto: q.p, cantidad: 0 })); a.faltante = "vuelve"; a.todo_bien = false; if (!a.novedad) a.novedad = String(texto).split(/[.;\n]/).find(f => NO.test(norm(f))) || "";
  }
  function aSecas(items, texto) {
    const d = norm(texto); (items || []).forEach(i => { const { x } = formasDe(i.producto); if (x && x.id === "chantilly" && /\bcrem(a|ita)\b/.test(d) && !/chanti|batir|crema de leche/.test(d)) i.producto = "crema"; if (x && x.id === "choco_negro" && /\bchocolat(e|ito)\b/.test(d) && !/cobertura|barra|negro/.test(d)) i.producto = "chocolate"; });
  }
  /* «llegó el chocolate pero la crema no vino»: lo que no vino es cero, aunque el agente no lo haya puesto */
  function ceros(a, texto, l, X = H) {
    if (a.no_aceptado) return; X.estado().transito.filter(z => !l || z.a === l).forEach(z => z.queda.forEach(q => { const x = H.producto(q.p), f = [x.n, x.f || "", ...(x.sin || []), ...(x.id === "chantilly" ? ["crema"] : x.id === "choco_negro" ? ["chocolate"] : [])].filter(Boolean); if (!noLlego(texto, f)) return; const ya = (a.items || []).find(i => { const r = formasDe(i.producto).x; return (r && r.id === q.p) || i.producto === q.p; }); if (ya) { if (!(dichos(texto, f).some(d => d.n === numero(ya.cantidad)))) ya.cantidad = 0; } else (a.items = a.items || []).push({ producto: q.p, cantidad: 0 }); a.todo_bien = false; }));
  }
  const canonico = m => { const w = singular(norm(m || "").split(" ")[0] || ""); return /^(u|un|und|unidad|unidade|suelto|pieza)$/.test(w) ? "unidad" : w; };
  /* solo = el agente llama otra vez sin que Rex haya hablado ni nadie haya contestado: se está respondiendo su propia pregunta. No vale: tiene que preguntar */
  let ultPreg = null; const BORRAR = /\b(borr|anul|elimin|quit|cancel|desha[cz])[a-z]*\b/;
  function usarEnVoz(n, a, oyo = "", hilo = "", solo = false) { if (n === "oficina" && oficina()) return aOficina(a).then(r => ({ r, v: enVoz(r) }));
    if (solo && ultPreg && ultPreg.n === n) { const r = { ok: false, pregunta: ultPreg.p, oido: true, pista: "Nadie ha contestado todavía: haz solo la pregunta y espera." }; return { r, v: enVoz(r) }; } if (solo) a.confirmado = false;
    /* «¿Quién lo anula?» … «Rosi», y el agente llama otra vez a corregir: es el nombre de aquel cambio, no otro registro por borrar */
    if (n === "corregir" && ultPreg && ultPreg.n === "responsable" && a.responsable && !a.id && !(a.items || []).length && norm(oyo).split(" ").length <= 5 && !BORRAR.test(norm(oyo))) { n = "responsable"; a = { nombre: a.responsable }; }
    /* «¿Quién lo envió y quién lo recibe?» … «lo mandó Ana y lo recibo yo, Luis», y el agente vuelve a llamar a recibir: son los nombres de esa llegada */
    if (n === "recibir" && ultPreg && ultPreg.n === "responsable" && (a.responsable || a.envia) && !(a.items || []).length && !a.no_aceptado && !a.novedad && !/\b(lleg|vin[oi]|ya est)[a-z]*/.test(norm(oyo))) { n = "responsable"; a = { nombre: a.responsable || "", envia: a.envia }; }
    dichoAhora = oyo; const otros = /^(registrar|corregir)$/.test(n) && H.sonMas(); if (otros) { n = "registrar"; a = Object.assign({}, otros, a.responsable ? { responsable: a.responsable } : {}); } if (deLoQuePiden(n, a, oyo)) { n = "despachar"; a = { observacion: a.observacion }; } const g = guardia(n, a, oyo, hilo); if (g && g.ok === false && n === "registrar") H.pendiente(a); const r = g || usar(n, a), v = enVoz(r); dichoAhora = ""; ultPreg = r.pregunta ? { n: /^(responsable|envia)$/.test(r.falta || "") ? "responsable" : n, p: r.pregunta } : null; if (r.propone) dudaDe = r.propone; if (r.ok && ["registrar", "contar", "corregir", "recibir", "gasto", "cierre_caja"].includes(n)) dichoHoy.push(v); return { r, v }; }
  /* se preguntó «¿quién…?» y nadie lo ha dicho todavía */
  const faltaNombre = () => ultPreg && ultPreg.n === "responsable" && (H.sinNombre().length || H.faltaEnvia()) ? ultPreg.p : "";
  /* ¿Rex dijo lo mismo que quedó guardado? Devuelve null si coincide, o { quedo } si dijo otra cantidad. */
  function comprobar(dijo) {
    const g = dichoHoy; dichoHoy = []; if (!g.length || !dijo) return null; const med = new Set(["kilo", "litro", "gramo", "mililitro", "unidad", "libra", singular("dolares")]); Object.values(H.estado().prods).forEach(p => { (p.e || []).forEach(e => med.add(singular(norm(e[0])))); med.add(singular(norm(p.f || p.n).split(" ")[0])); });
    const vale = new Set(g.flatMap(v => cantidadesDichas([v.decir, v.quedan, v.alerta, v.diferencias, v.pregunta].filter(Boolean).join(" . "), med)).map(x => x[0])), otras = cantidadesDichas(dijo, med).filter(x => !vale.has(x[0])); return otras.length ? { quedo: g.map(v => v.decir).join(" "), otras } : null;
  }

  /* «¿Los dos baldes de frutilla? Es lo que te digo», dicho donde los esperan: hablan de lo que viene en camino. Devuelve lo que falta preguntar, o nada */
  function vieneAqui(texto) {
    const l = ctx.lugar(), t = norm(texto), tr = l ? H.estado().transito.filter(z => z.a === l) : []; if (!tr.length || !t || /\b(no|todavia|aun|manana|luego|despues)\b/.test(t)) return "";
    const con = new Set(tokens(t)), M = new Set(indice(Object.values(H.estado().prods)).filter(r => r.f.length > 2 && r.t.every(w => con.has(w))).map(r => r.id)), COMO = { chantilly: "crema_reex", choco_negro: "choco_derretido" }, va = tr.filter(z => z.queda.some(q => M.has(q.p) || M.has(COMO[q.p])));
    const v = va.length ? va : !M.size && /\b(ya (estan?|llego|llegaron|vino|vinieron|la|lo|las|los|tengo|tenemos)|lo que (viene|mando|mandaron|envio|enviaron|te digo)|en camino|el envio|baldes?|cajas?|fundas?|paquetes?)\b/.test(t) ? tr : []; if (!v.length) return "";
    const z = v[v.length - 1], u = z.queda.length === 1 && (z.queda[0].n != null ? z.queda[0].n : z.queda[0].q) <= 1; return CAP(hablado(`${H.resumenItems(z.queda)}: ${u ? "salió" : "salieron"} ${H.habla(z.de).de} a las ${horaDe(z.t)}${z.resp ? " con " + z.resp : ""}. ¿Ya ${u ? "llegó" : "llegaron"}?`));
  }

  /* ───────────── WhatsApp: orquestador (hechos) → especialistas (datos exactos) → auditor (código) ───────────── */
  const AGENTE_DE = { bodega: "bodega", produccion: "produccion", local: "local", compras: "compras", conteos: "conteos", avisos: "local" };
  const espera = ms => new Promise(r => setTimeout(r, ms));
  /* Si Gemini dice que hay mucha demanda, se espera y se vuelve a intentar */
  async function pedirIA(q, avance, error) { let r; for (let v = 0; v < 4; v++) { r = await nube.pedir("ia", Object.assign({ paciente: true }, q), 120000); if (r.ok || ![429, 500, 503].includes(r.cod)) break; if (avance) avance("Hay mucha demanda, espero un momento…"); await espera(8000 + v * 9000); } if (!r.ok) throw new Error(r.msj || error); return r; }
  const json = t => { try { return JSON.parse(t); } catch (e) { const m = String(t).match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch (e2) { return null; } } };
  const dichoEn = m => String(m.dicho || m.texto || "").replace(/\n+/g, " / ");
  const linea = (m, marca) => `${marca ? "►" : "·"} #${m.i} [${fechaLarga(m.t)}] ${m.de}: ${m.leida ? "(foto que ya está anotada: " + m.leida + ") " : m.tipo === "audio" ? "(nota de voz) " : ""}${dichoEn(m)}`;
  const comun = lugarChat => `Lugares: ${lugaresTxt()}.\n${personasTxt() ? "Equipo: " + personasTxt() + ".\n" : ""}${lugarChat ? "Este chat es de: " + nomL(lugarChat) + ". Si no dicen el lugar, es ese.\n" : ""}\nPRODUCTOS (nombre, otros nombres, cuánto trae cada empaque)\n${productosTxt(true)}`;
  const REGLAS = `\nCÓMO TRABAJAS
El orquestador ya leyó el chat y separó los HECHOS que te tocan. Por cada hecho haz UNA llamada a una herramienta, con su número en «hecho». Todas las llamadas juntas, en una sola respuesta.
- La verdad son los mensajes: si el resumen del hecho y el mensaje no dicen lo mismo, vale el mensaje.
- items: un renglón por producto, con la cantidad y la medida tal como las dijeron. Si no dijeron la medida, deja «medida» vacía: NO pongas la de la lista. «Se cayeron 4 vasos big» es cantidad 4 y medida vacía.
- cuanto_trae y total: solo si los dijeron.
- Si un mensaje corrige a otro, usa el dato corregido.
- responsable: quien lo hizo; si dicen quién lo lleva, esa persona; si no, quien escribe.
- duda: solo si algo de verdad no está claro, en una frase corta. Si está claro, vacía.`;
  const REGLAS_DOC = `\nCÓMO TRABAJAS
Lee el documento y llama a la herramienta una vez por cada documento que se vea. Todas las llamadas juntas, en una sola respuesta.
- Un renglón por producto, con las cantidades y los valores que se ven. No inventes ni completes.
- duda: solo si algo no se lee o no está claro. Si está claro, vacía.
- Si no hay productos con cantidades, llama a la herramienta nada.`;
  /* Las mismas herramientas de la voz, más el dato de dónde salió cada cosa */
  const herramientasDe = (cuales, doc) => declaraciones(cfg(), cuales).map(d => { const { confirmado, hace_minutos, todos, ...pr } = d.parameters.properties; return { name: d.name, description: d.description, parameters: { type: "OBJECT", properties: Object.assign(doc ? {} : { hecho: { type: "INTEGER", description: "Número del hecho" } }, pr, { duda: S("Qué no está claro. Vacío si todo está claro") }, doc ? { fecha: S("Fecha del documento, AAAA-MM-DD"), iva: NUM("Valor del IVA del documento"), otros: NUM("Transporte, propina y otros valores que no son productos"), total_documento: NUM("Total a pagar del documento") } : {}), required: [...(doc ? [] : ["hecho"]), ...(d.parameters.required || [])] } }; }).concat(doc ? [{ name: "nada", description: "Se llama sola cuando el documento no tiene productos con cantidades.", parameters: { type: "OBJECT", properties: {} } }] : []);
  const llamadas = r => (r.partes || []).filter(p => p.functionCall && p.functionCall.name !== "nada").map(p => Object.assign({ herramienta: p.functionCall.name }, p.functionCall.args || {}));

  const tipoL = id => (cfg().lugares.find(l => l.id === id) || {}).tipo, primerL = t => (cfg().lugares.find(l => l.tipo === t) || {}).id, buscarL = x => /^(proveedor|no se sabe|no aplica|)$/.test(norm(x)) ? null : buscarLugar(cfg().lugares, x);
  /* Lugar desde donde escribe una persona: lo que dice la hoja, lo que se corrigió en la pantalla o lo que dedujo el orquestador */
  function sitioDe(de, sitios) { const n = autor(de), p = (cfg().personas || []).find(x => x.n === n), l = p && p.lugar ? buscarLugar(cfg().lugares, p.lugar) : null; return (sitios.fijos || {})[norm(de)] || l || (sitios.leidos || {})[norm(de)] || null; }

  const conLocales = t => { const ls = cfg().lugares.filter(l => l.tipo === "local").map(l => l.n); return t.replace(/\{L1\}/g, ls[0] || "Local").replace(/\{L2\}/g, ls[1] || ls[0] || "Local"); };
  async function orquestar(g, antes, o, sitios) {
    const ls = cfg().lugares.map(l => l.n), SL = (d, mas) => S(d, { enum: [...ls, ...mas] }), ob = (properties, required) => ({ type: "OBJECT", properties, required, propertyOrdering: Object.keys(properties) }), ar = items => ({ type: "ARRAY", items });
    const esquema = ob({ personas: ar(ob({ autor: S("Nombre como sale en el chat"), lugar: SL("Desde dónde escribe", ["no se sabe"]) }, ["autor", "lugar"])),
      hechos: ar(ob({ msj: NMSJ, tipo: S("", { enum: Object.keys(HECHO) }), de: SL("De dónde sale, o dónde pasó", ["proveedor", "no se sabe"]), a: SL("A dónde llega", ["no se sabe", "no aplica"]), que: S("El hecho en una frase completa, con cantidades y medidas"), quien: S("Persona responsable") }, ["msj", "tipo", "de", "a", "que", "quien"])),
      otros: ar(ob({ msj: { type: "INTEGER" }, es: S("", { enum: ["caja", "foto", "charla", "duda"] }) }, ["msj", "es"])) }, ["personas", "hechos", "otros"]);
    const r = await pedirIA({ pensar: "medium",  sistema: conLocales(SK.orquestador.texto) + "\n\nLugares: " + lugaresTxt() + "." + (personasTxt() ? "\nEquipo: " + personasTxt() + "." : "") + (o.lugar ? "\nEste chat es de: " + nomL(o.lugar) + ". Si no dicen el lugar, es ese." : ""),
      contents: [{ role: "user", parts: [{ text: (o.fuera ? "Ya separaste estos hechos: " + o.yaHechos + ".\nPero estos mensajes quedaron fuera y parecen contar algo del inventario: " + o.fuera.map(m => "#" + m.i).join(", ") + ". Devuelve en «hechos» SOLO los que falten, o en «otros» si de verdad no son nada.\n\n" : "") + (antes.length ? "Mensajes anteriores, ya anotados (solo para entender):\n" + antes.map(m => linea(m)).join("\n") + "\n\nMensajes nuevos:\n" : "") + g.map(m => linea(m, true)).join("\n") }] }], esquema, max: 16384 }, o.avance, "El orquestador no contestó"), j = json(r.texto) || {}, de = i => g.find(m => m.i === i);
    (j.personas || []).forEach(x => { const l = buscarL(x.lugar); if (l && x.autor) sitios.leidos[norm(x.autor)] = l; });
    /* lo que hace cada persona también dice dónde está: el que manda, en el origen; el que recibe o pide, en el destino */
    const votos = {}; (j.hechos || []).forEach(h => { const m = de(Math.min(...(h.msj || [0]))), l = m && buscarL(h.tipo === "llegada" || h.tipo === "pedido" ? h.a : h.tipo === "compra" ? "" : h.de); if (l) { const v = votos[norm(m.de)] = votos[norm(m.de)] || {}; v[l] = (v[l] || 0) + 1; } }); Object.keys(votos).forEach(n => { if (!sitios.leidos[n]) sitios.leidos[n] = Object.entries(votos[n]).sort((x, y) => y[1] - x[1])[0][0]; });
    const hechos = (j.hechos || []).filter(h => HECHO[h.tipo] && (h.msj || []).some(i => { const m = de(i); return m && !m.leida; })).map(h => { h.ms = [...new Set(h.msj)].sort((a, b) => a - b).map(i => de(i) || antes.find(m => m.i === i)).filter(Boolean); return h; });
    return { hechos: separar(hechos), otros: (j.otros || []).filter(x => de(x.msj)), modelo: r.modelo };
  }
  /* El que manda y el que recibe cuentan dos cosas distintas: si el orquestador las juntó en un solo hecho, aquí se separan */
  const MANDA = /\b(mand[a-z]*|envi[a-z]*|saqu[a-z]*|sac[oa]|sale|salen|saliendo|van?|llev[a-z]*|ahi (te|le|les)|despach[a-z]*)\b/, LLEGA = /\b(lleg[a-z]*|recib[a-z]*|complet[oa]s?|ya (la|lo|las|los) (teng|tenemos)[a-z]*|teng[oa] aca)\b/;
  function separar(hs) {
    const out = [], esta = (m, t) => hs.some(h => h.tipo === t && h.ms.includes(m)), nuevo = (h, x) => { x.que = x.ms.map(dichoEn).join(" / "); out.push(Object.assign({ de: h.de, a: h.a, quien: "" }, x)); };
    hs.forEach(h => {
      const t = m => norm(dichoEn(m)), m0 = h.ms[0];
      if (h.tipo === "envio" && h.ms.length > 1) { const ll = h.ms.filter(m => m.de !== m0.de && LLEGA.test(t(m)) && !m.leida); if (ll.length) { h.ms = h.ms.filter(m => !ll.includes(m)); out.push(h); if (!ll.every(m => esta(m, "llegada"))) nuevo(h, { tipo: "llegada", ms: ll, quien: ll[0].de }); return; } }
      else if (h.tipo === "llegada" && h.ms.length > 1) { const k = h.ms.findIndex(m => LLEGA.test(t(m))), ev = k > 0 ? h.ms.slice(0, k).filter(m => m.de !== h.ms[k].de && MANDA.test(t(m)) && !m.leida) : []; if (ev.length) { h.ms = h.ms.filter(m => !ev.includes(m)); if (!ev.every(m => esta(m, "envio"))) nuevo(h, { tipo: "envio", ms: ev }); out.push(h); return; } }
      else if (h.tipo === "pedido" && h.ms.length > 1) { const ev = h.ms.slice(1).filter(m => m.de !== m0.de && MANDA.test(t(m)) && !m.leida); if (ev.length) { const suyos = h.ms.filter(m => !ev.includes(m)); h.ms = suyos; out.push(h); if (!ev.every(m => esta(m, "envio"))) { nuevo(h, { tipo: "envio", ms: suyos.concat(ev), dice: ev[0] }); } return; } }
      else if (h.tipo === "danado" && EQUIPO.test(h.ms.map(t).join(" ")) && !hayProducto(h.ms.map(dichoEn).join(" "))) { h.tipo = "aviso"; h.que = h.ms.map(dichoEn).join(". "); }
      out.push(h);
    });
    return out;
  }
  const TE_MANDO = /\b(te|le|les) (mando|envio|mande|envie|va|van)\b|\bahi (te|le|les)\b/;
  const EQUIPO = /\b(licuadora|refri[a-z]*|congelador[a-z]*|nevera|balanza|batidora|cocina|horno|gas|luz|internet|wifi|impresora|puerta|llave|tuberia|foco|computador[a-z]*|celular|parlante|vitrina|camara|cooler)\b/;
  const hayProducto = t => { const con = new Set(tokens(t)); return IDX.some(r => r.t.every(w => con.has(w))); };
  /* Una lista contada en varios mensajes seguidos de la misma persona es UN conteo */
  function juntarConteos(hs) {
    const out = []; hs.forEach(h => { const a = (h.tipo === "conteo" || h.tipo === "sobrante") && out.find(x => x.tipo === h.tipo && x.l.de === h.l.de && x.ms[0].de === h.ms[0].de && Math.abs(h.ms[0].t - x.ms[x.ms.length - 1].t) < 45 * 60000); if (!a) { out.push(h); return; } a.ms = [...new Set(a.ms.concat(h.ms))].sort((x, y) => x.i - y.i); a.que += "; " + h.que; }); return out;
  }
  /* ¿Dónde pasó? Lo que falta se completa con el lugar desde donde escribe la persona */
  function ubicar(h, sitios) {
    let de = buscarL(h.de), a = buscarL(h.a); const m0 = h.dice || h.ms.find(m => !m.leida) || h.ms[0], s = sitioDe(m0.de, sitios);
    if (h.tipo === "envio") {
      /* «ahorita te mando»: sale de donde está quien escribe, aunque el orquestador lo haya puesto al revés */
      const m1 = h.dice || h.ms.find(m => TE_MANDO.test(norm(dichoEn(m)))), s1 = m1 && sitioDe(m1.de, sitios); if (s1 && s1 === a && de && de !== a && !/\b(de|del|desde) (la |el )?(bodega|produccion|local)\b/.test(norm(dichoEn(m1)))) { a = de; de = s1; }
      if (!de && s && s !== a) de = s; if (de && de === a) a = null; }
    else if (h.tipo === "llegada") { if (!a || a === de) a = s && s !== de ? s : a !== de ? a : null; }
    else if (h.tipo === "pedido") { if (s && s === de && a) { de = a; a = s; } /* quien pide es quien recibe */ if (!a || a === de) a = s && s !== de ? s : a !== de ? a : null; }
    else if (h.tipo === "compra") { a = a || (de && tipoL(de) ? de : null) || primerL("bodega"); de = null; }
    else if (h.tipo === "preparacion") { de = de || a || primerL("produccion"); a = null; }
    else if (h.tipo !== "aviso") { de = de || a || s; a = null; }
    h.l = { de, a }; const l = h.tipo === "llegada" || h.tipo === "pedido" ? a : de || a;
    h.agente = h.tipo === "compra" ? "compras" : h.tipo === "aviso" ? "avisos" : h.tipo === "conteo" || h.tipo === "sobrante" ? "conteos" : h.tipo === "preparacion" ? "produccion" : ({ bodega: "bodega", produccion: "produccion", local: "local" })[tipoL(l)] || "bodega";
    return h;
  }
  async function especialista(ag, hs, ms, o) {
    const sk = SK[AGENTE_DE[ag]], suyos = new Set(hs.flatMap(h => h.ms.map(m => m.i))), ctxMs = ms.filter(m => suyos.has(m.i) || [...suyos].some(i => Math.abs(m.i - i) <= 2)), H2 = [...new Set(hs.map(h => HECHO[h.tipo][0]))], L = id => id ? nomL(id) : "no se sabe";
    const txt = hs.map(h => `Hecho ${h.n} (${h.tipo}${h.l.de || h.l.a ? ", " + [h.l.de ? (h.l.a ? "de " : "en ") + L(h.l.de) : "", h.l.a ? "a " + L(h.l.a) : ""].filter(Boolean).join(" ") : ""}; responsable ${h.quien || h.ms[0].de}; mensajes ${h.ms.map(m => "#" + m.i).join(", ")}): ${h.que}`).join("\n");
    const r = await pedirIA({ sistema: sk.texto + REGLAS + "\n\n" + comun(o.lugar), contents: [{ role: "user", parts: [{ text: "MENSAJES\n" + ctxMs.map(m => linea(m, suyos.has(m.i))).join("\n") + "\n\nHECHOS QUE TE TOCAN\n" + txt }] }], herramientas: herramientasDe(H2), modo: "ANY", pensar: "low", max: 8192 }, o.avance, "Un agente no contestó");
    return llamadas(r);
  }
  /* Lo que contestó el especialista + lo que ya se sabía del hecho → una propuesta. El tipo y los lugares los fija el hecho. */
  function armar(h, c) {
    const [her, tipo] = HECHO[h.tipo], { hecho, herramienta, duda, ...a } = c || {}, dudas = [duda].filter(Boolean), pon = (k, id) => { if (!id) return; const x = buscarL(a[k] || ""); if (x && x !== id) dudas.push(`Revisa el lugar: puede ser ${H.habla(id).art} o ${H.habla(x).art}.`); a[k] = nomL(id); };
    if (her === "registrar") { a.tipo = tipo; if (["envio", "pedido"].includes(tipo)) { pon("de", h.l.de); pon("a", h.l.a); } else if (tipo === "entrada") { delete a.de; pon("a", h.l.a); } else { delete a.a; pon("de", h.l.de); } a.items = a.items || []; }
    else if (her === "recibir") { pon("lugar", h.l.a); if (h.l.de) { a.de = nomL(h.l.de); const L0 = cfg().lugares.find(z => z.id === h.l.de), dt = " " + norm(h.ms.map(dichoEn).join(" . ")) + " "; if (![L0.n, ...(L0.sin || [])].some(z => dt.includes(" " + norm(z) + " "))) a.de_supuesto = true; /* de dónde venía lo dedujo el orquestador, no lo dijeron */ } delete a.a; delete a.tipo; if (a.observacion && !a.novedad) { a.novedad = a.observacion; } }
    else if (her === "contar") { pon("lugar", h.l.de); a.clase = h.tipo; }
    else if (her === "avisar" && !a.texto) a.texto = h.que;
    if (!a.responsable && h.quien) a.responsable = h.quien;
    const dijo = norm(h.ms.map(dichoEn).join(" . "));
    /* «te mando con Saúl», «lo lleva Saúl»: responde quien lo lleva */
    if (h.tipo === "envio") { const ll = (cfg().personas || []).find(p => [p.n, ...(p.ap || [])].some(x => norm(x).length > 2 && new RegExp("\\b(con|lleva|llevo|se va con) (el |la |don |dona )?" + norm(x) + "\\b").test(dijo))); if (ll) a.responsable = ll.n; }
    /* si ya contaron qué pasó con lo que faltó, no se vuelve a preguntar */
    if (h.tipo === "llegada" && !a.no_aceptado && !a.faltante) { if (/\b(rego|derramo|boto|cayo|dano|rompio|perdio|quemo)\b/.test(dijo)) a.faltante = "perdido"; else if (/\bqued(o|aron|e) (aca|aqui|en la bodega|en produccion)\b|\bvan? (manana|en la tarde|luego|mas tarde)\b|\b(te|le|les) (la|lo|las|los) mando\b/.test(dijo)) a.faltante = "espera"; }
    /* si contestan un pedido («ahí te mando»), quien habla es el que manda */
    const m0 = h.dice || (h.tipo === "envio" && h.ms.find(m => MANDA.test(norm(dichoEn(m))) && sitioDe(m.de, h.sitios) === h.l.de)) || (h.tipo === "llegada" && h.ms.find(m => LLEGA.test(norm(dichoEn(m))))) || h.ms.find(m => !m.leida) || h.ms[0], p = propuesta(Object.assign({ herramienta: her, agente: h.agente, duda: dudas.join(" ") }, a), { t: m0.t, autor: autor(m0.de), de: m0.de, hecho: h.tipo, que: h.que, fuente: "whatsapp", msj: h.ms.map(m => m.h), lugar: sitioDe(m0.de, h.sitios), origen: h.ms.map(m => ({ i: m.i, de: m.de, t: m.t, tipo: m.tipo, texto: dichoEn(m) })) });
    return respaldar(p, h.ms.map(dichoEn).join(" . "), (h.antes || []).map(dichoEn));
  }
  /* Nada inventado: la medida, los precios y las cantidades tienen que estar en lo que la persona dijo */
  const formasDe = n => { const r = buscarProducto(IDX, n || ""), x = r && r.id && !r.empate.length && H.producto(r.id); return { x, f: [n || "", ...(x ? [x.n, x.f || "", ...(x.sin || [])] : [])].filter(Boolean) }; };
  function respaldar(p, texto, antes = []) {
    p.dicho = texto; aSecas(p.args.items, texto); const ns = numerosEn(texto), no = [], sueltas = [], pon = t => { p.duda = [p.duda, t].filter(Boolean).join(" "); };
    /* «sí, llegó todo»: si no dijeron cantidades, llegó lo que venía en camino */
    if (p.h === "recibir" && p.args.items) { p.args.items = p.args.items.filter(i => { const n = numero(i.cantidad); return n === 0 || n === 1 || ns.has(r3(n || 0)); }); if (!ns.size && p.args.items.every(i => numero(i.cantidad) !== 0)) p.args.items = []; if (!p.args.items.length) { delete p.args.items; if (!p.args.no_aceptado) p.args.todo_bien = true; } }
    /* ingredientes: solo si dijeron cuánto; si no, se usa la receta */
    if (p.args.usa) { p.args.usa = p.args.usa.filter(i => dichos(texto, formasDe(i.producto).f).some(d => Math.abs(d.n - (numero(i.cantidad) || 0)) < 0.002)); if (!p.args.usa.length) delete p.args.usa; }
    (p.args.items || []).forEach(i => {
      let n = numero(i.cantidad); const { x, f } = formasDe(i.producto), ds = dichos(texto, f);
      /* «Chocolate 300 gramos» nunca es cero */
      if (n === 0 && p.h === "contar" && ds.length && ds.every(q => q.n > 0)) { const z = ds.find(q => q.m) || ds[0]; n = i.cantidad = z.n; i.medida = z.m || ""; }
      const va = ds.filter(d => n != null && mismaCantidad(d.n, d.m, n, i.medida)), d = va.find(z => z.m) || va[0], igual = d && Math.abs(d.n - n) > 0.002;
      /* cuando se despacha un pedido, la medida se dijo al pedir: «necesito 1 funda de azúcar» … «te mando el azúcar» */
      const antesDe = () => { if (p.hecho !== "envio") return ""; for (const t of antes.slice().reverse()) { const con = new Set(tokens(t)); if (!f.some(z => { const w = tokens(z); return w.length && w.every(q => con.has(q)); })) continue; const z = dichos(t, f).find(q => q.m && (n == null || n === 1 || Math.abs(q.n - n) < 0.002)); if (z) return z.m; if (i.medida && medidaEn(t, i.medida)) return i.medida; } return ""; };
      if (igual) { /* 700 gramos = 0,7 kilos */ } else if (d && d.m) { /* «1 paquete, digo funda»: si se corrigió, vale lo que entendió el agente */ const seCorrige = i.medida && medidaEn(texto, i.medida) && /\b(digo|perdon|mejor dicho|o sea|corrijo|equivoque)\b/.test(norm(texto)); if (!i.medida || (!medidaEn(d.m, i.medida) && !seCorrige)) i.medida = d.m; } else if (d) delete i.medida;
      else if (!(i.medida && medidaEn(texto, i.medida))) { const z = antesDe(), tenia = i.medida; if (z) i.medida = z; else { delete i.medida; if (tenia && (n > 1 || (n > 0 && x && x.u === "u" && p.hecho === "envio"))) sueltas.push(i.producto); } }
      /* «hice 5 kilos», «2 paquetes de cada uno»: el número y su medida están, aunque lejos del producto y aunque el agente la haya olvidado */
      if (!i.medida && n > 0 && !(d && !d.m)) { const sirve = m => m && x && ((x.e || []).some(e => canonico(e[0]) === canonico(m)) || (x.u === "kg" && /^(kilo|kg|gramo|libra)$/.test(m)) || (x.u === "L" && /^(litro|l|mililitro)$/.test(m)) || (m === "tanda" && x.tanda)), q = [medidaDeNumero(texto, n), ...dichos(p.que || "", f).filter(z => z.m && Math.abs(z.n - n) < 0.002 && medidaEn(texto, z.m)).map(z => z.m)].find(sirve); if (q) { i.medida = q; const k = sueltas.indexOf(i.producto); if (k >= 0) sueltas.splice(k, 1); } }
      /* «manden cremita»: no dijeron cuánto */
      if (n === 1 && !ns.has(1) && !i.medida && !(x && x.u === "u")) { i.cantidad = null; n = null; }
      ["cuanto_trae", "total"].forEach(k => { if (i[k] && !ns.has(r3(i[k]))) delete i[k]; });
      /* «sí, te mando»: la cantidad es la que pidieron */
      const pedida = () => p.hecho === "envio" && antes.some(t => dichos(t, f).some(q => Math.abs(q.n - n) < 0.002));
      if (n > 0 && n !== 1 && !igual && !ns.has(r3(n)) && !pedida()) no.push(`${num(n, n % 1 ? 2 : 0)} de ${i.producto}`);
    });
    if (sueltas.length && p.h !== "recibir") pon(`No dijeron la medida de ${lista(sueltas)}: revisa si son unidades o paquetes.`);
    if (no.length) pon(`En el mensaje no encuentro ${lista(no)}.`); return p;
  }
  /* Si en un registro de varios productos hay uno que no se entiende, lo demás no espera: ese queda aparte, con su pregunta */
  function partir(props) {
    props.slice().forEach(p => { if (p.estado !== "falta" || !p.confusos || !p.confusos.length || p.h === "recibir" || (p.args.items || []).length <= p.confusos.length) return; const es = i => p.confusos.includes(String(i.producto || "").trim()), malos = p.args.items.filter(es); if (!malos.length || malos.length === p.args.items.length) return; props.push(Object.assign({}, p, { id: p.id + "b", args: Object.assign({}, p.args, { items: malos }), duda: "", nota: "" })); p.args = Object.assign({}, p.args, { items: p.args.items.filter(i => !es(i)) }); });
    return ensayar(props);
  }
  let IDX = [];
  /* ¿Un mensaje que nadie anotó habla de un producto con cantidad? Entonces se muestra, para que no se pierda. */
  const cuentaAlgo = m => /\b(lleg(o|a|aron|ado)|recib(i|ido|imos|io)|vino|vinieron|complet[oa]s?|se (me |nos )?(cay|rompi|dan|reg|pudri|boto|acab|quem)[a-z]*|sobr(o|aron|ante)|manden|mandenme|necesit[a-z]+)\b/.test(norm(dichoEn(m)));
  function pareceMovimiento(m, idx) { const t = tokens(dichoEn(m)), con = new Set(t); return [...numerosEn(dichoEn(m))].length > 0 && idx.some(r => r.t.every(w => con.has(w))); }

  /* msjs ya transcritos (y las fotos ya leídas, con m.leida) → propuestas. o = { lugar, sitios, avance } */
  async function leerMensajes(msjs, o = {}) {
    const ms = relevantes(msjs), grupos = [], props = [], sitios = { fijos: o.sitios || {}, leidos: {} }, resumen = { agentes: {}, caja: [], revisar: [], fotos: [], sitios: [], hechos: 0 }; if (!ms.some(m => !m.leida)) return { props, resumen };
    /* tandas de un mismo día, de hasta 45 mensajes */
    ms.forEach(m => { const g = grupos[grupos.length - 1]; if (g && g.length < 45 && diaDe(g[0].t) === diaDe(m.t)) g.push(m); else grupos.push([m]); }); IDX = indice(Object.values(H.estado().prods)); let nh = 0;
    for (let k = 0; k < grupos.length; k++) {
      const g = grupos[k], antes = k ? grupos[k - 1].slice(-6) : [], cual = grupos.length > 1 ? ` (${k + 1} de ${grupos.length})` : ""; if (o.avance) o.avance(`El orquestador lee ${g.length} mensajes${cual}`);
      let { hechos, otros } = await orquestar(g, antes, o, sitios); const por = {};
      /* el auditor revisa si quedó fuera algún mensaje que habla de productos, llegadas o daños, y lo devuelve al orquestador una vez */
      { const en = new Set(hechos.flatMap(h => h.ms.map(m => m.i))), caja = new Set(otros.filter(x => x.es === "caja" || x.es === "foto").map(x => x.msj)), fuera = g.filter(m => !m.leida && !en.has(m.i) && !caja.has(m.i) && (pareceMovimiento(m, IDX) || cuentaAlgo(m))); if (fuera.length) { const x = await orquestar(g, antes, Object.assign({}, o, { fuera, yaHechos: hechos.map(h => h.que + " (" + h.ms.map(m => "#" + m.i).join(", ") + ")").join("; ") || "ninguno" }), sitios).catch(() => null); if (x) { const f = new Set(fuera.map(m => m.i)); hechos = hechos.concat(x.hechos.filter(h => h.ms.some(m => f.has(m.i)) && !h.ms.every(m => en.has(m.i)))); otros = otros.filter(z => !f.has(z.msj)).concat(x.otros.filter(z => f.has(z.msj))); } } }
      hechos.forEach(h => { h.n = ++nh; h.sitios = sitios; const k0 = g.indexOf(h.ms.find(m => g.includes(m))); h.antes = antes.concat(g.slice(0, Math.max(0, k0))).slice(-9); ubicar(h, sitios); });
      hechos = juntarConteos(hechos);
      /* si la compra ya salió de una foto, el mensaje que la cuenta va con la foto */
      const van = hechos.filter(h => { const f = h.tipo === "compra" && h.ms.find(m => m.leida); if (f) resumen.fotos.push({ h: f.h, ms: h.ms.filter(m => !m.leida) }); return !f; });
      van.forEach(h => (por[h.agente] = por[h.agente] || []).push(h)); const usados = Object.keys(por); usados.forEach(a => { resumen.agentes[a] = (resumen.agentes[a] || 0) + por[a].length; }); resumen.hechos += van.length;
      if (o.avance && usados.length) o.avance(`Trabajando${cual}: ${lista(usados.map(a => CORTO[a]))}`);
      await Promise.all(usados.map(async a => { let faltan = por[a]; for (let v = 0; v < 2 && faltan.length; v++) { const cs = await especialista(a, faltan, g, o); faltan.forEach(h => { const suyas = cs.filter(c => +c.hecho === h.n), c = suyas.find(x => x.herramienta === HECHO[h.tipo][0]) || suyas[0] || (faltan.length === 1 && cs.length === 1 ? cs[0] : null); if (c) h.c = c; }); faltan = faltan.filter(h => !h.c); } }));
      van.forEach(h => props.push(armar(h, h.c)));
      const enHecho = new Set(hechos.flatMap(h => h.ms.map(m => m.i))), es = {}; otros.forEach(x => { es[x.msj] = x.es; });
      g.forEach((m, n) => { if (m.leida || enHecho.has(m.i)) return; if (es[m.i] === "caja") resumen.caja.push(m); else if (es[m.i] === "foto") { const f = g.slice(Math.max(0, n - 4), n + 5).filter(x => x.leida).sort((x, y) => Math.abs(x.i - m.i) - Math.abs(y.i - m.i))[0]; if (f) resumen.fotos.push({ h: f.h, ms: [m] }); else resumen.revisar.push(m); } else if (es[m.i] === "duda" || pareceMovimiento(m, IDX)) resumen.revisar.push(m); });
    }
    ensayar(props); partir(props); const es = (p, x) => { const r = buscarProducto(IDX, x.producto || ""); return r && p.includes(r.id); }, atendido = p => p.hecho === "pedido" && p.estado === "falta" && (p.args.items || []).some(i => i.cantidad == null) && props.some(q => q.hecho === "envio" && q.t >= p.t && q.t - p.t < 12 * 3600000 && q.args.a === p.args.a && (q.args.items || []).some(i => p.args.items.some(k => { const r = buscarProducto(IDX, k.producto || ""); return r && es([r.id], i); }))); for (let k = props.length - 1; k >= 0; k--) if (atendido(props[k])) props.splice(k, 1);
    resumen.sitios = [...new Set(ms.map(m => m.de))].map(de => ({ de, n: autor(de), l: sitioDe(de, sitios) })); return { props: ensayar(props), resumen };
  }
  /* Lo que dijeron al mandar una foto se compara con lo que se leyó en ella */
  function unirFotos(props, resumen) {
    (resumen.fotos || []).forEach(f => props.filter(p => (p.msj || []).includes(f.h)).slice(0, 1).forEach(p => f.ms.forEach(m => { const t = dichoEn(m); if (!t || (p.origen || []).some(o => o.i === m.i)) return; p.origen.push({ i: m.i, de: m.de, t: m.t, tipo: m.tipo, texto: t }); p.msj.push(m.h); const tiene = new Set((p.args.items || []).flatMap(i => [i.cantidad, i.cuanto_trae, i.total].map(x => r3(x || 0)))), no = [...numerosEn(t)].filter(n => n > 1 && !tiene.has(n)); if (no.length && (p.args.items || []).length) p.duda = [p.duda, `El mensaje dice ${lista(no.map(n => num(n)))} y en la foto no veo ese número.`].filter(Boolean).join(" "); })));
    return props;
  }
  /* En la pantalla se puede cambiar desde dónde escribe alguien: sus registros se mueven a ese lugar */
  function mudar(props, de, antes, ahora) { const nA = antes && nomL(antes); props.forEach(p => { if (p.de !== de || p.estado === "guardado") return; p.lugar = ahora; ["de", "a", "lugar"].forEach(k => { if (nA && p.args[k] === nA) p.args[k] = nomL(ahora); }); }); return ensayar(props); }
  const cuando = (a, t) => { const m = String(a.fecha || "").match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return t; const f = Date.UTC(+m[1], +m[2] - 1, +m[3], 17); return Math.abs(f - t) > 400 * 86400000 || diaDe(f) === diaDe(t) || f > t + 86400000 ? t : f; };
  /* El nombre del contacto de WhatsApp → la persona del equipo */
  function autor(de) { const t = norm(de), ps = cfg().personas || []; for (const p of ps) if ([p.n, ...(p.ap || [])].some(x => { const n = norm(x); return n && (t === n || t.split(" ").includes(n) || (n.length > 4 && distancia(t.split(" ")[0], n, 1) <= 1)); })) return p.n; return de.replace(/^\+?[\d\s()-]{7,}$/, "").trim(); }
  let ns = 0;
  function propuesta(a, o) { const { herramienta, duda, agente, fecha, total_documento, iva, otros, ...args } = a; Object.keys(args).forEach(k => { if (args[k] === "" || args[k] == null || (k !== "items" && Array.isArray(args[k]) && !args[k].length)) delete args[k]; }); (args.items || []).forEach(i => { if (!i.medida) delete i.medida; if (!(i.cuanto_trae > 0)) delete i.cuanto_trae; if (!(i.total > 0)) delete i.total; }); if (args.proveedor) args.proveedor = enTitulo(args.proveedor); return Object.assign({ id: "p" + (++ns) + Math.random().toString(36).slice(2, 6), h: herramienta, args, agente, duda: duda || "" }, o); }

  /* ───────────── Fotos, facturas y PDF ───────────── */
  /* ¿La factura cuadra? Los renglones pueden venir con IVA o sin IVA. */
  function cuadra(items, iva, otros, total) { const s = items.reduce((x, i) => x + (i.total || 0), 0); if (!(total > 0) || !(s > 0) || items.some(i => !(i.total > 0))) return { ok: true, s }; const cerca = x => Math.abs(x - total) <= Math.max(0.06, total * 0.006); return { s, ok: [s, s + otros, s + iva, s + iva + otros, s * 1.15, (s + otros) * 1.15, s * 1.15 + otros].some(cerca) }; }
  async function leerDocumento(d, o = {}) {
    if (o.avance) o.avance("Leyendo " + (d.nombre || "el documento"));
    const r = await pedirIA({ sistema: SK.compras.texto + REGLAS_DOC + "\n\n" + comun(o.lugar) + "\n\nHoy es " + fechaLarga(Date.now()) + ".",
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: d.mime, data: d.data } }, { text: "Lee este documento." + (d.texto ? " Quien lo mandó escribió: «" + d.texto + "»." : "") }] }], herramientas: herramientasDe(["registrar", "contar"], true), modo: "ANY", pensar: "low", max: 8192 }, o.avance, "No se pudo leer");
    const props = llamadas(r).map(a => { const T = a.total_documento || 0, iva = a.iva || 0, otros = a.otros || 0, c = cuadra(a.items || [], iva, otros, T); if (T > 0 && a.herramienta === "registrar") a.total = T; const p = propuesta(Object.assign({ agente: "compras" }, a), { t: cuando(a, d.t || Date.now()), autor: d.autor || "", fuente: d.fuente || (d.mime === "application/pdf" ? "pdf" : "foto"), msj: d.h ? [d.h] : [], doc: d.nombre || "", origen: [{ de: d.autor || "", t: d.t || Date.now(), tipo: "imagen", texto: d.nombre || "" }] });
      if (!c.ok) p.duda = [p.duda, `Los renglones suman ${num(c.s, 2)} y el documento dice ${num(T, 2)}.`].filter(Boolean).join(" "); else if (T > 0) p.nota = `Total del documento: ${num(T, 2)}${iva ? ", con IVA de " + num(iva, 2) : ""}${otros ? (iva ? " y " : ", con ") + num(otros, 2) + " de transporte u otros" : ""}. Cuadra.`; return p; });
    ensayar(props); return { props: partir(props), nada: !props.length };
  }

  /* ───────────── Auditor: ensaya cada propuesta contra el inventario de ESE momento, sin guardar nada ───────────── */
  function ensayar(props) {
    const sim = []; let ver = 1; props.sort((a, b) => a.t - b.t);
    props.forEach(p => {
      ver++; const antes = sim.length, siempre = e => ["anula", "dato", "producto"].includes(e.tipo);
      const vista = Object.assign({}, ctx, { eventos: () => ctx.eventos().concat(sim).filter(e => e.t <= p.t + 60000 || siempre(e)), guardar: evs => { evs.forEach(e => sim.push(e)); ver++; }, ahora: () => p.t, version: () => ver, autor: () => p.autor, fuente: p.fuente, lugar: () => p.lugar || null, ponerLugar: null, alTomar: x => { p.tomado = x; }, extra: () => ({ msj: p.msj }) }); p.tomado = null;
      const X = crearHerramientas(vista); let r;
      const repetido = (p.msj || []).length && ctx.eventos().some(e => (e.msj || []).some(h => p.msj.includes(h)) && e.fuente === p.fuente && mismo(e, p)); if (repetido && !p.forzar) { p.estado = "repetido"; p.txt = "Este mensaje ya se registró antes."; return; }
      if (p.h === "recibir" && p.dicho) { IDX = indice(Object.values(H.estado().prods)); const la = p.args.lugar ? buscarLugar(cfg().lugares, p.args.lugar) : p.lugar || null; rechazoParcial(p.args, p.dicho, la, X); ceros(p.args, p.dicho, la, X); } /* «las tapas no vinieron» */
      try { r = X[p.h](Object.assign({}, p.args, { t: p.t })); if (!r.ok && r.requiere === "confirmar") { p.aviso = r.pregunta.replace(/\s*¿[^?]*\?\s*$/, ""); p.repite = (r.avisos || []).some(a => a.tipo === "repetido"); r = X[p.h](Object.assign({}, p.args, { t: p.t, confirmado: true })); } else p.aviso = ""; } catch (e) { r = { ok: false, pregunta: "No se pudo leer esta propuesta." }; }
      if (r.ok) { p.estado = p.repite ? "repetido" : p.aviso || p.duda ? "duda" : "ok"; p.txt = r.decir.replace(/^(Listo|Anotado): /, ""); p.txt = p.txt.charAt(0).toUpperCase() + p.txt.slice(1); p.falta = r.falta === "faltante" ? r.pregunta : ""; p.crea = sim.length - antes; p.evs = sim.slice(antes); p.pregunta = ""; }
      else { p.estado = "falta"; p.pregunta = r.pregunta || r.error; p.txt = ""; } p.confusos = r.ok ? [] : r.confusos || []; p.nuevo = r.ok ? "" : (r.noExiste || [])[0] || "";
    });
    return props;
  }
  const mismo = (e, p) => (p.h === "registrar" ? e.tipo === ({ envio: "envio", entrada: "entrada", merma: "merma", consumo: "consumo", preparacion: "preparacion", pedido: "pedido" })[p.args.tipo] : p.h === "contar" ? e.tipo === "conteo" : p.h === "recibir" ? e.tipo === "recepcion" : p.h === "resolver" ? e.tipo === "decision" : e.tipo === "aviso");

  /* Guarda las aprobadas, en orden de tiempo. Devuelve cuántas quedaron y cuáles no se pudieron. */
  function aprobar(props) {
    const hechas = [], no = []; let ver = 1; /* cada una se guarda mirando el inventario de su momento: un «llegó todo» de ayer recibe el envío de ayer */
    props.slice().sort((a, b) => a.t - b.t).forEach(p => {
      ver++; const real = Object.assign({}, ctx, { eventos: () => ctx.eventos().filter(e => e.t <= p.t + 60000 || ["anula", "dato", "producto"].includes(e.tipo)), ahora: () => p.t, version: () => ver + ctx.eventos().length, autor: () => p.autor, fuente: p.fuente, lugar: () => p.lugar || null, ponerLugar: null, extra: () => Object.assign({ msj: p.msj }, p.doc ? { archivo: p.doc } : {}, p.url ? { url: p.url } : {}) }); const X = crearHerramientas(real), n0 = ctx.eventos().length;
      const r = X[p.h](Object.assign({}, p.args, { t: p.t, confirmado: true })); if (r.ok) { hechas.push(p); p.estado = "guardado"; p.txt = r.decir; p.ids = ctx.eventos().slice(n0).map(e => e.id); } else { no.push(p); p.estado = "falta"; p.pregunta = r.pregunta; }
    });
    H.limpiar(); return { hechas, no };
  }

  /* ───────────── Auditor de fondo: lo que hay que mirar hoy ───────────── */
  function auditoria() {
    const st = H.estado(), t = ctx.ahora ? ctx.ahora() : Date.now(), r = [];
    st.diferencias.forEach(d => r.push({ nivel: 3, l: d.a, tipo: "diferencia", id: d.id, txt: `No llegó completo ${H.habla(d.a).a}: falta ${H.resumenItems(d.items)}. ¿Vuelve, llegó después o se perdió?` }));
    st.negativos.forEach(n => { if (st.visto[n.l][n.p] || st.conteos[n.l][n.p]) r.push({ nivel: 3, l: n.l, tipo: "negativo", p: n.p, txt: `${H.producto(n.p).n} ${H.habla(n.l).en} está en negativo (${H.cuanto(H.producto(n.p), n.q)}): falta registrar una entrada o hay que contar.` }); });
    st.transito.forEach(x => { const h = (t - x.t) / 3600000; if (h > 1.5) r.push({ nivel: h > 6 ? 3 : 2, l: x.a, tipo: "camino", id: x.id, txt: `Nadie confirma ${H.habla(x.a).en}: ${H.viaje(x, x.a)}.` }); });
    st.pedidos.forEach(x => { const h = (t - x.t) / 3600000; if (h > 2) r.push({ nivel: 2, l: x.de, tipo: "pedido", id: x.id, txt: `${x.resp || CAP(H.habla(x.a).art)} pidió ${H.resumenItems(x.queda)}${x.resp ? " para " + H.habla(x.a).art : ""} hace ${h > 24 ? Math.round(h / 24) + " días" : Math.round(h) + " horas"} y no se ha despachado.` }); });
    bajos(st, cfg()).forEach(b => r.push({ nivel: b.agotado ? 2 : 1, l: b.l, tipo: "bajo", p: b.p, txt: b.agotado ? `Se acabó ${H.nombreCorto(H.producto(b.p))} ${H.habla(b.l).en}.` : `${H.producto(b.p).n} ${H.habla(b.l).en}: quedan ${H.cuanto(H.producto(b.p), b.hay)} (mínimo ${H.cuanto(H.producto(b.p), b.min)}).` }));
    /* lo de hoy y ayer que quedó sin nombre se pide uno por uno; lo más viejo solo se cuenta */
    const sin = st.movs.filter(m => !m.ev.resp && !["producto", "pedido_fin"].includes(m.tipo) && t - m.t < 7 * 86400000), hoy = sin.filter(m => t - m.t < 36 * 3600000).slice(-6); hoy.slice().reverse().forEach(m => r.push({ nivel: 2, l: m.ev.en || m.ev.de || m.ev.a || (m.envio && m.envio.a), tipo: "sin_responsable", id: m.id, preg: H.pregunta(m).preg, txt: m.ev.auto ? `Nadie confirmó ${H.viaje(Object.assign({}, m.envio, { queda: m.envio.items }), "")}: falta quién lo recibió.` : `${horaDe(m.t)} ${H.describir(m, true)}: ${H.pregunta(m).falta}.` })); if (sin.length > hoy.length) r.push({ nivel: 1, tipo: "sin_nombre", txt: `${sin.length - hoy.length} ${sin.length - hoy.length === 1 ? "registro" : "registros"} de esta semana sin responsable.` });
    /* quién cambió o borró algo también se pide */
    st.movs.filter(m => m.ev.corrige).forEach(m => H.cambios(m.ev).filter(c => c.falta && t - c.t < 36 * 3600000).slice(0, 1).forEach(c => r.push({ nivel: 2, l: m.ev.en || m.ev.de || m.ev.a, tipo: "sin_responsable", id: c.id, preg: "¿Quién lo cambió?", txt: `${horaDe(c.t)} se cambió «${H.describir(m, true)}»${c.antes ? ", antes " + c.antes : ""}: falta quién lo cambió.` })));
    st.borrados.filter(b => !b.resp && t - b.t < 36 * 3600000).slice(-4).forEach(b => r.push({ nivel: 2, l: b.ev.en || b.ev.de || b.ev.a, tipo: "sin_responsable", id: b.id, preg: "¿Quién lo borró?", txt: `${horaDe(b.t)} se borró «${H.describir({ ev: b.ev, tipo: b.ev.tipo }, true)}»: falta quién lo borró.` }));
    cfg().lugares.forEach(l => { const c = Object.values(st.conteos[l.id] || {}); if (!c.length) return; const u = Math.max(...c.map(x => x.t)), d = Math.floor((t - u) / 86400000); if (d > 7) r.push({ nivel: 1, l: l.id, tipo: "conteo", txt: `${l.n} lleva ${d} días sin conteo.` }); });
    return r.sort((a, b) => b.nivel - a.nivel);
  }
  return { skills: SK, paraDecir, instruccionVoz, herramientasVoz, vocabulario, conversar, olvidar: () => { hist = []; hiloT = []; fraseHecha = null; dudaDe = ""; ultPreg = null; return H.nueva(); }, usar, usarEnVoz, vieneAqui, faltaNombre, comprobar, guardia, leerMensajes, leerDocumento, unirFotos, mudar, ensayar, aprobar, auditoria, autor, situacion };
}
