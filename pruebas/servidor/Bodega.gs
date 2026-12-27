/* ═════════ Rex · Bodega, Producción y Locales (ENTORNO DE PRUEBAS) ═════════
 * Entrega la página de Rex (doGet) y atiende lo que la página pide (doPost con ?app=bodega).
 *
 * Vive en el proyecto «Rex Fruti Reex» solo para usar la clave de Gemini que ya está en las propiedades del script:
 * la clave nunca sale de aquí, no se copia ni se muestra. No toca nada del bot de finanzas: tiene su propia hoja
 * («Rex Bodega (PRUEBAS)») y su propia implementación web.
 *
 * En doPost (Código.gs) va una sola línea al comienzo:
 *   if (e && e.parameter && e.parameter.app === 'bodega') return bodegaPost_(e); if (bodEsBodega_()) return HtmlService.createHtmlOutput('ok');
 *
 * Para empezar: ejecutar una vez «bodegaPreparar». Crea la hoja, sus pestañas y el enlace de conexión (pestaña «Conexión»).
 */

var BOD = {
  LIBRO: 'BODEGA_LIBRO_ID',      /* id de la hoja */
  EQUIPOS: 'BODEGA_EQUIPOS',     /* { codigo: nombre } de los equipos que se pueden conectar */
  N: 'BODEGA_N',                 /* cuántos registros hay */
  INV: 'BODEGA_INV_N',           /* hasta qué registro está al día la pestaña Inventario */
  EPOCA: 'BODEGA_EPOCA',         /* cambia cuando la hoja se vacía para empezar de cero: los equipos se enteran y también empiezan */
  FILA: 'BODEGA_FILA',           /* en qué fila están los nombres de las columnas: 1 (hoja vieja) o 4 (ordenada como la de contabilidad) */
  URL: '',                       /* dirección de la implementación de pruebas (se escribe solo en el editor) */
  WEB: 'https://frutireex-ec.github.io/frutireex-bodega/pruebas/',   /* donde se publica la página; el enlace de conexión apunta ahí */
  API: 'https://generativelanguage.googleapis.com/v1beta/',
  PAGINA: 'rex-bodega-pruebas.html',   /* archivo de Drive con la página: se usa siempre el más nuevo con este nombre */
  VOZ: ['gemini-4-live'],
  TEXTO: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'],
  FUERTE: ['gemini-helium', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  OIDO: ['gemini-transcribe-1', 'gemini-3.5-transcribe']
};

var BOD_HOJAS = {
  Inventario: ['PRODUCTO'],
  Entregas: ['FECHA', 'SALIÓ', 'LLEGÓ', 'DE', 'A', 'QUÉ SE ENTREGÓ', 'QUIÉN LO ENVIÓ', 'QUIÉN LO RECIBIÓ', 'ESTADO', 'NOVEDAD', 'CÓMO SE ANOTÓ', 'REGISTRO'],
  Movimientos: ['FECHA', 'HORA', 'MOVIMIENTO', 'PRODUCTO', 'CANTIDAD', 'MEDIDA', 'EN UNIDAD BASE', 'UNIDAD', 'SALE DE', 'ENTRA A', 'RESPONSABLE', 'OBSERVACIÓN', 'CÓMO SE ANOTÓ', 'COSTO', 'PROVEEDOR', 'ESTADO', 'REGISTRO', 'EQUIPO'],
  Novedades: ['FECHA', 'HORA', 'LUGAR', 'QUÉ PASÓ', 'PRODUCTOS', 'DE DÓNDE VENÍA', 'QUIÉN LO ENVIÓ', 'QUIÉN LO RECIBIÓ O REPORTÓ', 'DETALLE', 'EN QUÉ QUEDÓ', 'REGISTRO'],
  'Uso diario': ['FECHA', 'LUGAR', 'PRODUCTO', 'SE USÓ', 'EN UNIDAD BASE', 'UNIDAD', 'EN QUÉ', 'COSTO APROX.', 'REGISTRO'],
  Gastos: ['FECHA DEL GASTO', 'CATEGORÍA', 'PROVEEDOR / PERSONA', 'DETALLE', 'CANTIDAD', 'UM', 'VALOR UNIT.', 'IVA $', 'TOTAL', 'ESTADO', 'PAGADO CON', 'OBSERVACIONES', 'LUGAR', 'RESPONSABLE', 'CÓMO SE ANOTÓ', 'VALE', 'REGISTRO', 'EQUIPO'],
  Cierres: ['FECHA', 'LUGAR', 'VENTA SEGÚN SISTEMA', 'FONDO INICIAL', 'GASTOS PAGADOS CON LA CAJA', 'EFECTIVO CONTADO AL CIERRE', 'TRANSFERENCIAS DEL DÍA', 'EFECTIVO DE VENTAS', 'TOTAL COBRADO', 'DIFERENCIA', 'ESTADO', 'RETIRO', 'FONDO QUE QUEDA', 'OBSERVACIONES', 'RESPONSABLE', 'VALE', 'REGISTRO', 'EQUIPO'],
  Dinero: ['FECHA', 'TIPO', 'DETALLE', 'MONTO', 'SALE DE', 'ENTRA A', 'NOTA', 'RESPONSABLE', 'CÓMO SE ANOTÓ', 'ESTADO', 'REGISTRO', 'EQUIPO'],
  Ventas: ['FECHA', 'CÓDIGO', 'PRODUCTO', 'TOTAL $', 'CANTIDAD', 'ARCHIVO', 'QUIÉN LO CARGÓ', 'ESTADO', 'REGISTRO', 'EQUIPO'],
  Memoria: ['DESDE', 'QUÉ RECUERDA REX', 'QUÉ ES', 'QUIÉN LO VE', 'QUIÉN LO DIJO', 'CÓMO SE ANOTÓ', 'ESTADO', 'REGISTRO', 'EQUIPO'],
  Medidas: ['PRODUCTO', 'MEDIDA', 'TRAE', 'UNIDAD', 'SE LEE ASÍ', '¿CONFIRMADO?', 'QUIÉN LO DIJO', 'REGISTRO'],
  Productos: ['ID', 'PRODUCTO', 'CATEGORÍA', 'UNIDAD', 'EMPAQUES (se cambian en Medidas)', 'OTROS NOMBRES', 'MÍNIMOS', 'COSTO', 'PROVEEDOR', 'DURA (DÍAS)', 'ACTIVO'],
  Lugares: ['ID', 'NOMBRE', 'TIPO', 'SE ABASTECE DE', 'OTROS NOMBRES', 'ACTIVO'],
  Personas: ['NOMBRE', 'APODOS', 'LUGAR', 'ACTIVO'],
  Ajustes: ['AJUSTE', 'VALOR', 'PARA QUÉ SIRVE'],
  Documentos: ['FECHA', 'TIPO', 'NOMBRE', 'RESUMEN', 'REGISTROS CREADOS', 'ENLACE', 'HUELLA', 'EQUIPO'],
  Eventos: ['Id', 'N', 'Cuándo pasó', 'Tipo', 'Datos', 'Cuándo llegó', 'Equipo']
};
/* Cómo se ve cada pestaña, igual que en el Control Financiero de contabilidad: título, para qué sirve, los nombres de las columnas en la fila 4,
   naranja lo que escribe una persona y gris lo que llena Rex. t = título, s = para qué sirve, c = color de la pestaña, m = columnas que se escriben a mano,
   w = anchos, f = [columnas de fecha], h = [columnas de hora o texto], d = [columnas de dinero], filtro = se puede filtrar por persona, día o lugar */
var BOD_VISTA = {
  Inventario: { t: 'INVENTARIO', s: 'Lo que hay en cada lugar en este momento, en su empaque y en kilos, litros o unidades. Lo escribe Rex con cada registro: no se llena a mano.', c: '#2E8B57', m: [], w: [190, 130] },
  Entregas: { t: 'ENTREGAS', s: 'Constancia de cada entrega: quién la envió, quién la recibió, a qué hora y cómo llegó. Una fila por entrega.', c: '#2E8B57', m: [], w: [90, 70, 80, 130, 130, 300, 140, 140, 190, 260, 110, 120], f: [1], h: [2, 3], filtro: true },
  Movimientos: { t: 'MOVIMIENTOS', s: 'Todo lo que entró, salió, llegó, se preparó, se dañó, se gastó o se contó. Una fila por producto. Lo corregido o borrado no desaparece: queda marcado en ESTADO.', c: '#4A7BB7', m: [], w: [90, 60, 130, 190, 80, 80, 90, 70, 130, 130, 120, 280, 110, 70, 150, 130, 120, 90], f: [1], hh: [2], d: [14], filtro: true },
  Novedades: { t: 'NOVEDADES', s: 'Lo que llegó con problemas, incompleto o no se aceptó, y lo que se dañó: quién lo envió, quién lo recibió y en qué quedó.', c: '#C00000', m: [], w: [90, 60, 130, 150, 230, 130, 130, 170, 280, 180, 120], f: [1], h: [2], filtro: true },
  'Uso diario': { t: 'USO DIARIO', s: 'Cuánto se usó de cada producto cada día y en cada lugar: lo preparado, lo dañado, lo regalado y lo que falta entre dos conteos (lo vendido).', c: '#2E8B57', m: [], w: [90, 140, 200, 150, 90, 80, 240, 100, 170], f: [1], d: [8], filtro: true },
  Gastos: { t: 'GASTOS ANOTADOS CON REX', s: 'Las mismas columnas de EGRESOS del Control Financiero, para pasarlos sin volver a escribirlos.', c: '#E8A33D', m: [], w: [90, 150, 150, 230, 70, 60, 80, 60, 80, 90, 150, 220, 130, 120, 110, 100, 120, 90], f: [1], d: [7, 8, 9], filtro: true },
  Cierres: { t: 'CIERRES DE CAJA ANOTADOS CON REX', s: 'Las mismas columnas de CIERRE del Control Financiero. La diferencia la calcula Rex.', c: '#E8A33D', m: [], w: [90, 130, 100, 90, 110, 110, 110, 100, 90, 90, 100, 80, 90, 230, 120, 100, 120, 90], f: [1], d: [3, 4, 5, 6, 7, 8, 9, 10, 12, 13], filtro: true },
  Dinero: { t: 'DINERO QUE SE MOVIÓ, ANOTADO CON REX', s: 'Pagos de deudas, ingresos que no son ventas, traspasos entre la caja y las cuentas, y lo contado en cada cuenta. Son las columnas de MOVIMIENTOS del Control Financiero.', c: '#E8A33D', m: [], w: [90, 130, 260, 90, 200, 200, 240, 120, 110, 130, 120, 90], f: [1], d: [4], filtro: true },
  Ventas: { t: 'VENTAS CARGADAS CON REX', s: 'Cada reporte de ventas que se subió, producto por producto.', c: '#E8A33D', m: [], w: [90, 100, 260, 90, 80, 220, 130, 130, 120, 90], f: [1], d: [4], filtro: true },
  Memoria: { t: 'MEMORIA DE REX', s: 'Lo que le han enseñado y no debe olvidar. Se guarda por voz («recuerda que…») y se borra igual («olvida eso»). Aquí nunca van claves ni números de cuenta.', c: '#8E6BB5', m: [], w: [90, 480, 110, 130, 120, 110, 130, 120, 90], f: [1], filtro: true },
  Medidas: { t: 'MEDIDAS', s: 'Cuánto trae cada empaque. Rex convierte con esta tabla: «una caja de Oreo», «cinco fundas» o «diez kilos» van a la misma cuenta. Cambia aquí TRAE y UNIDAD, o agrega una fila; Rex lo lee en menos de un minuto.', c: '#E8A33D', m: [1, 2, 3, 4, 6], w: [200, 100, 80, 110, 340, 170, 130, 150] },
  Productos: { t: 'PRODUCTOS', s: 'La lista de productos, cómo más les dicen y el mínimo de cada lugar (B = bodega, P = producción, L1 y L2 = locales). Con el mínimo Rex avisa que algo se está acabando.', c: '#999999', m: [2, 3, 4, 6, 7, 8, 9, 10, 11], w: [120, 190, 120, 70, 210, 300, 190, 70, 170, 80, 70] },
  Lugares: { t: 'LUGARES', s: 'Los lugares y cómo se les dice al hablar.', c: '#999999', m: [2, 3, 4, 5, 6], w: [60, 180, 110, 130, 380, 80] },
  Personas: { t: 'PERSONAS', s: 'El equipo, con sus apodos separados por comas. Rex reconoce a cada quien por cualquiera de ellos.', c: '#999999', m: [1, 2, 3, 4], w: [150, 380, 150, 80] },
  Ajustes: { t: 'AJUSTES', s: 'Cómo se comporta Rex. Cambia solo la columna VALOR.', c: '#999999', m: [2], w: [200, 160, 620] },
  Documentos: { t: 'DOCUMENTOS', s: 'Las facturas, fotos y chats de WhatsApp que ya se leyeron.', c: '#999999', m: [], w: [120, 90, 230, 420, 90, 260, 120, 100], f: [1] }
};
var BOD_ORDEN = ['INICIO', 'Inventario', 'Entregas', 'Movimientos', 'Novedades', 'Uso diario', 'Gastos', 'Cierres', 'Dinero', 'Ventas', 'Memoria', 'Medidas', 'Productos', 'Lugares', 'Personas', 'Ajustes', 'Documentos', 'Conexión'];

/* En qué columna está cada cosa cuando un registro se anula o se completa: [vale, responsable, observación, registro] */
var BOD_COL = { Movimientos: [16, 11, 12, 17], Gastos: [16, 14, 12, 17], Cierres: [16, 15, 14, 17], Dinero: [10, 8, 7, 11], Ventas: [8, 7, 6, 9], Memoria: [7, 5, 3, 8] };
/* El dinero solo lo ven los dueños: estos registros no se mandan a los equipos del personal */
var BOD_PRIVADO = { gasto: 1, cierre: 1, pago: 1, ingreso: 1, traspaso: 1, apertura: 1, arqueo: 1, ventas: 1 };
function bodEsPrivado_(ev) { return !!(BOD_PRIVADO[ev.tipo] || ev.priv || ev.conta && ev.tipo !== 'recado'); }

/* ───────────── Página ───────────── */

function doGet() {
  return HtmlService.createHtmlOutput(bodPagina_()).setTitle('Rex · Fruti Reex')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1').addMetaTag('mobile-web-app-capable', 'yes').addMetaTag('apple-mobile-web-app-capable', 'yes');
}

function bodPagina_() {
  var c = CacheService.getScriptCache(), id = c.get('bod_pagina');
  if (!id) {
    var it = DriveApp.searchFiles("title = '" + BOD.PAGINA + "' and trashed = false"), mejor = null, f;
    while (it.hasNext()) { f = it.next(); if (!mejor || f.getLastUpdated() > mejor.getLastUpdated()) mejor = f; }
    if (!mejor) return '<p style="font:18px sans-serif;padding:40px">Falta subir la página de Rex.</p>';
    id = mejor.getId(); c.put('bod_pagina', id, 30);
  }
  return DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8');
}

/* ───────────── Entrada ───────────── */

function bodegaPost_(e) {
  var t0 = Date.now(), r;
  try {
    var q = JSON.parse(e.postData.contents), equipo = bodEquipo_(q.k);
    if (!equipo) r = { ok: false, error: 'equipo', msj: 'Este equipo no está conectado. Ábrelo con su enlace de conexión.' };
    else if (!BOD_OPS.hasOwnProperty(q.op)) r = { ok: false, error: 'op', msj: 'No conozco esa acción.' };
    else if (BOD_DUENOS[q.op] && !equipo.dueno) r = { ok: false, error: 'permiso', msj: 'Eso solo lo ven los dueños. Abre el enlace «Dueños» de la pestaña «Conexión».' };
    else r = BOD_OPS[q.op](q, String(q.disp || equipo.n).slice(0, 40), equipo.dueno);
  } catch (err) {
    console.error(err && err.stack || err);
    r = { ok: false, error: 'falla', msj: String(err && err.message || err).slice(0, 300) };
  }
  r.ms = Date.now() - t0;
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

/* La implementación de la bodega no atiende mensajes de Telegram (los del bot llegan a la suya). */
function bodEsBodega_() { return !!BOD.URL && ScriptApp.getService().getUrl() === BOD.URL; }

/* Quién es el equipo que llama: { n: nombre, dueno: sí o no }. El enlace de los dueños abre la Oficina; el del personal, no. */
function bodEquipo_(k) {
  if (!k || typeof k !== 'string' || k.length < 16) return null;
  var c = CacheService.getScriptCache(), g = c.get('bod_equipos');
  if (!g) { g = props().getProperty(BOD.EQUIPOS) || '{}'; c.put('bod_equipos', g, 300); }
  var m = JSON.parse(g), e = Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null;
  return e == null ? null : typeof e === 'string' ? { n: e || 'Equipo', dueno: false } : { n: e.n || 'Equipo', dueno: e.rol === 'dueno' };
}
var BOD_DUENOS = { conta: 1 };

var BOD_OPS = {
  hola: function (q, equipo, dueno) { var c = bodConfig_(); c.ok = true; c.n = bodN_(); c.hora = Date.now(); c.epoca = bodEpoca_(); c.hoja = props().getProperty(BOD.LIBRO) || ''; c.dueno = !!dueno; if (dueno) c.claude = bodClaudeEstado_(); return c; },
  pagina: function () { return { ok: true, html: bodPagina_(), servicio: ScriptApp.getService().getUrl() }; },
  token: function (q) { return bodToken_(q); },
  escuchar: function (q) { return bodEscuchar_(q); },
  ia: function (q, equipo, dueno) { if (!dueno) delete q.modelo; return bodIA_(q); },
  conta: function (q) { return bodConta_(q); },
  guardar: function (q, equipo, dueno) { return bodGuardar_(q, equipo, dueno); },
  traer: function (q, equipo, dueno) { return bodTraer_(q, equipo, dueno); },
  sembrar: function (q) { return bodSembrar_(q); },
  inventario: function (q) { return bodInventario_(q); },
  documento: function (q, equipo) { return bodDocumento_(q, equipo); }
};

/* ───────────── Hoja ───────────── */

var BOD_SS_;
function bodLibro_() {
  if (!BOD_SS_) {
    var id = props().getProperty(BOD.LIBRO);
    if (!id) throw new Error('Falta crear la hoja: ejecuta bodegaPreparar una vez.');
    BOD_SS_ = SpreadsheetApp.openById(id);
  }
  return BOD_SS_;
}
function bodHoja_(n) { return bodLibro_().getSheetByName(n); }
/* En qué fila están los nombres de las columnas. Eventos y Conexión siempre en la primera */
var BOD_FILA_;
function bodFila_(n) { if (n === 'Eventos' || n === 'Conexión') return 1; if (BOD_FILA_ == null) BOD_FILA_ = parseInt(props().getProperty(BOD.FILA) || '1', 10) || 1; return BOD_FILA_; }
/* Cuántas filas de datos hay, y las filas */
function bodDatos_(n, col, ancho) { var h = bodHoja_(n), f0 = bodFila_(n), u = h ? h.getLastRow() : 0; return u > f0 ? h.getRange(f0 + 1, col || 1, u - f0, ancho || 1) : null; }
/* La pestaña con sus títulos; si no está, la crea */
function bodHojaCon_(n) {
  var h = bodHoja_(n); if (h) return h;
  h = bodLibro_().insertSheet(n); bodVestir_(h, n); return h;
}
/* Títulos, colores, anchos y formatos de una pestaña. Se puede repetir: no toca los datos */
function bodVestir_(h, n, cab) {
  var v = BOD_VISTA[n], f0 = bodFila_(n), c = cab || BOD_HOJAS[n], max = h.getMaxRows();
  if (f0 >= 4 && v) {
    h.getRange(1, 1).setValue(v.t).setFontFamily('Arial').setFontSize(16).setFontWeight('bold').setFontColor('#B5254A');
    h.getRange(2, 1).setValue(v.s).setFontFamily('Arial').setFontSize(9).setFontColor('#555555');
    h.getRange(3, 1).setValue(v.m.length ? 'Naranja = escribir tú · Gris = automático' : 'Todo esto lo llena Rex: no se escribe a mano').setFontFamily('Arial').setFontSize(9).setFontWeight('bold').setFontColor(v.m.length ? '#E8A33D' : '#5B5B6B');
    h.setTabColor(v.c); h.setRowHeight(f0, 36);
  }
  var r = h.getRange(f0, 1, 1, c.length); r.setValues([c]).setFontFamily('Arial').setFontSize(10).setFontWeight('bold').setFontColor('#ffffff').setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
  r.setBackgrounds([c.map(function (x, i) { return v && v.m.indexOf(i + 1) >= 0 ? '#E8A33D' : '#5B5B6B'; })]); h.setFrozenRows(f0);
  if (!v) return;
  /* que ningún título se parta: la columna mide por lo menos lo que su palabra más larga (y la flecha del filtro) */
  c.forEach(function (t, i) { var larga = Math.max.apply(null, String(t).split(' ').map(function (x) { return x.length; })); h.setColumnWidth(i + 1, Math.max((v.w || [])[i] || 90, Math.ceil(larga * 8.8) + (v.filtro ? 44 : 20))); });
  var col = function (i, f) { h.getRange(f0 + 1, i, max - f0, 1).setNumberFormat(f); };
  (v.f || []).forEach(function (i) { col(i, 'dd/mm/yyyy'); }); (v.hh || []).forEach(function (i) { col(i, 'hh:mm'); }); (v.h || []).forEach(function (i) { col(i, '@'); }); (v.d || []).forEach(function (i) { col(i, '$#,##0.00'); });
}
/* Cada equipo pregunta cada pocos segundos si hay algo nuevo: eso se contesta de la memoria rápida, sin tocar la hoja. */
function bodRapido_() {
  var c = CacheService.getScriptCache(), g = c.get('bod_estado');
  if (g) return JSON.parse(g);
  var p = props().getProperties(), r = { n: parseInt(p[BOD.N] || '0', 10) || 0, epoca: p[BOD.EPOCA] || '1', inv: parseInt(p[BOD.INV] || '-1', 10) };
  c.put('bod_estado', JSON.stringify(r), 120); return r;
}
function bodAnotar_(que) { var r = bodRapido_(); Object.keys(que).forEach(function (k) { r[k] = que[k]; }); CacheService.getScriptCache().put('bod_estado', JSON.stringify(r), 120); }
function bodEpoca_() { return bodRapido_().epoca; }
function bodN_() { return bodRapido_().n; }
/* Un texto que empieza con = + - @ se guarda como texto, nunca como fórmula. */
function bodCelda_(v) {
  if (v == null) return '';
  if (typeof v === 'number' || typeof v === 'boolean' || v instanceof Date) return v;
  v = String(v).slice(0, 45000);
  return /^[=+\-@\t]/.test(v) ? "'" + v : v;
}

/* q.eventos = [{ id, t, tipo, …, filas: [[…]] }]. Se agregan los que no estaban; devuelve el número de cada uno y lo nuevo de otros equipos. */
function bodGuardar_(q, equipo, dueno) {
  var evs = (q.eventos || []).slice(0, 400), lock = LockService.getScriptLock(), res = { ok: true, asignados: {}, repetidos: [] };
  lock.waitLock(20000);
  try {
    var h = bodHoja_('Eventos'), otras = {}, n = Math.max(0, h.getLastRow() - 1), ya = {};
    if (n) h.getRange(2, 1, n, 2).getValues().forEach(function (f) { ya[f[0]] = f[1]; });
    var filas = [], cambios = [], productos = [], ahora = new Date();
    evs.forEach(function (ev) {
      if (!ev || !ev.id || !ev.tipo) return;
      if (ya[ev.id] != null) { res.asignados[ev.id] = ya[ev.id]; res.repetidos.push(ev.id); return; }
      n++; ya[ev.id] = n; res.asignados[ev.id] = n;
      var visible = ev.filas || [], donde = BOD_COL[ev.hoja] ? ev.hoja : 'Movimientos'; delete ev.filas; delete ev.hoja;
      ev.eq = equipo;
      filas.push([bodCelda_(ev.id), n, new Date(ev.t), bodCelda_(ev.tipo), JSON.stringify(ev), ahora, bodCelda_(equipo)]);
      visible.forEach(function (f) { f[0] = new Date(f[0]); if (donde === 'Movimientos') f[1] = new Date(f[1]); f[BOD_HOJAS[donde].length - 1] = equipo; (otras[donde] = otras[donde] || []).push(bodAncho_(f, BOD_HOJAS[donde].length)); });
      if ((ev.tipo === 'anula' || ev.tipo === 'dato') && ev.ref) cambios.push(ev);
      if (ev.tipo === 'producto' && ev.prod && ev.prod.id) productos.push(ev.prod);
    });
    if (filas.length) {
      h.getRange(h.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas);
      Object.keys(otras).forEach(function (k) { var hm = bodHojaCon_(k); hm.getRange(hm.getLastRow() + 1, 1, otras[k].length, otras[k][0].length).setValues(otras[k]); });
      /* anular un registro, o completarle el responsable o una observación, se ve en sus mismas filas */
      if (cambios.length) Object.keys(BOD_COL).forEach(function (k) {
        var hm = bodHoja_(k), c4 = BOD_COL[k], f1 = bodFila_(k) + 1; if (!hm || hm.getLastRow() < f1) return;
        var ids = hm.getRange(f1, c4[3], hm.getLastRow() - f1 + 1, 1).getValues();
        cambios.forEach(function (c) { ids.forEach(function (f, i) {
          /* quién lo cambió, en las filas nuevas del registro corregido */
          if (c.nuevo && c.resp && f[0] === c.nuevo) { var z = hm.getRange(i + f1, c4[2]); z.setValue(bodCelda_([z.getValue(), 'Cambiado por ' + c.resp].filter(String).join('. '))); return; }
          if (f[0] !== (c.tipo === 'dato' && c.de ? c.de : c.ref)) return; /* un «dato» con «de» dice quién anuló ese registro */
          if (c.tipo === 'anula' || c.de) hm.getRange(i + f1, c4[0]).setValue((c.nuevo || /^(Corregido|Completado)/.test(c.obs || '') ? 'CORREGIDO' : 'ANULADO') + (c.resp ? ' por ' + bodCelda_(c.resp) : ''));
          else { if (c.resp) hm.getRange(i + f1, c4[1]).setValue(bodCelda_(c.resp)); if (k === 'Movimientos' && (c.prov || c.entrega)) hm.getRange(i + f1, 15).setValue(bodCelda_(c.prov || c.entrega)); if (c.obs) { var o = hm.getRange(i + f1, c4[2]); o.setValue(bodCelda_([o.getValue(), c.obs].filter(String).join('. '))); } }
        }); });
      });
      if (productos.length) productos.forEach(bodProducto_);
      SpreadsheetApp.flush();
      props().setProperty(BOD.N, String(n));
    }
    if (n !== bodN_()) bodAnotar_({ n: n });
    res.n = n; res.epoca = bodEpoca_(); res.inv = bodRapido_().inv;
  } finally { lock.releaseLock(); }
  if (q.desde != null) res.hasta = bodHasta_(q.desde, res.n);
  if (q.desde != null && res.n > q.desde + filas.length) res.nuevos = bodLeer_(q.desde, equipo, dueno).filter(function (x) { return !(x.id in res.asignados); });
  return res;
}

/* Un producto que se agregó por voz, o un empaque que se aprendió, queda en la pestaña «Productos» para que lo revisen. */
function bodProducto_(p) {
  var h = bodHoja_('Productos'), d = bodDatos_('Productos'), ids = d ? d.getValues().map(function (f) { return String(f[0]); }) : [], i = ids.indexOf(p.id);
  var emp = (p.e || []).map(function (e) { return e[0] + ' = ' + String(e[1]).replace('.', ','); }).join('; ');
  if (i >= 0) { if (emp) h.getRange(i + bodFila_('Productos') + 1, 5).setValue(bodCelda_(emp)); }
  else if (p.n) h.appendRow([p.id, p.n, 'Otros', p.u || 'u', emp, (p.sin || []).join(', '), '', '', '', '', 'SÍ'].map(bodCelda_));
  CacheService.getScriptCache().remove('bod_config');
}

function bodAncho_(f, ancho) { var r = []; for (var i = 0; i < ancho; i++) r.push(bodCelda_(f[i])); return r; }

function bodTraer_(q, equipo, dueno) {
  var e = bodRapido_(), desde = Math.max(0, parseInt(q.desde, 10) || 0);
  return { ok: true, n: e.n, hasta: bodHasta_(desde, e.n), nuevos: e.n <= desde ? [] : bodLeer_(desde, equipo, dueno), epoca: e.epoca, inv: e.inv };
}
/* Se leen hasta 1500 por vez: aquí se dice hasta cuál, porque los de dinero no se devuelven a todos */
function bodHasta_(desde, n) { return Math.max(desde, Math.min(n, desde + 1500)); }

function bodLeer_(desde, equipo, dueno) {
  var h = bodHoja_('Eventos'), ult = h.getLastRow() - 1, cuantos = Math.min(1500, ult - desde);
  if (cuantos <= 0) return [];
  return h.getRange(desde + 2, 1, cuantos, 5).getValues().map(function (f) {
    try { var ev = JSON.parse(f[4]); ev.n = f[1]; return bodEsPrivado_(ev) && !dueno && ev.eq !== equipo ? null : ev; } catch (e) { return null; }
  }).filter(Boolean);
}

/* La página calcula el inventario; aquí solo se deja a la vista en la hoja (si es más nuevo que el que estaba). */
function bodInventario_(q) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var antes = parseInt(props().getProperty(BOD.INV) || '-1', 10);
    if (q.n < antes) return { ok: true, saltado: true };
    var h = bodHojaCon_('Inventario'), f0 = bodFila_('Inventario'), cab = q.cab.map(function (x) { return String(x).toUpperCase(); }), filas = (q.filas || []).map(function (f) { return bodAncho_(f, cab.length); }), antesCab = h.getRange(f0, 1, 1, cab.length).getValues()[0].join('|');
    if (h.getLastRow() >= f0) h.getRange(f0, 1, h.getLastRow() - f0 + 1, Math.max(h.getLastColumn(), cab.length)).clearContent();
    if (antesCab !== cab.join('|')) { bodVestir_(h, 'Inventario', cab); h.setFrozenColumns(1); } else h.getRange(f0, 1, 1, cab.length).setValues([cab]);
    if (filas.length) h.getRange(f0 + 1, 1, filas.length, cab.length).setValues(filas);
    /* Entregas, Novedades, Uso diario y Medidas: la página las calcula y aquí se ponen en su fila */
    Object.keys(q.tablas || {}).forEach(function (n) { if (BOD_TABLAS[n]) bodPoner_(n, q.tablas[n]); });
    props().setProperty(BOD.INV, String(q.n)); bodAnotar_({ inv: q.n });
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* Pone cada fila en su sitio: la que ya estaba (por su REGISTRO, en la última columna) se cambia; la nueva se agrega al final */
var BOD_TABLAS = { Entregas: 1, Novedades: 1, 'Uso diario': 1, Medidas: 1 };
function bodPoner_(n, filas) {
  if (!filas || !filas.length) return 0;
  var h = bodHojaCon_(n), f0 = bodFila_(n), ancho = BOD_HOJAS[n].length, d = bodDatos_(n, 1, ancho), k = {}, nuevas = [], hechas = 0, baja = function (x) { return String(x).trim().toLowerCase(); };
  if (d) d.getValues().forEach(function (x, i) { var c = x[ancho - 1]; if (c !== '') k[c] = f0 + 1 + i; if (n === 'Medidas' && x[0] !== '') k['@' + baja(x[0]) + '|' + baja(x[1])] = f0 + 1 + i; });
  filas.slice(0, 1500).forEach(function (f) {
    f = bodAncho_(f, ancho); if (n !== 'Medidas') f[0] = new Date(f[0]); else f[2] = bodNum_(f[2]);
    var c = f[ancho - 1], en = k[c] || (n === 'Medidas' ? k['@' + baja(f[0]) + '|' + baja(f[1])] : 0);
    if (en > 0) { h.getRange(en, 1, 1, ancho).setValues([f]); if (n === 'Medidas') bodSeLee_(h, en, 1); hechas++; }
    else if (en < 0) nuevas[-en - 1] = f; else { nuevas.push(f); k[c] = -nuevas.length; }
  });
  if (nuevas.length) { var u = Math.max(h.getLastRow(), f0) + 1; h.getRange(u, 1, nuevas.length, ancho).setValues(nuevas); if (n === 'Medidas') bodSeLee_(h, u, nuevas.length); }
  if (n === 'Medidas') CacheService.getScriptCache().remove('bod_config');
  return hechas + nuevas.length;
}
function bodNum_(v) { if (typeof v === 'number') return v; var x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : v; }
/* «1 caja de Oreo = 12 kilos = 26,5 libras»: es una fórmula, así cambia sola cuando alguien corrige el número */
function bodSeLee_(h, fila, cuantas) { var r = []; for (var i = 0; i < cuantas; i++) { var f = fila + i; r.push(['=IF(A' + f + '="";"";"1 "&B' + f + '&" de "&A' + f + '&" = "&C' + f + '&" "&IF(C' + f + '=1;REGEXREPLACE(D' + f + '&"";"(dad)es$|s$";"$1");D' + f + ')&IF(LEFT(D' + f + ';4)="kilo";" = "&ROUND(C' + f + '*220462/100000;1)&" libras";""))']); } h.getRange(fila, 5, cuantas, 1).setFormulas(r); }

/* ───────────── Lugares, personas, productos y ajustes (se editan en la hoja) ───────────── */

function bodConfig_() {
  var c = CacheService.getScriptCache(), g = c.get('bod_config');
  if (g) return JSON.parse(g);
  function filas(n) { var d = bodHoja_(n) ? bodDatos_(n, 1, BOD_HOJAS[n].length) : null; return d ? d.getDisplayValues().filter(function (f) { return f[0] !== ''; }) : []; }
  var si = function (v) { return !/^(no|n|0|falso|inactivo)$/i.test(String(v).trim()); };
  var r = {
    lugares: filas('Lugares').filter(function (f) { return si(f[5]); }).map(function (f) { return { id: f[0], n: f[1], tipo: f[2], de: f[3], sin: f[4] }; }),
    personas: filas('Personas').filter(function (f) { return si(f[3]); }).map(function (f) { return { n: f[0], ap: f[1], lugar: f[2] }; }),
    productos: filas('Productos').map(function (f) { return { id: f[0], n: f[1], cat: f[2], u: f[3], e: f[4], sin: f[5], min: f[6], c: f[7], prov: f[8], per: f[9], act: si(f[10]) }; }),
    /* la tabla de medidas: el número se lee como número, para que «4,536» no se confunda con cuatro mil */
    medidas: (function () { var d = bodHoja_('Medidas') ? bodDatos_('Medidas', 1, BOD_HOJAS.Medidas.length) : null; return d ? d.getValues().filter(function (f) { return f[0] !== '' && f[1] !== ''; }).map(function (f) { return { p: String(f[0]), m: String(f[1]), t: bodNum_(f[2]), u: String(f[3]), ok: String(f[5]), quien: String(f[6]), id: String(f[7]) }; }) : []; })(),
    ajustes: {}
  };
  filas('Ajustes').forEach(function (f) { r.ajustes[f[0]] = f[1]; });
  var s = JSON.stringify(r);
  if (s.length < 95000) c.put('bod_config', s, 60);
  return r;
}

/* La primera vez, la página llena las pestañas que estén vacías (los productos del catálogo, por ejemplo). Nunca pisa lo escrito. */
function bodSembrar_(q) {
  var hechas = [];
  ['Lugares', 'Productos', 'Ajustes', 'Medidas'].forEach(function (n) {
    var f = q[n]; if (!f || !f.length) return;
    var h = bodHojaCon_(n), f0 = bodFila_(n); if (h.getLastRow() > f0) return;
    if (n === 'Medidas') { bodPoner_(n, f); hechas.push(n); return; }
    f = f.map(function (x) { return bodAncho_(x, BOD_HOJAS[n].length); });
    h.getRange(f0 + 1, 1, f.length, f[0].length).setNumberFormat('@').setValues(f);
    hechas.push(n);
  });
  CacheService.getScriptCache().remove('bod_config');
  return { ok: true, hechas: hechas };
}

/* ───────────── Contabilidad (solo para los dueños) ─────────────
   Lee el Control Financiero y manda sus filas compactas; NUNCA escribe en él. Las sumas las hace la página, con código.
   La página pregunta cada pocos segundos: si nadie tocó el archivo, se contesta «igual» sin abrirlo. */
function bodConta_(q) {
  var ss = libro(), c = CacheService.getScriptCache(), sello = c.get('bod_conta');
  if (!sello) { sello = String(DriveApp.getFileById(ss.getId()).getLastUpdated().getTime()); c.put('bod_conta', sello, 15); }
  if (q.sello && q.sello === sello) return { ok: true, igual: true, sello: sello };
  var tz = ss.getSpreadsheetTimeZone(), memo = {};
  var dia = function (v) { if (!(v instanceof Date)) return ''; var k = v.getTime(); return memo[k] || (memo[k] = Utilities.formatDate(v, tz, 'yyyy-MM-dd')); };
  var n = function (v) { return typeof v === 'number' && isFinite(v) ? Math.round(v * 1000) / 1000 : v === '' || v == null ? null : (isFinite(parseFloat(v)) ? parseFloat(v) : null); }, t = function (v) { return String(v == null ? '' : v).slice(0, 160); };
  /* filas con fecha en la primera columna, debajo de los títulos */
  var filas = function (hoja, ancho, titulo) {
    var h = ss.getSheetByName(hoja); if (!h) return [];
    var a = h.getRange(1, 1, h.getLastRow(), 1).getValues(), f0 = -1, f1 = -1;
    for (var i = 0; i < a.length; i++) { if (f0 < 0) { if (String(a[i][0]).toUpperCase().indexOf(titulo) === 0) f0 = i + 1; } else if (a[i][0] !== '') f1 = i; }
    if (f0 < 0 || f1 < f0) return [];
    return h.getRange(f0 + 1, 1, f1 - f0 + 1, Math.min(ancho, h.getMaxColumns())).getValues().map(function (x, k) { x.fila = f0 + 1 + k; return x; });
  };
  var r = { ok: true, sello: sello, hoja: ss.getId(), t: Date.now() };
  r.ventas = filas('VENTAS', 12, 'FECHA').filter(function (x) { return dia(x[0]) && (x[5] || x[6]); }).map(function (x) { return [dia(x[0]), t(x[1]), n(x[5]) || 0, n(x[6]) || 0, t(x[3])]; });
  r.gastos = filas('EGRESOS', 14, 'FECHA').filter(function (x) { return dia(x[0]) && n(x[8]) != null; }).map(function (x) { return [x.fila, dia(x[0]), t(x[1]), t(x[2]), t(x[3]), n(x[4]), t(x[5]), n(x[6]), n(x[7]), n(x[8]) || 0, t(x[9]), dia(x[10]), t(x[11]), t(x[12]), t(x[13])]; });
  r.cierres = filas('CIERRE', 14, 'FECHA').filter(function (x) { return dia(x[0]) && (n(x[2]) > 0 || x[5] !== ''); }).map(function (x) { return [dia(x[0]), n(x[2]) || 0, n(x[3]) || 0, n(x[4]) || 0, x[5] === '' ? null : n(x[5]), x[6] === '' ? null : n(x[6]), x[9] === '' ? null : n(x[9]), t(x[10]), x[11] === '' ? null : n(x[11]), n(x[12]), t(x[13])]; });
  var cat = ss.getSheetByName('CATALOGO'), inicial = 0;
  r.catalogo = []; r.categorias = [];
  if (cat) cat.getRange(1, 1, cat.getLastRow(), Math.min(26, cat.getMaxColumns())).getValues().forEach(function (x, i, todas) {
    if (!r.cab) { if (String(x[0]).toUpperCase().indexOf('CÓDIGO') === 0) r.cab = i + 1; return; }
    if (x[0] !== '') r.catalogo.push([t(x[0]), t(x[1]), t(x[2]), t(x[3]), x[4] ? 1 : 0, n(x[5])]);
    if (x[7]) r.categorias.push([t(x[7]), t(x[8])]);
    if (typeof x[25] === 'number') inicial += Math.abs(x[25]);
  });
  delete r.cab;
  /* los saldos que ya calcula la pestaña INICIO */
  var ini = ss.getSheetByName('INICIO'); r.saldos = [];
  if (ini) { var on = false; ini.getRange(1, 2, Math.min(60, ini.getLastRow()), 2).getValues().forEach(function (x) {
    var k = String(x[0]); if (/^Efectivo guardado al inicio|^Deuda de tarjeta al inicio/i.test(k)) inicial += Math.abs(n(x[1]) || 0);
    if (/^Saldos contados desde/i.test(k)) r.saldosDesde = dia(x[1]);
    if (/^Caja \(fondo/i.test(k)) on = true; if (on && k && typeof x[1] === 'number') r.saldos.push([k.slice(0, 80), n(x[1])]); if (/^DINERO REAL LIBRE/i.test(k)) on = false;
  }); }
  r.sinInicio = !inicial;
  return r;
}

/* Guarda la foto o el PDF en una carpeta privada de Drive y lo anota en «Documentos». */
function bodDocumento_(q, equipo) {
  var h = bodHojaCon_('Documentos'), url = '', d7 = bodDatos_('Documentos', 7), f1 = bodFila_('Documentos') + 1;
  if (q.huella && d7) {
    var huellas = d7.getValues();
    for (var i = 0; i < huellas.length; i++) if (huellas[i][0] === q.huella) return { ok: true, repetido: true, fila: i + f1, url: h.getRange(i + f1, 6).getValue() };
  }
  if (q.revisar) return { ok: true, repetido: false };
  if (q.data) {
    var it = DriveApp.getFoldersByName('Rex Bodega (PRUEBAS) · documentos');
    var carpeta = it.hasNext() ? it.next() : DriveApp.createFolder('Rex Bodega (PRUEBAS) · documentos');
    var nombre = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd_HHmm') + '_' + String(q.nombre || 'documento').replace(/[^\wáéíóúñÁÉÍÓÚÑ. -]/g, '').slice(0, 60);
    url = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(q.data), q.mime, nombre)).getUrl();
  }
  h.appendRow([new Date(), bodCelda_(q.tipo || ''), bodCelda_(q.nombre || ''), bodCelda_(q.resumen || ''), q.registros || 0, url, bodCelda_(q.huella || ''), bodCelda_(equipo)]);
  return { ok: true, url: url };
}

/* ───────────── Gemini ───────────── */

function bodGemini_(ruta, cuerpo) {
  return UrlFetchApp.fetch(BOD.API + ruta, {
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': props().getProperty('GEMINI_KEY') },
    payload: JSON.stringify(cuerpo), muteHttpExceptions: true
  });
}
function bodError_(res) {
  var t = res.getContentText(), m = '';
  try { m = JSON.parse(t).error.message; } catch (e) { m = t; }
  return { ok: false, error: 'gemini', cod: res.getResponseCode(), msj: String(m).slice(0, 400) };
}

/* Llave de un solo uso y corta duración para que la página hable con Gemini Live sin conocer la clave. */
function bodToken_(q) {
  var ya = Date.now(), abrir = Math.min(Math.max(q.abrir || 60, 30), 900);
  var res = bodGemini_('auth_tokens', {
    uses: 1,
    expireTime: new Date(ya + 30 * 60000).toISOString(),
    newSessionExpireTime: new Date(ya + abrir * 1000).toISOString()
  });
  if (res.getResponseCode() !== 200) return bodError_(res);
  return { ok: true, token: JSON.parse(res.getContentText()).name, modelo: (q.modelo && /^gemini-[\w.-]+$/.test(q.modelo)) ? q.modelo : BOD.VOZ[0], abrirHasta: ya + abrir * 1000 };
}

/* Transcribe una nota de voz con las palabras del negocio (productos y nombres). */
function bodEscuchar_(q) {
  var ultimo, vocab = (q.vocabulario || []).slice(0, 900);
  for (var i = 0; i < BOD.OIDO.length; i++) {
    var res = bodGemini_('models/' + BOD.OIDO[i] + ':generateContent', {
      contents: [{ role: 'user', parts: [{ inlineData: { mimeType: q.mime || 'audio/ogg', data: q.audio } }] }],
      generationConfig: { audioTranscriptionConfig: { languageCodes: ['es-419'], customVocabulary: vocab, mode: 'VERBATIM' } }
    });
    if (res.getResponseCode() === 200) {
      var ps = ((((JSON.parse(res.getContentText()).candidates || [])[0] || {}).content || {}).parts || []);
      return { ok: true, modelo: BOD.OIDO[i], texto: ps.map(function (p) { return (p.audioTranscription && p.audioTranscription.text) || p.text || ''; }).filter(Boolean).join(' ').trim() };
    }
    ultimo = bodError_(res);
    if (ultimo.cod === 400 && i === 0) ultimo.pista = 'config';
  }
  /* Sin cupo del transcriptor: lo escucha el modelo de texto, que también oye. */
  var r = bodIA_({ sistema: 'Transcribe el audio en español de Ecuador, palabra por palabra, con números en cifras. Devuelve solo la transcripción, sin comentarios. Palabras del negocio: ' + vocab.slice(0, 300).join(', ') + '.',
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: q.mime || 'audio/ogg', data: q.audio } }] }], max: 2048 });
  if (r.ok) { r.antes = ultimo; return r; }
  return ultimo;
}

