/* Una copia para mirar solo el cerebro: datos inventados, sin voz, sin hoja y sin guardar nada.
   node construir.mjs --cerebro salida.html */
import { PRODUCTOS, LUGARES, PREPARACIONES, MENU } from "./catalogo.js"; import { crearHerramientas } from "./herramientas.js"; import { crearCuentas } from "./cuentas.js"; import { crearMemoria } from "./memoria.js";
import { crearInstinto, lexico, de64 } from "./red.js"; import datos from "./cerebro-datos.js"; import { crearCerebro } from "./cerebro-ui.js"; import { diaDeEjemplo, contaDeEjemplo } from "./practica.js"; import { leerSkill } from "./agentes.js"; import logo from "../../codigo/assets/logo.webp";
import orquestador from "../agentes/orquestador.md"; import voz from "../agentes/voz.md"; import bodega from "../agentes/bodega.md"; import produccion from "../agentes/produccion.md"; import local from "../agentes/local.md"; import compras from "../agentes/compras.md"; import conteos from "../agentes/conteos.md"; import auditor from "../agentes/auditor.md";
import oficina from "../agentes/oficina.md"; import contabilidad from "../agentes/contabilidad.md"; import pagina from "../agentes/pagina.md"; import acuerdo from "../agentes/acuerdo.md"; import contador from "../agentes/contador.md"; import navegante from "../agentes/navegante.md";

const cfg = { lugares: LUGARES, productos: PRODUCTOS, personas: [], preps: PREPARACIONES, autoHoras: 12 }, app = { cfg, practica: true, eventos: diaDeEjemplo(cfg) };
let ver = 0; const ctx = { cfg, eventos: () => app.eventos, guardar: v => { app.eventos = app.eventos.concat(v); ver++; }, lugar: () => null, fuente: "voz", version: () => ver };
const H = crearHerramientas(ctx), cuentas = crearCuentas({ ctx, H }); cuentas.poner(contaDeEjemplo(cfg));
lexico({ productos: PRODUCTOS.flatMap(p => [p.n, ...(p.sin || [])]).filter(Boolean), personas: ["Ana", "Luis", "Marcela", "Rosa", "Saúl", "Carmen", "Diego", "Elena"], menu: MENU.map(m => m.n) });
const instinto = crearInstinto(datos); { const g = document.getElementById("redg"); if (g) { instinto.ponerGrande(de64(g.textContent.trim())); g.remove(); } }
const memoria = crearMemoria({ ctx, H, cuentas, instinto });
/* recuerdos de ejemplo, para que se vea cómo se guardan y qué agente los usa */
[["A Rosa se le paga los viernes", "contabilidad"], ["Ana gana 15 el día y los sábados 25", "contabilidad"], ["El hielo se paga con la caja", "contabilidad"], ["El arriendo se paga el 5 de cada mes", "contabilidad"], ["Las tapas se compran a Carmen", "contabilidad"], ["La mora se guarda siempre en el congelador", ""], ["Los vasos grandes llegan los martes", ""], ["La frutilla madura va primero a producción", ""], ["No se recibe leche sin fecha", ""]].forEach(([texto, ag], i) => memoria.guardar({ texto, ag, quien: i % 2 ? "Luis" : "Marcela" }));

const EJ = ["Llegaron tres baldes de frutilla", "Taxi, cinco cincuenta, con la caja", "¿A cómo está el Reex Big?", "Acuérdate que a Carmen se le paga los jueves", "Baja las ventas de ayer"], esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
document.body.className = "vc"; document.body.innerHTML = `<header class="vc-cab"><img src="${logo}" alt="Fruti Reex"><div class="vc-t"><h1>El cerebro de Rex</h1><p>Toca una frase y mira quién la atiende. Los datos son inventados y aquí no se guarda nada.</p></div><div class="vc-ej">${EJ.map((t, i) => `<button type="button" data-a="ejemplo" data-i="${i}">${esc(t)}</button>`).join("")}</div></header><section class="cerebro" id="cerebro" aria-label="El cerebro de Rex"></section>`;
const skills = Object.fromEntries(Object.entries({ orquestador, voz, bodega, produccion, local, compras, conteos, auditor, oficina, contabilidad, pagina, acuerdo, contador, navegante }).map(([k, v]) => [k, leerSkill(v)]));
const cere = crearCerebro({ app, instinto, memoria, H, O: null, C: null, datos, skills: () => skills, ir: () => {} }); cere.visible(true, document.getElementById("cerebro")); window.rexCerebro = cere;

/* en el celular el cuadro para escribir queda debajo: al pedir algo se sube hasta el cerebro */
const celular = () => matchMedia("(max-width:860px)").matches, subir = () => { const c = document.querySelector(".cer-3d"); if (celular() && c && c.getBoundingClientRect().top < 0) c.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); };
document.addEventListener("click", e => { const x = e.target.closest("[data-a]"); if (!x) return; if (x.dataset.a === "ejemplo") { cere.pensar(EJ[+x.dataset.i]); subir(); } else cere.toca(x.dataset.a, x); });
document.addEventListener("input", e => { if (/^cer/.test(e.target.dataset.c || "")) cere.cambia(e.target.dataset.c, e.target); });
document.addEventListener("submit", e => { e.preventDefault(); if (celular() && document.activeElement) document.activeElement.blur(); cere.envia(e.target, new FormData(e.target)); if (e.target.dataset.f === "cerPiensa") subir(); });
/* al abrir, piensa una frase para que se vea qué hace; si la página se actualiza sola, vuelve a la que estaba y a lo que se estaba escribiendo */
const vivo = window.claude && window.claude.hot, abre = d => cere.cuando(() => setTimeout(() => { cere.pensar(d && typeof d.dijo === "string" && d.dijo ? d.dijo : EJ[1]); const c = document.getElementById("cerT"); if (c && d && typeof d.escribe === "string") c.value = d.escribe; }, 900));
if (vivo && vivo.snapshot) vivo.snapshot(() => ({ dijo: (cere.ultimas().slice(-1)[0] || {}).txt || "", escribe: (document.getElementById("cerT") || {}).value || "" }));
if (vivo && vivo.ready) vivo.ready(abre); else abre((vivo && vivo.data) || {});
