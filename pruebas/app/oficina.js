/* Rex · la Oficina: un orquestador y tres agentes (bodega, contabilidad y página web) que se consultan entre ellos.
   Pregunta → el orquestador decide a quién le toca → cada agente usa SUS herramientas (código con los datos de verdad) → el orquestador junta la respuesta
   → el auditor revisa que toda cifra de la respuesta salga de los datos. Si una no sale, se vuelve a escribir; si insiste, se muestra lo que dijo el código. */
import { leerSkill } from "./agentes.js";
import { declaraciones } from "./herramientas.js";
import { norm, num, buscarLugar } from "./lenguaje.js";
import { cruzar } from "./cruces.js";
import { fechaEntera, periodo } from "./cuentas.js";

/* Con qué modelo piensa cada uno. Se elige en la pestaña «Ajustes» de la hoja; vacío o «gratis» = Gemini. */
export const AGENTES = {
  orquestador: { n: "Orquestador", sk: "oficina", ajuste: "modelo_orquestador", claude: "claude-haiku-5-5" },
  bodega: { n: "Bodega", sk: "existencias", ajuste: "modelo_bodega", claude: "claude-haiku-5-5" },
  contabilidad: { n: "Contabilidad", sk: "contabilidad", ajuste: "modelo_contabilidad", claude: "claude-sonnet-5-6" },
  web: { n: "Página web", sk: "pagina", ajuste: "modelo_pagina", claude: "claude-haiku-5-5" },
  /* los que no conversan por su cuenta: sus cuentas las hace el código */
  analista: { n: "Analista" }, auditor: { n: "Auditor" }, memoria: { n: "Memoria" }, paginas: { n: "Navegante" }, charla: { n: "Recepción" }
};
export const MODELOS = { "claude-haiku-5-5": "Claude Haiku 5.5", "claude-sonnet-5-6": "Claude Sonnet 5.6", "claude-opus-5-6": "Claude Opus 5.6" };
export function modeloDe(ag, hoja) { const v = String((hoja || {})[AGENTES[ag].ajuste] || "").trim().toLowerCase(); if (!v || /^(gratis|gemini.*|no)$/.test(v)) return ""; if (/^claude-[\w.-]+$/.test(v)) return v; return Object.keys(MODELOS).find(m => v.includes(m.split("-")[1])) || ""; }

