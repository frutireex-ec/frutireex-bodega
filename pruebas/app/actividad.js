/* Rex · qué está haciendo cada agente en este momento. No decide nada: solo lleva la cuenta, para que se vea en la oficina.
   Todo lo que aquí se anota pasó de verdad: una herramienta que se usó, una revisión, un recuerdo que se guardó. */
export const AGENTES9 = {
  orquestador: { n: "Rex", cargo: "el jefe", hace: "Recibe lo que le pides y se lo reparte a los demás.", color: "#F4F9E0" },
  contabilidad: { n: "Contabilidad", cargo: "la plata", hace: "Gastos, ventas, caja, deudas e informes.", color: "#8FD3C1" },
  analista: { n: "Analista", cargo: "el que piensa", hace: "Explica por qué cambian los números, calcula lo que viene y aconseja.", color: "#7FE3FF" },
  auditor: { n: "Auditor", cargo: "el que revisa", hace: "Busca lo raro y lo que no cuadra entre los demás.", color: "#FF8A73" },
  bodega: { n: "Bodega", cargo: "los productos", hace: "Lo que entra, lo que sale y lo que se está acabando.", color: "#CEE85D" },
  web: { n: "Página web", cargo: "los clientes", hace: "El menú, los precios y las reseñas de Google.", color: "#B4C4FF" },
  memoria: { n: "Memoria", cargo: "el que recuerda", hace: "Lo que le enseñan, las fechas y las costumbres del negocio.", color: "#FFA4D6" },
  paginas: { n: "Navegante", cargo: "internet", hace: "Entra a las páginas permitidas y baja los reportes.", color: "#F2A541" },
  charla: { n: "Recepción", cargo: "la conversación", hace: "Escucha, entiende la frase y contesta.", color: "#FFD84D" }
};
export const ORDEN9 = Object.keys(AGENTES9), COLOR9 = Object.fromEntries(ORDEN9.map(k => [k, AGENTES9[k].color])); /* los mismos colores que en el cerebro */
/* Qué agente hay detrás de cada herramienta */
const DE_HERR = { gasto: "contabilidad", pagar: "contabilidad", ingreso: "contabilidad", mover: "contabilidad", caja: "contabilidad", saldo: "contabilidad", recados: "contabilidad", informe: "contabilidad", analizar: "analista", memoria: "memoria", alarma: "memoria", pagina: "paginas", mostrar: "charla", soy: "charla", confirmar: "charla", terminar: "charla", corregir: "charla", encargo: "orquestador", registrar: "bodega", recibir: "bodega", despachar: "bodega", resolver: "bodega", contar: "bodega", avisar: "bodega", medida: "bodega", producto_nuevo: "bodega", responsable: "bodega", estoy_en: "bodega", cierre_caja: "contabilidad", oficina: "orquestador" };
export function agenteDe(n, a = {}) {
  if (n === "consultar") return /^(cuadre|revisar)$/.test(a.que) ? "auditor" : /^(margen)$/.test(a.que) ? "web" : /^(inventario|faltantes|en_camino|pedidos|movimientos)$/.test(a.que) ? "bodega" : "contabilidad";
  if (n === "preguntar_a") return /web/.test(a.agente || "") ? "web" : "bodega"; if (n === "analizar" && /^(raros)$/.test(a.que)) return "auditor"; if (n === "analizar" && a.que === "al_dia") return "orquestador"; return DE_HERR[n] || "charla";
}
const QUE_HACE = { gasto: "Anotando un gasto", pagar: "Anotando un pago", ingreso: "Anotando un ingreso", mover: "Moviendo dinero de cuenta", caja: "Con la caja", saldo: "Anotando un saldo", recados: "Viendo los recados", informe: "Armando el informe", memoria: "Buscando en la memoria", pagina: "En una página", mostrar: "Mostrando algo", corregir: "Corrigiendo", encargo: "Repartiendo el trabajo", registrar: "Anotando un movimiento", recibir: "Confirmando lo que llegó", despachar: "Despachando un pedido", resolver: "Resolviendo un faltante", contar: "Contando", avisar: "Avisando al equipo", medida: "Cambiando una medida", producto_nuevo: "Anotando un producto nuevo", responsable: "Anotando quién fue", cierre_caja: "Con la caja", oficina: "Preguntando en la oficina", consultar: "Revisando los datos", preguntar_a: "Preguntándole a otro" };
const ANALISIS = { como_va: "Viendo cómo va el negocio", por_que: "Buscando la causa", pronostico: "Calculando lo que viene", se_acaba: "Calculando para cuánto alcanza", que_comprar: "Haciendo la lista de compras", raros: "Buscando algo raro", equilibrio: "Calculando cuánto hay que vender", que_pasaria: "Probando el cambio", meta: "Midiendo la meta", consejos: "Pensando qué conviene", al_dia: "Juntando las novedades", clima: "Mirando el clima", compara: "Comparando los dos períodos", como_fue: "Viendo cómo estuvo", pagos: "Juntando los pagos que se vienen", alcanza: "Viendo si alcanza el dinero", por_dia: "Viendo cómo son esos días", por_vaso: "Calculando lo que deja cada vaso", precio_ideal: "Pensando el precio", mueve: "Viendo qué sube y qué baja", promo: "Buscando el día más flojo", pensar: "Pensándolo a fondo" };
export const queHace = (n, a = {}) => n === "analizar" ? ANALISIS[a.que] || "Haciendo cuentas" : QUE_HACE[n] || "Trabajando";

/* A.trabaja(agente, qué) … A.listo(agente, resultado). Quien mira se apunta con A.oir(f). */
export function crearActividad(ahora = () => Date.now()) {
  const A = { por: {}, hist: [] }, oyen = new Set(); ORDEN9.forEach(k => { A.por[k] = { estado: "libre", txt: "", t: 0, dijo: "", veces: 0 }; });
  const avisa = (tipo, ag) => oyen.forEach(f => { try { f(tipo, ag, A.por[ag]); } catch (e) { console.error(e); } });
  A.oir = f => { oyen.add(f); return () => oyen.delete(f); };
  A.trabaja = (ag, txt, mas = {}) => { const x = A.por[ag]; if (!x) return; x.estado = "trabaja"; x.txt = txt || ""; x.t = ahora(); x.veces++; x.solo = !!mas.solo; avisa("trabaja", ag); };
  A.listo = (ag, dijo, mas = {}) => { const x = A.por[ag]; if (!x) return; x.estado = "libre"; if (dijo) { x.dijo = dijo; x.tDijo = ahora(); } A.hist = A.hist.concat({ t: ahora(), ag, txt: x.txt, dijo: dijo || "", solo: !!(mas.solo || x.solo) }).slice(-60); avisa("listo", ag); };
  /* una herramienta que se usó en la conversación */
  A.herramienta = (n, a, r) => { const ag = agenteDe(n, a); A.trabaja(ag, queHace(n, a)); if (r) A.listo(ag, r.corto || r.decir || r.pregunta || ""); return ag; };
  A.trabajando = () => ORDEN9.filter(k => A.por[k].estado === "trabaja" && ahora() - A.por[k].t < 60000); return A;
}
