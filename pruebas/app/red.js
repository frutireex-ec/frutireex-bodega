/* Rex · su propia red neuronal, el «instinto».
   Es pequeña y corre en la página, sin internet: lee una frase y en un milisegundo dice de quién es el trabajo (bodega, contabilidad, página web, memoria…) y qué se está pidiendo.
   No reemplaza a Gemini, que es quien conversa: decide rápido, avisa cuando los dos no coinciden y contesta cuando no hay internet. La red de Gemini es de Google: no se puede ver ni entrenar.

   frase → rasgos (palabras, parejas de palabras y pedacitos de palabra) → N entradas → K neuronas → de quién es  y  qué pide
   Aprende de dos maneras: con el entrenamiento (entreno/entrenar.mjs, 90.000 frases) y con el uso: cada frase confirmada la ajusta un poquito (aprender). */
import { norm, singular } from "./lenguaje.js";

export const N = 8192, K = 96;
export const QUIENES = ["bodega", "contabilidad", "analista", "auditor", "web", "memoria", "paginas", "orquestador", "charla"];
/* Lo que se puede pedir y a quién le toca */
export const PIDE = {
  entrada: "bodega", envio: "bodega", recibir: "bodega", rechazar: "bodega", pedido: "bodega", despachar: "bodega", merma: "bodega", consumo: "bodega", preparacion: "bodega", conteo: "bodega", existencias: "bodega", movimientos: "bodega", medida: "bodega", producto_nuevo: "bodega", lugar: "bodega",
  gasto: "contabilidad", deuda: "contabilidad", pagar: "contabilidad", ingreso: "contabilidad", traspaso: "contabilidad", abrir_caja: "contabilidad", cerrar_caja: "contabilidad", contar_plata: "contabilidad", ver_ventas: "contabilidad", ver_gastos: "contabilidad", ver_ganancia: "contabilidad", ver_caja: "contabilidad", ver_dinero: "contabilidad", ver_deudas: "contabilidad", ver_precio: "contabilidad", informe: "contabilidad", cargar: "contabilidad",
  menu: "web", opiniones: "web", margen: "web", se_puede: "web",
  recuerda: "memoria", olvida: "memoria", que_sabes: "memoria",
  mostrar: "paginas", abrir_pagina: "paginas", bajar: "paginas",
  como_va: "analista", por_que: "analista", pronostico: "analista", se_acaba: "analista", que_comprar: "analista", que_pasaria: "analista", equilibrio: "analista", meta: "analista", consejo: "analista", pensar: "analista", clima: "analista", compara: "analista", como_fue: "analista", pagos: "analista", alcanza: "analista", por_dia: "analista",
  cruce: "auditor", raro: "auditor", al_dia: "orquestador", encargo: "orquestador", aviso: "orquestador",
  corregir: "charla", nombre: "charla", si: "charla", no: "charla", saludo: "charla", gracias: "charla", ayuda: "charla", explica: "charla"
};
export const COSAS = Object.keys(PIDE);

