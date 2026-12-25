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
  function usar(n, a) { try { if (n !== "motivo" && !SK.voz.herramientas.includes(n) || typeof H[n] !== "function") return { ok: false, error: "Esa herramienta no existe." }; return H[n](a || {}); } catch (e) { console.error(e); return { ok: false, error: "Algo falló al registrar; pide que lo repitan." }; } }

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
  /* palabras de todos los días que se parecen a un apodo («mira» y «Mika», «trae» y «Tere»): solo valen si se dijeron tal cual */
  const COMUN = /^(mira|miren|bueno|listo|oye|oiga|hola|claro|dale|vale|manda|mando|trae|trajo|lleva|llevo|saca|saque|sale|van|viene|vino|hay|queda|quedan|para|pero|porque|porfa|rex|rexito|todo|toda|otra|otro|nada|bien|mal|esta|este|eso|esa|cada|caja|balde|kilo|litro|lata|funda|libra|mora|crema|leche|coco|tapa|local|bodega|cocina|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|anota|avisa|pide|ayer|hoy|ahora|luego|aqui|alla|ahi|completo|completa)$/;
  const loDijo = (n, t, suelto) => { const w = norm(t).split(" "), de = norm(n).split(" ")[0]; return formas(n).some(f => w.some(x => x === f || !COMUN.test(x) && (!suelto && f !== de && f.length < 5 ? suenaA(x) === suenaA(f) : suena(x, f)))); };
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
    /* pasó dos nombres y en esta frase solo se dijo uno: el otro es de la pregunta anterior */
    if (n === "responsable" && a.envia && a.nombre && oyo) { const N = H.persona(a.nombre), E = H.persona(a.envia); if (N && N === E) delete a.envia; else if (N && E) { const dN = loDijo(N, oyo, true) || loOyo(N, oyo, oyo), dE = loDijo(E, oyo, true) || loOyo(E, oyo, oyo); if (dE && !dN) { delete a.nombre; return null; } if (dN && !dE) delete a.envia; } }
    if (n === "responsable" && a.envia && t) { const e = H.persona(a.envia); if ((cfg().personas || []).some(z => z.n === e) && !loOyo(e, todo, oyo) && !/^(el|la) mism[oa]/.test(norm(a.envia)) && !(dudaDe === e && AFIRMA.test(norm(oyo)))) { /* el agente entendió «Judi» y la transcripción dice «Cuti»: se pregunta por ese nombre */ if (!a.nombre && oyo && norm(oyo).split(" ").length <= 4) { const o = H.parecido(oyo); if (o !== e) { dudaDe = o ? "" : e; return { ok: false, pregunta: `¿Dijiste ${e}${o ? " o " + o : ""}?`, oido: true, pista: "Llama otra vez a responsable con el nombre que confirmen, en envia." }; } } else delete a.envia; } if (!a.nombre && !a.envia) return { ok: false, pregunta: "¿Quién lo envió?", oido: true }; if (!a.nombre) return null; }
    if (n === "responsable") { /* contestaron un nombre; si es la misma frase del registro y ahí no está, nadie lo dijo todavía */
      if (x && oyo && fraseHecha === norm(oyo) && !loDijo(x, oyo) && !PRESENTA.test(norm(oyo))) return { ok: false, pregunta: "¿Quién es el responsable?", oido: true };
      /* los dos oídos no coinciden (el agente entendió «Saúl» y la transcripción dice «para»): se pregunta, no se adivina */
      const antes = dudaDe; dudaDe = ""; if (x && t && (cfg().personas || []).some(z => z.n === x) && !loOyo(x, todo, oyo) && !(antes === x && AFIRMA.test(norm(oyo))) && !(x === H.ultimoResponsable() && /\b(mism[oa]|tambien|igual)\b/.test(norm(oyo)))) { const o = H.parecido(oyo); if (o !== x) { if (norm(oyo).split(" ").length > 4) return { ok: false, pregunta: "¿Quién es el responsable?", oido: true }; if (!o) dudaDe = x; return { ok: false, pregunta: `¿Dijiste ${x}${o ? " o " + o : ""}?`, oido: true, pista: "Llama otra vez a responsable con el nombre que confirmen." }; } } return null;
    }
    if (t && a.persona && (n === "despachar" || n === "registrar")) { const q = H.persona(a.persona); if (q && formas(q).some(f => new RegExp("\\b(?:soy|habla|lo lleva|los lleva|la lleva|las lleva|lo envia|los envia|lo manda|los manda|va con) (?:el |la |don |dona )?" + f + "\\b").test(t)) && !recibe(q, t)) { if (!a.responsable) a.responsable = q; delete a.persona; } }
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
  /* «una funda de Oreo»: ahí «funda» es el empaque, no las fundas para llevar */
  const ENVASE = /^(funda|caja|lata|balde|paquete|frasco|saco|bulto|canasto|cubeta|botella|galon|tarro|bandeja|bolsa)$/, sueltaEn = (w, t) => new RegExp(`\\b${w}(?:e?s)?\\b(?! de\\b)`).test(t);
  const nombrados = (oyo, claros) => { const t = norm(oyo || ""), con = new Set(tokens(oyo || "")); return [...new Set(indice(Object.values(H.estado().prods)).filter(r => r.f.length > 2 && r.t.every(w => con.has(w)) && !(r.t.length === 1 && ENVASE.test(r.t[0]) && (claros || !sueltaEn(r.t[0], t)))).map(r => r.id))]; };
  /* el agente escribió mal un producto («Hueos») y la transcripción sí lo trae: vale lo que se oyó */
  function losDichos(a, oyo) { if (!oyo || !(a.items || []).length) return; const idx = indice(Object.values(H.estado().prods)), va = i => H.estado().prods[i.producto] ? i.producto : (r => r && (r.id || (r.empate || []).length && "?"))(buscarProducto(idx, i.producto || "")), mal = a.items.filter(i => !va(i)); if (mal.length !== 1) return; const ya = new Set(a.items.map(va)), M = nombrados(oyo, true).filter(p => !ya.has(p)); if (M.length === 1) mal[0].producto = M[0]; }
  /* «dos fundas de azúcar», y el agente escribió «azúcar impalpable»: si lo que puso nadie lo nombró y ahí hay otro producto dicho con esa misma cantidad, vale lo que se dijo */
  function elNombrado(a, oyo) {
    if (!oyo || !(a.items || []).length) return; const N = nombrados(oyo, true); if (!N.length) return; const id = i => { const { x } = formasDe(i.producto); return x ? x.id : ""; }, CRUDO = { chantilly: "crema_reex", choco_negro: "choco_derretido" };
    a.items.forEach(i => { const x = id(i), c = numero(i.cantidad); if (!x || N.includes(x) || N.includes(CRUDO[x]) || !(c > 0)) return; const v = N.filter(p => !a.items.some(z => z !== i && id(z) === p) && dichos(oyo, formasDe(p).f).some(d => Math.abs(d.n - c) < 0.002)); if (v.length === 1) i.producto = v[0]; });
  }
  /* «las servilletas que piden están un poco mojadas», dicho por quien las tiene que mandar: no es corregir el pedido, es una observación para el envío */
  const QUEPIDEN = /\b(que|lo que) (me |nos |le |les |te )?(esta[n]? )?(pid[a-z]*|solicit[a-z]*|quier[a-z]*|necesit[a-z]*)\b/;
  const deLoQuePiden = (n, a, oyo) => n === "corregir" && !!a.observacion && !(a.items || []).length && !/anul|borr|elimin/.test(norm(a.que || "")) && QUEPIDEN.test(norm(oyo || "")) && H.estado().pedidos.some(p => p.de === ctx.lugar());
  const YA_SALE = /\b(mand[a-z]*|envi[a-z]*|despach[a-z]*|llev[a-z]*|sale|salen|sali[a-z]*|sac[oa]|saque|va|van|ahi (te|le|les)|list[oa]s?|ya estan?|entreg[a-z]*)\b/;
  function guardia(n, a, oyo, hilo) {
    if (n === "consultar") { afinar(a, oyo); return null; } IDX = indice(Object.values(H.estado().prods)); losDichos(a, oyo);
    /* «¿Vuelve, viene después o se perdió?» … «sí, así es»: eso no contesta cuál de las tres */
    if (n === "resolver" && oyo && /^(?:(?:si+|no|claro|ok|okey|correcto|exacto|eso|asi es|esta bien|bueno|ya|listo|dale|aja|perfecto|de acuerdo|por favor|rex) ?)+$/.test(norm(oyo))) return H.resolver({ diferencia: a.diferencia, como: "" }); if (["registrar", "contar", "recibir"].includes(n)) elNombrado(a, oyo);
    if (oyo && a.confirmado && !AFIRMA.test(norm(oyo))) a.confirmado = false; /* nadie dijo que sí */
    /* «…, soy Luis» no es una observación */
    ["observacion", "novedad"].forEach(k => { if (a[k] && /^(?:(?:hola|yo|aqui|habla|les habla|lo|la|los|las|se) )*(?:soy|habla|es|de parte de|(?:envi|mand|llev|entreg|sac)(?:a|o)|trae|trajo|recib(?:e|io)) (?:la |el |yo |don |dona )?[a-z]+(?: [a-z]+)?$/.test(norm(a[k])) && (cfg().personas || []).some(p => formas(p.n).some(f => norm(a[k]).split(" ").includes(f)))) delete a[k]; });
    /* de dónde lo trajeron, solo si lo dijeron o si contestaron que sí a esa pregunta */
    if (oyo && a.sale_de && n === "registrar") { const t = norm([hilo, oyo].filter(Boolean).join(" . ")); if (!/\b(bodega|produccion|local|proveed[a-z]*|compr[a-z]*|mercado|aqui|ahi|alli|estaba[a-z]*|habia[a-z]*|traj[a-z]*|traid[a-z]*|vin[a-z]+|sac[a-z]+|saque)\b/.test(t) && !AFIRMA.test(t)) delete a.sale_de; }
    if (oyo && (n === "gasto" || n === "cierre_caja" || (n === "corregir" && a.fecha))) laFecha(n, a, [hilo, oyo].filter(Boolean).join(" . "));
    if (oyo) loQueYaDijo(n, a); if (oyo) elLugar(n, a, [hilo, oyo].filter(Boolean).join(" . "));
    if (CAMBIA.has(n)) { const p = elNombre(n, a, oyo, hilo); if (p) return p; }
    /* «las servilletas que piden…»: de varios pedidos, el que tiene ese producto */
    if (n === "despachar" && !a.persona && !a.a && oyo) { const M = new Set(nombrados(oyo)), ps = H.estado().pedidos.filter(p => p.queda.some(q => M.has(q.p) || M.has(({ chantilly: "crema_reex", choco_negro: "choco_derretido" })[q.p]))); if (ps.length === 1) a.pedido = ps[0].id; }
    /* «los dos baldes que piden están con la frutilla pequeña»: contaron cómo están, no que ya salieron */
    if (n === "despachar" && a.observacion && oyo && !YA_SALE.test(norm(oyo))) a.consulta = true;
    if (!oyo || !["registrar", "contar", "recibir", "corregir"].includes(n)) return null; IDX = indice(Object.values(H.estado().prods)); const todo = [hilo, oyo].filter(Boolean).join(" . "), t = norm(oyo), tp = norm(a.tipo), lug = (n === "registrar" ? (tp === "entrada" ? a.a || "bodega" : tp === "envio" ? a.de : tp === "pedido" ? a.de || "bodega" : a.de || a.a) : a.lugar) || "", l = buscarLugar(cfg().lugares, lug) || ctx.lugar(), enBodega = l ? tipoL(l) === "bodega" : true, seCorrige = /\b(digo|perdon|mejor dicho|o sea|corrijo|equivoque|no)\b/.test(t), preg = [];
    /* «…del proveedor, soy Ana» suena a «Soriana» */
    if (a.proveedor) { const p = norm(a.proveedor).replace(/ /g, ""), q = (cfg().personas || []).find(x => [x.n, ...(x.ap || [])].some(z => { const m = norm(z).replace(/ /g, ""), pre = p.slice(0, -m.length); return m.length > 2 && p.endsWith(m) && /^so/.test(pre) && pre.length <= 4 && distancia(pre, "soy", 2) <= 2; })); if (q) { a.responsable = a.responsable || q.n; delete a.proveedor; } }
    /* A quién se le pide y para quién es, como lo dijeron: «pídele a producción…», «haz un pedido de dos cajas a la bodega», «necesito leche de la bodega»,
       «que la bodega me mande…» · «producción necesita leche» es al revés: el pedido es para producción */
    if (n === "registrar" && norm(a.tipo) === "pedido") {
      const LUG = "(?:la |el |los de |los chicos de )?([a-z]+(?: (?:de )?[a-z0-9]+)?)", lug = (re, no) => { const R = new RegExp(re.replace("LUG", LUG), "g"); for (let m; (m = R.exec(t)); R.lastIndex = m.index + 1) { const x = buscarLugar(cfg().lugares, m[1]) || buscarLugar(cfg().lugares, m[1].split(" ")[0]); if (x && x !== no) return x; } return null; }, aqui = ctx.lugar(), M = "(?:me |nos |le |les )?(?:mand|envi|trai|traig|pas|despach|sum)[a-z]*";
      const pide = lug(`\\bLUG (?:pide|piden|necesita|necesitan|quiere|quieren|solicita|solicitan|esta pidiendo|estan pidiendo)\\b`) || lug("\\bpara LUG"), da = lug(`\\b(?:pide(?:le|les|lo|selo|selos|sela|selas)?|pidele|dile|diles|encarga(?:le)?|solicita(?:le)?|avisale|que) al? LUG`, pide) || lug(`\\bque LUG ${M}\\b`, pide) || (/\b(ped[a-z]+|pid[a-z]+|solicit[a-z]+|encarg[a-z]+|necesit[a-z]+|falta[a-z]*|quier[a-z]+)\b/.test(t) ? lug("(?<!local )\\b(?:al?|del?|desde) LUG(?= |$)", pide || aqui) : null);
      if (da && da !== pide && (da !== aqui || pide)) { a.de = nomL(da); a.a = nomL(pide || (aqui && aqui !== da ? aqui : buscarLugar(cfg().lugares, a.a || "")) || da); if (buscarLugar(cfg().lugares, a.a) === da) delete a.a; else a.claro = true; }
    }
    /* «cinco fundas de azúcar para los chicos de producción, están golpeadas»: se mandan así, no se botaron */
    const danado = a.danado; delete a.danado; if (n === "registrar" && tp === "merma" && !danado && !/\b(dan[ao][a-z]*|bot[a-z]+|pudr[a-z]*|podrid[a-z]*|romp[a-z]*|rot[oa]s?|cay[a-z]*|perd[a-z]*|echo|echaron|venc[a-z]*|tir[a-z]+|merma|mal[oa]?s?)\b/.test(t)) { const m = t.match(/\b(?:para|hacia|a|al) (?:la |el |los de |los chicos de )?([a-z]+(?: (?:de )?[a-z0-9]+)?)/), para = m && (buscarLugar(cfg().lugares, m[1]) || buscarLugar(cfg().lugares, m[1].split(" ")[0])), aqui = ctx.lugar(); if (para && aqui && para !== aqui) { a.tipo = "envio"; a.a = nomL(para); a.de = nomL(aqui); } }
    /* «saqué dos paquetes de servilletas para producción», dicho en la bodega: van hacia allá, no se gastaron */
    if (n === "registrar" && tp === "consumo" && /\b(saqu?[eo]|saca(mos|ron|r|n)?|llev[a-z]*|mand[a-z]*|envi[a-z]*|despach[a-z]*|pas[eo])\b/.test(t) && !/\b(gast|us|consum|ocup|emple|acab|termin)[a-z]*\b/.test(t)) { const m = t.match(/\b(?:para|hacia|a|al) (?:la |el |los de |los chicos de )?([a-z]+(?: (?:de )?[a-z0-9]+)?)/), para = m && (buscarLugar(cfg().lugares, m[1]) || buscarLugar(cfg().lugares, m[1].split(" ")[0])), aqui = buscarLugar(cfg().lugares, a.de || "") || ctx.lugar(); if (para && aqui && para !== aqui) { a.tipo = "envio"; a.a = nomL(para); a.de = nomL(aqui); }
      /* «voy a sacar un frasco de vainilla», en la bodega y sin decir a dónde: sale para otro lugar, y se pregunta a cuál. Lo de limpieza sí se puede gastar ahí mismo */
      else if (!para && aqui && tipoL(aqui) === "bodega" && /\b(sac[a-z]+|saqu[a-z]+|llev[a-z]*|mand[a-z]*|envi[a-z]*|despach[a-z]*)\b/.test(t) && !(a.items || []).some(i => { const { x } = formasDe(i.producto); return x && x.cat === "limpieza"; })) { a.tipo = "envio"; a.de = nomL(aqui); delete a.a; } }
    /* «crema» y «chocolate» a secas son lo ya preparado (en la bodega, el sistema sabe que son la de batir y la cobertura) */
    aSecas(a.items, todo);
    /* «veintitrés vasos», sin decir cuáles, y el agente escogió los Medium: se pregunta */
    if (!a.confirmado) { const dichosP = new Set(nombrados(todo)); for (const i of a.items || []) { const { x } = formasDe(i.producto), w = x && !dichosP.has(x.id) ? tokens(x.f || x.n)[0] : "", r = w && new RegExp(`\\b${w}(?:e?s)?(?= (?:y|e|o|u|para|al?|del?|que|en|se|ya|con|por|porque|pero|nada|mas|no|soy|lo|la|los|las|el|un|una|dos|tres|hoy|ayer|gracias)\\b|$)`).test(norm(todo)) ? buscarProducto(IDX, w) : null; /* «vasos Maine» sí dijo cuáles, aunque se transcribió mal */ if (!r || r.empate.length < 2 || !r.empate.includes(x.id) || r.empate.some(p => dichosP.has(p))) continue; if (n === "recibir" && H.estado().transito.filter(z => !l || z.a === l).flatMap(z => z.queda).filter(q => r.empate.includes(q.p)).length === 1) continue; return { ok: false, pregunta: `¿Cuáles: ${r.empate.slice(0, 3).map(p => H.nombreCorto(H.producto(p))).join(" o ")}?`, oido: true }; } }
    /* «manda crema al local», sin decir cuánta, y el agente puso 1: se pregunta cuánto, no «¿1 qué?» */
    if ((n === "registrar" || n === "contar") && !a.confirmado && !numerosEn(todo).size && !/\b(un|una|uno|otr[oa]s?|mism[oa]s?|igual|medio|media|mitad|par|docena|tod[oa]s?|cada)\b/.test(norm(todo))) (a.items || []).forEach(i => { const f = formasDe(i.producto); if (numero(i.cantidad) === 1 && !dichos(todo, f.f).length && !sinCerrar.some(z => cuandoE() - z.t < 120000 && dichos(z.oyo, f.f).some(d => d.n === 1))) delete i.cantidad; });
    /* «son más», sin decir cuántos: el agente no puede sumar por su cuenta */
    if (n === "corregir" && /\b(mas|menos|otr[oa]s)\b/.test(t) && !numerosEn(oyo).size) { const i = (a.items || []).find(z => numero(z.cantidad) > 0); if (i) { const { x } = formasDe(i.producto); return { ok: false, pregunta: `¿Cuánto es en total de ${x ? H.nombreCorto(x) : i.producto}?`, oido: true }; } }
    if (n === "recibir") { loQueNoEs(a, oyo, hilo); rechazoParcial(a, oyo, l); ceros(a, oyo, l); losQueFaltan(a, oyo, l); comoEsta(a, oyo, l); }
    if (n === "registrar" && !a.confirmado) yaEstaba(a, oyo);
    /* «llegó un racimo de guineo de Bodega Central», dicho en la bodega: ese es el proveedor, no el lugar de donde lo mandan */
    if (n === "recibir" && a.de && l && buscarLugar(cfg().lugares, a.de) === l) { const m = String(oyo).match(/\bde ((?:do[nñ]a? )?(?:[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ ?){1,3})/g), q = (m || []).map(x => x.slice(3).trim()).filter(x => !buscarProducto(IDX, x) && x.length > 3).pop(); delete a.de; if (q) a.proveedor = a.proveedor || q; }
    /* «llegaron diez cajas de vasos» en la bodega, sin ningún envío en camino: es una compra que entra */
    if (n === "recibir" && l && tipoL(l) === "bodega" && !a.no_aceptado && !a.de && (a.items || []).some(i => numero(i.cantidad) > 0) && !H.estado().transito.some(z => z.a === l)) { const b = { tipo: "entrada", a: nomL(l), items: a.items, responsable: a.responsable, observacion: a.novedad, proveedor: a.proveedor }; return guardia("registrar", b, oyo, hilo) || usar("registrar", b); }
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
      if (i.restado) { delete i.restado; return; }
      { const { x } = formasDe(i.producto), w = singular(norm(i.medida || "").split(" ")[0] || ""); if (w && x && x.u === "u" && w === singular(norm(x.f || x.n).split(" ")[0]) && !(x.e || []).some(e => singular(norm(e[0])) === w)) delete i.medida; } /* «tres vasos de vasos grandes»: son tres vasos */
      const c = numero(i.cantidad), { x, f } = formasDe(i.producto), u = x ? x.u === "u" : false; let ds = dichos(oyo, f); if (!ds.length && hilo) ds = dichos(hilo, f); const va = ds.filter(d => c != null && igualDe(x, d, c, i.medida)), d = va.find(z => z.m) || va[0];
      /* «llegaron tres baldes, uno muy maduro» → 2 y 1: los renglones del mismo producto se suman antes de comparar */
      if (!d && x && c != null) { const mios = (a.items || []).filter(z => { const o = formasDe(z.producto).x; return o && o.id === x.id; }); if (mios.length > 1) { const t = mios.reduce((k, z) => k + (real(x, numero(z.cantidad), z.medida || i.medida) || 0), 0); if (ds.some(z => { const q = real(x, z.n, z.m || i.medida); return q != null && Math.abs(q - t) <= Math.max(0.002, 0.01 * t); })) return; } }
      if (d && Math.abs(d.n - c) > 0.002) return; /* 700 gramos = 0,7 kilos */
      if (d && d.m) { if (!i.medida || (!medidaEn(d.m, i.medida) && !(seCorrige && medidaEn(oyo, i.medida)))) i.medida = d.m; return; }
      const cuales = () => { const w = singular(norm(i.medida).split(" ")[0]); preg.push(`¿Son ${num(c, 0)} ${c === 1 ? "unidad" : "unidades"} o ${num(c, 0)} ${plural(w, c)} de ${H.nombreCorto(x)}?`); };
      if (d) { if (i.medida && n !== "corregir" && canonico(i.medida) !== "unidad") { /* de la bodega nadie saca tres vasos sueltos: se pregunta */ if (enBodega && u && c <= 12 && Math.min(...(x.e || []).map(e => e[1]).filter(v => v > 1), Infinity) >= 50 && isFinite(Math.min(...(x.e || []).map(e => e[1]).filter(v => v > 1), Infinity))) return cuales(); delete i.medida; } return; }
      if (c === 0 && n === "contar" && ds.length && ds.every(z => z.n > 0)) { const z = ds.find(q => q.m) || ds[0]; preg.push(`¿No queda nada de ${x ? H.nombreCorto(x) : i.producto}, o hay ${num(z.n, z.n % 1 ? 2 : 0)}${z.m ? " " + plural(z.m, z.n) : ""}?`); return; }
      /* el mismo producto con otro número: uno de los dos oyó mal */
      const otro = ds.find(z => !z.sup && (!u || Number.isInteger(z.n))); if (otro && c > 0 && !numerosEn(oyo).has(r3(c)) && !seCorrige) { const nom = x ? H.nombreCorto(x) : i.producto; preg.push(`¿Fueron ${num(c, c % 1 ? 2 : 0)} o ${num(otro.n, otro.n % 1 ? 2 : 0)} de ${nom}?`); return; }
      if (i.medida && u && n !== "corregir" && norm(todo).split(" ").length > 2 && !medidaEn(todo, i.medida) && canonico(i.medida) !== "unidad") {
        if (!enBodega) delete i.medida; /* en los locales, los vasos y las aguas se cuentan de uno en uno */
        else if (ds.length || f.some(z => { const w = tokens(z), con = new Set(tokens(oyo)); return w.length && w.every(q => con.has(q)); })) cuales();
      }
    });
    return preg.length ? { ok: false, pregunta: preg[0], oido: true } : null;
  }
  /* Una llegada contada sin cantidades ni productos: «ya llegó, pero una caja está abierta» no trae un producto «caja», y «llegó todo, aunque mojado» no trae números */
  const NO_RECIBE = /\bno (?:(?:te |se |me |nos )?(?:lo |la |los |las )?|vamos a |voy a |quiero |queremos )(?:acept|recib)[a-z]*\b|\bno (?:lo |la |los |las )?(?:quiero|queremos|deseo) es[oea]s?\b|\bdevuel[a-z]*\b|\brechaz[a-z]*\b|\bque se (?:lo |la |los |las )?lleven\b/, NADA_AUN = /\bno (?:he|hemos|ha|han)\b|\bno (?:me |nos )?recib[a-z]* nada\b|\b(?:todavia|aun)\b/, MALO = /\b(abiert|dana|danad|podrid|mal|rot|golpead|vencid|huele|oli|mojad|sucio|no es lo que|equivocad|incomplet|aplastad)[a-z]*\b/;
  function loQueNoEs(a, oyo, hilo) {
    const t = norm(oyo), todo = [hilo, oyo].filter(Boolean).join(" . "), notas = []; if (!a.no_aceptado && NO_RECIBE.test(t) && !NADA_AUN.test(t) && (/acept|devuel|rechaz|lleven/.test(t) || MALO.test(t))) { a.no_aceptado = true; delete a.todo_bien; } if (a.no_aceptado && !a.novedad) { { const m = String(oyo).match(/(?:porque|,|\.|;)\s*(?!soy|la |lo |recib)([^,.;]{4,80})/i); if (m && MALO.test(norm(m[1]))) a.novedad = m[1].trim(); } }
    if (!(a.items || []).length || a.confirmado || AFIRMA.test(t) && t.split(" ").length <= 3) return; const dichas = numerosEn(todo); a.items = a.items.filter(i => { const { x } = formasDe(i.producto), c = numero(i.cantidad), cero = c === 0 && !/\b(no|nada|falt[a-z]*|sin|ningun[oa]?|cero|incomplet[a-z]*|perd[a-z]*|rob[a-z]*|cay[a-z]*)\b/.test(norm(todo)) /* «un poco golpeada la frutilla» no es que no llegó */, pack = !x && /^(caja|funda|lata|balde|paquete|frasco|saco|bulto|canasto|cubeta|botella|unidad|uno|una|algo|todo|pedido|envio)$/.test(singular(norm(i.producto || "").split(" ")[0] || "")), inventado = x && c > 0 && !dichas.size && !/\b(un|una|uno|medio|media|mitad|par|docena)\b/.test(norm(todo)); /* «ya llegó el Güitig» no dice cuántos: el número lo puso el agente */ if (!pack && !inventado && !cero) return true; if (i.nota && !(a.novedad && norm(a.novedad).includes(norm(i.nota)))) notas.push(pack && c > 0 ? `${num(c, 0)} ${plural(norm(i.producto).split(" ")[0], c)} ${i.nota}` : i.nota); return false; });
    if (!a.items.length) { delete a.items; delete a.faltante; if (!a.no_aceptado) a.todo_bien = true; } if (notas.length && !a.novedad) a.novedad = notas.join(". ");
  }
  /* El agente a veces pone otro lugar porque vio algo pendiente ahí. Si nadie lo nombró, es el lugar donde está este equipo */
  const nombraLugar = (id, texto) => { const l = cfg().lugares.find(x => x.id === id), t = " " + norm(texto) + " "; return !!l && ([l.n, ...(l.sin || [])].some(f => { const w = norm(f).replace(/^(la|el|los|las|a|en) /, ""); return w.length > 2 && t.includes(" " + w + " "); }) || norm(l.n).split(" ").some(w => w.length > 3 && !/^(local|segundo|primer|nuevo|viejo)$/.test(w) && t.includes(" " + w + " "))); };
  function elLugar(n, a, todo) {
    const aqui = ctx.lugar(); if (!aqui || !norm(todo)) return; const l = x => x ? buscarLugar(cfg().lugares, x) : null, ajeno = x => { const id = l(x); return !!id && id !== aqui && !nombraLugar(id, todo); }, tp = norm(a.tipo || "");
    if (/^(recibir|contar)$/.test(n)) { if (ajeno(a.lugar)) delete a.lugar; } else if (n === "registrar") { if (/^(merma|consumo|preparacion)$/.test(tp)) { if (ajeno(a.de)) a.de = nomL(aqui); if (ajeno(a.a)) delete a.a; } else if (tp === "envio" && ajeno(a.de)) a.de = nomL(aqui); else if (tp === "entrada") { if (ajeno(a.a)) delete a.a; if (a.de && l(a.de)) delete a.de; } else if (tp === "pedido" && ajeno(a.a) && l(a.de) !== aqui) a.a = nomL(aqui); }
    else if (n === "despachar" && ajeno(a.de)) delete a.de;
  }
  /* «sí» después de una pregunta: el agente repite la orden y a veces se olvida de la observación o del nombre que ya habían dicho */
  function loQueYaDijo(n, a) {
    const p = a.confirmado ? sinCerrar.filter(z => z.n === n && norm(z.a.tipo) === norm(a.tipo) && cuandoE() - z.t < 120000).pop() : null; if (!p) return; ["observacion", "novedad", "responsable", "envia", "proveedor", "total", "pagado_con", "a", "de", "sale_de"].forEach(k => { if ((a[k] == null || a[k] === "") && p.a[k] != null && p.a[k] !== "") a[k] = p.a[k]; });
    if (!(a.items || []).length && (p.a.items || []).length) a.items = p.a.items.map(i => Object.assign({}, i)); else (a.items || []).forEach(i => { const o = (p.a.items || []).find(z => norm(z.producto) === norm(i.producto)); if (o) ["nota", "total", "cuanto_trae", "trae_en"].forEach(k => { if (i[k] == null && o[k] != null) i[k] = o[k]; }); });
  }
  /* «manda seis paquetes de servilletas» … «y también tres kilos de Oreo», y el agente vuelve a mandar las servilletas: solo se anota lo nuevo */
  function yaEstaba(a, oyo) {
    if (!(a.items || []).length || a.items.length < 2) return; const st = H.estado(), t = cuandoE(), dicho = new Set(nombrados(oyo)), l = x => x ? buscarLugar(cfg().lugares, x) : null, hace = st.movs.filter(m => t - m.t < 180000 && m.tipo === norm(a.tipo) && (!a.a || !m.ev.a || l(a.a) === m.ev.a)), quedan = a.items.filter(i => { const { x } = formasDe(i.producto); if (!x || dicho.has(x.id) || dicho.has(({ chantilly: "crema_reex", choco_negro: "choco_derretido", crema_reex: "chantilly", choco_derretido: "choco_negro" })[x.id])) return true; const q = medir(x, numero(i.cantidad), i.medida || (x.u === "u" ? "unidad" : "")).q; return !hace.some(m => (m.ev.items || []).some(z => z.p === x.id && Math.abs(z.q - q) < 0.002)); }); if (quedan.length && quedan.length < a.items.length) a.items = quedan;
  }
  /* «llegó incompleto, faltan cinco fundas de leche»: lo que llegó es lo que salió menos eso. La resta la hace el código */
  function losQueFaltan(a, texto, l, X = H) {
    if (a.no_aceptado) return; const m = norm(texto).match(/\bfalt(?:a|an|o|aron|aba|aban)\b(.*)$/); if (!m || !numerosEn(m[1]).size && !/\b(un|una|uno)\b/.test(m[1])) return; const tr = X.estado().transito.filter(z => (!l || z.a === l) && (!a.envio || z.id === a.envio)), solo = tr.length === 1 && tr[0].queda.length === 1;
    tr.forEach(z => z.queda.forEach(q => { const x = H.producto(q.p), f = [x.n, x.f || "", ...(x.sin || []), ...(x.id === "chantilly" ? ["crema"] : x.id === "choco_negro" ? ["chocolate"] : [])].filter(Boolean), d = dichos(m[1], f)[0] || (solo && !nombrados(m[1].replace(new RegExp(`\\b${singular(norm(q.e || "nada"))}(?:e?s)?\\b`, "g"), " ")).length ? (n => n != null ? { n, m: medidaDeNumero(m[1], n) } : null)([...numerosEn(m[1])][0]) : null); if (!d) return;
      const w = d.m || (q.e && q.e !== "unidad" ? q.e : ""), k = medir(x, d.n, w || (x.u === "u" ? "unidad" : "")).q; if (!(k > 0) || k >= q.q + 0.001) return; const queda = r3(q.q - k), igual = q.e && q.n != null && q.q > 0 ? r3(queda / (q.q / q.n)) : null, ya = (a.items || []).find(i => { const r = formasDe(i.producto).x; return (r && r.id === q.p) || i.producto === q.p; }), pon = ya || {}; Object.assign(pon, { producto: q.p, cantidad: igual != null ? igual : queda, medida: igual != null ? (q.e === "unidad" ? "" : q.e) : { kg: "kilos", L: "litros", u: "" }[x.u], restado: true }); if (!ya) (a.items = a.items || []).push(pon); a.todo_bien = false; }));
  }
  /* «llegaron las dos cajas, pero una está abierta»: ese «una» dice cómo está, no cuánto llegó */
  const ESTADO = /\b(abiert|dana|danad|podrid|rot|golpead|aplastad|vencid|mojad|humed|suci|madur|verd|pequen|chiquit|derretid|destapad|regad|chorread|virad|hinchad|oxidad|malograd|maltratad|mal|fe)[a-z]*\b/, NO_VINO = /\bno (?:me |nos |se )?(?:lleg|vin|traj|mand|env|est)[a-z]*\b|\b(?:falt[a-z]*|solo|solamente|apenas|unicamente|nomas|incomplet[a-z]*)\b/;
  function comoEsta(a, texto, l) {
    if (a.no_aceptado || !(a.items || []).length || NO_VINO.test(norm(texto))) return; const un = (f, c) => numerosEn(f).has(r3(c)) || c === 1 && /\b(un|una|uno)\b/.test(f), trozos = norm(String(texto).replace(/[.,;\n]+/g, " PUNTO ").replace(/\b(pero|aunque|solo que|y (?=(?:un|una|uno|dos|tres|cuatro|cinco|\d)\b))/gi, " PUNTO ")).split(" punto "), malos = trozos.filter(f => ESTADO.test(f)); if (!malos.length) return; const resto = trozos.filter(f => !malos.includes(f));
    const tr = H.estado().transito.filter(z => (!l || z.a === l) && (!a.envio || z.id === a.envio)), de = i => { const { x } = formasDe(i.producto); return x ? tr.flatMap(z => z.queda).find(q => q.p === x.id || q.p === ({ crema_reex: "chantilly", choco_derretido: "choco_negro" })[x.id]) : null; }, mide = (i, q) => { const x = H.producto(q.p), v = medir(x, numero(i.cantidad), i.medida || (q.e && q.e !== "unidad" ? q.e : x.u === "u" ? "unidad" : "")); return v.q == null ? 0 : v.q; };
    const notas = []; a.items = a.items.filter(i => { const q = de(i), c = numero(i.cantidad); if (!q || !(c > 0)) return true; const suma = a.items.reduce((s, z) => s + (de(z) === q ? mide(z, q) : 0), 0); if (suma >= q.q - 0.001 || !malos.some(f => un(f, c)) || resto.some(f => un(f, c))) return true; if (i.nota) notas.push(i.nota); return false; });
    if (!a.items.length) { delete a.items; delete a.faltante; a.todo_bien = true; if (!a.novedad) a.novedad = notas.join(". ") || malos.join(", "); }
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
  let ultPreg = null, sinCerrar = [], ultHecho = null, ultBien = null; const cuandoE = () => ctx.ahora ? ctx.ahora() : Date.now(), GUARDA = /^(registrar|contar|recibir|despachar|gasto|cierre_caja)$/; const BORRAR = /\b(borr|anul|elimin|quit|cancel|desha[cz])[a-z]*\b/;
  /* el agente escogió «registrar» con un tipo que es de otra herramienta («conteo», «llegada», «gasto»): se pasa a la que es, con lo mismo que entendió */
  function laQueEs(n, a) {
    const t = norm(a.tipo || ""); if (n !== "registrar" || !t || /^(entrada|envio|merma|consumo|preparacion|pedido)$/.test(t)) return { n, a }; const { tipo, de, a: hacia, ...x } = a;
    const casi = ["entrada", "envio", "merma", "consumo", "preparacion", "pedido"].find(v => distancia(t, v, 2) <= (v.length > 5 ? 2 : 1)); if (casi) return { n, a: Object.assign({}, a, { tipo: casi }) }; /* «merna» */
    if (/^(conteo|contar|inventario|cuenta|existencia|sobrante|saldo)/.test(t)) return { n: "contar", a: Object.assign(x, { lugar: a.lugar || a.en || hacia || de || undefined }, /^sobr/.test(t) ? { clase: "sobrante" } : {}) };
    if (/^(recepcion|recib|llegada|llego)/.test(t)) return { n: "recibir", a: Object.assign(x, { lugar: hacia || undefined, de: de || undefined, novedad: a.novedad || a.observacion || undefined }) };
    if (/^(gasto|pago|egreso)/.test(t) && numero(a.total) > 0) return { n: "gasto", a: Object.assign(x, { detalle: a.detalle || ((a.items || [])[0] || {}).producto || a.observacion || "" }) };
    const M = { compra: "entrada", ingreso: "entrada", ingresar: "entrada", agregar: "entrada", salida: "envio", despacho: "envio", traslado: "envio", dano: "merma", danado: "merma", perdida: "merma", baja: "merma", botado: "merma", uso: "consumo", gasto: "consumo", usado: "consumo", venta: "consumo", produccion: "preparacion", solicitud: "pedido" }; return { n, a: M[t.split(" ")[0]] ? Object.assign({}, a, { tipo: M[t.split(" ")[0]] }) : a };
  }
  /* Lo que se dijo con su cantidad, leído por el código: «quince libras de frutilla y cuatro latas de leche condensada». Nada si algún producto quedó sin cantidad */
  function loDicho(oyo) {
    IDX = indice(Object.values(H.estado().prods)); const texto = " " + norm(oyo) + " ", v = nombrados(oyo).map(id => { const { f } = formasDe(id); return { id, f, d: dichos(oyo, f).find(z => z.n > 0), largo: Math.max(0, ...f.filter(z => texto.includes(" " + norm(z) + " ")).map(z => z.length)) }; });
    const con = v.filter(x => x.d), sueltos = v.filter(x => !x.d && !con.some(y => y.largo > x.largo)); /* «leche» dentro de «leche condensada» no es otro producto */
    if (!con.length || sueltos.length) return null; const suyas = new Set(con.flatMap(x => x.f.flatMap(tokens))), otros = []; /* «un paquete de servilletas y un frasco de tahini»: lo que no está en la lista también se dice, y la herramienta pregunta qué es */
    for (const m of texto.matchAll(/ ([a-z0-9.,]+) (balde|caja|funda|lata|paquete|frasco|saco|bulto|canasto|cubeta|botella|galon|kilo|libra|litro|racimo|bolsa|rollo|tarro|quintal|olla|tanda)(?:e?s)? de (?:la |el |los |las )?([a-z]{3,})(?= )/g)) { const w = tokens(m[3])[0]; if (w && !suyas.has(w)) otros.push({ producto: m[3], cantidad: numero(m[1]) || 1, medida: m[2] }); }
    return con.map(x => ({ producto: x.id, cantidad: x.d.n, medida: x.d.m || "" })).concat(otros);
  }
  /* ¿eso mismo se anotó hace un momento? Si no, el agente lo está anotando por primera vez, aunque la frase sea solo un nombre */
  function yaRegistrado(n, a) {
    if (n === "despachar") return true; IDX = indice(Object.values(H.estado().prods)); const t = cuandoE(), tipo = { registrar: norm(a.tipo || ""), contar: "conteo", gasto: "gasto", cierre_caja: "cierre", avisar: "aviso" }[n], v = H.estado().movs.filter(m => m.tipo === tipo && t - (m.ev.creado || m.t) < 4 * 60000), COMO = { chantilly: "crema_reex", choco_negro: "choco_derretido", crema_reex: "chantilly", choco_derretido: "choco_negro" };
    if (n === "gasto") return v.some(m => Math.abs((m.ev.total || 0) - (numero(a.total) || 0)) < 0.005); if (!(a.items || []).length) return v.length > 0; return v.some(m => a.items.some(i => { const { x } = formasDe(i.producto); return x && (m.ev.items || []).some(z => z.p === x.id || z.p === COMO[x.id]); }));
  }
  const POR_QUE = "¿Por qué no se acepta?";
  const YA_NO = /\b(?:ya )?no (?:nos |me )?(?:queda|quedan|hay|tenemos|tengo)\b|\bse (?:nos |me )?(?:acabo|acabaron|termino|terminaron)\b/;
  function usarEnVoz(n, a, oyo = "", hilo = "", solo = false) { const pidio = n; ({ n, a } = laQueEs(n, a));
    /* «se dañaron cuatro canastos de mora» con ruido se oye «se añadieron»: así no habla nadie de lo que entra. Rex dice «se botaron» y, si no era, lo corrigen */
    if (n === "registrar" && norm(a.tipo || "") === "entrada" && !a.proveedor && !(numero(a.total) > 0) && /\bse (?:me |nos )?anadi(?:o|eron)\b/.test(norm(oyo)) && (a.items || []).length) a = { tipo: "merma", items: a.items, observacion: a.observacion, responsable: a.responsable, danado: true };
    if (n === "registrar" && oyo) { const t = norm(oyo), tp = norm(a.tipo || ""), aqui = ctx.lugar();
      /* «aquí hay cuatro cajas de leche», «quedan dos baldes»: están contando, no llegó nada */
      if (tp === "entrada" && !a.proveedor && !(numero(a.total) > 0) && /\b(hay|quedan?|tenemos|tengo|conte|contamos|contando|contar|conteo)\b/.test(t) && !/\b(lleg|vin[oi]|traj|traid|entr|ingres|agreg|anad|sum|compr|recib|dej|entreg|provee|factur|nuev|mas)[a-z]*\b/.test(t)) { n = "contar"; a = { items: a.items, responsable: a.responsable, observacion: a.observacion }; }
      /* «manda cinco cajas de leche», dicho en la bodega: es un envío que sale de aquí, no un pedido */
      else if (tp === "pedido" && aqui && /\b(?:manda(?:le|les)?|mande|envia(?:le|les)?|envie|saca(?:me|le)?|saque|lleva(?:le|les)?|despacha(?:le|les)?|pasale|mandando|enviando|sacando|(?:mandar|enviar|sacar|llevar|despachar|pasar)(?:le|les)?)\b/.test(t) && !/\b(pid[a-z]*|ped[a-z]*|necesit[a-z]*|solicit[a-z]*|falta[a-z]*|quier[a-z]*|encarg[a-z]*|(?:me|nos) (?:mand|envi|pas|trai|despach)[a-z]*)\b/.test(t)) { const de = a.de ? buscarLugar(cfg().lugares, a.de) : null, para = a.a ? buscarLugar(cfg().lugares, a.a) : null; if (tipoL(aqui) === "bodega" || de === aqui || para && para !== aqui && nombraLugar(para, oyo)) a = Object.assign({}, a, { tipo: "envio", de: nomL(aqui), a: para && para !== aqui ? nomL(para) : de && de !== aqui ? nomL(de) : undefined }); } }
    /* «se acabó todo el cloro»: no lo botaron ni lo gastaron ahora, es que ya no queda nada */
    if (n === "registrar" && oyo && /^(merma|consumo)$/.test(norm(a.tipo || "")) && (a.items || []).length && YA_NO.test(norm(oyo)) && !numerosEn(oyo).size && !/\b(un|una|uno|medio|media)\b/.test(norm(oyo))) { n = "contar"; a = { items: a.items.map(i => ({ producto: i.producto, cantidad: 0 })), responsable: a.responsable }; }
    /* «despacha quince libras de frutilla a producción», y nadie lo había pedido: es un envío nuevo con lo que dijeron */
    if (n === "despachar" && oyo && numerosEn(oyo).size && ctx.lugar()) { const its = loDicho(oyo), aqui = ctx.lugar(), para = a.a ? buscarLugar(cfg().lugares, a.a) : null, pide = a.persona ? H.persona(a.persona) : "", hay = H.estado().pedidos.some(p => p.de === aqui && (!para || p.a === para) && (!pide || p.resp === pide)); if (its && !hay && (para || pide)) { n = "registrar"; a = { tipo: "envio", de: nomL(aqui), a: para ? nomL(para) : undefined, items: its, persona: a.persona, observacion: a.observacion, responsable: a.responsable, confirmado: a.confirmado }; } }
    /* «manda vasos grandes al local», sin cantidad y sin que nadie los haya pedido: es un envío, y falta decir cuánto */
    if (n === "despachar" && oyo && !numerosEn(oyo).size && ctx.lugar() && a.a) { const aqui = ctx.lugar(), para = buscarLugar(cfg().lugares, a.a), M = nombrados(oyo), COMO = { chantilly: "crema_reex", choco_negro: "choco_derretido" }, tiene = p => p.queda.some(q => M.includes(q.p) || M.includes(COMO[q.p])); if (para && para !== aqui && M.length && !/\b(pid|ped|solicit|encarg|quier|necesit)[a-z]*\b/.test(norm(oyo).replace(/^.*\bnecesito (?=envi|mand|llev)/, "")) && !H.estado().pedidos.some(p => p.a === para && (!p.de || p.de === aqui) && tiene(p))) { n = "registrar"; a = { tipo: "envio", de: nomL(aqui), a: nomL(para), items: M.map(p => ({ producto: p })), observacion: a.observacion, responsable: a.responsable }; } }
    /* «¿Por qué no se acepta?» … «porque está dañado»: con la herramienta que sea, eso es el motivo */
    if (oyo && ultPreg && ultPreg.p === POR_QUE && !["terminar", "consultar", "oficina", "estoy_en"].includes(n) && !(numerosEn(oyo).size && nombrados(oyo).length && YA_SALE.test(norm(oyo)))) { const soloN = n === "responsable" && !MALO.test(norm(oyo)); if (!soloN) { a = { texto: oyo, responsable: a.responsable }; n = "motivo"; } }
    /* «no recibo eso, vino abierto», y el agente quiso corregir otra cosa: no aceptan lo que viene en camino */
    if (/^(corregir|registrar|avisar|consultar)$/.test(n) && oyo && ctx.lugar() && !a.confirmado && NO_RECIBE.test(norm(oyo)) && !NADA_AUN.test(norm(oyo)) && MALO.test(norm(oyo)) && H.estado().transito.some(z => z.a === ctx.lugar())) { n = "recibir"; a = { responsable: a.responsable }; } /* el motivo lo saca la guardia de la misma frase */
    /* «una lata está golpeada» puesto en la nota del producto: es la observación, y se dice en voz alta */
    if (n === "registrar" && /^(envio|entrada|merma)$/.test(norm(a.tipo || "")) && !a.observacion) { const v = (a.items || []).filter(i => i.nota); if (v.length) { a = Object.assign({}, a, { observacion: [...new Set(v.map(i => H.comoVino(i)))].join(", "), items: a.items.map(i => { const { nota, ...x } = i; return x; }) }); } }
    /* «ah, y una caja está abierta», y el agente la mandó como si fuera un producto: es una novedad de lo último que se anotó */
    if (n === "corregir" && oyo && !/anul|borr|elimin/.test(norm(a.que || "")) && !a.observacion && (a.items || []).length && ESTADO.test(norm(oyo)) && !/\b(no|era|eran|fue|fueron|son|solo|solamente)\b/.test(norm(oyo)) && a.items.every(i => i.nota || /^(caja|funda|lata|balde|paquete|frasco|saco|canasto|cubeta|botella|unidad|una|uno)s?$/.test(norm(i.producto || "")))) a = { que: "completar", id: a.id, observacion: String(oyo).replace(/^(?:(?:ah|eh|oye|rex|rexito|porfa|por favor|mira|bueno|listo|ya|y|pero|anota|que|registra|también|tambien|aquí|aqui|ojo)(?=[\s,.])[,.\s]*)+/i, "").replace(/[.\s]+$/, ""), responsable: a.responsable };
    /* «la central trajo cinco fundas de leche en polvo», en la bodega y sin nada en camino: es una compra que entra, no la llegada de un envío */
    if (n === "recibir" && oyo && ctx.lugar() && !a.no_aceptado && !a.confirmado && (a.items || []).some(i => numero(i.cantidad) > 0)) { const l = a.lugar ? buscarLugar(cfg().lugares, a.lugar) || ctx.lugar() : ctx.lugar(), de = a.de ? buscarLugar(cfg().lugares, a.de) : null; if (tipoL(l) === "bodega" && (!de || de === l) && !H.estado().transito.some(z => z.a === l)) { const m = de === l ? String(oyo).match(/\bde ((?:do[nñ]a? )?(?:[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ ?){1,3})/g) : null, q = (m || []).map(x => x.slice(3).trim()).filter(x => !buscarProducto(indice(Object.values(H.estado().prods)), x) && x.length > 3).pop(); n = "registrar"; a = { tipo: "entrada", a: nomL(l), items: a.items, responsable: a.responsable, observacion: a.novedad, proveedor: q || a.proveedor }; } }
    /* «listo, llegó completo», y el agente quiso completar lo último sin ningún dato: es la llegada de lo que viene hacia aquí */
    if (n === "corregir" && oyo && ctx.lugar() && !/anul|borr|elimin/.test(norm(a.que || "")) && !(a.items || []).length && !["observacion", "total", "proveedor", "pagado_con", "sale_de", "fecha", "de", "a"].some(k => a[k] != null && a[k] !== "") && /\b(lleg(?:o|aron)|recib(?:i|imos|ido)|vin(?:o|ieron)|ya esta[n]? aqui|complet[oa]s?)\b/.test(norm(oyo)) && !/\bno (?:ha|han|lleg|vin|recib)[a-z]*\b/.test(norm(oyo)) && H.estado().transito.some(z => z.a === ctx.lugar())) { n = "recibir"; a = { todo_bien: true, responsable: a.responsable }; }
    /* «van tres, digo, una cubeta de huevos para producción»: se corrigió al hablar, pero es algo nuevo; ese «digo» no es de lo que ya estaba anotado */
    if (n === "corregir" && oyo && ctx.lugar() && !a.id && !a.agregar && !a.confirmado && !/anul|borr|elimin/.test(norm(a.que || "")) && (a.items || []).some(i => numero(i.cantidad) > 0) && !/^(?:(?:ah|ay|uy|eh|perdon|rex|oye|disculpa) )*(?:no|corrig[a-z]*|corrijo|me equivoque|era|eran|fue|fueron|cambia[a-z]*)\b/.test(norm(oyo))) {
      const t = norm(oyo), aqui = ctx.lugar(), m = H.estado().movs.find(x => x.id === ctx.ultimo), id = i => { const { x } = formasDe(i.producto); return x ? x.id : ""; }, COMO = { chantilly: "crema_reex", choco_negro: "choco_derretido", crema_reex: "chantilly", choco_derretido: "choco_negro" }; IDX = indice(Object.values(H.estado().prods));
      if (!m || a.items.every(i => id(i) && !(m.ev.items || []).some(z => z.p === id(i) || z.p === COMO[id(i)]))) { const q = t.match(/\b(?:para|hacia|a|al) (?:la |el |los de |los chicos de )?([a-z]+(?: (?:de )?[a-z0-9]+)?)/), para = q && (buscarLugar(cfg().lugares, q[1]) || buscarLugar(cfg().lugares, q[1].split(" ")[0]));
        if (para && para !== aqui && /\b(vamos a (?:mandar|llevar|enviar|sacar)|van|va|mand[a-z]*|sac[a-z]*|saque|llev[a-z]*|envi[a-z]*|despach[a-z]*|sal(?:e|en|io|ieron)|pas[ea][a-z]*)\b/.test(t)) { n = "registrar"; a = { tipo: "envio", de: nomL(aqui), a: nomL(para), items: a.items, observacion: a.observacion, responsable: a.responsable }; }
        else if (tipoL(aqui) === "bodega" && !para && /\b(llegaron|llego|entraron|entro|trajeron|trajo|compramos|compre|recibimos|recibi)\b/.test(t)) { n = "registrar"; a = { tipo: "entrada", a: nomL(aqui), items: a.items, proveedor: a.proveedor, observacion: a.observacion, responsable: a.responsable }; } } }
    if (n === "consultar" && oyo && !/[¿?]/.test(oyo) && YA_NO.test(norm(oyo)) && !/\b(cuant[oa]s?|que|quien|si)\b/.test(norm(oyo)) && !numerosEn(oyo).size) { const M = nombrados(oyo); if (M.length === 1) { n = "contar"; a = { items: [{ producto: H.nombreCorto(H.producto(M[0])), cantidad: 0 }] }; } } if (n === "oficina" && oficina()) return aOficina(a).then(r => ({ r, v: enVoz(r) }));
    if (solo && ultPreg && ultPreg.n === n) { const r = { ok: false, pregunta: ultPreg.p, oido: true, pista: "Nadie ha contestado todavía: haz solo la pregunta y espera." }; return { r, v: enVoz(r) }; } if (solo) a.confirmado = false;
    /* «¿Quién lo anula?» … «Rosi», y el agente llama otra vez a corregir: es el nombre de aquel cambio, no otro registro por borrar */
    if (n === "corregir" && ultPreg && ultPreg.n === "responsable" && a.responsable && !a.id && !(a.items || []).length && norm(oyo).split(" ").length <= 5 && !BORRAR.test(norm(oyo))) { n = "responsable"; a = { nombre: a.responsable }; }
    /* «¿Quién pagó?» … «Luis», y el agente repite el gasto entero con ese nombre: no es otro gasto, es la respuesta */
    if (/^(registrar|contar|gasto|cierre_caja|despachar|avisar)$/.test(n) && ultPreg && ultPreg.n === "responsable" && a.responsable && oyo && norm(oyo).split(" ").length <= 6 && !numerosEn(oyo).size && !nombrados(oyo).length && !YA_SALE.test(norm(oyo)) && yaRegistrado(n, a)) { a = { nombre: a.responsable }; n = "responsable"; }
    /* la misma llamada dos veces por la misma frase: ya está hecha, se contesta lo mismo y no se vuelve a anotar */
    const huellaDe = () => n + "|" + JSON.stringify([norm(a.tipo), norm(a.de), norm(a.a), norm(a.lugar), norm(a.detalle), numero(a.total), norm(a.texto), norm(a.nombre), norm(a.envia), (a.items || []).map(i => [norm(i.producto), numero(i.cantidad), singular(norm(i.medida || "").split(" ")[0] || "")])]), huella0 = GUARDA.test(n) || n === "avisar" || n === "responsable" ? huellaDe() : "";
    if (huella0 && ultHecho && ultHecho.h === huella0 && ultHecho.oyo === norm(oyo) && cuandoE() - ultHecho.t < (n === "responsable" && (H.sinNombre().length || H.faltaEnvia()) ? 1500 : 20000)) /* si falta otro nombre, «Ana» otra vez es la respuesta */ { if (ultBien) ultBien.t = cuandoE(); return { r: ultHecho.r, v: enVoz(ultHecho.r) }; }
    /* ya anotó el nombre con esta misma frase y llama otra vez a corregir sin ningún dato: no hay nada más que hacer */
    if (n === "corregir" && ultBien && ultBien.oyo === norm(oyo) && cuandoE() - ultBien.t < 20000 && !/anul|borr|elimin/.test(norm(a.que || "")) && !["items", "observacion", "total", "proveedor", "pagado_con", "sale_de", "fecha", "de", "a", "responsable"].some(k => a[k] != null && a[k] !== "" && !(Array.isArray(a[k]) && !a[k].length))) return { r: ultBien.r, v: enVoz(ultBien.r) };
    /* «¿Quién lo envió y quién lo recibe?» … «lo mandó Ana y lo recibo yo, Luis», y el agente vuelve a llamar a recibir: son los nombres de esa llegada */
    if (n === "recibir" && ultPreg && ultPreg.n === "responsable" && (a.responsable || a.envia) && !(a.items || []).length && !a.no_aceptado && !a.novedad && !/\b(lleg|vin[oi]|ya est)[a-z]*/.test(norm(oyo))) { n = "responsable"; a = { nombre: a.responsable || "", envia: a.envia }; }
    /* «solo tengo tres latas, ¿igual lo registro?» … «no, bórralo»: no se había guardado nada, y lo último que sí se guardó no se toca */
    const sc = sinCerrar.filter(z => cuandoE() - z.t < 120000).pop(); if (n === "corregir" && sc && ultPreg && ultPreg.p === sc.p && (/anul/.test(norm(a.que || "")) || a.anular) && !a.id && !nombrados(oyo).some(p => !(sc.a.items || []).some(i => { const { x } = formasDe(i.producto); return x && x.id === p; }))) { sinCerrar = []; ultPreg = null; const r = { ok: true, decir: "Listo, no anoté nada." }; return { r, v: enVoz(r) }; }
    dichoAhora = oyo; const otros = /^(registrar|corregir)$/.test(n) && H.sonMas(); if (otros) { n = "registrar"; a = Object.assign({}, otros, a.responsable ? { responsable: a.responsable } : {}); } if (deLoQuePiden(n, a, oyo)) { n = "despachar"; a = { observacion: a.observacion }; } let g = guardia(n, a, oyo, hilo); if (g && g.oido && ultPreg && ultPreg.p === g.pregunta && /^¿(?:Fueron|Son|Cuáles|No queda)/.test(g.pregunta)) g = null; /* ya se preguntó, contestaron y el agente repite lo mismo: vale lo que entendió, y Rex lo dice en voz alta */ if (g && g.ok === false && n === "registrar") H.pendiente(a); const r = g || usar(n, a); if (n !== pidio && GUARDA.test(n) && !r.ok && r.pregunta && !r.pista) r.pista = `Cuando contesten, llama a ${n}${a.tipo ? ` con tipo=${a.tipo}` : ""}${a.a ? ` y a=${a.a}` : ""}, con todo el pedido completo.`;
    /* dos cosas en una frase: una quedó sin guardar porque faltaba un dato y la otra preguntó el nombre. Dicho el nombre, se vuelve a preguntar por la primera */
    if (GUARDA.test(n)) { const otros2 = sinCerrar.filter(z => !(z.n === n && norm(z.a.tipo) === norm(a.tipo)) && cuandoE() - z.t < 120000); if (!r.ok && r.pregunta) sinCerrar = otros2.concat({ n, a: Object.assign({}, a), p: r.pregunta, t: cuandoE(), oyo: norm(oyo) }); else if (r.ok) { sinCerrar = otros2; otros2.forEach(z => { if (z.oyo === norm(oyo)) z.otra = true; }); } }
    else if (n === "responsable" && r.ok && !r.pregunta) { const z = sinCerrar.find(y => y.otra && cuandoE() - y.t < 120000); if (z) { r.pregunta = `Y lo otro todavía no lo anoté. ${z.p}`; r.pista = `Cuando contesten, repite ${z.n} con todo el pedido completo${/igual registro|es otro|ese/i.test(z.p) ? " y confirmado=true si dicen que sí" : ""}.`; z.otra = false; } }
    if (r.ok && !["consultar", "terminar", "estoy_en", "medida"].includes(n)) ultBien = { r, oyo: norm(oyo), t: cuandoE() };
    if (huella0 && r.ok) ultHecho = { h: huella0, r, oyo: norm(oyo), t: cuandoE() };
    const v = enVoz(r); dichoAhora = ""; ultPreg = r.pregunta ? { n: /^(responsable|envia)$/.test(r.falta || "") ? "responsable" : n, p: r.pregunta } : null; if (r.propone) dudaDe = r.propone; if (r.ok && ["registrar", "contar", "corregir", "recibir", "gasto", "cierre_caja"].includes(n)) dichoHoy.push(v); return { r, v }; }
  /* se preguntó «¿quién…?» y nadie lo ha dicho todavía */
  const faltaNombre = () => ultPreg && ultPreg.n === "responsable" && (H.sinNombre().length || H.faltaEnvia()) ? ultPreg.p : "";
  /* ¿Rex dijo lo mismo que quedó guardado? Devuelve null si coincide, o { quedo } si dijo otra cantidad. */
  function comprobar(dijo) {
    const g = dichoHoy; dichoHoy = []; if (!g.length || !dijo) return null; const med = new Set(["kilo", "litro", "gramo", "mililitro", "unidad", "libra", singular("dolares")]); Object.values(H.estado().prods).forEach(p => { (p.e || []).forEach(e => med.add(singular(norm(e[0])))); med.add(singular(norm(p.f || p.n).split(" ")[0])); });
    const vale = new Set(g.flatMap(v => cantidadesDichas([v.decir, v.quedan, v.alerta, v.diferencias, v.pregunta].filter(Boolean).join(" . "), med)).map(x => x[0])), otras = cantidadesDichas(dijo, med).filter(x => !vale.has(x[0])); return otras.length ? { quedo: g.map(v => v.decir).join(" "), otras } : null;
  }

  /* «ya llegaron los vasos», «gastamos tres galones de cloro», «quedan dos cajas de leche»: cuentan algo que hay que anotar, aunque no lo pidan con una orden.
     Si Rex contesta sin usar ninguna herramienta, se le recuerda. Las preguntas y la charla no cuentan */
  const PASO_ALGO = /\b(lleg(?:o|aron)|recib(?:i|imos|io|ieron)|vin(?:o|ieron)|traj(?:o|eron|imos)|dej(?:o|aron)|entr(?:o|aron)|sal(?:io|ieron|e|en)|saqu?[eo]|sac(?:amos|aron)|mand(?:e|o|amos|aron)|envi(?:e|o|amos|aron)|llev(?:o|a|amos|aron)|van|va|us(?:e|o|amos|aron)|gast(?:e|o|amos|aron)|ocup(?:e|o|amos|aron)|bot(?:e|o|amos|aron)|dan(?:o|aron)|romp(?:i|io|ieron)|cay(?:o|eron)|perd(?:i|io|ieron)|hic(?:e|imos|ieron)|hizo|prepar(?:e|o|amos|aron)|termin(?:e|o|amos|aron)|piqu?[eo]|pic(?:amos|aron)|lav(?:e|o|amos|aron)|qued(?:a|an)|hay|cont(?:e|amos|aron)|compr(?:e|o|amos|aron)|pagu?(?:e|o)|pag(?:amos|aron)|necesit(?:o|amos|a)|faltan?|acab(?:o|aron))\b/;
  function cuentaHecho(texto) {
    const crudo = String(texto || ""), t = norm(crudo); if (!t || /[¿?]/.test(crudo) || /\b(cuant[oa]s?|que hay|quien|cual|donde|cuando|como)\b/.test(t) || !PASO_ALGO.test(t)) return false; const M = nombrados(crudo);
    if (M.length && numerosEn(crudo).size) return true; const l = ctx.lugar(); return !!l && H.estado().transito.some(z => z.a === l && (!M.length || z.queda.some(q => M.includes(q.p)))) && /\b(lleg(?:o|aron)|recib(?:i|imos|io|ieron)|vin(?:o|ieron)|ya estan? aqui|no (?:lo |la |los |las )?(?:recib|acept)[a-z]*|devuel[a-z]*)\b/.test(t) && !/\b(no ha|no han|todavia|aun no)\b/.test(t);
  }
  const esperaMotivo = texto => !!ultPreg && ultPreg.p === POR_QUE && (/\b(porque|es que)\b/.test(norm(texto)) || MALO.test(norm(texto)));
  /* dieron la orden completa («salieron cuatro kilos de cobertura para producción») y Rex, en vez de anotarla, preguntó quién fue o por qué: primero se anota */
  const completa = texto => { const t = norm(texto); return !/[¿?]/.test(String(texto)) && (numerosEn(texto).size > 0 && nombrados(texto).length > 0 && (YA_SALE.test(t) || cuentaHecho(texto)) || /* «devuélvelo, está dañado», con algo en camino hacia aquí */ (NO_RECIBE.test(t) || /\b(lleg(?:o|aron)|recib(?:i|imos))\b/.test(t)) && cuentaHecho(texto)); };
  /* «¿cuántos kilos son cincuenta libras de frutilla?», y Rex contestó sin mirar en ninguna herramienta y sin dar el dato (repitió, si acaso, los números de la pregunta) */
  function sinMirar(texto, dijo) {
    const t = norm(texto); if (!t || !/\b(?:cuant[oa]s?|que (?:hay|falta|queda|piden|pidieron|viene|llego|salio|se (?:gasto|uso|mando|envio|dano))|quien (?:mando|envio|recibio|pidio|saco|llevo|trajo|conto))\b/.test(t) || !(nombrados(texto).length || /\b(?:falta|pedid|camino|envi|mand|recib|gast|vend|conte|queda|inventario|viene|piden)[a-z]*\b/.test(t))) return false;
    const suyos = numerosEn(texto); return ![...numerosEn(dijo)].some(x => !suyos.has(x)) && !/\b(?:nada|ningun[oa]?|no hay|todo al dia|no tengo|no se)\b/.test(norm(dijo));
  }
  /* «¿Los dos baldes de frutilla? Es lo que te digo», dicho donde los esperan: hablan de lo que viene en camino. Devuelve lo que falta preguntar, o nada */
  function vieneAqui(texto) {
    const l = ctx.lugar(), t = norm(texto), tr = l ? H.estado().transito.filter(z => z.a === l) : []; if (!tr.length || !t || /\b(no|todavia|aun|manana|luego|despues)\b/.test(t)) return "";
    const con = new Set(tokens(t)), M = new Set(indice(Object.values(H.estado().prods)).filter(r => r.f.length > 2 && r.t.every(w => con.has(w))).map(r => r.id)), COMO = { chantilly: "crema_reex", choco_negro: "choco_derretido" }, va = tr.filter(z => z.queda.some(q => M.has(q.p) || M.has(COMO[q.p])));
    const v = va.length ? va : !M.size && /\b(ya (estan?|llego|llegaron|vino|vinieron|la|lo|las|los|tengo|tenemos)|llego|llegaron|todo (?:esta |vino |viene )?(?:bien|complet[oa]|correcto|en orden)|(?:esta|vino|viene|llega) complet[oa]|lo que (viene|mando|mandaron|envio|enviaron|te digo)|en camino|el envio|baldes?|cajas?|fundas?|paquetes?)\b/.test(t) ? tr : []; if (!v.length) return "";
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
  const formasDe = n => { const p0 = H.estado().prods[n], r = p0 ? null : buscarProducto(IDX, n || ""), x = p0 || r && r.id && !r.empate.length && H.producto(r.id), f = [n || "", ...(x ? [x.n, x.f || "", ...(x.sin || [])] : [])].filter(Boolean); if (x) f.otras = IDX.filter(z => z.id !== x.id).map(z => z.f); return { x, f }; };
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
  return { skills: SK, paraDecir, instruccionVoz, herramientasVoz, vocabulario, conversar, sinMirar, completa, esperaMotivo, olvidar: () => { hist = []; hiloT = []; fraseHecha = null; dudaDe = ""; ultPreg = null; sinCerrar = []; ultHecho = ultBien = null; return H.nueva(); }, usar, usarEnVoz, vieneAqui, faltaNombre, comprobar, cuentaHecho, guardia, leerMensajes, leerDocumento, unirFotos, mudar, ensayar, aprobar, auditoria, autor, situacion };
}
