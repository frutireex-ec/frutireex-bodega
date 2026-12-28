/* Rex · lo que hay en cada lugar, al momento: una página por lugar con todos sus productos, y la ficha de cada producto.
   Solo dibuja. Lo que se toca aquí pasa por las mismas herramientas que la voz (main.js). */
import { base, enEmpaques, num, norm, CAP, lista, r3 } from "./lenguaje.js";
import { minimo, bajos, diaDe, horaDe } from "./motor.js";
import { CATS } from "./catalogo.js";
import { icono } from "./iconos.js";

const EPS = 0.0005, esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cuando = t => { const h = diaDe(Date.now()), d = diaDe(t); return (d === h ? "hoy " : d === diaDe(Date.now() - 86400000) ? "ayer " : d.slice(8, 10) + "/" + d.slice(5, 7) + " ") + horaDe(t); };

/* Cómo está un producto en un lugar */
export function estadoDe(p, l, st) {
  let v = st.stock[l.id][p.id]; const m = minimo(p, l);
  if (v != null && v < EPS && !st.conteos[l.id][p.id] && !st.visto[l.id][p.id]) v = null; /* solo se sabe que salió: nadie contó cuánto había */
  if (v == null) return { k: "nose", txt: "Sin contar", v, m };
  if (v < -EPS) return { k: "rojo", txt: "Salió más de lo anotado: hay que contar", v, m };
  if (v <= EPS) return { k: "cero", txt: "No hay", v, m };
  if (m > 0 && v < m - EPS) return { k: "bajo", txt: "Bajo el mínimo", v, m };
  if (m > 0 && v < m * 2 - EPS) return { k: "cerca", txt: "Se está acabando", v, m };
  return { k: "bien", txt: "Bien", v, m };
}
/* Los productos que van en un lugar: los de su recorrido y cualquier otro que haya llegado ahí */
export function delLugar(l, st) { return Object.values(st.prods).filter(p => p.act !== false && ((p.ruta || []).includes(l.tipo) && !(l.tipo === "bodega" && p.prep) || Math.abs(st.stock[l.id][p.id] || 0) > EPS)); }
const FAMILIA = { produccion: { prep: "Preparado aquí", fruta: "Fruta lavada y picada", base: "Materia prima", choco: "Cobertura" }, local: { prep: "Crema, chocolate y dulces", top: "Barra de toppings" }, bodega: { fruta: "Fruta que llega del proveedor", base: "Materia prima" } };
const ORDEN = { produccion: ["prep", "fruta", "base", "choco"], local: ["fruta", "prep", "choco", "top", "chill", "bebida", "desc"] };
export function familias(l) { const o = ORDEN[l.tipo] || []; return CATS.slice().sort((a, b) => { const x = o.indexOf(a[0]), y = o.indexOf(b[0]); return (x < 0 ? 50 + CATS.indexOf(a) : x) - (y < 0 ? 50 + CATS.indexOf(b) : y); }).map(([k, n]) => [k, (FAMILIA[l.tipo] || {})[k] || n]); }

/* La cantidad en sus dos medidas: «4 baldes» y abajo «45,4 kg» */
export function dosFormas(p, v, l, H) { const a = H.cuanto(p, v, l.id), b = base(p, v), e = enEmpaques(p, v), otra = norm(a) === norm(b) ? (e && norm(e) !== norm(b) && !/^0/.test(e) ? e : "") : b; return [Math.abs(v) <= EPS ? "0" : a, Math.abs(v) <= EPS ? "" : otra]; }
const enCamino = (st, p, l) => r3(st.transito.filter(t => t.a === l).reduce((s, t) => s + t.queda.filter(q => q.p === p).reduce((z, q) => z + q.q, 0), 0));

