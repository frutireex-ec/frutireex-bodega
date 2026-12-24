/* Rex · herramientas: lo ÚNICO que un agente (la voz, el lector de WhatsApp o el de facturas) puede hacer.
   Cada una recibe lo que el agente entendió, lo vuelve exacto con el catálogo, lo revisa contra el inventario y recién ahí lo guarda.
   Siempre contesta { ok, decir } con las cantidades de verdad, o { ok:false, pregunta } si falta algo o hay que confirmar. */
import { norm, numero, num, medir, plural, comoSeDijo, dosMedidas, base, enEmpaques, enPlural, enSingular, lista, CAP, r3, indice, buscarProducto, hablaLugar, buscarLugar, distancia, suenaA, singular } from "./lenguaje.js";
import { calcular, revisar, bajos, gasto, diaDe, horaDe, TIPOS } from "./motor.js";
import { DEL_MENU } from "./catalogo.js";
import { plata, categoriaDe, medioDe, medioTxt, cuadrar, r2, periodo, fechaTxt, rangoTxt, fechaEntera } from "./cuentas.js";
const MENU_N = new Set(DEL_MENU.map(x => norm(x)));

/* En la bodega no se guarda lo preparado: «crema» y «chocolate» ahí son la crema para batir y la cobertura. */
const EN_CRUDO = { crema_reex: "chantilly", choco_derretido: "choco_negro" };
const MIN = 60000, DIA = 86400000;
let sec = 0;
export const nuevoId = (t = Date.now()) => t.toString(36) + (sec = (sec + 1) % 1296).toString(36).padStart(2, "0") + Math.random().toString(36).slice(2, 7);