/* Una consulta a un modelo de texto (también lee fotos y PDF). Si uno no tiene cupo, prueba el siguiente. */
function bodIA_(q) {
  if (/^claude-/.test(q.modelo || '')) { var cl = bodClaude_(q); if (cl) return cl; }
  /* lo que contestó Claude en otra vuelta va traducido: Gemini solo entiende sus propias partes */
  q.contents = (q.contents || []).map(function (c) { return { role: c.role, parts: c.parts }; });
  var cadena = q.nivel === 'fuerte' ? BOD.FUERTE : BOD.TEXTO, ultimo;
  for (var vuelta = 0; vuelta < 2; vuelta++) {
    for (var i = 0; i < cadena.length; i++) {
      var pensar = (q.pensar ? [{ thinkingLevel: String(q.pensar) }] : []).concat(opcionesPensar(cadena[i]));
      for (var j = 0; j < pensar.length; j++) {
        var g = { temperature: q.temp == null ? 0 : q.temp, maxOutputTokens: q.max || 8192 };
        if (pensar[j]) g.thinkingConfig = pensar[j];
        if (q.esquema) { g.responseMimeType = 'application/json'; g.responseSchema = q.esquema; }
        var cuerpo = { contents: q.contents, generationConfig: g };
        if (q.sistema) cuerpo.systemInstruction = { parts: [{ text: q.sistema }] };
        if (q.herramientas) { cuerpo.tools = [{ functionDeclarations: q.herramientas }]; if (q.modo) cuerpo.toolConfig = { functionCallingConfig: { mode: q.modo } }; }
        var res = bodGemini_('models/' + cadena[i] + ':generateContent', cuerpo), cod = res.getResponseCode();
        /* los chats y las facturas pueden esperar: si el mejor modelo pide una pausa, se le espera antes de pasar al siguiente, que entiende menos */
        for (var e = 0; q.paciente && !i && !vuelta && e < 2 && (cod === 503 || (cod === 429 && !/PerDay/i.test(res.getContentText()))); e++) {
          var pausa = res.getContentText().match(/"retryDelay":\s*"(\d+)/); Utilities.sleep(1000 * Math.min(20, pausa ? +pausa[1] + 1 : e ? 12 : 5));
          res = bodGemini_('models/' + cadena[i] + ':generateContent', cuerpo); cod = res.getResponseCode();
        }
        if (cod === 200) {
          var o = JSON.parse(res.getContentText()), c = (o.candidates || [])[0] || {}, ps = ((c.content || {}).parts || []);
          return { ok: true, modelo: cadena[i], partes: ps, texto: ps.filter(function (p) { return !p.thought && p.text; }).map(function (p) { return p.text; }).join('').trim(), fin: c.finishReason || '', uso: (o.usageMetadata || {}).totalTokenCount || 0 };
        }
        ultimo = bodError_(res);
        if (cod === 400 && /think/i.test(ultimo.msj) && j < pensar.length - 1) continue;
        break;
      }
      if (ultimo.cod === 400 || ultimo.cod === 403) return ultimo;
    }
    if (vuelta === 0) Utilities.sleep(2500);
  }
  return ultimo;
}

/* ───────────── Claude (opcional) ─────────────
   Solo se usa si en las propiedades del script hay una clave ANTHROPIC_KEY y en «Ajustes» se eligió un modelo de Claude para ese agente.
   Tiene un tope de gasto por mes (Ajustes, «tope_claude_mes»): cuando se llega, los agentes siguen con Gemini, que es gratis.
   Si algo falla (sin saldo, sin clave, sin servicio) también se sigue con Gemini. */
var BOD_PRECIO = [ /* dólares por millón de palabras-ficha: entrada, salida, leer de la memoria, guardar en la memoria */
  [/^claude-haiku-5/, 0.10, 0.50, 0.01, 0.125], [/^claude-sonnet-5/, 2, 10, 0.10, 2.5], [/^claude-opus-5/, 4, 20, 0.20, 5], [/^claude-/, 8, 40, 0.80, 10]];
function bodMes_() { return 'BODEGA_CLAUDE_' + Utilities.formatDate(new Date(), ZONA, 'yyyy_MM'); }
function bodClaudeEstado_() {
  var p = props(), tope = parseFloat(String(bodConfig_().ajustes.tope_claude_mes || '5').replace(',', '.'));
  return { clave: !!p.getProperty('ANTHROPIC_KEY'), gastado: Math.round((parseFloat(p.getProperty(bodMes_()) || '0') || 0) * 10000) / 10000, tope: isFinite(tope) ? tope : 5 };
}
function bodClaude_(q) {
  var e = bodClaudeEstado_(); if (!e.clave || e.gastado >= e.tope) return null;
  var cuerpo = { model: q.modelo, max_tokens: Math.max(q.max || 0, 4096), messages: bodAClaude_(q.contents), output_config: { effort: q.esfuerzo || 'low' } };
  if (q.sistema) cuerpo.system = [{ type: 'text', text: q.sistema, cache_control: { type: 'ephemeral' } }];
  if (q.herramientas && q.herramientas.length) cuerpo.tools = q.herramientas.map(function (h) { return { name: h.name, description: h.description || '', input_schema: bodEsquema_(h.parameters || { type: 'OBJECT', properties: {} }) }; });
  if (q.esquema) cuerpo.output_config.format = { type: 'json_schema', schema: bodEsquema_(q.esquema, true) };
  try {
    var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', headers: { 'x-api-key': props().getProperty('ANTHROPIC_KEY'), 'anthropic-version': '2026-10-21' }, payload: JSON.stringify(cuerpo), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) { console.error('Claude ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300)); return null; }
    var o = JSON.parse(res.getContentText()); if (o.stop_reason === 'refusal') return null;
    var u = o.usage || {}, pr = BOD_PRECIO.filter(function (x) { return x[0].test(q.modelo); })[0], costo = ((u.input_tokens || 0) * pr[1] + (u.output_tokens || 0) * pr[2] + (u.cache_read_input_tokens || 0) * pr[3] + (u.cache_creation_input_tokens || 0) * pr[4]) / 1e6;
    props().setProperty(bodMes_(), String(e.gastado + costo));
    var ps = (o.content || []).map(function (b) { return b.type === 'text' ? { text: b.text } : b.type === 'tool_use' ? { functionCall: { id: b.id, name: b.name, args: b.input || {} } } : null; }).filter(Boolean);
    return { ok: true, modelo: q.modelo, partes: ps, crudo: o.content, texto: ps.filter(function (x) { return x.text; }).map(function (x) { return x.text; }).join('').trim(), fin: o.stop_reason || '', uso: (u.input_tokens || 0) + (u.output_tokens || 0), costo: costo };
  } catch (err) { console.error(err); return null; }
}
/* La conversación en el formato de Gemini → el de Claude. Lo que contestó Claude se le devuelve tal cual (con lo que pensó). */
function bodAClaude_(cs) {
  return (cs || []).map(function (c) {
    if (c.role === 'model') return { role: 'assistant', content: c.crudo || c.parts.map(function (p) { return p.functionCall ? { type: 'tool_use', id: p.functionCall.id || 'h_' + p.functionCall.name, name: p.functionCall.name, input: p.functionCall.args || {} } : { type: 'text', text: p.text || '.' }; }) };
    return { role: 'user', content: c.parts.map(function (p) {
      if (p.functionResponse) return { type: 'tool_result', tool_use_id: p.functionResponse.id || 'h_' + p.functionResponse.name, content: JSON.stringify(p.functionResponse.response) };
      if (p.inlineData) return { type: p.inlineData.mimeType === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: p.inlineData.mimeType, data: p.inlineData.data } };
      return { type: 'text', text: p.text || '.' };
    }) };
  });
}
/* Los esquemas de Gemini (STRING, OBJECT…) → JSON Schema. En las respuestas con formato, Claude pide cerrar los objetos. */
function bodEsquema_(s, cerrar) {
  var r = {}; if (s.type) r.type = String(s.type).toLowerCase(); if (s.description) r.description = s.description; if (s['enum']) r['enum'] = s['enum'];
  if (s.items) r.items = bodEsquema_(s.items, cerrar);
  if (r.type === 'object') { r.properties = {}; Object.keys(s.properties || {}).forEach(function (k) { r.properties[k] = bodEsquema_(s.properties[k], cerrar); }); if (s.required) r.required = s.required; if (cerrar) r.additionalProperties = false; }
  return r;
}