const S = (description, mas) => Object.assign({ type: "STRING", description }, mas), PER = { periodo: S("hoy, ayer, esta semana, semana pasada, este mes, mes pasado, noviembre, últimos 15 días, todo. Vacío = el último mes con datos"), desde: S("AAAA-MM-DD, solo si dijeron fechas exactas"), hasta: S("AAAA-MM-DD") };
const T = (name, description, properties = {}, required) => ({ name, description, parameters: Object.assign({ type: "OBJECT", properties }, required ? { required } : {}) });
const HERR = cfg => ({
  ventas: T("ventas", "Cuánto se vendió en un período, con el desglose que se pida y la comparación con el período anterior.", { ...PER, producto: S("Solo si preguntan por uno: «Reex Big», «godzilla», «bebidas»"), por: S("Desglose", { enum: ["producto", "linea", "dia", "semana", "mes", "dia_semana"] }) }),
  gastos: T("gastos", "En qué se gastó: total y desglose. Incluye las compras de la bodega que todavía no se pasan a contabilidad.", { ...PER, categoria: S("fruta, materia prima, insumos, limpieza, colaboradores (sueldos), transporte, arriendo, servicios, marketing…"), proveedor: S("A quién se le pagó"), producto: S("Solo si preguntan por uno: «frutilla»"), por: S("Desglose", { enum: ["categoria", "proveedor", "detalle", "dia", "semana", "mes"] }) }),
  resultado: T("resultado", "Ganancia de un período: ventas menos gastos, por grupo.", PER), caja: T("caja", "Cierres de caja: si cuadró, cuánto faltó o sobró.", PER), dinero: T("dinero", "Saldos de caja, efectivo guardado y bancos."), por_pagar: T("por_pagar", "Lo que se debe a proveedores y colaboradores."),
  precios: T("precios", "A cuánto se ha comprado un producto y si subió o bajó.", { producto: S("El producto de la bodega: «frutilla», «leche»") }, ["producto"]), al_dia: T("al_dia", "Hasta qué día están cargadas las ventas, los gastos y los cierres."),
  compras: T("compras", "Lo que entró de proveedores a la bodega o a los locales, con su precio.", { ...PER, producto: S("Solo si preguntan por uno"), proveedor: S("Solo si preguntan por uno") }), valor: T("valor", "Cuánto dinero vale lo que hay guardado.", { lugar: S("Uno de: " + cfg.lugares.map(l => l.n).join(", ") + ". Vacío = todos") }),
  pagina: T("pagina", "Lo que dice www.frutireex.com.", { que: S("", { enum: ["menu", "opiniones", "horario", "estado"] }), producto: S("Solo si preguntan por el precio de uno") }, ["que"]), comparar_precios: T("comparar_precios", "Compara los precios de la página con el catálogo de ventas y con lo que de verdad se cobró."),
  disponible: T("disponible", "Qué malcriadas del menú no se pueden preparar en un local porque se acabó un ingrediente.", { lugar: S("El local, si dicen cuál") }), margen: T("margen", "Cuánto deja cada malcriada: su precio menos el costo de los ingredientes y el empaque.", { producto: S("Solo si preguntan por una") }),
  diferencias: T("diferencias", "Lo que no cuadra entre la bodega, la contabilidad y la página web: pagos sin entrada, compras sin gasto, vasos de más, precios distintos, algo que se acabó. Úsala para «¿qué reviso?», «¿qué está mal?», «¿qué me recomiendas?»."),
  cuadre: T("cuadre", "Compara, compra por compra, lo que anotó la bodega con lo que anotó contabilidad: en qué están de acuerdo y en qué no."),
  calcular: T("calcular", "Hace una cuenta exacta con números que ya te dieron: «(1663 - 1250.5) / 1250.5 * 100».", { cuenta: S("Solo números, + - * / y paréntesis. Punto para los decimales") }, ["cuenta"]),
  preguntar_a: T("preguntar_a", "Le pregunta algo a otro agente y devuelve su respuesta.", { agente: S("", { enum: ["bodega", "contabilidad", "web"] }), pregunta: S("La pregunta completa, con producto y período") }, ["agente", "pregunta"])
});
/* Cómo se llama cada consulta en la pantalla */
const CONSULTA = { ventas: "ventas", gastos: "gastos", resultado: "ganancia", caja: "cierres de caja", dinero: "saldos", por_pagar: "deudas", precios: "precios de compra", al_dia: "hasta cuándo está cargado", compras: "compras que entraron", valor: "valor de lo guardado", pagina: "página web", comparar_precios: "precios de la página", disponible: "qué se puede preparar", margen: "cuánto deja cada una", calcular: "cuenta", consultar: "inventario", cruce: "lo que no cuadra", diferencias: "lo que no cuadra", cuadre: "bodega y contabilidad, compra por compra", analizar: "análisis", encargo: "encargo", memoria: "memoria", informe: "informe", gasto: "gasto", pagar: "pago", ingreso: "ingreso", mover: "traspaso", saldo: "saldo", mostrar: "pantalla" };

/* + - * / y paréntesis, sin eval */
export function cuenta(t) {
  const s = String(t).replace(/[$\s]/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-"); let i = 0; if (!s || /[^\d.+\-*/()]/.test(s)) return null;
  const f = () => { if (s[i] === "-") { i++; return -f(); } if (s[i] === "(") { i++; const v = e(); if (s[i++] !== ")") throw 0; return v; } const m = s.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw 0; i += m[0].length; return +m[0]; }, p = () => { let v = f(); while (s[i] === "*" || s[i] === "/") { const o = s[i++], w = f(); v = o === "*" ? v * w : v / w; } return v; }, e = () => { let v = p(); while (s[i] === "+" || s[i] === "-") { const o = s[i++], w = p(); v = o === "+" ? v + w : v - w; } return v; };
  try { const v = e(); return i === s.length && isFinite(v) ? Math.round(v * 100) / 100 : null; } catch (x) { return null; }
}
/* Todas las cifras de un texto, como números */
export function cifras(t) { const r = []; for (const m of String(t || "").matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?(?:\.\d+)?/g)) r.push(parseFloat(/^\d{1,3}(\.\d{3})+/.test(m[0]) ? m[0].replace(/\./g, "").replace(",", ".") : m[0].replace(",", "."))); return r; }
/* Las cifras de una respuesta que nadie dio. Se acepta la misma cifra redondeada. */
export function inventadas(txt, fuentes) { const hay = new Set(fuentes.flatMap(cifras).flatMap(n => [n, Math.round(n), Math.round(n * 10) / 10, Math.round(n * 100) / 100])); return [...new Set(cifras(txt))].filter(n => !hay.has(n)); }

