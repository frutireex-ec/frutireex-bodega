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
const FAMILIAS = [["@u", /^(balde|caja|funda|lata|paquete|kilo|kg|libra|litro|racimo|tarro|saco|galon|docena|unidad|canasto|cubeta|rollo|botella|frasco|paca|olla|vaso|pack|bulto|cuarto|tarrina|cajon|tina|porcion|bidon|gaveta|copa|canastita|bolsa|jaba|caneca|sobre|quintal|arroba|bandeja|charol|jarra|carton|empaque|fardo|cajita|fundita|baldecito|botecito|bote|gramo|media)$/], ["@m", /^(dolar|centavo|plata|platita|dinero|billete|efectivo|usd|suelto|monto|saldo|moneda|vuelto|sencillo|lana|luca|bola|dolarito|centavito|liquidez|fondo)$/], ["@t", /^(hoy|ayer|anteayer|antier|manana|tarde|noche|lune|marte|miercole|jueve|vierne|sabado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|semana|quincena|me|ano|dia|ultimo|finde|feriado|rato|ratito|ahora|proximo|proxima|trimestre|semestre|jornada|turno)$/],
  ["@v", /^(caser[oa]|marchante|proveedor|vecin[oa]|chulla|comadre|compadre|muchach[oa]|don|dona|senora?|cliente|clienta|gente|socio|jefe|patron|repartidor|chofer|distribuidor|mayorista|vendedor|publico|chic[oa]|companer[oa]|dueno|equipo|personal|empleado)$/], ["@l", /^(bodega|produccion|local|locale|guayllabamba|cocina|sucursal|mostrador|barra|almacen|taller|planta|tienda|punto)$/], ["@g", /^(taxi|carrera|gasolina|almuerzo|luz|internet|arriendo|sueldo|arreglo|impresora|publicidad|uniforme|camiseta|permiso|letrero|moto|gas|contador|flete|plomero|electricista|alarma|planilla|imprenta|factura|cuota|foco|copia|cinta|multa|anticipo|adelanto|abono|deuda|prestamo|gasto|egreso|recarga|parqueo|peaje|bus|cerrajero|pintura|escoba|detergente|mantenimiento|quincena|jornal|comision|tramite|transporte|reparacion|desayuno|merienda|servicio|agua|telefono|honorario|nomina|pasaje|repuesto)$/],
  ["@pagar", /^(pag|cancel[eoa]|cancelam|abon|cost|gast[eoa]|gastam|compr|transf|deposit|debe|debo|deb[ií]|debiend|fia|sald[eoa]|liquid|cobr|desembols|solt[eoa]|soltar|soltam|invert|adeud|adquir|acredit|remuner|sufrag)/], ["@mover", /^(mand|envi|llev|sac|despach|traslad|muev|movi|sal(e|io|ieron|en|ga)$|remit|repart|transport|trasborda|pas(a|ale|ame|en|e|o|ando|amos)$|sub(e|i|an|imos|ale|ame)$|encamin|dirij|baj(a|ale|ame|en)$)/], ["@llega", /^(lleg|recib|entreg|traj|trae|trai|dej|vin|entr[aoeó]|ingres|descarg|cay(o|eron)$|cai|asom|arrib|aparec|desembarc|acog|recepcion|recept)/], ["@malo", /^(dan(o|a|ad)|bot[aeo]|botam|ca[iy]|romp|rot[oa]|reg(o|ad)|venc|pudr|podr|tir(ar|am|e|o)|malogr|perd(i|e)|echar|golpe|negr|basura|sirv|val[eg]|estrope|arruin|desperdici|agri|derram|revent|aplast|quebr|triz|viro|volte|caduc|hong|moho|descomp|ferment|desech|deterior|averi)/], ["@pide", /^(necesit|falt|ocup|solicit|pid|pedi|quier|requier|termin|acab|urg|encarg|quisier|requer|precis|mandenm|traig|abastec|surt|repon|provee)/],
  ["@hace", /^(hic|hiz|prepar|bat[ií]|derret|pic(o|a|q)|lav|arm[eoa]|cocin|quedaron|salieron|elabor|produj|produc|mezcl|licu|cort|pel(e|o|a|amos)|horne|fundi|alist|porcion|envas|cuaj|hierv|hirv)/], ["@cuenta", /^(cont[eoa]$|contam|contar|conteo|sobr|qued|inventari|arqueo|cuadr|cierr[aeo]|cerr(ar|am|em|o$|e$)|cierre|existenci|stock|rest(a|o|an)$|verific|recuent)/], ["@mente", /^(recuerd|recorda|acuerd|acord|olvid|memori|aprend|grab|sepa|sabe|present$|tengas|cuenta$|cabeza|mente|ensen|sabia)/], ["@ver", /^(muestr|mostr|abr[eií]|ensen|pantalla|ventana|pestana|mir(a|ar)$|ver$|pag[ií]na$|mapa|visualiz|proyect|despleg|desplieg|vistazo|grafic|seccion)/], ["@web", /^(resena|opinion|estrella|google|comentari|critic|menu$|carta$|web$|horari|client|instagram|facebook|tiktok|redes|calific|puntu|puntaje|queja|internet|resenia)/], ["@sis", /^(contifico|sistema|reporte|excel|archivo|pdf|descarg|baj(a|ar|ame|e)$|informe|resumen|balance|sri$|foto|adjunt|documento|comprobante|recibo|escan|captura|planilla|aplicacion|plataforma|csv|estadistic|consolid)/],
  ["@q", /^(cuant|que$|quien|cual|donde|como$|cuando|por$)/], ["@gana", /^(gan[aeo]|utilidad|rentab|margen|dejand|deja$|benefici|neto|limpio|lucr|provech|redit|perdid|rendimient|rindi)/], ["@vende", /^(vend|venta|factur|recaud|ingreso|comercial)/], ["@avisa", /^(avis|dile|cuental|notific|inform[ae]|recado|mensaje|sepan|coment|comuni|transmit|alert|enter[ea]|voz$|pregon|adviert|advert|digal)/], ["@corrige", /^(corrig|correg|cambi|borr|elimin|anul|deshaz|equivo|confund|perdon|eran|era$|fue$|rectific|modific|edit|revert|revers|error|correccion|repeti|duplic)/], ["@si", /^(si|claro|dale|correcto|exacto|listo|confirm|afirmativ|simon|obvio|proced|adelante|acuerdo|perfecto)/], ["@no", /^(no|nada|tampoco|todavia|negativ|nel|alto$|esper|aguant|deten)/],
  /* las de abajo son de lo que se conversa con el analista y de lo que se le encarga */
  ["@fut", /^(manana|proxim|vendra|sera|futur|pronostic|estim|proyecc|calcul|predic|esperam|pinta|tendr|venid|avecin|anticip|habra|venderem|haremo)/], ["@clima", /^(lluv|llov|lluev|sol$|solead|solazo|frio|calor|nub|aguacer|clima|tiempo|cielo|garua|temperatur|paragua|graniz|viento|tormenta|chubasc|mojar)/], ["@meta", /^(meta|objetiv|coron|cumpl|propus|proposit|reto$|desafi)/], ["@comp", /^(compar|versus|frente|diferenci|mejor|peor|igual|respecto|anterior|contrast|superam|lado$|variac|vari[oa])/], ["@raro", /^(rar[oa]|extran|sospech|anomal|irregular|descuadr|fuga|rob(o|a|an|ando)|chuec|misteri|inusual|anormal|desaparec|fraud|estaf)/], ["@idea", /^(idea|opin|piens|pens|parec|conven|convien|aconsej|recom|suger|consej|sucursal|delivery|domicilio|negocio|estrategi|promocion|plan$|proyecto|propuest)/], ["@hola", /^(hola|buen|salud|tal$)/], ["@chao", /^(graci|agradec|chao|chau|adio|hasta$|luego|amable|despid|descans)/], ["@ayuda", /^(ayud|funcion|usar|instruc|coman|manual|explic|guia|ensen|tutori|enseñ)/], ["@da", /^(alcanz|sufici|cubr|ajust|solvent|dispon|respald|presupuest|holgad)/], ["@dura", /^(dur[aeo]|alcanz|acab|termin|agot|aguant|rend|rind)/], ["@abre", /^(abr|apert|inici|empez|empiez|arranc|comenz|comienz)/], ["@cierra", /^(cerr|cierr|cuadr|arque|finaliz|conclu)/], ["@causa", /^(motiv|razon|causa|debe$|debio|expli|culpa|origen|origin|porque)/], ["@dato", /^(dato|numero|cifra|cuenta|calcul|suma|fuente|segur|exact|preciso|real$|certe)/], ["@prod", /^(producto|articulo|insumo|ingrediente|sabor|item|referencia|cosa|mercaderia|mercancia|existencia)/], ["@cruza", /^(cruz|coincid|cuadr|concili|cotej|corresp|empat|concuerd|calz|consta|verific|chequ|revis|comprueb)/]];