/* ───────────── Preparación (se ejecuta una vez desde el editor) ───────────── */

function bodegaPreparar() {
  var p = props(), id = p.getProperty(BOD.LIBRO), ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Rex Bodega (PRUEBAS)');
  p.setProperty(BOD.LIBRO, ss.getId()); if (!id) p.setProperty(BOD.FILA, '4');
  ss.setSpreadsheetTimeZone(ZONA); bodIdioma_(ss);
  Object.keys(BOD_HOJAS).forEach(function (n) { if (!ss.getSheetByName(n)) bodVestir_(ss.insertSheet(n), n); });
  ss.getSheetByName('Eventos').hideSheet();
  if (!p.getProperty(BOD.N)) p.setProperty(BOD.N, String(Math.max(0, ss.getSheetByName('Eventos').getLastRow() - 1)));
  bodegaCompletarAjustes(); bodegaOrdenar();
  Logger.log('Hoja lista: ' + ss.getUrl());
}

/* Deja la hoja con el mismo orden que el Control Financiero de contabilidad: título, para qué sirve, los nombres de las columnas en la fila 4
   (naranja lo que se escribe, gris lo que llena Rex), estados con color, y una pestaña INICIO con lo de hoy. No borra ningún dato y se puede repetir. */
function bodegaOrdenar() {
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var ss = bodLibro_(), p = props(); BOD_FILA_ = 4; bodIdioma_(ss);
    Object.keys(BOD_VISTA).forEach(function (n) {
      var h = ss.getSheetByName(n); if (!h) { h = ss.insertSheet(n); bodVestir_(h, n); return; }
      /* la hoja vieja tenía los nombres en la primera fila: se le hace sitio arriba */
      var primera = String(h.getRange(1, 1).getValue()), cab = n === 'Inventario' ? null : BOD_HOJAS[n]; if (primera !== BOD_VISTA[n].t) { h.getRange(1, 1, 1, h.getMaxColumns()).clearFormat(); h.insertRowsBefore(1, 3); h.getRange(1, 1, 3, h.getMaxColumns()).clearFormat(); }
      if (!cab) { var ancho = Math.max(1, h.getLastColumn()); cab = h.getRange(4, 1, 1, ancho).getValues()[0].map(function (x) { return String(x).toUpperCase(); }).filter(String); if (!cab.length) cab = BOD_HOJAS[n]; }
      bodVestir_(h, n, cab); if (n === 'Inventario') h.setFrozenColumns(1);
    });
    p.setProperty(BOD.FILA, '4'); var md = ss.getSheetByName('Medidas'); if (md.getLastRow() > 4) bodSeLee_(md, 5, md.getLastRow() - 4); SpreadsheetApp.flush();
    bodegaColores_(ss); bodegaInicio_(ss); bodegaCompletarAjustes(true);
    BOD_ORDEN.forEach(function (n, i) { var h = ss.getSheetByName(n); if (h) { ss.setActiveSheet(h); ss.moveActiveSheet(i + 1); } });
    ss.setActiveSheet(ss.getSheetByName('INICIO'));
    CacheService.getScriptCache().removeAll(['bod_config', 'bod_estado']); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  Logger.log('Hoja ordenada.');
}
/* Los números se escriben igual que en el Control Financiero (coma para los decimales): si alguien pone «4,5» son cuatro y medio */
function bodIdioma_(ss) { var i = 'es_EC'; try { i = libro().getSpreadsheetLocale() || i; } catch (e) {} try { if (ss.getSpreadsheetLocale() !== i) ss.setSpreadsheetLocale(i); } catch (e) { console.error('Idioma de la hoja: ' + e); } }
/* Colores que avisan, filtros y listas para elegir */
function bodegaColores_(ss) {
  var regla = function (h, rango, formula, fondo, letra) { var r = SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula).setRanges([h.getRange(rango)]); if (fondo) r.setBackground(fondo); if (letra) r.setFontColor(letra); return r.build(); };
  var e = ss.getSheetByName('Entregas'); e.setConditionalFormatRules([
    regla(e, 'I5:I', '=REGEXMATCH($I5&"";"Anulado|Corregido")', '#EFEFEF', '#777777'), regla(e, 'I5:I', '=REGEXMATCH($I5&"";"Nadie|No se aceptó|falta decidir|se perdió")', '#F8CBAD', '#9C0006'), regla(e, 'I5:I', '=REGEXMATCH($I5&"";"En camino|sigue en camino")', '#FFF2CC'), regla(e, 'I5:I', '=REGEXMATCH($I5&"";"Faltó|novedad|de más")', '#FCE4D6'), regla(e, 'I5:I', '=REGEXMATCH($I5&"";"Completo|Recibido|contó")', '#D9EAD3'),
    regla(e, 'G5:G', '=AND($A5<>"";$G5="";NOT(REGEXMATCH($I5&"";"Anulado|Corregido")))', '#FFC7CE'), regla(e, 'H5:H', '=AND($A5<>"";$H5="";NOT(REGEXMATCH($I5&"";"En camino|Anulado|Corregido")))', '#FFC7CE')]);
  var m = ss.getSheetByName('Movimientos'); m.setConditionalFormatRules([regla(m, 'A5:R', '=$P5<>""', '#EFEFEF', '#777777'), regla(m, 'K5:K', '=AND($A5<>"";$K5="")', '#FFC7CE')]);
  var x = ss.getSheetByName('Medidas'); x.setConditionalFormatRules([regla(x, 'F5:F', '=AND($A5<>"";$F5<>"SÍ")', '#FFF4C2')]);
  x.getRange('F5:F').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['SÍ', 'POR CONFIRMAR'], true).setAllowInvalid(true).build());
  x.getRange('D5:D').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['kilos', 'libras', 'litros', 'unidades', 'fundas', 'cajas', 'paquetes', 'latas'], true).setAllowInvalid(true).build());
  var i = ss.getSheetByName('Inventario'); i.setConditionalFormatRules([regla(i, 'A5:Z', '=AND($A5<>"";INDEX($A5:$Z5;1;IFERROR(MATCH("BAJO EL MÍNIMO";$A$4:$Z$4;0);26))<>"")', '#FCE4D6')]);
  Object.keys(BOD_VISTA).forEach(function (n) { var h = ss.getSheetByName(n); if (!BOD_VISTA[n].filtro || h.getFilter()) return; h.getRange(4, 1, h.getMaxRows() - 3, BOD_HOJAS[n].length).createFilter(); });
}

