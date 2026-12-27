/* Rex · la página web de la marca (www.frutireex.com), leída como la ve un cliente.
   Solo mira: saca el menú, los precios, el horario y las opiniones, y los compara con lo que se cobra y con lo que hay para preparar.
   No publica nada: si algo está mal, deja escrito el cambio para que lo haga quien maneja la página. */
import { norm, num, dinero, lista, CAP, singular } from "./lenguaje.js";
import { plata, r2, masDias } from "./cuentas.js";
import { RECETAS } from "./catalogo.js";

export const SITIO = "https://www.frutireex.com/";
const nPrecio = s => parseFloat(String(s).replace(/\.(?=\d{3})/g, "").replace(",", ".")), limpio = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(), TAM = { midium: "Medium", medium: "Medium", big: "Big" };

export function leerPagina(html, sitio) {
  const r = { t: Date.now(), menu: [], sueltos: [] }; html = String(html || "").replace(/<!--[\s\S]*?-->/g, "");
  /* las tarjetas del menú: {name:"Reex", fruit:"fresas", sizes:{Midium:[3.00,…], Big:[3.50,…]}} */
  const bloque = (html.match(/const MENU\s*=[\s\S]*?\n\s*\];/) || [""])[0]; for (const m of bloque.matchAll(/\{\s*name:\s*"([^"]+)"[^{]*?fruit:\s*"([^"]*)"[^{]*?sizes:\s*\{([^}]*)\}/g)) for (const z of m[3].matchAll(/(\w+):\s*\[\s*([\d.]+)/g)) r.menu.push({ n: m[1] + " " + (TAM[z[1].toLowerCase()] || z[1]), de: m[2], precio: +z[2], donde: "menú" });
  /* las estrellas (Godzilla, Reexita, Babosa): título y su precio */
  for (const m of html.matchAll(/<h3 class="disp" id="[^"]+">([^<]+)<span class="script">([^<]*)<\/span><\/h3>([\s\S]{0,1400}?)<span class="tag-price">\$\s?([\d.,]+)<\/span>/g)) if (!/<\/article>/.test(m[3])) r.menu.push({ n: (m[1] + " " + m[2]).trim(), de: limpio(m[3]).slice(0, 160), precio: nPrecio(m[4]), donde: "menú" });
  /* cualquier otro precio escrito en un texto de la página: tiene que decir lo mismo que el menú */
  const resto = html.replace(/<span class="tag-price">[^<]*<\/span>/g, " ").replace(bloque, " "); for (const m of resto.matchAll(/\$\s?(\d{1,3}(?:[.,]\d{2}))(?!\d)/g)) { const cerca = limpio(resto.slice(Math.max(0, m.index - 200), m.index + m[0].length).replace(/^[^<>]*>/, " ")), frase = CAP((cerca.split(/[.;:?!](?=\s)|['"]\s*[,+]/).pop() || cerca).trim()); r.sueltos.push({ precio: nPrecio(m[1]), txt: CAP(frase.replace(/^['"\s+,]+/, "")).slice(-140) }); }
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/); if (ld) try { const j = JSON.parse(ld[1]); r.horario = j.openingHours || ""; r.tel = j.telephone || ""; r.pueblo = (j.address || {}).addressLocality || ""; } catch (e) {}
  r.titulo = ((html.match(/<title>([^<]*)<\/title>/) || [])[1] || "").trim(); r.navidad = /NV_HASTA/.test(html); const f = html.match(/NV_HASTA\s*=\s*Date\.parse\("([^"]+)"/); if (f) r.navidad = Date.now() < Date.parse(f[1]); r.pronto = /class="pronto-tag"/.test(html);
  const g = (sitio || {}).google || {}; if (g.nota) { const fs = (g.resenas || []).map(x => x.fecha).filter(Boolean).sort(); r.google = { nota: g.nota, opiniones: g.opiniones, ultima: fs[fs.length - 1] || "", resenas: (g.resenas || []).length, revisado: (sitio || {}).revisado || g.fecha || "" }; }
  return r;
}
export function horarioTxt(h) { const m = String(h || "").match(/^Mo-Su (\d\d:\d\d)-(\d\d:\d\d)$/); return m ? `todos los días de ${m[1]} a ${m[2]}` : h || ""; }

/* «Exótica Big» y «Exotica Big», «Godzilla Reex» y «Godzilla»: la misma malcriada */
const clave = n => norm(n).split(" ").map(singular).filter(x => x && x !== "de").join(" ").replace("midium", "medium").replace(/^godzilla reex$/, "godzilla");
const DE = { reex: "reex", split: "split", mix: "mix", exotica: "exotica", tropical: "tropical", "reexita chill": "chill", "babosa chill": "babosa", godzilla: "godzilla" };
/* Lo que lleva cada una. Las cantidades salen de las recetas; para saber si se puede preparar basta con que haya. */
export function lleva(n) {
  const k = clave(n), tam = /big$/.test(k) ? "B" : "M", b = DE[k.replace(/ (medium|big)$/, "")]; if (!b) return null;
  if (b === "babosa") return { frutilla: 0.09, mango: 0.09, chamoy_dulce: 0.012, chamoy_salado: 0.012, tajin: 0.006, gusanitos: 0.02, vaso9: 1, tapa: 1 }; return RECETAS[b + "|" + (b === "godzilla" ? "U" : b === "chill" ? "M" : tam)] || null;
}
const NOTA_REC = " Con las recetas de referencia, que todavía hay que confirmar pesando.";

/* cuentas: contabilidad (puede no estar) · H: inventario */
export function crearWeb({ ctx, H, cuentas, traer }) {
  let w = null, pidiendo = null, error = "";
  const W = { datos: () => w, error: () => error, poner(x) { w = x; error = ""; },
    async leer(forzar) { if (w && !forzar && Date.now() - w.t < 600000) return w; if (!pidiendo) pidiendo = (async () => { try { const [h, s] = await Promise.all([traer(SITIO + "?rex=" + Date.now(), "texto"), traer(SITIO + "data/sitio.json?rex=" + Date.now(), "json").catch(() => null)]), x = leerPagina(h, s); if (!x.menu.length) throw new Error("no encontré el menú"); w = x; error = ""; return w; } catch (e) { error = "No pude leer la página web: " + e.message; return w; } finally { pidiendo = null; } })(); return pidiendo; } };
  const sinWeb = () => ({ ok: false, error: error || "Todavía no se ha leído la página web." });

  W.pagina = a => {
    if (!w) return sinWeb(); const q = norm(a.que || "menu"), t = [];
    if (/opinion|resena|google|estrella/.test(q)) return { ok: true, decir: w.google ? `En Google tiene ${num(w.google.nota, 1)} con ${num(w.google.opiniones, 0)} opiniones. La página muestra ${w.google.resenas}; la más nueva es del ${fechaCorta(w.google.ultima)}.` : "La página no trae las opiniones de Google." };
    if (/horario|contacto|telefono|direccion/.test(q)) return { ok: true, decir: `La página dice que se atiende ${horarioTxt(w.horario) || "(no dice el horario)"}${w.pueblo ? " en " + w.pueblo : ""}${w.tel ? `, teléfono ${w.tel}` : ""}.` };
    if (/estado|general|resumen/.test(q)) return { ok: true, decir: `La página está publicada, con ${w.menu.length} precios en el menú${w.navidad ? ", en modo Navidad" : ""}${w.pronto ? " y el anuncio de «Próximamente»" : ""}.${w.google ? ` Muestra ${num(w.google.nota, 1)} en Google con ${num(w.google.opiniones, 0)} opiniones.` : ""}` };
    let m = w.menu; if (a.producto) { const c = clave(a.producto).split(" "); m = m.filter(x => c.every(z => clave(x.n).split(" ").includes(z))); if (!m.length) return { ok: true, decir: `«${a.producto}» no está en el menú de la página.` }; }
    return { ok: true, decir: `En la página: ${lista(m.slice(0, a.producto ? 6 : 4).map(x => `${x.n} a ${plata(x.precio)}`))}${!a.producto && m.length > 4 ? ` y ${m.length - 4} más` : ""}.`, tabla: { cab: ["En el menú", "Precio"], filas: m.map(x => [x.n, plata2(x.precio)]) } };
  };
  const plata2 = dinero, fechaCorta = f => f ? f.slice(8, 10) + "/" + f.slice(5, 7) + "/" + f.slice(0, 4) : "";

  /* Precios: página ↔ catálogo de ventas ↔ lo que de verdad se cobró. También los que se contradicen dentro de la misma página. */
  W.revisarPrecios = () => {
    if (!w) return null; const b = cuentas && cuentas.hay() ? cuentas.base() : null, r = { difieren: [], faltan: [], sobran: [], sueltos: [], iguales: 0 }, cat = b ? [...b.cat.values()].filter(c => c.precio > 0 && c.vaso) : [];
    if (b) { const lim = b.limV.h, cobrado = c => { const v = b.ventas.filter(x => x.cod === c.cod && x.cant > 0).slice(-20), q = v.reduce((s, x) => s + x.cant, 0); return q ? r2(v.reduce((s, x) => s + x.total, 0) / q) : null; };
      w.menu.forEach(m => { const c = cat.find(x => clave(x.n) === clave(m.n)); if (!c) { r.sobran.push(m); return; } const co = cobrado(c), malo = Math.abs(c.precio - m.precio) > 0.005; if (malo || (co && Math.abs(co - m.precio) > 0.05)) r.difieren.push({ n: m.n, web: m.precio, catalogo: c.precio, cobrado: co, hasta: lim }); else r.iguales++; });
      cat.forEach(c => { if (!w.menu.some(m => clave(m.n) === clave(c.n))) { const v = b.ventas.filter(x => x.cod === c.cod); if (v.length && v[v.length - 1].f >= (lim ? lim.slice(0, 8) + "01" : "")) r.faltan.push({ n: c.n, precio: c.precio }); } }); }
    w.sueltos.forEach(s => { const m = w.menu.find(x => { const c = clave(x.n).split(" ")[0]; return norm(s.txt).split(" ").map(singular).includes(c); }), igual = w.menu.some(x => Math.abs(x.precio - s.precio) < 0.005 && (!m || clave(x.n).split(" ")[0] === clave(m.n).split(" ")[0])); if (m && !igual) r.sueltos.push({ n: m.n, menu: m.precio, dice: s.precio, txt: s.txt }); }); return r;
  };
  W.comparar_precios = () => {
    const r = W.revisarPrecios(); if (!r) return sinWeb(); const t = [], con = cuentas && cuentas.hay();
    r.difieren.forEach(d => t.push(`${d.n}: la página dice ${plata(d.web)} y ${Math.abs(d.web - d.catalogo) > 0.005 ? `el catálogo de ventas ${plata(d.catalogo)}` : `en caja se ha cobrado ${plata(d.cobrado)}`}`)); r.sueltos.forEach(s => t.push(`${s.n}: en el menú está a ${plata(s.menu)} y en otro texto de la página dice ${plata(s.dice)}`));
    const f = r.faltan.length ? ` Se vende y no está en la página: ${lista(r.faltan.map(x => `${x.n} (${plata(x.precio)})`))}.` : ""; return { ok: true, decir: (t.length ? `${t.length === 1 ? "Hay un precio que no coincide" : `Hay ${t.length} precios que no coinciden`}. ${CAP(t.join(". "))}.` : con ? `Los ${r.iguales} precios de la página coinciden con los de contabilidad.` : "Dentro de la página los precios no se contradicen.") + f + (con ? "" : " No pude compararlos con contabilidad."), tabla: t.length ? { cab: ["Producto", "Página", "Debería decir"], filas: r.difieren.map(d => [d.n, plata2(d.web), plata2(Math.abs(d.web - d.catalogo) > 0.005 ? d.catalogo : d.cobrado)]).concat(r.sueltos.map(s => [s.n + " (en un texto)", plata2(s.dice), plata2(s.menu)])) } : null };
  };
  /* Menú ↔ inventario: qué no se puede preparar en cada local porque se acabó algo */
  W.sePuede = l => { if (!w) return []; const st = H.estado(), TOP = ["oreo", "grageas", "masmelos", "coco", "mani", "nuez", "granola"], agot = p => { const q = st.stock[l][p]; return q != null && q <= 0.0005 && !!(st.conteos[l][p] || st.visto[l][p]); }; return w.menu.map(m => { const r = lleva(m.n); if (!r) return null; const no = Object.keys(r).filter(p => p === "toppings" ? TOP.every(agot) : p !== "tenedor" && p !== "servilleta" && agot(p)); return { n: m.n, no }; }).filter(Boolean); };
  W.disponible = a => {
    if (!w) return sinWeb(); const ls = ctx.cfg.lugares.filter(l => l.tipo === "local" && (!a.lugar || l.id === a.lugar)), st = H.estado(), t = ls.map(l => { if (!Object.keys(st.conteos[l.id]).length) return `${CAP(H.habla(l.id).en)} no se sabe: nadie ha contado`; const v = W.sePuede(l.id).filter(x => x.no.length); if (!v.length) return `${CAP(H.habla(l.id).en)} hay para preparar todo el menú`; const por = new Map(); v.forEach(x => x.no.forEach(p => por.set(p, (por.get(p) || []).concat(x.n)))); return `${CAP(H.habla(l.id).en)} no hay ${lista([...por.entries()].slice(0, 4).map(([p, ns]) => `${p === "toppings" ? "toppings" : H.nombreCorto(H.producto(p))} (${ns.length > 3 ? ns.length + " del menú lo llevan" : lista(ns)})`))}`; }); return { ok: true, decir: t.join(". ") + "." };
  };
  /* Precio ↔ costo de lo que lleva */
  /* cuánto trae cada una al mes: lo que deja por las que se venden */
  const traen = F => { if (!cuentas.hay()) return null; const b = cuentas.base(), h = b.limV.h, d = h && masDias(h, -27), u = new Map(); if (!h) return null; b.ventas.forEach(v => { if (v.f >= d) u.set(clave(v.n), (u.get(clave(v.n)) || 0) + v.cant); }); const l = F.filter(x => !x.sin.length).map(x => ({ n: x.n, v: (x.precio - x.costo) * (u.get(clave(x.n)) || 0) / 28 * 30.4 })).sort((x, y) => y.v - x.v)[0]; return l && l.v > 20 ? l : null; };
  W.margen = a => {
    if (!cuentas) return { ok: false, error: "Falta contabilidad para saber los costos." }; /* si la página no se pudo leer, sirven los precios del catálogo de ventas */ let m = w ? w.menu : cuentas.hay() ? [...cuentas.base().cat.values()].filter(c => c.precio > 0 && lleva(c.n)).map(c => ({ n: c.n, precio: c.precio })) : []; if (!m.length) return sinWeb(); const t = norm(a.pregunta || ""), pierde = /\b(?:perd|pierd)[a-z]*\b/.test(t); if (a.producto) { const c = clave(a.producto).split(" "); m = m.filter(x => c.every(z => clave(x.n).split(" ").includes(z))); if (!m.length) return { ok: false, error: `«${a.producto}» no está en el menú de la página.` }; }
    const TOPC = () => { const v = ["oreo", "grageas", "masmelos", "coco", "mani", "granola"].map(p => cuentas.costo(p)).filter(x => x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; }, filas = m.map(x => { const r = lleva(x.n); if (!r) return null; let s = 0; const sin = []; Object.keys(r).forEach(p => { const c = p === "toppings" ? TOPC() : cuentas.costo(p); if (c > 0) s += c * r[p]; else sin.push(p); }); return { n: x.n, precio: x.precio, costo: r2(s), sin }; }).filter(Boolean); if (!filas.length) return { ok: false, error: "No tengo la receta de eso." };
    /* si falta el precio de un ingrediente, no compite: parecería que deja más de lo que deja */
    const f = filas[0], pc = x => num((x.precio - x.costo) / x.precio * 100, 0) + " %", nomP = p => H.nombreCorto(H.producto(p)) || p, falta = x => lista(x.sin.filter(p => H.producto(p)).map(nomP)), inc = filas.filter(x => x.sin.length); return { ok: true, decir: (filas.length <= 2 ? filas.map(x => x.sin.length ? `${x.n} se vende a ${plata(x.precio)} y lo que lleva cuesta más de ${plata(x.costo)}, porque no hay precio de compra de ${falta(x)}` : `${x.n} se vende a ${plata(x.precio)} y lo que lleva cuesta unos ${plata(x.costo)}: quedan ${plata(r2(x.precio - x.costo))} (${pc(x)})`).join(". ") + "." : (() => { const o = (filas.length - inc.length > 1 ? filas.filter(x => !x.sin.length) : filas.slice()).sort((x, y) => (y.precio - y.costo) / y.precio - (x.precio - x.costo) / x.precio); const malas = o.filter(x => x.precio <= x.costo), mes = traen(filas); return `${pierde ? malas.length ? `${lista(malas.map(x => x.n))} ${malas.length > 1 ? "cuestan" : "cuesta"} más de lo que se cobra. ` : "Ninguna da pérdida con lo que lleva. " : ""}La que más deja es ${o[0].n} (${pc(o[0])}) y la que menos, ${o[o.length - 1].n} (${pc(o[o.length - 1])}).${mes ? ` Por lo que se vende, la que más dinero trae es ${mes.n}: unos ${plata(Math.round(mes.v / 10) * 10)} al mes.` : ""}${inc.length && inc.length < 4 ? ` De ${lista(inc.map(x => x.n))} falta el precio de ${lista([...new Set(inc.flatMap(x => x.sin))].filter(p => H.producto(p)).map(nomP))}.` : ""}`; })()) + " Solo cuenta los ingredientes y el empaque, no sueldos ni arriendo." + NOTA_REC, tabla: filas.length > 2 ? { cab: ["Malcriada", "Precio", "Le cuesta", "Deja"], filas: filas.map(x => [x.n, plata2(x.precio), (x.sin.length ? "más de " : "") + plata2(x.costo), x.sin.length ? "falta un precio" : pc(x)]) } : null, valor: f.costo };
  };
  return W;
}