/* ───────────── De la frase a los rasgos ───────────── */
const NUMEROS = new Set("dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco treinta cuarenta cincuenta sesenta setenta ochenta noventa cien ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos mil medio media".split(" "));
const RELLENO = new Set("eh este pues mmm ah oye rex bueno porfa digamo vera ya noma mijo mijito pana ps pe che jefe oiga mira".split(" "));
/* La misma palabra, dicha de otra manera */
const IGUAL = { pa: "para", pal: "para", dolarito: "dolar", platita: "plata", dinerito: "dinero", cash: "efectivo", cajita: "caja", fundita: "funda", vasito: "vaso", todito: "todo", completito: "completo", ahorita: "ahora", rapidito: "rapido", poquito: "poco", preguntita: "pregunta", manito: "ayuda", mercaderia: "producto", encargo: "pedido", mandado: "pedido", chuzo: "local", monitor: "pantalla", proyectame: "muestrame" };
/* Familias de palabras: lo que la red ya sabe antes de empezar. Así «trece latas de lo que sea» se parece a «dos baldes de frutilla». */
const FAMILIAS = [["@u", /^(balde|caja|funda|lata|paquete|kilo|kg|libra|litro|racimo|tarro|saco|galon|docena|unidad|canasto|cubeta|rollo|botella|frasco|paca|olla|vaso|pack|bulto|cuarto|tarrina|cajon|tina|porcion|bidon|gaveta|copa|canastita)$/], ["@m", /^(dolar|centavo|plata|dinero|billete|efectivo|usd|suelto|monto|saldo)$/], ["@t", /^(hoy|ayer|anteayer|manana|tarde|noche|lune|marte|miercole|jueve|vierne|sabado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|semana|quincena|me|ano|dia|ultimo)$/],
  ["@v", /^(caser[oa]|marchante|proveedor|vecin[oa]|chulla|comadre|compadre|muchach[oa]|don|dona|senora?|cliente|gente)$/], ["@l", /^(bodega|produccion|local|locale|guayllabamba|cocina|sucursal)$/], ["@g", /^(taxi|carrera|gasolina|almuerzo|luz|internet|arriendo|sueldo|arreglo|impresora|publicidad|uniforme|camiseta|permiso|letrero|moto|gas|contador|flete|plomero|electricista|alarma|planilla|imprenta|factura|cuota|foco|copia|cinta|multa|anticipo|adelanto|abono|deuda|prestamo|gasto|egreso)$/],
  ["@pagar", /^(pag|cancel[eoa]|cancelam|abon|cost|gast[eoa]|gastam|compr|transf|deposit|debe|debo|deb[ií]|debiend|fia|sald[eoa]|liquid|cobr|desembols)/], ["@mover", /^(mand|envi|llev|sac|despach|traslad|muev|movi|sal(e|io|ieron|en|ga)$)/], ["@llega", /^(lleg|recib|entreg|traj|trae|trai|dej|vin|entr[aoeó]|ingres|descarg)/], ["@malo", /^(dan(o|a|ad)|bot[aeo]|botam|ca[iy]|romp|rot[oa]|reg(o|ad)|venc|pudr|podr|tir(ar|am|e|o)|malogr|perd(i|e)|echar|golpe|negr|basura|sirv|val[eg])/], ["@pide", /^(necesit|falt|ocup|solicit|pid|pedi|quier|requier|termin|acab)/],
  ["@hace", /^(hic|hiz|prepar|bat[ií]|derret|pic(o|a|q)|lav|arm[eoa]|cocin|quedaron|salieron)/], ["@cuenta", /^(cont[eoa]$|contam|contar|conteo|sobr|qued|inventari|arqueo|cuadr|cierr[aeo]|cerr(ar|am|em|o$|e$)|cierre)/], ["@mente", /^(recuerd|recorda|acuerd|acord|olvid|memori|aprend|grab|sepa|sabe|present$|tengas|cuenta$)/], ["@ver", /^(muestr|mostr|abr[eií]|ensen|pantalla|ventana|pestana|mir(a|ar)$|ver$|pag[ií]na$|mapa)/], ["@web", /^(resena|opinion|estrella|google|comentari|critic|menu$|carta$|web$|horari|client)/], ["@sis", /^(contifico|sistema|reporte|excel|archivo|pdf|descarg|baj(a|ar|ame|e)$|informe|resumen|balance|sri$|foto|adjunt)/],
  ["@q", /^(cuant|que$|quien|cual|donde|como$|cuando|por$)/], ["@gana", /^(gan[aeo]|utilidad|rentab|margen|dejand|deja$)/], ["@vende", /^(vend|venta|factur)/], ["@avisa", /^(avis|dile|cuental|notific|inform[ae]|recado|mensaje|sepan)/], ["@corrige", /^(corrig|correg|cambi|borr|elimin|anul|deshaz|equivo|confund|perdon|eran|era$|fue$)/], ["@si", /^(si|claro|dale|correcto|exacto|listo|confirm)/], ["@no", /^(no|nada|tampoco|todavia)$/]];