/* Preguntas cortas y claras: se contestan al instante, sin gastar cupo de IA */
const PERT = "(?: (?:en |de |del |el |la |las |los |este |esta )*(hoy|ayer|anteayer|semana(?: pasada)?|mes(?: pasado)?|fin de semana|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|ultimo dia|ultimos \\d+ dias))?", RE = x => new RegExp("^(?:oye |rex |hola |por favor |dime |y |a ver )*" + x + PERT + "$");
const DIRECTAS = [[RE("(?:cuanto (?:se vendio|vendimos|hemos vendido|se ha vendido|fue la venta|hubo de ventas?|van? de ventas?|se lleva vendido)|(?:las |como van las |como estan las |como fueron las )?ventas)"), "contabilidad", "ventas"], [RE("(?:que (?:es lo que )?(?:mas se vende|se vende mas|se vendio mas|mas se vendio)|cual(?:es)? (?:es|son|fue) (?:el|la|lo|los) (?:mas vendid[oa]s?|que mas se vende))"), "contabilidad", "ventas", { por: "producto" }],
  [RE("(?:cuanto (?:se gasto|gastamos|hemos gastado|se ha gastado|va de gastos?)|(?:los )?gastos|en que (?:se gasto|gastamos)(?: mas)?|en que se (?:nos )?(?:va|fue)(?: mas)? la plata)"), "contabilidad", "gastos"], [RE("(?:cuanto (?:ganamos|se gano|quedo|nos quedo|hemos ganado|fue la ganancia|queda de ganancia)|(?:la )?ganancia|(?:la )?utilidad)"), "contabilidad", "resultado"],
  [RE("(?:como (?:cuadro|cerro|quedo|estuvo|va|esta) la caja|cuadro la caja|(?:los )?cierres(?: de caja)?|cuanto (?:falto|sobro)(?: en (?:la )?caja)?)"), "contabilidad", "caja"], [/^(?:rex |dime )*(?:cuanto debemos|que se debe|cuanto se debe|que (?:hay|esta) por pagar|(?:las )?deudas|cuanto hay por pagar|a quien (?:le )?debemos)$/, "contabilidad", "por_pagar"], [/^(?:rex |dime )*(?:cuanta plata hay|cuanto dinero hay|cuanto hay en (?:el banco|los bancos|las cuentas)|(?:los )?saldos)$/, "contabilidad", "dinero"],
  [/^(?:rex |dime |y |todo )*lo que (?:se |hemos |nos )?(?:pag[a-z]+|compr[a-z]+)(?: (?:esta semana|este mes|hoy|ayer))? (?:si )?(?:entro|llego|esta|entra|llega) (?:completo )?(?:a|en) la bodega$/, "contabilidad", "cuadre"], [/^(?:rex |dime |y )*(?:(?:estan|quedaron|siguen) (?:ya )?de acuerdo|coinciden|cuadran)(?: ya)? (?:la )?(?:bodega (?:y|con) (?:la )?contabilidad|contabilidad (?:y|con) (?:la )?bodega)$|^(?:rex |dime |y )*(?:la )?(?:bodega y (?:la )?contabilidad|contabilidad y (?:la )?bodega) (?:ya )?(?:estan de acuerdo|coinciden|cuadran)$/, "contabilidad", "cuadre"], [/^(?:rex |dime )*(?:que (?:es lo que )?no cuadra|que esta mal|que (?:hay que|debo|deberia|tengo que|debemos|me recomiendas|me conviene) (?:revisar|ver|mirar)(?: hoy)?|hay algo que no cuadre|todo cuadra|cuadra todo)$/, "orquestador", "cruce"],
  [/^(?:rex |dime )*(?:(?:estan bien )?los precios de la pagina(?: web)?(?: (?:estan bien|coinciden|cuadran))?|(?:hay )?(?:algun|que|cual(?: es el)?) precio(?: de la pagina(?: web)?)?(?: esta| que este)? ?(?:mal|equivocado|malo|diferente|que no coincid[ae]|no coincide)(?: en la pagina(?: web)?)?)$/, "web", "comparar_precios"], [/^(?:rex |dime )*(?:cuanto vale lo que (?:hay|tenemos)(?: guardado)?|cuanto vale el inventario|valor del inventario)$/, "bodega", "valor"]];