let LEX = { "@p": new Set(), "@k": new Set("reex mix split tropical exotica godzilla malcriada big medium babosa chill mini".split(" ")), "@x": new Set() };
/* Los productos, las personas y los lugares de este negocio: { productos: [nombres], personas: [nombres] } */
export function lexico({ productos, personas, menu }) { const de = v => new Set((v || []).flatMap(x => norm(x).split(" ")).map(singular).filter(x => x.length > 2 && !/^(con|para|del|las|los|grande|pequen[oa]|big|medium|vaso|caja|funda|lata|paquete|agua|blanc[oa]|negr[oa])$/.test(x))); LEX = { "@p": productos ? de(productos) : LEX["@p"], "@k": menu ? new Set([...LEX["@k"], ...de(menu)]) : LEX["@k"], "@x": personas ? de(personas) : LEX["@x"] }; MEMO.clear(); }
const MEMO = new Map(), familia = w => { let f = MEMO.get(w); if (f !== undefined) return f; f = []; for (const k in LEX) if (LEX[k].has(w)) f.push(k); for (const [k, re] of FAMILIAS) if (re.test(w)) f.push(k); if (MEMO.size > 20000) MEMO.clear(); MEMO.set(w, f); return f; };
export const h32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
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
/* rasgos → [casillas, valores], con largo 2. n: cuántas entradas tiene la red que va a leer */
export function entrada(txt, n = N) {
  const m = rasgos(txt), ac = new Map(); m.forEach((v, k) => { const h = h32(k), i = h % n, s = h & 0x80000000 ? -1 : 1; ac.set(i, (ac.get(i) || 0) + s * v); }); let l = 0; ac.forEach(v => { l += v * v; }); l = Math.sqrt(l) || 1; return { i: Int32Array.from(ac.keys()), v: Float32Array.from(ac.values(), v => v / l * 2) };
}

