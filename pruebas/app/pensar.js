/* Rex · pensar a fondo: lo que no tiene una cuenta exacta («¿qué opinas de abrir otro local en Cayambe?», «¿conviene vender a domicilio?»).
   1. El código junta los hechos del negocio.
   2. El modelo más fuerte piensa y pide lo que le falta, con herramientas que solo miran y calculan: no pueden cambiar nada.
   3. El código revisa que cada cifra de la respuesta salga de ahí. Si inventó una, se la devuelve para que la calcule o la quite; si insiste, esa frase no se dice. */
import { norm, num, CAP } from "./lenguaje.js"; import { plata, fechaTxt, masDias, MESES } from "./cuentas.js"; import { cuenta, cifras } from "./oficina.js";

const S = (description, mas) => Object.assign({ type: "STRING", description }, mas), T = (name, description, properties, required) => ({ name, description, parameters: { type: "OBJECT", properties, required } });
const MIRA = ["ventas", "gastos", "ganancia", "saldos", "deudas", "cierres", "precio_de_compra", "margen", "inventario", "pagina", "opiniones", "memoria"], ANALIZA = ["pronostico", "por_dia", "compara", "como_fue", "por_vaso", "precio_ideal", "mueve", "promo", "pagos", "alcanza", "clima", "se_acaba", "que_comprar", "raros", "meta", "equilibrio"];
export const HERRAMIENTAS = [
  T("mirar", "Lee los registros del negocio. Sirve para ver cuánto se vende o se gasta en algo, a cuánto se compra, cuánto deja cada malcriada, qué hay guardado o lo que los dueños han pedido recordar.", { que: S("margen = cuánto deja cada malcriada del menú; pagina = menú y precios que ve el cliente; memoria = lo que los dueños han contado", { enum: MIRA }), periodo: S("«octubre», «este mes», «últimos 28 días», «los últimos tres meses». Vacío = lo más reciente"), producto: S("Solo si es de uno: «Reex Big», «frutilla»"), categoria: S("Solo en gastos: arriendo, colaboradores, servicios, transporte, marketing, materia prima, insumos"), por: S("Solo en ventas o gastos: el desglose", { enum: ["producto", "dia_semana", "semana", "mes", "categoria", "proveedor"] }), tema: S("Solo en memoria: de qué") }, ["que"]),
  T("probar_cambio", "Calcula qué pasaría con las ventas y los gastos de verdad si cambian algo. Escríbelo como lo diría una persona, siempre con la cifra: «si abro otro local con un arriendo de 400 y dos sueldos de 460», «si contrato a alguien por 460», «si gasto 100 al mes en publicidad», «si subo el Reex Big a 4», «si vendo 15 % más», «si cierro los lunes», «si sube la frutilla 20 %».", { cambio: S("El cambio, con su cifra") }, ["cambio"]),
  T("analizar", "Otras cuentas ya hechas: pronostico = cuánto se va a vender; por_dia = cómo es un día de la semana; compara = dos períodos; por_vaso = cuánto queda limpio por vaso; precio_ideal = a cuánto vender algo; mueve = qué sube y qué baja; promo = el día para una promoción; pagos = lo que viene por pagar; alcanza = si hay plata para algo; equilibrio = cuánto vender para no perder.", { que: S("", { enum: ANALIZA }), pregunta: S("La pregunta completa: «los sábados contra los martes», «¿alcanza para una máquina de 800?»"), producto: S("") }, ["que"]),
  T("calcular", "Hace una cuenta exacta con cifras que ya tienes. Úsala para toda suma, resta o porcentaje que no te hayan dado hecho.", { cuenta: S("Solo números, + - * / y paréntesis, con punto para los decimales: «(400 + 920) / 30»") }, ["cuenta"])
];
const tablaTxt = (t, n = 24) => t ? [t.cab.join(" | ")].concat(t.filas.slice(0, n).map(f => f.join(" | "))).join("\n") : "", dicho = r => r ? [r.decir || r.error || r.pregunta || "Sin datos.", tablaTxt(r.tabla)].filter(Boolean).join("\n") : "Sin datos.";
const QUIEN = { ventas: ["contabilidad", "Buscar las ventas"], gastos: ["contabilidad", "Buscar los gastos"], ganancia: ["contabilidad", "Sacar la ganancia"], saldos: ["contabilidad", "Ver cuánta plata hay"], deudas: ["contabilidad", "Ver lo que se debe"], cierres: ["contabilidad", "Revisar los cierres de caja"], precio_de_compra: ["contabilidad", "Ver a cuánto se compra"], margen: ["web", "Ver cuánto deja cada malcriada"], inventario: ["bodega", "Ver qué hay guardado"], pagina: ["web", "Mirar la página"], opiniones: ["web", "Leer las opiniones"], memoria: ["memoria", "Recordar lo que me contaron"] };
export const quienHace = (n, a = {}) => n === "mirar" ? QUIEN[a.que] || ["contabilidad", "Buscar un dato"] : n === "probar_cambio" ? ["analista", `Probar «${String(a.cambio || "").replace(/^[¿\s]*(?:y )?si /i, "").slice(0, 60)}»`] : n === "calcular" ? ["analista", "Sacar una cuenta"] : ["analista", { pronostico: "Calcular lo que viene", por_dia: "Mirar día por día", compara: "Comparar", por_vaso: "Ver cuánto queda por vaso", precio_ideal: "Buscar el precio", pagos: "Ver los pagos que vienen", alcanza: "Ver si alcanza", equilibrio: "Ver cuánto hay que vender" }[a.que] || "Analizar los números"];