/* Agrega en «Ajustes» los que falten, sin tocar los que ya están */
function bodegaCompletarAjustes() {
  var h = bodHoja_('Ajustes'), d = bodDatos_('Ajustes'); if (!d) return; /* recién creada: la página pone los primeros */
  var ya = d.getValues().map(function (f) { return String(f[0]); }), faltan = [
    ['recordatorio_minutos', '60', 'Cada cuántos minutos Rex recuerda en voz alta lo que ya no hay o se está acabando. 0 = nunca.'],
    ['recordatorio_horas', '8 a 21', 'Entre qué horas lo recuerda.'],
    ['modelo_orquestador', 'gratis', 'Con qué piensa el orquestador de la Oficina: gratis (Gemini), haiku, sonnet u opus (Claude, se paga).'],
    ['modelo_bodega', 'gratis', 'Con qué piensa el agente de bodega de la Oficina.'],
    ['modelo_contabilidad', 'gratis', 'Con qué piensa el agente de contabilidad.'],
    ['contabilidad_personas', '', 'Quiénes usan Rex contabilidad, separados por comas. Los apodos van entre paréntesis: Ana, Luis (Lucho).'],
    ['confirmar_desde', '100', 'Desde cuántos dólares Rex contabilidad pregunta «¿lo anoto?» antes de guardar lo que oyó. Lo más pequeño lo anota de una y lo dice.'],
    ['paginas_permitidas', '', 'Las páginas que Rex puede manejar, una por renglón: nombre = dirección. Las claves las escriben ustedes.'],
    ['modelo_pagina', 'gratis', 'Con qué piensa el agente de la página web.'],
    ['tope_claude_mes', '5', 'Dólares al mes que se pueden gastar en Claude. Al llegar al tope, los agentes siguen con Gemini.']
  ].filter(function (f) { return ya.indexOf(f[0]) < 0; });
  if (faltan.length) h.getRange(h.getLastRow() + 1, 1, faltan.length, 3).setNumberFormat('@').setValues(faltan);
  CacheService.getScriptCache().remove('bod_config'); Logger.log('Ajustes agregados: ' + faltan.length);
}
/* ¿Se lee bien el Control Financiero? Muestra cuántas filas encontró y hasta qué día llegan, nunca las cifras. */
function bodegaProbarContabilidad() {
  var t = Date.now(), r = bodConta_({}), ult = function (v, i) { return v.length ? v[v.length - 1][i] : ''; };
  Logger.log(JSON.stringify({ ventas: r.ventas.length, ventasHasta: ult(r.ventas, 0), gastos: r.gastos.length, gastosHasta: ult(r.gastos, 1), cierres: r.cierres.length, cierresHasta: ult(r.cierres, 0), catalogo: r.catalogo.length, categorias: r.categorias.length, saldos: r.saldos.length, desde: r.saldosDesde, sinInicio: r.sinInicio, kb: Math.round(JSON.stringify(r).length / 1024), ms: Date.now() - t }));
}