/* ───────────── La red ─────────────
   Cada red dice de qué tamaño es: R.N entradas y R.K neuronas. La pequeña viene dentro de la página, para que Rex entienda desde el primer segundo y sin internet;
   la grande se trae aparte, apenas abre, y la reemplaza. En la grande las conexiones van de a dos por byte (R.u, con la medida de cada renglón en R.esc) y solo los renglones
   que se mueven al aprender se guardan completos (R.mod): así aprende en un celular sin copiar ocho millones de números. */
export function nueva(semilla = 7, n = N, k = K) {
  let x = semilla >>> 0; const az = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296 - 0.5; }, llena = (c, z) => Float32Array.from({ length: c }, () => az() * z);
  return { N: n, K: k, E: llena(n * k, 0.12), b: new Float32Array(k), A: llena(QUIENES.length * k, 0.2), a: new Float32Array(QUIENES.length), C: llena(COSAS.length * k, 0.2), c: new Float32Array(COSAS.length) };
}
const blando = (o, n) => { let m = -1e9, s = 0; for (let i = 0; i < n; i++) if (o[i] > m) m = o[i]; for (let i = 0; i < n; i++) s += o[i] = Math.exp(o[i] - m); for (let i = 0; i < n; i++) o[i] /= s; return o; };
/* Le suma a h el renglón i, multiplicado por v */
function sumar(R, i, v, h) {
  const K = R.K, m = R.mod && R.mod.get(i); if (m) { for (let k = 0; k < K; k++) h[k] += m[k] * v; return; } const f = i * K; if (R.E) { const E = R.E; for (let k = 0; k < K; k++) h[k] += E[f + k] * v; return; }
  const u = R.u, e = R.esc[i] * v; if (e) for (let k = 0, j = f >> 1; k < K; k += 2, j++) { const z = u[j]; h[k] += ((z & 15) - 8) * e; h[k + 1] += ((z >> 4) - 8) * e; }
}
/* El renglón i completo, para verlo o para moverlo */
const renglon = (R, i) => { const h = new Float32Array(R.K); sumar(R, i, 1, h); return h; };
export function pasar(R, e) {
  const K = R.K, h = new Float32Array(K); for (let k = 0; k < K; k++) h[k] = R.b[k]; for (let j = 0; j < e.i.length; j++) sumar(R, e.i[j], e.v[j], h); for (let k = 0; k < K; k++) h[k] = Math.tanh(h[k]);
  const sal = (W, b, n) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0, f = i * K; k < K; k++) s += W[f + k] * h[k]; o[i] = s; } return blando(o, n); }; return { h, q: sal(R.A, R.a, QUIENES.length), p: sal(R.C, R.c, COSAS.length) };
}
/* Un paso de aprendizaje: mira la respuesta correcta y mueve cada conexión un poco hacia ella. Devuelve cuánto se equivocó. El entrenamiento de verdad lo hace entreno/red.c, que son estas mismas cuentas pero cien veces más rápido */
export function paso(R, e, quien, que, tasa, M) {
  const K = R.K, { h, q, p } = pasar(R, e), g = new Float32Array(K), pierde = -Math.log(Math.max(1e-9, q[quien])) - (que >= 0 ? Math.log(Math.max(1e-9, p[que])) : 0);
  const baja = (W, b, o, n, y, peso, Mw, Mb) => { for (let i = 0; i < n; i++) { const d = (o[i] - (i === y ? 1 : 0)) * peso; if (d < 1e-5 && d > -1e-5) continue; const f = i * K; for (let k = 0; k < K; k++) { g[k] += d * W[f + k]; const z = d * h[k]; if (Mw) { Mw[f + k] += z * z; W[f + k] -= tasa * z / Math.sqrt(Mw[f + k] + 1e-6); } else W[f + k] -= tasa * z; } if (Mb) { Mb[i] += d * d; b[i] -= tasa * d / Math.sqrt(Mb[i] + 1e-6); } else b[i] -= tasa * d; } };
  baja(R.A, R.a, q, QUIENES.length, quien, 0.6, M && M.A, M && M.a); if (que >= 0) baja(R.C, R.c, p, COSAS.length, que, 1, M && M.C, M && M.c);
  for (let k = 0; k < K; k++) { g[k] *= 1 - h[k] * h[k]; if (M) { M.b[k] += g[k] * g[k]; R.b[k] -= tasa * g[k] / Math.sqrt(M.b[k] + 1e-6); } else R.b[k] -= tasa * g[k]; }
  for (let j = 0; j < e.i.length; j++) { const f = e.i[j] * K, v = e.v[j]; if (R.mod) { let m = R.mod.get(e.i[j]); if (!m) R.mod.set(e.i[j], m = renglon(R, e.i[j])); for (let k = 0; k < K; k++) m[k] -= tasa * g[k] * v; continue; } for (let k = 0; k < K; k++) { const z = g[k] * v; if (M) { M.E[f + k] += z * z; R.E[f + k] -= tasa * z / Math.sqrt(M.E[f + k] + 1e-6); } else R.E[f + k] -= tasa * z; } } return pierde;
}
export const memoriaDePasos = (n = N, K_ = K) => ({ E: new Float32Array(n * K_).fill(0.01), b: new Float32Array(K_).fill(0.01), A: new Float32Array(QUIENES.length * K_).fill(0.01), a: new Float32Array(QUIENES.length).fill(0.01), C: new Float32Array(COSAS.length * K_).fill(0.01), c: new Float32Array(COSAS.length).fill(0.01) });
export const conexiones = R => R.N * R.K + R.b.length + R.A.length + R.a.length + R.C.length + R.c.length;