function tarjeta(p, l, st, H, app) {
  const e = estadoDe(p, l, st), cam = enCamino(st, p.id, l.id), [a, b] = e.v == null ? ["", ""] : dosFormas(p, e.v, l, H), c = (app.cambios || {})[l.id + "|" + p.id], nuevo = c && Date.now() - c.t < 90000;
  return `<button type="button" class="tarj e-${e.k}${nuevo ? " cambio" : ""}${app.ficha === p.id ? " abierta" : ""}" data-a="ficha" data-p="${esc(p.id)}" data-l="${esc(l.id)}">${icono(p.id, "dib")}<span class="nom">${esc(p.n)}</span>${e.v == null ? `<span class="cant nose">Sin contar</span>` : `<span class="cant">${esc(a)}</span>${b ? `<small>${esc(b)}</small>` : ""}`}${e.m > 0 && e.v != null ? `<span class="nivel"><i style="width:${Math.max(e.v > EPS ? 4 : 0, Math.min(100, e.v / (e.m * 4) * 100)).toFixed(0)}%"></i></span>` : ""}${["bajo", "cero", "cerca", "rojo"].includes(e.k) ? `<span class="aviso">${e.k === "bajo" ? "Mínimo " + esc(H.cuanto(p, e.m, l.id)) : e.k === "rojo" ? "Hay que contar" : esc(e.txt)}</span>` : ""}${cam ? `<span class="llega">Vienen ${esc(H.cuanto(p, cam, l.id))}</span>` : ""}${nuevo ? `<span class="mas">${c.d > 0 ? "+" : "−"}${esc(H.cuanto(p, Math.abs(c.d), l.id))}</span>` : ""}</button>`;
}

