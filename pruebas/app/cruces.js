/* Rex · lo que no cuadra entre los tres agentes. No hay IA aquí: son comparaciones exactas que se rehacen cada vez que llega algo nuevo.
   Cada una dice qué agentes la encontraron y, si se puede, trae el botón para arreglarla. */
import { num, lista, CAP, r3, plural } from "./lenguaje.js";
import { diaDe, horaDe } from "./motor.js";
import { plata, r2, fechaTxt, masDias, entreDias } from "./cuentas.js";
import { lleva } from "./web.js";

const de = t => t.replace(/^el /, "del ").replace(/^(hoy|ayer)$/, "de $1");
export function cruzar({ ctx, H, cuentas, web, conDinero }) {
  const out = [], pon = (id, nivel, agentes, txt, accion) => out.push({ id, nivel, agentes, txt, accion }), st = H.estado(), hoy = cuentas.hoy(), L = id => H.habla(id), cta = conDinero && cuentas.hay();

  if (conDinero) {
    const E = cuentas.emparejar(), b = cuentas.base();
    /* ── Contabilidad ↔ Bodega ── */
    E.noEntro.filter(g => entreDias(g.f, hoy) <= 21).slice(-8).reverse().forEach(g => pon("ne:" + g.id, g.total >= 20 ? 3 : 2, ["contabilidad", "bodega"], `${CAP(fechaTxt(g.f, hoy))} se pagaron ${plata(g.total)} de ${g.det.toLowerCase()}${g.cant && g.um ? ` (${num(g.cant, g.cant % 1 ? 2 : 0)} ${plural(g.um.toLowerCase(), g.cant)})` : ""} y no consta que haya entrado a ningún lugar.`, { a: "entrada", t: "Anotar la entrada", g }));
    if (cta) { const sg = E.sinGasto.filter(c => entreDias(c.f, hoy) <= 45); sg.slice(-6).reverse().forEach(c => pon("sg:" + c.id, 2, ["bodega", "contabilidad"], `Entraron ${H.resumenItems(c.items)} ${L(c.a).a} ${de(fechaTxt(c.f, hoy)).replace(/^del? /, x => x === "de " ? "" : "el ")}${c.prov ? ", de " + c.prov : ""}${c.total ? `, por ${plata(c.total)}` : ""}, y ese gasto no está en contabilidad.`, { a: "gasto", t: "Anotar el gasto", c })); if (sg.length > 6) pon("sg:mas", 1, ["bodega", "contabilidad"], `Hay ${sg.length - 6} compras más de la bodega que no están en contabilidad.`); }
    E.conGasto.filter(x => (x.distinto || []).length && entreDias(x.c.f, hoy) <= 21).forEach(x => x.distinto.forEach(d => { const P = H.producto(d.i.p); pon("dq:" + x.c.id + d.i.p, d.g.q > d.i.q ? 3 : 2, ["contabilidad", "bodega"], `De ${H.nombreCorto(P)} se pagaron ${H.cuanto(P, d.g.q)} ${de(fechaTxt(d.g.f, hoy))} y ${L(x.c.a).a} entraron ${H.cuanto(P, d.i.q)}.`); }));
    /* un producto que subió de precio en la última compra */
    [...new Set(b.gastos.concat(E.sinGasto.filter(c => c.total > 0 && c.items.length === 1).map(c => ({ p: c.items[0].p, q: c.items[0].q, f: c.f }))).filter(g => g.p && g.q > 0 && entreDias(g.f, hoy) <= 14).map(g => g.p))].forEach(p => { const r = cuentas.precios({ producto: H.producto(p).n }); if (r.ok && r.sube > 0.12) pon("pr:" + p + ":" + r.valor, 2, ["contabilidad", "bodega"], `Subió de precio ${H.nombreCorto(H.producto(p))}: ${fechaTxt(r.f, hoy)} se compró a ${plata(r.valor)} ${r.medida} y antes se pagaba ${plata(r.antes)} (${num(r.sube * 100, 0)} % más).`); });
    /* vasos que salieron contra vasos vendidos, entre los dos últimos conteos del local que tiene ventas cargadas */
    const l1 = (ctx.cfg.lugares.find(l => l.tipo === "local") || {}).id; if (l1 && b.ventas.length) [["vaso9", "Medium"], ["vaso12", "Big"]].forEach(([p, tam]) => {
      if (!H.producto(p)) return; const cs = st.movs.filter(m => m.tipo === "conteo" && m.ev.en === l1 && (m.lineas || []).some(x => x.p === p)).map(m => m.t); if (cs.length < 2) return; const [t1, t2] = cs.slice(-2), noche = t => +horaDe(t).slice(0, 2) >= 17, d = noche(t1) ? masDias(diaDe(t1), 1) : diaDe(t1), h = noche(t2) ? diaDe(t2) : masDias(diaDe(t2), -1); if (d > h || !b.limV.h || b.limV.h < h || entreDias(h, hoy) > 45) return;
      const usa = new Map(), lleva1 = v => { if (!usa.has(v.cod)) usa.set(v.cod, !!((lleva(v.n) || {})[p])); return usa.get(v.cod); }, vend = b.ventas.filter(v => v.f >= d && v.f <= h && lleva1(v)).reduce((s, v) => s + v.cant, 0), sal = r3(st.salidas.filter(s => s.l === l1 && s.p === p && s.t > t1 && s.t <= t2).reduce((s, x) => s + x.q, 0)), dif = Math.round(sal - vend); if (vend < 10 || Math.abs(dif) <= Math.max(5, vend * 0.04)) return;
      pon("vv:" + p + t2, dif > 0 ? 3 : 2, ["contabilidad", "bodega"], dif > 0 ? `${CAP(L(l1).en)} salieron ${num(sal, 0)} vasos ${tam} y se vendieron ${num(vend, 0)}: hay ${num(dif, 0)} que nadie explica (entre los dos últimos conteos).` : `${CAP(L(l1).en)} se vendieron ${num(vend, 0)} vasos ${tam} y solo salieron ${num(sal, 0)}: el conteo o el reporte de ventas tiene un error.`);
    });
    /* ── Contabilidad: lo que falta poner al día ── */
    if (cta) { const x = cuentas.alDia(), dias = z => z && z.dias, at = [];
      if (dias(x.ventas) > 2) at.push(`las ventas están hasta ${fechaTxt(x.ventas.f, hoy)}`); if (dias(x.gastos) > 4) at.push(`los gastos hasta ${fechaTxt(x.gastos.f, hoy)}`); if (dias(x.cierre) > 2) at.push(`los cierres hasta ${fechaTxt(x.cierre.f, hoy)}`); if (at.length) pon("at:" + hoy.slice(0, 7) + at.length, 2, ["contabilidad"], `Falta poner al día la contabilidad: ${lista(at)}.`);
      if (x.sinCerrar.length) { const v = x.sinCerrar.slice(-20), G = []; v.forEach(f => { const g = G[G.length - 1]; if (g && entreDias(g[1], f) === 1) g[1] = f; else G.push([f, f]); }); const dm = f => +f.slice(8) + "/" + f.slice(5, 7); pon("sc:" + v.join(), 2, ["contabilidad"], `Hay ${x.sinCerrar.length} ${x.sinCerrar.length === 1 ? "día" : "días"} con ventas y sin cierre de caja${G.length ? `: ${lista(G.slice(-6).map(g => g[0] === g[1] ? "el " + dm(g[0]) : `del ${dm(g[0])} al ${dm(g[1])}`))}` : ""}.`); }
      const cs = b.cierres.filter(c => c.contado != null).slice(-10), falta = r2(cs.filter(c => c.estado === "FALTANTE").reduce((s, c) => s - c.dif, 0)), sobra = r2(cs.filter(c => c.estado === "SOBRANTE").reduce((s, c) => s + c.dif, 0)); if (cs.length >= 3 && falta - sobra >= 10) pon("fc:" + cs[cs.length - 1].f, 3, ["contabilidad"], `En los últimos ${cs.length} cierres de caja faltan ${plata(r2(falta - sobra))}.`); }
  }
  /* ── Página web ↔ Contabilidad ── */
  const w = web && web.datos(); if (w) {
    const r = web.revisarPrecios() || { difieren: [], sueltos: [], faltan: [] }, cambio = (n, a, b, dond) => ({ a: "copiar", t: "Copiar el cambio", txt: `En www.frutireex.com${dond}, cambiar el precio de ${n}: dice ${plata(a)} y debe decir ${plata(b)}.` });
    if (conDinero) r.difieren.forEach(d => { const malo = Math.abs(d.web - d.catalogo) > 0.005, bien = malo ? d.catalogo : d.cobrado; pon("pw:" + d.n + d.web + bien, 3, ["web", "contabilidad"], malo ? `La página ofrece ${d.n} a ${plata(d.web)} y en el catálogo de ventas está a ${plata(d.catalogo)}.` : `La página ofrece ${d.n} a ${plata(d.web)} y en caja se está cobrando ${plata(d.cobrado)}.`, cambio(d.n, d.web, bien, "")); });
    r.sueltos.forEach(s => pon("ps:" + s.n + s.dice, 2, ["web"], `La página se contradice: en el menú ${s.n} está a ${plata(s.menu)}, pero otro texto dice «${s.txt}».`, cambio(s.n, s.dice, s.menu, `, en el texto «${s.txt}»`)));
    if (conDinero) r.faltan.forEach(x => pon("fw:" + x.n, 1, ["web", "contabilidad"], `${x.n} se vende a ${plata(x.precio)} y no está en la página.`));
    /* ── Página web ↔ Bodega: se ofrece algo que hoy no se puede preparar ── */
    ctx.cfg.lugares.filter(l => l.tipo === "local").forEach(l => { const por = new Map(); web.sePuede(l.id).forEach(x => x.no.forEach(p => por.set(p, (por.get(p) || []).concat(x.n)))); [...por.entries()].slice(0, 5).forEach(([p, ns]) => pon("ms:" + l.id + p, 3, ["web", "bodega"], `${CAP(L(l.id).en)} no hay ${p === "toppings" ? "toppings" : H.nombreCorto(H.producto(p))}, y la página ofrece ${ns.length > 4 ? ns.length + " malcriadas que lo llevan" : lista(ns)}.`, p === "toppings" ? null : { a: "pedir", t: "Pedir", p, l: l.id })); });
  }
  return out.sort((x, y) => y.nivel - x.nivel);
}