export function crearOjos({ an, cuentas, H, web, memoria }) {
  /* cuánto se vendió, se gastó y quedó en cada uno de los últimos meses */
  const meses = () => {
    const b = cuentas.base(), hoy = cuentas.hoy(), m = new Map(), z = k => { if (!m.has(k)) m.set(k, { v: 0, g: 0, n: 0, h: "" }); return m.get(k); }; [...b.dias.values()].forEach(d => { if (d.total > 0) { const x = z(d.f.slice(0, 7)); x.v += d.total; x.n++; if (d.f > x.h) x.h = d.f; } }); cuentas.todos().forEach(g => { if (!/INVERSI/.test(g.grupo || "") && m.has(g.f.slice(0, 7))) z(g.f.slice(0, 7)).g += g.total; });
    const L = [...m].sort().slice(-5); return L.length ? { ok: true, decir: `Ventas, gastos y lo que quedó, mes a mes${L[L.length - 1][1].h < masDias(hoy, -3) ? ` (las ventas están cargadas hasta ${fechaTxt(L[L.length - 1][1].h, hoy)})` : ""}.`, tabla: { cab: ["Mes", "Días con ventas", "Ventas", "Gastos", "Quedó", "Venta por día"], filas: L.map(([k, x]) => [CAP(MESES[+k.slice(5) - 1]), String(x.n), plata(Math.round(x.v)), plata(Math.round(x.g)), plata(Math.round(x.v - x.g)), plata(Math.round(x.v / x.n))]) } } : { ok: true, vacio: true, decir: "Todavía no hay meses cargados." };
  };
  const recuerdos = txt => { const v = memoria ? memoria.buscar(txt || "", { k: 6 }).map(x => x.m ? x.m.texto : x.texto).filter(Boolean) : []; return { ok: true, vacio: !v.length, decir: v.length ? "Lo que los dueños pidieron recordar: " + v.map(x => String(x).replace(/\.$/, "")).join(". ") + "." : "No han contado nada sobre eso." }; };
  const saldos = () => { const s = cuentas.saldos(), v = s.filas.filter(z => z.v != null && z.tipo !== "tarjeta"); return v.length ? { ok: true, decir: `Hay ${plata(s.total)} entre la caja, el efectivo guardado y los bancos${s.deudas ? `, y se deben ${plata(s.deudas)}: libres quedan ${plata(s.libre)}` : ", y no se debe nada"}.` } : { ok: true, vacio: true, decir: "Todavía no se sabe cuánta plata hay en las cuentas." }; };
  async function usar(n, a = {}) {
    try {
      if (n === "calcular") { const v = cuenta(a.cuenta || ""); return v == null ? { ok: false, error: "Esa cuenta no se puede hacer: solo números, + - * / y paréntesis." } : { ok: true, decir: `${a.cuenta} = ${num(v, 2)}` }; }
      if (n === "probar_cambio") { const c = String(a.cambio || ""); return an.usar("que_pasaria", { cambio: /^\s*si\b/i.test(c) ? c : "si " + c }); }
      if (n === "analizar") { if (!ANALIZA.includes(a.que)) return { ok: false, error: "Eso no lo sé analizar." }; const q = a.pregunta || a.producto || "", z = Object.assign({}, an.argumentos(a.que, q, {}), { que: a.que }); if (a.producto && !z.producto) z.producto = a.producto; if (q && !z.pregunta) z.pregunta = q; return an.usar(a.que, z) || { ok: false, error: "No hay datos para eso." }; }
      if (n !== "mirar") return { ok: false, error: "Esa herramienta no existe." }; const p = { periodo: a.periodo || "", producto: a.producto || undefined, por: a.por || undefined };
      switch (a.que) {
        case "ventas": return cuentas.ventas(p); case "gastos": return cuentas.gastos(Object.assign(p, { categoria: a.categoria || undefined })); case "ganancia": return a.periodo ? cuentas.resultado({ periodo: a.periodo }) : meses(); case "saldos": return saldos(); case "deudas": return cuentas.por_pagar({}); case "cierres": return cuentas.caja({ periodo: a.periodo || "este mes" });
        case "precio_de_compra": return a.producto ? cuentas.precios({ producto: a.producto }) : { ok: false, error: "¿De qué producto?" }; case "margen": return web ? web.margen({ producto: a.producto || undefined }) : { ok: false, error: "Sin datos." }; case "inventario": return H.consultar({ que: "inventario", producto: a.producto || undefined, todos: true });
        case "pagina": case "opiniones": if (!web) return { ok: false, error: "Sin datos." }; await web.leer().catch(() => null); return web.pagina({ que: a.que === "pagina" ? "menu" : "opiniones", producto: a.producto || undefined }); case "memoria": return recuerdos(a.tema || a.producto || "");
      }
      return { ok: false, error: "Eso no está en los registros." };
    } catch (e) { console.error("pensar", n, e); return { ok: false, error: "Esa consulta falló." }; }
  }
  return { usar, meses, recuerdos, saldos };
}