export const hace = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `hace ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? "día" : "días"}`; };
/* De dónde sale y a dónde va, como un letrero con el color de cada lugar: «Bodega ▸ Producción». El otro lugar va fuerte y el de aquí, suave: es lo que hay que mirar */
export function tramo(de, a, cfg, cl, aqui = "") {
  const L = x => typeof x === "string" ? cfg.lugares.find(l => l.id === x) : x, p = (x, k) => { const l = L(x); return `<span class="${k} ${l && l.id ? cl(l, cfg) : "t-fuera"}${l && l.id && l.id === aqui ? " aqui" : ""}">${esc((l && l.n) || "")}</span>`; };
  return `<span class="tramo">${p(de, "sale")}<span class="oculto"> a </span>${p(a, "entra")}</span>`;
}
const quien = (id, v, t) => `<button class="b m falta" data-a="pideNombre" data-id="${esc(id)}" data-v="${v}" data-aqui="1">${t}</button>`;
/* Lo que se está moviendo, por lo que hay que hacer: primero lo que hay que aceptar. Cada fila dice de dónde a dónde, quién, qué y desde cuándo */
function moviendo(st, l, H, cfg, cl) {
  const viene = st.transito.filter(t => t.a === l.id), va = st.transito.filter(t => t.de === l.id), piden = st.pedidos.filter(x => x.de === l.id), pide = st.pedidos.filter(x => x.a === l.id), dif = st.diferencias.filter(d => d.a === l.id || d.de === l.id), Q = q => CAP(H.resumenItems(q)), D = t => `a las ${horaDe(t)} (${hace(t)})`, orden = x => cfg.lugares.findIndex(z => z.id === x);
  const rc = H.recadosDe(l.id), color = id => { const z = cfg.lugares.find(x => x.id === id); return z ? cl(z, cfg) : ""; };
  const fila = (clase, de, a, nom, hizo, que, det, obs, bs) => { const otro = typeof de === "string" && de !== l.id ? de : typeof a === "string" && a !== l.id ? a : ""; return `<li class="${clase} ${color(otro)}"><div><p class="qn">${tramo(de, a, cfg, cl, l.id)}<span><b>${esc(nom || "Alguien")}</b> ${hizo}</span></p><p class="qq">${esc(que)}</p><small>${det}</small>${obs ? `<p class="qo">${esc(CAP(obs))}</p>` : ""}</div>${bs ? `<div class="bs">${bs}</div>` : ""}</li>`; };
  const grupo = (k, titulo, v) => v.length ? `<section class="mv ${k}"><h3>${titulo} <b>${v.length}</b></h3><ul class="lista moviendo">${v.join("")}</ul></section>` : "";
  return grupo("resuelve", "No llegó completo", dif.map(d => { const tr = st.movs.find(m => m.id === d.id), e = st.movs.find(m => m.id === d.envio); return `<li class="dif"><div><p class="qn">${tramo(d.de, d.a, cfg, cl, l.id)}</p><p class="qq">Falta ${esc(H.resumenItems(d.items))} ${esc(H.habla(d.a).en)}</p><small>${[e && e.ev.resp ? "Lo envió " + esc(e.ev.resp) : "", tr && tr.ev.resp ? "lo recibió " + esc(tr.ev.resp) : ""].filter(Boolean).join(", ")}</small></div><div class="bs"><button class="b m" data-a="dif" data-id="${esc(d.id)}" data-v="vuelve">Vuelve</button><button class="b m" data-a="dif" data-id="${esc(d.id)}" data-v="llego">Sí llegó</button><button class="b m r" data-a="dif" data-id="${esc(d.id)}" data-v="perdido">Se perdió</button></div></li>`; }))
  + grupo("acepta", "Por aceptar", viene.slice().sort((x, y) => orden(x.de) - orden(y.de) || x.t - y.t).map(t => fila("va", t.de, l.id, t.resp, "envió", Q(t.queda), `Salió ${D(t.t)}${t.para ? ", para " + esc(t.para) : ""}`, t.obs, `<button class="b m p" data-a="llego" data-id="${esc(t.id)}">Ya llegó</button><button class="b m" data-a="novedad" data-id="${esc(t.id)}">Llegó con novedad</button>`))
    .concat(rc.map(e => fila("va compra", { n: e.prov || "Proveedor" }, l.id, "Contabilidad", "pregunta si ya entró", Q(e.items), `Lo anotaron ${D(e.t)}`, "", `<button class="b m p" data-a="recEntro" data-id="${esc(e.id)}">Ya entró</button><button class="b m" data-a="recNo" data-id="${esc(e.id)}">No va a entrar</button>`))))
  + grupo("envia", "Por enviar", piden.slice().sort((x, y) => orden(x.a) - orden(y.a) || x.t - y.t).map(x => fila("pide", l.id, x.a, x.resp, "solicita", Q(x.queda), `Lo pidió ${D(x.t)}`, x.obs, `<button class="b m p" data-a="despachar" data-id="${esc(x.id)}">Enviar${x.resp ? " a " + esc(x.resp.split(" ")[0]) : ""}</button><button class="b m" data-a="quitar_pedido" data-id="${esc(x.id)}">Quitar</button>${x.resp ? "" : quien(x.id, "responsable", "¿Quién lo pide?")}`)))
  + grupo("espera", "Falta que lo acepten", va.map(t => fila("sale", l.id, t.a, t.resp, "envió", Q(t.queda), `Salió ${D(t.t)}${t.para ? ", para " + esc(t.para) : ""}`, t.obs, t.resp ? "" : quien(t.id, "responsable", "¿Quién lo envió?"))))
  + grupo("espera", "Falta que lo manden", pide.map(x => fila("sale", x.de, l.id, x.resp, "pidió", Q(x.queda), CAP(D(x.t)), x.obs, `${x.resp ? "" : quien(x.id, "responsable", "¿Quién lo pide?")}<button class="b m" data-a="quitar_pedido" data-id="${esc(x.id)}">Quitar</button>`)));
}

