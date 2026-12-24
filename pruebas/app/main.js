/* Rex · Bodega, Producción y Locales. Une todo: datos, voz, agentes, hoja de Google y pantalla. */
import { abrirGuardado } from "./guardado.js";
import { crearNube, leerEnlace, hacerEnlace, filasHoja, tablaInventario } from "./nube.js";
import { crearHerramientas } from "./herramientas.js";
import { crearAgentes } from "./agentes.js";
import { crearMicrofono, crearParlante } from "./audio.js";
import { crearVivo } from "./vivo.js";
import { crearDespertador, dictar } from "./despertador.js";
import { abrirChat, relevantes, huella, MIME, ext } from "./whatsapp.js";
import { PRODUCTOS, LUGARES, PREPARACIONES, CATS, CONTEO_BODEGA, paraHoja, lugaresDeHoja, personasDeHoja, productosDeHoja } from "./catalogo.js";
import { diaDe } from "./motor.js";
import { numero, norm, CAP, r3 } from "./lenguaje.js";
import { diaDeEjemplo, sinEscribir } from "./practica.js";
import { abrirMapa } from "./mapa.js";
import * as V from "./pantalla.js";
import IMG from "./imagenes.js";
import qrcode from "qrcode-generator";
import orquestador from "../agentes/orquestador.md"; import voz from "../agentes/voz.md"; import bodega from "../agentes/bodega.md"; import produccion from "../agentes/produccion.md"; import local from "../agentes/local.md"; import compras from "../agentes/compras.md"; import conteos from "../agentes/conteos.md"; import auditor from "../agentes/auditor.md"; import caja from "../agentes/caja.md";