/* Las cifras que nadie dio. Se vale redondear («unos 6.500» por 6.547) y decir cuánto probar («cuatro semanas», «el 15 de enero») */
export function sueltas(txt, fuentes) {
  const hay = [...new Set(fuentes.flatMap(cifras))], t = String(txt).replace(/\b\d{1,2}(?: o \d{1,2})? (?=(?:d[ií]as?|semanas?|mes(?:es)?|fin(?:es)? de semana|s[aá]bados?|domingos?|personas?|veces|horas?|pasos?|cosas?|a[nñ]os?|minutos?|cuadras?|locales|sabores)\b)/gi, "").replace(/\b\d{1,2} de (?=enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)/gi, "").replace(/\b(?:dos|2) ?x ?1\b|\b2x1\b/gi, "");
  return [...new Set(cifras(t))].filter(n => !hay.some(h => h === n || Math.round(h) === n || Math.round(h * 10) / 10 === n || Math.round(h * 100) / 100 === n || n >= 20 && n % 5 === 0 && h > 0 && Math.abs(n - h) / h <= (n >= 100 ? 0.03 : 0.06)));
}
export const frasesDe = t => String(t).match(/[^.!?]+(?:[.,]\d+[^.!?]*)*[.!?]+["»]?/g) || [String(t)];
/* si insiste con una cifra inventada, se quita la frase donde está */
const sinMalas = (t, malas) => { const v = frasesDe(t).filter(f => !sueltas(f, []).some(n => malas.includes(n))); return v.length >= 2 ? v.join("").trim() : ""; }, limpio = t => String(t || "").replace(/[*#_`]/g, "").replace(/^\s*[-•]\s*/gm, "").replace(/\s*\n+\s*/g, " ").trim();

/* → { texto, cs, vueltas } · alPaso(ag, título, promesa) muestra a cada agente trabajando */
export async function razonar({ txt, antes = "", hechos = [], sigue = null, nube, sistema, usar, alPaso = (a, t, f) => f(), vueltas = 5, ms = 90000 }) {
  const cs = sigue ? sigue.cs.concat({ role: "user", parts: [{ text: `Ahora te dicen: ${txt}` }] }) : [{ role: "user", parts: [{ text: `${txt}${antes ? `\n\n(De esto se venía hablando: ${antes})` : ""}\n\nLO QUE YA CALCULÓ EL CÓDIGO\n\n${hechos.join("\n\n")}` }] }], fuentes = (sigue ? sigue.fuentes : []).concat(hechos, txt, antes); let aviso = false, texto = "", malas = [], n = 0;
  for (let v = 0; v < vueltas; v++) {
    const fin = v === vueltas - 1, r = await nube.pedir("ia", Object.assign({ nivel: "fuerte", pensar: "high", temp: 0.4, max: 8000, sistema, contents: cs, herramientas: HERRAMIENTAS }, fin ? { modo: "NONE" } : {}), ms); if (!r || !r.ok) throw Object.assign(new Error((r && r.msj) || "Sin respuesta"), { cod: r && r.cod }); n++;
    cs.push(Object.assign({ role: "model", parts: r.partes || [{ text: r.texto || "" }] }, r.crudo ? { crudo: r.crudo } : {})); const fs = (r.partes || []).filter(p => p.functionCall);
    if (fs.length && !fin) { cs.push({ role: "user", parts: await Promise.all(fs.map(async p => { const f = p.functionCall, a = f.args || {}, [ag, t] = quienHace(f.name, a), x = await alPaso(ag, t, () => usar(f.name, a)), d = dicho(x); fuentes.push(d); return { functionResponse: { name: f.name, id: f.id, response: { respuesta: d } } }; })) }); continue; }
    texto = limpio(r.texto); malas = texto ? sueltas(texto, fuentes) : []; if (texto && !malas.length) break;
    if (!aviso && !fin) { aviso = true; cs.push({ role: "user", parts: [{ text: texto ? `(Revisión del sistema, no de la persona. Estas cifras no salen de los datos: ${malas.slice(0, 6).map(z => num(z, z % 1 ? 2 : 0)).join("; ")}. Sácalas con una herramienta o quítalas, y vuelve a contestar completo, igual de corto.)` : "(Revisión del sistema, no de la persona. No contestaste. Contesta ahora, en máximo seis frases.)" }] }); continue; }
    texto = malas.length <= 3 ? sinMalas(texto, malas) : ""; break;
  }
  return { texto, cs, fuentes, vueltas: n, malas };
}
export { dicho as dichoTabla };
