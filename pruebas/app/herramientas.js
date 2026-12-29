/* Rex · herramientas: lo ÚNICO que un agente (la voz, el lector de WhatsApp o el de facturas) puede hacer.
   Cada una recibe lo que el agente entendió, lo vuelve exacto con el catálogo, lo revisa contra el inventario y recién ahí lo guarda.
   Siempre contesta { ok, decir } con las cantidades de verdad, o { ok:false, pregunta } si falta algo o hay que confirmar. */
import { norm, numero, num, medir, plural, comoSeDijo, dosMedidas, base, enEmpaques, enPlural, enSingular, lista, CAP, r3, indice, buscarProducto, hablaLugar, buscarLugar, distancia, suenaA, singular, conArticulo, medidaDeNumero, esPeso } from "./lenguaje.js";
import { calcular, revisar, bajos, gasto, diaDe, horaDe, TIPOS } from "./motor.js";
import { DEL_MENU } from "./catalogo.js"; import { bienEscrita } from "./limpiar.js";
import { plata, categoriaDe, medioDe, medioTxt, cuadrar, r2, periodo, fechaTxt, rangoTxt, fechaEntera } from "./cuentas.js";
const MENU_N = new Set(DEL_MENU.map(x => norm(x)));

/* En la bodega no se guarda lo preparado: «crema» y «chocolate» ahí son la crema para batir y la cobertura. */
const EN_CRUDO = { crema_reex: "chantilly", choco_derretido: "choco_negro" };
const MIN = 60000, DIA = 86400000;
let sec = 0;
export const nuevoId = (t = Date.now()) => t.toString(36) + (sec = (sec + 1) % 1296).toString(36).padStart(2, "0") + Math.random().toString(36).slice(2, 7);