/* Empezar de cero: borra todos los registros (Movimientos, Inventario, Entregas, Novedades, Uso diario, Gastos, Cierres, Documentos y Eventos). Lugares, Personas, Productos, Medidas y Ajustes se quedan.
   Se ejecuta a mano desde el editor. Los equipos conectados se vacían solos en menos de un minuto. */
function bodegaVaciar() {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    ['Movimientos', 'Inventario', 'Entregas', 'Novedades', 'Uso diario', 'Gastos', 'Cierres', 'Dinero', 'Ventas', 'Memoria', 'Documentos', 'Eventos'].forEach(function (n) { var h = bodHoja_(n), f0 = bodFila_(n), u = h ? h.getLastRow() : 0; if (u > f0) h.getRange(f0 + 1, 1, u - f0, h.getLastColumn()).clearContent(); });
    var p = props(); p.setProperty(BOD.N, '0'); p.deleteProperty(BOD.INV); p.setProperty(BOD.EPOCA, String(Date.now())); CacheService.getScriptCache().remove('bod_estado'); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  Logger.log('Hoja vacía. Lugares, Personas, Productos, Medidas y Ajustes siguen igual.');
}
/* Vuelve a poner la lista de productos y medidas que trae la página (borra lo editado en «Productos» y «Medidas»). */
function bodegaRenovarProductos() { ['Productos', 'Medidas'].forEach(function (n) { var h = bodHoja_(n), f0 = bodFila_(n), u = h ? h.getLastRow() : 0; if (u > f0) h.getRange(f0 + 1, 1, u - f0, h.getLastColumn()).clearContent(); }); CacheService.getScriptCache().remove('bod_config'); Logger.log('Listo: la próxima vez que se abra la página se llenan otra vez.'); }