let LEX = { "@p": new Set(), "@k": new Set("reex mix split tropical exotica godzilla malcriada big medium babosa chill mini".split(" ")), "@x": new Set() };
/* Los productos, las personas y los lugares de este negocio: { productos: [nombres], personas: [nombres] } */
export function lexico({ productos, personas, menu }) { const de = v => new Set((v || []).flatMap(x => norm(x).split(" ")).map(singular).filter(x => x.length > 2 && !/^(con|para|del|las|los|grande|pequen[oa]|big|medium|vaso|caja|funda|lata|paquete|agua|blanc[oa]|negr[oa])$/.test(x))); LEX = { "@p": productos ? de(productos) : LEX["@p"], "@k": menu ? new Set([...LEX["@k"], ...de(menu)]) : LEX["@k"], "@x": personas ? de(personas) : LEX["@x"] }; MEMO.clear(); }
const MEMO = new Map(), familia = w => { let f = MEMO.get(w); if (f !== undefined) return f; f = []; for (const k in LEX) if (LEX[k].has(w)) f.push(k); for (const [k, re] of FAMILIAS) if (re.test(w)) f.push(k); if (MEMO.size > 20000) MEMO.clear(); MEMO.set(w, f); return f; };
const h32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
/* Muletillas de dos o tres palabras: no dicen qué se está pidiendo */
const MULETA = /\b(?:por favor(?:cito)?|por fa|a ver|o sea|es que|(?:hazme|haz|haga|hagame|hazte|si me haces|me haces) (?:el|un) favor(?:cito)?(?: de)?|(?:te|le|les) (?:cuento|digo|comento) que|fijat[ea] que|fijese que|como (?:le|te) digo|si me dices)\b/g;
export function palabras(txt) {
  const signo = /[¿?]/.test(txt), sinMuletas = z => { const y = z.replace(MULETA, " ").trim(); return /[a-z0-9]{2}/.test(y) ? y : z; }, t = sinMuletas(norm(String(txt || "").replace(/\$\s*(\d+(?:[.,]\d+)?)/g, " $1 dolares ").replace(/(\d+)[.,](\d\d)(?!\d)/g, " cifraconcentavos ").replace(/(\d)[.,](\d)/g, "$1$2"))).split(" ").filter(Boolean), r = [];
  t.forEach(w => { if (w === "cifraconcentavos") r.push("#.#"); else if (/^\d/.test(w) || NUMEROS.has(w)) { if (r[r.length - 1] !== "#") r.push("#"); } else if (!(RELLENO.has(singular(w)) && t.length > 3)) { const s = w === "dolare" ? "dolar" : singular(w); r.push(IGUAL[s] || s); } });
  if (signo) r.push("¿?"); return r;
}
/* { nombre del rasgo → peso }: los nombres sirven para mostrar en la pantalla qué fue lo que pesó */
export function rasgos(txt) {
  const w = palabras(txt), m = new Map(), pon = (k, v) => m.set(k, (m.get(k) || 0) + v); if (!w.length) return m; let ant = "^";
  w.forEach((x, i) => { pon(x, 1); if (i) pon(w[i - 1] + " " + x, 0.8); if (i > 1) pon(w[i - 2] + " _ " + x, 0.35); if (x.length > 4 && x[0] !== "#") { const z = "^" + x + "$"; for (let j = 0; j + 4 <= z.length; j++) pon("~" + z.slice(j, j + 4), 0.25); } const f = x[0] === "#" ? [x] : familia(x); f.forEach(k => { if (k[0] === "@") pon(k, 0.9); if (ant) pon(ant + " " + k, 0.45); }); if (f.length) ant = f[0]; });
  pon("^" + w[0], 0.7); if (w.length > 1) pon("^" + w[0] + " " + w[1], 0.5); if (w.length <= 2) pon("corta", 0.7); return m;
}
/* rasgos → [casillas, valores], con largo 1 */
export function entrada(txt) {
  const m = rasgos(txt), ac = new Map(); m.forEach((v, k) => { const h = h32(k), i = h % N, s = h & 0x80000000 ? -1 : 1; ac.set(i, (ac.get(i) || 0) + s * v); }); let n = 0; ac.forEach(v => { n += v * v; }); n = Math.sqrt(n) || 1; return { i: Int32Array.from(ac.keys()), v: Float32Array.from(ac.values(), v => v / n * 2) };
}