const TEMA = { contabilidad: /\b(vend[a-z]+|ventas?|factur[a-z]+|gast[a-z]+|ganancias?|gan(o|amos|ado|ar)|utilidad|cajas? (cuadr|cerr)[a-z]*|cierres?|sald[oa]s?|bancos?|deud[a-z]*|deb(e|emos|en)|sueldos?|plata|dinero|cobr[a-z]+|arriendo|proveedor(es)?|cuesta la|sub(io|ieron)|precio de compra)\b/, bodega: /\b(bodega|produccion|inventario|stock|quedan?|hay de|cuant[oa]s? (hay|tenemos|quedan?)|en camino|conteos?|falta[a-z]* (pedir|comprar)|minimo|pedidos?|dan[a-z]+ado|se (dano|perdio|boto))\b/, web: /\b(pagina|web|sitio|menu|opiniones|resenas?|google|horario|se puede preparar|deja cada|margen)\b/ };
const CUENTA_ALGO = /^(?:oye |rex |por favor |y )*(pague|pagamos|se pago|compre|compramos|gaste |le (di|pague)|llegaron|llego|entraron|entro|saque|sacamos|mande|mandamos|manda|envia|anota|anotame|registra|cierra|cerremos|cerrar|cerramos|vamos a cerrar|se dano|se cayo|prepare|preparamos|hicimos|pidele|avisa|avisale|soy )/;