/* La primera pestaña, como en el Control Financiero: a la izquierda lo de hoy, a la derecha cómo se usa */
function bodegaInicio_(ss) {
  var h = ss.getSheetByName('INICIO'), viejo = ss.getSheetByName('Léeme'); if (!h) { if (viejo) { h = viejo; h.setName('INICIO'); } else h = ss.insertSheet('INICIO', 0); }
  h.clear(); h.setTabColor('#B5254A'); h.setHiddenGridlines(true);
  var A = function (r) { return h.getRange(r).setFontFamily('Arial').setFontSize(10); };
  A('A1:E60').setVerticalAlignment('middle');
  A('A1').setValue('INVENTARIO Y ENTREGAS · FRUTI REEX').setFontSize(16).setFontWeight('bold').setFontColor('#B5254A');
  A('A2').setValue('Hoja de pruebas de Rex Bodega. Todo lo que se registra por voz, por WhatsApp, con fotos o en pantalla llega solo a estas pestañas. No toca el Control Financiero.').setFontSize(9).setFontColor('#555555');
  var hoy = function (n) { return '=COUNTIFS(' + n + '!A5:A;">="&TODAY();' + n + '!A5:A;"<"&TODAY()+1)'; };
  var f = [['Fecha de hoy', '=TODAY()'], ['Registros de hoy', hoy('Movimientos')], ['Entregas de hoy', hoy('Entregas')], ['Entregas en camino, sin confirmar', '=COUNTIF(Entregas!I5:I;"En camino")'], ['Entregas que nadie confirmó', '=COUNTIF(Entregas!I5:I;"Nadie lo confirmó")'],
    ['Entregas sin decir quién la envió', '=COUNTIFS(Entregas!L5:L;"?*";Entregas!G5:G;"";Entregas!I5:I;"<>Anulado*";Entregas!I5:I;"<>Corregido*")'], ['Faltantes por decidir', '=COUNTIF(Entregas!I5:I;"*falta decidir*")'], ['Novedades de hoy', hoy('Novedades')], ['Productos bajo el mínimo', '=IFERROR(COUNTIF(INDEX(Inventario!A5:Z;0;MATCH("BAJO EL MÍNIMO";Inventario!A4:Z4;0));"?*");0)'], ['Medidas por confirmar', '=COUNTIF(Medidas!F5:F;"POR CONFIRMAR")'], ['Registros sin responsable', '=COUNTIFS(Movimientos!Q5:Q;"?*";Movimientos!K5:K;"";Movimientos!P5:P;"")'], ['Gastos anotados con Rex este mes', '=SUMIFS(Gastos!I5:I;Gastos!A5:A;">"&EOMONTH(TODAY();-1);Gastos!P5:P;"")']];
  var tit = function (r, t) { A(r).setBackground('#B5254A').setFontColor('#ffffff').setFontWeight('bold').setFontSize(11); h.getRange(r).getCell(1, 1).setValue(t); };
  tit('B4:C4', '¿CÓMO ESTÁ TODO HOY?'); h.getRange(5, 2, f.length, 1).setValues(f.map(function (x) { return [x[0]]; })); h.getRange(5, 3, f.length, 1).setFormulas(f.map(function (x) { return [x[1]]; })).setFontWeight('bold').setHorizontalAlignment('right').setNumberFormat('0'); h.getRange('C5').setNumberFormat('dd/mm/yyyy'); h.getRange(4 + f.length, 3).setNumberFormat('$#,##0.00');
  h.getRange(5, 2, f.length, 2).setBorder(null, null, true, null, null, true, '#E3E3E3', SpreadsheetApp.BorderStyle.SOLID);
  h.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ROW()>=8;ROW()<=15;ROW()<>12;$C5>0)').setBackground('#FFF2CC').setRanges([h.getRange('B5:C16')]).build()]);
  tit('E4', 'CÓMO SE USA');
  var t = ['CADA DÍA', '1. Se le habla a Rex: «saqué dos baldes de frutilla para producción». Rex anota el movimiento y pregunta quién lo envía.', '2. Al llegar, se confirma: «ya llegaron». Rex dice quién lo envió y pregunta quién lo recibe. Queda en Entregas.', '3. Si llegó mal, se cuenta como pasó: «llegaron, pero la frutilla está pequeña». Queda en Novedades y Rex avisa a las otras áreas.', '4. Lo que entra de un proveedor también lleva los dos nombres: quién lo entrega y quién lo recibe.',
    'QUÉ HAY EN CADA PESTAÑA', '• Inventario: cuánto hay de cada producto en cada lugar.', '• Entregas: la constancia. Filtra por persona, día o lugar con las flechas de la fila 4.', '• Movimientos: todo, producto por producto. Lo corregido o borrado queda marcado con el nombre de quien lo hizo.', '• Novedades: lo que llegó con problemas o se dañó, y en qué quedó.', '• Uso diario: cuánto se usó de cada producto cada día, en su empaque y en su unidad.', '• Gastos y Cierres: lo que se anota con Rex, con las mismas columnas de contabilidad.',
    'LO QUE SÍ SE ESCRIBE AQUÍ', '• Medidas: cuánto trae cada caja, funda o balde. Lo amarillo está por confirmar.', '• Productos (mínimos y otros nombres), Personas (apodos), Lugares y Ajustes. Rex los lee en menos de un minuto.', 'COLORES', 'Encabezado NARANJA = escribes tú · GRIS = lo llena Rex, no tocar. En los estados: verde = completo, amarillo = pendiente, rojo = falta algo.'];
  h.getRange(5, 5, t.length, 1).setValues(t.map(function (x) { return [x]; })).setWrap(true); t.forEach(function (x, i) { if (x === x.toUpperCase() && x.length < 40) h.getRange(5 + i, 5).setFontWeight('bold').setFontColor('#B5254A'); });
  [24, 270, 110, 24, 720].forEach(function (w, i) { h.setColumnWidth(i + 1, w); }); if (viejo && viejo !== h && viejo.getSheetId() !== h.getSheetId()) ss.deleteSheet(viejo);
}