const { $, $$, esc } = V, VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "desarrollo", MIN = 60000;
const ls = { leer: (k, d) => { try { const v = localStorage.getItem("rex-b-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, poner: (k, v) => { try { localStorage.setItem("rex-b-" + k, JSON.stringify(v)); } catch (e) {} } };

const app = window.rexApp = {
  cfg: { lugares: LUGARES, productos: PRODUCTOS, personas: [], preps: PREPARACIONES, autoHoras: 12, directo: false }, hoja: {}, eventos: [], lugar: ls.leer("lugar", ""), tab: "hoy", filtro: "", verTodo: false, soloHay: true, busca: "", ficha: "", fichaL: "", hacer: "", verL: "todo", buscaL: "", pide: null, cambios: {}, practica: /[?&]practica\b/.test(location.search),
  wa: {}, docs: { props: [] }, cont: { lista: "todo" }, equipo: ls.leer("equipo", ""), pref: Object.assign({ manos: false, volumen: 1, ruido: "SI" }, ls.leer("pref", {})), mano: [], hojaUrl: ls.leer("hojaUrl", "")
};
let store, nube, H, A, mic, bocina, vivo, desp, nMax = 0, subiendo = null, tSubir = 0, tInv = 0, invN = -1, invH = null, invT = 0, guardo = false, ultimoUso = Date.now(), dictando = false;

/* ───────────── Arranque ───────────── */
async function iniciar() {
  if (!app.equipo) { app.equipo = "Equipo " + Math.random().toString(36).slice(2, 5).toUpperCase(); ls.poner("equipo", app.equipo); }
  const nuevo = leerEnlace(location.hash); if (nuevo) { ls.poner("conexion", nuevo); try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
  store = await abrirGuardado(); app.eventos = (await store.todos()).sort((a, b) => a.t - b.t); nMax = (await store.leer("n")) || 0;
  nube = crearNube({ conexion: ls.leer("conexion", null), disp: () => app.equipo, avisar: pintarNube }); const g = await store.leer("config"); if (g) aplicarConfig(g);
  if (app.practica) { store = await abrirGuardado(null); sinEscribir(nube); app.eventos = diaDeEjemplo(app.cfg); }
  const ctx = { get cfg() { return app.cfg; }, eventos: () => app.eventos, guardar, lugar: () => app.lugar, ponerLugar, fuente: "voz", version: () => app.ver || 0 };
  H = crearHerramientas(ctx); A = crearAgentes({ skills: { orquestador, voz, bodega, produccion, local, compras, conteos, auditor, caja }, ctx, nube, H }); mic = crearMicrofono(); bocina = crearParlante(); bocina.fijarVolumen(app.pref.volumen);
  vivo = crearVivo({ nube, agentes: A, mic, parlante: bocina, ajustes: () => Object.assign({}, app.hoja, { ambiente_ruidoso: app.pref.ruido }), al: enVivo }); desp = crearDespertador({ al: alDespertador }); Object.assign(app, { H, A, nube, mic, bocina, vivo, desp, store, guardar, sincronizar }); Object.defineProperty(app, "mapa", { get: () => mapa, configurable: true });
  document.body.innerHTML = V.armazon(app); escucharPantalla(); pintar(); reposo(); if (!desp.hay) $("#lib").hidden = true; $("[data-c=manos]").checked = !!app.pref.manos;
  if (!nube.conectada() && !ls.leer("solo", false) && !app.practica) document.body.insertAdjacentHTML("beforeend", V.conectarHTML());
  if (nube.conectada()) conectar(); if (app.pref.manos && desp.hay) manosLibres(true, true); setInterval(latido, 5000); setInterval(ondas, 90); document.addEventListener("visibilitychange", () => { if (!document.hidden) latido(true); }); addEventListener("online", () => latido(true)); store.enMemoria && !app.practica && brindis("Este navegador no guarda datos (¿ventana privada?). Lo que registres se sube a la hoja, pero no queda en este equipo.", true);
}
function aplicarConfig(c) {
  const l = lugaresDeHoja(c.lugares), p = productosDeHoja(c.productos); app.hoja = c.ajustes || {}; if (l.length) app.cfg.lugares = l; if (p.length) app.cfg.productos = p; app.cfg.personas = personasDeHoja(c.personas); app.cfg.autoHoras = numero(app.hoja.horas_sin_confirmar) == null ? 12 : numero(app.hoja.horas_sin_confirmar); app.cfg.directo = /^no$/i.test(app.hoja.confirmar_llegada || ""); app.ver = (app.ver || 0) + 1;
  if (app.lugar && !app.cfg.lugares.some(x => x.id === app.lugar)) app.lugar = ""; if (c.hoja) { app.hojaUrl = "https://docs.google.com/spreadsheets/d/" + c.hoja + "/edit"; ls.poner("hojaUrl", app.hojaUrl); }
}
async function conectar(avisa) {
  let r = await nube.pedir("hola", {}); if (r.error === "equipo") { document.body.insertAdjacentHTML("beforeend", V.conectarHTML("El enlace guardado ya no sirve. Pide uno nuevo en la pestaña «Conexión» de la hoja.")); return; } if (!r.ok) { if (avisa) brindis(r.msj, true); return; }
  if (!r.productos.length || !r.lugares.length) { await nube.pedir("sembrar", paraHoja()); r = await nube.pedir("hola", {}); if (!r.ok) return; }
  if (!app.practica) await epoca(r);
  const antes = JSON.stringify(app.cfg.lugares); aplicarConfig(r); store.escribir("config", { lugares: r.lugares, personas: r.personas, productos: r.productos, ajustes: r.ajustes, hoja: r.hoja }); H.limpiar(); if (antes !== JSON.stringify(app.cfg.lugares)) { document.body.innerHTML = V.armazon(app); listasDe = ""; mapa = null; escucharPantalla(); reposo(); $("[data-c=manos]").checked = !!app.pref.manos; if (!desp.hay) $("#lib").hidden = true; } pintar(); await sincronizar(); vivo.preparar().catch(() => {}); if (avisa) brindis("Equipo conectado.");
}

/* ───────────── Guardar y sincronizar ───────────── */
/* Si la hoja se vació para empezar de cero, este equipo también: solo conserva lo que todavía no había subido. */
async function epoca(r) {
  if (!r.epoca) return false; const mia = await store.leer("epoca"); if (mia === r.epoca) return false; await store.escribir("epoca", r.epoca); if (!mia && !nMax) return false;
  app.eventos = pend(); nMax = 0; invN = -1; await store.soloEstos(app.eventos); await store.escribir("n", 0); await store.escribir("wa_vistos", []); H.limpiar(); app.ver = (app.ver || 0) + 1; pintar(); return true;
}
function guardar(evs) {
  evs.forEach(e => { e.creado = Date.now(); Object.keys(e).forEach(k => e[k] === undefined && delete e[k]); app.eventos.push(e); }); store.poner(evs).catch(e => brindis("No se pudo guardar en este equipo: " + e.message, true)); ultimoUso = Date.now(); pintar(); clearTimeout(tSubir); tSubir = setTimeout(sincronizar, 700);
}
async function sincronizar() {
  if (!nube.conectada() || app.practica) return; if (subiendo) return subiendo.then(() => pend().length ? sincronizar() : null);
  subiendo = (async () => {
    for (let v = 0; v < 6; v++) {
      const p = pend().slice(0, 200), r = p.length ? await nube.pedir("guardar", { desde: nMax, eventos: p.map(e => Object.assign({}, e, { filas: filasHoja(e, H) })) }) : await nube.pedir("traer", { desde: nMax }); if (!r.ok) break; if (await epoca(r)) continue;
      if (r.asignados) p.forEach(e => { if (r.asignados[e.id]) e.n = r.asignados[e.id]; }); if (p.length) { guardo = true; await store.poner(p); } if (r.inv !== undefined) invH = r.inv; const n = juntar(r.nuevos || []); if (r.n != null && !(r.nuevos && r.nuevos.length >= 1500)) nMax = Math.max(nMax, r.n); else if (r.nuevos && r.nuevos.length) nMax = Math.max(nMax, ...r.nuevos.map(e => e.n)); await store.escribir("n", nMax); if (n || p.length) { H.limpiar(); app.ver = (app.ver || 0) + 1; pintar(); } if (!pend().length && nMax >= (r.n || 0)) break;
    }
    /* la pestaña «Inventario» la escribe el equipo que registró; si ese se apagó antes, otro lo hace un rato después */
    if (!pend().length && nMax !== invN && nube.estado.ok && !tInv) { const mio = guardo || invH == null, tarde = invH != null && invH < nMax; if (!tarde && !mio) { invN = nMax; invT = 0; } else if (mio || (invT && Date.now() - invT > 40000)) { guardo = false; invT = 0; tInv = setTimeout(() => { tInv = 0; subirInventario(); }, 4000); } else if (!invT) invT = Date.now(); }
  })().catch(e => console.error(e)).finally(() => { subiendo = null; pintarNube(); }); return subiendo;
}
const pend = () => app.practica ? [] : app.eventos.filter(e => !e.n);
function juntar(nuevos) { const por = new Map(app.eventos.map(e => [e.id, e])); let k = 0; const poner = []; nuevos.forEach(e => { const y = por.get(e.id); if (y) { if (!y.n) { y.n = e.n; poner.push(y); } } else { app.eventos.push(e); poner.push(e); k++; } }); if (poner.length) store.poner(poner); return k; }
async function subirInventario() { if (pend().length) return; const n = nMax, t = tablaInventario(H, app.cfg, CATS); if (!t.filas.length && n > 0 && invN < 0) return; const r = await nube.pedir("inventario", { n, cab: t.cab, filas: t.filas }); if (r.ok) invN = n; }
let ult = 0, tPinta = 0; function latido(ya) { if (!nube || !nube.conectada()) return; const activo = Date.now() - ultimoUso < 10 * MIN, cada = document.hidden ? 2 * MIN : activo ? 5000 : 20000; if (ya === true || Date.now() - ult > cada - 500) { ult = Date.now(); sincronizar(); if (app.pref.manos || activo) vivo.preparar().catch(() => {}); } if (Date.now() - tPinta > 20000 && (app.tab === "hoy" || app.tab.startsWith("lugar:"))) { tPinta = Date.now(); pintar(); } }

/* ───────────── Pantalla ───────────── */
let pidio = 0; function pintar() { if (pidio) return; pidio = requestAnimationFrame(() => { pidio = 0; dibujar(); }); setTimeout(() => { if (pidio) { cancelAnimationFrame(pidio); pidio = 0; dibujar(); } }, 200); }
/* Lo que cambió desde el último dibujo, aunque lo haya registrado otro equipo: se resalta un momento en la tarjeta del producto */
let estAntes = null; function notarCambios(st) {
  if (st === estAntes) return; const a = estAntes, t = Date.now(); estAntes = st; if (!a) return; app.cfg.lugares.forEach(l => { const x = a.stock[l.id] || {}, y = st.stock[l.id] || {}; Object.keys(y).forEach(p => { const d = r3((y[p] || 0) - (x[p] || 0)); if (Math.abs(d) > 0.0005) app.cambios[l.id + "|" + p] = { t, d }; }); });
}
function dibujar(forzar) {
  const h = $("#hoja"); if (!h) return; const au = A.auditoria().filter(x => x.nivel > 1), poner = (b, n) => { if (b) { b.hidden = !n; b.textContent = n; } }; poner($("#nhoy"), au.length); $$("[data-nl]").forEach(b => poner(b, au.filter(x => x.l === b.dataset.nl).length)); pintarNube(); notarCambios(H.estado()); cajon();
  const m = $("#mapa"), enMapa = app.tab === "mapa"; m.hidden = !enMapa; h.hidden = enMapa; if (mapa && !enMapa) mapa.visible(false); if (enMapa) { verMapa(); h.dataset.t = "mapa"; return; }
  const editando = h.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox"; if (!forzar && (editando || (app.tab === "hoy" && $("#amano .editor")))) return;
  if (!forzar && ["conteo", "ajustes", "agentes"].includes(app.tab) && h.dataset.t === app.tab) return; h.dataset.t = app.tab;
  const t = app.tab; listasYa(); ps().forEach(p => { p.lugares = app.cfg.lugares; }); h.innerHTML = t === "hoy" ? V.hoy(app, H, A) : t.startsWith("lugar:") ? V.lugar(app, H, t.slice(6)) : t === "inventario" ? V.inventario(app, H) : t === "whatsapp" ? V.whatsapp(app, H) : t === "facturas" ? V.facturas(app, H) : t === "conteo" ? V.conteo(app, H) : t === "agentes" ? V.agentes(app, H, A) : V.ajustes(app, { conectado: nube.conectada(), nubeTxt: nubeTxt(), hayDespertador: desp.hay, modelo: app.hoja.modelo_voz || "gemini-4-live", version: VERSION, porSubir: pend().length, lat: latencia() });
}
/* La ficha de un producto, al costado */
function cajon(forzar) { const c = $("#cajon"); if (!c) return; if (!app.ficha) { c.hidden = true; c.innerHTML = ""; return; } if (!forzar && c.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return; const y = c.scrollTop; listasYa(); c.innerHTML = V.ficha(app, H); c.hidden = false; c.scrollTop = y; }
let listasDe = ""; function listasYa() { const x = $("#listas"), h = V.listas(H, app.cfg); if (x && h !== listasDe) { x.innerHTML = h; listasDe = h; } }
/* El mapa 3D se crea la primera vez que se abre y después solo se actualiza */
let mapa = null; function verMapa() {
  const nuevo = !mapa; if (nuevo) mapa = abrirMapa({ marco: $("#mapa"), app, H, cl: V.cl, lento: () => vivo.abierta(), margen: () => app.ficha && innerWidth > 860 ? $("#cajon").offsetWidth : 0, alElegir: (p, l) => { app.ficha = p; app.fichaL = l; app.hacer = ""; cajon(true); } });
  if (app.mapaL) { if (!nuevo) mapa.lugar(app.mapaL); app.mapaL = ""; } mapa.visible(true); if (!nuevo) mapa.actualizar();
}
const ps = () => [...((app.wa && app.wa.props) || []), ...app.docs.props, ...app.mano], lista = w => w === "wa" ? app.wa.props : w === "docs" ? app.docs.props : app.mano;
const latencia = () => { const x = vivo ? vivo.latencias.filter(l => l.que === "contestar").slice(-12).map(l => l.ms).sort((a, b) => a - b) : []; return x.length ? (x[x.length >> 1] / 1000).toFixed(1).replace(".", ",") + " segundos" : ""; };
function nubeTxt() { const p = pend().length; if (!nube.conectada()) return "Sin conectar"; if (nube.estado.ok === false) return (nube.estado.msj || "Sin conexión") + (p ? `. ${p} por subir` : ""); return p ? `Subiendo ${p}` : "Guardado en la hoja"; }
function pintarNube() { const n = $("#nube"); if (!n || !nube) return; if (app.practica) { n.className = "nube"; n.firstElementChild.textContent = "Práctica: no se guarda"; return; } n.className = "nube " + (!nube.conectada() || nube.estado.ok === false ? "mal" : pend().length ? "va" : nube.estado.ok ? "ok" : ""); n.firstElementChild.textContent = nubeTxt(); n.title = nubeTxt(); }
let tB = 0; function brindis(t, mal) { const b = $("#brindis"); if (!b) return; b.textContent = t; b.className = "brindis" + (mal ? " mal" : ""); b.hidden = false; clearTimeout(tB); tB = setTimeout(() => { b.hidden = true; }, mal ? 7000 : 3500); }
function ponerLugar(l) { app.lugar = l; ls.poner("lugar", l); $$(".donde button").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === l)); if (!vivo || !vivo.abierta()) reposo(); app.cont.lugar = l; }

/* Rex: qué cara pone y qué dice el globo */
let iEj = 0, tEj = 0;
function cara(p) { $$(".muneco img").forEach(i => i.classList.toggle("va", i.dataset.p === p)); }
function globo(oyo, dice, chico) { const o = $("#oyo"), d = $("#dice"); if (!d) return; if (oyo !== undefined) { o.hidden = !oyo; o.textContent = oyo ? "Oí: " + oyo : ""; } if (dice !== undefined) { d.textContent = dice; d.classList.toggle("chico", !!chico); } const g = $(".globo"); g.scrollTop = g.scrollHeight; }
function como(b, t) { const c = $("#como"); if (c) c.innerHTML = (b ? `<b>${esc(b)}</b>` : "") + esc(t || ""); }
/* Se cerró la conversación y nadie dijo quién fue: queda la pregunta en la pantalla (y en «Por atender») */
function sinNombre(ids) { const v = (ids || []).filter(id => { const m = H.estado().movs.find(x => x.id === id); return m && !m.ev.resp; }); if (v.length) pedirNombre({ id: v.join(","), decir: v.length === 1 ? CAP(H.describir(H.estado().movs.find(x => x.id === v[0]), true)) + "." : `Quedaron ${v.length} registros sin nombre.` }, "¿Quién es el responsable?", true); }
function boton(t, corta) { const b = $("#hablar"); if (b) { b.textContent = t; b.classList.toggle("corta", !!corta); } }
function reposo() { const r = $(".rex"); if (!r) return; r.dataset.e = "apagado"; cara("apagado"); const l = app.cfg.lugares.find(x => x.id === app.lugar), ej = V.EJEMPLOS[l ? l.tipo : ""]; globo("", (l ? "Prueba a decir " : "Primero elige dónde está este equipo. Luego dime ") + ej[iEj % ej.length], true); boton("Hablar con Rex"); como(app.pref.manos && desp && desp.activo ? (desp.oyendo ? "Di «Oye Rex»" : "Un momento") : "", app.pref.manos && desp && desp.activo ? "o toca el botón" : matchMedia("(pointer:coarse)").matches ? "Toca el botón y habla" : "Toca el botón o la barra espaciadora"); clearTimeout(tEj); tEj = setTimeout(() => { iEj++; if ($(".rex").dataset.e === "apagado" && !dictando) reposo(); }, 9000); }
function enVivo(q, d) {
  const r = $(".rex"); if (!r) return; ultimoUso = Date.now();
  if (q === "estado") { r.dataset.e = d; clearTimeout(tEj); if (d === "conectando") { cara("oye"); globo("", "Un segundo…", true); boton("Cancelar", true); como("Conectando", ""); } else if (d === "escuchando") { cara("oye"); boton("Terminar", true); como("Te escucho", "Di «gracias Rex» para cerrar"); if ($("#dice").textContent === "Un segundo…") globo("", "Dime, ¿qué hacemos?"); } else if (d === "pensando") { como("Anotando", ""); } else if (d === "hablando") { cara("habla"); como("", ""); } }
  else if (q === "oyo") globo(d); else if (q === "dijo") globo(undefined, d, d.length > 170);
  else if (q === "herramienta") { if (d.r && d.r.id && d.r.ok) hecho(d.r); else if (d.r && !d.r.ok) cara("duda"); }
  else if (q === "falla") { const m = /quota|exhaust|429|limit/i.test(d.msj || "") || d.cod === 429 ? "Se acabó el cupo gratis de voz por ahora." : d.tipo === "sin_conexion" ? "Este equipo no está conectado a la hoja: la voz en vivo no puede abrir." : "No se pudo abrir la voz en vivo" + (d.msj ? " (" + String(d.msj).slice(0, 90) + ")" : "") + "."; console.warn("Voz en vivo:", d); app.ultimaFalla = { t: Date.now(), d }; porDictado(m); }
  else if (q === "corte") brindis("Se cortó la conversación. Toca «Hablar con Rex» para seguir.", true);
  else if (q === "fin") { sinNombre(A.olvidar()); if (d.porque !== "falla") setTimeout(() => { if (!vivo.abierta() && !dictando) reposo(); }, d.herr ? 6000 : 1200); r.dataset.e = "apagado"; boton("Hablar con Rex"); if (d.porque !== "falla") { cara("apagado"); como("", ""); } if (!app.pref.manos) setTimeout(() => { if (!vivo.abierta() && !app.pref.manos) mic.apagar(); }, 400); desp.seguir(); }
}
let tH = 0; function franja(html, ms) { const h = $("#hecho"); if (!h) return; h.innerHTML = html; h.hidden = false; clearTimeout(tH); const ir = () => { if (h.contains(document.activeElement)) { tH = setTimeout(ir, 8000); return; } h.hidden = true; }; tH = setTimeout(ir, ms); return h; }
/* Lo último que se registró, con «Deshacer». Si todavía no tiene responsable, ahí mismo se puede escribir. */
function hecho(r) {
  if (!r.id) return; const id = String(r.id).split(",")[0], m = H.estado().movs.find(x => x.id === id); if (r.falta === "responsable") { pedirNombre(r, r.pregunta, true); return; }
  const t = m ? CAP(H.describir(m, true)) + (m.ev.resp ? ", " + m.ev.resp : "") + "." : r.decir.replace(/^(Listo|Anotado): /, "").replace(/^./, c => c.toUpperCase()); franja(`<span>${esc(t)}</span>${m ? `<button type="button" data-a="pideNombre" data-id="${esc(id)}" data-v="anular" data-aqui="1">Deshacer</button>` : ""}`, 25000);
}
function pedirNombre(r, preg, callado) { if (!r.id) return; const ids = r.id; const h = franja(`<form data-f="nombre" data-h="responsable" data-id="${esc(ids)}"><span style="flex:1 1 100%">${esc(String(r.decir || "").replace(/^(Listo|Anotado): /, "").replace(/^./, c => c.toUpperCase()))} <b>${esc(preg)}</b></span><input name="n" list="dl-per" aria-label="${esc(preg)}" autocomplete="off" required><button>Anotar</button></form>`, callado ? 60000 : 40000); if (h && !callado && innerWidth > 860) $("input", h).focus(); }
function ondas() { const r = $(".rex"); if (!r || r.dataset.e === "apagado") return; const n = r.dataset.e === "hablando" ? bocina.nivel() * 4 : mic.nivel * 7; r.style.setProperty("--v", Math.min(1, n).toFixed(2)); }

/* ───────────── Hablar ───────────── */
async function hablar(previo) {
  if (vivo.abierta()) { vivo.cerrar(); return; } if (dictando) return; bocina.preparar(); desp.pausar();
  try { await mic.encender(); } catch (e) { desp.seguir(); cara("duda"); globo("", /denied|NotAllowed|Permission/i.test(e.name + e.message) ? "El navegador no me deja oír. Haz clic en el candado de la dirección, permite el micrófono y vuelve a intentar." : /NotFound|device/i.test(e.name + e.message) ? "No encuentro un micrófono en este equipo. Conecta uno y vuelve a intentar." : "No pude usar el micrófono: " + e.message, true); return; }
  if (app.pref.volumen !== bocina.volumen) bocina.fijarVolumen(app.pref.volumen); vivo.abrir({ previo: previo || 0 });
}
/* Respaldo: dictado del navegador + el mismo agente por escrito */
async function porDictado(motivo) {
  mic.apagar(); const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR || !nube.conectada()) { cara("duda"); globo("", motivo + (nube.conectada() ? " Escríbeme abajo mientras tanto." : " Puedes anotar a mano en «Hoy» o hacer un conteo."), true); boton("Hablar con Rex"); $(".rex").dataset.e = "apagado"; desp.seguir(); return; }
  dictando = true; try { for (let v = 0; v < 6; v++) { $(".rex").dataset.e = "escuchando"; cara("oye"); boton("Te escucho", true); como("Te escucho", "con el dictado del navegador"); if (!v) globo("", motivo + " Dime igual, te escucho con el dictado.", true); const t = await dictar("es-EC", x => globo(x)); if (!t) break; globo(t, "Un segundo…", true); const r = await A.conversar(t); if (!r.texto) break; r.pasos.forEach(p => { if (p.r && p.r.ok && p.r.id) hecho(p.r); }); globo(undefined, r.texto); cara("habla"); await decirNavegador(r.texto); if (!/\?\s*$/.test(r.texto) && v > 0) break; } } catch (e) { cara("duda"); globo("", "No pude terminar: " + e.message, true); } finally { dictando = false; sinNombre(A.olvidar()); $(".rex").dataset.e = "apagado"; boton("Hablar con Rex"); desp.seguir(); setTimeout(() => { if (!vivo.abierta() && !dictando) reposo(); }, 5000); }
}
function decirNavegador(t) { return new Promise(ok => { try { const u = new SpeechSynthesisUtterance(t); u.lang = "es-EC"; const v = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang)).sort((a, b) => /EC|MX|US|419/.test(b.lang) - /EC|MX|US|419/.test(a.lang))[0]; if (v) u.voice = v; u.onend = u.onerror = () => ok(); speechSynthesis.speak(u); setTimeout(ok, 600 + t.length * 90); } catch (e) { ok(); } }); }
async function manosLibres(si, callado) {
  app.pref.manos = si; ls.poner("pref", app.pref); $$("[data-c=manos]").forEach(c => { c.checked = si; }); if (!si) { desp.apagar(); if (!vivo.abierta()) mic.apagar(); reposo(); return; }
  try { await mic.encender(); } catch (e) { if (!callado) { brindis("Para usar «Oye Rex» permite el micrófono en el candado de la dirección.", true); app.pref.manos = false; ls.poner("pref", app.pref); $$("[data-c=manos]").forEach(c => { c.checked = false; }); } return; } desp.encender(); vivo.preparar().catch(() => {}); reposo();
}
function alDespertador(q, d) { if (q === "llamado") { if (!vivo.abierta() && !dictando) { bocina.sonido("abre"); hablar(3.4); } } else if (q === "oyendo") { if ($(".rex") && $(".rex").dataset.e === "apagado" && app.pref.manos) como(d ? "Di «Oye Rex»" : "Un momento", "o toca el botón"); } else if (q === "sin_permiso") { brindis("El navegador no permite escuchar «Oye Rex». Usa el botón Hablar.", true); manosLibres(false); } }
let tEscribio = 0; async function escribir(t) {
  t = t.trim(); if (!t) return; if (Date.now() - tEscribio > 3 * MIN && !vivo.abierta()) A.olvidar(); tEscribio = Date.now(); if (vivo.abierta() && vivo.escribir(t)) return; if (!nube.conectada()) { globo(t, "Para entenderte necesito estar conectado a la hoja. Mientras tanto usa «Anotar a mano».", true); return; }
  dictando = true; clearTimeout(tEj); cara("oye"); globo(t, "Un segundo…", true); como("Pensando", ""); try { const r = await A.conversar(t); r.pasos.forEach(p => { if (p.r && p.r.ok && p.r.id) hecho(p.r); }); globo(undefined, r.texto || "Listo.", (r.texto || "").length > 170); cara(r.pasos.some(p => p.r && !p.r.ok) ? "duda" : "habla"); como("", ""); } catch (e) { cara("duda"); globo(undefined, "No pude contestar: " + e.message, true); } finally { dictando = false; }
}

/* ───────────── WhatsApp ───────────── */
async function cargarChat(f) {
  app.wa = { avance: "Abriendo " + f.name }; dibujar(true); try {
    const chat = await abrirChat(f), vistos = new Set((await store.leer("wa_vistos")) || []); app.eventos.forEach(e => (e.msj || []).forEach(h => vistos.add(h))); const sin = chat.msjs.filter(m => !vistos.has(m.h)), ultimo = Math.max(0, ...chat.msjs.filter(m => vistos.has(m.h)).map(m => m.t)), tres = chat.msjs[chat.msjs.length - 1].t - 2 * 86400000;
    /* primera vez: solo los últimos tres días, para no traer meses de historia; después, desde donde quedó */
    app.wa = { chat, vistos, desde: ultimo ? Math.min(...sin.filter(m => m.t >= ultimo).map(m => m.t), chat.msjs[chat.msjs.length - 1].t) : Date.parse(diaDe(tres) + "T05:00:00Z"), lugar: "" }; contar();
  } catch (e) { app.wa = {}; brindis(e.message, true); } dibujar(true);
  function contar() { app.wa.nuevos = app.wa.chat.msjs.filter(m => m.t >= app.wa.desde && !app.wa.vistos.has(m.h)); } app.wa.contar = contar;
}
const espera = ms => new Promise(r => setTimeout(r, ms));
async function leerChat() {
  const w = app.wa, ms = w.nuevos.slice(); w.errores = []; const av = t => { w.avance = t; if (app.tab === "whatsapp") dibujar(true); }, vocab = A.vocabulario();
  if (!nube.conectada()) { brindis("Para leer el chat, conecta primero este equipo a la hoja.", true); return; }
  try {
    const au = ms.filter(m => m.tipo === "audio" && !m.dicho); let hechas = 0, k = 0; const uno = async () => { while (k < au.length) { const m = au[k++], c = await store.leer("tr_" + m.h); if (c) { m.dicho = c; hechas++; continue; } const b = await w.chat.media(m.adj); if (!b) { m.dicho = ""; w.errores[0] = "Hay notas de voz que no vinieron en el archivo: exporta el chat con «Incluir archivos»."; hechas++; continue; }
      let r; for (let v = 0; v < 3; v++) { r = await nube.pedir("escuchar", { audio: b64(b), mime: MIME[ext(m.adj)] || "audio/ogg", vocabulario: vocab }, 90000); if (r.ok || r.cod !== 429) break; av("Hay mucha demanda, espero un momento…"); await espera(20000); } hechas++; if (r.ok) { m.dicho = r.texto; if (r.texto) store.escribir("tr_" + m.h, r.texto); } else { m.dicho = ""; w.errores.push(`No se pudo oír una nota de voz de ${m.de}: ${r.msj}`); } av(`Escuchando notas de voz: ${hechas} de ${au.length}`); } };
    if (au.length) { av(`Escuchando notas de voz: 0 de ${au.length}`); await Promise.all([uno(), uno(), uno()]); }
    let props = []; const fotos = ms.filter(m => (m.tipo === "imagen" || (m.tipo === "documento" && ext(m.adj) === "pdf")) && w.chat.tiene(m.adj)); for (let i = 0; i < fotos.length; i++) { const m = fotos[i]; av(`Mirando fotos y archivos: ${i + 1} de ${fotos.length}`); try { const d = await preparar(await w.chat.media(m.adj), MIME[ext(m.adj)], m.adj), r = await A.leerDocumento(Object.assign(d, { h: m.h, t: m.t, autor: A.autor(m.de), texto: m.texto, fuente: "whatsapp" }), { lugar: w.lugar }); r.props.forEach(p => { p.archivo = d; p.lugar = w.lugar || null; }); m.leida = r.props.map(p => p.txt || "no se entendió bien").join(" ") || "sin productos"; props.push(...r.props); } catch (e) { w.errores.push(`No se pudo leer una foto de ${m.de}: ${e.message}`); } }
    const txt = ms.filter(m => (m.tipo === "texto" || (m.tipo === "audio" && m.dicho) || m.leida)), r = await A.leerMensajes(txt, { lugar: w.lugar, sitios: app.pref.sitios || {}, avance: av }); props = A.ensayar(A.unirFotos(props, r.resumen).concat(r.props)); marcar(props); w.resumen = r.resumen; w.props = props; w.leidos = ms.map(m => m.h);
    if (!props.length) terminarChat();
  } catch (e) { console.error(e); w.errores.push("No pude terminar de leer: " + e.message); } w.avance = ""; dibujar(true);
}
const marcar = p => p.forEach(x => { if (x.va == null || x.estado === "falta") x.va = x.estado === "ok"; });
async function terminarChat() { const w = app.wa; if (!w.leidos) return; const v = [...new Set([...((await store.leer("wa_vistos")) || []), ...w.leidos])].slice(-20000); store.escribir("wa_vistos", v); const g = (w.props || []).filter(p => p.estado === "guardado").length; if (!w.anotado) { w.anotado = true; nube.pedir("documento", { tipo: "WhatsApp", nombre: w.chat.nombre, resumen: `${w.leidos.length} mensajes leídos`, registros: g, huella: huella(w.leidos.join("")) }); } }

/* ───────────── Fotos y PDF ───────────── */
const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
async function preparar(bytes, mime, nombre) {
  if (/^image\//.test(mime || "")) { try { const im = await createImageBitmap(new Blob([bytes], { type: mime })), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); const u = c.toDataURL("image/jpeg", 0.86); return { data: u.slice(u.indexOf(",") + 1), mime: "image/jpeg", nombre }; } catch (e) { /* HEIC: se manda como viene */ } }
  if (bytes.length > 14e6) throw new Error(`${nombre} pesa demasiado (máximo 14 MB).`); return { data: b64(bytes), mime: mime || "application/pdf", nombre };
}
async function cargarDocs(fs) {
  const d = app.docs; d.errores = []; if (!nube.conectada()) { brindis("Para leer fotos, conecta primero este equipo a la hoja.", true); return; } fs = [...fs];
  for (let i = 0; i < fs.length; i++) { const f = fs[i]; d.avance = `Leyendo ${f.name || "la foto"}${fs.length > 1 ? ` (${i + 1} de ${fs.length})` : ""}`; if (app.tab === "facturas") dibujar(true);
    try { const by = new Uint8Array(await f.arrayBuffer()), h = huella(f.size + "|" + b64(by.subarray(0, 60000))), mime = f.type || MIME[ext(f.name)] || ""; if (!/^image\/|pdf$/.test(mime)) throw new Error(`${f.name} no es una foto ni un PDF.`); const ya = app.eventos.some(e => (e.msj || []).includes(h)); const x = await preparar(by, mime, f.name || "foto.jpg"), r = await A.leerDocumento(Object.assign(x, { h, t: Date.now() }), { lugar: "" }); if (ya) r.props.forEach(p => { p.duda = "Este documento ya se había registrado antes. " + p.duda; p.forzar = true; }); if (r.nada) d.errores.push(`En ${f.name || "la foto"} no encontré productos con cantidades.`); r.props.forEach(p => { p.archivo = x; p.huella = h; }); d.props.push(...r.props); if (ya) A.ensayar(d.props.filter(p => p.estado !== "guardado")); marcar(d.props); } catch (e) { d.errores.push(e.message); } }
  d.avance = ""; dibujar(true);
}
async function aprobar(w) {
  const todas = lista(w), va = todas.filter(p => p.va && p.estado !== "falta" && p.estado !== "guardado"); if (!va.length) return;
  if (w === "docs") { const q = $("#doc-resp"), n = q ? q.value.trim() : "", sin = va.filter(p => !(p.args || {}).responsable && !p.autor); if (sin.length && !n) { brindis("Escribe quién lo recibió.", true); if (q) q.focus(); dibujar(true); return; } sin.forEach(p => { p.args.responsable = n; }); }
  /* el archivo queda en Drive y su enlace en cada registro */
  const arch = [...new Set(va.map(p => p.archivo).filter(Boolean))]; for (const x of arch) { if (x.url === undefined) { const m = va.filter(p => p.archivo === x), r = await nube.pedir("documento", { tipo: x.mime === "application/pdf" ? "PDF" : "Foto", nombre: x.nombre, resumen: m.map(p => p.txt).join(" ").slice(0, 400), registros: m.length, huella: m[0].huella || (m[0].msj || [])[0] || "", data: x.data, mime: x.mime }, 90000); x.url = r.ok ? r.url || "" : ""; } va.forEach(p => { if (p.archivo === x) p.url = x.url; }); }
  const r = A.aprobar(va); if (r.hechas.length) bocina.sonido("guarda"); brindis(r.hechas.length === 1 ? "Quedó guardado 1 registro." : `Quedaron guardados ${r.hechas.length} registros.`); if (w === "wa") terminarChat(); if (w === "mano") app.mano = []; const resto = todas.filter(p => p.estado !== "guardado"); if (resto.length) { A.ensayar(resto); } pintar(); dibujar(true);
}

/* ───────────── Lo que se toca ───────────── */
function escucharPantalla() {
  const b = document.body; if (b.dataset.listo) return; b.dataset.listo = 1;
  b.addEventListener("click", async e => {
    const x = e.target.closest("[data-a]"); if (!x) return; const a = x.dataset.a, id = x.dataset.id, w = x.dataset.w; ultimoUso = Date.now(); mic.despertar();
    if (a === "hablar") hablar(); else if (a === "lugar") { ponerLugar(x.dataset.l); if (app.tab === "conteo") dibujar(true); else if (app.tab === "mapa") { if (mapa) mapa.lugar(x.dataset.l); } else ir("lugar:" + x.dataset.l, true); if (vivo.abierta()) vivo.decirle("(El equipo ahora está en " + (H.lugar(x.dataset.l) || {}).n + ". No contestes a esto.)"); }
    else if (a === "tab") { if (x.dataset.t === "mapa" && x.dataset.l) app.mapaL = x.dataset.l; ir(x.dataset.t); }
    else if (a === "pideNombre") { if (x.dataset.aqui) { const m = H.estado().movs.find(q => q.id === id); franja(`<form data-f="nombre" data-h="anular" data-id="${esc(id)}"><span style="flex:1 1 100%">${m ? esc(CAP(H.describir(m, true))) + ". " : ""}<b>¿Quién lo deshace?</b></span><input name="n" list="dl-per" aria-label="¿Quién lo deshace?" autocomplete="off" required><button>Deshacer</button></form>`, 40000); $("#hecho input").focus(); } else { app.pide = id ? { id, que: x.dataset.v } : null; dibujar(true); const i = $(".mov .nomb input"); if (i) i.focus(); } }
    else if (a === "ficha") { const l = x.dataset.l || app.lugar || app.cfg.lugares[0].id, igual = app.ficha === x.dataset.p && (app.fichaL === l || !x.dataset.l) && !x.dataset.fija; app.ficha = igual ? "" : x.dataset.p; app.fichaL = l; if (!x.dataset.fija) app.hacer = ""; $$(".tarj.abierta").forEach(t => t.classList.remove("abierta")); if (app.ficha && x.classList.contains("tarj")) x.classList.add("abierta"); cajon(true); if (app.ficha) $("#cajon").scrollTop = 0; }
    else if (a === "cerrarFicha") { app.ficha = ""; app.hacer = ""; $$(".tarj.abierta").forEach(t => t.classList.remove("abierta")); cajon(true); } else if (a === "hacer") { app.hacer = app.hacer === x.dataset.v ? "" : x.dataset.v; cajon(true); const i = $("#cajon [name=cantidad]"); if (i) i.focus(); }
    else if (a === "verL") { app.verL = x.dataset.v; app.buscaL = ""; dibujar(true); } else if (a === "contarL") { app.cont.lugar = x.dataset.l; app.cont.lista = "todo"; ir("conteo"); }
    else if (a === "novedad") { const tr = H.estado().transito.find(t => t.id === id); if (tr) aMano({ h: "recibir", args: { de: H.lugar(tr.de).n, lugar: H.lugar(tr.a).n, envio: id, items: tr.queda.map(q => q.e ? { producto: q.p, cantidad: q.n, medida: q.e } : { producto: q.p, cantidad: q.q, medida: H.producto(q.p).u === "u" ? "unidad" : H.producto(q.p).u }) } }); }
    else if (a === "llego") { const tr = H.estado().transito.find(t => t.id === id); if (tr) { const r = pantalla("recibir", { envio: id, lugar: tr.a, todo_bien: true }); if (r.ok) pedirNombre(r, "¿Quién lo recibió?"); else brindis(r.pregunta, true); } }
    else if (a === "dif") { const r = pantalla("resolver", { diferencia: id, como: x.dataset.v }); if (r.ok && r.id) pedirNombre(r, "¿Quién lo resolvió?"); else brindis(r.decir || r.pregunta, !r.ok); }
    else if (a === "despachar") { const p = H.estado().pedidos.find(q => q.id === id); if (p) { const r = pantalla("registrar", { tipo: "envio", de: H.lugar(p.de).n, a: H.lugar(p.a).n, items: p.queda.map(q => q.e ? { producto: q.p, cantidad: q.n, medida: q.e } : { producto: q.p, cantidad: q.q, medida: H.producto(q.p).u === "u" ? "unidad" : H.producto(q.p).u }), confirmado: true }); if (r.ok) pedirNombre(r, "¿Quién lo lleva?"); else brindis(r.pregunta, true); } }
    else if (a === "quitar_pedido") { const p = H.estado().pedidos.find(q => q.id === id), e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), t: Date.now(), tipo: "pedido_fin", ref: id, motivo: "quitado", fuente: "pantalla" }; guardar([e]); H.limpiar(); pedirNombre({ id: e.id, decir: p ? `Se quitó el pedido ${H.habla(p.a).de}: ${H.resumenItems(p.queda)}.` : "Se quitó el pedido." }, "¿Quién lo quitó?"); }
    else if (a === "verTodo") { app.verTodo = !app.verTodo; dibujar(true); } else if (a === "masMov") { app.masMov = (app.masMov || 25) + 50; dibujar(true); }
    else if (a === "amano") aMano({});
    else if (a === "leerChat") leerChat(); else if (a === "otroChat") { app.wa = {}; dibujar(true); } else if (a === "aprobar") { x.disabled = true; aprobar(w); }
    else if (a === "nuevoProd") { const p = lista(w).find(q => q.id === id); p.agregando = !p.agregando; p.abierta = false; dibujar(true); }
    else if (a === "editar") { const p = lista(w).find(q => q.id === id); p.abierta = !p.abierta; dibujar(true); } else if (a === "descartar") { const L = lista(w), i = L.findIndex(q => q.id === id); L.splice(i, 1); A.ensayar(L.filter(p => p.estado !== "guardado")); dibujar(true); if (w === "wa" && !L.some(p => p.estado !== "guardado")) terminarChat(); }
    else if (a === "otraFila") x.closest(".editor").querySelector(".its").insertAdjacentHTML("beforeend", V.fila({}, H)); else if (a === "menosFila") { const f = x.closest(".it"); if ($$(".it", f.parentElement).length > 1) f.remove(); else $$("input", f).forEach(i => { i.value = ""; }); }
    else if (a === "cargarOct") { const Bo = app.cfg.lugares.find(l => l.tipo === "bodega"), ya = H.estado().conteos[Bo.id], its = Object.keys(CONTEO_BODEGA).filter(p => CONTEO_BODEGA[p] > 0 && H.producto(p) && !ya[p]).map(p => ({ producto: p, cantidad: CONTEO_BODEGA[p], medida: H.producto(p).u === "u" ? "unidad" : H.producto(p).u })); const r = pantalla("contar", { lugar: Bo.n, items: its, responsable: "Conteo inicial", observacion: "Conteo del 23 de octubre de 2026, como punto de partida", confirmado: true }); brindis(r.ok ? `Cargué ${its.length} productos en la bodega.` : r.pregunta, !r.ok); dibujar(true); }
    else if (a === "sincronizar") { await conectar(true); dibujar(true); } else if (a === "conectar") b.insertAdjacentHTML("beforeend", V.conectarHTML()); else if (a === "sinConectar") { ls.poner("solo", true); x.closest(".enlace").remove(); }
    else if (a === "verQR") { const q = qrcode(0, "L"), u = /^(https?:)$/.test(location.protocol) && !/^(127\.|localhost)/.test(location.host) ? location.origin + location.pathname : ""; if (!u) { brindis("Para usarlo en un celular, Rex tiene que estar en una dirección web, no solo en esta computadora.", true); return; } q.addData(u + "#" + hacerEnlace(nube.conexion())); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }) + `<p class="nota">Ábrelo con la cámara del celular. Es privado: quien lo escanee puede registrar.</p>`; }
    else if (a === "diagnostico") { const t = JSON.stringify({ version: VERSION, equipo: app.equipo, eventos: app.eventos.length, porSubir: pend().length, n: nMax, nube: nube.estado, latencias: vivo.latencias.slice(-20), falla: app.ultimaFalla || null, navegador: navigator.userAgent }, null, 1); try { await navigator.clipboard.writeText(t); brindis("Diagnóstico copiado."); } catch (z) { brindis("No se pudo copiar.", true); } }
    else if (a === "borrarEquipo") { if (x.dataset.seguro) { await store.borrar(); Object.keys(localStorage).filter(k => k.startsWith("rex-b-")).forEach(k => localStorage.removeItem(k)); location.reload(); } else { x.dataset.seguro = 1; x.textContent = pend().length ? `Hay ${pend().length} sin subir. Toca otra vez para borrar` : "Toca otra vez para borrar"; } }
  });
  b.addEventListener("submit", e => {
    const f = e.target.closest("[data-f]"); if (!f) return; e.preventDefault(); const k = f.dataset.f, D = new FormData(f), v = n => String(D.get(n) || "").trim();
    if (k === "nombre") { if (!v("n")) return; const que = f.dataset.h, r = que === "anular" ? pantalla("corregir", { que: "anular", id: f.dataset.id, responsable: v("n"), confirmado: true }) : pantalla("responsable", { nombre: v("n"), id: f.dataset.id }); brindis(r.decir || r.pregunta, !r.ok); app.pide = null; document.activeElement.blur(); $("#hecho").hidden = true; dibujar(true); }
    else if (k === "rapido") { const p = f.dataset.p, l = H.lugar(f.dataset.l), n = numero(v("cantidad")), h = app.hacer; if (n == null) { brindis("Escribe la cantidad con un número.", true); return; } const its = [{ producto: p, cantidad: n, medida: v("medida") }], o = v("otro") && H.lugar(v("otro")).n, com = { items: its, responsable: v("responsable"), observacion: v("observacion"), confirmado: f.dataset.seguro === "1" }, r = h === "contar" ? pantalla("contar", Object.assign({ lugar: l.n }, com)) : pantalla("registrar", Object.assign({ tipo: h }, h === "envio" ? { de: l.n, a: o } : h === "pedido" ? { a: l.n, de: o } : h === "entrada" ? { a: l.n, proveedor: v("proveedor") } : { de: l.n }, com)); if (!r.ok) { brindis(r.pregunta + (r.requiere ? " Si es así, guarda otra vez." : ""), true); if (r.requiere) f.dataset.seguro = "1"; return; } brindis(r.decir); app.hacer = ""; document.activeElement.blur(); cajon(true); dibujar(true); }
    else if (k === "escribir") { const i = $("#escribe"), t = i.value; i.value = ""; escribir(t); }
    else if (k === "enlace") { const c = leerEnlace($("#enl").value); if (!c) { brindis("Ese enlace no es de Rex. Cópialo completo de la pestaña «Conexión».", true); return; } ls.poner("conexion", c); ls.poner("solo", false); nube.conectar(c); f.closest(".enlace").remove(); conectar(true); }
    else if (k === "conteo") { const its = [...D.keys()].filter(n => n.startsWith("q_") && v(n) !== "").map(n => ({ producto: n.slice(2), cantidad: numero(v(n)), medida: v("m_" + n.slice(2)) })); if (!its.length) { brindis("Escribe al menos una cantidad.", true); return; } if (its.some(i => i.cantidad == null)) { brindis("Hay una cantidad que no es un número.", true); return; } const c = f.dataset.seguro === "1", r = pantalla("contar", { lugar: v("lugar"), items: its, responsable: v("responsable"), verifico: v("verifico"), clase: app.cont.lista === "sobrante" ? "sobrante" : "conteo", confirmado: c }); if (!r.ok) { brindis(r.pregunta + (r.requiere ? " Si es correcto, guarda otra vez." : ""), true); if (r.requiere) f.dataset.seguro = "1"; return; } brindis(`Conteo guardado: ${its.length} ${its.length === 1 ? "producto" : "productos"}.` + (r.diferencias ? " " + CAP(r.diferencias) : "")); dibujar(true); }
    else if (k === "nuevoProd") { const L = lista(f.dataset.w), p = L.find(q => q.id === f.dataset.id), r = H.producto_nuevo({ nombre: v("nombre"), unidad: v("unidad"), empaque: v("empaque"), cuanto_trae: numero(v("cuanto_trae")) }); if (!r.ok) { brindis(r.pregunta, true); return; } (p.args.items || []).forEach(i => { if (String(i.producto).trim() === p.nuevo) i.producto = r.producto; }); p.agregando = false; p.va = null; A.ensayar(L.filter(q => q.estado !== "guardado")); marcar([p]); dibujar(true); brindis(r.decir); }
    else if (k === "editar") { const L = lista(f.dataset.w), p = L.find(q => q.id === f.dataset.id); leerEditor(f, p); p.duda = ""; p.seguro = "alta"; p.abierta = false; p.forzar = p.estado === "repetido"; if (f.dataset.w === "mano") { A.ensayar([p]); if (p.estado === "falta") { p.abierta = true; brindis(p.pregunta, true); return; } if (p.aviso && !f.dataset.seguro) { f.dataset.seguro = 1; p.abierta = true; brindis(p.aviso + " Si es correcto, toca «Listo» otra vez.", true); return; } p.va = true; $("#amano").innerHTML = ""; aprobar("mano"); return; } A.ensayar(L.filter(q => q.estado !== "guardado")); if (p.estado !== "falta") p.va = true; dibujar(true); }
  });
  b.addEventListener("change", e => {
    const x = e.target.closest("[data-c]"); if (!x) return; const c = x.dataset.c;
    if (c === "manos") manosLibres(x.checked); else if (c === "filtro") { app.filtro = x.value; x.blur(); dibujar(true); } else if (c === "soloHay") { app.soloHay = x.checked; dibujar(true); } else if (c === "wa") { if (x.files[0]) cargarChat(x.files[0]); } else if (c === "docs") { if (x.files.length) cargarDocs(x.files); }
    else if (c === "waDesde") { const t = Date.parse(x.value + "T05:00:00Z"); if (t) { app.wa.desde = t; app.wa.contar(); x.blur(); dibujar(true); } } else if (c === "waLugar") app.wa.lugar = x.value; else if (c === "waSitio") { const de = x.dataset.de, r = app.wa.resumen.sitios.find(z => z.de === de), antes = r.l; r.l = x.value; app.pref.sitios = Object.assign({}, app.pref.sitios, { [norm(de)]: x.value }); ls.poner("pref", app.pref); A.mudar(app.wa.props, de, antes, x.value); marcar(app.wa.props); x.blur(); dibujar(true); } else if (c === "va") { const p = lista(x.dataset.w).find(q => q.id === x.dataset.id); p.va = x.checked; dibujar(true); }
    else if (c === "cLugar") { app.cont.lugar = x.value; x.blur(); dibujar(true); } else if (c === "cLista") { app.cont.lista = x.value; x.blur(); dibujar(true); } else if (c === "equipo") { app.equipo = x.value.trim() || app.equipo; ls.poner("equipo", app.equipo); } else if (c === "volumen") { app.pref.volumen = +x.value; ls.poner("pref", app.pref); bocina.fijarVolumen(+x.value); bocina.sonido("abre"); } else if (c === "ruido") { app.pref.ruido = x.value; ls.poner("pref", app.pref); }
    else if (c === "tipoEd") { const f = x.closest(".editor"), p = lista(f.dataset.w).find(q => q.id === f.dataset.id); leerEditor(f, p); p.abierta = true; if (f.dataset.w === "mano") $("#amano").innerHTML = V.editor(p, H, "mano"); else dibujar(true); }
  });
  b.addEventListener("input", e => { const x = e.target.closest("[data-i]"); if (!x) return; app[x.dataset.i] = x.value; const p = x.selectionStart, id = x.id; dibujar(true); const n = $("#" + id); n.focus(); try { n.setSelectionRange(p, p); } catch (z) {} });
  b.addEventListener("keydown", e => { if (e.code === "Space" && !/INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|LABEL/.test(e.target.tagName) && !e.repeat) { e.preventDefault(); hablar(); } if (e.key === "Escape") { if (vivo.abierta()) vivo.cerrar(); else if (app.ficha) { app.ficha = ""; cajon(true); } } if ((e.key === "Enter" || e.key === " ") && e.target.matches("label[tabindex]")) { e.preventDefault(); $("input", e.target).click(); } if (e.key === "Enter" && e.target.matches("tr.prod")) e.target.click(); });
  ["dragover", "dragleave", "drop"].forEach(t => b.addEventListener(t, e => { const z = e.target.closest ? e.target.closest("[data-suelta]") : null; if (t === "dragover") e.preventDefault(); $$("[data-suelta]").forEach(s => s.classList.toggle("sobre", t === "dragover" && s === z)); if (t !== "drop") return; e.preventDefault(); const fs = [...(e.dataTransfer.files || [])]; if (!fs.length) return; const chat = fs.find(f => /\.(zip|txt)$/i.test(f.name)); if (chat) { irA("whatsapp"); cargarChat(chat); } else { irA("facturas"); cargarDocs(fs); } }));
  b.addEventListener("paste", e => { const fs = [...((e.clipboardData || {}).files || [])]; if (fs.length) { irA("facturas"); cargarDocs(fs); } });
}
function irA(t) { app.tab = t; $$(".pest button").forEach(x => { const si = x.dataset.t === t; x.setAttribute("aria-selected", si); if (si && innerWidth <= 860) x.scrollIntoView({ block: "nearest", inline: "center" }); }); }
function ir(t, quieto) { const otra = app.tab !== t; irA(t); if (otra) { app.buscaL = ""; app.verL = "todo"; app.pide = null; if (!t.startsWith("lugar:")) { app.ficha = ""; } else if (app.ficha) app.fichaL = t.slice(6); } dibujar(true); if (innerWidth > 860) scrollTo(0, 0); else if (!quieto) $(".barra").scrollIntoView({ block: "start" }); }
/* Anotar sin hablar: el mismo editor de las propuestas, en «Hoy» */
function aMano(o) { const p = Object.assign({ id: "m" + Date.now(), h: "registrar", args: { tipo: "envio", de: app.lugar ? H.lugar(app.lugar).n : "", items: [{}] }, t: Date.now(), fuente: "pantalla", autor: "", agente: "mano", seguro: "alta", duda: "", msj: [], origen: [], lugares: app.cfg.lugares, abierta: true }, o); app.mano = [p]; if (app.tab !== "hoy") ir("hoy"); $("#amano").innerHTML = V.editor(p, H, "mano"); $("#amano").scrollIntoView({ block: "center" }); const s = $("#amano select"); if (s) s.focus(); }
/* Una acción desde un botón: mismas reglas que la voz, marcada «en pantalla» */
function pantalla(h, a) { const X = crearHerramientas({ get cfg() { return app.cfg; }, eventos: () => app.eventos, guardar, lugar: () => app.lugar, fuente: "pantalla" }), r = X[h](a); H.limpiar(); return r; }
function leerEditor(f, p) {
  const D = new FormData(f), v = n => String(D.get(n) || "").trim(), a = p.args; if (p.h === "avisar") { a.texto = v("texto"); return; } const k = v("tipo"), its = $$(".it", f).map(r => { const g = n => $(`[name=${n}]`, r).value.trim(), nom = g("producto"), pr = Object.values(H.estado().prods).find(x => norm(x.n) === norm(nom)), o = { producto: pr ? pr.id : nom, cantidad: numero(g("cantidad")) }; if (g("medida")) o.medida = g("medida"); const tr = numero(g("cuanto_trae")); if (tr) o.cuanto_trae = tr; const y = (a.items || []).find(z => z.producto === nom || z.producto === o.producto); if (y && y.total) o.total = y.total; return o; }).filter(i => i.producto);
  p.h = k === "conteo" ? "contar" : k === "recibir" ? "recibir" : "registrar"; ["tipo", "de", "a", "lugar", "items", "responsable", "observacion", "novedad", "proveedor", "todo_bien"].forEach(n => delete a[n]); if (its.length) a.items = its; if (v("responsable")) a.responsable = v("responsable"); if (v("observacion")) a[k === "recibir" ? "novedad" : "observacion"] = v("observacion");
  if (k === "conteo") a.lugar = v("a") || v("de"); else if (k === "recibir") { if (v("a")) a.lugar = v("a"); if (v("de")) a.de = v("de"); a.todo_bien = !its.length; } else { a.tipo = k; if (v("de") && k !== "entrada") a.de = v("de"); if (v("a") && ["entrada", "envio", "pedido"].includes(k)) a.a = v("a"); if (v("proveedor")) a.proveedor = v("proveedor"); }
}
iniciar().catch(e => { console.error(e); document.body.innerHTML = `<p style="font:18px system-ui;padding:40px">Rex no pudo abrir: ${esc(e.message)}</p>`; });