/* ───────────── Guardarla en poco espacio ───────────── */
const a64 = u8 => { if (typeof Buffer !== "undefined") return Buffer.from(u8).toString("base64"); let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
export const de64 = t => { if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(t, "base64")); const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const apretar = f => { let m = 0; for (let i = 0; i < f.length; i++) m = Math.max(m, Math.abs(f[i])); const k = m / 127 || 1, u = new Int8Array(f.length); for (let i = 0; i < f.length; i++) u[i] = Math.round(f[i] / k); return [+k.toPrecision(6), a64(new Uint8Array(u.buffer))]; };
export const estirar = ([k, t]) => { const u = new Int8Array(de64(t).buffer), f = new Float32Array(u.length); for (let i = 0; i < u.length; i++) f[i] = u[i] * k; return f; };
/* Las entradas son casi toda la red: ahí van dos conexiones por byte, con la medida de cada renglón aparte. Contesta lo mismo y pesa ocho veces menos. La medida es la que menos error deja, no la del número más grande */
export function apretarE(E, ancho) {
  const n = E.length / ancho, esc = new Float32Array(n), u = new Uint8Array(E.length / 2); for (let r = 0; r < n; r++) { const f = r * ancho; let m = 0; for (let k = 0; k < ancho; k++) m = Math.max(m, Math.abs(E[f + k])); if (!m) { u.fill(136, f / 2, (f + ancho) / 2); continue; }
    let mejor = m / 7, err = Infinity; for (const c of [1, 0.92, 0.85, 0.78, 0.7, 0.62, 0.55]) { const e = m * c / 7; let s = 0; for (let k = 0; k < ancho; k++) { const d = Math.max(-7, Math.min(7, Math.round(E[f + k] / e))) * e - E[f + k]; s += d * d; } if (s < err) { err = s; mejor = e; } }
    esc[r] = mejor; for (let k = 0; k < ancho; k++) { const q = Math.max(-7, Math.min(7, Math.round(E[f + k] / mejor))) + 8, j = (f + k) >> 1; u[j] |= k & 1 ? q << 4 : q; } } return { esc, u };
}
/* La pequeña, en texto, para ir dentro de la página */
export const guardarRed = R => { const { esc, u } = apretarE(R.E, R.K); return Object.assign({ E: ["2", R.K, apretar(esc), a64(u)] }, Object.fromEntries(["b", "A", "a", "C", "c"].map(k => [k, apretar(R[k])]))); };
export const abrirRed = J => { const R = Object.fromEntries(["b", "A", "a", "C", "c"].map(k => [k, estirar(J[k])])); R.K = R.b.length; R.esc = estirar(J.E[2]); R.u = de64(J.E[3]); R.N = R.esc.length; return R; };
/* La grande, en su propio archivo: «REX2», los cuatro tamaños, la medida de cada renglón, las salidas completas, las conexiones de dos en dos y, al final, sus datos (cuánto practicó, cómo fue mejorando y las frases de repaso) */
export function guardarGrande(R, datos) {
  const { esc, u } = apretarE(R.E, R.K), sal = [R.b, R.A, R.a, R.C, R.c], cola = new TextEncoder().encode(datos ? JSON.stringify(datos) : ""), largo = 20 + esc.length * 4 + sal.reduce((s, x) => s + x.length * 4, 0) + u.length + cola.length, B = new Uint8Array(largo), D = new DataView(B.buffer); B.set([82, 69, 88, 50]); [R.N, R.K, QUIENES.length, COSAS.length].forEach((x, i) => D.setInt32(4 + i * 4, x, true));
  let o = 20; for (const f of [esc, ...sal]) { B.set(new Uint8Array(f.buffer, f.byteOffset, f.length * 4), o); o += f.length * 4; } B.set(u, o); B.set(cola, o + u.length); return B;
}
export function abrirGrande(b) {
  const B = b instanceof Uint8Array ? b.slice().buffer : b, D = new DataView(B), u8 = new Uint8Array(B); if (u8.length < 20 || String.fromCharCode(...u8.subarray(0, 4)) !== "REX2") return null; const [n, k, q, c] = [0, 1, 2, 3].map(i => D.getInt32(4 + i * 4, true)); const fin = 20 + 4 * (n + k + q * k + q + c * k + c) + n * k / 2; if (q !== QUIENES.length || c !== COSAS.length || u8.length < fin) return null;
  const R = { N: n, K: k }; let o = 20; const saca = l => { const f = new Float32Array(B.slice(o, o + l * 4)); o += l * 4; return f; }; R.esc = saca(n); R.b = saca(k); R.A = saca(q * k); R.a = saca(q); R.C = saca(c * k); R.c = saca(c); R.u = u8.subarray(o, fin); R.datos = null; if (u8.length > fin) try { R.datos = JSON.parse(new TextDecoder().decode(u8.subarray(fin))); } catch (e) { return null; } return R;
}

/* ───────────── Usarla ───────────── */
export function crearInstinto(datos) {
  const I = { hay: !!(datos && datos.red), info: datos && datos.info || {}, etapas: datos && datos.etapas || [], aprendidas: 0, grande: false }; if (!I.hay) { I.leer = () => null; I.aprender = () => null; I.ponerGrande = () => false; return I; }
  let base = abrirRed(datos.red), R = null, aprendido = []; const viva = B => ({ N: B.N, K: B.K, esc: B.esc, u: B.u, mod: new Map(), b: B.b.slice(), A: B.A.slice(), a: B.a.slice(), C: B.C.slice(), c: B.c.slice() }); R = viva(base);
  const orden = o => [...o.keys()].sort((a, b) => o[b] - o[a]);
  /* ── La memoria inmediata ── Una persona aprende algo la primera vez que se lo dicen. La red necesita repetirlo para acomodarse, así que lo recién aprendido se guarda también como se dijo:
     si llega algo parecido, se entiende igual desde ya. Con dos recuerdos parecidos que dicen cosas distintas, no se mete. */
  const vistas = new Map(), huella = txt => { const m = rasgos(txt); let s = 0; m.forEach(v => { s += v * v; }); s = Math.sqrt(s) || 1; m.forEach((v, k) => m.set(k, v / s)); return m; }, igualdad = (a, b) => { let s = 0; const x = a.size < b.size ? a : b, y = x === a ? b : a; x.forEach((v, k) => { const w = y.get(k); if (w) s += v * w; }); return s; };
  I.parecida = (txt, solo) => { if (!vistas.size) return null; const h = huella(txt); let m = null, otra = 0; vistas.forEach(z => { if (solo && !solo.has(z.que)) return; const s = igualdad(h, z.h); if (!m || s > m.s) { if (m && m.que !== z.que) otra = Math.max(otra, m.s); m = { s, que: z.que, txt: z.txt }; } else if (z.que !== m.que) otra = Math.max(otra, s); }); return m && Object.assign(m, { otra, peso: Math.max(0, Math.min(1, (m.s - 0.6) / 0.22)) * Math.max(0, Math.min(1, (m.s - otra) / 0.08)) }); };
  const guardarVista = (txt, que) => { const k = norm(txt); vistas.delete(k); vistas.set(k, { h: huella(txt), que, txt }); if (vistas.size > 1500) vistas.delete(vistas.keys().next().value); };
  /* { quien, que, seguro, segundo, h (las neuronas), … } */
  /* solo: las clases que tienen sentido en ese momento (donde no se está hablando de fruta, no hace falta dudar entre un conteo y un gasto) */
  /* «¿a cómo está el Reex Big?»: lo del menú se vende, no se compra. La red duda entre las dos cosas porque se preguntan igual */
  const delMenu = txt => { const w = palabras(txt); return w.some(x => { const f = familia(x); return f.includes("@k") && !f.includes("@p"); }) && !w.some(x => /^(?:compr|proveedor|pag[aou]|nos$)/.test(x)); }, iv = COSAS.indexOf("ver_precio"), im = COSAS.indexOf("menu");
  I.leer = (txt, o = {}) => {
    const e = entrada(txt, R.N); if (!e.i.length) return null; const { h, q, p } = pasar(R, e), rec = o.sinMemoria ? null : I.parecida(txt, o.solo);
    if (o.solo) { let s = 0; COSAS.forEach((k, i) => { if (!o.solo.has(k)) p[i] = 0; s += p[i]; }); if (s > 0) for (let i = 0; i < p.length; i++) p[i] /= s; QUIENES.forEach((z, i) => { q[i] = 0; }); COSAS.forEach((k, i) => { q[QUIENES.indexOf(PIDE[k])] += p[i]; }); }
    if (p[iv] > 0.05 && p[im] > 0.01 && delMenu(txt)) { p[im] += p[iv]; p[iv] = 0; }
    if (rec && rec.peso > 0) { const w = rec.peso * 0.97, iq = QUIENES.indexOf(PIDE[rec.que]), ip = COSAS.indexOf(rec.que); for (let i = 0; i < p.length; i++) p[i] = p[i] * (1 - w) + (i === ip ? w : 0); for (let i = 0; i < q.length; i++) q[i] = q[i] * (1 - w) + (i === iq ? w : 0); }
    const qi = orden(q), pi = orden(p), que = COSAS[pi[0]], quien = QUIENES[qi[0]], r = { que, quien: PIDE[que] === quien ? quien : q[qi[0]] > p[pi[0]] ? quien : PIDE[que], seguro: p[pi[0]], seguroQuien: q[qi[0]], segundo: COSAS[pi[1]], margen: p[pi[0]] - p[pi[1]] }; if (rec && rec.peso > 0.3 && rec.que === que) r.recuerdo = rec.txt; if (o.todo) { r.h = h; r.q = q; r.p = p; r.peso = pesan(txt, pi[0]); } return r;
  };
  /* Cómo ve la red una palabra suelta: cuánto mueve a cada neurona */
  I.palabra = w => { const e = entrada(w, R.N), c = new Float32Array(R.K); for (let j = 0; j < e.i.length; j++) sumar(R, e.i[j], e.v[j], c); return c; };
  /* Qué palabras empujaron hacia esa respuesta, con el signo de cada una */
  function pesan(txt, cual) { const K = R.K, dir = new Float32Array(K); for (let k = 0; k < K; k++) dir[k] = R.C[cual * K + k]; const e = entrada(txt, R.N), { h } = pasar(R, e), m = rasgos(txt), r = []; m.forEach((v, s) => { if (s[0] === "~" || s === "corta" || /_|^\^?@|^\^ |^#/.test(s)) return; const z = h32(s), f = renglon(R, z % R.N), sg = z & 0x80000000 ? -1 : 1; let x = 0; for (let k = 0; k < K; k++) x += f[k] * sg * v * dir[k] * (1 - h[k] * h[k]); r.push([s.replace(/^\^/, "»"), x]); }); return r.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8); }
  /* Aprende con el uso. Después de cada frase repasa algunas de las de siempre, para no olvidar lo que ya sabía; si al final sabe menos, vuelve a como estaba. */
  let repaso = [], nota0 = 0; const nota = X => repaso.reduce((s, z) => { const p = pasar(X, z.e).p; let m = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[m]) m = i; return s + (m === z.que ? 1 : 0); }, 0) / (repaso.length || 1), ponRepaso = v => { repaso = (v || []).map(([t, k]) => ({ e: entrada(t, R.N), que: COSAS.indexOf(k), quien: QUIENES.indexOf(PIDE[k]) })); nota0 = nota(viva(base)); }; ponRepaso(datos.repaso); I.nota = () => nota(R);
  let turno = 0; I.aprender = (frases, o = {}) => {
    const v = frases.map(([t, k]) => ({ t, k, e: entrada(t, R.N), que: COSAS.indexOf(k), quien: QUIENES.indexOf(PIDE[k]) })).filter(z => z.que >= 0 && z.e.i.length); if (!v.length) return null;
    /* lo que había antes, solo de lo que se va a mover */ const K = R.K, /* pasos cortos: lo recién aprendido ya lo tiene la memoria inmediata, y así no se le mueve lo que sabía */ tasa = o.tasa || 0.008, sal = Object.fromEntries(["b", "A", "a", "C", "c"].map(k => [k, R[k].slice()])), antes = new Map(), toca = e => { e.i.forEach(i => { if (!antes.has(i)) { const m = R.mod.get(i); antes.set(i, m ? m.slice() : null); } }); };
    for (let w = 0; w < (o.vueltas || 2); w++) v.forEach(z => { toca(z.e); paso(R, z.e, z.quien, z.que, tasa); for (let j = 0; j < 3 && repaso.length; j++) { const y = repaso[turno++ * 37 % repaso.length]; toca(y.e); paso(R, y.e, y.quien, y.que, tasa * 0.35); } });
    const n = nota(R); if (n < nota0 - 0.015) { Object.assign(R, sal); antes.forEach((m, i) => { if (m) R.mod.set(i, m); else R.mod.delete(i); }); if (!o.soloRed) v.forEach(z => guardarVista(z.t, z.k)); return { ok: false, nota: n, recordada: !o.soloRed }; }
    let movidas = 0; if (o.contar) { antes.forEach((m, i) => { const x = R.mod.get(i), y = m || (() => { const h = new Float32Array(K); sumar({ K, u: R.u, esc: R.esc }, i, 1, h); return h; })(); for (let k = 0; k < K; k++) if (Math.abs(x[k] - y[k]) > 1e-5) movidas++; }); ["b", "A", "a", "C", "c"].forEach(k => { for (let i = 0; i < R[k].length; i++) if (Math.abs(R[k][i] - sal[k][i]) > 1e-5) movidas++; }); }
    v.forEach(z => { guardarVista(z.t, z.k); aprendido.push([z.t, z.k]); }); if (aprendido.length > 1500) aprendido = aprendido.slice(-1500); I.aprendidas += v.length; return { ok: true, nota: n, movidas };
  };
  /* Llegó la red grande: reemplaza a la pequeña y practica lo que ya se había aprendido aquí */
  I.ponerGrande = bytes => { const B = abrirGrande(bytes), dat = B && B.datos || {}; if (!B) return false; base = B; R = viva(B); I.grande = true; if (dat.info) I.info = Object.assign({}, I.info, dat.info); if (dat.etapas) I.etapas = dat.etapas; ponRepaso(dat.repaso || datos.repaso); const v = aprendido; aprendido = []; const n = I.aprendidas; if (v.length) I.aprender(v, { vueltas: 2 }); I.aprendidas = n; return true; };
  /* Eso no era: se olvida la frase, y al abrir otra vez ya no se practica */ I.suelta = txt => { const k = norm(txt), n = vistas.size; vistas.delete(k); aprendido = aprendido.filter(z => norm(z[0]) !== k); return vistas.size < n; };
  /* Las lecciones más viejas entran solo a la memoria inmediata, sin practicarlas otra vez */ I.recordar = v => { v.forEach(([t, k]) => { if (COSAS.includes(k)) guardarVista(t, k); }); return vistas.size; };
  I.deNuevo = () => { R = viva(base); I.aprendidas = 0; aprendido = []; vistas.clear(); }; I.pesos = () => R; I.recuerda = () => vistas.size; return I;
}