/* «?» Falta aquí: lo que explica el signo de la pestaña. Cada cosa lleva a donde se resuelve */
const faltaHTML = f => f.length ? `<div class="quefalta" role="group" aria-label="Lo que falta aquí"><span class="qm" aria-hidden="true">?</span><ul>${f.map(x => `<li><button type="button" class="f-${x.k}" data-a="verFalta" data-k="${x.k}">${esc(x.txt)}</button></li>`).join("")}</ul></div>` : "";
/* La página de un lugar */
export function lugar(app, H, id, cl) {
  const st = H.estado(), cfg = app.cfg, l = cfg.lugares.find(x => x.id === id); if (!l) return "";
  const todos = delLugar(l, st), q = norm(app.buscaL || ""), es = new Map(todos.map(p => [p.id, estadoDe(p, l, st)])), n = k => todos.filter(p => k.includes(es.get(p.id).k)).length;
  const F = { todo: ["Todo", todos.length, () => true], hay: ["Con existencia", n(["bien", "cerca", "bajo"]), e => ["bien", "cerca", "bajo"].includes(e.k)], falta: ["Falta o se acaba", n(["bajo", "cero", "cerca", "rojo"]), e => ["bajo", "cero", "cerca", "rojo"].includes(e.k)], nose: ["Sin contar", n(["nose"]), e => e.k === "nose"] }, f = F[app.verL] ? app.verL : "todo";
  const ps = todos.filter(p => q ? norm(p.n + " " + (p.sin || []).join(" ")).includes(q) : F[f][2](es.get(p.id))), con = Object.values(st.conteos[l.id]), ult = con.sort((a, b) => b.t - a.t)[0];
  const grupos = familias(l).map(([k, nom]) => { const g = ps.filter(p => (p.cat || "otro") === k); return g.length ? `<section class="estante"><h3>${esc(nom)}</h3><div class="tarjetas">${g.map(p => tarjeta(p, l, st, H, app)).join("")}</div></section>` : ""; }).join("");
  const sin = F.nose[1], oct = l.tipo === "bodega" && sin > 10;
  return `<section class="sec lug ${cl(l, cfg)}"><header class="cabeza"><div><h2>${esc(l.n)}</h2><p>${F.hay[1]} de ${todos.length} productos con existencia. ${ult ? `Último conteo ${cuando(ult.t)}${ult.resp ? ", " + esc(ult.resp) : ""}.` : "Todavía no se ha contado."}</p></div></header>
${faltaHTML(H.falta(l.id))}${moviendo(st, l, H, cfg, cl)}
<div class="filtros"><div class="segm" role="group" aria-label="Qué mostrar">${Object.keys(F).map(k => `<button type="button" data-a="verL" data-v="${k}" aria-pressed="${!q && f === k}">${F[k][0]} <b>${F[k][1]}</b></button>`).join("")}</div><label class="oculto" for="bl">Buscar en ${esc(l.n)}</label><input class="busca" id="bl" type="search" data-i="buscaL" placeholder="Buscar: galletas, cucharitas…" value="${esc(app.buscaL || "")}"></div>
${oct && f !== "falta" && !q ? `<div class="vacio fila"><p>Faltan ${sin} productos por contar. Puedes empezar con el conteo del 23 de octubre y después corregir lo que haya cambiado.</p><button class="b" data-a="cargarOct">Cargar ese conteo</button></div>` : ""}
${grupos || `<p class="vacio">${q ? "Aquí no hay ningún producto con ese nombre." : f === "falta" ? "Nada por debajo del mínimo." : f === "hay" ? "Todavía no hay nada anotado aquí. Cuéntale a Rex lo que hay o usa la pestaña Conteo." : "Ya se contó todo."}</p>`}</section>`;
}