/* Después de publicar: se le pasa la dirección de la implementación y deja el enlace de conexión en la pestaña «Conexión». */
function bodegaConectar_(direccion, nombre, rol) {
  var p = props(), m = JSON.parse(p.getProperty(BOD.EQUIPOS) || '{}'), k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
  m[k] = rol ? { n: nombre || 'Equipo', rol: rol } : nombre || 'Equipo'; p.setProperty(BOD.EQUIPOS, JSON.stringify(m)); CacheService.getScriptCache().remove('bod_equipos');
  var ss = bodLibro_(), h = ss.getSheetByName('Conexión') || ss.insertSheet('Conexión', 1);
  if (!h.getLastRow()) {
    h.getRange(1, 1, 1, 3).setValues([['Equipo', 'Enlace de conexión (privado)', 'Creado']]).setFontWeight('bold').setBackground('#5B5B6B').setFontColor('#ffffff');
    h.setColumnWidth(1, 180); h.setColumnWidth(2, 620); h.setColumnWidth(3, 140); h.setFrozenRows(1);
  }
  var datos = Utilities.base64EncodeWebSafe(JSON.stringify({ u: direccion, k: k })).replace(/=+$/, '');
  h.appendRow([nombre || 'Equipo', (BOD.WEB || direccion) + '#c=' + datos, new Date()]);
  return 'Enlace creado en la pestaña Conexión';
}