/* ctx: { cfg, eventos(), guardar(evs), lugar(), ponerLugar(id), autor() (quien escribió el mensaje, solo en los chats), dicho() (lo que se oyó), ahora(), fuente, extra } */
export function crearHerramientas(ctx) {
  const soloBodega = () => !!(ctx.soloBodega && ctx.soloBodega());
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
  const una1 = items => items.length === 1 && /^(1|0,\d+) (?!.* y )/.test(resumenItems(items)), faltaN = items => una1(items) ? "Falta" : "Faltan", varias = ids => ids.length > 1 || /s$/.test(norm(nom(P(ids[0]))).split(" ")[0]);
  /* «¿Cuánta crema Reex?», «¿Cuántas cajas de leche condensada?» */
  const cuantoEs = (p, m) => { const w = singular(norm(m || "").split(" ")[0] || ""); if (w && w.length > 2) return `¿Cuánt${/a$/.test(w) ? "as" : "os"} ${plural(w, 2)} de ${nom(p)}?`; const [art] = conArticulo(nom(p)).split(" "); return `¿Cuánt${{ la: "a", el: "o", los: "os", las: "as" }[art] || "o"} ${nom(p)}?`; };
  /* «aguada», dicho de la mora → «la mora está aguada» */
  const comoVino = i => { const n = String(i.nota || "").trim(); if (!n) return ""; const r = buscarProducto(memo.idx, i.producto || ""), p = P(i.producto) || r && r.id && P(r.id), [art, w] = p ? conArticulo(nom(p)).split(" ") : []; return p && /^(muy |un poco |bien )?[a-zñáéíóú]+$/i.test(n) && new RegExp({ la: "a", el: "o", las: "as", los: "os" }[art] + "$").test(norm(n)) ? `${conArticulo(nom(p))} ${/s$/.test(w) ? "están" : "está"} ${n.toLowerCase()}` : n; };
  const chico = s => { s = String(s || ""); return s.charAt(0).toLowerCase() + s.slice(1); };
  const cnt = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  /* Lo de esta conversación: registros sin responsable, el último nombre dicho, los registros hechos aquí y el conteo que está abierto */
  const sinResp = [], deEsta = new Set(); let ultimoResp = "", apartado = "", tAparte = 0, conteoDe = null, nombreNuevo = "", dudaN = "", nuevoDe = { t: 0, d: "" }, tResp = 0, obsPend = "", aMedias = null, porSumar = null, preguntoPor = "", porBorrar = null, gastoSin = null;
  /* lo que se recibió y todavía no dice quién lo envió: [{ en: el registro, ref: el envío (o el mismo registro, si es una compra), compra, sola: ya se preguntó aparte }] */
  let porEnvia = [];
  const mal = (pregunta, mas) => Object.assign({ ok: false, pregunta }, mas);

  /* ── personas ── Cada quien con su nombre y sus apodos (pestaña «Personas»): primero tal cual, después como suena y al final con una letra cambiada.
     Si dos personas quedan igual de cerca no se elige a ninguna: Rex pregunta. */
  function persona(n) {
    let t = norm(n).replace(/^(?:(?:soy|es|fue|me llamo|a nombre de|con|el|la|de|don|dona) )+(?=\S)/, ""); if (t.split(" ").length > 2) t = t.replace(/ (?:del|de la|de|que|fue|lo|la|los|las|y|si|por favor|gracias)(?: .*)?$/, "");
    if (!t || /^(yo|nadie|no se|otro|el mismo|la misma|desconocido|n a)$/.test(t)) return "";
    const todas = ctx.cfg.personas || [], formas = p => [p.n, ...(p.ap || [])].map(norm).filter(Boolean), halla = f => { const p = todas.find(x => formas(x).some(f)); return p && p.n; }, junto = suenaA(t);
    const ya = halla(g => g === t) || halla(g => g.split(" ")[0] === t) || (junto.length > 2 && halla(g => suenaA(g.split(" ")[0]) === junto || suenaA(g) === junto)); if (ya) return ya;
    if (t.length >= 5) { const v = todas.filter(p => formas(p).some(g => distancia(g, t, 1) <= 1)); if (v.length === 1) return v[0].n; }
    /* «Rosa Cuesta» por «Rosa, pues»: el nombre es de alguien del equipo y lo demás es ruido. Con «don» o «señora» es otra persona */
    if (t.includes(" ") && !/\b(don|dona|senor|senora|sr|sra)\b/.test(norm(n))) { const v = todas.filter(p => formas(p).includes(t.split(" ")[0])); if (v.length === 1 && !v[0].n.includes(" ")) return v[0].n; }
    /* alguien que no está en el equipo: se guarda como lo dijeron, con sus tildes («Señor Pérez»), y siempre igual que la primera vez */
    const w = t.split(" ").slice(0, 3), k = w.join(" "), previo = ctx.eventos().find(e => [e.resp, e.entrega, e.recibe].some(x => x && norm(x) === k)); if (previo) return [previo.resp, previo.entrega, previo.recibe].find(x => x && norm(x) === k);
    const dichas = String(n).split(/[\s,.;:]+/); return w.map(x => CAP((dichas.find(y => norm(y) === x) || x).toLowerCase())).join(" ");
  }
  const delEquipo = n => !!n && (ctx.cfg.personas || []).some(p => p.n === n);
  /* Dónde está una persona: el lugar para el que pidió, el que tiene en la hoja o donde registró lo último en las últimas horas */
  function dondeEsta(n) {
    const st = est(), pd = st.pedidos.filter(x => x.resp === n).pop(); if (pd) return pd.a;
    const p = (ctx.cfg.personas || []).find(x => x.n === n), l = p && p.lugar ? buscarLugar(ctx.cfg.lugares, p.lugar) : null; if (l) return l;
    const m = st.movs.filter(x => x.ev.resp === n && A() - x.t < 12 * 3600000 && ["recepcion", "preparacion", "conteo", "merma", "consumo", "venta", "pedido"].includes(x.tipo)).pop(); return m ? (m.envio && m.envio.a) || m.ev.en || (m.tipo === "pedido" ? m.ev.a : m.ev.de) || null : null;
  }

  /* «Diez latas de atún»: no está en la lista, pero en latas hay durazno y leche condensada. Quizá se oyó mal: se ofrecen los que vienen en ese empaque */
  function delEmpaque(medida, dicho) {
    const m = singular(norm(medida || "").split(" ")[0] || ""), t = suenaA(dicho), parece = p => Math.max(...[p.n, p.f, ...(p.sin || [])].filter(Boolean).map(x => { const g = suenaA(x), n = Math.max(g.length, t.length); return 1 - distancia(g, t, n) / n; }));
    const v = m ? Object.values(est().prods).filter(p => p.act !== false && (p.e || []).some(e => e[0] === m)).map(p => [p, parece(p)]).sort((a, b) => b[1] - a[1]) : []; return (v.length <= 3 ? v : v.filter(x => x[1] >= 0.45)).slice(0, 3).map(x => x[0]);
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
      if (!r || !r.id) { const c = r ? r.empate.map(x => P(x).n) : [], o = c.length ? [] : delEmpaque(it.medida, dicho); dudas.push({ de: dicho, tipo: "no_existe", pregunta: `No tengo «${dicho}» en la lista.` + (c.length ? ` ¿Es ${lista(c).replace(/ y ([^y]*)$/, " o $1")}?` : o.length ? ` En ${plural(singular(norm(it.medida).split(" ")[0]), 2)} tengo ${lista(o.map(nom))}. ¿Es ${o.length > 1 ? "uno de esos" : "eso"}, o lo agrego como producto nuevo?` : " ¿Cómo más le dicen, o lo agrego como producto nuevo?") }); continue; }
      if (r.empate.length) { dudas.push({ de: dicho, tipo: "cual", pregunta: `¿Cuál: ${r.empate.slice(0, 3).map(x => nom(P(x))).join(" o ")}?` }); continue; }
      if (r.conf < 0.9) tomado.push(`«${dicho}» como ${P(r.id).n}`);
      let id = r.id; if (o.crudo && EN_CRUDO[id] && P(EN_CRUDO[id])) id = EN_CRUDO[id];
      const p = P(id), n = numero(it.cantidad);
      if (n == null || n < 0 || (n === 0 && !o.cero)) { dudas.push({ de: dicho, tipo: "cantidad", pregunta: cuantoEs(p, it.medida) }); continue; }
      let m = n === 0 ? { q: 0, n: 0, e: p.u === "u" ? "unidad" : p.u } : medir(p, n, it.medida, loQueTrae(p, it));
      /* «5 de crema»: solo se mide en kilos. «Leche condensada 5», al contar en un local: la lata, la funda y el kilo son lo mismo */
      if (m.falta) { const abiertos = (p.e || []).filter(e => !/^(caja|bulto|saco|quintal)$/.test(e[0])); if (m.opciones.length === 1 || (o.local && abiertos.length && abiertos.every(e => e[1] === 1))) m = medir(p, n, p.u === "kg" ? "kilo" : "litro", 0); }
      if (m.falta) { dudas.push({ de: dicho, tipo: "medida", pregunta: `¿${CAP(num(n))} qué de ${nom(p)}: ${m.opciones.slice(0, 4).join(", ").replace(/, ([^,]*)$/, " o $1")}?` }); continue; }
      if (m.desconocida) { dudas.push({ de: dicho, tipo: "empaque", pregunta: `No sé cuánto trae ${/a$/.test(m.desconocida) ? "una" : "un"} ${m.desconocida} de ${nom(p)}. ¿Cuánto${p.u === "u" ? "s vienen" : (p.u === "kg" ? "s kilos son" : "s litros son") + (z => z ? `, o cuánt${/a$/.test(z) ? "a" : "o"}s ${plural(z, 2)} trae` : "")(((p.e || []).filter(e => e[0] !== m.desconocida).sort((a, b) => a[1] - b[1])[0] || [])[0])}?` }); continue; }
      const x = { p: id, q: m.q, n: m.n, e: m.e }; if (it.nota) x.nota = String(it.nota).slice(0, 120); if (m.nuevo) { /* un empaque nuevo se aprende; si ya se sabía («baldes de 20 libras»), vale solo para este registro */ if ((p.e || []).some(e => e[0] === m.e)) { x.cada = m.nuevo; x.nota = [`de ${base(p, m.nuevo)} cada ${/a$/.test(m.e) ? "una" : "uno"}`, x.nota].filter(Boolean).join(", "); } else x.trae = m.nuevo; }
      const costo = numero(it.total); if (costo > 0) x.costo = Math.round(costo * 100) / 100;
      const ya = out.find(y => y.p === x.p && y.e === x.e && !x.costo && !y.costo); if (ya) { /* «tres baldes, uno muy maduro» → 3 baldes, con la nota «1 balde muy maduro» */ const con = z => z.nota ? `${num(z.n, z.n % 1 ? 2 : 0)} ${z.e === "unidad" ? "" : plural(z.e, z.n) + " "}${z.nota}` : ""; const nota = ya.junta ? [ya.nota, con(x)] : [con(ya), con(x)]; ya.nota = nota.filter(Boolean).join("; ") || undefined; Object.defineProperty(ya, "junta", { value: true, configurable: true }); ya.q = r3(ya.q + x.q); ya.n = r3(ya.n + x.n); } else out.push(x);
    }
    if (tomado.length && ctx.alTomar) ctx.alTomar(tomado); return { items: out, dudas, tomado };
  }
  /* Lo que trae un empaque, llevado a la unidad del producto: «20 libras» son 9 kilos, «12 fundas» de un kilo son 12 kilos */
  function loQueTrae(p, it) {
    const n = numero(it.cuanto_trae); if (!(n > 0)) return 0; const suyo = singular(norm(it.medida || "").split(" ")[0] || ""); let u = String(it.trae_en || "").trim(); if (!u && dichoN()) u = medidaDeNumero(dichoN(), n); if (!u || singular(norm(u).split(" ")[0]) === suyo) return n; const r = medir(p, n, u); return r.q > 0 ? r.q : n;
  }
  /* Si dijeron cuánto trae un empaque que no estaba, el catálogo lo aprende (y queda en la pestaña «Medidas» de la hoja) */
  function aprender(items, t, resp) {
    return items.filter(i => i.trae).map(i => { const p = P(i.p), e = (p.e || []).filter(x => x[0] !== i.e).concat([[i.e, i.trae]]), ev = { id: nuevoId(t), t, tipo: "producto", prod: { id: p.id, e }, med: { m: i.e, q: i.trae } }; if (resp) ev.resp = resp; delete i.trae; return ev; });
  }
  /* «1 caja de Oreo trae 12 kg» · «son 12 fundas» */
  const unaDe = m => (/(a|ción)$/.test(m) && m !== "tacha" ? "una " : "un ") + m, traeTxt = (p, e) => { const otra = (p.e || []).filter(x => x[0] !== e[0] && x[1] > 0 && x[1] < e[1] && Math.abs(e[1] / x[1] - Math.round(e[1] / x[1])) < 0.002).sort((a, b) => b[1] - a[1])[0]; return `${unaDe(e[0])} de ${nom(p)} trae ${base(p, e[1])}${otra ? ` (${num(e[1] / otra[1], 0)} ${plural(otra[0], Math.round(e[1] / otra[1]))})` : ""}`; }, aprendi = evs => evs.map(e => ` ${CAP(traeTxt(P(e.prod.id), [e.med.m, e.med.q]))}: ya lo sé para la próxima.`).join("");
  const TIPO = { envio: "envio", salida: "envio", traslado: "envio", despacho: "envio", mover: "envio", entrada: "entrada", compra: "entrada", ingreso: "entrada", merma: "merma", danado: "merma", botado: "merma", dano: "merma", perdida: "merma",
    consumo: "consumo", regalo: "consumo", uso: "consumo", preparacion: "preparacion", produccion: "preparacion", pedido: "pedido", venta: "venta" };

  function momento(a) { const t = A(); if (a.t > 0) return a.t; const m = numero(a.hace_minutos); return m > 0 && m < 60 * 24 * 8 ? t - m * MIN : t; }

  function poner(ev, extra, callado) {
    ev.id = ev.id || nuevoId(ev.t); if (oral() && dichoN()) fraseDe.set(ev.id, dichoN()); ev.fuente = ev.fuente || ctx.fuente || "pantalla";
    aMedias = null; porSumar = null; if (!/^(entrada|decision)$/.test(ev.tipo)) porEnvia = []; /* la pregunta de quién lo envió era de lo anterior */ if (ctx.extra) Object.assign(ev, ctx.extra(ev));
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
  const HIZO = [[/\bpag(o|ue|aron|amos)\b/, ["gasto", "entrada"]], [/\b(boto|botaron|dano|danaron|rompio|cayo|cayeron)\b/, ["merma"]], [/\b(llevo|lleva|llevaron|mando|manda|saco|despacho|envio)\b/, ["envio"]], [/\b(preparo|prepararon|lavo|pico|batio)\b/, ["preparacion"]], [/\b(conto|contaron)\b/, ["conteo"]], [/\bcerro\b/, ["cierre"]], [/\b(recibio|recibieron|recogio)\b/, ["llegada", "entrada"]], [/\b(compro|trajo|trajeron)\b/, ["entrada", "gasto"]], [/\baviso\b/, ["aviso"]], [/\bpidio\b/, ["pedido"]], [/\b(cambio|corrigio|borro|anulo|quito)\b/, ["anula"]]];
  /* «salieron dos cajas para producción, y también boté un racimo»: dos registros dichos en la misma frase los hizo la misma persona. Se pregunta una sola vez por los dos */
  const fraseDe = new Map(), unaFrase = () => sinResp.length > 1 && !porEnvia.length && !!fraseDe.get(sinResp[0]) && sinResp.every(id => fraseDe.get(id) === fraseDe.get(sinResp[0]));
  /* De cuáles habla quien contesta: «lo pagó Marcela» es el gasto; «todo» o «soy Ana», todos; un nombre solo, lo último que se preguntó */
  function suyos() {
    const t = dichoN(), todos = /\b(tod[oa]s?|amb[oa]s|l[oa]s (dos|tres|cuatro))\b/.test(t), otro = todos ? [] : sinResp.filter(id => porEnvia.some(x => x.ref === id && x.ref !== x.en)); if (otro.length && otro.length < sinResp.length) { const v = sinResp.filter(id => !otro.includes(id)); v.forEach(id => sinResp.splice(sinResp.indexOf(id), 1)); return v; } /* quien recibe no firma por quien envió */
    if (sinResp.length < 2 || SOY.test(t) || todos) return sinResp.splice(0);
    const v = HIZO.find(x => x[0].test(t) && sinResp.some(id => x[1].includes(clase(id)))); if (!v && unaFrase()) return sinResp.splice(0); const c = v ? v[1] : [clase(sinResp[sinResp.length - 1])], si = sinResp.filter(id => c.includes(clase(id))); si.forEach(id => sinResp.splice(sinResp.indexOf(id), 1)); return si;
  }
  /* «¿Quién lo envió y quién lo recibe?», o solo lo que falta */
  const esperaEnvia = ev => { if (ev.directo && !ev.resp || ev.tipo === "entrada" && !ev.prov && !ctx.autor) porEnvia = porEnvia.filter(x => x.compra && sinResp.includes(x.en)).concat({ ref: ev.id, en: ev.id, compra: ev.tipo === "entrada" }); };
  const pregDe = ev => ev.tipo === "pedido" ? "¿Quién lo pide?" : ev.tipo === "entrada" ? preguntaDos("entrega") : ev.directo ? preguntaDos("envió") : ev.tipo === "envio" ? "¿Quién lo envía?" : "";
  const preguntaDos = v => porEnvia.length ? `¿Quién lo ${v} y quién lo recibe?` : "¿Quién lo recibe?";
  /* ya se sabe quién recibe, pero no quién envió: se pregunta una sola vez */
  function conEnvia(r) { if (r.ok === false || !porEnvia.length || !oral()) return r; const x = porEnvia[0]; if (r.pregunta) { if (/quién recibe|quién lo recibe/.test(r.pregunta)) porEnvia.forEach(z => { z.junta = true; }); return r; }
    if (x.sola || x.compra && x.junta) { porEnvia = []; return r; } /* en una compra, si solo dijeron un nombre, no se insiste */ porEnvia.forEach(z => { z.sola = true; }); r.falta = "envia"; r.pregunta = `¿Y quién lo ${x.compra ? "entregó" : "envió"}?`; return r; }
  const anterior = () => { const m = sinResp.length === 1 && est().movs.find(x => x.id === sinResp[0]); if (m && m.tipo === "pedido") return `¿Y quién pidió lo anterior: ${resumenItems(m.ev.items)}${m.ev.de ? " " + H(m.ev.de).a : ""}?`; return sinResp.length && sinResp.every(id => clase(id) === "anula") ? "¿Y quién hizo el cambio de antes?" : `¿Y quién es el responsable de lo anterior${m ? ": " + F.describir(m, true) : ""}?`; };
  const ponNuevo = n => { if (n !== nombreNuevo || !nuevoDe.d || nuevoDe.d !== dichoN()) nuevoDe = { t: A(), d: dichoN() }; nombreNuevo = n; };
  const firma = x => { let n = x ? (elMismo(x) ? ultimoResp : persona(x)) : ""; if (n && !conocida(n)) { dudaN = n; ponNuevo(NO_ES.test(norm(n)) ? "" : n); n = ""; } return n; };
  const presentado = () => apartado && A() - tAparte < 90000 ? apartado : "";
  function quien(a) { return firma(a.responsable) || presentado() || (ctx.autor ? ctx.autor() : "") || ""; }
  /* Un nombre que nadie ha usado puede ser alguien nuevo o el oído que falló («Maciel» por Marcela): se confirma una sola vez */
  const oral = () => /^(voz|texto)$/.test(ctx.fuente || ""), conocida = n => !oral() || !(ctx.cfg.personas || []).length || (n === nombreNuevo && nuevoDe.preg === n && !(nuevoDe.d && nuevoDe.d === dichoN() && A() - nuevoDe.t < 2500) && A() - nuevoDe.t < 120000) /* con la misma frase no se confirma solo, y mucho después tampoco */ || ctx.cfg.personas.some(p => p.n === n) || ctx.eventos().some(e => e.resp === n);
  /* A quién del equipo se parece más lo que se oyó, solo o con lo que se dice delante: «Vuela, abril» es «fue la Abri» */
  const DELANTE = ["", "es", "fue", "soy", "la", "el", "con", "es la", "es el", "fue la", "fue el", "soy la", "soy el"].map(x => x.replace(/ /g, ""));
  function parecido(...xs) { return cercano(xs); }
  /* estricto: lo que se oyó no es un nombre; solo se propone a alguien si de verdad suena parecido */
  const sordo = x => suenaA(x).replace(/d/g, "t").replace(/g/g, "k").replace(/b/g, "p"); /* con ruido, la «d» se oye «t» y la «b», «p» */
  function cercano(xs, estricto) {
    const junto = x => norm(x).replace(/ /g, ""), oidos = xs.map(x => norm(x).split(" ").length <= 4 ? junto(x) : "").filter(Boolean); let m = "", c0 = 9;
    (ctx.cfg.personas || []).forEach(p => [p.n.split(" ")[0], ...(p.ap || [])].forEach((z, k) => { const f = junto(z), tope = k || estricto ? Math.floor(f.length / 3) + 0.4 : Math.max(2, Math.floor(f.length / 2)); DELANTE.forEach(pre => { const g = pre + f; if (pre && g.length < 5) return; oidos.forEach(t => { const d = Math.min(distancia(g, t, 4), distancia(suenaA(g), suenaA(t), 4), distancia(sordo(g), sordo(t), 4) + 0.4); if (pre ? d / Math.max(g.length, t.length) > 0.26 : d > tope) return; const c = d + (pre ? 0.5 : 0); if (c < c0) { c0 = c; m = p.n; } }); }); })); return m;
  }
  /* «Más allá», «pasar», «para»: así se oye un nombre con ruido. No se guarda como persona nueva ni se repite en voz alta */
  const NO_ES = /^(para|pasa[a-z]*|mas|alla|aca|aqui|ahi|ahora|nada|todo|casa|cosa|sala|dale|vale|bueno|mira|oye|claro|eso|es[ae]|est[ae]|hola|matela|metela|tenes|tienes|tena|sale|deja[a-z]*|entonces|trae[a-z]*|lleva[a-z]*|manda[a-z]*|quien|como|cuando|donde|una?|dos|tres|gracias|si|no|listo)\b/;
  /* Nombres comunes en Ecuador. Si lo que se oyó no es uno de estos ni alguien del equipo («Vuelabril»), lo más seguro es que se oyó mal: no se repite, se pregunta */
  const NOMBRES = new Set(("abel abigail abraham adela adrian adriana agustin alan alba alberto alejandra alejandro alex alexander alexandra alexis alfonso alfredo alicia alisson alma alonso alvaro amalia amanda amelia america amparo ana anabel anahi andrea andres angel angela angelica angelo angie anita antonella antonio ariana ariel armando arturo augusto aurora axel azucena barbara beatriz belen benjamin bernarda bernardo betty bianca blanca bolivar boris brayan brenda bruno bryan byron camila camilo carla carlos carlota carmen carolina catalina cecilia celia cesar christian cinthia clara claudia clemente consuelo cristian cristina cristobal dalia damaris damian daniel daniela dario dayana debora delia denis dennis diana dianela diego dolores domenica doris edgar edison edith eduardo edwin efrain elena elias elisa elizabeth elsa elvira emilia emilio emily emma enrique erica erick erika ernesto esteban estefania estela ester esther eugenia eva evelin evelyn fabian fabiola fabricio fanny fatima fausto federico felipe felix fernanda fernando flor francisco franklin gabriel gabriela galo genesis geovanna geovanny gerardo german gilberto gina giovanni gisela gladys gloria gonzalo grace graciela gregorio guadalupe guido guillermo gustavo hector helen henry hernan homero hugo ignacio ines ingrid irene iris isaac isabel isaias ismael israel ivan ivonne jacinto jacqueline jaime janeth javier jean jefferson jennifer jenny jeremy jessica jesus jhon jhonatan jimena joaquin joel johana john johnny jonathan jordan jorge jose josefina joselyn josue juan juana judith julia julian juliana julio karen karina karla katherine keila kelly kenia kevin klever laura leandro lenin leo leonardo leonel leonor leslie leticia lidia liliana lizbeth lorena lorenzo lourdes lucas lucia luciana luis luisa luz lady magdalena maite manuel manuela marcela marcelo marcia marco marcos margarita maria mariana maribel mario marisol maritza marlene marta martha martin martina mateo matias maura mauricio maximo mayra mercedes mia miguel milena milton miriam misael moises monica monserrath nancy naomi narcisa natalia nathaly nelson nestor nicolas nicole nieves noemi nora norma olga oliver omar orlando oscar oswaldo pablo pamela paola patricia patricio paul paula paulina pedro pilar priscila rafael ramiro ramon raquel raul rebeca rene ricardo rita robert roberto rocio rodrigo roger rolando romina ronald rosa rosalia rosario roxana ruben ruth salome salvador samanta samantha samuel sandra santiago sara sarahi saul sebastian segundo sergio silvia simon sofia soledad sonia stefania stefany steven susana tamara tania tatiana teodoro teresa thais tomas ulises valentina valeria vanessa veronica vicente victoria vilma vinicio violeta viviana walter wendy wilson william ximena yadira yajaira yamileth yesenia yolanda yuleisy zoila").split(" "));
  /* «más allá» es algo que se dice y que suena a Marcela: se propone con más libertad que una palabra que no existe («Teori») */
  const raro = n => !esNombre(n) && !NO_ES.test(norm(n)), esNombre = n => { const t = norm(n); return !NO_ES.test(t) && NOMBRES.has(t.split(" ")[0]); };
  const deCostumbre = () => ctx.lugar && ctx.lugar() ? F.habitual(ctx.lugar(), [F.loMando().n].filter(Boolean)) : "", propuesta = n => esNombre(n) ? "" : cercano([n, dichoN()], raro(n)) || porComienzo(n) || deCostumbre();
  /* «El Marqués» por «Marcela»: no se parece lo bastante, pero en el equipo solo una persona empieza así. Es para preguntar, no para anotar */
  function porComienzo(n) { const w = suenaA(norm(n).split(" ").filter(x => !/^(el|la|los|las|es|soy|fue|yo|con|eh|don|dona)$/.test(x)).pop() || ""); if (w.length < 3 || NO_ES.test(norm(n))) return ""; const v = (ctx.cfg.personas || []).filter(p => [p.n.split(" ")[0], ...(p.ap || [])].some(z => { const f = suenaA(norm(z)); return f.length > 2 && f.slice(0, 2) === w.slice(0, 2) && Math.abs(f.length - w.length) <= 2; })); return v.length === 1 ? v[0].n : ""; }
  function dudaNombre(n) { nuevoDe.preg = n; /* solo vale confirmarlo si de verdad se preguntó por ese nombre */ const m = cercano([n, dichoN()], raro(n)); if (!esNombre(n)) { const c = m ? "" : porComienzo(n), h = m || c ? "" : deCostumbre(); if (c) return `¿Dijiste ${c}?`; return m ? `¿Dijiste ${m}?` : `No te entendí el nombre. ${h ? `¿Es ${h}?` : "¿Cómo se llama?"}`; } return `No tengo a ${n} en el equipo. ¿Dijiste ${n}${m ? " o " + m : ", o quién es"}?`; }
  const SOY = /\b(soy|habla|me llamo|mi nombre es)\b/, dichoN = () => norm(ctx.dicho ? ctx.dicho() : "");
  /* n0 = cuántos registros estaban sin nombre antes de esta llamada. Si quedó uno de antes, la pregunta los junta. */
  function pedirResp(r, n0, q) {
    const nuevos = sinResp.length - n0; if (!sinResp.length) return r; if (oral() && nuevos > 0) sinResp.slice(-nuevos).forEach(id => fraseDe.set(id, dichoN()));
    if (nuevos <= 0) { /* este ya tiene nombre, pero el anterior no: «soy Ana» contesta por los dos; «lo lleva Saúl», solo por este */
      if (SOY.test(dichoN())) { ponerResp(sinResp.splice(0), ultimoResp); return r; }
      r.falta = "responsable"; r.pregunta = anterior(); return r;
    }
    if (dudaN && !esNombre(dudaN)) r.propone = propuesta(dudaN);
    const k = clase(sinResp[sinResp.length - 1]), todo = k === "envio" ? "¿Quién envía todo eso?" : k === "entrada" || k === "llegada" ? (porEnvia.length ? "¿Quién entrega y quién recibe todo eso?" : "¿Quién recibe todo eso?") : k === "pedido" ? "¿Quién pide todo eso?" : "¿Quién es el responsable de todo eso?";
    r.falta = "responsable"; r.pregunta = dudaN ? dudaNombre(dudaN) : n0 > 0 ? (sinResp.some(id => clase(id) !== k) ? unaFrase() ? "¿Quién es el responsable de todo eso?" : q || "¿Quién es el responsable de esto último?" : todo) : q || "¿Quién es el responsable?"; dudaN = ""; return r;
  }
  function ponerResp(ids, n, obs) { const evs = ctx.eventos(), t = A(); ids = [...new Set(ids)].filter(id => evs.some(e => e.id === id || "auto_" + e.id === id)); if (ids.length) { ctx.guardar(ids.map(ref => { const e = evs.find(x => x.id === ref) || { tipo: "auto" }, d = { id: nuevoId(t), t, tipo: "dato", ref, [e.tipo === "envio" && e.directo && !e.recibe ? "recibe" : "resp"]: n, fuente: ctx.fuente || "pantalla" }; if (obs) d.obs = CAP(String(obs).trim()).slice(0, 300); if (e.tipo === "anula") { d.de = e.ref; const x = evs.find(y => y.corrige === e.ref); if (x) d.nuevo = x.id; /* la hoja anota quién lo cambió en las filas de antes y en las nuevas */ } if (e.tipo === "conteo") conteoDe = { l: e.en, n, t }; return d; })); memo = null; tResp = t; } ultimoResp = n; return ids.length; }
  /* ── Quién envía y quién recibe ── Cada entrega deja constancia de las dos personas (pedido del dueño, 24-dic-2026). Al salir se pregunta quién lo envía;
     al llegar se dice quién lo envió y se pregunta quién lo recibe. Si nadie lo firmó al salir, se preguntan los dos juntos y se contesta como salga:
     «lo mandó Ana y lo recibo yo, Luis», «Ana y Luis», «me lo dio Ana». */
  const V_ENVIA = "env[a-z]+|mand[a-z]+|trajo|trajeron|traen?|traj[a-z]+|entreg[a-z]+|despach[a-z]+|llev[a-z]+|sac[oa]|dio|dieron|paso", V_RECIBE = "recib[a-z]+|recog[a-z]+|agarr[a-z]+|cog[a-z]+|acept[a-z]+|tomo|toma", ART = "(?: (?:el|la|don|dona|senor|senora|yo|aqui|fue|es))*";
  const nombresDe = p => [p.n, ...(p.ap || [])].map(x => norm(x)).filter(x => x.length > 1);
  function papeles(texto, mas = []) {
    const t = " " + norm(texto).replace(/[.,]/g, " ").replace(/\s+/g, " ") + " ", v = [], pon = (n, f) => { const i = t.indexOf(" " + f + " "); if (i < 0) return; const ya = v.find(x => x.n === n); if (ya) { if (i < ya.i) { ya.i = i; ya.j = i + f.length + 1; } } else v.push({ n, i, j: i + f.length + 1 }); };
    (ctx.cfg.personas || []).forEach(p => nombresDe(p).forEach(f => pon(p.n, f))); mas.filter(Boolean).forEach(n => { if (!v.some(x => x.n === n)) norm(n).split(" ").slice(0, 1).forEach(f => pon(n, f)); }); v.sort((a, b) => a.i - b.i);
    const r = { orden: v.map(x => x.n) }; v.forEach((x, k) => {
      const antes = t.slice(k ? v[k - 1].j : 0, x.i), luego = t.slice(x.j, k < v.length - 1 ? v[k + 1].i : t.length), A = re => new RegExp(`\\b(?:${re})${ART}$`).test(antes), D = re => new RegExp(`^ (?:(?:lo|la|los|las|me|nos|se|le|les|que|es|fue|quien|el|ya) )*(?:${re})\\b`).test(luego);
      const q = /\b(?:pedidos?|encargos?|solicitud) (?:de|del)(?: (?:el|la|don|dona))*$/.test(antes) ? "" : A(V_ENVIA) || /\b(?:de parte de|viene de|con|de)(?: (?:el|la|don|dona))*$/.test(antes) ? "envia" : A(V_RECIBE) || /\b(?:soy|habla|me llamo|yo|para|a)(?: (?:el|la|don|dona))*$/.test(antes) ? "recibe" : D(V_ENVIA) ? "envia" : D(V_RECIBE) ? "recibe" : ""; if (q && !r[q]) r[q] = x.n;
    }); return r;
  }
  /* Lo que contestaron → { nombre: quien recibe (o el responsable), envia } */
  function repartir(a) {
    let nombre = String(a.nombre || a.responsable || "").trim(), envia = String(a.envia || "").trim(); const espera = porEnvia.length > 0, junta = espera && !porEnvia[0].sola;
    if (nombre && !envia && espera) { const v = nombre.split(/\s*(?:,|\/|\s[ye]\s)\s*/i).filter(Boolean); if (v.length === 2) { envia = v[0]; nombre = v[1]; } }
    if (!espera && !envia) return { nombre, envia };
    if (espera && !sinResp.length && !(nombre && envia)) return { nombre: "", envia: envia || nombre };
    const P1 = n => n ? persona(n) : "", t = papeles(dichoN(), [P1(nombre), P1(envia)]), solo = [nombre, envia].filter(Boolean).length === 1 ? P1(nombre || envia) : "";
    if (t.envia || t.recibe) { /* lo dijeron con el verbo: eso manda sobre lo que haya puesto el agente */
      const e = t.envia || (t.recibe && P1(envia) !== t.recibe ? envia : "") || (t.recibe && t.orden.length === 2 ? t.orden.find(n => n !== t.recibe) : ""), q = t.recibe || (t.envia && P1(nombre) !== t.envia ? nombre : "") || (t.envia && t.orden.length === 2 ? t.orden.find(n => n !== t.envia) : ""); return { nombre: q || "", envia: e || "" };
    }
    if (solo) { if (t.orden.length === 2 && junta) return { envia: t.orden[0], nombre: t.orden[1] }; return espera && (porEnvia[0].sola || !sinResp.length || porEnvia[0].de && dondeEsta(solo) === porEnvia[0].de) ? { nombre: "", envia: nombre || envia } : { nombre: nombre || envia, envia: "" }; }
    if (junta && t.orden.length === 2 && P1(envia) === t.orden[1] && P1(nombre) === t.orden[0]) return { envia: t.orden[0], nombre: t.orden[1] }; /* «Ana y Luis»: en el orden en que se preguntó */
    return { nombre, envia };
  }
  /* Le pone el nombre de quien lo envió (o de quien lo trajo, si es una compra) a lo que se acaba de recibir. Si al salir ya lo había firmado otra persona,
     no se borra: queda además quién lo entregó en la mano */
  function ponerEnvia(n, ids) {
    const t = A(), evs = ctx.eventos(), st = est(), dat = []; (ids || (porEnvia.length ? porEnvia.map(x => x.en) : [ctx.ultimo])).filter(Boolean).forEach(id => {
      const au = String(id).startsWith("auto_"), e = au ? { tipo: "recepcion", ref: id.slice(5) } : evs.find(x => x.id === id), m = st.movs.find(x => x.id === id), z = (m && m.ev) || e, tr = (m && m.envio) || {}; if (!e) return;
      /* el nombre de quien lo envió, dicho al recibir, se puede corregir ahí mismo; el que firmó al salir no se toca */
      const alLlegar = e.tipo === "recepcion" && !!tr.resp && !z.entrega && (x => !!x && x.t >= e.t)(evs.filter(x => x.tipo === "dato" && x.ref === e.ref && x.resp).pop());
      if (e.tipo === "recepcion") { if (tr.resp !== n && z.entrega !== n) dat.push(tr.resp && !alLlegar ? { ref: id, k: "entrega" } : { ref: e.ref, k: "resp" }); }
      else if (e.tipo === "entrada") { if (z.prov !== n && z.entrega !== n) dat.push({ ref: id, k: z.prov ? "entrega" : "prov" }); }
      else if (e.tipo === "envio" && e.directo && !z.resp) dat.push({ ref: id, k: "resp" });
    }); porEnvia = []; if (!dat.length) return 0;
    ctx.guardar(dat.map(d => ({ id: nuevoId(t), t, tipo: "dato", ref: d.ref, [d.k]: n, fuente: ctx.fuente || "pantalla" }))); memo = null; dat.forEach(d => { const k = d.k === "resp" ? sinResp.indexOf(d.ref) : -1; if (k >= 0 && !porFirmar(d.ref)) sinResp.splice(k, 1); }); return dat.length;
  }
  /* un envío anotado ya recibido sigue esperando el nombre de quien lo recibe */
  const porFirmar = id => { const m = est().movs.find(x => x.id === id); return !!m && m.tipo === "envio" && !!m.ev.directo && !m.ev.recibe; };
  const porQuien = (id, e, n) => { const m = est().movs.find(x => x.id === id), t = m && firmas(m); return t && t.includes(e) ? t : `${e} y ${n}`; };
  const NADIE = /^(no se|nadie|desconocido|no importa|ninguno|despues|luego|mas tarde|sin nombre|no me acuerdo|no sabemos|no dijo|no dijeron)\b/;
  /* La constancia de un registro, en palabras: «envió Ana y recibió Luis» */
  function firmas(m) {
    const e = m.ev, x = (...v) => lista(v.filter(Boolean)), tr = m.envio || {};
    if (e.tipo === "recepcion") return x(tr.resp ? "envió " + tr.resp : "", e.entrega && e.entrega !== tr.resp ? "entregó " + e.entrega : "", e.resp ? (e.rechaza ? "no lo aceptó " : "recibió ") + e.resp : "");
    if (e.tipo === "entrada") return x(e.entrega ? `entregó ${e.entrega}${e.prov ? " de " + e.prov : ""}` : e.prov ? "entregó " + e.prov : "", e.resp ? "recibió " + e.resp : "");
    if (e.tipo === "envio") return x(e.resp ? "envió " + e.resp : "", e.recibe ? "recibió " + e.recibe : "");
    return e.resp ? "responsable, " + e.resp : "";
  }
  const nombre = r => r ? `, a nombre de ${r}` : "", opciones = menos => ctx.cfg.lugares.filter(l => l.id !== menos).map(l => H(l.id).art).join(", ").replace(/, ([^,]*)$/, " o $1");
  /* «Ana solicita 2 baldes de frutilla para producción»: primero la persona */
  const pideTxt = (l, resp, que) => resp ? `${resp} solicita ${que}, para ${H(l).art}` : `${H(l).art} pide ${que}`, aLas = t => `${/^01:/.test(horaDe(t)) ? "la" : "las"} ${horaDe(t)}`, cuandoFue = t => diaDe(t) === diaDe(A()) ? aLas(t) : `el ${fecha(t)} a ${aLas(t)}`;
  const solicita = (p, aqui) => `${p.resp || H(p.a).art} solicita ${resumenItems(p.queda)}${p.resp ? " para " + H(p.a).art : ""}${p.de === aqui ? "" : " " + H(p.de).a}`;
  /* «los baldes que mandé, ¿ya llegaron?», dicho en el lugar que los mandó */
  function deAqui(l, prods) {
    const st = est(), t = dichoN(), con = new Set(t.split(" ").map(singular)), ids = prods.map(x => P(x) ? { id: x } : buscarProducto(memo.idx, x || "")).filter(r => r && r.id).map(r => r.id), M = ids.length ? ids : [...new Set(memo.idx.filter(r => r.f.length > 3 && r.t.every(w => con.has(w))).map(r => r.id))], es = q => !M.length || M.some(m => q.p === m || q.p === EN_CRUDO[m]);
    const vs = st.transito.filter(x => x.de === l && x.queda.some(es)), va = vs[vs.length - 1]; if (!M.length && vs.length > 1) return `Todavía no lo confirman: ${lista(vs.slice(-3).map(x => `${resumenItems(x.queda)} ${H(x.a).a}${x.resp ? ", con " + x.resp : ""}`))}.`; if (va) return `Todavía no lo confirman ${H(va.a).en}: ${resumenItems(va.queda)}${va.resp ? ", con " + va.resp : ""}, desde ${cuandoFue(va.t)}.`;
    const ll = M.length ? st.movs.filter(m => m.tipo === "recepcion" && m.envio && m.envio.de === l && A() - m.t < DIA && !m.ev.rechaza && (m.ev.items || []).some(i => i.q > 0 && es(i))).pop() : null; return ll ? `Sí, ya ${uno(ll.ev.items) ? "llegó" : "llegaron"}: ${resumenItems(ll.ev.items.filter(i => i.q > 0))} ${H(ll.envio.a).a} a ${aLas(ll.t)}${ll.ev.resp ? ". Recibió " + ll.ev.resp : ""}.` : "";
  }
  const viaje = (t, aqui) => `${resumenItems(t.queda)} ${H(t.de).de}${t.a === aqui ? "" : " " + H(t.a).a}${t.resp ? ", con " + t.resp : ""}, desde ${cuandoFue(t.t)}${t.obs ? ` (observación: ${chico(t.obs)})` : ""}`;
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

  /* Lo que se dijo y no llegó a guardarse porque faltaba algo (un producto que no está en la lista, un repetido, un dato). Si corrigen eso, se anota con el cambio
     y no se toca el último registro, que era otra cosa. Devuelve lo que hay que registrar, { id } si hablan del que ya estaba («eso mismo ya se registró» … «no, eran doce»), o nada */
  const idDe = p => { if (P(p)) return p; est(); const r = buscarProducto(memo.idx, p || ""); return (r && r.id) || "?" + norm(p || ""); };
  function sinGuardar(a) {
    const x = aMedias, vale = i => numero(i.cantidad) !== 0; if (!x || !oral() || a.id || A() - x.t > 3 * MIN || /anul|borr|elimin/.test(norm(a.que || "")) || !(a.items || []).some(vale) || !(x.a.items || []).length) return null;
    const van = x.a.items.map(i => idDe(i.producto)), no = x.no.map(idDe), dice = a.items.map(i => idDe(i.producto)), u = ctx.ultimo && est().movs.find(m => m.id === ctx.ultimo), delUltimo = u && deEsta.has(u.id) && (u.ev.items || []).some(i => dice.includes(i.p));
    if (!dice.some(d => van.includes(d)) && !(no.length && !delUltimo)) return null;
    if (x.igual && a.items.every(i => van.includes(idDe(i.producto)))) { aMedias = null; return { id: x.igual }; }
    let v = x.a.items.map(i => Object.assign({}, i)); const fuera = v.filter(i => no.includes(idDe(i.producto)) || a.items.some(z => !vale(z) && idDe(z.producto) === idDe(i.producto))); v = v.filter(i => !fuera.includes(i));
    a.items.filter(i => vale(i) && !no.includes(idDe(i.producto))).forEach(i => { const z = v.find(y => idDe(y.producto) === idDe(i.producto)); if (z) { if (numero(i.cantidad) != null) z.cantidad = i.cantidad; if (i.medida) z.medida = i.medida; return; } const viejo = fuera.shift() || {}; v.push(Object.assign({}, i, { cantidad: numero(i.cantidad) == null ? viejo.cantidad : i.cantidad, medida: i.medida || viejo.medida })); });
    return v.length ? Object.assign({}, x.a, { items: v, responsable: a.responsable || x.a.responsable, confirmado: false }) : null;
  }
  /* los productos que se nombran enteros en lo que se oyó */
  const nombrados = () => { est(); const con = new Set(dichoN().split(" ").map(singular)); return [...new Set(memo.idx.filter(r => r.f.length > 3 && r.t.every(w => con.has(w))).map(r => r.id))]; };
  /* pidieron borrar algo, o dijeron que estaba mal */
  const QUITA = /\b(borr|anul|elimin|quit|cancel|desha[cz]|olvid|descart|retir)[a-z]*\b/, QUITAR = /\b(borr|anul|elimin|quit|cancel|desha[cz]|olvid|descart|retir|equivo|error|falsa)[a-z]*\b|\b(no|mal|nada)\b/;
  const SECORRIGE = /\b(no|era|eran|fue|fueron|son|digo|perdon|mejor|corrig[a-z]*|cambia[a-z]*|equivo[a-z]*|sino|solo|en vez|en lugar)\b/, SUMA = /\b(tambien|ademas|agreg[a-z]*|anad[a-z]*|sum[ae][a-z]*|falt[a-z]*|otr[oa]s?|mas)\b|^y\b/;
  /* «¿2 huevos más, o corrijo lo de antes?» … «sí, son más»: se anotan esos 2 y no se toca lo anterior, aunque el agente quiera corregir a 3 */
  const sonMas = () => porSumar && oral() && A() - porSumar.t < 3 * MIN && /\b(mas|otr[oa]s?|aparte|nuev[oa]s?|adicional(es)?|ademas|tambien)\b/.test(dichoN()) && !/\b(corrig[a-z]*|correg[a-z]*|cambia[a-z]*|eran?)\b/.test(dichoN());
  const PASO = /\b(se (?:me |nos |le )?(?:dan|bot|romp|cay|reg|pudr|quem|gast|acab|prepar|hiz|hic)[a-z]*|lleg(?:o|aron)|entr(?:o|aron)|sali(?:o|eron)|sal(?:e|en)|sa(?:que|co|caron|camos)|mand(?:e|o|amos|aron)|llev(?:e|o|amos|aron)|hic(?:e|imos)|prepar(?:e|o|amos|aron)|compr(?:e|o|amos|aron)|regal(?:e|o|amos|aron))\b/;
  /* «no era atún, era durazno», en un registro de varios productos: se cambia el que nombraron como equivocado, o el que tiene esa misma cantidad y empaque */
  function cambiado(items, nuevos, i) {
    if (items.length === 1) return nuevos.filter(x => x.q > 0).length === 1 ? 0 : -1; const libre = x => !nuevos.some(z => z.p === x.p && z.q > 0), m = dichoN().match(/\b(?:no (?:es|son|era|eran|fue|fueron)|en (?:vez|lugar) de) (.+?)(?= (?:era|eran|es|son|sino|fue|fueron|ahora|pon|ponle|cambia)\b|$)/), r = m && buscarProducto(memo.idx, m[1]), ids = r && r.id ? [r.id, EN_CRUDO[r.id]] : [];
    const v = items.filter(x => libre(x) && ids.includes(x.p)), g = v.length ? v : items.filter(x => libre(x) && x.n === i.n && x.e === i.e); return g.length === 1 ? items.indexOf(g[0]) : -1;
  }
  const mismas = (x, y) => { const s = v => (v || []).filter(i => i.q > 0).map(i => i.p + ":" + r3(i.q)).sort().join(); return s(x) === s(y); };
  /* productos que se agregaron por voz con un nombre equivocado y que ya nadie usa: salen de la lista */
  const sueltos = (v, n) => (v.items || []).map(i => P(i.p)).filter(p => p && p.creado && !(n.items || []).some(i => i.p === p.id) && !est().movs.some(m => m.id !== v.id && (m.ev.items || []).concat(m.ev.usa || []).some(i => i.p === p.id)));

  /* ── Quién cambió qué ── «antes: 2 baldes de frutilla»: lo que decía y ya no dice */
  function antesDecia(o, n) {
    const T = e => txts((e.items || []).filter(i => P(i.p) && i.e)), v = [], dif = (k, f) => { if (o[k] && o[k] !== n[k]) v.push(f(o[k])); }; if (T(o) !== T(n) && T(o)) v.push(T(o)); if (o.tipo === "gasto" && o.det !== n.det) v.push(o.det); dif("de", x => H(x).de); dif("a", x => H(x).a); dif("en", x => H(x).en); dif("f", x => fechaTxt(x, diaDe(A())));
    if (costoDe(o) > 0 && Math.abs(costoDe(o) - costoDe(n)) > 0.004) v.push(plata(costoDe(o))); dif("prov", x => "de " + x); dif("pago", medioTxt); dif("resp", x => "a nombre de " + x); if (diaDe(o.t) !== diaDe(n.t)) v.push(fechaTxt(diaDe(o.t), diaDe(A()))); return v.join(", ");
  }
  /* Los cambios de un registro, el más nuevo primero: [{ id, t, quien, antes, falta }]. «falta» = nadie dijo quién lo cambió */
  function cambios(ev) {
    const st = est(), r = [], todo = id => { const z = ctx.eventos().find(y => y.id === id); return z && Object.assign({}, z, (d => d && d.resp ? { resp: d.resp } : {})(st.datos.get(id))); }; let e = ev; for (let k = 0; k < 9 && e && e.corrige; k++) { const x = st.anulo[e.corrige], o = todo(e.corrige); if (!o) break; const antes = antesDecia(o, e), suma = x && /^Completado/.test(x.obs), quien = (x && x.resp) || (o.resp && !suma ? "" : e.resp) || ""; if (x && (antes || !suma || x.resp)) r.push({ id: x.id, t: x.t, quien, antes, falta: !quien }); e = o; } return r;
  }
  const cambioTxt = c => `${c.antes ? "cambiado" : "completado"}${c.quien ? " por " + c.quien : ""} a ${aLas(c.t)}${c.antes ? `; antes decía ${c.antes}` : ""}`;

  function avisosTxt(av, ev) {
    const t = [];
    av.forEach(x => { const p = x.p && P(x.p);
      if (x.tipo === "no_alcanza") t.push(`${CAP(H(x.l).en)} ${x.hay > 0.0005 ? "solo tengo " + cuanto(p, x.hay) + " de " + nom(p) : "ya no me consta que haya " + nom(p)}`);
      else if (x.tipo === "mucho") t.push(`${txts(ev.items.filter(i => i.p === x.p))} es mucho más de lo normal`);
      else if (x.tipo === "precio") t.push(`${plata(x.hoy)} es raro: la última vez ${txts(ev.items.filter(i => i.p === x.p))} costaron ${plata(x.era)}`.replace(/(la última vez 1 .*?) costaron/, "$1 costó"));
      else if (x.tipo === "repetido") t.push(`Eso mismo ya se registró a las ${horaDe(x.t)}${x.resp ? " con " + x.resp : ""}`); });
    return t;
  }

  const F = {
    /* ───────────── Movimientos ───────────── */
    registrar(a) {
      if (sonMas()) { a = Object.assign({}, porSumar.a, a.responsable ? { responsable: a.responsable } : {}); porSumar = null; }
      const st = est(), n0 = sinResp.length, tipo = TIPO[norm(a.tipo)] || null; if (!tipo) return mal("¿Qué fue: entró, salió, se dañó, se gastó o se preparó?");
      const aqui = ctx.lugar && ctx.lugar(), sitio = x => { const l = x ? buscarLugar(ctx.cfg.lugares, x) : null, p = x && !l ? persona(x) : ""; return delEquipo(p) ? { p, l: dondeEsta(p) } : { p: "", l }; }, sD = sitio(a.de), sA = sitio(a.a); let de = sD.l, para = sA.l;
      /* «mándale dos baldes a Marcela»: van a donde está ella */
      const aQuien = a.persona && delEquipo(persona(a.persona)) ? persona(a.persona) : tipo === "envio" ? sA.p : ""; if (tipo === "envio" && !para && aQuien) para = dondeEsta(aQuien); if (tipo === "envio" && !para && aQuien) return mal(`¿Dónde está ${aQuien}: ${opciones(de || aqui)}?`, { pista: "Repite la misma llamada con a = ese lugar." });
      const queLocal = x => /^(el |al |del )?(local|tienda)$/.test(norm(x || ""));
      if ((a.a && !para && queLocal(a.a)) || (a.de && !de && queLocal(a.de))) { if (aqui && L(aqui).tipo === "local") { if (a.a && !para) para = aqui; else de = aqui; } else return mal(`¿Cuál local: ${ctx.cfg.lugares.filter(l => l.tipo === "local").map(l => H(l.id).art).join(" o ")}?`); }
      if (tipo === "entrada") { para = para || (aqui && L(aqui).tipo !== "produccion" ? aqui : null) || primero("bodega"); }
      else if (tipo === "envio") { if (!de) de = aqui && aqui !== para ? aqui : null; }
      else if (tipo === "pedido") { /* «Marcela pide dos cajas», dicho en la bodega: el pedido es para donde está ella */ const pide = sA.p || persona(a.responsable || ""); if (sA.p && !a.responsable) a = Object.assign({}, a, { responsable: sA.p }); para = para || (aqui && L(aqui).tipo !== "bodega" ? aqui : null) || (delEquipo(pide) ? dondeEsta(pide) : null); if (para && de === para) de = null; }
      else { de = de || para || aqui; para = null; }
      /* se manda lo que pidieron: si no dijeron la medida, es la del pedido («me mandas una caja» … «va con Saúl»: 1 caja, no 1 vaso) */
      if (tipo === "envio") a = Object.assign({}, a, { items: (a.items || []).map(i => { if (i.medida || !(numero(i.cantidad) > 0)) return i; const r = P(i.producto) ? { id: i.producto, empate: [] } : buscarProducto(memo.idx, i.producto || ""), ids = r ? [r.id, ...r.empate].flatMap(z => [z, EN_CRUDO[z]]) : [], o = st.pedidos.filter(p => (!para || p.a === para) && (!de || p.de === de)).flatMap(p => p.items || []).find(z => ids.includes(z.p) && z.e && z.e !== "unidad" && Math.abs(z.n - numero(i.cantidad)) < 0.001); return o ? Object.assign({}, i, { medida: o.e }) : i; }) });
      const donde = tipo === "entrada" ? para : de, crudo = !!donde && L(donde).tipo === "bodega" && tipo !== "preparacion";
      const { items, dudas } = renglones(a.items, { crudo });
      if (dudas.length) { const no = dudas.filter(d => d.tipo === "no_existe").map(d => d.de); if (no.length) aMedias = { a, no, t: A() }; return mal(dudas[0].pregunta, { dudas: dudas.map(d => d.pregunta), entendido: items.length ? txts(items) : "", noExiste: no, confusos: dudas.map(d => d.de) }); }
      if (!items.length) return mal(tipo === "envio" ? "¿Qué llevo y cuánto?" : "¿Qué producto y cuánto?");
      if (tipo === "envio") {
        if (!para) { const ds = [...new Set(items.map(i => sigue(P(i.p), de || primero("bodega"))))]; if (ds.length === 1 && ds[0] && de) para = ds[0]; else return mal(`¿A dónde ${uno(items) ? "va" : "van"} ${txts(items)}: ${opciones(de)}?`); }
        if (!de) { const ds = [...new Set(items.map(i => viene(P(i.p), para)))]; if (ds.length === 1 && ds[0]) de = ds[0]; else return mal(`¿De dónde ${uno(items) ? "sale" : "salen"} ${txts(items)}?`); }
        if (de === para) return mal(`Eso ya está ${H(de).en}. ¿A dónde lo llevo?`);
      }
      if (tipo === "pedido" && para) { /* si quedó al revés (la crema se le pide a producción, no al local), se endereza con el recorrido del producto */
        const nat = (m, r) => items.every(i => viene(P(i.p), r) === m), otro = de || (aqui !== para ? aqui : null); if (otro && !a.claro && !nat(otro, para) && nat(para, otro)) { const x = para; para = otro; de = x; }
      }
      if (tipo === "pedido" && para) { /* «vasos y crema»: los vasos se piden a la bodega y la crema a producción. Son dos pedidos. */
        const aCual = i => { const v = viene(P(i.p), para); return de && !(P(i.p).prep && v) ? de : v || de || primero("bodega"); }, g = {}; items.forEach(i => { const q = aCual(i); (g[q] = g[q] || []).push(i); }); const ks = Object.keys(g).filter(k => k !== para);
        if (ks.length > 1) { a = Object.assign({}, a, { responsable: quien(a) }); const rs = ks.map(k => F.registrar(Object.assign({}, a, { de: L(k).n, a: L(para).n, items: g[k].map(i => ({ producto: i.p, cantidad: i.n, medida: i.e === "unidad" ? "" : i.e, nota: i.nota })) }))), malo = rs.find(r => !r.ok); if (malo) return malo; const u = rs[rs.length - 1]; return Object.assign({}, u, { ids: rs.map(r => r.id), decir: `Pedido hecho: ${pideTxt(para, est().pedidos.filter(p => rs.some(r => r.id === p.id)).map(p => p.resp)[0], lista(ks.map(k => `${txts(g[k])} ${H(k).a}`)))}.` }); }
        if (ks.length === 1) de = ks[0];
      }
      if (tipo === "pedido") { if (!para) return mal(`¿Para dónde es el pedido: ${opciones(primero("bodega"))}?`); if (!de) { const ds = [...new Set(items.map(i => viene(P(i.p), para)))]; de = ds.length === 1 ? ds[0] : primero("bodega"); } if (!de || de === para) return mal("¿A quién se lo pido: a la bodega o a producción?"); }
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
      if (tipo === "envio" && (ctx.cfg.directo || a.ya_llego)) { ev.directo = true; const q = a.recibe ? persona(a.recibe) : ""; if (q) ev.recibe = q; }
      /* los pedidos que este envío atiende: primero el de la persona a la que se le manda y después los más viejos, hasta donde alcance */
      let suyos2 = []; if (tipo === "envio") {
        const resta = new Map(); items.forEach(i => resta.set(i.p, r3((resta.get(i.p) || 0) + i.q))); const ps = st.pedidos.filter(p => p.de === de && p.a === para).sort((x, y) => (y.resp === aQuien) - (x.resp === aQuien) || x.t - y.t);
        suyos2 = ps.filter(p => { const da = p.queda.filter(q => resta.get(q.p) > 0.0005); da.forEach(q => resta.set(q.p, r3(resta.get(q.p) - q.q))); return da.length; }); if (suyos2.length) { ev.ref = suyos2[0].id; if (suyos2.length > 1) ev.refs = suyos2.slice(1).map(p => p.id); }
        const q = aQuien || (new Set(suyos2.map(p => p.resp)).size === 1 ? suyos2[0].resp : ""); if (q) ev.pq = q;
      }
      /* el agente repite el registro que acaba de hacer, con algo nuevo: se completa ese, no se crea otro */
      if (oral() && !a.confirmado) {
        const lleva = x => (x.items || []).map(i => i.p + ":" + r3(i.q)).sort().join(), va = st.movs.find(m => deEsta.has(m.id) && m.tipo === tipo && t - m.t < 10 * MIN && m.ev.a === ev.a && m.ev.en === ev.en && (tipo === "preparacion" || m.ev.de === ev.de) && lleva(m.ev) === lleva(ev));
        if (va) { const e = va.ev, d = {}, c = costoDe(ev); if (ev.prov && ev.prov !== e.prov) d.proveedor = ev.prov; if (c > 0 && Math.abs(c - costoDe(e)) > 0.004) d.total = c; if (ev.pago && ev.pago !== e.pago) d.pagado_con = a.pagado_con; if (ev.obs && !(e.obs || "").includes(ev.obs)) d.observacion = ev.obs; if (tipo === "preparacion" && a.sale_de && !e.de) d.sale_de = a.sale_de;
          const q = ev.resp && ev.resp !== e.resp ? ev.resp : ""; if (Object.keys(d).length) return F.corregir(Object.assign({ que: "completar", id: va.id, responsable: q || undefined }, d)); if (q && !e.resp) return F.responsable({ nombre: q, id: va.id }); }
      }
      if (tipo === "entrada" && !a.confirmado && !a.proveedor) { const tr = st.transito.find(x => x.a === para && x.queda.some(q => items.some(i => i.p === q.p))); if (tr) return mal(`Hay un envío en camino: ${resumenEnvio(tr)}. ¿Es ese el que llegó, o es una compra nueva?`, { requiere: "confirmar", pista: "Si es el envío, usa recibir. Si es una compra, repite registrar con confirmado=true." }); }
      const av = revisar(ev, st, ctx.cfg).filter(x => x.tipo !== "sin_conteo" && (tipo !== "pedido" || x.tipo === "repetido" && oral() && st.pedidos.some(p => p.id === x.ref)));
      /* el agente anotó lo mismo dos veces por la misma frase (primero con despachar y después con registrar): ya está, no es otro */
      /* la misma frase otra vez, enseguida, es el modelo que llamó dos veces. Unos minutos después puede ser otro viaje igual: se pregunta */ const doble = oral() && !a.confirmado && dichoN() && av.find(x => x.tipo === "repetido" && fraseDe.get(x.ref) === dichoN() && !(A() - x.t > 120000)); if (doble) { const m = st.movs.find(x => x.id === doble.ref), r = { ok: true, id: doble.ref, decir: `Listo: ${F.describir(m, true)}${nombre(m.ev.resp)}.` }; if (sinResp.includes(doble.ref)) { r.falta = "responsable"; r.pregunta = pregDe(m.ev) || "¿Quién es el responsable?"; } return r; }
      if (av.length && !a.confirmado) { const igual = av.find(x => x.tipo === "repetido"); aMedias = { a, no: [], t: A(), igual: igual && igual.ref }; return mal(`${lista(avisosTxt(av, ev))}. ¿Igual registro ${txts(items)}?`, { requiere: "confirmar", avisos: av }); }
      if (av.length) ev.avisos = av.map(x => x.tipo + (x.p ? ":" + x.p : ""));
      if (compra) poner({ t: t - 1, tipo: "entrada", a: de, items: compra, resp: ev.resp });
      const nuevos = aprender(items, t, ev.resp), u1 = uno(items); poner(ev, nuevos);
      const st2 = est(), r = { ok: true, id: ev.id };
      const v = { entrada: () => `Listo: ${u1 ? "entró" : "entraron"} ${txts(items)} ${H(para).a}${ev.prov ? ", de " + ev.prov : ""}${conCosto(ev)}`, envio: () => `Listo: ${txts(items)} ${H(de).de} ${H(para).a}${ev.pq && ev.pq !== ev.resp ? ", para " + ev.pq : ""}`, merma: () => `Anotado: se ${u1 ? "botó" : "botaron"} ${txts(items)} ${H(de).en}`, consumo: () => `Anotado: se ${u1 ? "gastó" : "gastaron"} ${txts(items)} ${H(de).en}`,
        venta: () => `Anotado: se ${u1 ? "vendió" : "vendieron"} ${txts(items)} ${H(de).en}`, preparacion: () => `Listo: se ${u1 ? "preparó" : "prepararon"} ${txts(items)} ${H(de).en}${ev.de ? `, ${u1 ? "traído" : "traídos"} ${H(ev.de).de}` : ""}`, pedido: () => `Pedido hecho: ${pideTxt(para, ev.resp, txts(items) + " " + H(de).a)}` };
      r.decir = v[tipo]() + (tipo === "pedido" ? "" : nombre(ev.resp)) + "." + (tipo === "envio" && ev.obs ? ` Va con la observación: ${chico(ev.obs)}.` : "") + aprendi(nuevos);
      if (items.length === 1 && ["envio", "merma", "consumo", "venta"].includes(tipo)) { const red = (p, q) => { const e = (p.e || []).map(x => x[1]).filter(x => x > 0 && x <= q + 1e-6), k = e.length ? Math.max(...e) : 0, r = k ? q - Math.floor(q / k + 1e-6) * k : q; return p.u !== "u" && r >= 3 ? r3(q - r + Math.round(r)) : q; }, v2 = items.filter(i => st2.conteos[de][i.p]).map(i => ({ p: P(i.p), h: red(P(i.p), st2.stock[de][i.p]) })), si = v2.filter(x => x.h > 0.0005), no = v2.filter(x => x.h <= 0.0005);
        if (v2.length) r.quedan = [si.length ? `${CAP(H(de).en)} ${si.length === 1 && /^1 (?!.* y )/.test(cuanto(si[0].p, si[0].h, de)) ? "queda" : "quedan"} ${lista(si.map(x => cuantoDe(x.p, x.h, de)))}.` : "", no.length ? `${si.length ? "Ya" : CAP(H(de).en) + " ya"} no ${no.length === 1 && varias([no[0].p.id]) ? "quedan" : "queda"} ${lista(no.map(x => nom(x.p))).replace(" y ", " ni ")}.` : ""].filter(Boolean).join(" "); }
      const falta2 = suyos2.map(p => st2.pedidos.find(x => x.id === p.id)).filter(Boolean); if (falta2.length) r.quedan = [r.quedan, `Del pedido${falta2[0].resp ? " de " + falta2[0].resp : ""} queda pendiente ${lista(falta2.map(p => resumenItems(p.queda)))}.`].filter(Boolean).join(" ");
      const bj = bajos(st2, ctx.cfg, de || para).filter(b => items.some(i => i.p === b.p)); if (bj.length && tipo !== "pedido" && tipo !== "entrada") r.alerta = `Ojo: ${lista(bj.map(b => conArticulo(nom(P(b.p)))))} ${varias(bj.map(b => b.p)) ? "están" : "está"} por debajo del mínimo ${H(bj[0].l).en}.`;
      if (tipo === "envio" && !ev.directo) r.nota = `Queda en camino hasta que lo confirmen ${H(para).en}.`;
      if (supuse) r.nota = supuse;
      esperaEnvia(ev); return conEnvia(pedirResp(r, n0, pregDe(ev)));
    },

    /* «mándale lo que pidió Guayllabamba», «listo, envíale eso a Marcela», «los dos baldes que piden van con la frutilla pequeña» */
    despachar(a) {
      const st = est(), aqui = ctx.lugar && ctx.lugar(), para = a.a ? buscarLugar(ctx.cfg.lugares, a.a) : null, dicen = a.persona || (a.a && !para ? a.a : ""), q = persona(dicen), suena1 = !q || delEquipo(q) || st.pedidos.some(p => p.resp === q) ? q : [cercano([dicen])].find(z => z && st.pedidos.some(p => p.resp === z)) || "", pide = suena1, de = a.de ? buscarLugar(ctx.cfg.lugares, a.de) : aqui && L(aqui).tipo !== "local" ? aqui : null;
      let cand = st.pedidos.filter(p => a.pedido ? p.id === a.pedido : (!para || p.a === para) && (!pide || p.resp === pide)); const deAca = st.pedidos.filter(p => !aqui || p.de === aqui), hay3 = deAca.length ? deAca : st.pedidos, hayMas = lista(hay3.slice(0, 3).map(p => solicita(p, aqui)));
      /* «envíale eso a Marcela», y hay un pedido que nadie firmó: era el de ella */
      if (pide && !cand.length) { const sin = st.pedidos.filter(p => !p.resp && (!para || p.a === para) && (!aqui || p.de === aqui)); if (sin.length === 1) { ponerResp([sin[0].id], pide); const k = sinResp.indexOf(sin[0].id); if (k >= 0) sinResp.splice(k, 1); cand = est().pedidos.filter(p => p.id === sin[0].id); } }
      if (pide && !cand.length) return mal(st.pedidos.length ? `${pide} no tiene pedidos pendientes. ${CAP(hayMas)}. ¿${hay3.length > 1 ? "Mando alguno de esos" : "Mando ese"}?` : `${pide} no tiene pedidos pendientes. ¿Qué le mando y cuánto?`, { pista: "Si dicen cuál, llama otra vez a despachar con la persona que lo pidió. Si es algo nuevo, usa registrar con tipo=envio." });
      const ps = cand.filter(p => !de || p.de === de), otra = dicen && !pide && ps.length && ps.every(p => p.resp) ? ps.map(p => p.id).join() : ""; if (otra && preguntoPor !== otra && new Set(ps.map(p => p.resp)).size === 1) { preguntoPor = otra; return mal(`Lo pidió ${ps[0].resp}: ${lista(ps.map(p => resumenItems(p.queda)))}, para ${H(ps[0].a).art}. ¿Se lo mando?`, { requiere: "confirmar", pista: `Si dice que sí, repite despachar con persona=${ps[0].resp} y confirmado=true.` }); } preguntoPor = ""; const quienes = v => [...new Set(v.map(p => p.resp || H(p.a).art))];
      if (!ps.length) return mal(cand.length ? `Lo que pide ${cand[0].resp || H(cand[0].a).art} se lo pidió ${H(cand[0].de).a}: ${resumenItems(cand[0].queda)}. ¿Sale ${H(cand[0].de).de}?` : `No hay pedidos pendientes${para ? " " + H(para).de : ""}. ¿Qué le mando, y cuánto?`, cand.length ? undefined : { pista: "Cuando contesten, usa registrar con tipo=envio." });
      if (new Set(ps.map(p => p.a)).size > 1) return mal(`Hay pedidos de varios lugares: ${lista(ps.map(p => solicita(p, p.de)))}. ¿Cuál despacho?`);
      if (new Set(ps.map(p => p.de)).size > 1) return mal(`${CAP(H(ps[0].a).art)} pidió ${lista(ps.map(p => `${resumenItems(p.queda)} ${H(p.de).a}`))}. ¿Cuál despacho?`);
      /* solo contaron cómo está lo que piden, sin decir que ya sale: se pregunta antes de anotar un envío que nadie hizo */
      const obs = String(a.observacion || obsPend).trim(), T = lista(ps.map(p => resumenItems(p.queda))); if (a.consulta && !a.confirmado) { obsPend = obs; return mal(`¿Le mando a ${lista(quienes(ps))} ${T} con esa observación: ${chico(obs)}?`, { requiere: "confirmar", pista: "Si dice que sí, repite despachar con confirmado=true y la misma observacion." }); }
      const conf = a.confirmado && !obsPend; obsPend = "";
      const items = ps.flatMap(p => p.queda.map(q => { const o = (p.items || []).find(i => i.p === q.p && Math.abs(i.q - q.q) < 0.001 && i.e && i.e !== "unidad"); return o ? { producto: q.p, cantidad: o.n, medida: o.e } : { producto: q.p, cantidad: q.q, medida: P(q.p).u === "u" ? "unidad" : P(q.p).u === "kg" ? "kilo" : "litro" }; }));
      return F.registrar({ tipo: "envio", de: L(ps[0].de).n, a: L(ps[0].a).n, items, persona: pide || undefined, observacion: obs || undefined, responsable: a.responsable, confirmado: conf, t: a.t });
    },

    /* ───────────── Llegadas ───────────── */
    recibir(a) {
      const st = est(), n0 = sinResp.length, aqui = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : (ctx.lugar && ctx.lugar());
      let ts = st.transito.filter(t => !aqui || t.a === aqui);
      /* ya se había recibido y ahora cuentan algo más de esa misma llegada: una novedad, o que llegó menos */
      if (oral() && !a.envio && !a.no_aceptado && !a.corrige) { const u = st.movs.filter(m => m.tipo === "recepcion" && !m.ev.auto && !m.ev.rechaza && deEsta.has(m.id) && m.envio && (!aqui || m.envio.a === aqui)).pop(), su = u && (a.items || []).length > 0 && a.items.every(i => { const r = buscarProducto(memo.idx, i.producto || ""), ids = r ? [r.id, ...r.empate].flatMap(z => [z, EN_CRUDO[z]]) : []; return (u.ev.items || []).some(q => ids.includes(q.p)); }), otroTr = su && ts.some(t => t.queda.some(q => (u.ev.items || []).some(i => i.p === q.p)));
        if (u && su && !otroTr) return F.corregir({ que: "cambiar", id: u.id, items: a.items, observacion: a.novedad, responsable: a.responsable, faltante: a.faltante }); if (u && a.novedad && !(a.items || []).length && !ts.length) return F.corregir({ que: "completar", id: u.id, observacion: a.novedad, responsable: a.responsable }); } if (a.de) { const d = buscarLugar(ctx.cfg.lugares, a.de), f = d ? ts.filter(t => t.de === d) : ts; if (f.length || !a.de_supuesto) ts = f; }
      const dicen = !a.no_aceptado && (a.items || []).filter(i => numero(i.cantidad) > 0), esDe = (t, i) => { const r = buscarProducto((est(), memo.idx), i.producto || ""), ids = P(i.producto) ? [i.producto] : r ? [r.id, ...r.empate] : []; return t.queda.some(q => ids.includes(q.p) || ids.some(z => EN_CRUDO[z] === q.p || EN_CRUDO[q.p] === z)); };
      if (ts.length && dicen && dicen.length && !ts.some(t => dicen.some(i => esDe(t, i)))) ts = []; /* nombran otra cosa: no es el envío que venía */
      if (!ts.length && aqui && dicen && dicen.length) { /* llegó algo que nadie registró al salir */
        const r0 = renglones(a.items, {}), d0 = a.de ? buscarLugar(ctx.cfg.lugares, a.de) : null, vs = [...new Set(r0.items.map(i => viene(P(i.p), aqui)))], de = d0 || (vs.length === 1 ? vs[0] : null);
        if (r0.items.length && !r0.dudas.length && de && de !== aqui) { if (!a.confirmado) return mal(`No tengo registrado ese envío. ¿Anoto ${txts(r0.items)} como enviado ${H(de).de} y recibido ${H(aqui).en}?`, { requiere: "confirmar", pista: "Si dice que sí, repite recibir con confirmado=true." }); return F.registrar({ tipo: "envio", de: L(de).n, a: L(aqui).n, items: a.items, responsable: a.envia, recibe: a.responsable, observacion: a.novedad, ya_llego: true, confirmado: true, t: a.t, hace_minutos: a.hace_minutos }); }
      }
      if (!ts.length && aqui) { const x = deAqui(aqui, (a.items || []).map(i => i.producto)); if (x) return { ok: true, decir: x }; }
      if (!ts.length) { const otros = st.transito; return mal(otros.length ? `No hay nada en camino ${aqui ? H(aqui).a : ""}. Lo que está en camino es ${lista(otros.slice(0, 3).map(t => resumenEnvio(t)))}.` : "No hay nada en camino. Si llegó de un proveedor, dime qué entró."); }
      /* «solo llegaron dos»: si no dijeron la medida, es la misma en que salió */
      const conMedida = (a.items || []).map(i => { const r = buscarProducto((est(), memo.idx), i.producto || ""), ids = r ? [r.id, ...r.empate] : [], v = ts.flatMap(t => t.items || []), q = v.find(x => ids.includes(x.p)) || v.find(x => ids.some(z => EN_CRUDO[z] === x.p || EN_CRUDO[x.p] === z)); if (!q) return i; const o = Object.assign({}, i, { producto: q.p }); if (!o.medida && q.e && q.e !== "unidad") o.medida = q.e; return o; });
      const rr = conMedida.length ? renglones(conMedida, { cero: true }) : { items: [], dudas: [] };
      if (rr.dudas.length && !a.no_aceptado) return mal(rr.dudas[0].pregunta);
      if (a.envio) ts = ts.filter(t => t.id === a.envio).concat(ts.filter(t => t.id !== a.envio)).slice(0, 1);
      if (ts.length > 1 && rr.items.length) { const trae = (t, i) => t.queda.some(q => q.p === i.p), si = rr.items.filter(i => i.q > 0), c = ts.filter(t => rr.items.some(i => trae(t, i))), c2 = c.filter(t => si.length && si.every(i => trae(t, i))), c3 = c2.filter(t => rr.items.every(i => trae(t, i))); /* «llegó el chocolate, la crema no»: es el envío que traía chocolate */ if (c3.length) ts = c3; else if (c2.length) ts = c2; else if (c.length) ts = c; }
      /* «los dos baldes»: de varios envíos es el que trae justo eso; y si entre todos suman justo eso, son todos */
      let todos = !!a.todos; if (ts.length > 1 && rr.items.length && rr.items.every(i => i.q > 0)) { const q = (t, p) => t.queda.filter(x => x.p === p).reduce((s, x) => s + x.q, 0), justo = ts.filter(t => rr.items.every(i => Math.abs(q(t, i.p) - i.q) < 0.002)); if (justo.length === 1) ts = justo; else if (!justo.length && rr.items.every(i => Math.abs(ts.reduce((s, t) => s + q(t, i.p), 0) - i.q) < 0.002)) { todos = true; rr.items.length = 0; } }
      if (ts.length > 1 && !(todos || (a.todo_bien && !rr.items.length && a.todos !== false && ts.every(t => t.de === ts[0].de)))) { if (!rr.items.length || ts.length > 1) return mal(`Hay ${ts.length} envíos en camino ${H(ts[0].a).a}: ${lista(ts.map(t => viaje(t, t.a)))}. ¿Cuál llegó, o llegaron todos?`, { envios: ts.map(t => ({ id: t.id, que: resumenEnvio(t) })) }); }
      const envia = a.envia ? persona(a.envia) : "", resp = quien(a), t0 = momento(a), hechas = [];
      for (const tr of ts) {
        const ev = { t: Math.max(t0, tr.t + 1), tipo: "recepcion", ref: tr.id, resp }, notas = rr.items.filter(i => i.nota && tr.queda.some(q => q.p === i.p)).map(i => rr.items.length > 1 ? `${nom(P(i.p))}: ${i.nota}` : i.nota), nov = String(a.novedad || "").trim() || (a.no_aceptado ? "" : notas.join(". ")); if (nov) ev.obs = CAP(nov).slice(0, 300);
        if (a.no_aceptado) { ev.rechaza = true; ev.items = []; }
        else ev.items = tr.queda.map(q => { const x = rr.items.find(i => i.p === q.p); return x ? { p: q.p, q: x.q, n: x.n, e: x.e } : Object.assign({}, q); });
        if (!a.no_aceptado) rr.items.filter(i => !tr.queda.some(q => q.p === i.p)).forEach(i => { if (ts.length === 1 && i.q > 0) ev.items.push(i); });
        if (envia && tr.resp && tr.resp !== envia) ev.entrega = envia; /* al salir lo firmó una persona y lo entrega otra: quedan las dos */
        const f = norm(a.faltante || ""); if (/vuelv|devuel|regres/.test(f)) ev.falta = "vuelve"; else if (/perd|bot|dan/.test(f)) ev.falta = "perdido"; else if (/espera|camino|luego|despues/.test(f)) ev.falta = "espera";
        if (a.corrige) ev.corrige = a.corrige; poner(ev); hechas.push({ tr, ev });
      }
      porEnvia = hechas.filter(x => !x.tr.resp).map(x => ({ ref: x.tr.id, en: x.ev.id, de: x.tr.de })); if (envia && porEnvia.length) ponerEnvia(envia);
      const { tr, ev } = hechas[0], st2 = est(), r = { ok: true, id: ev.id }, firman = [...new Set(hechas.map(x => x.tr.resp).filter(Boolean))], pregQ = porEnvia.length ? preguntaDos("envió") : (firman.length ? `Lo ${firman.length > 1 ? "enviaron" : "envió"} ${lista(firman)}. ` : "") + (a.no_aceptado ? "¿Quién no lo acepta?" : "¿Quién lo recibe?");
      if (a.no_aceptado) { r.decir = `Anotado: ${H(tr.a).art} no aceptó ${resumenItems(tr.queda)} y vuelve ${H(tr.de).a}${ev.obs ? ". Motivo: " + ev.obs : ""}.`; if (!ev.obs) r.pregunta = "¿Por qué no se acepta?"; else pedirResp(r, n0, pregQ); }
      else {
        const dif = st2.diferencias.find(d => d.id === ev.id), llego = hechas.flatMap(h => h.ev.items.filter(i => i.q > 0));
        r.decir = llego.length ? `Recibido ${H(tr.a).en}: ${resumenItems(llego)}${nombre(resp)}.` : `Anotado: no llegó nada ${H(tr.a).a}.`;
        const demas = hechas.flatMap(h => ((st2.movs.find(m => m.id === h.ev.id) || {}).demas || []).map(x => ({ x, de: h.tr.de }))); if (demas.length) { const T = lista(demas.map(d => cuantoDe(P(d.x.p), d.x.q))), u = demas.length === 1 && /^1 [a-z]/i.test(T); r.decir += ` ${CAP(T)} no ${u ? "estaba" : "estaban"} en el envío: también ${u ? "sale" : "salen"} ${H(demas[0].de).de}.`; }
        const nv = hechas.map(h => h.ev.obs).filter(Boolean)[0]; if (nv && llego.length) r.decir += ` Anoté la novedad: ${nv.replace(/\.$/, "").replace(/^[A-ZÁÉÍÓÚÑ]/, c => c.toLowerCase())}.`;
        if (dif) { r.pregunta = `${faltaN(dif.items)} ${resumenItems(dif.items)}. ¿Vuelve ${H(dif.de).a}, viene después o se perdió?`; r.falta = "faltante"; r.diferencia = dif.id; }
        else pedirResp(r, n0, pregQ);
      }
      return conEnvia(r);
    },
    /* «¿Por qué no se acepta?» … «porque está dañado» */
    motivo(a) {
      const st = est(), m = a.id ? st.movs.find(x => x.id === a.id) : st.movs.filter(x => x.tipo === "recepcion" && x.ev.rechaza && deEsta.has(x.id)).pop(); if (!m) return mal("¿De qué llegada hablas?"); const t = String(a.texto || "").trim().replace(/^(?:es que|que|porque|por qué|es porque|ah|eh|no|pues)[,.\s]+/i, "").replace(/[.\s]+$/, ""), n = m.ev.resp ? "" : quien(a);
      ctx.guardar([{ id: nuevoId(A()), t: A(), tipo: "dato", ref: m.id, obs: CAP(t).slice(0, 300), ...(n ? { resp: n } : {}), fuente: ctx.fuente || "pantalla" }]); memo = null; ctx.ultimo = m.id; if (n) { const k = sinResp.indexOf(m.id); if (k >= 0) sinResp.splice(k, 1); }
      return pedirResp({ ok: true, id: m.id, decir: `Anotado el motivo: ${chico(t)}.` }, sinResp.filter(x => x !== m.id).length, "¿Quién no lo acepta?");
    },
    resolver(a) {
      const st = est(), n0 = sinResp.length; const d = a.diferencia ? st.diferencias.find(x => x.id === a.diferencia) : st.diferencias[st.diferencias.length - 1]; if (!d) { const aqui = ctx.lugar && ctx.lugar(), v = st.transito.filter(x => !aqui || x.a === aqui || x.de === aqui); return mal(v.length ? `¿Hablas de lo que viene en camino: ${lista(v.slice(0, 3).map(x => resumenEnvio(x)))}?` : "No hay nada pendiente por resolver.", v.length ? { pista: "Si algo de eso se perdió, usa recibir con esa cantidad en 0 y faltante=perdido." } : undefined); }
      const f = norm(a.como || ""), como = /vuelv|devuel|regres/.test(f) ? "vuelve" : /llego|aparec|estaba|si lleg/.test(f) ? "llego" : /perd|bot|dan|nunca/.test(f) ? "perdido" : /espera|camino|despues|luego/.test(f) ? "espera" : null;
      if (!como) return mal(`${faltaN(d.items)} ${resumenItems(d.items)}. ¿Vuelve ${H(d.de).a}, viene después o se perdió?`);
      if (como === "espera") return conEnvia(pedirResp({ ok: true, decir: `Bien, ${faltaN(d.items) === "Falta" ? "queda pendiente" : "quedan pendientes"} ${resumenItems(d.items)}. Avísame cuando ${faltaN(d.items) === "Falta" ? "llegue" : "lleguen"}.` }, 0, "¿Quién recibió lo demás?"));
      const e = poner({ t: A(), tipo: "decision", ref: d.id, como, resp: quien(a) });
      return conEnvia(pedirResp({ ok: true, id: e.id, decir: como === "vuelve" ? `Anotado: ${resumenItems(d.items)} ${una1(d.items) ? "vuelve" : "vuelven"} ${H(d.de).a}.` : como === "llego" ? `Anotado: ${resumenItems(d.items)} sí ${una1(d.items) ? "llegó" : "llegaron"} ${H(d.a).a}.` : `Anotado como perdido: ${resumenItems(d.items)}.` }, 0, sinResp.some(id => id !== e.id) ? (porEnvia.length ? "¿Quién lo envió y quién recibió lo demás?" : "¿Quién recibió lo demás?") : undefined));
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
      items.forEach(i => { const c = st.conteos[l][i.p], h = st.stock[l][i.p]; if (c && h > 0 && i.q > h * 3 + 0.001 && i.q - h > (P(i.p).u === "u" ? 50 : 3)) raro.push([txt(i), cuanto(P(i.p), h), nom(P(i.p))]); });
      if (raro.length && !a.confirmado) return mal(`Me dices ${lista(raro.slice(0, 4).map(x => x[0]))}, y en los registros solo hay ${raro.length === 1 ? raro[0][1] : lista(raro.slice(0, 4).map(x => `${x[1]} de ${x[2]}`))}. ¿Está bien contado?`, { requiere: "confirmar" });
      /* contar los estantes uno por uno es un solo conteo: quien lo empezó responde por todo */
      const ev = { t, tipo: "conteo", en: l, items, resp: quien(a) || (conteoDe && conteoDe.l === l && A() - conteoDe.t < 5 * MIN ? conteoDe.n : "") }; if (ev.resp && !ctx.autor) conteoDe = { l, n: ev.resp, t: A() }; if (a.observacion) ev.obs = CAP(String(a.observacion).trim()).slice(0, 300); if (/sobr/.test(norm(a.clase || ""))) ev.clase = "sobrante"; if (a.verifico) ev.verifico = persona(a.verifico);
      const nuevos = aprender(items, t, ev.resp); poner(ev, nuevos); const mv = est().movs.find(m => m.id === ev.id), r = { ok: true, id: ev.id };
      r.decir = `Contado ${H(l).en}: ${lista(items.map(i => i.q > 0 ? txt(i) : "nada de " + nom(P(i.p))))}${nombre(ev.resp)}.${aprendi(nuevos)}`;
      const ds = (mv ? mv.lineas : []).filter(x => !x.primero && Math.abs(x.dif) > Math.max(0.05 * Math.abs(x.antes || 0), P(x.p).u === "u" ? 1 : 0.1)).slice(0, 4);
      if (ds.length) r.diferencias = L(l).tipo === "local" ? (v => v.length ? `Desde el conteo anterior ${v.length > 1 || !/^(1|0,\d+) /.test(v[0]) ? "se usaron" : "se usó"} ${lista(v)}.` : "")(ds.filter(d => d.dif < 0).map(d => cuantoDe(P(d.p), -d.dif, l))) : lista(ds.map(d => (d.dif < 0 ? "faltan " : "sobran ") + cuantoDe(P(d.p), Math.abs(d.dif), l))) + " frente a lo registrado.";
      if (!r.diferencias) delete r.diferencias;
      return pedirResp(r, n0, "¿Quién contó?");
    },

    /* ───────────── Preguntas ───────────── */
    consultar(a) {
      const st = est(), que = norm(a.que || "inventario").replace(/ /g, "_"), t = A(), hoy = Date.parse(diaDe(t) + "T05:00:00Z"); let l = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : null;
      const hoyF = diaDe(t), R = periodo({ periodo: a.periodo || "hoy", desde: a.desde, hasta: a.hasta }, hoyF) || { d: hoyF, h: hoyF }, media = f => Date.parse(f + "T05:00:00Z"), desde = media(R.d), hasta = Math.min(t + 1, media(R.h) + DIA), cuando = rangoTxt(R.d, R.h, hoyF);
      let ps = null; if (a.producto) { const r = buscarProducto(memo.idx, a.producto); if (!r || !r.id) return mal(`No tengo «${a.producto}» en la lista.`); ps = r.empate.length ? r.empate : [r.id]; }
      /* preguntan por algo que viene hacia aquí: se dice quién lo trae y se pregunta si ya llegó. Con el sí queda recibido, sin volver a dictarlo */
      const aqui = oral() && ctx.lugar ? ctx.lugar() : null, YA = v => v.length ? { pregunta: v.length === 1 && uno(v[0].queda) ? "¿Ya llegó?" : "¿Ya llegaron?", pista: "Si dicen que sí, usa recibir con todo_bien=true (o con lo que cuenten: faltó, vino golpeado). Si todavía no, di que te avisen cuando lleguen." } : {};
      if (/camino|transito/.test(que)) { const ts = st.transito.filter(x => (!l || x.a === l || x.de === l) && (!ps || x.queda.some(q => ps.includes(q.p)))), vi = ts.filter(x => x.a === (aqui || l)), va = ts.filter(x => !vi.includes(x));
        return Object.assign({ ok: true, decir: ts.length ? [vi.length ? `${vi.length === 1 && uno(vi[0].queda) ? "Viene" : "Vienen"} ${aqui ? "hacia aquí" : "en camino"} ${lista(vi.map(x => viaje(x, x.a)))}.` : "", va.length ? `${vi.length ? "También va" : "En camino"}${va.length === 1 && uno(va[0].queda) || !vi.length ? "" : "n"}${vi.length ? "" : ":"} ${lista(va.map(x => viaje(x)))}.` : ""].filter(Boolean).join(" ") : (aqui && ps && deAqui(aqui, ps)) || (ps ? `No hay ${nom(P(ps[0]))} en camino.` : "No hay nada en camino.") }, aqui ? YA(vi) : {}); }
      if (/pedido/.test(que)) { /* «¿qué me piden?»: solo lo que le piden a este lugar; si no, primero eso y después lo que este lugar pidió */
        const m0 = aqui && /\b(me|nos|te|le) (pid|solicit|hac)[a-z]*/.test(dichoN()), p = st.pedidos.filter(x => m0 ? x.de === aqui : (!l || x.a === l || x.de === l) && (!a.persona || x.resp === persona(a.persona))).sort((x, y) => (y.de === aqui) - (x.de === aqui)), mios = p.filter(x => x.de === aqui); return Object.assign({ ok: true, decir: p.length ? `${CAP(lista(p.map(x => `${solicita(x, x.de === aqui ? aqui : null)}, desde ${cuandoFue(x.t)}`)))}.` : m0 ? "Nadie ha pedido nada." : "No hay pedidos pendientes." }, mios.length === 1 && p.length === 1 ? { pregunta: "¿Lo despacho?", pista: "Si dice que sí, usa despachar. Si cuenta cómo va lo que manda, pásalo en observacion." } : {}); }
      if (/falta|bajo|minimo|comprar/.test(que)) { const b = bajos(st, ctx.cfg, l).slice(0, 12); return { ok: true, decir: b.length ? `Bajo el mínimo: ${lista(b.slice(0, 6).map(x => `${nom(P(x.p))} ${H(x.l).en} (${x.agotado ? "no hay" : "quedan " + cuanto(P(x.p), x.hay)})`))}${b.length > 6 ? `, y ${b.length - 6} más` : ""}.` : "Nada está bajo el mínimo.", datos: b.map(x => `${P(x.p).n} · ${L(x.l).n}: hay ${base(P(x.p), x.hay)}, mínimo ${base(P(x.p), x.min)}`) }; }
      if (/gasto|consumo|usado|uso/.test(que)) { let g = gasto(st, desde, hasta, l); if (ps) g = g.filter(x => ps.includes(x.p)); return { ok: true, decir: g.length ? `Se gastó ${cuando}: ${lista(g.slice(0, 6).map(x => cuantoDe(P(x.p), x.q, x.l) + (l ? "" : " " + H(x.l).en)))}.` : `No tengo gastos registrados ${cuando}.`, datos: g.slice(0, 40).map(x => `${P(x.p).n} · ${L(x.l).n}: ${dosMedidas(P(x.p), x.q)}`) }; }
      if (/cambi|correg|correcc|borr|anul/.test(que)) { /* quién corrigió o borró algo, y qué decía antes */
        const v = st.movs.flatMap(m => cambios(m.ev).map(c => ({ t: c.t, x: `${CAP(F.describir(m, true))}: ${cambioTxt(c)}`, l: [m.ev.de, m.ev.a, m.ev.en], p: (m.ev.items || []).map(i => i.p) }))).concat(st.borrados.map(b => ({ t: b.t, x: `Se borró «${F.describir({ ev: b.ev, tipo: b.ev.tipo }, true)}»${b.resp ? ", lo borró " + b.resp : ""} a ${aLas(b.t)}${b.motivo ? ": " + chico(b.motivo) : ""}`, l: [b.ev.de, b.ev.a, b.ev.en], p: (b.ev.items || []).map(i => i.p) }))).filter(c => c.t >= desde && c.t < hasta && (!l || c.l.includes(l)) && (!ps || c.p.some(p => ps.includes(p)))).sort((x, y) => y.t - x.t);
        return { ok: true, decir: v.length ? `${CAP(cuando)} hay ${cnt(v.length, "cambio", "cambios")}. ${v.length > 2 ? "Los últimos: " : ""}${v.slice(0, 2).map((c, k) => (v.length > 2 && !k ? chico(c.x) : c.x) + ".").join(" ")}` : `No hay cambios ${cuando}.`, datos: v.slice(0, 30).map(c => c.x) }; }
      if (/mov|histor|quien|registro/.test(que)) { let m = st.movs.filter(x => x.t >= desde && x.t < hasta && x.tipo !== "producto"); if (l) m = m.filter(x => [x.ev.de, x.ev.a, x.ev.en, x.envio && x.envio.a].includes(l)); if (ps) m = m.filter(x => (x.ev.items || (x.envio ? x.envio.items : []) || []).some(i => ps.includes(i.p))); if (a.persona) { const q = persona(a.persona); m = m.filter(x => x.ev.resp === q); } if (a.tipo) m = m.filter(x => x.tipo === (TIPO[norm(a.tipo)] || ({ llegada: "recepcion", conteo: "conteo" })[norm(a.tipo)] || norm(a.tipo)));
        const cuandoX = x => (diaDe(x.t) === diaDe(t) ? "" : "el " + fecha(x.t) + " ") + "a las " + horaDe(x.t), u = m.slice(a.todos ? -30 : -6).reverse(); return { ok: true, decir: u.length ? `${CAP(cuando)} hay ${cnt(m.length, "registro", "registros")}. ${u.slice(0, 3).map(x => `${CAP(cuandoX(x))} ${F.describir(x, true)}${(f => f ? "; " + f : "")(firmas(x))}${cambios(x.ev).slice(0, 1).map(c => "; " + cambioTxt(c)).join("")}.`).join(" ")}` : `No hay registros ${cuando}${ps ? " de " + nom(P(ps[0])) : ""}.`, datos: u.map(x => `${CAP(cuandoX(x))}: ${F.describir(x)}. ${CAP(firmas(x)) || "Nadie dijo quién fue"}${cambios(x.ev).map(c => ". " + CAP(cambioTxt(c))).join("")}`) }; }
      if (/resumen|dia|cierre/.test(que)) { const m = st.movs.filter(x => x.t >= desde && x.t < hasta && x.tipo !== "producto"), g = gasto(st, desde, hasta, l), b = bajos(st, ctx.cfg, l); const c = k => m.filter(x => x.tipo === k).length;
        const hechos = [["entrada", "entrada", "entradas"], ["envio", "envío", "envíos"], ["recepcion", "llegada", "llegadas"], ["preparacion", "preparación", "preparaciones"], ["merma", "merma", "mermas"], ["conteo", "conteo", "conteos"]].map(k => [c(k[0]), k[1], k[2]]).filter(k => k[0]).map(k => cnt(...k));
        const pend = [st.transito.length ? cnt(st.transito.length, "envío en camino", "envíos en camino") : "", st.pedidos.length ? cnt(st.pedidos.length, "pedido por despachar", "pedidos por despachar") : "", st.diferencias.length ? cnt(st.diferencias.length, "diferencia por resolver", "diferencias por resolver") : "", b.length ? cnt(b.length, "producto bajo el mínimo", "productos bajo el mínimo") : ""].filter(Boolean);
        return { ok: true, decir: `${CAP(cuando)}: ${hechos.length ? lista(hechos) : "sin registros"}. ${pend.length ? CAP(lista(pend)) : "Nada pendiente"}.${g.length ? ` Lo que más se gastó: ${lista(g.slice(0, 3).map(x => cuantoDe(P(x.p), x.q)))}.` : ""}` }; }
      if (/pendiente/.test(que)) { const x = []; st.transito.forEach(tr => x.push(`por confirmar ${resumenEnvio(tr)}`)); st.diferencias.forEach(d => x.push(`falta decidir ${resumenItems(d.items)} que no llegó ${H(d.a).a}`)); st.pedidos.forEach(p => x.push(`${p.resp ? p.resp + ", de " : ""}${H(p.a).art}${p.resp ? "," : ""} espera ${resumenItems(p.queda)}`)); const sn = st.movs.filter(m => !m.ev.resp && !m.ev.auto && !["producto", "pedido_fin"].includes(m.tipo) && t - m.t < 2 * DIA).length; if (sn) x.push(`falta decir quién hizo ${cnt(sn, "registro", "registros")}`); return { ok: true, decir: x.length ? `Pendiente: ${lista(x.slice(0, 5))}.` : "No hay nada pendiente." }; }
      /* inventario */
      if (ps) {
        const p = P(ps[0]), S = x => st.stock[x][p.id], v = (l ? [l] : ctx.cfg.lugares.map(x => x.id)).filter(x => S(x) != null), en = st.transito.filter(x => x.queda.some(q => q.p === p.id) && (!l || x.a === l)), vi = en.filter(x => x.a === aqui), va = en.filter(x => x.a !== aqui), uno1 = v2 => v2.length === 1 && uno(v2[0].queda);
        /* dicho donde lo esperan: primero lo que viene y quién lo trae */
        const antes = vi.length ? `${uno1(vi) ? "Viene" : "Vienen"} ${lista(vi.map(x => viaje(x, aqui)))}. ` : "", datos = v.map(x => `${L(x).n}: ${dosMedidas(p, S(x))}${st.conteos[x][p.id] ? ` (contado el ${fecha(st.conteos[x][p.id].t)})` : " (sin contar)"}`), R0 = (decir, mas) => Object.assign({ ok: true, decir: antes + decir, datos: mas ? datos : undefined }, YA(vi));
        if (!v.length) return R0(va.length ? `Todavía no se ha contado ${nom(p)}${l ? " " + H(l).en : ""}, pero ${uno1(va) ? "viene" : "vienen"} ${lista(va.map(x => viaje(x, l)))}.` : `Todavía no se ha contado ni movido ${nom(p)}${l ? " " + H(l).en : ""}.`);
        const rojo = v.filter(x => S(x) < -0.0005 && (!antes || x === aqui || x === l)), hay2 = v.filter(x => S(x) > 0.0005 || (l && !rojo.length)), partes = hay2.map(x => `${cuanto(p, S(x), x)} ${H(x).en}`); if (hay2.length > 1) partes[partes.length - 1] += `, en total ${cuanto(p, r3(hay2.reduce((s, x) => s + S(x), 0)))}`;
        if (rojo.length) return R0((partes.length ? `De ${nom(p)} hay ${lista(partes)}. ` : "") + `${CAP(lista(rojo.map(x => H(x).en)))} salió más ${nom(p)} de lo que se registró: hay que contar.`, true);
        const cam = va.length ? `, y ${cuanto(p, r3(va.reduce((s, x) => s + x.queda.filter(q => q.p === p.id).reduce((z, q) => z + q.q, 0), 0)))} en camino${va.length === 1 && va[0].resp ? " con " + va[0].resp : ""}` : ""; return R0((partes.length ? `De ${nom(p)} hay ${lista(partes)}` : `No queda ${nom(p)} ${l ? H(l).en : "en ningún lado"}`) + cam + ".", true);
      }
      l = l || (ctx.lugar && ctx.lugar()); const ls = l ? [l] : ctx.cfg.lugares.map(x => x.id), out = ls.map(x => { const v = Object.keys(st.stock[x]).filter(p => st.stock[x][p] > 0.0005); return { x, v }; });
      return { ok: true, decir: out.map(o => o.v.length ? `${CAP(H(o.x).en)} hay ${cnt(o.v.length, "producto", "productos")}. ${CAP(lista(o.v.slice(0, 5).map(p => cuantoDe(P(p), st.stock[o.x][p], o.x))))}${o.v.length > 5 ? ", entre otros" : ""}.` : `${CAP(H(o.x).en)} no hay nada registrado.`).join(" "), datos: out.flatMap(o => o.v.map(p => `${L(o.x).n} · ${P(p).n}: ${dosMedidas(P(p), st.stock[o.x][p])}`)) };
    },

    /* ───────────── Corregir ─────────────
       Todo cambio lleva el nombre de quien lo hace, aunque sea un momento después de anotar (pedido del dueño, 24-dic-2026). Si el registro todavía no tiene
       responsable, una sola pregunta vale por los dos. Agregar un dato que faltaba («costaron 45») mientras se está contando es parte del mismo registro. */
    corregir(a) {
      /* ya se sabe cuál es, aunque no sea lo último */ const elegida = a.elegida && a.id ? a.id : null, /* dijo cuál, o solo se va a cambiar: no hace falta confirmarlo. Para borrar algo de otra conversación, sí */ cierta = !!elegida && (a.elegida === 2 || !/anul|borr|elimin|deshac|quit/.test(norm(a.que || "")) && !a.anular); if (elegida) a = Object.assign({}, a, { id: undefined, elegida: undefined });
      if (!elegida && sonMas()) return F.registrar(a);
      /* «¿Se pagó con la caja, por transferencia o queda por pagar?» … «con la caja», y el agente lo pasa como un cambio: es el gasto que estaba a medias */
      if (gastoSin && A() - gastoSin.t < 3 * MIN && a.pagado_con && !a.id && !(a.items || []).length) { const g = gastoSin; gastoSin = null; return F.gasto(Object.assign({}, g.a, { pagado_con: a.pagado_con, responsable: a.responsable || g.a.responsable })); }
      /* «agrega 10 latas de atún» … «no, eran de durazno»: no se había guardado nada. Se anota aquello, con el producto correcto */
      const p0 = elegida ? null : sinGuardar(a); if (p0 && p0.id) a = Object.assign({}, a, { id: p0.id }); else if (p0) return F.registrar(p0);
      const a0 = a; if (a.items) a = Object.assign({}, a, { items: a.items.filter(i => { est(); const r = buscarProducto(memo.idx, i.producto || ""); return !(numero(i.cantidad) === 0 && !P(i.producto) && !(r && r.id)); }) });
      const st = est(), sirve = m => !["producto", "decision"].includes(m.tipo) && !m.ev.auto; let m = a.id || elegida ? st.movs.find(x => x.id === (a.id || elegida)) : null;
      if (!m && ctx.ultimo) m = st.movs.find(x => x.id === ctx.ultimo && sirve(x));
      if (!m) { const c = st.movs.filter(x => sirve(x) && A() - x.t < 12 * 3600000); m = c.sort((x, y) => (x.ev.creado || x.t) - (y.ev.creado || y.t))[c.length - 1]; }
      const ultima = elegida ? null : m, fue = a.fecha ? periodo({ periodo: a.fecha, desde: a.fecha }, diaDe(A())) : null, dato = !!(a.proveedor || a.pagado_con || a.sale_de || numero(a.total) > 0 || fue); if (!m) return mal("No encuentro un registro reciente para corregir. ¿De qué producto era?");
      /* «Eran dos cajas de leche» al empezar, y lo último registrado fue frutilla: no se habla de eso. Puede ser «llegaron», que con el ruido se oyó a medias */
      const pid = (a.items || []).map(i => buscarProducto(memo.idx, i.producto || "")).filter(r => r && r.id).flatMap(r => [r.id, EN_CRUDO[r.id]]).filter(Boolean), tiene = x => (x.ev.items || []).some(i => pid.includes(i.p));
      /* «borra lo de las servilletas»: el registro que las tiene, no lo último que se anotó. Si ahí había más cosas, solo se quitan ellas */
      if (oral() && !a.id && (a.anular || /anul|borr|elimin|deshac|quit/.test(norm(a.que || "")))) {
        const ya = a.confirmado && porBorrar && A() - porBorrar.t < 3 * MIN && st.movs.find(x => x.id === porBorrar.id), N = ya && porBorrar.parte || [...new Set(pid.length ? pid : nombrados().flatMap(p => [p, EN_CRUDO[p]]).filter(Boolean))], con2 = x => (x.ev.items || []).some(i => N.includes(i.p));
        /* un «sí» solo vale para lo que se preguntó: sin pregunta antes, no hay nada confirmado */
        if (a.confirmado && !ya) a = Object.assign({}, a, { confirmado: false });
        /* por voz se borra lo de esta conversación o lo de este lugar; lo de otro lugar, solo si lo nombran */
        const aqui = ctx.lugar ? ctx.lugar() : null, lug = x => [x.ev.en, x.ev.de, x.ev.a, x.envio && x.envio.de, x.envio && x.envio.a].filter(Boolean), dichoL = l => { const x = L(l), t = " " + dichoN() + " "; return !!x && [x.n, ...(x.sin || [])].some(f => { const w = norm(f).replace(/^(la|el|los|las) /, ""); return w.length > 2 && t.includes(" " + w + " "); }); };
        const mio = x => !aqui || !lug(x).length || deEsta.has(x.id) || lug(x).some(l => l === aqui || dichoL(l)), deAqui = () => st.movs.filter(x => sirve(x) && A() - x.t < 12 * 3600000 && mio(x)).sort((x, y) => (x.ev.creado || x.t) - (y.ev.creado || y.t));
        if (!ya && !mio(m)) { m = deAqui().pop(); if (!m) return mal("No encuentro nada reciente de aquí para borrar. ¿Qué quieres borrar?"); }
        if (ya) m = ya; else if (N.length && !con2(m)) { const otro = deAqui().filter(con2).pop(); if (!otro) { porBorrar = { id: m.id, t: A() }; return mal(`No encuentro nada reciente de ${lista([...new Set(N.filter(p => !Object.values(EN_CRUDO).includes(p) || N.length === 1).map(p => nom(P(p))))].slice(0, 2))}. Lo último fue: ${F.describir(m, true)}. ¿Borro eso?`, { requiere: "confirmar", pista: "Si dice que sí, repite corregir con que=anular y confirmado=true." }); } m = otro; }
        /* ya se borró algo hace un momento y vuelven a decir «bórralo»: lo que sigue es otra cosa, de antes. Se pregunta */
        const antesD = ctx.eventos().filter(x => A() - (x.creado || x.t) < 3 * MIN && x.tipo !== "dato").sort((x, y) => (x.creado || x.t) - (y.creado || y.t)).pop(); if (!ya && !N.length && antesD && antesD.tipo === "anula" && !ctx.eventos().some(x => x.corrige === antesD.ref)) { porBorrar = { id: m.id, t: A(), parte: null }; return mal(`¿Borro también esto: ${F.describir(m, true)}?`, { requiere: "confirmar", pista: "Si dice que sí, repite corregir con que=anular y confirmado=true." }); }
        const parte = ya ? !!porBorrar.parte : N.length > 0 && con2(m) && m.ev.items.some(i => !N.includes(i.p)) && !/\b(todo|envio|registro|pedido|movimiento|entrada|compra)\b/.test(dichoN()), suyos1 = parte ? m.ev.items.filter(i => N.includes(i.p)) : [];
        if (parte) a = Object.assign({}, a, { que: "cambiar", anular: undefined, items: suyos1.map(i => ({ producto: i.p, cantidad: 0 })), quita: true });
        /* nadie dijo «borra», «quita» ni «me equivoqué»: antes de borrar se pregunta, y solo por lo que se acaba de anotar aquí. Lo de otro momento no se ofrece borrar */
        if (!a.confirmado && dichoN() && !QUITAR.test(dichoN()) && a.pedido !== true) {
          if (!deEsta.has(m.id) && !(m.id === ctx.ultimo && A() - (m.ev.creado || m.t) < 3 * MIN)) { porBorrar = null; return mal("No te entendí bien. ¿Qué anoto?", { requiere: "aclarar", pista: "Nadie pidió borrar nada. Cuando digan qué pasó, usa registrar, contar o recibir." }); }
          porBorrar = { id: m.id, t: A(), parte: parte ? N : null }; return mal(parte ? `¿Quito ${lista([...new Set(suyos1.map(i => nom(P(i.p))))])} de esto: ${F.describir(m, true)}?` : `¿Borro esto: ${F.describir(m, true)}?`, { requiere: "confirmar", pista: "Si dice que sí, repite corregir con que=anular y confirmado=true." });
        }
        porBorrar = { id: m.id, t: A(), parte: parte ? N : null };
      }
      /* lo de esta conversación, o lo último de este equipo si fue hace un momento */
      const suyo = cierta || deEsta.has(m.id) || (m.id === ctx.ultimo && (!oral() || (A() - (m.ev.creado || m.t) < 3 * MIN && (!pid.length || tiene(m)))));
      /* «no eran de atún, eran de durazno», y lo último fue otra cosa sin atún: no habla de ese registro */
      const cero = (a0.items || []).filter(i => numero(i.cantidad) === 0).map(i => buscarProducto(memo.idx, i.producto || "")), ajena = oral() && !a.confirmado && cero.length > 0 && !tiene(m) && !cero.some(r => r && r.id && (m.ev.items || []).some(i => [r.id, EN_CRUDO[r.id]].includes(i.p)));
      /* «no, eran doce», y el agente pone un producto que no está en ese registro ni se nombró: habla de otra cosa */
      const con = new Set(dichoN().split(" ").map(singular)), nombro = () => memo.idx.some(r => pid.includes(r.id) && r.t.every(w => con.has(w))), otraCosa = oral() && !!dichoN() && !a.confirmado && !cero.length && (m.ev.items || []).length === 1 && pid.length > 0 && !tiene(m) && !nombro() && !(a.items || []).some(i => (m.ev.items || []).some(z => [z.n, z.q].includes(numero(i.cantidad))));
      if (!a.id && (ajena || otraCosa || !suyo && pid.length && !tiene(m))) { const otro = st.movs.filter(x => sirve(x) && A() - x.t < 12 * 3600000 && tiene(x)).pop(); if (a.confirmado && otro) m = otro; else { const T = renglones(a.items, { cero: true }).items, t1 = uno(T); if (T.length && T.every(i => !(i.q > 0))) return mal(`Lo último fue: ${F.describir(m, true)}. Ahí no hay ${lista([...new Set(T.map(i => nom(P(i.p))))])}. ¿Qué corrijo?`, { requiere: "aclarar", pista: "Cuando lo digan, usa corregir con el producto y la cantidad correctos." }); return mal(`¿${T.length ? CAP(txts(T)) + ": " : ""}${t1 ? "llegó, salió o se dañó" : "llegaron, salieron o se dañaron"}?${otro ? ` ¿O corrijo lo de las ${horaDe(otro.t)}?` : ""}`, { requiere: "aclarar", pista: "Cuando digan qué pasó, usa registrar con esos productos. Solo si dicen que es una corrección, repite corregir con confirmado=true." }); } }
      /* si no lo registró este equipo hace un momento, se confirma cuál es: nadie anula por error lo de otro lugar */
      if (!a.id && !suyo && !a.confirmado) return mal(`Lo último registrado es de las ${horaDe(m.t)}: ${F.describir(m, true)}. ¿Es ese?`.replace(/^Lo último registrado/, m === ultima ? "$&" : "Eso"), { requiere: "confirmar", pista: "Si dice que sí, repite corregir con confirmado=true." });
      /* «se dañaron dos huevos», después de «se dañó un huevo» y sin decir «no» ni «eran»: pueden ser otros. Se pregunta */
      if (oral() && !a.id && !a.confirmado && tiene(m) && !(a.que && /anul|complet/.test(norm(a.que))) && PASO.test(dichoN()) && !SECORRIGE.test(dichoN())) { const T = renglones(a.items, { cero: true }).items; if (T.length) { porSumar = { t: A(), a: { tipo: m.ev.tipo, de: (L(m.ev.de) || {}).n, a: (L(m.ev.a) || {}).n, motivo: m.ev.motivo, items: a.items.filter(i => numero(i.cantidad) !== 0) } }; return mal(`¿${txts(T)} más, o corrijo lo de antes: ${txts((m.ev.items || []).filter(i => T.some(z => z.p === i.p)))}?`, { requiere: "aclarar", pista: "Si son más, usa registrar con esos productos. Si es una corrección, repite corregir con confirmado=true." }); } }
      const v = m.ev, n0 = sinResp.filter(x => x !== v.id).length, hijos = st.movs.filter(x => x.ev.ref === v.id && x.tipo === "recepcion" && !x.ev.auto), borra = /anul|borr|elimin|deshac|quit/.test(norm(a.que || "")) || a.anular;
      /* «eran tres, soy Luis»: Luis hace el cambio; «los llevó Luis»: es el responsable correcto del registro. En la pantalla se escribe aparte */
      const enEsta = deEsta.has(v.id), firmo = SOY.test(dichoN()) || ctx.fuente === "pantalla", cambia = firma(a.quien) || (firmo ? firma(a.responsable) : "") || presentado() || (ctx.autor ? ctx.autor() : "") || "";
      if (borra) {
        if (hijos.length && !a.confirmado) return mal(`Ese envío ya lo recibieron ${H(v.a).en}. ¿Anulo también la llegada?`, { requiere: "confirmar" });
        const x = cambia || firma(a.responsable); hijos.forEach(h => anular(h.id, x, "Borrado junto con su envío", true)); const e = anular(v.id, x, a.motivo && !/^(borr|elimin|anul|quit|deshac|correg|error$)/.test(norm(a.motivo)) ? CAP(a.motivo) : undefined); ctx.ultimo = null; return pedirResp({ ok: true, id: e.id, decir: `Anulado: ${F.describir(m, true)}.` }, n0, "¿Quién lo anula?");
      }
      if (a.responsable && !(a.items && a.items.length) && !a.de && !a.a && !dato && !a.observacion) return F.responsable({ nombre: a.responsable, id: v.id });
      const n = JSON.parse(JSON.stringify(v)); ["id", "n", "eq", "creado", "avisos", "msj"].forEach(k => delete n[k]);
      if (v.tipo === "recepcion") {
        /* «ah, y la frutilla está pequeña», cuando ya se había recibido: se suma a esa llegada y las otras áreas se enteran */
        if (v.rechaza && (a.observacion || a.motivo) && !(a.items || []).length) return F.motivo({ id: v.id, texto: a.observacion || a.motivo, responsable: a.responsable });
        if (a.observacion && !(a.items || []).length) { ctx.guardar([{ id: nuevoId(A()), t: A(), tipo: "dato", ref: v.id, obs: CAP(String(a.observacion).trim()).slice(0, 300), fuente: ctx.fuente || "pantalla" }]); memo = null; ctx.ultimo = v.id; return pedirResp({ ok: true, id: v.id, decir: `Anoté la novedad: ${chico(a.observacion)}.` }, n0, porEnvia.length ? preguntaDos("envió") : "¿Quién lo recibe?"); }
        /* «no, solo llegaron dos»: se vuelve a recibir ese envío con lo que de verdad llegó */
        const e = ctx.eventos().find(x => x.id === v.ref); if (e && (a.items || []).length) {
          const prueba = renglones(a.items.map(i => { const r = buscarProducto(memo.idx, i.producto || ""), q = r && (e.items || []).find(z => [r.id, EN_CRUDO[r.id]].includes(z.p)); return !i.medida && q && q.e && q.e !== "unidad" ? Object.assign({}, i, { medida: q.e }) : i; }), { cero: true }); if (prueba.dudas.length) return mal(prueba.dudas[0].pregunta);
          /* las mismas cantidades, y cómo vino: es una novedad, no otra cuenta */
          const rec = v.items || e.items || []; if (prueba.items.every(i => rec.some(z => z.p === i.p && Math.abs(z.q - i.q) < 0.002))) { const ob = [a.observacion, ...a.items.map(i => comoVino(i))].filter(Boolean).join(". "); return ob ? F.corregir({ que: "completar", id: v.id, observacion: ob, responsable: a.responsable }) : { ok: true, id: v.id, decir: `Así está anotado: ${F.describir(m, true)}.` }; }
          const suelta = sinResp.indexOf(v.id); if (suelta >= 0) sinResp.splice(suelta, 1); ctx.eventos().filter(x => x.tipo === "decision" && x.ref === v.id).forEach(x => anular(x.id, cambia, "Corregido", true)); anular(v.id, cambia, "Corregido", suelta >= 0 || !!cambia); memo = null;
          return F.recibir({ envio: v.ref, lugar: L(e.a).n, items: a.items, novedad: [v.obs, a.observacion].filter(Boolean).join(". ") || undefined, responsable: v.resp || (firmo ? a.responsable : undefined), faltante: a.faltante, corrige: v.id, confirmado: true });
        }
        return mal("Para corregir una llegada, dime cuánto llegó de cada cosa.");
      }
      const lugares = {}; if (a.de) lugares.de = buscarLugar(ctx.cfg.lugares, a.de); if (a.a) lugares.a = buscarLugar(ctx.cfg.lugares, a.a);
      if (lugares.de) { if (n.en) n.en = lugares.de; else if (n.de) n.de = lugares.de; } if (lugares.a) { if (n.a) n.a = lugares.a; else if (n.en) n.en = lugares.a; }
      if (n.de && n.de === n.a) return mal(`Eso ya está ${H(n.de).en}. ¿A dónde ${uno(n.items) ? "iba" : "iban"}?`);
      if (a.items && a.items.length && n.items) {
        const cs = a.items.map(i => { const c = Object.assign({}, i), solo = n.items.length === 1 ? n.items[0] : null; if (!c.producto && solo) c.producto = solo.p; const r = buscarProducto(memo.idx, c.producto || ""), o = r && n.items.find(x => x.p === r.id) || solo; /* «no era atún, era durazno»: si no repiten cuánto, es lo mismo que decía */ if (numero(c.cantidad) == null && o) { c.cantidad = o.n; c.medida = c.medida || o.e; } if (!c.medida && o && o.e && o.e !== "unidad") c.medida = o.e; return c; });
        const rr = renglones(cs, { cero: true, crudo: n.tipo !== "preparacion" && (L(n.tipo === "entrada" ? n.a : n.de || n.en) || {}).tipo === "bodega" }); if (rr.dudas.length) return mal(rr.dudas[0].pregunta);
        /* un producto que ese registro no tenía y que nadie dijo que falta agregar: puede ser otra cosa */
        const ajeno = oral() && !a.id && !a.agregar && !a.confirmado && !SUMA.test(dichoN()) ? rr.items.find(i => i.q > 0 && !n.items.some(x => x.p === i.p) && cambiado(n.items, rr.items, i) < 0) : null; if (ajeno) return mal(`En ese registro no hay ${nom(P(ajeno.p))}: ${F.describir(m, true)}. ¿${CAP(txt(ajeno))} se agrega ahí, o es otra cosa?`, { requiere: "aclarar", pista: "Si se agrega ahí, repite corregir con agregar=true. Si es otra cosa, usa registrar." });
        rr.items.forEach(i => { if (i.costo) return; const k = n.items.find(x => x.p === i.p) || (n.items.length === 1 ? n.items[0] : null); if (k && k.costo && i.q > 0) i.costo = k.costo; }); /* se equivocaron en cuántos eran o en qué era, no en lo que se pagó */
        const conO = i => { delete i.trae; if (n.tipo === "preparacion" && !(ctx.cfg.preps || {})[i.p] && !P(i.p).prep) { const k = n.items.find(x => x.p === i.p); i.o = (k ? k.o : n.items.length === 1 ? n.items[0].o : undefined) || "hay"; } return i; };
        /* «no, de crema no hay nada»: en un conteo, cero es lo que se contó y queda en cero; solo se saca de la lista si piden quitarlo o si era otro producto */
        const cero0 = n.tipo === "conteo" && !a.quita && !(oral() && QUITA.test(dichoN())) && (!!a.reemplaza || !rr.items.some(i => i.q > 0 && !n.items.some(x => x.p === i.p))), queda = i => i.q > 0 || cero0;
        if (a.reemplaza) n.items = rr.items.filter(queda).map(i => { const k = n.items.find(x => x.p === i.p); if (k && k.nota && !i.nota) i.nota = k.nota; return conO(i); });
        else rr.items.forEach(i => { conO(i); const k = n.items.findIndex(x => x.p === i.p), otro = k < 0 && i.q > 0 && !a.agregar ? cambiado(n.items, rr.items, i) : -1; const era = n.items[k >= 0 ? k : otro]; if (era && era.nota && !i.nota && i.q > 0) i.nota = era.nota; /* cambia cuántos, no cómo iban */ if (k >= 0) { if (queda(i)) n.items[k] = i; else n.items.splice(k, 1); } else if (otro >= 0) n.items[otro] = i; else if (queda(i)) n.items.push(i); });
        if (n.tipo === "preparacion") { n.usa = []; n.items.forEach(i => { const r = (ctx.cfg.preps || {})[i.p]; if (r) Object.keys(r.usa).forEach(k => n.usa.push({ p: k, q: r3(r.usa[k] * i.q / r.sale) })); }); }
      } else if (!lugares.de && !lugares.a && !a.observacion && !dato) return mal(`¿Qué corrijo de «${F.describir(m, true)}»?`);
      /* «eso fue ayer»: un gasto o un cierre cambia de fecha; un movimiento, a la misma hora de ese día */
      if (fue) { if (["gasto", "cierre"].includes(n.tipo)) n.f = fue.d; else n.t = Math.min(A(), Date.parse(fue.d + "T05:00:00Z") + v.t - Date.parse(diaDe(v.t) + "T05:00:00Z")); }
      const mas = a.proveedor || a.pagado_con || a.sale_de || numero(a.total) > 0 ? completar(n, a, st) : {}; if (mas.pregunta) return mal(mas.pregunta); if (mas.nada && !(a.items && a.items.length) && !lugares.de && !lugares.a) return pedirResp({ ok: true, id: v.id, decir: mas.nada }, sinResp.length && sinResp.includes(v.id) ? n0 : sinResp.length);
      const suma = !(a.items && a.items.length) && !lugares.de && !lugares.a && !fue, juntos = enEsta && !v.resp, falta = !cambia && !juntos && !(suma && enEsta), rot = suma && enEsta ? "Completado" : "Corregido";
      if (a.responsable && (!firmo || !n.resp || a.quien)) n.resp = firma(a.responsable) || n.resp; if (juntos && !n.resp && cambia) n.resp = cambia; if (a.observacion) n.obs = CAP(a.observacion); n.corrige = v.id;
      if (n.items && !n.items.length) return F.corregir({ que: "anular", id: v.id, quien: a.quien, responsable: a.responsable, confirmado: true });
      /* si ya habían confirmado que llegó completo, la llegada se corrige junto con el envío: no vuelve a quedar en camino */
      if (a.reemplaza && !antesDecia(v, n) && (v.obs || "") === (n.obs || "") && (v.prov || "") === (n.prov || "") && (v.resp || "") === (n.resp || "")) return mal("No cambió nada: está igual que antes.");
      if (oral() && !a.reemplaza && (a.items || []).length && !dato && !lugares.de && !lugares.a && !fue && !antesDecia(v, n) && mismas(v.items, n.items) && (v.obs || "") === (n.obs || "") && (v.resp || "") === (n.resp || "")) return pedirResp({ ok: true, id: v.id, decir: `Así está anotado: ${F.describir(m, true)}${nombre(v.resp)}.` }, sinResp.length && sinResp.includes(v.id) ? n0 : sinResp.length);
      const llego = hijos.length === 1 && n.tipo === "envio" && !hijos[0].ev.rechaza && mismas(hijos[0].ev.items, v.items) ? hijos[0].ev : null;
      hijos.forEach(h => anular(h.id, cambia, rot + " junto con su envío", true)); anular(v.id, cambia, rot, !falta); sueltos(v, n).forEach(p => poner({ t: A(), tipo: "producto", prod: { id: p.id, act: false } }, null, true)); poner(n, null, !enEsta);
      if (llego) { const h = JSON.parse(JSON.stringify(llego)); ["id", "n", "eq", "creado"].forEach(k => delete h[k]); poner(Object.assign(h, { ref: n.id, corrige: llego.id, items: n.items.map(i => ({ p: i.p, q: i.q, n: i.n, e: i.e })) }), null, true); ctx.ultimo = n.id; }
      return pedirResp({ ok: true, id: n.id, decir: `${dato && !(a.items && a.items.length) ? "Anotado" : "Corregido"}: ${F.describir({ ev: n, tipo: n.tipo }, true)}${dato ? conCosto(n) : ""}${fue && !["gasto", "cierre"].includes(n.tipo) ? ", " + fechaTxt(fue.d, diaDe(A())) : ""}${nombre(n.resp)}.` }, n0, falta ? "¿Quién hace el cambio?" : (n.resp || esperaEnvia(n), pregDe(n)));
    },
    responsable(a) {
      /* «despáchale a Rosa, lo envía Luis»: lo que sale lo firma quien lo envía; Rosa es para quien va */
      if (a.envia && a.nombre && !a.id && !porEnvia.length) { const p = sinResp.map(id => est().movs.find(m => m.id === id)).filter(Boolean); if (p.length && p.every(m => m.tipo === "envio")) a = Object.assign({}, a, { nombre: a.envia, envia: "" }); }
      /* en una entrega pueden contestar los dos nombres juntos: primero queda quién lo envió */
      const dos = porEnvia.length || a.envia ? repartir(a) : null; if (dos) a = Object.assign({}, a, { nombre: dos.nombre, envia: dos.envia });
      if (dos && dos.envia) {
        const e0 = norm(dos.envia); if (NADIE.test(e0)) porEnvia = []; else {
          const q = elMismo(e0) ? ultimoResp : persona(dos.envia), compra = porEnvia.length ? porEnvia[0].compra : a.id && clase(String(a.id).split(",")[0]) === "entrada", interno = !compra; if (interno && !conocida(q)) { ponNuevo(q); const c = cercano([q, dichoN()], raro(q)); return mal(`No te entendí quién lo envió.${c ? ` ¿Fue ${c}?` : " ¿Cómo se llama?"}`, { pista: "Llama otra vez a responsable, con ese nombre en envia." }); }
          const hechos = q ? ponerEnvia(q, a.id ? String(a.id).split(",") : undefined) : 0, dq = `Anotado: lo ${compra ? "entregó" : "envió"} ${q}.`; if (!dos.nombre) return !a.id && sinResp.length ? pedirResp({ ok: true, id: sinResp[sinResp.length - 1], decir: dq }, 0, "¿Y quién lo recibe?") : { ok: true, id: hechos ? a.id || ctx.ultimo || undefined : undefined, decir: dq };
          a.firma = q;
        }
        if (!a.nombre) return { ok: true, decir: "Queda sin ese nombre." };
      }
      const dice = norm(a.nombre || a.responsable || ""); if (NADIE.test(dice) && !sinResp.length && porEnvia.length) { porEnvia = []; return { ok: true, decir: "Queda sin ese nombre." }; }
      const n = elMismo(dice) ? ultimoResp : persona(a.nombre || a.responsable || "");
      if (NADIE.test(dice) && sinResp.length) { sinResp.length = 0; porEnvia = []; return { ok: true, decir: "Queda sin responsable. Se puede completar en la pantalla, en «Por atender»." }; }
      if (!n) return mal(/^yo\b/.test(dice) ? "¿Cómo te llamas?" : "¿Cómo se llama el responsable?");
      if (!conocida(n)) { ponNuevo(NO_ES.test(norm(n)) ? "" : n); return mal(dudaNombre(n), { propone: propuesta(n), pista: "Llama otra vez a responsable con el nombre que confirmen." }); }
      let ids = a.id ? String(a.id).split(",") : suyos();
      /* «no, era Luis»: cambia el nombre de lo que se acaba de registrar */
      if (!ids.length && ctx.ultimo && (a.cambiar || (deEsta.has(ctx.ultimo) && /\b(no|era|eran|fue|perdon|digo|cambia|corrige)\b/.test(dichoN())))) ids = [ctx.ultimo];
      if (n !== nombreNuevo) nombreNuevo = "";
      if (ponerResp(ids, n, a.observacion)) { ids.forEach(id => { const k = sinResp.indexOf(id); if (k >= 0) sinResp.splice(k, 1); }); const r = { ok: true, id: ids[0], decir: a.firma ? `Anotado: ${porQuien(ids[0], a.firma, n)}.` : `Anotado, ${n}.` }; if (a.id) return r; if (sinResp.length && !sinResp.every(id => porEnvia.some(x => x.ref === id))) { r.falta = "responsable"; r.pregunta = anterior(); return r; } return conEnvia(r); }
      if (n === ultimoResp && A() - tResp < (oral() && !SOY.test(dichoN()) ? 20000 : 6000)) return { ok: true, decir: `Anotado, ${n}.` }; /* el agente lo mandó dos veces */
      if (oral() && !SOY.test(dichoN())) return { ok: true, decir: `Hola, ${n}. Cuéntame.` }; /* un nombre suelto, sin nada pendiente, no firma lo que venga después */
      apartado = n; tAparte = A(); return { ok: true, decir: `Hola, ${n}. Cuéntame.` }; /* se presentó antes de contar: vale para lo que diga ahora, no para después */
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
      const pago = medioDe(a.pagado_con); gastoSin = null; if (!pago) { gastoSin = { a, t }; return mal("¿Se pagó con la caja, por transferencia o queda por pagar?", { pista: "Cuando contesten, repite gasto con el mismo detalle y total, y pagado_con." }); }
      const f = a.fecha ? (periodo({ periodo: a.fecha, desde: a.fecha }, hoy) || {}).d || hoy : hoy, dela = c => c === "OTROS GASTOS" && (a.del_dia || /^dias? (de|trabajad)/.test(norm(det)) || (a.proveedor && (ctx.cfg.personas || []).some(z => z.n === persona(a.proveedor)))) ? "COLABORADORES" : c, cat = a.categoria && norm(a.categoria) !== "no se" ? String(a.categoria).toUpperCase() : dela(categoriaDe(det, p)), l = a.lugar ? buscarLugar(ctx.cfg.lugares, a.lugar) : ctx.lugar && ctx.lugar();
      const igual = est().movs.find(m => m.tipo === "gasto" && t - m.t < 10 * MIN && norm(m.ev.det) === norm(det) && m.ev.total === r2(total)); if (igual && !a.confirmado) return mal(`Ese gasto ya se anotó a las ${horaDe(igual.t)}. ¿Es otro?`, { requiere: "confirmar", pista: "Si es otro, repite gasto con confirmado=true." });
      const ev = { t, tipo: "gasto", f, cat, det, total: r2(total), pago, en: l || undefined, resp: quien(a) }; if (a.proveedor) ev.prov = CAP(String(a.proveedor).trim()).slice(0, 80); if (numero(a.cantidad) > 0) { ev.cant = numero(a.cantidad); if (a.medida) ev.um = String(a.medida).slice(0, 20); } if (p) ev.p = p.id; if (a.compra) ev.compra = a.compra; if (a.observacion) ev.obs = CAP(String(a.observacion).trim()).slice(0, 300); /* el dinero lo llevan los dueños: lo que cuenta el equipo queda como un recado para que lo aprueben */ const rec = soloBodega(); if (rec) ev.rev = 1;
      poner(ev); return pedirResp({ ok: true, id: ev.id, decir: `${rec ? "Se lo dejo dicho a contabilidad" : "Anotado"}: ${plata(ev.total)} ${/^d[ií]as? /i.test(det) ? "por " + (/^d[ií]as /i.test(det) ? "los " : "el ") : "de "}${chico(det)}${f !== hoy ? ", " + fechaTxt(f, hoy) : ""}, ${pago === "PENDIENTE" ? "queda por pagar" : medioTxt(pago)}${nombre(ev.resp)}.` }, n0, pago === "PENDIENTE" ? "¿Quién lo anota?" : "¿Quién pagó?");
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
      const rec = soloBodega(); if (rec) ev.rev = 1; if (!rec && Math.abs(c.dif) > Math.max(5, venta * 0.02) && !a.confirmado) return mal(`Me ${c.dif > 0 ? "sobran" : "faltan"} ${plata(Math.abs(c.dif))}: vendido ${plata(venta)}, en caja ${plata(contado)} con ${plata(fondo)} de fondo, transferencias ${plata(transf)}${gastos ? ` y gastos ${plata(gastos)}` : ""}. ¿Está bien contado?`, { requiere: "confirmar", pista: "Si dice que sí, repite cierre_caja igual con confirmado=true. Si corrige un dato, repite con ese dato." });
      if (mismo) anular(mismo.id, ev.resp, "Se volvió a cerrar", true); if (conCaja.length) { ctx.guardar(conCaja.map(m => ({ id: nuevoId(t), t, tipo: "dato", ref: m.id, pago: "CAJA DEL DÍA", caja: l, obs: "Se pagó con la caja", fuente: ctx.fuente || "pantalla" }))); memo = null; } poner(ev);
      if (rec) return pedirResp({ ok: true, id: ev.id, decir: `Le dejo el cierre ${H(l).de}${f !== hoy ? ", " + fechaTxt(f, hoy) + "," : ""} a contabilidad: vendido ${plata(venta)}, ${plata(contado)} en la caja y ${plata(transf)} en transferencias${nombre(ev.resp)}.` }, n0, "¿Quién cerró la caja?");
      return pedirResp({ ok: true, id: ev.id, decir: `Cierre ${H(l).de}${f !== hoy ? ", " + fechaTxt(f, hoy) : ""}: vendido ${plata(venta)}, cobrado ${plata(c.cobrado)}. ${c.estado === "CUADRA" ? "Cuadra" : c.dif > 0 ? `Sobran ${plata(c.dif)}` : `Faltan ${plata(-c.dif)}`}. Se retiran ${plata(ev.retiro)} y quedan ${plata(queda)} de fondo${nombre(ev.resp)}.` }, n0, "¿Quién cerró la caja?");
    },

    /* ───────────── Avisos, lugar, productos nuevos, cierre ───────────── */
    avisar(a) {
      const n0 = sinResp.length, x = CAP(String(a.texto || "").trim().replace(/[.\s]+$/, "")); if (!x) return mal("¿Qué les aviso?");
      const p = (Array.isArray(a.para) ? a.para : [a.para]).map(z => buscarLugar(ctx.cfg.lugares, z || "")).filter(Boolean), e = poner({ t: A(), tipo: "aviso", obs: x.slice(0, 400), para: p, resp: quien(a), nivel: /urg|alarm/.test(norm(a.nivel || "")) ? "alto" : "normal", en: ctx.lugar && ctx.lugar() });
      return pedirResp({ ok: true, id: e.id, decir: `Aviso enviado ${p.length ? lista(p.map(z => H(z).a)) : "a todos"}: ${x}.` }, n0, "¿Quién avisa?");
    },
    /* Lo que le enseñan en la bodega queda en la memoria de todos (memoria.js). Lo que hable de dinero queda solo para los dueños */
    recordar(a, oyo) {
      const M = ctx.memoria && ctx.memoria(), t = norm(oyo || a.texto || ""), que = /olvid|borr/.test(norm(a.accion || "")) ? "olvidar" : /busc|sabe/.test(norm(a.accion || "")) ? "buscar" : "guardar"; if (!M) return mal("En este equipo todavía no puedo guardar recuerdos.");
      /* con sus palabras, no con las del agente */ const dicho = oyo && t.split(" ").length > 3 && /\b(?:recuerd|acuerd|olvid|aprend|memori|anota|decimos|dicen|llamamos|siempre|nunca|cuando)[a-z]*\b/.test(t) ? oyo : a.texto || oyo || ""; if (que === "olvidar") return M.olvidar({ texto: dicho }); if (que === "buscar") return M.queSabes(String(a.texto || oyo || "").replace(/^.*?\b(?:recuerdas|sabes|acuerdas|aprendid[oa])\b\s*(?:de|sobre|acerca de)?/i, ""));
      const plata = /\b(?:pag[a-z]*|sueldo|dolar(?:es)?|deb[a-z]*|cobr[a-z]*|cuenta|banco|transfer[a-z]*)\b|\$/.test(t + " " + norm(a.texto || "")); return M.guardar({ texto: dicho, ag: plata ? "contabilidad" : "bodega", priv: plata, origen: "voz" });
    },
    /* los avisos con hora los lleva el reloj de este equipo */ alarma(a) { return ctx.reloj ? ctx.reloj.usar(a, a.oyo || "") : mal("En este equipo no puedo poner alarmas."); },
    estoy_en(a) { const l = buscarLugar(ctx.cfg.lugares, a.lugar || ""); if (!l) return mal(`¿En qué lugar estás: ${ctx.cfg.lugares.map(x => H(x.id).art).join(", ").replace(/, ([^,]*)$/, " o $1")}?`); if (ctx.ponerLugar) ctx.ponerLugar(l); return { ok: true, decir: F.saludo(l).replace("Hola", "Listo") }; },
    /* Cómo se pregunta el nombre que falta en un registro: a un envío, quién lo envió; a una llegada, quién lo recibió */
    pregunta(m) { const v = { envio: "lo envió", entrada: "lo recibió", recepcion: m.ev.rechaza ? "no lo aceptó" : "lo recibió", pedido: "lo pidió", conteo: "contó", preparacion: "lo preparó", aviso: "avisó", gasto: "pagó", cierre: "cerró la caja", decision: "lo resolvió" }[m.tipo]; return v ? { preg: `¿Quién ${v}?`, falta: `falta quién ${v}` } : { preg: "¿Quién es el responsable?", falta: "falta el responsable" }; },
    /* ───────────── Constancia: cada entrega con quién la envió y quién la recibió ─────────────
       Una fila por envío o por compra, la más nueva primero. De aquí salen la pantalla «Entregas» y la pestaña de la hoja. */
    entregas(o = {}) {
      const st = est(), lleg = new Map(), dec = new Map(), va = new Set(st.transito.map(x => x.id)); st.movs.forEach(m => { if (m.tipo === "recepcion" && m.ev.ref) lleg.set(m.ev.ref, (lleg.get(m.ev.ref) || []).concat(m)); if (m.tipo === "decision" && m.ev.ref) dec.set(m.ev.ref, m); });
      return st.movs.filter(m => (m.tipo === "envio" || m.tipo === "entrada") && (!o.lugar || [m.ev.de, m.ev.a].includes(o.lugar)) && (!o.ids || o.ids.has(m.id))).map(m => {
        const e = m.ev, x = { id: m.id, tipo: m.tipo, t: m.t, de: e.de || "", a: e.a, items: (e.items || []).filter(i => P(i.p)), envio: e.resp || "", entrego: "", recibio: "", llego: null, obs: e.obs || "", novedad: "", fuente: e.fuente || "" };
        if (m.tipo === "entrada") return Object.assign(x, { envio: e.entrega || e.prov || "", prov: e.prov || "", recibio: e.resp || "", llego: m.t, k: "ok", estado: "Recibido", novedad: e.obs || "", obs: "" });
        if (e.directo) return Object.assign(x, { recibio: e.recibe || "", llego: m.t, k: "ok", estado: "Recibido" });
        const rs = lleg.get(m.id) || [], r = rs[rs.length - 1]; if (!r) return Object.assign(x, va.has(m.id) ? { k: "va", estado: "En camino" } : { k: "ok", estado: "Se contó al llegar" });
        const falta = rs.flatMap(z => z.faltan || []), d = rs.map(z => dec.get(z.id)).filter(Boolean)[0], z = r.ev, F2 = falta.length ? resumenItems(falta) : ""; Object.assign(x, { llego: r.t, recibio: z.resp || "", entrego: z.entrega || "", novedad: rs.map(q => q.ev.obs).filter(Boolean).join(". "), llegada: r.id });
        if (z.rechaza) return Object.assign(x, { k: "mal", estado: "No se aceptó: volvió" }); if (z.auto) return Object.assign(x, { k: z.resp ? "ok" : "mal", estado: z.resp ? "Completo" : "Nadie lo confirmó" });
        if (F2) { const como = z.falta || (d && d.ev.como); return Object.assign(x, { k: como ? "nov" : "mal", estado: `Faltó ${F2}: ${{ vuelve: "volvió", llego: "llegó después", perdido: "se perdió", espera: va.has(m.id) ? "sigue en camino" : "llegó después" }[como] || "falta decidir"}` }); }
        if (r.demas) return Object.assign(x, { k: "nov", estado: `Llegó de más: ${resumenItems(r.demas)}` }); return Object.assign(x, x.novedad ? { k: "nov", estado: "Con novedad" } : { k: "ok", estado: "Completo" });
      }).filter(x => (!o.desde || (x.llego || x.t) >= o.desde) && (!o.hasta || x.t < o.hasta)).sort((x, y) => y.t - x.t);
    },
    /* Los percances: lo que llegó con novedad, incompleto o no se aceptó, y lo que se dañó. Todo queda con sus nombres */
    percances(o = {}) {
      const st = est(), r = []; st.movs.forEach(m => {
        const e = m.ev, tr = m.envio, its = v => resumenItems((v || []).filter(i => P(i.p) && i.q > 0)); if (o.desde && m.t < o.desde) return;
        if (m.tipo === "recepcion" && tr && (e.obs || e.rechaza || m.faltan || m.demas)) r.push({ id: m.id, t: m.t, l: tr.a, de: tr.de, que: e.rechaza ? "No se aceptó" : m.faltan ? "Llegó incompleto" : m.demas ? "Llegó de más" : "Llegó con novedad", items: e.rechaza ? resumenItems(tr.items) : m.faltan ? "falta " + resumenItems(m.faltan) : m.demas ? resumenItems(m.demas) : its(e.items) || resumenItems(tr.items || []), nota: e.obs || "", envio: tr.resp || "", recibio: e.resp || "", fin: e.rechaza ? "Volvió " + H(tr.de).a : m.faltan ? (F.entregas({ ids: new Set([e.ref]) })[0] || { estado: "" }).estado.replace(/^.*: /, "") : "Recibido" });
        else if (m.tipo === "merma") r.push({ id: m.id, t: m.t, l: e.de, de: "", que: "Se dañó o se botó", items: its(e.items), nota: e.obs || "", envio: "", recibio: e.resp || "", fin: "Descontado" });
        else if (m.tipo === "entrada" && e.obs) r.push({ id: m.id, t: m.t, l: e.a, de: "proveedor", que: "Entró con novedad", items: its(e.items), nota: e.obs, envio: e.entrega || e.prov || "", recibio: e.resp || "", fin: "Recibido" });
      }); return r;
    },
    /* ───────────── Lo que falta en un lugar ───────────── */
    esNombre,
    faltantes(id) { const st = est(), es = (q, p) => q.p === p || EN_CRUDO[q.p] === p || EN_CRUDO[p] === q.p; return bajos(st, ctx.cfg, id).map(b => Object.assign(b, { pedido: st.pedidos.find(x => x.a === b.l && x.queda.some(q => es(q, b.p))) || null, viene: st.transito.find(x => x.a === b.l && x.queda.some(q => es(q, b.p))) || null })); },
    /* En frases cortas: con esto se enciende el «?» de su pestaña y se arma la franja «Falta aquí» */
    /* lo que pregunta contabilidad: pagaron algo y la bodega todavía no lo anota */
    recadosDe(id) { const l = L(id); return l && l.tipo === "bodega" ? est().recados.filter(e => e.clase === "entrada" && (e.items || []).some(i => P(i.p)) && A() - e.t < 5 * 86400000) : []; },
    falta(id) {
      const st = est(), t = A(), r = [], pon = (k, v, txt) => { if (v.length) r.push({ k, n: v.length, txt }); }, de = v => { const n = v.slice(0, 3).map(x => nom(P(x.p))); return v.length > 3 ? `${n.join(", ")} y ${v.length - 3} más` : lista(n); }, b = F.faltantes(id), cero = b.filter(x => x.agotado), poco = b.filter(x => !x.agotado), vi = st.transito.filter(x => x.a === id), pi = st.pedidos.filter(x => x.de === id), df = st.diferencias.filter(x => x.a === id || x.de === id), ng = st.negativos.filter(x => x.l === id && (st.visto[id][x.p] || st.conteos[id][x.p]));
      const sin = st.movs.filter(m => t - m.t < 36 * 3600000 && !["producto", "pedido_fin", "aviso"].includes(m.tipo) && !m.ev.resp && (m.ev.auto ? m.envio && m.envio.a === id : (m.envio ? m.envio.a : m.ev.en || (m.tipo === "pedido" || m.tipo === "entrada" ? m.ev.a : m.ev.de)) === id)), au = sin.filter(m => m.ev.auto), sn = sin.filter(m => !m.ev.auto);
      pon("dif", df, df.length === 1 ? `Decidir qué pasó con ${resumenItems(df[0].items)}` : `Decidir qué pasó con ${df.length} faltantes`); /* de dónde viene cada uno: «Confirmar 4 envíos: 3 de la bodega y 1 del local de Guayllabamba» */ const orig = ctx.cfg.lugares.map(x => x.id).filter(o => vi.some(x => x.de === o)); pon("llega", vi, vi.length === 1 ? `Confirmar si llegó ${H(vi[0].de).de}: ${resumenItems(vi[0].queda)}` : orig.length === 1 ? `Confirmar ${vi.length} envíos ${H(orig[0]).de}` : `Confirmar ${vi.length} envíos: ${lista(orig.map(o => `${vi.filter(x => x.de === o).length} ${H(o).de}`))}`); pon("pide", pi, pi.length === 1 ? `Mandar lo que pide ${pi[0].resp || H(pi[0].a).art}` : `Mandar ${pi.length} pedidos`);
      const rc = F.recadosDe(id); pon("rec", rc, rc.length === 1 ? `Decir si ya entró: ${resumenItems(rc[0].items)}` : `Decir si ya entraron ${rc.length} compras`); pon("auto", au, au.length === 1 ? "Decir quién recibió un envío que nadie confirmó" : `Decir quién recibió ${au.length} envíos que nadie confirmó`); pon("cero", cero, `No hay ${de(cero).replace(/ (y|e) (?!\d)/, " ni ")}`); pon("poco", poco, `Se está acabando: ${de(poco)}`); pon("neg", ng, `Contar ${de(ng)}: salió más de lo anotado`); pon("sin", sn, `Decir quién hizo ${cnt(sn.length, "registro", "registros")}`); return r;
    },
    /* «Oye, no olvides: ya no hay leche en polvo ni leche condensada, y se está terminando el mango (quedan 2 kg)». Lo que ya se pidió o viene en camino no se repite.
       sabe(clave) = ya se dijo hace poco. Devuelve { claves, txt } */
    recordatorio(id, sabe = () => false) {
      const b = F.faltantes(id).filter(x => !x.pedido && !x.viene).map(x => Object.assign(x, { clave: `${id}|${x.p}|${x.agotado ? "cero" : "bajo"}` })), v = b.filter(x => !sabe(x.clave)); if (!v.length) return { claves: [], txt: "" };
      const cero = v.filter(x => x.agotado), poco = v.filter(x => !x.agotado), no = cero.slice(0, 3).map(x => nom(P(x.p))), po = poco.slice(0, cero.length ? 2 : 3), mas = v.length - no.length - po.length, queda = x => { const c = cuanto(P(x.p), x.hay, id); return `: ${/^1 (?!.* y )/.test(c) ? "queda" : "quedan"} ${c}`; }, art = v2 => lista(v2.map(x => conArticulo(nom(P(x.p))))), varios = po.length > 1 || /^(l[oa]s) /.test(po.length ? art(po) : "");
      const t = [no.length ? `ya no hay ${lista(no).replace(/ (y|e) (?=[^ ]+( [^ ]+)*$)/, " ni ")} ${H(id).en}` : "", po.length ? `se ${varios ? "están" : "está"} terminando ${art(po)}${no.length ? "" : " " + H(id).en}${po.length === 1 ? queda(po[0]) : ""}` : ""].filter(Boolean); return { claves: v.map(x => x.clave), txt: `Oye, no olvides: ${t.join(", y ")}.${mas > 0 ? ` Y hay ${mas} ${mas === 1 ? "producto más" : "productos más"} por acabarse, míralos en la pantalla.` : ""}` };
    },
    /* «Hola, me encuentro en bodega», «Hola, estoy en el local de Guayllabamba»: lo que dice Rex al elegir dónde está el equipo */
    saludo(id) { const l = L(id); return !l ? "" : l.tipo === "local" ? `Hola, estoy ${H(id).en}.` : `Hola, me encuentro en ${chico(l.n)}.`; },
    /* Lo que hay que saber al llegar a un lugar, con el nombre de la persona por delante: [{ id, t, txt }] */
    novedades(id) {
      const st = est(), r = []; st.transito.filter(x => x.a === id && !x.resto).forEach(x => r.push({ id: x.id, t: x.t, que: "viene", txt: `${x.resp ? x.resp + " envió" : uno(x.queda) ? "Viene" : "Vienen"} ${resumenItems(x.queda)} ${H(x.de).de}${x.obs ? `, con esta observación: ${chico(x.obs)}` : ""}.` }));
      st.pedidos.filter(x => x.de === id).forEach(x => r.push({ id: x.id, t: x.t, que: "piden", txt: `${CAP(solicita(x, id))}${x.obs ? `. Dice: ${chico(x.obs)}` : ""}.` }));
      F.recadosDe(id).forEach(e => r.push({ id: e.id, t: e.t, que: "recado", txt: `Contabilidad pregunta si ya ${uno(e.items) ? "entró" : "entraron"} ${resumenItems(e.items)}${e.prov ? ` de ${e.prov}` : ""}.` }));
      ctx.eventos().filter(e => e.tipo === "aviso" && (!(e.para || []).length || e.para.includes(id)) && A() - e.t < 12 * 3600000 && !st.anulados.includes(e.id)).forEach(e => r.push({ id: e.id, t: e.t, que: "aviso", txt: `${e.resp ? e.resp + " avisa" : "Aviso"}: ${chico(e.obs)}.` }));
      /* lo que llegó mal en otro lugar se cuenta a los demás, con quién lo envió y quién lo recibió; si después agregan algo («una estaba abierta»), se vuelve a contar */
      F.percances({ desde: A() - 12 * 3600000 }).filter(x => x.l !== id && x.de && !st.movs.some(m => m.id === x.id && m.ev.auto)).forEach(x => r.push({ id: x.id + (x.nota ? "|" + x.nota.length : ""), ref: x.id, t: x.t, que: "novedad", txt: `Novedad ${H(x.l).en}: ${{ "No se aceptó": "no se aceptó", "Llegó incompleto": "llegó incompleto,", "Llegó de más": "llegó de más", "Entró con novedad": "entró con novedad" }[x.que] || "llegó con novedad"} ${x.items}${x.nota ? `. ${CAP(chico(x.nota)).replace(/\.$/, "")}` : ""}.${(f => f ? ` ${CAP(f)}.` : "")(lista([x.envio ? "envió " + x.envio : "", x.recibio ? "recibió " + x.recibio : ""].filter(Boolean)))}` }));
      return r.sort((x, y) => x.t - y.t);
    },
    /* ───────────── Medidas: cuánto trae cada empaque y a cuánto equivale ─────────────
       «¿cuánto trae la caja de Oreo?», «¿cuántas fundas son cinco kilos?» se contestan; «la caja de Oreo trae doce fundas» se aprende, con el nombre de quien lo dice */
    medida(a) {
      est(); if (!a.producto) return mal("¿De qué producto?"); const r = P(a.producto) ? { id: a.producto, empate: [] } : buscarProducto(memo.idx, a.producto); if (!r || !r.id) return mal(`No tengo «${a.producto}» en la lista.`); if (r.empate.length) return mal(`¿Cuál: ${r.empate.slice(0, 3).map(x => nom(P(x))).join(" o ")}?`);
      const p = P(r.id), n0 = sinResp.length, w0 = singular(norm(a.medida || "").split(" ")[0] || ""), E = (p.e || []).filter(e => e[1] > 0), halla = w => { const z = w && medir(Object.assign({}, p, { e: E }), 1, w); return z && z.e && E.find(e => e[0] === z.e); }, ya = halla(w0), n = numero(a.cuanto_trae), c = numero(a.cantidad);
      if (n > 0) {
        if (!w0) return mal(`¿Qué empaque de ${nom(p)} trae eso: la funda, la caja…?`); if (esPeso(w0) && !ya) return mal(`${CAP(unaDe(w0))} siempre es igual. ¿Qué empaque de ${nom(p)} trae ${num(n, n % 1 ? 2 : 0)}${a.en ? " " + a.en : ""}?`);
        const q = loQueTrae(p, { cuanto_trae: n, trae_en: a.en, medida: a.medida }), z = medir(Object.assign({}, p, { e: E }), 1, w0, q), m = ya ? ya[0] : z.e; if (ya && Math.abs(ya[1] - q) < 0.002 && !a.confirmar) return { ok: true, decir: `Así lo tengo: ${traeTxt(p, ya)}.` };
        if (ya && !a.confirmado) return mal(`Tengo anotado que ${traeTxt(p, ya)}. ¿Lo cambio a ${base(p, q)}?`, { requiere: "confirmar", pista: "Si dice que sí, repite medida igual con confirmado=true." });
        const ev = poner({ t: A(), tipo: "producto", prod: { id: p.id, e: E.filter(e => e !== ya).concat([[m, q]]) }, med: { m, q, antes: ya ? ya[1] : undefined }, resp: quien(a) }, null, true); if (!ev.resp) sinResp.push(ev.id); est(); return pedirResp({ ok: true, id: ev.id, decir: `Anotado: ${traeTxt(P(p.id), [m, q])}${nombre(ev.resp)}.` }, n0, "¿Quién lo dice?");
      }
      const en = singular(norm(a.en || "").split(" ")[0] || ""), dicho = c > 0 ? c : 1, m1 = medir(p, dicho, a.medida || "", 0);
      if (c > 0 || w0 && !esPeso(w0)) {
        if (m1.falta) return mal(`¿${num(dicho, dicho % 1 ? 2 : 0)} qué de ${nom(p)}: ${m1.opciones.slice(0, 4).join(", ").replace(/, ([^,]*)$/, " o $1")}?`); if (m1.desconocida) return mal(`Todavía no sé cuánto trae ${unaDe(m1.desconocida)} de ${nom(p)}. ¿Cuánto trae?`, { pista: "Cuando contesten, usa medida con medida, cuanto_trae y en." });
        const q = m1.q, X = comoSeDijo(p, { p: p.id, q, n: m1.n, e: m1.e }), bs = p.u === "u" ? "unidad" : p.u, mil = en ? medir(p, 1000, en) : null; if (en && !(mil && mil.q > 0 && !mil.falta)) return mal(`Todavía no sé cuánto trae ${unaDe(en)} de ${nom(p)}. ¿Cuánto trae?`);
        const di = (u, k) => !u || u === bs ? base(p, q) : `${num(k, Math.abs(k - Math.round(k)) < 0.02 ? 0 : 1)} ${plural(u, k)}`, son = t => `${CAP(X)} ${/^(0,|1 )/.test(t) && !/^1 [^ ]+ y/.test(t) && dicho === 1 ? "es" : "son"} ${t}.`;
        if (en) return { ok: true, decir: son(di(mil.e, q / (mil.q / 1000))) };
        /* sin decir en qué: en su unidad y en los empaques que salen enteros */
        const vistos = new Set(), cs = E.filter(e => e[0] !== m1.e && !/^(kilo|litro|kg|l|unidad)$/i.test(e[0]) && q / e[1] >= 0.999).sort((x, y) => y[1] - x[1]).filter(e => !vistos.has(e[1]) && vistos.add(e[1])), ent = cs.filter(e => Math.abs(q / e[1] - Math.round(q / e[1])) < 0.02), T = [m1.e === bs || m1.e === "kg" || m1.e === "L" ? "" : base(p, q), ...(ent.length ? ent : cs).slice(0, 2).map(e => di(e[0], q / e[1]))].filter(Boolean); if (!T.length) E.slice().sort((x, y) => x[1] - y[1]).slice(0, 1).forEach(e => T.push(di(e[0], q / e[1])));
        return { ok: true, decir: T.length ? son(T[0] + (T.length > 1 ? `, o sea ${T.slice(1).join(" o ")}` : "")) : `${CAP(nom(p))} se cuenta en ${p.u === "kg" ? "kilos" : p.u === "L" ? "litros" : "unidades"}.` };
      }
      return { ok: true, decir: E.length ? `De ${nom(p)}: ${lista(E.slice().sort((x, y) => x[1] - y[1]).map(e => traeTxt(p, e).replace(` de ${nom(p)}`, "")))}.` : `De ${nom(p)} todavía no tengo empaques: se cuenta en ${p.u === "kg" ? "kilos" : p.u === "L" ? "litros" : "unidades"}. ¿En qué viene, y cuánto trae?` };
    },
    /* La tabla de medidas: [{ p, m, q, txt, quien, t }], un renglón por empaque */
    medidas() {
      const st = est(), dijo = new Map(); st.movs.forEach(m => { if (m.tipo === "producto" && m.ev.med) dijo.set(m.ev.prod.id + "|" + m.ev.med.m, m.ev); });
      return Object.values(st.prods).filter(p => p.act !== false).flatMap(p => (p.e || []).filter(e => e[1] > 0).map(e => { const d = dijo.get(p.id + "|" + e[0]); return { p, m: e[0], q: e[1], txt: `1 ${e[0]} = ${base(p, e[1])}`, quien: d ? d.resp || "" : (p.dijo || {})[e[0]] || "", nuevo: !!d, t: d ? d.t : 0, ok: d ? !!d.resp : (p.seguro || {})[e[0]] != null ? p.seguro[e[0]] : !p.s }; }));
    },
    producto_nuevo(a) {
      const n = CAP(String(a.nombre || "").trim()); if (!n) return mal("¿Cómo se llama el producto?"); est(); const r = buscarProducto(memo.idx, n); if (r && r.id && r.conf >= 0.97) return { ok: true, decir: `${P(r.id).n} ya está en la lista.`, producto: r.id };
      const u = /kil|kg|lib|gram/.test(norm(a.unidad)) ? "kg" : /litr|ml/.test(norm(a.unidad)) ? "L" : "u", id = norm(n).replace(/[^a-z0-9]+/g, "_").slice(0, 32), e = []; if (a.empaque && numero(a.cuanto_trae) > 0) e.push([singular(norm(a.empaque)), numero(a.cuanto_trae)]);
      poner({ t: A(), tipo: "producto", prod: { id, n, f: n.toLowerCase(), cat: a.categoria || "otro", u, e, sin: [n.toLowerCase()], min: {}, c: 0, ruta: ["bodega", "local"], s: 1, creado: 1 } }); return { ok: true, producto: id, decir: `Agregué ${n} a la lista.` };
    },
    terminar() { if (ctx.terminar) ctx.terminar(); return { ok: true, decir: "" }; },

    /* Frase corta de un registro (para el historial y para que Rex lo diga) */
    describir(m, corto) {
      const e = m.ev, its = (e.items || []).filter(i => P(i.p)), T = its.length ? (corto && its.length > 3 ? its.slice(0, 3).map(txt).join(", ") + ` y ${its.length - 3} más` : lista(its.map(i => i.e ? txt(i) : cuantoDe(P(i.p), i.q)))) : "";
      const u1 = uno(its);
      switch (e.tipo) {
        case "entrada": return `${u1 ? "entró" : "entraron"} ${T} ${H(e.a).a}${e.prov ? ", de " + e.prov : ""}`;
        case "envio": return `${u1 ? "salió" : "salieron"} ${T} ${H(e.de).de} ${H(e.a).a}`;
        case "recepcion": { const tr = m.envio; if (!tr) return "llegada sin envío"; if (e.rechaza) return `no se aceptó lo que venía ${H(tr.de).de} ${H(tr.a).a}`; const ll = (e.items || []).filter(i => i.q > 0 && P(i.p)); if (e.items && !ll.length && !e.auto) return `no llegó nada ${H(tr.a).a}${m.faltan ? ` (falta ${resumenItems(m.faltan)})` : ""}`; return `${e.auto ? "se dio por recibido" : ll.length && !uno(ll) ? "llegaron" : "llegó"} ${ll.length ? resumenItems(ll) : (e.items ? "nada" : "completo lo que venía " + H(tr.de).de)} ${H(tr.a).a}${m.faltan ? ` (falta ${resumenItems(m.faltan)})` : ""}`; }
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
  F.cambios = cambios; F.cambioTxt = cambioTxt; F.antesDecia = antesDecia;
  F.resumenItems = resumenItems; F.resumenEnvio = resumenEnvio; F.solicita = solicita; F.viaje = viaje; F.dondeEsta = dondeEsta;
  /* Empieza otra conversación: nada de lo anterior se arrastra. Devuelve lo que quedó sin responsable. */
  /* todo lo que se quiso registrar y no se guardó puede corregirse enseguida */
  const registrar0 = F.registrar; F.registrar = a => { const antes = aMedias, r = registrar0(a); if (r.ok === false && aMedias === antes) F.pendiente(a); return r; };
  F.pendiente = a => { aMedias = oral() && (a.items || []).length ? { a, no: [], t: A() } : null; };
  F.sonMas = () => sonMas() ? porSumar.a : null;
  F.faltaEnvia = () => porEnvia.length > 0; /* lo último es algo que llegó: tiene quien lo envió y quien lo recibe */ F.traeEnvia = () => { const m = est().movs.find(x => x.id === ctx.ultimo); return !!m && (m.tipo === "recepcion" || m.tipo === "entrada"); };
  /* quién firma casi siempre en ese lugar (últimos 14 días): si el nombre no se entendió, se pregunta por esa persona */
  F.habitual = (l, no = []) => { const c = new Map(); est().movs.forEach(m => { const n = m.ev.resp, donde = m.tipo === "envio" ? m.ev.de : m.tipo === "recepcion" ? (m.envio || {}).a : m.tipo === "pedido" || m.tipo === "entrada" ? m.ev.a : m.ev.en || m.ev.de; if (!n || donde !== l || A() - m.t > 14 * DIA || no.includes(n) || !(ctx.cfg.personas || []).some(p => p.n === n)) return; c.set(n, (c.get(n) || 0) + 1); }); const v = [...c].sort((x, y) => y[1] - x[1]), s = v.reduce((t, x) => t + x[1], 0); return v.length && v[0][1] >= 3 && v[0][1] / s >= 0.4 ? v[0][0] : ""; };
  F.loMando = () => { const m = sinResp.length && est().movs.find(x => x.id === sinResp[sinResp.length - 1]); const n = m && m.tipo === "recepcion" && m.envio && !porEnvia.length ? m.envio.resp || "" : ""; return { n, p: n ? `¿${n} lo envió y ${m.ev.rechaza ? "es quien no lo acepta" : "también lo recibe"}?` : "" }; }; F.firmas = firmas; F.papeles = papeles; F.comoVino = i => (est(), comoVino(i));
  F.pideBorrar = t => QUITAR.test(norm(t));
  /* «lo de la frutilla que mandé eran tres baldes», cuando lo último ya es otra cosa: cuál registro es. Por el producto; y si hay varios, por lo que se hizo, lo que decía antes y el lugar.
     Devuelve { id }, una pregunta si no se sabe cuál, o nada si no hablan de algo de antes */
  const ORD = ["el primero", "el segundo", "el tercero"], RATO = /\blo (?:del?|de (?:la|las|los))\b|\b(?:corrig[a-z]*|corregir|cambi[a-z]*|me (?:equivoque|confundi) (?:en|con)|borr[a-z]*|anul[a-z]*|quit[a-z]*|elimin[a-z]*)\b/, DICHO = { envio: ["salió", "salieron"], entrada: ["entró", "entraron"], merma: ["se botó", "se botaron"], pedido: ["se pidió", "se pidieron"], consumo: ["se usó", "se usaron"], preparacion: ["se preparó", "se prepararon"], conteo: ["se contó", "se contaron"], recepcion: ["llegó", "llegaron"] };
  const QUEHIZO = [["envio", /\b(?:mand(?:e|amos|o|aron)|envi(?:e|amos|o|aron)|sali(?:o|eron)|sa(?:que|camos|co|caron)|llev(?:e|amos|o|aron))\b/], ["entrada", /\b(?:lleg(?:o|aron)|entr(?:o|aron)|traj(?:o|eron)|compr(?:e|amos|o|aron))\b/], ["recepcion", /\b(?:recib(?:i|imos|io|ieron)|lleg(?:o|aron))\b/], ["merma", /\b(?:bot(?:e|amos|o|aron)|dan(?:o|aron)|romp(?:i|io|ieron)|cay(?:o|eron)|perd(?:i|io|ieron)|pudri(?:o|eron))\b/], ["pedido", /\b(?:ped(?:i|imos)|pidi(?:o|eron))\b/], ["consumo", /\b(?:us(?:e|amos|o|aron)|gast(?:e|amos|o|aron)|ocup(?:e|amos|o|aron))\b/], ["preparacion", /\b(?:prepar(?:e|amos|o|aron)|hic(?:e|imos)|hizo|hicieron)\b/], ["conteo", /\bcont(?:e|amos|o|aron)\b/]];
  /* las cantidades de una frase: «un par», «dos kilos y medio», «media caja» */
  const cifras = t => { const w = norm(t).split(" "), r = []; for (let i = 0; i < w.length; i++) { if (/^una?$/.test(w[i]) && w[i + 1] === "par") { r.push(2); i++; continue; } if (/^medi[oa]$/.test(w[i])) { r.push(0.5); continue; } let n = null, j = i; for (let k = Math.min(w.length, i + 4); k > i; k--) { const v = /^(?:y|o|de)$/.test(w[i]) || /^(?:y|o|de)$/.test(w[k - 1]) ? null : numero(w.slice(i, k).join(" ")); if (v != null) { n = v; j = k; break; } } if (n == null) continue; if (w[j] === "y" && /^medi[oa]$/.test(w[j + 1] || "") || w[j + 1] === "y" && /^medi[oa]$/.test(w[j + 2] || "")) n += 0.5; r.push(n); i = j - 1; } return r; };
  let porElegir = null;
  F.eligiendo = () => !!(porElegir && A() - porElegir.t < 3 * MIN);
  F.elegir = oyo => {
    const t = norm(oyo), st = est(), T0 = x => x.ev.creado || x.t, aqui = ctx.lugar ? ctx.lugar() : null, its = x => x.ev.items || (x.envio || {}).items || [], lug = x => [x.ev.en, x.ev.de, x.ev.a, (x.envio || {}).de, (x.envio || {}).a].filter(Boolean);
    const dichoL = l => { const x = L(l); return !!x && [x.n, ...(x.sin || [])].some(f => { const w = norm(f).replace(/^(?:la|el|los|las) /, ""); return w.length > 2 && (" " + t + " ").includes(" " + w + " "); }); };
    const suyos = (x, N) => its(x).filter(i => N.includes(i.p)), pregunta = (V, N, otra) => { porElegir = { t: A(), ids: V.map(x => x.id), N, otra }; const v = V.map((x, i) => { const s = suyos(x, N), a = x.tipo === "envio" ? x.ev.a : x.tipo === "recepcion" ? (x.envio || {}).a : ""; return `${ORD[i]}, ${(DICHO[x.tipo] || ["", ""])[uno(s) ? 0 : 1]} ${txts(s)}${a ? " " + H(a).a : ""}, a las ${horaDe(T0(x))}`; }); return { ok: false, requiere: "cual", pregunta: `${otra ? "No sé cuál es." : `Hay ${{ 2: "dos", 3: "tres" }[V.length]}:`} ${otra ? CAP(v.join("; ")) : v.join("; ")}. ¿Cuál?`, pista: "Cuando digan cuál, repite corregir con los mismos datos." }; };
    /* «¿Cuál?» … «el del local dos», «el primero», «el de seis fundas», «el de las nueve» */
    if (porElegir && A() - porElegir.t < 3 * MIN) {
      const p = porElegir, V = p.ids.map(id => st.movs.find(x => x.id === id)).filter(Boolean), solo = f => { const w = V.filter(f); return w.length === 1 ? w[0] : null; }, k = /\b(?:primer[oa]?|1ro)\b/.test(t) ? 0 : /\bsegund[oa]\b(?! local)/.test(t) ? 1 : /\btercer[oa]?\b/.test(t) ? 2 : /\bultim[oa]\b/.test(t) ? V.length - 1 : -1, n = cifras(t), cl = QUEHIZO.filter(h => h[1].test(t)).map(h => h[0]), ls = ctx.cfg.lugares.filter(l => dichoL(l.id)).map(l => l.id);
      const x = V[k] || (ls.length && solo(z => [z.ev.a, z.ev.en, (z.envio || {}).a].some(l => ls.includes(l)))) || (n.length && (solo(z => suyos(z, p.N).some(i => n.some(q => Math.abs((i.n != null ? i.n : i.q) - q) < 0.001 || Math.abs(i.q - q) < 0.001))) || solo(z => n[0] === +horaDe(T0(z)).slice(0, 2) && (n.length < 2 || n[1] === +horaDe(T0(z)).slice(3))))) || (cl.length && solo(z => cl.includes(z.tipo)));
      if (x) { porElegir = null; return { id: x.id, dicho: true }; } if (!RATO.test(t) && !p.otra) return pregunta(V, p.N, true); porElegir = null; if (!RATO.test(t)) return null;
    }
    if (!RATO.test(t)) return null; const con = new Set(t.split(" ").map(singular)), dichos = memo.idx.filter(r => r.f.length > 3 && r.t.every(w => con.has(w))), /* «dulce de fresa» no nombra a la fresa */ enteros = dichos.filter(r => !dichos.some(o => o.id !== r.id && o.t.length > r.t.length && r.t.every(w => o.t.includes(w)))), N = [...new Set(enteros.flatMap(r => [r.id, EN_CRUDO[r.id]]).filter(Boolean))]; /* «lo del Güiig»: mal escrito, pero solo puede ser uno */ if (!N.length) { const W = [...con].filter(w => w.length > 4 && !bienEscrita().conoce(w)), c = [...new Set(memo.idx.filter(r => r.t.length === 1 && r.f.length > 4 && W.some(w => distancia(w, r.t[0], 1) <= 1)).map(r => r.id))]; if (c.length === 1) N.push(...[c[0], EN_CRUDO[c[0]]].filter(Boolean)); } if (!N.length) return null;
    const M = st.movs.filter(x => !["producto", "decision"].includes(x.tipo) && !x.ev.auto).sort((x, y) => T0(x) - T0(y)); let v = M.filter(x => DICHO[x.tipo] && A() - T0(x) < 12 * 60 * MIN && suyos(x, N).length && (!aqui || !lug(x).length || deEsta.has(x.id) || lug(x).some(l => l === aqui || dichoL(l))));
    /* un envío y su llegada son lo mismo: vale el de este lado */ v = v.filter(x => x.tipo === "recepcion" ? !(aqui && (x.envio || {}).de === aqui) || !v.some(y => y.id === x.ev.ref) : !(x.tipo === "envio" && aqui && x.ev.a === aqui && v.some(y => y.tipo === "recepcion" && y.ev.ref === x.id))); if (!v.length) return null;
    /* un conteo de todo no es «lo de la vainilla», si hay un movimiento de vainilla */ if (!/\bcont(?:e|amos|eo|o|aron)\b/.test(t) && v.some(x => x.tipo !== "conteo")) v = v.filter(x => x.tipo !== "conteo");
    const estrecha = f => { const w = v.filter(f); if (w.length) v = w; }, cl = QUEHIZO.filter(h => h[1].test(t)).map(h => h[0]); if (cl.length) estrecha(x => cl.includes(x.tipo)); const antes = (t.match(/\bno (?:era|eran|fue|fueron|son|es) (.+?)(?= (?:era|eran|fue|fueron|son|es|sino)\b|$)/) || [])[1], n0 = antes ? cifras(antes) : []; if (n0.length) { /* «no era un frasco» es el de un frasco, no el de dos frascos que suman un litro: la medida de la bodega solo si ninguno lo dice así */ const por = f => x => suyos(x, N).some(i => n0.some(n => Math.abs(f(i) - n) < 0.001)), dicho = por(i => i.n != null ? i.n : i.q); estrecha(v.some(dicho) ? dicho : por(i => i.q)); /* «tres unidades» no son «tres pacas» */ const m0 = new Set(antes.split(" ").map(singular)); estrecha(x => suyos(x, N).some(i => m0.has(singular(norm(i.e || "unidad"))))); }
    const ls = ctx.cfg.lugares.filter(l => l.id !== aqui && dichoL(l.id)).map(l => l.id); if (ls.length) estrecha(x => lug(x).some(l => ls.includes(l))); const e = v.filter(x => deEsta.has(x.id)); /* «lo del durazno que llegó no eran dos cajas»: dos cajas trajo el proveedor y dos llegaron de producción. Las dos «llegaron»: se pregunta */ if (v.length > 1 && e.length === 1 && !(n0.length && cl.length > 1 && new Set(v.map(x => x.tipo)).size > 1)) v = e;
    if (v.length === 1) return { id: v[0].id }; return pregunta(v.slice(-3), N);
  };
  /* «5 baldes» en la unidad del inventario; null si no se sabe */
  F.enBase = (id, n, m) => { const p = P(id), r = p && n > 0 ? medir(p, n, m || "") : null; return r && r.q > 0 ? r.q : null; };
  F.nueva = () => { const q = sinResp.splice(0); porEnvia = []; deEsta.clear(); ultimoResp = ""; apartado = ""; conteoDe = null; nombreNuevo = ""; dudaN = ""; obsPend = ""; aMedias = null; porSumar = null; preguntoPor = ""; porBorrar = null; gastoSin = null; porElegir = null; return q; };
  F.sinNombre = () => sinResp.slice(); F.ultimoResponsable = () => ultimoResp;
  return F;
}

/* ───────────── Cómo se le explican las herramientas al modelo ───────────── */
export function declaraciones(cfg, cuales) {
  const S = (description, mas) => Object.assign({ type: "STRING" }, description ? { description } : {}, mas), N = description => ({ type: "NUMBER", description }), B = description => ({ type: "BOOLEAN", description });
  const lugares = cfg.lugares.map(l => l.n), lug = d => S(d + ". Uno de: " + lugares.join(", "));
  const item = { type: "OBJECT", properties: { producto: S("Como lo dijeron, sin la medida ni la cantidad: «frutilla», «crema», «vasos medium»"), cantidad: N("Número. «dos» = 2, «media» = 0.5, «un cuarto de kilo» = 0.25 con medida kilo, «una docena» = 12"), medida: S("SOLO la palabra que dijeron: balde, caja, funda, lata, paquete, kilo, libra, litro. Si dijeron «tres vasos» o «catorce aguas», vacío: nunca pongas el empaque de la lista"), cuanto_trae: N("Solo si dijeron cuánto trae cada empaque («sacos de 20 kilos» = 20)"), trae_en: S("En qué lo dijeron: kilos, libras, fundas…"), total: N("Solo en compras: costo total de este renglón en dólares"), nota: S("Estado de este producto si lo dijeron: maduro, golpeado, abierto…") }, required: ["producto", "cantidad"] };
  /* al recibir y al corregir se repite poco: el mismo renglón, explicado en corto */
  const item2 = { type: "OBJECT", properties: { producto: S("Como lo dijeron"), cantidad: N("Número"), medida: S("Solo la palabra que dijeron; si no, vacío"), nota: S("Estado, si lo dijeron") }, required: ["producto", "cantidad"] };
  const item3 = { type: "OBJECT", properties: Object.assign((({ total, ...o }) => o)(item.properties), { producto: S("Como lo dijeron, sin la medida"), cantidad: N("Número. «media» = 0.5, «una docena» = 12") }), required: item.required }; /* al contar no hay precios */
  const items = (d, corto) => ({ type: "ARRAY", description: d, items: corto === "contar" ? item3 : corto ? item2 : item }), resp = S("Quién lo hizo, SOLO si lo dicen en esta frase");
  const T = [
    { name: "registrar", description: "Registra algo que YA pasó o que se está haciendo con productos: una entrada de proveedor, un envío entre lugares, algo dañado o botado, un consumo o regalo, una preparación o un pedido de un lugar a otro.",
      parameters: { type: "OBJECT", properties: { tipo: S("entrada = llegó de un proveedor, se compró o piden agregarlo («agrega diez latas»). envio = sale de un lugar hacia otro. merma = se dañó, se pudrió, se botó. consumo = se usó, se gastó o se regaló sin venderse. preparacion = se hizo crema, chocolate, dulce, tenedores armados, o se lavó y picó fruta. pedido = un lugar necesita que otro le mande.", { enum: ["entrada", "envio", "merma", "consumo", "preparacion", "pedido"] }), de: lug("Lugar de donde sale, o donde pasó. En un pedido: a quién se le pide («pídele a producción» = Producción)"), a: lug("Lugar a donde va, o a donde entró. En un pedido: quién lo necesita"), items: items("Un renglón por producto"), usa: { type: "ARRAY", description: "Solo en preparacion y solo si dijeron qué ingredientes gastaron", items: { type: "OBJECT", properties: { producto: S("Ingrediente"), cantidad: N("Número"), medida: S("La palabra que dijeron") }, required: ["producto", "cantidad"] } }, sale_de: S("Solo en preparacion: de qué lugar trajeron lo que lavaron o picaron, si lo dicen. El mismo lugar si ya estaba ahí"), responsable: resp, observacion: S("Detalle que dieron: por qué se dañó, para quién fue el regalo…"), proveedor: S("Solo en entrada"), total: N("Solo en entrada con varios productos: el total de la factura en dólares"), pagado_con: S("Solo en entrada y SOLO si dijeron cómo se pagó", { enum: ["caja", "efectivo guardado", "transferencia", "tarjeta", "queda por pagar"] }), documento: S("Número de factura, solo si se ve o lo dicen"), hace_minutos: N("Solo si dicen que pasó antes: «hace una hora» = 60"), confirmado: B("true solo si ya dijeron que sí") }, required: ["tipo", "items"] } },
    { name: "recibir", description: "Confirma que llegó un envío que estaba en camino desde otro lugar del negocio (no de un proveedor): «ya llegaron», «ya están aquí los dos baldes», o un «sí» cuando preguntaste si ya llegaron.",
      parameters: { type: "OBJECT", properties: { lugar: lug("Lugar que recibe"), de: S("Lugar que lo mandó, si lo dicen"), todo_bien: B("true si llegó completo y bien"), items: items("Solo los productos que llegaron en cantidad distinta: lo que de verdad llegó (0 si no llegó)", true), novedad: S("Lo que contaron: vino golpeado, abierto, muy maduro…"), no_aceptado: B("true si no lo aceptan y lo devuelven"), envia: S("Quién lo envió o lo trajo, SOLO si lo dicen"), faltante: S("Qué pasa con lo que falta, si lo dicen", { enum: ["vuelve", "perdido", "espera"] }), todos: B("true si confirman todos los envíos en camino"), responsable: resp, confirmado: B("true solo si ya dijeron que sí") } } },
    { name: "despachar", description: "Manda lo que ya habían pedido, sin repetir los productos: «mándale lo que pidió Guayllabamba», «listo, envíale eso a Ana», «ya le envié lo de producción», «los dos baldes que piden van con la frutilla pequeña».",
      parameters: { type: "OBJECT", properties: { persona: S("Quién lo pidió o a quién se le manda, si lo dicen"), a: S("Lugar que hizo el pedido, si lo dicen"), de: S("Lugar que lo manda, si lo dicen"), observacion: S("Cómo va lo que se manda: «la frutilla está pequeña»"), responsable: resp, confirmado: B("true solo si ya dijeron que sí") } } },
    { name: "resolver", description: "Dice qué pasó con lo que faltó en una llegada.", parameters: { type: "OBJECT", properties: { como: S("", { enum: ["vuelve", "llego", "perdido", "espera"] }), responsable: resp }, required: ["como"] } },
    { name: "contar", description: "Registra un conteo físico o el sobrante de la tarde: cuánto HAY ahora de cada producto en un lugar. Reemplaza lo que decía el sistema.",
      parameters: { type: "OBJECT", properties: { lugar: lug("Lugar que se cuenta"), items: items("Lo que hay de cada producto (0 si no queda nada)", "contar"), clase: S("sobrante si es lo que sobró al cerrar", { enum: ["conteo", "sobrante"] }), responsable: resp, verifico: S("Quién verificó, si lo dicen"), observacion: S("Estado de lo que sobró"), confirmado: B("true solo si ya confirmaron") }, required: ["items"] } },
    { name: "consultar", description: "Contesta preguntas con los datos reales. Úsala SIEMPRE antes de decir una cantidad.",
      parameters: { type: "OBJECT", properties: { que: S("faltantes = lo que está bajo el mínimo, lo que hay que pedir o comprar. pedidos = lo que alguien ya pidió y falta mandar. pendientes = todo lo que está sin cerrar. cambios = qué se corrigió o se borró y quién lo hizo.", { enum: ["inventario", "en_camino", "pedidos", "faltantes", "gasto", "movimientos", "cambios", "resumen", "pendientes"] }), producto: S("Si preguntan por uno"), lugar: S("Si preguntan por uno"), periodo: S("hoy, ayer, el lunes, esta semana, semana pasada, este mes o una fecha AAAA-MM-DD. Vacío = hoy"), persona: S("Si preguntan qué hizo alguien") }, required: ["que"] } },
    { name: "corregir", description: "Corrige, completa o anula el último registro, o uno de antes si lo nombran: «no, eran tres», «lo de la mora eran dos», «no era atún, era durazno», «borra eso», «costaron 45».",
      parameters: { type: "OBJECT", properties: { que: S("completar = agregar un dato que faltaba", { enum: ["anular", "cambiar", "completar"] }), total: N("Lo que costó en dólares"), proveedor: S("Quién lo trajo o vendió"), pagado_con: S("Cómo se pagó", { enum: ["caja", "efectivo guardado", "transferencia", "tarjeta", "queda por pagar"] }), sale_de: S("De dónde trajeron lo que prepararon"), fecha: S("Cuándo fue de verdad: «ayer», «el lunes»"), items: items("Solo lo que cambia, con la cantidad correcta. Si el producto era otro: el equivocado con cantidad 0 y el correcto con la suya", true), de: S("Lugar de origen correcto"), a: S("Lugar de destino correcto"), responsable: S("Nombre correcto"), observacion: S("Texto correcto"), agregar: B("true si es un producto más y no un cambio"), motivo: S("Por qué se anula"), confirmado: B("true solo si ya confirmaron") }, required: ["que"] } },
    { name: "responsable", description: "Anota quién es la persona responsable de lo que se acaba de registrar. Úsala SIEMPRE que contesten a tu pregunta «¿Quién…?», con la palabra tal como la oíste aunque no parezca un nombre: la herramienta sabe quién es del equipo. También si alguien se presenta («soy …»).", parameters: { type: "OBJECT", properties: { nombre: S("Solo el nombre que acaban de decir, o «el mismo». En una entrega: quién la recibe"), envia: S("En una entrega: quién la envió o la entregó, si lo dicen") } } },
    { name: "gasto", description: "Anota un gasto o pago que NO es un producto de la lista: taxi, sueldos, almuerzos, arriendo, luz, gas, arreglos. Si compraron algo que se guarda (fruta, leche, vasos, limpieza) usa registrar con tipo entrada y su total.", parameters: { type: "OBJECT", properties: { detalle: S("En qué fue: «taxi», «día trabajado de Luis», «gas»"), total: N("Dólares: «cinco con cincuenta» = 5.5"), pagado_con: S("Cómo se pagó, SOLO si lo dijeron", { enum: ["caja", "efectivo guardado", "transferencia", "tarjeta", "queda por pagar"] }), proveedor: S("A quién se le pagó, si lo dicen"), fecha: S("Solo si no fue hoy: «ayer» o AAAA-MM-DD"), responsable: resp, observacion: S("Detalle que dieron"), confirmado: B("true solo si ya dijeron que sí") }, required: ["detalle", "total"] } },
    { name: "cierre_caja", description: "Cierra la caja de un local: «vendimos 540, en la caja hay 320 y 210 en transferencias». La diferencia la calcula el sistema.", parameters: { type: "OBJECT", properties: { venta: N("Lo que dice el sistema que se vendió en el día"), efectivo: N("Todo el efectivo contado en la caja, con el fondo"), transferencias: N("Lo que entró por transferencias (0 si dicen que no hubo)"), fondo: N("Con cuánto empezó la caja, solo si lo dicen"), gastos: N("Gastos pagados con la caja ese día, solo si lo dicen"), queda: N("Cuánto se deja de fondo, solo si lo dicen"), compras_con_caja: B("Solo cuando ya contestaron si las compras de ese día se pagaron con la caja"), lugar: S("Local que cierra, si lo dicen"), fecha: S("Solo si no es de hoy: «ayer» o AAAA-MM-DD"), responsable: resp, observacion: S("Detalle que dieron"), confirmado: B("true solo si ya dijeron que sí") } } },
    { name: "oficina", description: "Contesta las preguntas de los dueños: ventas, gastos, ganancias, caja, cuentas, precios de compra, la página web, y las que cruzan la bodega con la contabilidad. Tarda unos segundos.", parameters: { type: "OBJECT", properties: { pregunta: S("La pregunta completa, con el período y el producto tal como los dijeron") }, required: ["pregunta"] } },
    { name: "avisar", description: "Deja un aviso a otro lugar o a todos: «avisa a producción que ya no hay gas».", parameters: { type: "OBJECT", properties: { texto: S("El aviso, completo y claro"), para: { type: "ARRAY", items: { type: "STRING" }, description: "Lugares; vacío = todos" }, nivel: S("", { enum: ["normal", "urgente"] }), responsable: resp }, required: ["texto"] } },
    { name: "alarma", description: "Aviso con hora: «avísame en veinte minutos que saque la crema», «¿cuánto falta?», «quita la alarma».", parameters: { type: "OBJECT", properties: { accion: S("", { enum: ["poner", "quitar", "ver"] }), minutos: N("«en media hora» = 30"), hora: S("«a las tres» = 15:00"), que: S("Qué hacer") }, required: ["accion"] } },
    { name: "medida", description: "Cuánto trae un empaque o a cuánto equivale: «¿cuánto trae la caja de Oreo?», «¿cuántas fundas son cinco kilos?». También lo aprende: «la caja de Oreo trae doce fundas».", parameters: { type: "OBJECT", properties: { producto: S("Producto"), medida: S("El empaque o la medida que dijeron"), cantidad: N("Si preguntan por una cantidad: «cinco kilos» = 5"), en: S("En qué lo quieren saber, o en qué dijeron lo que trae: kilos, fundas"), cuanto_trae: N("Solo si están diciendo cuánto trae"), confirmado: B("true solo si ya dijeron que sí") }, required: ["producto"] } },
    { name: "producto_nuevo", description: "Agrega a la lista un producto que no existe, solo después de que la persona diga que sí.", parameters: { type: "OBJECT", properties: { nombre: S("Nombre"), unidad: S("", { enum: ["kilos", "litros", "unidades"] }), empaque: S("En qué viene, si lo dicen"), cuanto_trae: N("Cuánto trae ese empaque") }, required: ["nombre", "unidad"] } },
    { name: "estoy_en", description: "Cambia el lugar donde está este equipo: «estoy en producción», «ahora vamos a la bodega».", parameters: { type: "OBJECT", properties: { lugar: lug("Lugar") }, required: ["lugar"] } },
    { name: "recordar", description: "Lo que te enseñan: «recuerda que la mora va al congelador», «a la chantilly le decimos la blanca», «¿qué sabes de…?», «olvida eso».", parameters: { type: "OBJECT", properties: { accion: S("", { enum: ["guardar", "buscar", "olvidar"] }), texto: S("Lo que dijeron, completo") }, required: ["accion"] } },
    { name: "terminar", description: "Cierra la conversación cuando se despiden: «gracias Rex», «eso es todo», «listo».", parameters: { type: "OBJECT", properties: {} } }
  ];
  return cuales ? T.filter(t => cuales.includes(t.name)) : T;
}