/* ───────────── La red ───────────── */
export function nueva(semilla = 7) {
  let x = semilla >>> 0; const az = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296 - 0.5; }, llena = (n, k) => Float32Array.from({ length: n }, () => az() * k);
  return { E: llena(N * K, 0.12), b: new Float32Array(K), A: llena(QUIENES.length * K, 0.2), a: new Float32Array(QUIENES.length), C: llena(COSAS.length * K, 0.2), c: new Float32Array(COSAS.length) };
}
const blando = (o, n) => { let m = -1e9, s = 0; for (let i = 0; i < n; i++) if (o[i] > m) m = o[i]; for (let i = 0; i < n; i++) s += o[i] = Math.exp(o[i] - m); for (let i = 0; i < n; i++) o[i] /= s; return o; };
export function pasar(R, e) {
  const h = new Float32Array(K); for (let k = 0; k < K; k++) h[k] = R.b[k]; for (let j = 0; j < e.i.length; j++) { const f = e.i[j] * K, v = e.v[j]; for (let k = 0; k < K; k++) h[k] += R.E[f + k] * v; } for (let k = 0; k < K; k++) h[k] = Math.tanh(h[k]);
  const sal = (W, b, n) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0, f = i * K; k < K; k++) s += W[f + k] * h[k]; o[i] = s; } return blando(o, n); }; return { h, q: sal(R.A, R.a, QUIENES.length), p: sal(R.C, R.c, COSAS.length) };
}
/* Un paso de aprendizaje: mira la respuesta correcta y mueve cada conexión un poco hacia ella. Devuelve cuánto se equivocó. */
export function paso(R, e, quien, que, tasa, M) {
  const { h, q, p } = pasar(R, e), g = new Float32Array(K), pierde = -Math.log(Math.max(1e-9, q[quien])) - (que >= 0 ? Math.log(Math.max(1e-9, p[que])) : 0);
  const baja = (W, b, o, n, y, peso, Mw, Mb) => { for (let i = 0; i < n; i++) { const d = (o[i] - (i === y ? 1 : 0)) * peso; if (d < 1e-5 && d > -1e-5) continue; const f = i * K; for (let k = 0; k < K; k++) { g[k] += d * W[f + k]; const z = d * h[k]; if (Mw) { Mw[f + k] += z * z; W[f + k] -= tasa * z / Math.sqrt(Mw[f + k] + 1e-6); } else W[f + k] -= tasa * z; } if (Mb) { Mb[i] += d * d; b[i] -= tasa * d / Math.sqrt(Mb[i] + 1e-6); } else b[i] -= tasa * d; } };
  baja(R.A, R.a, q, QUIENES.length, quien, 0.6, M && M.A, M && M.a); if (que >= 0) baja(R.C, R.c, p, COSAS.length, que, 1, M && M.C, M && M.c);
  for (let k = 0; k < K; k++) { g[k] *= 1 - h[k] * h[k]; if (M) { M.b[k] += g[k] * g[k]; R.b[k] -= tasa * g[k] / Math.sqrt(M.b[k] + 1e-6); } else R.b[k] -= tasa * g[k]; }
  for (let j = 0; j < e.i.length; j++) { const f = e.i[j] * K, v = e.v[j]; for (let k = 0; k < K; k++) { const z = g[k] * v; if (M) { M.E[f + k] += z * z; R.E[f + k] -= tasa * z / Math.sqrt(M.E[f + k] + 1e-6); } else R.E[f + k] -= tasa * z; } } return pierde;
}
export const memoriaDePasos = () => ({ E: new Float32Array(N * K).fill(0.01), b: new Float32Array(K).fill(0.01), A: new Float32Array(QUIENES.length * K).fill(0.01), a: new Float32Array(QUIENES.length).fill(0.01), C: new Float32Array(COSAS.length * K).fill(0.01), c: new Float32Array(COSAS.length).fill(0.01) });