/* ctx: { cfg, eventos(), guardar(evs), lugar(), ponerLugar(id), autor() (quien escribió el mensaje, solo en los chats), dicho() (lo que se oyó), ahora(), fuente, extra } */
export function crearHerramientas(ctx) {
  const A = () => ctx.ahora ? ctx.ahora() : Date.now();
  let memo = null;
  /* El estado se recalcula solo si llegaron eventos (o cada minuto, por los envíos que se confirman solos). */
  const est = () => { const n = ctx.eventos().length, t = A(), k = n + "|" + Math.floor(t / MIN) + "|" + (ctx.version ? ctx.version() : 0); if (!memo || memo.k !== k) { const st = calcular(ctx.eventos(), ctx.cfg, t); memo = { k, st, idx: indice(Object.values(st.prods)) }; } return memo.st; };
  const P = id => est().prods[id];
  const L = id => ctx.cfg.lugares.find(l => l.id === id);
  const locales = () => ctx.cfg.lugares.filter(l => l.tipo === "local").length;
  const H = id => hablaLugar(L(id), locales());
  const primero = tipo => (ctx.cfg.lugares.find(l => l.tipo === tipo) || {}).id;
  const nom = p => p.f || p.n.toLowerCase();
  const txt = it => comoSeDijo(P(it.p), it);
  const txts = items => lista(items.map(txt));
  const hay = (l, p) => { const q = est().stock[l][p]; return q == null ? null : q; };
  /* Fuera de la bodega los empaques ya están abiertos: en los locales la fruta y lo preparado se dicen en kilos, y los vasos o aguas de uno en uno. */
  const enKilos = (p, l) => l && (p.u === "u" ? (L(l) || {}).tipo !== "bodega" : (p.cat === "fruta" || p.cat === "prep") && (L(l) || {}).tipo === "local");
  const cuanto = (p, q, l) => Math.abs(q) <= 0.0005 ? "nada" : ((!enKilos(p, l) && enEmpaques(p, q)) || base(p, q)).replace(" + ", " y ");
  /* «5 baldes de frutilla», «12 bananos», «1 caja y 450 unidades de vasos Medium» */
  const cuantoDe = (p, q, l) => { const c = cuanto(p, q, l); return p.u === "u" && /^[\d.]+ unidad(es)?$/.test(c) ? num(q, 0) + " " + (Math.abs(q) === 1 ? enSingular(nom(p)) : enPlural(nom(p))) : c + " de " + nom(p); };
  /* un solo empaque o unidad → verbo en singular («salió 1 balde», «salieron 2 kg») */
  const uno = items => items.length === 1 && (items[0].e && items[0].e !== "unidad" ? items[0].n : items[0].q) <= 1;
  const chico = s => { s = String(s || ""); return s.charAt(0).toLowerCase() + s.slice(1); };
  const cnt = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  /* Lo de esta conversación: registros sin responsable, el último nombre dicho, los registros hechos aquí y el conteo que está abierto */
  const sinResp = [], deEsta = new Set(); let ultimoResp = "", apartado = "", conteoDe = null, nombreNuevo = "", dudaN = "", tResp = 0;
  const mal = (pregunta, mas) => Object.assign({ ok: false, pregunta }, mas);

  /* ── personas ── */
  function persona(n) {
    const t = norm(n).replace(/^(soy|me llamo|a nombre de|fue|con|el|la|de)\s+/, ""); if (!t || /^(yo|nadie|no se|otro|el mismo|la misma|desconocido|n a)$/.test(t)) return "";
    const todas = ctx.cfg.personas || []; let mejor = null, d0 = 9;
    for (const p of todas) for (const f of [p.n, ...(p.ap || [])]) { const g = norm(f); if (g === t || g.split(" ")[0] === t || (t.length > 3 && suenaA(g.split(" ")[0]) === suenaA(t))) return p.n; const d = distancia(g, t, 1); if (t.length >= 5 && d <= 1 && d < d0) { d0 = d; mejor = p.n; } }
    return mejor || t.split(" ").slice(0, 3).map(CAP).join(" ");
  }

  /* ── lo dicho → renglones exactos ── */
  function renglones(items, o = {}) {
    const out = [], dudas = [], tomado = [];
    for (const it of items || []) {
      const dicho = String(it.producto || "").trim(); if (!dicho) continue;
      if (MENU_N.has(norm(dicho))) { dudas.push({ de: dicho, tipo: "menu", pregunta: `«${dicho}» es del menú y no se guarda en el inventario. ¿Qué insumos se usaron y cuánto?` }); continue; }
      let r = P(dicho) ? { id: dicho, conf: 1, empate: [] } : buscarProducto((est(), memo.idx), dicho);
      /* «basura» + «fundas» = fundas de basura: la medida ayuda a elegir entre los que ya se parecían, nunca inventa uno */
      if (r && (!r.id || r.empate.length) && it.medida) { const r2 = buscarProducto(memo.idx, dicho + " " + it.medida); if (r2 && r2.id && !r2.empate.length && r.empate.includes(r2.id)) r = r2; }
      if (!r || !r.id) { const c = r ? r.empate.map(x => P(x).n) : []; dudas.push({ de: dicho, tipo: "no_existe", pregunta: `No tengo «${dicho}» en la lista.` + (c.length ? ` ¿Es ${lista(c).replace(/ y ([^y]*)$/, " o $1")}?` : " ¿Cómo más le dicen, o lo agrego como producto nuevo?") }); continue; }
      if (r.empate.length) { dudas.push({ de: dicho, tipo: "cual", pregunta: `¿Cuál: ${r.empate.slice(0, 3).map(x => nom(P(x))).join(" o ")}?` }); continue; }
      if (r.conf < 0.9) tomado.push(`«${dicho}» como ${P(r.id).n}`);
      let id = r.id; if (o.crudo && EN_CRUDO[id] && P(EN_CRUDO[id])) id = EN_CRUDO[id];
      const p = P(id), n = numero(it.cantidad);
      if (n == null || n < 0 || (n === 0 && !o.cero)) { dudas.push({ de: dicho, tipo: "cantidad", pregunta: `¿Cuánto de ${nom(p)}?` }); continue; }
      let m = n === 0 ? { q: 0, n: 0, e: p.u === "u" ? "unidad" : p.u } : medir(p, n, it.medida, numero(it.cuanto_trae) || 0);
      /* «5 de crema»: solo se mide en kilos. «Leche condensada 5», al contar en un local: la lata, la funda y el kilo son lo mismo */
      if (m.falta) { const abiertos = (p.e || []).filter(e => !/^(caja|bulto|saco|quintal)$/.test(e[0])); if (m.opciones.length === 1 || (o.local && abiertos.length && abiertos.every(e => e[1] === 1))) m = medir(p, n, p.u === "kg" ? "kilo" : "litro", 0); }
      if (m.falta) { dudas.push({ de: dicho, tipo: "medida", pregunta: `¿${CAP(num(n))} qué de ${nom(p)}: ${m.opciones.slice(0, 4).join(", ").replace(/, ([^,]*)$/, " o $1")}?` }); continue; }
      if (m.desconocida) { dudas.push({ de: dicho, tipo: "empaque", pregunta: `No sé cuánto trae ${/a$/.test(m.desconocida) ? "una" : "un"} ${m.desconocida} de ${nom(p)}. ¿Cuánto${p.u === "u" ? "s vienen" : p.u === "kg" ? "s kilos son" : "s litros son"}?` }); continue; }
      const x = { p: id, q: m.q, n: m.n, e: m.e }; if (it.nota) x.nota = String(it.nota).slice(0, 120); if (m.nuevo) x.trae = m.nuevo;
      const costo = numero(it.total); if (costo > 0) x.costo = Math.round(costo * 100) / 100;
      const ya = out.find(y => y.p === x.p && y.e === x.e && !x.costo && !y.costo); if (ya) { /* «tres baldes, uno muy maduro» → 3 baldes, con la nota «1 balde muy maduro» */ const con = z => z.nota ? `${num(z.n, z.n % 1 ? 2 : 0)} ${z.e === "unidad" ? "" : plural(z.e, z.n) + " "}${z.nota}` : ""; const nota = ya.junta ? [ya.nota, con(x)] : [con(ya), con(x)]; ya.nota = nota.filter(Boolean).join("; ") || undefined; Object.defineProperty(ya, "junta", { value: true, configurable: true }); ya.q = r3(ya.q + x.q); ya.n = r3(ya.n + x.n); } else out.push(x);
    }
    if (tomado.length && ctx.alTomar) ctx.alTomar(tomado); return { items: out, dudas, tomado };
  }
  /* Si dijeron cuánto trae un empaque que no estaba, el catálogo lo aprende. */
  function aprender(items, t) {
    return items.filter(i => i.trae).map(i => { const p = P(i.p), e = (p.e || []).filter(x => x[0] !== i.e).concat([[i.e, i.trae]]); delete i.trae; return { id: nuevoId(t), t, tipo: "producto", prod: { id: p.id, e } }; });
  }
  const TIPO = { envio: "envio", salida: "envio", traslado: "envio", despacho: "envio", mover: "envio", entrada: "entrada", compra: "entrada", ingreso: "entrada", merma: "merma", danado: "merma", botado: "merma", dano: "merma", perdida: "merma",
    consumo: "consumo", regalo: "consumo", uso: "consumo", preparacion: "preparacion", produccion: "preparacion", pedido: "pedido", venta: "venta" };

  function momento(a) { const t = A(); if (a.t > 0) return a.t; const m = numero(a.hace_minutos); return m > 0 && m < 60 * 24 * 8 ? t - m * MIN : t; }

  function poner(ev, extra, callado) {
    ev.id = ev.id || nuevoId(ev.t); ev.fuente = ev.fuente || ctx.fuente || "pantalla";
    if (ctx.extra) Object.assign(ev, ctx.extra(ev));
    const evs = [...(extra || []), ev]; evs.forEach(e => { e.fuente = e.fuente || ev.fuente; }); ctx.guardar(evs); memo = null; deEsta.add(ev.id);
    if (ev.tipo === "anula") { const k = sinResp.indexOf(ev.ref); if (k >= 0) sinResp.splice(k, 1); } else ctx.ultimo = ev.id;
    apartado = ""; if (ev.resp) ultimoResp = ev.resp; else if (ev.tipo !== "producto" && !callado) sinResp.push(ev.id); return ev;
  }
  const anular = (ref, resp, obs, callado) => poner({ t: A(), tipo: "anula", ref, resp: resp || undefined, obs }, null, callado);
  /* ── Quién lo hizo ── Va en cada registro y se pregunta cada vez: quien está en la bodega no es quien está en producción.
     El nombre vale solo para lo que se dijo en ese pedido y nunca pasa al siguiente. En los chats es quien escribió el mensaje. */
  const elMismo = x => /^(?:(?:es |fue )?(?:el|la|los|las|ell?a?) mism[oa]s?|igual|tambien|(?:el|ella) tambien)\b/.test(norm(x || ""));
  /* Qué clase de registro es: quien pagó el gas no tiene por qué ser quien botó la leche */
  const clase = id => { const e = ctx.eventos().find(x => x.id === id); return !e ? "" : ["recepcion", "decision"].includes(e.tipo) ? "llegada" : e.tipo; };
  const HIZO = [[/\bpag(o|ue|aron|amos)\b/, ["gasto", "entrada"]], [/\b(boto|botaron|dano|danaron|rompio|cayo|cayeron)\b/, ["merma"]], [/\b(llevo|lleva|llevaron|mando|manda|saco|despacho|envio)\b/, ["envio"]], [/\b(preparo|prepararon|lavo|pico|batio)\b/, ["preparacion"]], [/\b(conto|contaron)\b/, ["conteo"]], [/\bcerro\b/, ["cierre"]], [/\b(recibio|recibieron|recogio)\b/, ["llegada", "entrada"]], [/\b(compro|trajo|trajeron)\b/, ["entrada", "gasto"]], [/\baviso\b/, ["aviso"]], [/\bpidio\b/, ["pedido"]]];
  /* De cuáles habla quien contesta: «lo pagó Marcela» es el gasto; «todo» o «soy Ana», todos; un nombre solo, lo último que se preguntó */
  function suyos() {
    const t = dichoN(); if (sinResp.length < 2 || SOY.test(t) || /\b(tod[oa]s?|amb[oa]s|l[oa]s (dos|tres|cuatro))\b/.test(t)) return sinResp.splice(0);
    const v = HIZO.find(x => x[0].test(t) && sinResp.some(id => x[1].includes(clase(id)))), c = v ? v[1] : [clase(sinResp[sinResp.length - 1])], si = sinResp.filter(id => c.includes(clase(id))); si.forEach(id => sinResp.splice(sinResp.indexOf(id), 1)); return si;
  }
  const anterior = () => { const m = sinResp.length === 1 && est().movs.find(x => x.id === sinResp[0]); return `¿Y quién es el responsable de lo anterior${m ? ": " + F.describir(m, true) : ""}?`; };
  function quien(a) { let n = a.responsable ? (elMismo(a.responsable) ? ultimoResp : persona(a.responsable)) : ""; if (n && !conocida(n)) { dudaN = n; nombreNuevo = NO_ES.test(norm(n)) ? "" : n; n = ""; } return n || apartado || (ctx.autor ? ctx.autor() : "") || ""; }
  /* Un nombre que nadie ha usado puede ser alguien nuevo o el oído que falló («Maciel» por Marcela): se confirma una sola vez */
  const oral = () => /^(voz|texto)$/.test(ctx.fuente || ""), conocida = n => !oral() || !(ctx.cfg.personas || []).length || n === nombreNuevo || ctx.cfg.personas.some(p => p.n === n) || ctx.eventos().some(e => e.resp === n);
  /* A quién del equipo se parece más lo que se oyó */
  function parecido(...xs) { const junto = x => norm(x).replace(/ /g, ""), oidos = xs.map(x => norm(x).split(" ").length <= 3 ? junto(x) : "").filter(Boolean); let m = "", d0 = 9; (ctx.cfg.personas || []).forEach(p => oidos.forEach(t => { const f = junto(p.n.split(" ")[0]), d = Math.min(distancia(f, t, 4), distancia(suenaA(f), suenaA(t), 4)); if (d <= Math.max(2, Math.floor(f.length / 2)) && d < d0) { d0 = d; m = p.n; } })); return m; }
  /* «Más allá», «pasar», «para»: así se oye un nombre con ruido. No se guarda como persona nueva ni se repite en voz alta */
  const NO_ES = /^(para|pasa[a-z]*|mas|alla|aca|aqui|ahi|ahora|nada|todo|casa|cosa|sala|dale|vale|bueno|mira|oye|claro|eso|es[ae]|est[ae]|hola|matela|metela|tenes|tienes|tena|sale|deja[a-z]*|entonces|trae[a-z]*|lleva[a-z]*|manda[a-z]*|quien|como|cuando|donde|una?|dos|tres)\b/;
  function dudaNombre(n) { const m = parecido(n, dichoN()); if (NO_ES.test(norm(n))) return m ? `¿Dijiste ${m}?` : "No te entendí el nombre. ¿Cómo se llama?"; return `No tengo a ${n} en el equipo. ¿Dijiste ${n}${m ? " o " + m : ", o quién es"}?`; }
  const SOY = /\b(soy|habla|me llamo|mi nombre es)\b/, dichoN = () => norm(ctx.dicho ? ctx.dicho() : "");
  /* n0 = cuántos registros estaban sin nombre antes de esta llamada. Si quedó uno de antes, la pregunta los junta. */
  function pedirResp(r, n0, q) {
    const nuevos = sinResp.length - n0; if (!sinResp.length) return r;
    if (nuevos <= 0) { /* este ya tiene nombre, pero el anterior no: «soy Ana» contesta por los dos; «lo lleva Saúl», solo por este */
      if (SOY.test(dichoN())) { ponerResp(sinResp.splice(0), ultimoResp); return r; }
      r.falta = "responsable"; r.pregunta = anterior(); return r;
    }
    if (dudaN && NO_ES.test(norm(dudaN))) r.propone = parecido(dudaN, dichoN());
    r.falta = "responsable"; r.pregunta = dudaN ? dudaNombre(dudaN) : n0 > 0 ? (sinResp.some(id => clase(id) !== clase(sinResp[sinResp.length - 1])) ? q || "¿Quién es el responsable de esto último?" : "¿Quién es el responsable de todo eso?") : q || "¿Quién es el responsable?"; dudaN = ""; return r;
  }
  function ponerResp(ids, n) { const evs = ctx.eventos(), t = A(); ids = [...new Set(ids)].filter(id => evs.some(e => e.id === id)); if (ids.length) { ctx.guardar(ids.map(ref => { const e = evs.find(x => x.id === ref), d = { id: nuevoId(t), t, tipo: "dato", ref, resp: n, fuente: ctx.fuente || "pantalla" }; if (e.tipo === "anula") d.de = e.ref; if (e.tipo === "conteo") conteoDe = { l: e.en, n, t }; return d; })); memo = null; tResp = t; } ultimoResp = n; return ids.length; }
  const nombre = r => r ? `, a nombre de ${r}` : "";
  /* A dónde sigue un producto según su recorrido */
  function sigue(p, de) { const t = L(de).tipo, r = p.ruta || ["bodega", "local"], i = r.indexOf(t), sig = i >= 0 ? r[i + 1] : null; if (!sig) return null; const ls = ctx.cfg.lugares.filter(l => l.tipo === sig); return ls.length === 1 ? ls[0].id : null; }
  function viene(p, a) { const t = L(a).tipo, r = p.ruta || ["bodega", "local"], i = r.indexOf(t), ant = i > 0 ? r[i - 1] : null; return ant ? primero(ant) : (t === "bodega" ? null : primero("bodega")); }

  /* Lavar y picar fruta no crea fruta. Lo preparado que no tiene receta sale de lo que ya había ahí («hay»), de otro lugar (su id) o estaba ahí sin que
     nadie lo anotara («ya»). Si no alcanza lo que había, se pregunta de dónde salió. En los chats y en la pantalla se toma el recorrido normal del producto. */
  function origen(a, items, l, st) {
    const crudos = items.filter(i => !(ctx.cfg.preps || {})[i.p] && !P(i.p).prep), r = {}; let falta = crudos.filter(i => (st.stock[l][i.p] || 0) + 0.0005 < i.q); crudos.forEach(i => { i.o = "hay"; });
    let de = a.sale_de ? buscarLugar(ctx.cfg.lugares, a.sale_de) || (/\b(aqui|ahi|alli|mismo|estaba|estaban|habia)\b/.test(norm(a.sale_de)) ? l : null) : null;
    if (!falta.length) { /* alcanza con lo que ya había. Si dijeron que lo trajeron de otro lugar, se descuenta de allá, salvo que ese envío ya esté anotado: no se cuenta dos veces */
      if (!de || de === l || !crudos.length) return r; const traido = p => st.movs.filter(m => m.tipo === "envio" && m.ev.de === de && m.ev.a === l && A() - m.t < DIA).reduce((s, m) => s + (m.ev.items || []).filter(i => i.p === p).reduce((z, i) => z + i.q, 0), 0);
      if (crudos.every(i => traido(i.p) + 0.0005 >= i.q)) { r.ya = de; return r; } falta = crudos;
    }
    const nat = viene(P(falta[0].p), l), u1 = uno(falta);
    if (/proveed|compr|mercado/.test(norm(a.sale_de || ""))) { r.compra = falta.map(i => ({ p: i.p, q: i.q, n: i.n, e: i.e })); return r; }
    if (!de) {
      const tr = st.transito.find(x => x.a === l && x.queda.some(q => falta.some(i => i.p === q.p)));
      if (/^(voz|texto)$/.test(ctx.fuente || "")) return tr ? { pregunta: `En camino ${uno(tr.queda) ? "viene" : "vienen"} ${resumenEnvio(tr)}, sin confirmar. ¿Es eso lo que prepararon?`, pista: "Si dice que sí, usa recibir con todo_bien=true y después repite registrar igual." } : { pregunta: `No tengo anotado que ${H(l).en} hubiera ${txts(falta)}. ¿${u1 ? "Vino" : "Vinieron"} ${nat && nat !== l ? H(nat).de : "de un proveedor"} o ya ${u1 ? "estaba" : "estaban"} ahí?`, pista: `Repite la misma llamada con sale_de = el lugar de donde lo trajeron, o sale_de = ${L(l).n} si ya estaba ahí.` };
      de = nat || l; r.supuse = de === l ? "" : `Tomé que ${u1 ? "vino" : "vinieron"} ${H(de).de}.`;
    }
    falta.forEach(i => { i.o = de === l ? "ya" : de; }); if (de !== l) r.de = de; return r;
  }

  /* ── Completar ── «costaron cuarenta y cinco», «los trajo don Pedro», «se pagó con la caja», «los trajeron de la bodega»: un dato más de lo que
     se acaba de registrar. El registro se rehace con ese dato y sigue siendo uno solo. */
  const costoDe = e => e.total > 0 ? e.total : r2((e.items || []).reduce((s, i) => s + (i.costo || 0), 0)), conCosto = e => e.tipo !== "entrada" ? "" : (costoDe(e) > 0 ? ", por " + plata(costoDe(e)) : "") + (e.pago ? ", " + medioTxt(e.pago) : "");
  /* de qué caja salió el dinero: la del local donde entró, la de este equipo o la del primer local */
  const suCaja = a => { const aqui = ctx.lugar && ctx.lugar(), ls = ctx.cfg.lugares.filter(l => l.tipo === "local"); return (ls.find(l => l.id === a) || ls.find(l => l.id === aqui) || ls[0] || {}).id; };
  function completar(n, a, st) {
    const tot = numero(a.total);
    if (n.tipo === "entrada") {
      if (a.proveedor) n.prov = CAP(String(a.proveedor).trim()).slice(0, 80);
      if (tot > 0) { if (n.items.length === 1) { n.items[0].costo = r2(tot); delete n.total; } else n.total = r2(tot); }
      if (a.pagado_con) { const p = medioDe(a.pagado_con); if (!p) return { pregunta: "¿Se pagó con la caja, por transferencia o queda por pagar?" }; n.pago = p; if (p === "CAJA DEL DÍA") n.caja = suCaja(n.a); else delete n.caja; }
      return {};
    }
    if (n.tipo === "preparacion" && a.sale_de) { const x = origen(a, n.items, n.en, st); if (x.pregunta) return { pregunta: x.pregunta }; if (x.ya) return { nada: `Eso ya está anotado: salió ${H(x.ya).de} ${H(n.en).a}.` }; if (x.de) n.de = x.de; else delete n.de; return x.de || x.compra ? {} : { nada: `Ya estaba ${H(n.en).en}: no cambia nada.` }; }
    if (n.tipo === "gasto") { if (tot > 0) n.total = r2(tot); if (a.proveedor) n.prov = CAP(String(a.proveedor).trim()).slice(0, 80); if (a.pagado_con) n.pago = medioDe(a.pagado_con) || n.pago; return {}; }
    return { nada: `Lo último fue: ${F.describir({ ev: n, tipo: n.tipo }, true)}. ¿Es de eso?` };
  }

  function avisosTxt(av, ev) {
    const t = [];
    av.forEach(x => { const p = x.p && P(x.p);
      if (x.tipo === "no_alcanza") t.push(`${CAP(H(x.l).en)} ${x.hay > 0.0005 ? "solo tengo " + cuanto(p, x.hay) + " de " + nom(p) : "ya no me consta que haya " + nom(p)}`);
      else if (x.tipo === "mucho") t.push(`${txts(ev.items.filter(i => i.p === x.p))} es mucho más de lo normal`);
      else if (x.tipo === "repetido") t.push(`Eso mismo ya se registró a las ${horaDe(x.t)}${x.resp ? " con " + x.resp : ""}`); });
    return t;
  }

  const F = {
    /* ───────────── Movimientos ───────────── */
    registrar(a) {
      const st = est(), n0 = sinResp.length, tipo = TIPO[norm(a.tipo)] || null; if (!tipo) return mal("¿Qué fue: entró, salió, se dañó, se gastó o se preparó?");
      const aqui = ctx.lugar && ctx.lugar(); let de = a.de ? buscarLugar(ctx.cfg.lugares, a.de) : null, para = a.a ? buscarLugar(ctx.cfg.lugares, a.a) : null;
      const queLocal = x => /^(el |al |del )?(local|tienda)$/.test(norm(x || ""));
      if ((a.a && !para && queLocal(a.a)) || (a.de && !de && queLocal(a.de))) { if (aqui && L(aqui).tipo === "local") { if (a.a && !para) para = aqui; else de = aqui; } else return mal(`¿Cuál local: ${ctx.cfg.lugares.filter(l => l.tipo === "local").map(l => H(l.id).art).join(" o ")}?`); }
      if (tipo === "entrada") { para = para || (aqui && L(aqui).tipo !== "produccion" ? aqui : null) || primero("bodega"); }
      else if (tipo === "envio") { if (!de) de = aqui && aqui !== para ? aqui : null; }
      else if (tipo === "pedido") { para = para || aqui; }
      else { de = de || para || aqui; para = null; }
      /* se manda lo que pidieron: si no dijeron la medida, es la del pedido («me mandas una caja» … «va con Saúl»: 1 caja, no 1 vaso) */
      if (tipo === "envio") a = Object.assign({}, a, { items: (a.items || []).map(i => { if (i.medida || !(numero(i.cantidad) > 0)) return i; const r = P(i.producto) ? { id: i.producto, empate: [] } : buscarProducto(memo.idx, i.producto || ""), ids = r ? [r.id, ...r.empate].flatMap(z => [z, EN_CRUDO[z]]) : [], o = st.pedidos.filter(p => (!para || p.a === para) && (!de || p.de === de)).flatMap(p => p.items || []).find(z => ids.includes(z.p) && z.e && z.e !== "unidad" && Math.abs(z.n - numero(i.cantidad)) < 0.001); return o ? Object.assign({}, i, { medida: o.e }) : i; }) });
      const donde = tipo === "entrada" ? para : de, crudo = !!donde && L(donde).tipo === "bodega" && tipo !== "preparacion";
      const { items, dudas } = renglones(a.items, { crudo });
      if (dudas.length) return mal(dudas[0].pregunta, { dudas: dudas.map(d => d.pregunta), entendido: items.length ? txts(items) : "", noExiste: dudas.filter(d => d.tipo === "no_existe").map(d => d.de), confusos: dudas.map(d => d.de) });
      if (!items.length) return mal(tipo === "envio" ? "¿Qué llevo y cuánto?" : "¿Qué producto y cuánto?");
      if (tipo === "envio") {
        if (!para) { const ds = [...new Set(items.map(i => sigue(P(i.p), de || primero("bodega"))))]; if (ds.length === 1 && ds[0] && de) para = ds[0]; else return mal(`¿A dónde ${items.length > 1 ? "van" : "va"} ${txts(items)}: ${ctx.cfg.lugares.filter(l => l.id !== de).map(l => H(l.id).art).join(", ").replace(/, ([^,]*)$/, " o $1")}?`); }
        if (!de) { const ds = [...new Set(items.map(i => viene(P(i.p), para)))]; if (ds.length === 1 && ds[0]) de = ds[0]; else return mal(`¿De dónde ${items.length > 1 ? "salen" : "sale"} ${txts(items)}?`); }
        if (de === para) return mal(`Eso ya está ${H(de).en}. ¿A dónde lo llevo?`);
      }
      if (tipo === "pedido" && para) { /* si quedó al revés (la crema se le pide a producción, no al local), se endereza con el recorrido del producto */
        const nat = (m, r) => items.every(i => viene(P(i.p), r) === m), otro = de || (aqui !== para ? aqui : null); if (otro && !nat(otro, para) && nat(para, otro)) { const x = para; para = otro; de = x; }
      }
      if (tipo === "pedido" && para) { /* «vasos y crema»: los vasos se piden a la bodega y la crema a producción. Son dos pedidos. */
        const aQuien = i => { const v = viene(P(i.p), para); return de && !(P(i.p).prep && v) ? de : v || de || primero("bodega"); }, g = {}; items.forEach(i => { const q = aQuien(i); (g[q] = g[q] || []).push(i); }); const ks = Object.keys(g).filter(k => k !== para);
        if (ks.length > 1) { a = Object.assign({}, a, { responsable: quien(a) }); const rs = ks.map(k => F.registrar(Object.assign({}, a, { de: L(k).n, a: L(para).n, items: g[k].map(i => ({ producto: i.p, cantidad: i.n, medida: i.e === "unidad" ? "" : i.e, nota: i.nota })) }))), malo = rs.find(r => !r.ok); if (malo) return malo; const u = rs[rs.length - 1]; return Object.assign({}, u, { ids: rs.map(r => r.id), decir: `Pedido hecho: ${H(para).art} pide ${lista(ks.map(k => `${txts(g[k])} ${H(k).a}`))}${nombre(quien(a))}.` }); }
        if (ks.length === 1) de = ks[0];
      }
      if (tipo === "pedido") { if (!para) return mal("¿Para qué lugar es el pedido?"); if (!de) { const ds = [...new Set(items.map(i => viene(P(i.p), para)))]; de = ds.length === 1 ? ds[0] : primero("bodega"); } if (!de || de === para) return mal("¿A quién se lo pido: a la bodega o a producción?"); }
      if (!de && !["entrada", "pedido"].includes(tipo)) return mal("¿En qué lugar pasó?");
      let supuse = "", compra = null; const t = momento(a), ev = { t, tipo, items, resp: quien(a), fuente: ctx.fuente || "pantalla" }; if (a.observacion) ev.obs = CAP(String(a.observacion).trim()).slice(0, 300);
      if (tipo === "entrada") { ev.a = para; if (a.proveedor) ev.prov = CAP(String(a.proveedor).trim()).slice(0, 80); if (a.documento) ev.doc = String(a.documento).slice(0, 40); const tot = numero(a.total); if (tot > 0) { if (items.length === 1) items[0].costo = items[0].costo || r2(tot); else ev.total = tot; } const pg = medioDe(a.pagado_con || ""); if (pg) { ev.pago = pg; if (pg === "CAJA DEL DÍA") ev.caja = suCaja(para); } }
      else if (tipo === "preparacion") {
        ev.en = de; ev.usa = [];
        const u = a.usa && a.usa.length ? renglones(a.usa, { crudo: true }) : null; if (u && u.dudas.length) return mal(u.dudas[0].pregunta);
        if (u && u.items.length) ev.usa = u.items;
        else items.forEach(i => { const r = (ctx.cfg.preps || {})[i.p]; if (r) Object.keys(r.usa).forEach(k => { if (P(k)) ev.usa.push({ p: k, q: r3(r.usa[k] * i.q / r.sale) }); }); });
        const x = origen(a, items, de, st); if (x.pregunta) return mal(x.pregunta, { requiere: "origen", pista: x.pista }); if (x.de) ev.de = x.de; supuse = x.supuse; compra = x.compra;
      }
      else { ev.de = de; if (para) ev.a = para; }
      if (tipo === "envio" && (ctx.cfg.directo || a.ya_llego)) ev.directo = true;
      if (tipo === "envio") { const pd = st.pedidos.find(p => p.de === de && p.a === para && p.queda.some(q => items.some(i => i.p === q.p))); if (pd) ev.ref = pd.id; }
      /* el agente repite el registro que acaba de hacer, con algo nuevo: se completa ese, no se crea otro */
      if (oral() && !a.confirmado) {
        const lleva = x => (x.items || []).map(i => i.p + ":" + r3(i.q)).sort().join(), va = st.movs.find(m => deEsta.has(m.id) && m.tipo === tipo && t - m.t < 10 * MIN && m.ev.a === ev.a && m.ev.en === ev.en && (tipo === "preparacion" || m.ev.de === ev.de) && lleva(m.ev) === lleva(ev));
        if (va) { const e = va.ev, d = {}, c = costoDe(ev); if (ev.prov && ev.prov !== e.prov) d.proveedor = ev.prov; if (c > 0 && Math.abs(c - costoDe(e)) > 0.004) d.total = c; if (ev.pago && ev.pago !== e.pago) d.pagado_con = a.pagado_con; if (ev.obs && !(e.obs || "").includes(ev.obs)) d.observacion = ev.obs; if (tipo === "preparacion" && a.sale_de && !e.de) d.sale_de = a.sale_de;
          const q = ev.resp && ev.resp !== e.resp ? ev.resp : ""; if (Object.keys(d).length) return F.corregir(Object.assign({ que: "completar", id: va.id, responsable: q || undefined }, d)); if (q && !e.resp) return F.responsable({ nombre: q, id: va.id }); }
      }
      if (tipo === "entrada" && !a.confirmado && !a.proveedor) { const tr = st.transito.find(x => x.a === para && x.queda.some(q => items.some(i => i.p === q.p))); if (tr) return mal(`Hay un envío en camino: ${resumenEnvio(tr)}. ¿Es ese el que llegó, o es una compra nueva?`, { requiere: "confirmar", pista: "Si es el envío, usa recibir. Si es una compra, repite registrar con confirmado=true." }); }
      const av = revisar(ev, st, ctx.cfg).filter(x => x.tipo !== "sin_conteo" && !(tipo === "pedido"));
      if (av.length && !a.confirmado) return mal(`${lista(avisosTxt(av, ev))}. ¿Igual registro ${txts(items)}?`, { requiere: "confirmar", avisos: av });
      if (av.length) ev.avisos = av.map(x => x.tipo + (x.p ? ":" + x.p : ""));
      if (compra) poner({ t: t - 1, tipo: "entrada", a: de, items: compra, resp: ev.resp });
      const nuevos = aprender(items, t), u1 = uno(items); poner(ev, nuevos);
      const st2 = est(), r = { ok: true, id: ev.id };
      const v = { entrada: () => `Listo: ${u1 ? "entró" : "entraron"} ${txts(items)} ${H(para).a}${ev.prov ? ", de " + ev.prov : ""}${conCosto(ev)}`, envio: () => `Listo: ${txts(items)} ${H(de).de} ${H(para).a}`, merma: () => `Anotado: se ${u1 ? "botó" : "botaron"} ${txts(items)} ${H(de).en}`, consumo: () => `Anotado: se ${u1 ? "gastó" : "gastaron"} ${txts(items)} ${H(de).en}`,
        venta: () => `Anotado: se ${u1 ? "vendió" : "vendieron"} ${txts(items)} ${H(de).en}`, preparacion: () => `Listo: se ${u1 ? "preparó" : "prepararon"} ${txts(items)} ${H(de).en}${ev.de ? `, ${u1 ? "traído" : "traídos"} ${H(ev.de).de}` : ""}`, pedido: () => `Pedido hecho: ${H(para).art} pide ${txts(items)} ${H(de).a}` };
      r.decir = v[tipo]() + nombre(ev.resp) + ".";
      if (items.length === 1 && ["envio", "merma", "consumo", "venta"].includes(tipo)) { const v2 = items.filter(i => st2.conteos[de][i.p]).map(i => ({ p: P(i.p), h: st2.stock[de][i.p] })), si = v2.filter(x => x.h > 0.0005), no = v2.filter(x => x.h <= 0.0005);
        if (v2.length) r.quedan = [si.length ? `${CAP(H(de).en)} ${si.length === 1 && /^1 (?!.* y )/.test(cuanto(si[0].p, si[0].h, de)) ? "queda" : "quedan"} ${lista(si.map(x => cuantoDe(x.p, x.h, de)))}.` : "", no.length ? `${si.length ? "Ya" : CAP(H(de).en) + " ya"} no queda ${lista(no.map(x => nom(x.p))).replace(" y ", " ni ")}.` : ""].filter(Boolean).join(" "); }
      const bj = bajos(st2, ctx.cfg, de || para).filter(b => items.some(i => i.p === b.p)); if (bj.length && tipo !== "pedido" && tipo !== "entrada") r.alerta = `Ojo: ${lista(bj.map(b => nom(P(b.p))))} ${bj.length > 1 ? "están" : "está"} por debajo del mínimo ${H(bj[0].l).en}.`;
      if (tipo === "envio" && !ev.directo) r.nota = `Queda en camino hasta que lo confirmen ${H(para).en}.`;
      if (supuse) r.nota = supuse;
      return pedirResp(r, n0);
    },

    /* «mándale lo que pidió Guayllabamba» */
    despachar(a) {
      const st = est(), aqui = ctx.lugar && ctx.lugar(), para = a.a ? buscarLugar(ctx.cfg.lugares, a.a) : null, de = a.de ? buscarLugar(ctx.cfg.lugares, a.de) : aqui && L(aqui).tipo !== "local" ? aqui : null;
      const cand = st.pedidos.filter(p => (!para || p.a === para)), ps = cand.filter(p => !de || p.de === de);
      if (!ps.length) return mal(cand.length ? `Lo que pide ${H(cand[0].a).art} se lo pidió ${H(cand[0].de).a}: ${resumenItems(cand[0].queda)}. ¿Sale ${H(cand[0].de).de}?` : `No hay pedidos pendientes${para ? " " + H(para).de : ""}.`);
      if (new Set(ps.map(p => p.a)).size > 1) return mal(`Hay pedidos de varios lugares: ${lista(ps.map(p => `${H(p.a).art} pide ${resumenItems(p.queda)}`))}. ¿Cuál despacho?`);
      if (new Set(ps.map(p => p.de)).size > 1) return mal(`${CAP(H(ps[0].a).art)} pidió ${lista(ps.map(p => `${resumenItems(p.queda)} ${H(p.de).a}`))}. ¿Cuál despacho?`);
      const items = ps.flatMap(p => p.queda.map(q => { const o = (p.items || []).find(i => i.p === q.p && Math.abs(i.q - q.q) < 0.001 && i.e && i.e !== "unidad"); return o ? { producto: q.p, cantidad: o.n, medida: o.e } : { producto: q.p, cantidad: q.q, medida: P(q.p).u === "u" ? "unidad" : P(q.p).u === "kg" ? "kilo" : "litro" }; }));
      return F.registrar({ tipo: "envio", de: L(ps[0].de).n, a: L(ps[0].a).n, items, responsable: a.responsable, confirmado: a.confirmado, t: a.t });
    },

    /* ───────────── Llegadas ───────────── */
    recibir(a) {
      const st = est(), n0 = sinResp.length, aqui = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : (ctx.lugar && ctx.lugar());
      let ts = st.transito.filter(t => !aqui || t.a === aqui); if (a.de) { const d = buscarLugar(ctx.cfg.lugares, a.de), f = d ? ts.filter(t => t.de === d) : ts; if (f.length || !a.de_supuesto) ts = f; }
      const dicen = !a.no_aceptado && (a.items || []).filter(i => numero(i.cantidad) > 0), esDe = (t, i) => { const r = buscarProducto((est(), memo.idx), i.producto || ""), ids = P(i.producto) ? [i.producto] : r ? [r.id, ...r.empate] : []; return t.queda.some(q => ids.includes(q.p) || ids.some(z => EN_CRUDO[z] === q.p || EN_CRUDO[q.p] === z)); };
      if (ts.length && dicen && dicen.length && !ts.some(t => dicen.some(i => esDe(t, i)))) ts = []; /* nombran otra cosa: no es el envío que venía */
      if (!ts.length && aqui && dicen && dicen.length) { /* llegó algo que nadie registró al salir */
        const r0 = renglones(a.items, {}), d0 = a.de ? buscarLugar(ctx.cfg.lugares, a.de) : null, vs = [...new Set(r0.items.map(i => viene(P(i.p), aqui)))], de = d0 || (vs.length === 1 ? vs[0] : null);
        if (r0.items.length && !r0.dudas.length && de && de !== aqui) { if (!a.confirmado) return mal(`No tengo registrado ese envío. ¿Anoto ${txts(r0.items)} como enviado ${H(de).de} y recibido ${H(aqui).en}?`, { requiere: "confirmar", pista: "Si dice que sí, repite recibir con confirmado=true." }); return F.registrar({ tipo: "envio", de: L(de).n, a: L(aqui).n, items: a.items, responsable: a.responsable, observacion: a.novedad, ya_llego: true, confirmado: true, t: a.t, hace_minutos: a.hace_minutos }); }
      }
      if (!ts.length) { const otros = st.transito; return mal(otros.length ? `No hay nada en camino ${aqui ? H(aqui).a : ""}. Lo que está en camino es ${lista(otros.slice(0, 3).map(t => resumenEnvio(t)))}.` : "No hay nada en camino. Si llegó de un proveedor, dime qué entró."); }
      /* «solo llegaron dos»: si no dijeron la medida, es la misma en que salió */
      const conMedida = (a.items || []).map(i => { const r = buscarProducto((est(), memo.idx), i.producto || ""), ids = r ? [r.id, ...r.empate] : [], v = ts.flatMap(t => t.items || []), q = v.find(x => ids.includes(x.p)) || v.find(x => ids.some(z => EN_CRUDO[z] === x.p || EN_CRUDO[x.p] === z)); if (!q) return i; const o = Object.assign({}, i, { producto: q.p }); if (!o.medida && q.e && q.e !== "unidad") o.medida = q.e; return o; });
      const rr = conMedida.length ? renglones(conMedida, { cero: true }) : { items: [], dudas: [] };
      if (rr.dudas.length && !a.no_aceptado) return mal(rr.dudas[0].pregunta);
      if (a.envio) ts = ts.filter(t => t.id === a.envio).concat(ts.filter(t => t.id !== a.envio)).slice(0, 1);
      if (ts.length > 1 && rr.items.length) { const trae = (t, i) => t.queda.some(q => q.p === i.p), si = rr.items.filter(i => i.q > 0), c = ts.filter(t => rr.items.some(i => trae(t, i))), c2 = c.filter(t => si.length && si.every(i => trae(t, i))), c3 = c2.filter(t => rr.items.every(i => trae(t, i))); /* «llegó el chocolate, la crema no»: es el envío que traía chocolate */ if (c3.length) ts = c3; else if (c2.length) ts = c2; else if (c.length) ts = c; }
      if (ts.length > 1 && !(a.todos || (a.todo_bien && !rr.items.length && a.todos !== false && ts.every(t => t.de === ts[0].de)))) { if (!rr.items.length || ts.length > 1) return mal(`Hay ${ts.length} envíos en camino ${H(ts[0].a).a}: ${lista(ts.map(t => resumenEnvio(t)))}. ¿Cuál llegó, o llegaron todos?`, { envios: ts.map(t => ({ id: t.id, que: resumenEnvio(t) })) }); }
      const resp = quien(a), t0 = momento(a), hechas = [];
      for (const tr of ts) {
        const ev = { t: Math.max(t0, tr.t + 1), tipo: "recepcion", ref: tr.id, resp }, notas = rr.items.filter(i => i.nota && tr.queda.some(q => q.p === i.p)).map(i => rr.items.length > 1 ? `${nom(P(i.p))}: ${i.nota}` : i.nota), nov = String(a.novedad || "").trim() || (a.no_aceptado ? "" : notas.join(". ")); if (nov) ev.obs = CAP(nov).slice(0, 300);
        if (a.no_aceptado) { ev.rechaza = true; ev.items = []; }
        else ev.items = tr.queda.map(q => { const x = rr.items.find(i => i.p === q.p); return x ? { p: q.p, q: x.q, n: x.n, e: x.e } : Object.assign({}, q); });
        if (!a.no_aceptado) rr.items.filter(i => !tr.queda.some(q => q.p === i.p)).forEach(i => { if (ts.length === 1 && i.q > 0) ev.items.push(i); });
        const f = norm(a.faltante || ""); if (/vuelv|devuel|regres/.test(f)) ev.falta = "vuelve"; else if (/perd|bot|dan/.test(f)) ev.falta = "perdido"; else if (/espera|camino|luego|despues/.test(f)) ev.falta = "espera";
        poner(ev); hechas.push({ tr, ev });
      }
      const { tr, ev } = hechas[0], st2 = est(), r = { ok: true, id: ev.id };
      if (a.no_aceptado) { r.decir = `Anotado: ${H(tr.a).art} no aceptó ${resumenItems(tr.queda)} y vuelve ${H(tr.de).a}${ev.obs ? ". Motivo: " + ev.obs : ""}.`; if (!ev.obs) r.pregunta = "¿Por qué no se acepta?"; else pedirResp(r, n0); }
      else {
        const dif = st2.diferencias.find(d => d.id === ev.id), llego = hechas.flatMap(h => h.ev.items.filter(i => i.q > 0));
        r.decir = llego.length ? `Recibido ${H(tr.a).en}: ${resumenItems(llego)}${nombre(resp)}.` : `Anotado: no llegó nada ${H(tr.a).a}.`;
        const demas = hechas.flatMap(h => ((st2.movs.find(m => m.id === h.ev.id) || {}).demas || []).map(x => ({ x, de: h.tr.de }))); if (demas.length) { const T = lista(demas.map(d => cuantoDe(P(d.x.p), d.x.q))), u = demas.length === 1 && /^1 [a-z]/i.test(T); r.decir += ` ${CAP(T)} no ${u ? "estaba" : "estaban"} en el envío: también ${u ? "sale" : "salen"} ${H(demas[0].de).de}.`; }
        const nv = hechas.map(h => h.ev.obs).filter(Boolean)[0]; if (nv && llego.length) r.decir += ` Anoté la novedad: ${nv.replace(/\.$/, "").replace(/^[A-ZÁÉÍÓÚÑ]/, c => c.toLowerCase())}.`;
        if (dif) { r.pregunta = `Falta ${resumenItems(dif.items)}. ¿Vuelve ${H(dif.de).a}, viene después o se perdió?`; r.falta = "faltante"; r.diferencia = dif.id; }
        else pedirResp(r, n0, "¿Quién lo recibió?");
      }
      return r;
    },
    resolver(a) {
      const st = est(), n0 = sinResp.length; const d = a.diferencia ? st.diferencias.find(x => x.id === a.diferencia) : st.diferencias[st.diferencias.length - 1]; if (!d) { const aqui = ctx.lugar && ctx.lugar(), v = st.transito.filter(x => !aqui || x.a === aqui || x.de === aqui); return mal(v.length ? `¿Hablas de lo que viene en camino: ${lista(v.slice(0, 3).map(x => resumenEnvio(x)))}?` : "No hay nada pendiente por resolver.", v.length ? { pista: "Si algo de eso se perdió, usa recibir con esa cantidad en 0 y faltante=perdido." } : undefined); }
      const f = norm(a.como || ""), como = /vuelv|devuel|regres/.test(f) ? "vuelve" : /llego|aparec|estaba|si lleg/.test(f) ? "llego" : /perd|bot|dan|nunca/.test(f) ? "perdido" : /espera|camino|despues|luego/.test(f) ? "espera" : null;
      if (!como) return mal(`Falta ${resumenItems(d.items)}. ¿Vuelve ${H(d.de).a}, viene después o se perdió?`);
      if (como === "espera") return { ok: true, decir: `Bien, ${resumenItems(d.items)} queda pendiente. Avísame cuando llegue.` };
      const e = poner({ t: A(), tipo: "decision", ref: d.id, como, resp: quien(a) });
      return pedirResp({ ok: true, id: e.id, decir: como === "vuelve" ? `Anotado: ${resumenItems(d.items)} vuelve ${H(d.de).a}.` : como === "llego" ? `Anotado: ${resumenItems(d.items)} sí llegó ${H(d.a).a}.` : `Anotado como perdido: ${resumenItems(d.items)}.` }, 0);
    },

    /* ───────────── Conteos y sobrantes ───────────── */
    contar(a) {
      const n0 = sinResp.length, l = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : (ctx.lugar && ctx.lugar()); if (!l) return mal("¿En qué lugar están contando?");
      const rc = renglones(a.items, { cero: true, crudo: L(l).tipo === "bodega", local: L(l).tipo === "local" }), dudas = rc.dudas, items = [];
      /* «3 paquetes de vasos y 20 sueltos» es un solo número: 170 */
      const dicho = {}; rc.items.forEach(i => { (dicho[i.p] = dicho[i.p] || []).push(i); }); Object.values(dicho).forEach(v => { if (v.length === 1) { items.push(v[0]); return; } const q = r3(v.reduce((s, i) => s + i.q, 0)), u = P(v[0].p).u; items.push(Object.assign({}, v[0], { q, n: q, e: u === "u" ? "unidad" : u, trae: undefined, nota: [lista(v.map(i => txt(i))), v.map(i => i.nota).filter(Boolean).join(", ")].filter(Boolean).join(". ") })); });
      if (dudas.length) return mal(dudas[0].pregunta, { dudas: dudas.map(d => d.pregunta), entendido: items.length ? txts(items) : "", noExiste: dudas.filter(d => d.tipo === "no_existe").map(d => d.de), confusos: dudas.map(d => d.de) });
      if (!items.length) return mal("¿Qué producto y cuánto hay?");
      const st = est(), t = momento(a), raro = [];
      items.forEach(i => { const c = st.conteos[l][i.p], h = st.stock[l][i.p]; if (c && h > 0 && i.q > h * 3 + 0.001 && i.q - h > (P(i.p).u === "u" ? 50 : 3)) raro.push(`${txt(i)}, y en los registros solo hay ${cuanto(P(i.p), h)}`); });
      if (raro.length && !a.confirmado) return mal(`Me dices ${lista(raro)}. ¿Está bien contado?`, { requiere: "confirmar" });
      /* contar los estantes uno por uno es un solo conteo: quien lo empezó responde por todo */
      const ev = { t, tipo: "conteo", en: l, items, resp: quien(a) || (conteoDe && conteoDe.l === l && A() - conteoDe.t < 20 * MIN ? conteoDe.n : "") }; if (ev.resp && !ctx.autor) conteoDe = { l, n: ev.resp, t: A() }; if (a.observacion) ev.obs = CAP(String(a.observacion).trim()).slice(0, 300); if (/sobr/.test(norm(a.clase || ""))) ev.clase = "sobrante"; if (a.verifico) ev.verifico = persona(a.verifico);
      poner(ev, aprender(items, t)); const mv = est().movs.find(m => m.id === ev.id), r = { ok: true, id: ev.id };
      r.decir = `Contado ${H(l).en}: ${lista(items.map(i => i.q > 0 ? txt(i) : "nada de " + nom(P(i.p))))}${nombre(ev.resp)}.`;
      const ds = (mv ? mv.lineas : []).filter(x => !x.primero && Math.abs(x.dif) > Math.max(0.05 * Math.abs(x.antes || 0), P(x.p).u === "u" ? 1 : 0.1)).slice(0, 4);
      if (ds.length) r.diferencias = L(l).tipo === "local" ? "Desde el conteo anterior se usó " + lista(ds.filter(d => d.dif < 0).map(d => cuantoDe(P(d.p), -d.dif, l))) + "." : lista(ds.map(d => (d.dif < 0 ? "faltan " : "sobran ") + cuantoDe(P(d.p), Math.abs(d.dif), l))) + " frente a lo registrado.";
      if (r.diferencias && /se usó \.$/.test(r.diferencias)) delete r.diferencias;
      return pedirResp(r, n0, "¿Quién contó?");
    },

    /* ───────────── Preguntas ───────────── */
    consultar(a) {
      const st = est(), que = norm(a.que || "inventario").replace(/ /g, "_"), t = A(), hoy = Date.parse(diaDe(t) + "T05:00:00Z"); let l = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : null;
      const hoyF = diaDe(t), R = periodo({ periodo: a.periodo || "hoy", desde: a.desde, hasta: a.hasta }, hoyF) || { d: hoyF, h: hoyF }, media = f => Date.parse(f + "T05:00:00Z"), desde = media(R.d), hasta = Math.min(t + 1, media(R.h) + DIA), cuando = rangoTxt(R.d, R.h, hoyF);
      let ps = null; if (a.producto) { const r = buscarProducto(memo.idx, a.producto); if (!r || !r.id) return mal(`No tengo «${a.producto}» en la lista.`); ps = r.empate.length ? r.empate : [r.id]; }
      if (/camino|transito/.test(que)) { const ts = st.transito.filter(x => !l || x.a === l || x.de === l); return { ok: true, decir: ts.length ? `En camino: ${lista(ts.map(x => resumenEnvio(x)))}.` : "No hay nada en camino." }; }
      if (/pedido/.test(que)) { const p = st.pedidos.filter(x => !l || x.a === l || x.de === l); return { ok: true, decir: p.length ? `Pedidos por despachar: ${lista(p.map(x => `${H(x.a).art} pide ${resumenItems(x.queda)} ${H(x.de).a}`))}.` : "No hay pedidos pendientes." }; }
      if (/falta|bajo|minimo|comprar/.test(que)) { const b = bajos(st, ctx.cfg, l).slice(0, 12); return { ok: true, decir: b.length ? `Bajo el mínimo: ${lista(b.slice(0, 6).map(x => `${nom(P(x.p))} ${H(x.l).en} (${x.agotado ? "no hay" : "quedan " + cuanto(P(x.p), x.hay)})`))}${b.length > 6 ? `, y ${b.length - 6} más` : ""}.` : "Nada está bajo el mínimo.", datos: b.map(x => `${P(x.p).n} · ${L(x.l).n}: hay ${base(P(x.p), x.hay)}, mínimo ${base(P(x.p), x.min)}`) }; }
      if (/gasto|consumo|usado|uso/.test(que)) { let g = gasto(st, desde, hasta, l); if (ps) g = g.filter(x => ps.includes(x.p)); return { ok: true, decir: g.length ? `Se gastó ${cuando}: ${lista(g.slice(0, 6).map(x => cuantoDe(P(x.p), x.q, x.l) + (l ? "" : " " + H(x.l).en)))}.` : `No tengo gastos registrados ${cuando}.`, datos: g.slice(0, 40).map(x => `${P(x.p).n} · ${L(x.l).n}: ${dosMedidas(P(x.p), x.q)}`) }; }
      if (/mov|histor|quien|registro/.test(que)) { let m = st.movs.filter(x => x.t >= desde && x.t < hasta && x.tipo !== "producto"); if (l) m = m.filter(x => [x.ev.de, x.ev.a, x.ev.en, x.envio && x.envio.a].includes(l)); if (ps) m = m.filter(x => (x.ev.items || (x.envio ? x.envio.queda : []) || []).some(i => ps.includes(i.p))); if (a.persona) { const q = persona(a.persona); m = m.filter(x => x.ev.resp === q); } if (a.tipo) m = m.filter(x => x.tipo === (TIPO[norm(a.tipo)] || ({ llegada: "recepcion", conteo: "conteo" })[norm(a.tipo)] || norm(a.tipo)));
        const cuandoFue = x => (diaDe(x.t) === diaDe(t) ? "" : "el " + fecha(x.t) + " ") + "a las " + horaDe(x.t), u = m.slice(a.todos ? -30 : -6).reverse(); return { ok: true, decir: u.length ? `${CAP(cuando)} hay ${cnt(m.length, "registro", "registros")}. ${u.slice(0, 3).map(x => `${CAP(cuandoFue(x))} ${F.describir(x, true)}${x.ev.resp ? "; responsable, " + x.ev.resp : ""}.`).join(" ")}` : `No hay registros ${cuando}${ps ? " de " + nom(P(ps[0])) : ""}.`, datos: u.map(x => `${CAP(cuandoFue(x))}: ${F.describir(x)}. Responsable: ${x.ev.resp || "nadie lo dijo"}`) }; }
      if (/resumen|dia|cierre/.test(que)) { const m = st.movs.filter(x => x.t >= desde && x.t < hasta && x.tipo !== "producto"), g = gasto(st, desde, hasta, l), b = bajos(st, ctx.cfg, l); const c = k => m.filter(x => x.tipo === k).length;
        const hechos = [["entrada", "entrada", "entradas"], ["envio", "envío", "envíos"], ["recepcion", "llegada", "llegadas"], ["preparacion", "preparación", "preparaciones"], ["merma", "merma", "mermas"], ["conteo", "conteo", "conteos"]].map(k => [c(k[0]), k[1], k[2]]).filter(k => k[0]).map(k => cnt(...k));
        const pend = [st.transito.length ? cnt(st.transito.length, "envío en camino", "envíos en camino") : "", st.pedidos.length ? cnt(st.pedidos.length, "pedido por despachar", "pedidos por despachar") : "", st.diferencias.length ? cnt(st.diferencias.length, "diferencia por resolver", "diferencias por resolver") : "", b.length ? cnt(b.length, "producto bajo el mínimo", "productos bajo el mínimo") : ""].filter(Boolean);
        return { ok: true, decir: `${CAP(cuando)}: ${hechos.length ? lista(hechos) : "sin registros"}. ${pend.length ? CAP(lista(pend)) : "Nada pendiente"}.${g.length ? ` Lo que más se gastó: ${lista(g.slice(0, 3).map(x => cuantoDe(P(x.p), x.q)))}.` : ""}` }; }
      if (/pendiente/.test(que)) { const x = []; st.transito.forEach(tr => x.push(`por confirmar ${resumenEnvio(tr)}`)); st.diferencias.forEach(d => x.push(`falta decidir ${resumenItems(d.items)} que no llegó ${H(d.a).a}`)); st.pedidos.forEach(p => x.push(`${H(p.a).art} espera ${resumenItems(p.queda)}`)); const sn = st.movs.filter(m => !m.ev.resp && !m.ev.auto && !["producto", "pedido_fin"].includes(m.tipo) && t - m.t < 2 * DIA).length; if (sn) x.push(`falta decir quién hizo ${cnt(sn, "registro", "registros")}`); return { ok: true, decir: x.length ? `Pendiente: ${lista(x.slice(0, 5))}.` : "No hay nada pendiente." }; }
      /* inventario */
      if (ps) { const p = P(ps[0]), ls = l ? [l] : ctx.cfg.lugares.map(x => x.id), v = ls.filter(x => st.stock[x][p.id] != null), en = st.transito.filter(x => x.queda.some(q => q.p === p.id) && (!l || x.a === l)); if (!v.length) return { ok: true, decir: `Todavía no se ha contado ni movido ${nom(p)}${l ? " " + H(l).en : ""}.` };
        const rojo = v.filter(x => st.stock[x][p.id] < -0.0005), con = v.filter(x => st.stock[x][p.id] > 0.0005 || (l && !rojo.length)), partes = con.map(x => `${cuanto(p, st.stock[x][p.id], x)} ${H(x).en}`); if (con.length > 1) partes[partes.length - 1] += `, en total ${cuanto(p, r3(con.reduce((s, x) => s + st.stock[x][p.id], 0)))}`; if (rojo.length) return { ok: true, decir: (partes.length ? `De ${nom(p)} hay ${lista(partes)}. ` : "") + `${CAP(lista(rojo.map(x => H(x).en)))} salió más ${nom(p)} de lo que se registró: hay que contar.`, datos: v.map(x => `${L(x).n}: ${dosMedidas(p, st.stock[x][p.id])}`) }; return { ok: true, decir: (partes.length ? `De ${nom(p)} hay ${lista(partes)}` : `No queda ${nom(p)} ${l ? H(l).en : "en ningún lado"}`) + (en.length ? `, y ${cuanto(p, en.reduce((s, x) => s + x.queda.filter(q => q.p === p.id).reduce((z, q) => z + q.q, 0), 0))} en camino` : "") + ".", datos: v.map(x => `${L(x).n}: ${dosMedidas(p, st.stock[x][p.id])}${st.conteos[x][p.id] ? " (contado el " + fecha(st.conteos[x][p.id].t) + ")" : " (sin contar)"}`) }; }
      l = l || (ctx.lugar && ctx.lugar()); const ls = l ? [l] : ctx.cfg.lugares.map(x => x.id), out = ls.map(x => { const v = Object.keys(st.stock[x]).filter(p => st.stock[x][p] > 0.0005); return { x, v }; });
      return { ok: true, decir: out.map(o => o.v.length ? `${CAP(H(o.x).en)} hay ${cnt(o.v.length, "producto", "productos")}. ${CAP(lista(o.v.slice(0, 5).map(p => cuantoDe(P(p), st.stock[o.x][p], o.x))))}${o.v.length > 5 ? ", entre otros" : ""}.` : `${CAP(H(o.x).en)} no hay nada registrado.`).join(" "), datos: out.flatMap(o => o.v.map(p => `${L(o.x).n} · ${P(p).n}: ${dosMedidas(P(p), st.stock[o.x][p])}`)) };
    },

    /* ───────────── Corregir ───────────── */
    corregir(a) {
      const st = est(), sirve = m => !["producto", "decision"].includes(m.tipo) && !m.ev.auto; let m = a.id ? st.movs.find(x => x.id === a.id) : null;
      if (!m && ctx.ultimo) m = st.movs.find(x => x.id === ctx.ultimo && sirve(x));
      if (!m) { const c = st.movs.filter(x => sirve(x) && A() - x.t < 12 * 3600000); m = c.sort((x, y) => (x.ev.creado || x.t) - (y.ev.creado || y.t))[c.length - 1]; }
      const fue = a.fecha ? periodo({ periodo: a.fecha, desde: a.fecha }, diaDe(A())) : null, dato = !!(a.proveedor || a.pagado_con || a.sale_de || numero(a.total) > 0 || fue); if (!m) return mal("No encuentro un registro reciente para corregir. ¿De qué producto era?");
      /* «Eran dos cajas de leche» al empezar, y lo último registrado fue frutilla: no se habla de eso. Puede ser «llegaron», que con el ruido se oyó a medias */
      const pid = (a.items || []).map(i => buscarProducto(memo.idx, i.producto || "")).filter(r => r && r.id).flatMap(r => [r.id, EN_CRUDO[r.id]]).filter(Boolean), tiene = x => (x.ev.items || []).some(i => pid.includes(i.p));
      if (!a.id && m.id !== ctx.ultimo && pid.length && !tiene(m)) { const otro = st.movs.filter(x => sirve(x) && A() - x.t < 12 * 3600000 && tiene(x)).pop(); if (a.confirmado && otro) m = otro; else { const T = renglones(a.items, { cero: true }).items, t1 = uno(T); return mal(`¿${T.length ? CAP(txts(T)) + ": " : ""}${t1 ? "llegó, salió o se dañó" : "llegaron, salieron o se dañaron"}?${otro ? ` ¿O corrijo lo de las ${horaDe(otro.t)}?` : ""}`, { requiere: "aclarar", pista: "Cuando digan qué pasó, usa registrar con esos productos. Solo si dicen que es una corrección, repite corregir con confirmado=true." }); } }
      /* si no lo registró este equipo hace un momento, se confirma cuál es: nadie anula por error lo de otro lugar */
      if (!a.id && m.id !== ctx.ultimo && !a.confirmado) return mal(`Lo último registrado es de las ${horaDe(m.t)}: ${F.describir(m, true)}. ¿Es ese?`, { requiere: "confirmar", pista: "Si dice que sí, repite corregir con confirmado=true." });
      const v = m.ev, n0 = sinResp.filter(x => x !== v.id).length, hijos = st.movs.filter(x => x.ev.ref === v.id && x.tipo === "recepcion" && !x.ev.auto);
      /* corregir lo que se acaba de decir es el mismo registro; tocar uno de antes es un cambio nuevo y también tiene su responsable */
      const enEsta = deEsta.has(v.id), soy = SOY.test(dichoN()), quienCambia = enEsta ? v.resp || "" : (soy || ctx.fuente === "pantalla") && a.responsable ? persona(a.responsable) : "";
      if (/anul|borr|elimin|deshac|quit/.test(norm(a.que || "")) || a.anular) {
        if (hijos.length && !a.confirmado) return mal(`Ese envío ya lo recibieron ${H(v.a).en}. ¿Anulo también la llegada?`, { requiere: "confirmar" });
        const x = quienCambia || (a.responsable ? persona(a.responsable) : ""); hijos.forEach(h => anular(h.id, x, undefined, true)); const e = anular(v.id, x, a.motivo ? CAP(a.motivo) : undefined, enEsta); ctx.ultimo = null; return pedirResp({ ok: true, id: e.id, decir: `Anulado: ${F.describir(m, true)}.` }, n0, "¿Quién lo anula?");
      }
      if (a.responsable && !(a.items && a.items.length) && !a.de && !a.a && !dato) return F.responsable({ nombre: a.responsable, id: v.id });
      const n = JSON.parse(JSON.stringify(v)); ["id", "n", "eq", "creado", "avisos"].forEach(k => delete n[k]);
      if (v.tipo === "recepcion") return mal("Para corregir una llegada, dime cuánto llegó de cada cosa.");
      const lugares = {}; if (a.de) lugares.de = buscarLugar(ctx.cfg.lugares, a.de); if (a.a) lugares.a = buscarLugar(ctx.cfg.lugares, a.a);
      if (lugares.de) { if (n.en) n.en = lugares.de; else if (n.de) n.de = lugares.de; } if (lugares.a) { if (n.a) n.a = lugares.a; else if (n.en) n.en = lugares.a; }
      if (a.items && a.items.length && n.items) {
        const cs = a.items.map(i => { const c = Object.assign({}, i); if (!c.producto && n.items.length === 1) c.producto = n.items[0].p; if (!c.medida) { const r = buscarProducto(memo.idx, c.producto || ""), o = r && n.items.find(x => x.p === r.id) || (n.items.length === 1 ? n.items[0] : null); if (o && o.e && o.e !== "unidad") c.medida = o.e; } return c; });
        const rr = renglones(cs, { cero: true, crudo: n.tipo !== "preparacion" && (L(n.tipo === "entrada" ? n.a : n.de || n.en) || {}).tipo === "bodega" }); if (rr.dudas.length) return mal(rr.dudas[0].pregunta);
        rr.items.forEach(i => { delete i.trae; const k = n.items.findIndex(x => x.p === i.p); if (n.tipo === "preparacion") { const o = k >= 0 ? n.items[k].o : n.items.length === 1 ? n.items[0].o : undefined; if (!(ctx.cfg.preps || {})[i.p] && !P(i.p).prep) i.o = o || "hay"; } if (k >= 0) { if (i.q > 0) n.items[k] = i; else n.items.splice(k, 1); } else if (n.items.length === 1 && rr.items.length === 1 && !a.agregar) n.items = [i]; else if (i.q > 0) n.items.push(i); });
        if (n.tipo === "preparacion") { n.usa = []; n.items.forEach(i => { const r = (ctx.cfg.preps || {})[i.p]; if (r) Object.keys(r.usa).forEach(k => n.usa.push({ p: k, q: r3(r.usa[k] * i.q / r.sale) })); }); }
      } else if (!lugares.de && !lugares.a && !a.observacion && !dato) return mal(`¿Qué corrijo de «${F.describir(m, true)}»?`);
      /* «eso fue ayer»: un gasto o un cierre cambia de fecha; un movimiento, a la misma hora de ese día */
      if (fue) { if (["gasto", "cierre"].includes(n.tipo)) n.f = fue.d; else n.t = Math.min(A(), Date.parse(fue.d + "T05:00:00Z") + v.t - Date.parse(diaDe(v.t) + "T05:00:00Z")); }
      const mas = a.proveedor || a.pagado_con || a.sale_de || numero(a.total) > 0 ? completar(n, a, st) : {}; if (mas.pregunta) return mal(mas.pregunta); if (mas.nada && !(a.items && a.items.length) && !lugares.de && !lugares.a) return pedirResp({ ok: true, id: v.id, decir: mas.nada }, sinResp.length && sinResp.includes(v.id) ? n0 : sinResp.length);
      if (a.responsable && (enEsta || !quienCambia || !n.resp)) n.resp = persona(a.responsable) || n.resp; if (a.observacion) n.obs = CAP(a.observacion); n.corrige = v.id;
      if (n.items && !n.items.length) return F.corregir({ que: "anular", id: v.id, responsable: a.responsable, confirmado: true });
      hijos.forEach(h => anular(h.id, quienCambia, undefined, true)); anular(v.id, quienCambia, "Corregido", enEsta); poner(n);
      return pedirResp({ ok: true, id: n.id, decir: `${dato && !(a.items && a.items.length) ? "Anotado" : "Corregido"}: ${F.describir({ ev: n, tipo: n.tipo }, true)}${dato ? conCosto(n) : ""}${fue && !["gasto", "cierre"].includes(n.tipo) ? ", " + fechaTxt(fue.d, diaDe(A())) : ""}${nombre(n.resp)}.` }, n0, enEsta || !n.resp ? "" : "¿Quién hace el cambio?");
    },
    responsable(a) {
      const dice = norm(a.nombre || a.responsable || ""), n = elMismo(dice) ? ultimoResp : persona(a.nombre || a.responsable || "");
      if (/^(no se|nadie|desconocido|no importa|ninguno|despues|luego|mas tarde|sin nombre)\b/.test(dice) && sinResp.length) { sinResp.length = 0; return { ok: true, decir: "Queda sin responsable. Se puede completar en la pantalla, en «Por atender»." }; }
      if (!n) return mal(/^yo\b/.test(dice) ? "¿Cómo te llamas?" : "¿Cómo se llama el responsable?");
      if (!conocida(n)) { const raro = NO_ES.test(norm(n)); nombreNuevo = raro ? "" : n; return mal(dudaNombre(n), { propone: raro ? parecido(n, dichoN()) : "", pista: "Llama otra vez a responsable con el nombre que confirmen." }); }
      let ids = a.id ? String(a.id).split(",") : suyos();
      /* «no, era Luis»: cambia el nombre de lo que se acaba de registrar */
      if (!ids.length && ctx.ultimo && (a.cambiar || (deEsta.has(ctx.ultimo) && /\b(no|era|eran|fue|perdon|digo|cambia|corrige)\b/.test(dichoN())))) ids = [ctx.ultimo];
      if (ponerResp(ids, n)) { ids.forEach(id => { const k = sinResp.indexOf(id); if (k >= 0) sinResp.splice(k, 1); }); const r = { ok: true, id: ids[0], decir: `Anotado, ${n}.` }; if (!a.id && sinResp.length) { r.falta = "responsable"; r.pregunta = anterior(); } return r; }
      if (n === ultimoResp && A() - tResp < 6000) return { ok: true, decir: `Anotado, ${n}.` }; /* el agente lo mandó dos veces */
      apartado = n; return { ok: true, decir: `Hola, ${n}. Cuéntame.` }; /* se presentó antes de contar: vale para lo que diga ahora, no para después */
    },

    /* ───────────── Dinero: gastos que no son inventario y cierre de caja ─────────────
       Lo que se compra para guardar entra con «registrar» y su total: la contabilidad lo toma de ahí. Aquí va lo demás: taxi, sueldos, arriendo, luz… */
    gasto(a) {
      const n0 = sinResp.length, total = numero(a.total), t = A(), hoy = diaDe(t); let det = CAP(String(a.detalle || "").trim().replace(/[.\s]+$/, "")).slice(0, 120);
      /* «le pagué veinte a Luis por el día de ayer»: se pagó hoy; el día trabajado queda escrito con su fecha */
      if (a.del_dia) { const w = periodo({ periodo: a.del_dia }, hoy); if (w) { det = CAP(det.replace(/\s*,?\s*(?:por el d[ií]a |del d[ií]a )?(?:del? |el )?\b(?:anteayer|antier|antes de ayer|ayer|hoy|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/i, "").replace(/^\s*de /i, "").trim()) || "Día trabajado"; if (!/\d/.test(det)) det += ", " + fechaEntera(w.d).replace(/ de \d{4}$/, ""); } }
      if (!det) return mal("¿En qué fue el gasto?");
      if (!(total > 0)) return mal(`¿Cuánto costó${/^(taxi|carrera|luz|arriendo|almuerzo)/i.test(det) ? " " + det.toLowerCase() : ""}?`); est(); const r = buscarProducto(memo.idx, det), p = r && r.id && !r.empate.length && r.conf >= 0.9 ? P(EN_CRUDO[r.id] || r.id) : null;
      /* compraron algo que se guarda y nadie dijo que entró: va como entrada, así la bodega y la contabilidad cuentan lo mismo */
      if (p && !a.confirmado && !a.compra) { const ya = est().movs.slice().reverse().find(m => m.tipo === "entrada" && t - m.t < 3 * DIA && (m.ev.items || []).some(i => i.p === p.id)); return ya ? mal(`${CAP(nom(p))} ya entró ${diaDe(ya.t) === hoy ? "hoy" : "el " + fecha(ya.t)}. ¿Anoto ${plata(total)} como el pago de eso?`, { requiere: "confirmar", pista: "Si dice que sí, repite gasto con confirmado=true." }) : mal(`¿Cuánto de ${nom(p)} entró, y a qué lugar?`, { requiere: "entrada", pista: `Es algo que se guarda: usa registrar con tipo=entrada, su cantidad y total=${total}. El gasto se anota solo.` }); }
      const pago = medioDe(a.pagado_con); if (!pago) return mal("¿Se pagó con la caja, por transferencia o queda por pagar?");
      const f = a.fecha ? (periodo({ periodo: a.fecha, desde: a.fecha }, hoy) || {}).d || hoy : hoy, dela = c => c === "OTROS GASTOS" && (a.del_dia || /^dias? (de|trabajad)/.test(norm(det)) || (a.proveedor && (ctx.cfg.personas || []).some(z => z.n === persona(a.proveedor)))) ? "COLABORADORES" : c, cat = a.categoria && norm(a.categoria) !== "no se" ? String(a.categoria).toUpperCase() : dela(categoriaDe(det, p)), l = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : ctx.lugar && ctx.lugar();
      const igual = est().movs.find(m => m.tipo === "gasto" && t - m.t < 10 * MIN && norm(m.ev.det) === norm(det) && m.ev.total === r2(total)); if (igual && !a.confirmado) return mal(`Ese gasto ya se anotó a las ${horaDe(igual.t)}. ¿Es otro?`, { requiere: "confirmar", pista: "Si es otro, repite gasto con confirmado=true." });
      const ev = { t, tipo: "gasto", f, cat, det, total: r2(total), pago, en: l || undefined, resp: quien(a) }; if (a.proveedor) ev.prov = CAP(String(a.proveedor).trim()).slice(0, 80); if (numero(a.cantidad) > 0) { ev.cant = numero(a.cantidad); if (a.medida) ev.um = String(a.medida).slice(0, 20); } if (p) ev.p = p.id; if (a.compra) ev.compra = a.compra; if (a.observacion) ev.obs = CAP(String(a.observacion).trim()).slice(0, 300);
      poner(ev); return pedirResp({ ok: true, id: ev.id, decir: `Anotado: ${plata(ev.total)} ${/^d[ií]as? /i.test(det) ? "por " + (/^d[ií]as /i.test(det) ? "los " : "el ") : "de "}${chico(det)}${f !== hoy ? ", " + fechaTxt(f, hoy) : ""}, ${pago === "PENDIENTE" ? "queda por pagar" : medioTxt(pago)}${nombre(ev.resp)}.` }, n0, pago === "PENDIENTE" ? "¿Quién lo anota?" : "¿Quién pagó?");
    },
    cierre_caja(a) {
      const st = est(), n0 = sinResp.length, t = A(), hoy = diaDe(t), ls = ctx.cfg.lugares.filter(l => l.tipo === "local"), aqui = ctx.lugar && ctx.lugar(), l = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : aqui && L(aqui).tipo === "local" ? aqui : ls.length === 1 ? ls[0].id : null; if (!l || L(l).tipo !== "local") return mal(`¿Qué local cierra: ${ls.map(x => H(x.id).art).join(" o ")}?`);
      const f = a.fecha ? (periodo({ periodo: a.fecha, desde: a.fecha }, hoy) || {}).d || hoy : hoy, N = k => { const n = numero(a[k]); return n == null || n < 0 ? null : r2(n); }, venta = N("venta"), contado = N("efectivo"), transf = N("transferencias"), falta = [venta == null ? "cuánto dice el sistema que se vendió" : "", contado == null ? "cuánto efectivo hay en la caja" : "", transf == null ? "cuánto entró por transferencias" : ""].filter(Boolean);
      if (falta.length) return mal(falta.length === 1 ? `¿${CAP(falta[0])}?` : `¿Me dices ${lista(falta)}?`, { pista: "Cuando contesten, repite cierre_caja con todos los datos, también los que ya dijeron." });
      const antes = st.movs.filter(m => m.tipo === "cierre" && m.ev.en === l), mismo = antes.find(m => m.ev.f === f), ult = antes.filter(m => m.ev.f < f).sort((x, y) => x.ev.f < y.ev.f ? 1 : -1)[0], fondo = N("fondo") != null ? N("fondo") : ult ? ult.ev.queda : 100;
      /* lo que se compró ese día para este local también pudo salir de la caja: si nadie lo dijo, se pregunta antes de cerrar */
      const compras = st.movs.filter(m => m.tipo === "entrada" && diaDe(m.t) === f && costoDe(m.ev) > 0), deCaja = compras.filter(m => m.ev.pago === "CAJA DEL DÍA" && (m.ev.caja || suCaja(m.ev.a)) === l), dudosas = compras.filter(m => !m.ev.pago && m.ev.a === l);
      if (N("gastos") == null && dudosas.length && a.compras_con_caja == null) return mal(`${CAP(fechaTxt(f, hoy))} ${dudosas.length === 1 && uno(dudosas[0].ev.items) ? "entró" : "entraron"} ${lista(dudosas.slice(0, 4).map(m => `${resumenItems(m.ev.items)} por ${plata(costoDe(m.ev))}`))}. ¿Se pagó con la caja?`, { requiere: "compras", pista: "Cuando contesten, repite cierre_caja con los mismos datos y compras_con_caja=true si se pagó con la caja, o false si no." });
      const conCaja = N("gastos") == null && a.compras_con_caja === true ? dudosas : [];
      const suyos = r2(st.movs.filter(m => m.tipo === "gasto" && m.ev.f === f && m.ev.pago === "CAJA DEL DÍA" && (!m.ev.en || m.ev.en === l)).reduce((s, m) => s + m.ev.total, 0) + deCaja.concat(conCaja).reduce((s, m) => s + costoDe(m.ev), 0)), gastos = N("gastos") != null ? N("gastos") : suyos, queda = N("queda") != null ? N("queda") : fondo, ev = { t, tipo: "cierre", f, en: l, venta, contado, transf, fondo, gastos, queda, retiro: r2(contado - queda), resp: quien(a) }, c = cuadrar(ev); if (a.observacion) ev.obs = CAP(String(a.observacion).trim()).slice(0, 300);
      if (mismo && !a.confirmado) return mal(`Ya hay un cierre ${H(l).de} ${fechaTxt(f, hoy)} con ${plata(mismo.ev.venta)}. ¿Lo cambio por este?`, { requiere: "confirmar", pista: "Si dice que sí, repite cierre_caja igual con confirmado=true." });
      if (Math.abs(c.dif) > Math.max(5, venta * 0.02) && !a.confirmado) return mal(`Me ${c.dif > 0 ? "sobran" : "faltan"} ${plata(Math.abs(c.dif))}: vendido ${plata(venta)}, en caja ${plata(contado)} con ${plata(fondo)} de fondo, transferencias ${plata(transf)}${gastos ? ` y gastos ${plata(gastos)}` : ""}. ¿Está bien contado?`, { requiere: "confirmar", pista: "Si dice que sí, repite cierre_caja igual con confirmado=true. Si corrige un dato, repite con ese dato." });
      if (mismo) anular(mismo.id, ev.resp, "Se volvió a cerrar", true); if (conCaja.length) { ctx.guardar(conCaja.map(m => ({ id: nuevoId(t), t, tipo: "dato", ref: m.id, pago: "CAJA DEL DÍA", caja: l, obs: "Se pagó con la caja", fuente: ctx.fuente || "pantalla" }))); memo = null; } poner(ev);
      return pedirResp({ ok: true, id: ev.id, decir: `Cierre ${H(l).de}${f !== hoy ? ", " + fechaTxt(f, hoy) : ""}: vendido ${plata(venta)}, cobrado ${plata(c.cobrado)}. ${c.estado === "CUADRA" ? "Cuadra" : c.dif > 0 ? `Sobran ${plata(c.dif)}` : `Faltan ${plata(-c.dif)}`}. Se retiran ${plata(ev.retiro)} y quedan ${plata(queda)} de fondo${nombre(ev.resp)}.` }, n0, "¿Quién cerró la caja?");
    },

    /* ───────────── Avisos, lugar, productos nuevos, cierre ───────────── */
    avisar(a) {
      const n0 = sinResp.length, x = CAP(String(a.texto || "").trim().replace(/[.\s]+$/, "")); if (!x) return mal("¿Qué les aviso?");
      const p = (Array.isArray(a.para) ? a.para : [a.para]).map(z => buscarLugar(ctx.cfg.lugares, z || "")).filter(Boolean), e = poner({ t: A(), tipo: "aviso", obs: x.slice(0, 400), para: p, resp: quien(a), nivel: /urg|alarm/.test(norm(a.nivel || "")) ? "alto" : "normal", en: ctx.lugar && ctx.lugar() });
      return pedirResp({ ok: true, id: e.id, decir: `Aviso enviado ${p.length ? lista(p.map(z => H(z).a)) : "a todos"}: ${x}.` }, n0, "¿Quién avisa?");
    },
    estoy_en(a) { const l = buscarLugar(ctx.cfg.lugares, a.lugar || ""); if (!l) return mal(`¿En qué lugar estás: ${ctx.cfg.lugares.map(x => H(x.id).art).join(", ").replace(/, ([^,]*)$/, " o $1")}?`); if (ctx.ponerLugar) ctx.ponerLugar(l); return { ok: true, decir: `Listo, estoy ${H(l).en}.` }; },
    producto_nuevo(a) {
      const n = CAP(String(a.nombre || "").trim()); if (!n) return mal("¿Cómo se llama el producto?"); est(); const r = buscarProducto(memo.idx, n); if (r && r.id && r.conf >= 0.97) return { ok: true, decir: `${P(r.id).n} ya está en la lista.`, producto: r.id };
      const u = /kil|kg|lib|gram/.test(norm(a.unidad)) ? "kg" : /litr|ml/.test(norm(a.unidad)) ? "L" : "u", id = norm(n).replace(/[^a-z0-9]+/g, "_").slice(0, 32), e = []; if (a.empaque && numero(a.cuanto_trae) > 0) e.push([singular(norm(a.empaque)), numero(a.cuanto_trae)]);
      poner({ t: A(), tipo: "producto", prod: { id, n, f: n.toLowerCase(), cat: a.categoria || "otro", u, e, sin: [n.toLowerCase()], min: {}, c: 0, ruta: ["bodega", "local"], s: 1, creado: 1 } }); return { ok: true, producto: id, decir: `Agregué ${n} a la lista.` };
    },
    terminar() { if (ctx.terminar) ctx.terminar(); return { ok: true, decir: "" }; },

    /* Frase corta de un registro (para el historial y para que Rex lo diga) */
    describir(m, corto) {
      const e = m.ev, its = (e.items || []).filter(i => P(i.p)), T = its.length ? (corto && its.length > 3 ? txts(its.slice(0, 3)) + ` y ${its.length - 3} más` : lista(its.map(i => i.e ? txt(i) : cuantoDe(P(i.p), i.q)))) : "";
      const u1 = uno(its);
      switch (e.tipo) {
        case "entrada": return `${u1 ? "entró" : "entraron"} ${T} ${H(e.a).a}${e.prov ? ", de " + e.prov : ""}`;
        case "envio": return `${u1 ? "salió" : "salieron"} ${T} ${H(e.de).de} ${H(e.a).a}`;
        case "recepcion": { const tr = m.envio; if (!tr) return "llegada sin envío"; if (e.rechaza) return `no se aceptó lo que venía ${H(tr.de).de} ${H(tr.a).a}`; const ll = (e.items || []).filter(i => i.q > 0 && P(i.p)); return `${e.auto ? "se dio por recibido" : ll.length && !uno(ll) ? "llegaron" : "llegó"} ${ll.length ? resumenItems(ll) : (e.items ? "nada" : "completo lo que venía " + H(tr.de).de)} ${H(tr.a).a}${m.faltan ? ` (falta ${resumenItems(m.faltan)})` : ""}`; }
        case "merma": return `se ${u1 ? "botó" : "botaron"} ${T} ${H(e.de).en}`; case "consumo": return `se ${u1 ? "gastó" : "gastaron"} ${T} ${H(e.de).en}`; case "venta": return `se ${u1 ? "vendió" : "vendieron"} ${T} ${H(e.de).en}`;
        case "preparacion": return `se ${u1 ? "preparó" : "prepararon"} ${T} ${H(e.en).en}${e.de && e.de !== e.en ? `, ${u1 ? "traído" : "traídos"} ${H(e.de).de}` : ""}`; case "conteo": return `${e.clase === "sobrante" ? "sobrante" : "conteo"} ${H(e.en).en}: ${T}`;
        case "pedido": return `${H(e.a).art} pide ${T} ${H(e.de).a}`; case "pedido_fin": return "pedido cerrado"; case "decision": return e.como === "vuelve" ? "lo que faltaba vuelve" : e.como === "llego" ? "lo que faltaba sí llegó" : "lo que faltaba se perdió";
        case "gasto": return `gasto de ${plata(e.total)} en ${chico(e.det)}, ${medioTxt(e.pago)}${e.f && e.f !== diaDe(e.t) ? ", " + fechaTxt(e.f, diaDe(e.t)) : ""}`; case "cierre": { const c = cuadrar(e); return `cierre de caja ${H(e.en).de}${e.f !== diaDe(e.t) ? " " + fechaTxt(e.f, diaDe(e.t)).replace(/^el /, "del ") : ""}: vendido ${plata(e.venta)}, ${c.estado === "CUADRA" ? "cuadra" : c.dif > 0 ? "sobran " + plata(c.dif) : "faltan " + plata(-c.dif)}`; }
        case "aviso": return `aviso: ${e.obs}`; case "producto": return `producto: ${(e.prod || {}).n || (e.prod || {}).id}`; default: return TIPOS[e.tipo] || e.tipo;
      }
    },
    estado: est, producto: P, lugar: L, habla: H, texto: txts, cuanto, cuantoDe, renglones, persona, parecido, nombreCorto: nom, limpiar() { memo = null; }
  };
  const fecha = t => diaDe(t).slice(8, 10) + "/" + diaDe(t).slice(5, 7);
  function resumenItems(q) { return lista(q.map(x => (x.e && x.n != null ? txt(x) : cuantoDe(P(x.p), x.q)))); }
  function resumenEnvio(t) { return `${resumenItems(t.queda)} ${H(t.de).de} ${H(t.a).a} (salió a las ${horaDe(t.t)})`; }
  F.resumenItems = resumenItems; F.resumenEnvio = resumenEnvio;
  /* Empieza otra conversación: nada de lo anterior se arrastra. Devuelve lo que quedó sin responsable. */
  F.nueva = () => { const q = sinResp.splice(0); deEsta.clear(); ultimoResp = ""; apartado = ""; conteoDe = null; nombreNuevo = ""; dudaN = ""; return q; };
  F.sinNombre = () => sinResp.slice(); F.ultimoResponsable = () => ultimoResp;
  return F;
}

/* ───────────── Cómo se le explican las herramientas al modelo ───────────── */
export function declaraciones(cfg, cuales) {
  const S = (description, mas) => Object.assign({ type: "STRING", description }, mas), N = description => ({ type: "NUMBER", description }), B = description => ({ type: "BOOLEAN", description });
  const lugares = cfg.lugares.map(l => l.n), lug = d => S(d + ". Uno de: " + lugares.join(", "));
  const item = { type: "OBJECT", properties: { producto: S("Producto tal como lo dijeron, en singular o plural, sin la medida ni la cantidad: «frutilla», «crema», «vasos medium»"), cantidad: N("Número. «dos» = 2, «media» = 0.5, «un cuarto de kilo» = 0.25 con medida kilo, «una docena» = 12"), medida: S("SOLO la palabra que dijeron: balde, caja, funda, lata, paquete, kilo, libra, litro. Si dijeron «tres vasos» o «catorce aguas», vacío: nunca pongas el empaque de la lista"), cuanto_trae: N("Solo si dijeron cuánto trae cada empaque («sacos de 20 kilos» = 20)"), total: N("Solo en compras: costo total de este renglón en dólares"), nota: S("Estado de este producto si lo dijeron: maduro, golpeado, abierto…") }, required: ["producto", "cantidad"] };
  const items = d => ({ type: "ARRAY", description: d, items: item }), resp = S("Quién lo hizo, SOLO si lo dijeron en esta misma frase. Si no, vacío");
  const T = [
    { name: "registrar", description: "Registra algo que YA pasó o que se está haciendo con productos: una entrada de proveedor, un envío entre lugares, algo dañado o botado, un consumo o regalo, una preparación o un pedido de un lugar a otro.",
      parameters: { type: "OBJECT", properties: { tipo: S("entrada = llegó de un proveedor o se compró. envio = sale de un lugar hacia otro. merma = se dañó, se pudrió, se botó. consumo = se usó, se gastó o se regaló sin venderse. preparacion = se hizo crema, chocolate, dulce, tenedores armados, o se lavó y picó fruta. pedido = un lugar necesita que otro le mande.", { enum: ["entrada", "envio", "merma", "consumo", "preparacion", "pedido"] }), de: lug("Lugar de donde sale, o donde pasó. En un pedido: a quién se le pide («pídele a producción» = Producción)"), a: lug("Lugar a donde va, o a donde entró. En un pedido: quién lo necesita"), items: items("Un renglón por producto"), usa: { type: "ARRAY", description: "Solo en preparacion y solo si dijeron qué ingredientes gastaron", items: { type: "OBJECT", properties: { producto: S("Ingrediente"), cantidad: N("Número"), medida: S("La palabra que dijeron") }, required: ["producto", "cantidad"] } }, sale_de: S("Solo en preparacion: de qué lugar trajeron lo que lavaron o picaron, si lo dicen. El mismo lugar si ya estaba ahí"), responsable: resp, observacion: S("Detalle que dieron: por qué se dañó, para quién fue el regalo…"), proveedor: S("Solo en entrada"), total: N("Solo en entrada con varios productos: el total de la factura en dólares"), pagado_con: S("Solo en entrada y SOLO si dijeron cómo se pagó", { enum: ["caja", "efectivo guardado", "transferencia", "tarjeta", "queda por pagar"] }), documento: S("Número de factura, solo si se ve o lo dicen"), hace_minutos: N("Solo si dicen que pasó antes: «hace una hora» = 60"), confirmado: B("true solo cuando la persona ya dijo que sí a la pregunta de confirmación de esta misma herramienta") }, required: ["tipo", "items"] } },
    { name: "recibir", description: "Confirma que llegó un envío que estaba en camino desde otro lugar del negocio (no de un proveedor).",
      parameters: { type: "OBJECT", properties: { lugar: lug("Lugar que recibe"), de: lug("Lugar que lo mandó, si lo dicen"), todo_bien: B("true si llegó completo y bien"), items: items("Solo los productos que llegaron en cantidad distinta: lo que de verdad llegó (0 si no llegó)"), novedad: S("Lo que contaron: vino golpeado, abierto, muy maduro…"), no_aceptado: B("true si no lo aceptan y lo devuelven"), faltante: S("Qué pasa con lo que falta, si lo dicen", { enum: ["vuelve", "perdido", "espera"] }), todos: B("true si confirman todos los envíos en camino"), responsable: resp, confirmado: B("true solo cuando ya dijeron que sí a la pregunta de esta misma herramienta") } } },
    { name: "despachar", description: "Manda lo que un lugar ya había pedido, sin repetir los productos: «mándale lo que pidió Guayllabamba», «despacha el pedido del local 2», «ya le envié lo que pidió producción».",
      parameters: { type: "OBJECT", properties: { a: lug("Lugar que hizo el pedido"), de: lug("Lugar que lo manda, si lo dicen"), responsable: resp, confirmado: B("true solo cuando ya dijeron que sí a la pregunta de esta misma herramienta") } } },
    { name: "resolver", description: "Dice qué pasó con lo que faltó en una llegada.", parameters: { type: "OBJECT", properties: { como: S("", { enum: ["vuelve", "llego", "perdido", "espera"] }), responsable: resp }, required: ["como"] } },
    { name: "contar", description: "Registra un conteo físico o el sobrante de la tarde: cuánto HAY ahora de cada producto en un lugar. Reemplaza lo que decía el sistema.",
      parameters: { type: "OBJECT", properties: { lugar: lug("Lugar que se cuenta"), items: items("Lo que hay de cada producto (0 si no queda nada)"), clase: S("sobrante si es lo que sobró al cerrar", { enum: ["conteo", "sobrante"] }), responsable: resp, verifico: S("Quién verificó, si lo dicen"), observacion: S("Estado de lo que sobró"), confirmado: B("true solo cuando ya confirmaron") }, required: ["items"] } },
    { name: "consultar", description: "Contesta preguntas con los datos reales. Úsala SIEMPRE antes de decir una cantidad.",
      parameters: { type: "OBJECT", properties: { que: S("faltantes = lo que está bajo el mínimo, lo que hay que pedir o comprar. pedidos = lo que otro lugar ya pidió y falta mandar. pendientes = todo lo que está sin cerrar.", { enum: ["inventario", "en_camino", "pedidos", "faltantes", "gasto", "movimientos", "resumen", "pendientes"] }), producto: S("Si preguntan por uno"), lugar: lug("Si preguntan por uno"), periodo: S("hoy, ayer, el lunes, esta semana, semana pasada, este mes o una fecha AAAA-MM-DD. Vacío = hoy"), persona: S("Si preguntan qué hizo alguien") }, required: ["que"] } },
    { name: "corregir", description: "Corrige, completa o anula el último registro: «no, eran tres», «no era para el local», «borra eso», «costaron 45», «los trajo don Pedro».",
      parameters: { type: "OBJECT", properties: { que: S("completar = agregar un dato que faltaba", { enum: ["anular", "cambiar", "completar"] }), total: N("Lo que costó en dólares"), proveedor: S("Quién lo trajo o vendió"), pagado_con: S("Cómo se pagó", { enum: ["caja", "efectivo guardado", "transferencia", "tarjeta", "queda por pagar"] }), sale_de: S("De dónde trajeron lo que prepararon"), fecha: S("Cuándo fue de verdad: «ayer», «el lunes»"), items: items("Solo lo que cambia, con la cantidad correcta"), de: lug("Origen correcto"), a: lug("Destino correcto"), responsable: S("Nombre correcto"), observacion: S("Texto correcto"), agregar: B("true si es un producto más y no un cambio"), motivo: S("Por qué se anula"), confirmado: B("true solo cuando ya confirmaron") }, required: ["que"] } },
    { name: "responsable", description: "Anota quién es la persona responsable de lo que se acaba de registrar. Úsala SIEMPRE que contesten a tu pregunta «¿Quién…?», con la palabra tal como la oíste aunque no parezca un nombre: la herramienta sabe quién es del equipo. También si alguien se presenta («soy …»).", parameters: { type: "OBJECT", properties: { nombre: S("Solo el nombre que acaban de decir, o «el mismo»") }, required: ["nombre"] } },
    { name: "gasto", description: "Anota un gasto o pago que NO es un producto de la lista: taxi, sueldos, almuerzos, arriendo, luz, gas, arreglos. Si compraron algo que se guarda (fruta, leche, vasos, limpieza) usa registrar con tipo entrada y su total.", parameters: { type: "OBJECT", properties: { detalle: S("En qué fue: «taxi», «día trabajado de Luis», «gas»"), total: N("Dólares: «cinco con cincuenta» = 5.5"), pagado_con: S("Cómo se pagó, SOLO si lo dijeron", { enum: ["caja", "efectivo guardado", "transferencia", "tarjeta", "queda por pagar"] }), proveedor: S("A quién se le pagó, si lo dicen"), fecha: S("Solo si no fue hoy: «ayer» o AAAA-MM-DD"), responsable: resp, observacion: S("Detalle que dieron"), confirmado: B("true solo cuando ya dijeron que sí a la pregunta de esta misma herramienta") }, required: ["detalle", "total"] } },
    { name: "cierre_caja", description: "Cierra la caja de un local al final del día: «vendimos 540, en la caja hay 320 y 210 en transferencias». La diferencia la calcula el sistema: nunca la calcules tú.", parameters: { type: "OBJECT", properties: { venta: N("Lo que dice el sistema que se vendió en el día"), efectivo: N("Todo el efectivo contado en la caja, con el fondo"), transferencias: N("Lo que entró por transferencias (0 si dicen que no hubo)"), fondo: N("Con cuánto empezó la caja, solo si lo dicen"), gastos: N("Gastos pagados con la caja ese día, solo si lo dicen"), queda: N("Cuánto se deja de fondo, solo si lo dicen"), compras_con_caja: B("Solo cuando ya contestaron si las compras de ese día se pagaron con la caja"), lugar: lug("Local que cierra, si lo dicen"), fecha: S("Solo si no es de hoy: «ayer» o AAAA-MM-DD"), responsable: resp, observacion: S("Detalle que dieron"), confirmado: B("true solo cuando ya dijeron que sí a la pregunta de esta misma herramienta") } } },
    { name: "oficina", description: "Contesta las preguntas de los dueños: ventas, gastos, ganancias, caja, cuentas, precios de compra, la página web, y las que cruzan la bodega con la contabilidad. Tarda unos segundos.", parameters: { type: "OBJECT", properties: { pregunta: S("La pregunta completa, con el período y el producto tal como los dijeron") }, required: ["pregunta"] } },
    { name: "avisar", description: "Deja un aviso a otro lugar o a todos: «avisa a producción que ya no hay gas».", parameters: { type: "OBJECT", properties: { texto: S("El aviso, completo y claro"), para: { type: "ARRAY", items: { type: "STRING" }, description: "Lugares; vacío = todos" }, nivel: S("", { enum: ["normal", "urgente"] }), responsable: resp }, required: ["texto"] } },
    { name: "producto_nuevo", description: "Agrega a la lista un producto que no existe, solo después de que la persona diga que sí.", parameters: { type: "OBJECT", properties: { nombre: S("Nombre"), unidad: S("", { enum: ["kilos", "litros", "unidades"] }), empaque: S("En qué viene, si lo dicen"), cuanto_trae: N("Cuánto trae ese empaque") }, required: ["nombre", "unidad"] } },
    { name: "estoy_en", description: "Cambia el lugar donde está este equipo: «estoy en producción».", parameters: { type: "OBJECT", properties: { lugar: lug("Lugar") }, required: ["lugar"] } },
    { name: "terminar", description: "Cierra la conversación cuando se despiden: «gracias Rex», «eso es todo», «listo».", parameters: { type: "OBJECT", properties: {} } }
  ];
  return cuales ? T.filter(t => cuales.includes(t.name)) : T;
}
