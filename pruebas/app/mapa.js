/* Rex · la página del mapa 3D: carga Three.js la primera vez que se abre, arma los mandos y le pasa el inventario en vivo. */
import { crearMapa, ESTADO } from "./mapa3d.js";
import { estadoDe, delLugar, familias, dosFormas } from "./lugares.js";
import { icono } from "./iconos.js";
import { norm, CAP } from "./lenguaje.js";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* La librería va dormida dentro de la página: no pesa hasta que alguien abre el mapa */
function cargarTres() { if (window.THREE) return window.THREE; const x = document.getElementById("tres"); if (!x) return null; const s = document.createElement("script"); s.textContent = x.textContent; document.head.appendChild(s); x.remove(); return window.THREE; }

export function abrirMapa({ marco, app, H, cl, alElegir, lento, margen }) {
  const cfg = app.cfg, L = Object.fromEntries(cfg.lugares.map(l => [l.id, l]));
  marco.innerHTML = `<div class="v3-lienzo"></div>
<div class="v3-arriba"><div class="segm v3-lugar" role="group" aria-label="Qué lugar ver"><button type="button" data-v3l="T">Todos</button>${cfg.lugares.map(l => `<button type="button" class="${cl(l, cfg)}" data-v3l="${esc(l.id)}">${esc(l.n)}</button>`).join("")}</div>
<form class="v3-buscar" role="search"><label class="oculto" for="v3b">Buscar un producto en el mapa</label><input id="v3b" class="busca" type="search" list="dl-prod" placeholder="Buscar en el mapa" autocomplete="off"></form></div>
<ul class="v3-ley" aria-label="Qué quiere decir cada color">${["ok", "cerca", "bajo", "cero", "nose"].map(k => `<li><i class="ic ${k}" aria-hidden="true">${ESTADO[k].icono}</i>${ESTADO[k].txt}</li>`).join("")}</ul>
<div class="v3-mandos" role="group" aria-label="Mover la vista"><button type="button" data-v3="mas" aria-label="Acercar" title="Acercar">+</button><button type="button" data-v3="menos" aria-label="Alejar" title="Alejar">−</button><button type="button" data-v3="izq" aria-label="Girar a la izquierda" title="Girar">↺</button><button type="button" data-v3="der" aria-label="Girar a la derecha" title="Girar">↻</button><button type="button" data-v3="arriba" class="txt">Desde arriba</button><button type="button" data-v3f class="txt" aria-pressed="false">Solo lo que falta</button><button type="button" data-v3p aria-label="Pantalla completa" title="Pantalla completa">⛶</button></div>
<div class="v3-ficha" hidden></div><p class="v3-carga">Abriendo el mapa…</p>`;
  const $ = s => marco.querySelector(s), carga = $(".v3-carga"); let v3 = null, lugar = app.mapaL && L[app.mapaL] ? app.mapaL : "T";
  const pieza = x => ({ p: x.p, q: x.q, txt: H.resumenItems([x]) });
  let deSt = null, st3 = null; const estado = () => { const st = H.estado(); if (st !== deSt) { deSt = st; const orden = Object.values(st.prods).filter(p => p.act !== false).map(p => p.id); st3 = { cat: { orden, prods: st.prods }, stock: st.stock, transito: st.transito.map(t => ({ id: t.id, de: t.de, a: t.a, t: t.t, items: t.queda.map(pieza) })), pedidos: st.pedidos.map(p => ({ id: p.id, t: p.t, de: p.a, a: p.de, items: p.queda.map(pieza) })) }; } return st3; };
  const usa = (p, l) => delLugar(L[l], H.estado()).includes(p), marca = () => marco.querySelectorAll("[data-v3l]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v3l === lugar)));
  let usaDe = null, usaMemo = {}; const enLugar = (p, l) => { const st = H.estado(); if (st !== usaDe) { usaDe = st; usaMemo = {}; } const s = usaMemo[l] || (usaMemo[l] = new Set(delLugar(L[l], st).map(x => x.id))); return s.has(p.id); }; void usa;
  const fichaHTML = (pid, l) => { const st = H.estado(), p = st.prods[pid], e = estadoDe(p, L[l], st), [a, b] = e.v == null ? ["Sin contar", ""] : dosFormas(p, e.v, L[l], H); return `<b>${esc(p.n)}</b><strong>${esc(a)}</strong>${b ? `<span>${esc(b)}</span>` : ""}<small>${esc(L[l].n)}${e.k === "bien" || e.k === "nose" ? "" : ". " + esc(e.txt)}</small>`; };
  setTimeout(() => {
    const T = cargarTres(); if (!T) { carga.textContent = "No se pudo cargar el mapa en este equipo."; return; }
    v3 = crearMapa(T, $(".v3-lienzo"), { lugares: cfg.lugares, lugar, estado, estadoDe: (p, l) => estadoDe(p, L[l], H.estado()), cantidad: (p, q, l) => H.cuanto(p, q, l), usa: enLugar, familias: l => familias(L[l]), icono, clase: l => cl(L[l], cfg), de: l => H.habla(l).de, ficha: $(".v3-ficha"), fichaHTML, alElegir, alLugar: l => { lugar = l; marca(); }, lento, margen }); carga.remove(); if (pend) { const f = pend; pend = null; f(); }
  }, 30);
  let pend = null; marca();
  marco.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b || !v3) return;
    if (b.dataset.v3l) api.lugar(b.dataset.v3l); else if (b.dataset.v3) v3.accion(b.dataset.v3); else if (b.hasAttribute("data-v3f")) { const f = v3.filtro() === "falta" ? "todo" : "falta"; v3.filtro(f); b.setAttribute("aria-pressed", String(f === "falta")); }
    else if (b.hasAttribute("data-v3p")) { try { document.fullscreenElement ? document.exitFullscreen() : marco.requestFullscreen(); } catch (e) {} }
  });
  const buscar = t => { const q = norm(t); if (!q || !v3) return; const ls = lugar === "T" ? cfg.lugares : [L[lugar], ...cfg.lugares.filter(l => l.id !== lugar)]; for (const l of ls) { const c = delLugar(l, H.estado()), p = c.find(x => norm(x.n) === q) || c.find(x => norm(x.n + " " + (x.sin || []).join(" ")).includes(q)); if (p) { v3.elegirProducto(p.id, l.id); alElegir(p.id, l.id); return; } } };
  marco.addEventListener("submit", ev => { ev.preventDefault(); buscar($("#v3b").value); }); marco.addEventListener("change", ev => { if (ev.target.id === "v3b" && ev.target.value) buscar(ev.target.value); });
  const api = { lugar(l) { lugar = l === "T" || L[l] ? l : "T"; marca(); if (v3) v3.lugar(lugar); else pend = () => v3.lugar(lugar); }, actualizar() { if (v3) v3.actualizar(); }, visible(x) { if (v3) v3.visible(x); }, destacar(p, l) { if (v3) v3.destacar(p, l); }, ver: () => v3 }; return api;
}