/* ───────────── Guardarla en poco espacio: cada conexión en un byte ───────────── */
const a64 = u8 => { if (typeof Buffer !== "undefined") return Buffer.from(u8).toString("base64"); let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
const de64 = t => { if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(t, "base64")); const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const apretar = f => { let m = 0; for (let i = 0; i < f.length; i++) m = Math.max(m, Math.abs(f[i])); const k = m / 127 || 1, u = new Int8Array(f.length); for (let i = 0; i < f.length; i++) u[i] = Math.round(f[i] / k); return [+k.toPrecision(6), a64(new Uint8Array(u.buffer))]; };
export const estirar = ([k, t]) => { const u = new Int8Array(de64(t).buffer), f = new Float32Array(u.length); for (let i = 0; i < u.length; i++) f[i] = u[i] * k; return f; };
/* Las entradas son casi toda la red: ahí van dos conexiones por byte, con la medida de cada renglón aparte. Contesta lo mismo y pesa la mitad */
const apretar2 = (f, ancho) => { const n = f.length / ancho, esc = new Float32Array(n), u = new Uint8Array(Math.ceil(f.length / 2)); for (let r = 0; r < n; r++) { let m = 0; for (let k = r * ancho; k < (r + 1) * ancho; k++) m = Math.max(m, Math.abs(f[k])); esc[r] = m / 7; for (let k = r * ancho; k < (r + 1) * ancho; k++) { const q = (m ? Math.round(f[k] / esc[r]) : 0) + 8; u[k >> 1] |= k & 1 ? q << 4 : q; } } return ["2", ancho, apretar(esc), a64(u)]; };
const estirar2 = ([, ancho, e, t]) => { const u = de64(t), esc = estirar(e), f = new Float32Array(esc.length * ancho); for (let i = 0; i < f.length; i++) f[i] = ((i & 1 ? u[i >> 1] >> 4 : u[i >> 1] & 15) - 8) * esc[Math.floor(i / ancho)]; return f; };
export const guardarRed = R => Object.fromEntries(Object.entries(R).map(([k, f]) => [k, k === "E" ? apretar2(f, K) : apretar(f)]));
export const abrirRed = J => Object.fromEntries(Object.entries(J).map(([k, v]) => [k, v[0] === "2" ? estirar2(v) : estirar(v)]));

/* ───────────── Usarla ───────────── */
export function crearInstinto(datos) {
  const I = { hay: !!(datos && datos.red), info: datos && datos.info || {}, etapas: datos && datos.etapas || [], aprendidas: 0 }; if (!I.hay) { I.leer = () => null; I.aprender = () => null; return I; }
  let base = abrirRed(datos.red), R = null; const copia = x => Object.fromEntries(Object.entries(x).map(([k, f]) => [k, f.slice()])); R = copia(base);
  const orden = o => [...o.keys()].sort((a, b) => o[b] - o[a]);
  /* { quien, que, seguro, segundo, h (las neuronas), … } */
  /* solo: las clases que tienen sentido en ese momento (donde no se está hablando de fruta, no hace falta dudar entre un conteo y un gasto) */
  /* «¿a cómo está el Reex Big?»: lo del menú se vende, no se compra. La red duda entre las dos cosas porque se preguntan igual */
  const delMenu = txt => { const w = palabras(txt); return w.some(x => { const f = familia(x); return f.includes("@k") && !f.includes("@p"); }) && !w.some(x => /^(?:compr|proveedor|pag[aou]|nos$)/.test(x)); }, iv = COSAS.indexOf("ver_precio"), im = COSAS.indexOf("menu");
  I.leer = (txt, o = {}) => { const e = entrada(txt); if (!e.i.length) return null; const { h, q, p } = pasar(R, e); if (o.solo) { let s = 0; COSAS.forEach((k, i) => { if (!o.solo.has(k)) p[i] = 0; s += p[i]; }); if (s > 0) for (let i = 0; i < p.length; i++) p[i] /= s; QUIENES.forEach((z, i) => { q[i] = 0; }); COSAS.forEach((k, i) => { q[QUIENES.indexOf(PIDE[k])] += p[i]; }); } if (p[iv] > 0.05 && p[im] > 0.01 && delMenu(txt)) { p[im] += p[iv]; p[iv] = 0; } const qi = orden(q), pi = orden(p), que = COSAS[pi[0]], quien = QUIENES[qi[0]]; const r = { que, quien: PIDE[que] === quien ? quien : q[qi[0]] > p[pi[0]] ? quien : PIDE[que], seguro: p[pi[0]], seguroQuien: q[qi[0]], segundo: COSAS[pi[1]], margen: p[pi[0]] - p[pi[1]] }; if (o.todo) { r.h = h; r.q = q; r.p = p; r.peso = pesan(txt, pi[0]); } return r; };
  /* Qué palabras empujaron hacia esa respuesta, con el signo de cada una */
  function pesan(txt, cual) { const dir = new Float32Array(K); for (let k = 0; k < K; k++) dir[k] = R.C[cual * K + k]; const e = entrada(txt), { h } = pasar(R, e), m = rasgos(txt), r = []; m.forEach((v, s) => { if (s[0] === "~" || s === "corta" || /_|^\^?@|^\^ |^#/.test(s)) return; const z = h32(s), f = z % N * K, sg = z & 0x80000000 ? -1 : 1; let x = 0; for (let k = 0; k < K; k++) x += R.E[f + k] * sg * v * dir[k] * (1 - h[k] * h[k]); r.push([s.replace(/^\^/, "»"), x]); }); return r.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8); }
  /* Aprende con el uso. Después de cada frase repasa algunas de las de siempre, para no olvidar lo que ya sabía; si al final sabe menos, vuelve a como estaba. */
  const repaso = (datos.repaso || []).map(([t, k]) => ({ e: entrada(t), que: COSAS.indexOf(k), quien: QUIENES.indexOf(PIDE[k]) })), nota = X => repaso.reduce((s, z) => { const p = pasar(X, z.e).p; let m = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[m]) m = i; return s + (m === z.que ? 1 : 0); }, 0) / (repaso.length || 1), nota0 = nota(base); I.nota = () => nota(R);
  I.aprender = (frases, o = {}) => { const v = frases.map(([t, k]) => ({ e: entrada(t), que: COSAS.indexOf(k), quien: QUIENES.indexOf(PIDE[k]) })).filter(z => z.que >= 0 && z.e.i.length); if (!v.length) return null; const antes = copia(R), tasa = o.tasa || 0.05; let r = 0; for (let w = 0; w < (o.vueltas || 4); w++) v.forEach(z => { paso(R, z.e, z.quien, z.que, tasa); for (let j = 0; j < 3 && repaso.length; j++) { const y = repaso[r++ * 37 % repaso.length]; paso(R, y.e, y.quien, y.que, tasa * 0.35); } }); const n = nota(R); if (n < nota0 - 0.015) { R = antes; return { ok: false, nota: n }; } I.aprendidas += v.length; return { ok: true, nota: n }; };
  I.deNuevo = () => { R = copia(base); I.aprendidas = 0; }; I.pesos = () => R; return I;
}