export function crearOficina({ skills, ctx, nube, H, A, cuentas, web, hoja, dinero, alCambiar, act }) {
  const SK = Object.fromEntries(["oficina", "contabilidad", "existencias", "pagina", "acuerdo"].map(k => [k, leerSkill(skills[k] || "")])), O = { hilo: [], ocupada: false, trabajando: [] }, hoy = () => cuentas.hoy(), avisa = () => alCambiar && alCambiar();
  const lug = x => x ? buscarLugar(ctx.cfg.lugares, x) : null;
  /* Lo único que cada agente puede hacer. Todo es de lectura. */
  const HACE = {
    contabilidad: { ventas: cuentas.ventas, gastos: cuentas.gastos, resultado: cuentas.resultado, caja: cuentas.caja, dinero: cuentas.dinero, por_pagar: cuentas.por_pagar, precios: cuentas.precios, al_dia: cuentas.al_dia, cuadre: cuentas.cuadre },
    bodega: { consultar: a => H.consultar(Object.assign({ todos: true }, a)), cuadre: cuentas.cuadre, compras: cuentas.compras, valor: a => cuentas.valor({ lugar: lug(a.lugar) }) },
    web: { pagina: web.pagina, comparar_precios: web.comparar_precios, disponible: a => web.disponible({ lugar: lug(a.lugar) }), margen: web.margen }
  };
  O.cruces = () => cruzar({ ctx, H, cuentas, web, conDinero: dinero() });

  async function ejecutar(ag, n, a, o) {
    try {
      if (n === "calcular") { const v = cuenta(a.cuenta); return v == null ? { ok: false, error: "Esa cuenta no se puede hacer: solo números, + - * / y paréntesis." } : { ok: true, decir: `${a.cuenta} = ${num(v, 2)}`, valor: v }; }
      if (n === "diferencias") return cruceTxt(O.cruces());
      if (n === "preguntar_a") { if (o.nivel || a.agente === ag || !HACE[a.agente]) return { ok: false, error: "Contesta con lo que ya tienes." }; paso(a.agente); const r = await trabajar(a.agente, a.pregunta, Object.assign({}, o, { nivel: 1, soloDatos: true, de: ag })); return { ok: true, decir: r.texto || r.hechos.map(h => dicho(h.r)).join(" ") || "No supo contestar." }; }
      const f = HACE[ag][n]; if (!f) return { ok: false, error: "Esa herramienta no existe." }; if (ag === "web") await web.leer(); return f(a || {}) || { ok: false, error: "Sin datos." };
    } catch (e) { console.error(e); return { ok: false, error: "Algo falló al consultar." }; }
  }
  const cruceTxt = c => ({ ok: true, decir: c.length ? `Hay ${c.length} ${c.length === 1 ? "cosa que no cuadra" : "cosas que no cuadran"}. ${c.slice(0, 6).map(x => x.txt).join(" ")}${c.length > 6 ? ` Y ${c.length - 6} más, abajo.` : ""}` : "Todo cuadra: comparé las compras, los gastos, los vasos y los precios de la página." });
  /* Sin IA (se acabó el cupo o no hay internet): lo más parecido a la pregunta, leído directo de los datos */
  function atajo(txt) {
    const t = norm(txt), p = { periodo: periodo({ periodo: t }, hoy()) ? t : "" }, ag = porTema(t) || (TEMA.contabilidad.test(t) ? "contabilidad" : TEMA.web.test(t) ? "web" : "bodega"), prod = cuentas.deQue(t), sitio = ctx.cfg.lugares.find(l => [l.n, ...(l.sin || [])].some(z => (" " + t + " ").includes(" " + norm(z) + " ")));
    if (ag === "contabilidad") { if (!cuentas.hay() || !dinero()) return null; const n = /gan(o|amos|ancia)|utilidad|queda/.test(t) ? "resultado" : /caja|cierre/.test(t) ? "caja" : /\bdeb|deud|por pagar/.test(t) ? "por_pagar" : /gast|plata|pag|sueldo|arriendo/.test(t) ? "gastos" : "ventas"; return { ag, n, a: p, r: HACE.contabilidad[n](p) }; }
    if (ag === "web") return web.datos() ? { ag, n: "comparar_precios", a: {}, r: web.comparar_precios() } : null; const a = { que: /falta|pedir|comprar|minimo/.test(t) ? "faltantes" : /camino/.test(t) ? "en_camino" : /pedido/.test(t) ? "pedidos" : "inventario" }; if (prod && a.que === "inventario") a.producto = prod; if (sitio) a.lugar = sitio.n; return { ag, n: "consultar", a, r: H.consultar(a) };
  }
  const dicho = r => r.decir || r.pregunta || r.error || "", filaTxt = t => t ? [t.cab.join(" | ")].concat(t.filas.slice(0, 40).map(f => f.join(" | "))).join("\n") + (t.filas.length > 40 ? `\n… y ${t.filas.length - 40} más` : "") : "";
  const paraIA = r => { const x = { ok: !!r.ok, respuesta: dicho(r) }; if (r.tabla) x.tabla = filaTxt(r.tabla); if (r.datos && r.datos.length) x.datos = r.datos.slice(0, 40).join("\n"); return x; };
  const paso = ag => { if (!O.trabajando.includes(ag)) { O.trabajando.push(ag); if (act) act.trabaja(ag, "Buscando la respuesta"); avisa(); } };
  async function ia(ag, q) { const r = await nube.pedir("ia", Object.assign({ modelo: modeloDe(ag, hoja()), temp: 0, max: 3000, pensar: "low" }, q), 60000); if (!r.ok) throw Object.assign(new Error(/quota|exhaust|limit/i.test(r.msj || "") || r.cod === 429 ? "Se acabó el cupo gratis de IA por ahora." : r.msj || "Sin respuesta"), { cod: r.cod }); O.modelos = Object.assign({}, O.modelos, { [ag]: r.modelo }); return r; }
  const ahora = () => { const x = cuentas.alDia(), h = hoy(); return `\n\nAHORA\nHoy es ${fechaEntera(h)} (${h}).${dinero() && cuentas.hay() ? ` En contabilidad las ventas están cargadas hasta ${x.ventas ? x.ventas.f : "nunca"}, los gastos hasta ${x.gastos ? x.gastos.f : "nunca"} y los cierres hasta ${x.cierre ? x.cierre.f : "nunca"}.` : ""}\nLugares: ${ctx.cfg.lugares.map(l => l.n).join(", ")}.`; };

  /* En la Oficina se puede pedir un solo tipo de registro y ver más de una vez */
  const consultar = () => { const d = declaraciones(ctx.cfg, ["consultar"])[0]; return Object.assign({}, d, { parameters: Object.assign({}, d.parameters, { properties: Object.assign({}, d.parameters.properties, { tipo: S("Solo con que = movimientos, si preguntan por una clase de registro", { enum: ["entrada", "envio", "llegada", "merma", "consumo", "preparacion", "conteo", "pedido", "aviso"] }) }) }) }); };
  /* Un agente trabajando: pide herramientas, recibe los datos y contesta */
  async function trabajar(ag, encargo, o = {}) {
    /* bodega y contabilidad leen además el acuerdo: las mismas reglas para anotar y compararse */
    paso(ag); const s0 = SK[AGENTES[ag].sk], dos = /^(bodega|contabilidad)$/.test(ag) && SK.acuerdo.texto, sk = dos ? { texto: s0.texto + "\n\n" + SK.acuerdo.texto, herramientas: [...new Set(s0.herramientas.concat(SK.acuerdo.herramientas))] } : s0, hs = HERR(ctx.cfg), decl = sk.herramientas.filter(n => !(o.nivel && n === "preguntar_a")).map(n => n === "consultar" ? consultar() : hs[n]), cs = [{ role: "user", parts: [{ text: encargo + (o.antes ? `\n\n(Antes preguntaron: ${o.antes})` : "") }] }], hechos = [];
    for (let v = 0; v < 4; v++) {
      const r = await ia(ag, { sistema: sk.texto + ahora() + (o.voz ? "" : "\n\nAl contestar: una o dos frases con las cifras tal como te las dieron, sin listas. La tabla se muestra aparte."), contents: cs, herramientas: decl }); cs.push(Object.assign({ role: "model", parts: r.partes }, r.crudo ? { crudo: r.crudo } : {}));
      const fs = r.partes.filter(p => p.functionCall); if (!fs.length) { if (!hechos.length && !v) { cs.push({ role: "user", parts: [{ text: "Usa una herramienta antes de contestar: no des ninguna cifra de memoria." }] }); continue; } return { ag, texto: r.texto || "", hechos }; }
      const rs = await Promise.all(fs.map(async p => { const f = p.functionCall, x = await ejecutar(ag, f.name, f.args || {}, o); hechos.push({ ag, n: f.name, a: f.args || {}, r: x }); return { functionResponse: { name: f.name, id: f.id, response: paraIA(x) } }; })); cs.push({ role: "user", parts: rs });
      if (o.soloDatos && hechos.every(h => h.r.ok)) return { ag, texto: "", hechos };
    }
    return { ag, texto: hechos.map(h => dicho(h.r)).join(" "), hechos };
  }
  /* A quién le toca. Si el tema es claro no hace falta preguntarle a la IA. */
  function porTema(t) { const v = Object.keys(TEMA).filter(k => TEMA[k].test(t)); return v.length === 1 ? v[0] : ""; }
  async function repartir(txt, antes) {
    const t = norm(txt), pregunta = /[?¿]/.test(txt) || /^(cuant|cual|que|como|donde|quien|por que|a cuanto|hay|dime|cuando)/.test(t); if (!pregunta && CUENTA_ALGO.test(t)) return { registro: true };
    const uno = !antes || t.split(" ").length > 4 && !/^(y|pero|entonces|de eso|de esos|por que)\b/.test(t) ? porTema(t) : ""; if (uno) return { encargos: [{ agente: uno, encargo: txt }] };
    const ob = (properties, required) => ({ type: "OBJECT", properties, required, propertyOrdering: Object.keys(properties) }), r = await ia("orquestador", { sistema: SK.oficina.texto + ahora() + "\n\nAhora te piden REPARTIR.", contents: [{ role: "user", parts: [{ text: (antes ? `Antes: ${antes}\n\n` : "") + "Pregunta: " + txt }] }], esquema: ob({ tipo: S("criterio = piden una opinión, una idea o ayuda para decidir algo del negocio", { enum: ["pregunta", "registro", "criterio", "charla"] }), encargos: { type: "ARRAY", items: ob({ agente: S("", { enum: ["bodega", "contabilidad", "pagina"] }), encargo: S("La pregunta completa para ese agente") }, ["agente", "encargo"]) }, cruce: { type: "BOOLEAN", description: "true si hay que comparar lo que dice un agente con lo que dice otro" }, directa: S("Solo si tipo es charla: la respuesta") }, ["tipo", "encargos", "cruce", "directa"]) }); let j = null; try { j = JSON.parse(r.texto); } catch (e) { const m = String(r.texto).match(/\{[\s\S]*\}/); try { j = m && JSON.parse(m[0]); } catch (z) {} }
    if (!j) return { encargos: [{ agente: "contabilidad", encargo: txt }, { agente: "bodega", encargo: txt }], cruce: true }; if (j.tipo === "registro") return { registro: true }; if (j.tipo === "criterio" && O.pensar) return { pensar: true }; if (j.tipo === "charla" && j.directa) return { directa: j.directa };
    const es = (j.encargos || []).map(x => ({ agente: x.agente === "pagina" ? "web" : x.agente, encargo: x.encargo })).filter((x, i, v) => HACE[x.agente] && v.findIndex(y => y.agente === x.agente && y.encargo === x.encargo) === i).slice(0, 4); return es.length ? { encargos: es, cruce: !!j.cruce || new Set(es.map(x => x.agente)).size > 1 } : { directa: j.directa || "¿De qué quieres saber: ventas, gastos, lo que hay en la bodega o la página web?" };
  }
  /* Las diferencias que ya encontró el código y que tienen que ver con la pregunta */
  function delTema(txt, ags) { const w = new Set(norm(txt).split(" ").filter(x => x.length > 3)), todos = O.cruces().filter(c => c.agentes.some(a => ags.includes(a))), v = todos.filter(c => c.agentes.length > 1), si = todos.filter(c => norm(c.txt).split(" ").some(x => w.has(x) && !/^(para|pero|esta|este|entre|cuanto|donde)$/.test(x))); return (si.length ? si : v).slice(0, 6); }

  /* o.voz: para decirlo en voz alta (sin el último paso: lo redacta la voz con los mismos datos) */
  O.preguntar = async (txt, o = {}) => {
    txt = String(txt || "").trim(); if (!txt) return null; const t0 = Date.now(), q = { id: "q" + t0.toString(36), t: t0, q: txt, hechos: [], voz: !!o.voz }, ult = O.hilo[O.hilo.length - 1], antes = ult && t0 - ult.t < 600000 && ult.r ? `«${ult.q}» — ${ult.r.slice(0, 400)}` : ""; O.hilo.push(q); O.hilo = O.hilo.slice(-12); O.ocupada = true; O.trabajando = []; avisa();
    try {
      const t = norm(txt); for (const [re, ag, n, fijo] of DIRECTAS) if (re.test(t)) { const m = t.match(re), a = Object.assign({}, fijo, m && m[1] && periodo({ periodo: m[1] }, hoy()) ? { periodo: /^(semana|mes)$/.test(m[1]) ? (m[1] === "mes" ? "este mes" : /\besta semana\b/.test(t) ? "esta semana" : "semana") : m[1] } : {}); if (ag !== "orquestador") paso(ag); const r = n === "cruce" ? cruceTxt(O.cruces().filter(c => c.nivel > 1)) : await ejecutar(ag, n, a, {}); q.hechos.push({ ag, n, a, r }); q.r = dicho(r); q.tabla = r.tabla; q.al_instante = true; return q; }
      const plan = await repartir(txt, antes); if (plan.registro) { const r = await A.conversar(txt); q.registro = true; q.pasos = r.pasos; q.r = r.texto || "Listo."; return q; } if (plan.directa) { q.r = plan.directa; return q; } if (plan.pensar) { const r = await O.pensar(txt, antes); q.r = r && r.decir || "No lo pude pensar ahora."; q.tabla = r && r.tabla || null; return q; }
      const solo = plan.encargos.length === 1 && !plan.cruce, rs = await Promise.all(plan.encargos.map(x => trabajar(x.agente, x.encargo, { antes, voz: o.voz, soloDatos: o.voz || !solo }))); q.hechos = rs.flatMap(r => r.hechos);
      if (plan.cruce) { const c = delTema(txt, [...new Set(plan.encargos.map(x => x.agente))]); q.hechos.push({ ag: "orquestador", n: "cruce", a: {}, r: { ok: true, decir: c.length ? "Lo que no cuadra: " + c.map(x => x.txt).join(" ") : "Comparando los registros de los agentes no aparece ninguna diferencia sobre esto." } }); }
      const datos = q.hechos.map(h => paraIA(h.r)), fuentes = datos.flatMap(d => [d.respuesta, d.tabla || "", d.datos || ""]).concat(txt, hoy().replace(/-/g, " "), antes), conTabla = q.hechos.filter(h => h.r.tabla && h.r.tabla.filas.length > 1); q.tabla = conTabla.length ? conTabla[conTabla.length - 1].r.tabla : null; const crudo = () => q.hechos.filter(h => h.n !== "calcular" && h.n !== "preguntar_a").map(h => dicho(h.r)).filter(Boolean).join(" ");
      if (o.voz) { q.r = crudo() || "No tengo ese dato."; return q; }
      let r = solo ? rs[0].texto : ""; const pide = mas => ia("orquestador", { sistema: SK.oficina.texto + ahora() + "\n\nAhora te piden CONTESTAR.", contents: [{ role: "user", parts: [{ text: `Pregunta: ${txt}\n\nLO QUE DIJERON LOS AGENTES\n${q.hechos.map((h, i) => `[${(AGENTES[h.ag] || {}).n}, ${CONSULTA[h.n] || h.n}] ${datos[i].respuesta}${datos[i].tabla ? "\n" + datos[i].tabla : ""}${datos[i].datos ? "\n" + datos[i].datos : ""}`).join("\n\n")}${mas || ""}` }] }] }).then(x => x.texto || "");
      if (!r) r = await pide(); let malas = inventadas(r, fuentes); if (malas.length) { r = await pide(`\n\nLa respuesta anterior tenía cifras que nadie dio (${malas.slice(0, 5).map(n => num(n, 2)).join("; ")}). Escríbela otra vez usando solo las de arriba.`); malas = inventadas(r, fuentes); if (malas.length) { q.auditor = malas; r = crudo(); } }
      q.r = r.replace(/\*\*/g, "").trim() || crudo(); return q;
    } catch (e) {
      console.warn("Oficina:", e); let z = null; try { z = atajo(txt); } catch (y) { console.error(y); }
      if (z && z.r && z.r.ok) { q.hechos = [z]; q.r = dicho(z.r); q.tabla = z.r.tabla; q.sinIA = e.message; } else { q.mal = true; q.r = `No pude contestar: ${e.message}`; } return q;
    } finally { q.ms = Date.now() - t0; if (act) O.trabajando.forEach(ag => { const h = q.hechos.filter(x => x.ag === ag).slice(-1)[0]; act.listo(ag, h ? dicho(h.r) : ""); }); O.ocupada = false; O.trabajando = []; avisa(); }
  };
  /* Lo que contestó Rex contabilidad, con lo que hizo cada agente: queda en el mismo hilo */
  O.abre = txt => { const q = { id: "q" + Date.now().toString(36), t: Date.now(), q: txt, hechos: [] }; O.hilo.push(q); O.hilo = O.hilo.slice(-12); O.ocupada = true; O.trabajando = []; avisa(); return q; }; O.cierra = (q, d) => { Object.assign(q, d); q.ms = Date.now() - q.t; O.ocupada = false; O.trabajando = []; avisa(); return q; };
  O.quien = q => [...new Set(q.hechos.map(h => h.ag))].filter(a => a !== "orquestador"); O.consulta = n => CONSULTA[n] || n; O.skills = SK; O.modelo = ag => modeloDe(ag, hoja()); O.vaciar = () => { O.hilo = []; avisa(); };
  return O;
}