/* Todo lo de un producto: cuánto hay en cada lugar, qué se puede hacer y lo último que pasó */
const HACER = [["contar", "Contar"], ["envio", "Mandar"], ["pedido", "Pedir"], ["entrada", "Entró"], ["merma", "Se dañó"]];
export function ficha(app, H, cl) {
  const st = H.estado(), cfg = app.cfg, p = H.producto(app.ficha); if (!p) return ""; const l = cfg.lugares.find(x => x.id === (app.fichaL || app.lugar)) || cfg.lugares[0], e = estadoDe(p, l, st), [a, b] = e.v == null ? ["Sin contar", ""] : dosFormas(p, e.v, l, H), c = st.conteos[l.id][p.id], k = app.hacer;
  const ms = st.movs.filter(m => [m.ev.de, m.ev.a, m.ev.en, m.envio && m.envio.a, m.envio && m.envio.de].includes(l.id) && (m.ev.items || []).concat(m.ev.usa || [], m.envio && !m.ev.items ? m.envio.items : []).some(i => i.p === p.id)).slice(-7).reverse();
  const med = [...new Set([...(p.e || []).filter(x => x[1] !== 1 || p.u === "u").map(x => x[0]), p.u === "u" ? "unidad" : p.u === "kg" ? "kilo" : "litro", ...(p.u === "kg" ? ["libra"] : [])])]; if (l.tipo === "local" && p.u === "kg") med.sort((x, y) => (y === "kilo") - (x === "kilo"));
  const otros = cfg.lugares.filter(x => x !== l), nat = (r => { const i = r.indexOf(l.tipo), t = k === "pedido" ? r[i - 1] : r[i + 1]; return (otros.find(x => x.tipo === t) || otros[0]).id; })(p.ruta || []);
  return `<div class="cab ${cl(l, cfg)}">${icono(p.id, "dib")}<div><h2>${esc(p.n)}</h2><p>${esc(l.n)}</p></div><button type="button" class="cerrar" data-a="cerrarFicha" aria-label="Cerrar">×</button></div>
<div class="cuerpo"><p class="grande e-${e.k}">${esc(a)}${b ? `<small>${esc(b)}</small>` : ""}</p><p class="nota">${[e.k === "bien" ? "" : e.k === "nose" ? "Nadie lo ha contado ni movido aquí" : e.txt, e.m > 0 ? "Mínimo " + H.cuanto(p, e.m, l.id) : "", c ? `Contado ${cuando(c.t)}${c.resp ? " por " + c.resp : ""}` : ""].filter(Boolean).map(x => esc(x) + ".").join(" ")}</p>
<ul class="otros">${otros.map(x => { const v = estadoDe(p, x, st).v; return `<li><button type="button" data-a="ficha" data-p="${esc(p.id)}" data-l="${esc(x.id)}" data-fija="1"><span class="eti ${cl(x, cfg)}">${esc(x.n)}</span>${v == null ? "sin contar" : esc(H.cuanto(p, v, x.id))}</button></li>`; }).join("")}</ul>
<div class="segm hacer" role="group" aria-label="Qué quieres anotar">${HACER.map(([v, t]) => `<button type="button" data-a="hacer" data-v="${v}" aria-pressed="${k === v}">${t}</button>`).join("")}</div>
${k ? `<form class="rapido" data-f="rapido" data-p="${esc(p.id)}" data-l="${esc(l.id)}"><div class="r"><label>${k === "contar" ? "Cuánto hay" : "Cuánto"}<input name="cantidad" inputmode="decimal" autocomplete="off" required></label><label>Medida<select name="medida">${med.map(x => `<option>${esc(x)}</option>`).join("")}</select></label></div>${k === "envio" || k === "pedido" ? `<label>${k === "envio" ? "Para" : "A quién se le pide"}<select name="otro">${otros.map(x => `<option value="${esc(x.id)}" ${x.id === nat ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label>` : ""}${k === "entrada" ? `<label>Quién lo entrega (proveedor o persona)<input name="proveedor" autocomplete="off"></label>` : ""}<label>${{ entrada: "Quién lo recibe", envio: "Quién lo envía", pedido: "Quién lo pide", contar: "Quién contó" }[k] || "Responsable"}<input name="responsable" list="dl-per" autocomplete="off" required></label><label>Observación<input name="observacion" autocomplete="off"></label><button class="b p">Guardar</button></form>` : ""}
<h3>Lo último aquí</h3>${ms.length ? `<ul class="hist">${ms.map(m => `<li><time>${cuando(m.t)}</time>${esc(CAP(H.describir(m, true)))}${(f => f ? `<small>${esc(CAP(f.replace(/^responsable, /, "")))}</small>` : `<small>${m.ev.auto ? "nadie lo confirmó" : "sin responsable"}</small>`)(H.firmas(m))}${H.cambios(m.ev).map(c => `<span class="cam">${esc(CAP(H.cambioTxt(c)))}.</span>`).join("")}</li>`).join("")}</ul>` : `<p class="nota">Sin movimientos todavía.</p>`}</div>`;
}