/* Prueba rápida desde el editor: ¿la clave sirve para voz en vivo, texto y transcripción? No muestra ninguna llave. */
function bodegaProbar() {
  var t = bodToken_({}); Logger.log('Voz en vivo: ' + (t.ok ? 'sí (' + t.modelo + ')' : JSON.stringify(t)));
  var r = bodIA_({ sistema: 'Responde en una palabra.', contents: [{ role: 'user', parts: [{ text: '¿Capital del Ecuador?' }] }], max: 200 });
  Logger.log('Texto: ' + JSON.stringify(r).slice(0, 300));
  var it = DriveApp.searchFiles("title = 'rex-prueba-audio' and trashed = false");
  if (it.hasNext()) {
    var b = it.next().getBlob(), o = bodEscuchar_({ audio: Utilities.base64Encode(b.getBytes()), mime: b.getContentType(), vocabulario: ['frutilla', 'balde', 'chantilly', 'producción', 'bodega'] });
    Logger.log('Transcripción: ' + JSON.stringify(o).slice(0, 700));
  }
}

/* Anula todos los enlaces anteriores y crea uno nuevo. Úsalo si un enlace se compartió por error o se perdió un equipo. */
function bodegaCambiarEnlace() {
  props().deleteProperty(BOD.EQUIPOS); CacheService.getScriptCache().remove('bod_equipos');
  var h = bodLibro_().getSheetByName('Conexión'), u = h ? h.getLastRow() : 0; if (u > 1) h.getRange(2, 1, u - 1, h.getLastColumn()).clearContent();
  Logger.log(bodegaConectar_(BOD.URL, 'Computadoras y celulares'));
}
/* El enlace de los dueños: además de registrar, abre la Oficina (contabilidad, página web y lo que no cuadra). No es para el personal. */
function bodegaEnlaceDuenos() { Logger.log(bodegaConectar_(BOD.URL, 'Dueños (ve la contabilidad)', 'dueno')); }
/* Crea un enlace de conexión nuevo (pestaña «Conexión»). */
function bodegaCrearEnlace() { Logger.log(bodegaConectar_(BOD.URL, 'Equipo de pruebas')); }
