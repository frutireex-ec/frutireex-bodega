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
  Movimientos: ['Fecha', 'Hora', 'Movimiento', 'Producto', 'Cantidad', 'Medida', 'En unidad base', 'Unidad', 'Sale de', 'Entra a', 'Responsable', 'Observación', 'Cómo llegó', 'Costo', 'Proveedor', 'Estado', 'Registro', 'Equipo'],
  Inventario: ['Producto'],
  Gastos: ['Fecha del gasto', 'Categoría', 'Proveedor / persona', 'Detalle', 'Cantidad', 'Medida', 'Valor unit.', 'IVA $', 'Total', 'Estado', 'Pagado con', 'Observaciones', 'Lugar', 'Responsable', 'Cómo llegó', 'Vale', 'Registro', 'Equipo'],
  Cierres: ['Fecha', 'Lugar', 'Venta según sistema', 'Fondo inicial', 'Gastos pagados con la caja', 'Efectivo contado', 'Transferencias', 'Efectivo de ventas', 'Total cobrado', 'Diferencia', 'Estado', 'Retiro', 'Fondo que queda', 'Observaciones', 'Responsable', 'Vale', 'Registro', 'Equipo'],
  Documentos: ['Fecha', 'Tipo', 'Nombre', 'Resumen', 'Registros creados', 'Enlace', 'Huella', 'Equipo'],
  Lugares: ['Id', 'Nombre', 'Tipo', 'Se abastece de', 'Otros nombres', 'Activo'],
  Personas: ['Nombre', 'Apodos', 'Lugar', 'Activo'],
  Productos: ['Id', 'Nombre', 'Categoría', 'Unidad', 'Empaques', 'Otros nombres', 'Mínimos', 'Costo', 'Proveedor', 'Dura (días)', 'Activo'],
  Ajustes: ['Ajuste', 'Valor', 'Para qué sirve'],
  Eventos: ['Id', 'N', 'Cuándo pasó', 'Tipo', 'Datos', 'Cuándo llegó', 'Equipo']
};

/* En qué columna está cada cosa cuando un registro se anula o se completa: [vale, responsable, observación, registro] */
var BOD_COL = { Movimientos: [16, 11, 12, 17], Gastos: [16, 14, 12, 17], Cierres: [16, 15, 14, 17] };
/* El dinero solo lo ven los dueños: estos registros no se mandan a los equipos del personal */
var BOD_PRIVADO = { gasto: 1, cierre: 1 };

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
/* La pestaña con sus títulos; si no está, la crea */
function bodHojaCon_(n) {
  var h = bodHoja_(n); if (h) return h;
  h = bodLibro_().insertSheet(n); var c = BOD_HOJAS[n];
  h.getRange(1, 1, 1, c.length).setValues([c]).setFontWeight('bold').setBackground('#1f7a3d').setFontColor('#ffffff'); h.setFrozenRows(1);
  if (n === 'Gastos' || n === 'Cierres') h.getRange('A:A').setNumberFormat('dd/mm/yyyy');
  return h;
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
      visible.forEach(function (f) { f[0] = new Date(f[0]); if (donde === 'Movimientos') f[1] = new Date(f[1]); f[17] = equipo; (otras[donde] = otras[donde] || []).push(bodAncho_(f, BOD_HOJAS[donde].length)); });
      if ((ev.tipo === 'anula' || ev.tipo === 'dato') && ev.ref) cambios.push(ev);
      if (ev.tipo === 'producto' && ev.prod && ev.prod.id) productos.push(ev.prod);
    });
    if (filas.length) {
      h.getRange(h.getLastRow() + 1, 1, filas.length, filas[0].length).setValues(filas);
      Object.keys(otras).forEach(function (k) { var hm = bodHojaCon_(k); hm.getRange(hm.getLastRow() + 1, 1, otras[k].length, otras[k][0].length).setValues(otras[k]); });
      /* anular un registro, o completarle el responsable o una observación, se ve en sus mismas filas */
      if (cambios.length) Object.keys(BOD_COL).forEach(function (k) {
        var hm = bodHoja_(k), c4 = BOD_COL[k]; if (!hm || hm.getLastRow() < 2) return;
        var ids = hm.getRange(2, c4[3], hm.getLastRow() - 1, 1).getValues();
        cambios.forEach(function (c) { ids.forEach(function (f, i) {
          /* quién lo cambió, en las filas nuevas del registro corregido */
          if (c.nuevo && c.resp && f[0] === c.nuevo) { var z = hm.getRange(i + 2, c4[2]); z.setValue(bodCelda_([z.getValue(), 'Cambiado por ' + c.resp].filter(String).join('. '))); return; }
          if (f[0] !== (c.tipo === 'dato' && c.de ? c.de : c.ref)) return; /* un «dato» con «de» dice quién anuló ese registro */
          if (c.tipo === 'anula' || c.de) hm.getRange(i + 2, c4[0]).setValue((c.nuevo || /^(Corregido|Completado)/.test(c.obs || '') ? 'CORREGIDO' : 'ANULADO') + (c.resp ? ' por ' + bodCelda_(c.resp) : ''));
          else { if (c.resp) hm.getRange(i + 2, c4[1]).setValue(bodCelda_(c.resp)); if (c.obs) { var o = hm.getRange(i + 2, c4[2]); o.setValue(bodCelda_([o.getValue(), c.obs].filter(String).join('. '))); } }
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
  var h = bodHoja_('Productos'), u = h.getLastRow(), ids = u > 1 ? h.getRange(2, 1, u - 1, 1).getValues().map(function (f) { return String(f[0]); }) : [], i = ids.indexOf(p.id);
  var emp = (p.e || []).map(function (e) { return e[0] + ' = ' + String(e[1]).replace('.', ','); }).join('; ');
  if (i >= 0) { if (emp) h.getRange(i + 2, 5).setValue(bodCelda_(emp)); }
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
    try { var ev = JSON.parse(f[4]); ev.n = f[1]; return BOD_PRIVADO[ev.tipo] && !dueno && ev.eq !== equipo ? null : ev; } catch (e) { return null; }
  }).filter(Boolean);
}

/* La página calcula el inventario; aquí solo se deja a la vista en la hoja (si es más nuevo que el que estaba). */
function bodInventario_(q) {
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var antes = parseInt(props().getProperty(BOD.INV) || '-1', 10);
    if (q.n < antes) return { ok: true, saltado: true };
    var h = bodHoja_('Inventario'), filas = [q.cab].concat(q.filas || []).map(function (f) { return bodAncho_(f, q.cab.length); });
    h.clearContents();
    h.getRange(1, 1, filas.length, q.cab.length).setValues(filas);
    h.getRange(1, 1, 1, h.getMaxColumns()).setFontWeight('bold').setBackground('#1f7a3d').setFontColor('#ffffff');
    h.setFrozenRows(1); h.setFrozenColumns(1);
    props().setProperty(BOD.INV, String(q.n)); bodAnotar_({ inv: q.n });
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ───────────── Lugares, personas, productos y ajustes (se editan en la hoja) ───────────── */

function bodConfig_() {
  var c = CacheService.getScriptCache(), g = c.get('bod_config');
  if (g) return JSON.parse(g);
  function filas(n) { var h = bodHoja_(n), u = h.getLastRow(); return u > 1 ? h.getRange(2, 1, u - 1, BOD_HOJAS[n].length).getDisplayValues().filter(function (f) { return f[0] !== ''; }) : []; }
  var si = function (v) { return !/^(no|n|0|falso|inactivo)$/i.test(String(v).trim()); };
  var r = {
    lugares: filas('Lugares').filter(function (f) { return si(f[5]); }).map(function (f) { return { id: f[0], n: f[1], tipo: f[2], de: f[3], sin: f[4] }; }),
    personas: filas('Personas').filter(function (f) { return si(f[3]); }).map(function (f) { return { n: f[0], ap: f[1], lugar: f[2] }; }),
    productos: filas('Productos').map(function (f) { return { id: f[0], n: f[1], cat: f[2], u: f[3], e: f[4], sin: f[5], min: f[6], c: f[7], prov: f[8], per: f[9], act: si(f[10]) }; }),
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
  ['Lugares', 'Productos', 'Ajustes'].forEach(function (n) {
    var f = q[n]; if (!f || !f.length) return;
    var h = bodHoja_(n); if (h.getLastRow() > 1) return;
    f = f.map(function (x) { return bodAncho_(x, BOD_HOJAS[n].length); });
    h.getRange(2, 1, f.length, f[0].length).setNumberFormat('@').setValues(f);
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
  var h = bodHoja_('Documentos'), url = '', u = h.getLastRow();
  if (q.huella && u > 1) {
    var huellas = h.getRange(2, 7, u - 1, 1).getValues();
    for (var i = 0; i < huellas.length; i++) if (huellas[i][0] === q.huella) return { ok: true, repetido: true, fila: i + 2, url: h.getRange(i + 2, 6).getValue() };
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
  p.setProperty(BOD.LIBRO, ss.getId());
  ss.setSpreadsheetTimeZone(ZONA);
  Object.keys(BOD_HOJAS).forEach(function (n) {
    var h = ss.getSheetByName(n) || ss.insertSheet(n), cab = BOD_HOJAS[n];
    if (!h.getLastRow()) {
      h.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold').setBackground('#1f7a3d').setFontColor('#ffffff');
      h.setFrozenRows(1);
    }
  });
  var mv = ss.getSheetByName('Movimientos');
  mv.getRange('A:A').setNumberFormat('dd/mm/yyyy'); mv.getRange('B:B').setNumberFormat('hh:mm');
  ss.getSheetByName('Eventos').hideSheet();
  if (!p.getProperty(BOD.N)) p.setProperty(BOD.N, String(Math.max(0, ss.getSheetByName('Eventos').getLastRow() - 1)));
  var s1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (s1) { s1.setName('Léeme'); }
  bodegaLeeme_(ss); bodegaCompletarAjustes();
  Logger.log('Hoja lista: ' + ss.getUrl());
}

/* Agrega en «Ajustes» los que falten, sin tocar los que ya están */
function bodegaCompletarAjustes() {
  var h = bodHoja_('Ajustes'), u = h.getLastRow(); if (u < 2) return; /* recién creada: la página pone los primeros */
  var ya = h.getRange(2, 1, u - 1, 1).getValues().map(function (f) { return String(f[0]); }), faltan = [
    ['modelo_orquestador', 'gratis', 'Con qué piensa el orquestador de la Oficina: gratis (Gemini), haiku, sonnet u opus (Claude, se paga).'],
    ['modelo_bodega', 'gratis', 'Con qué piensa el agente de bodega de la Oficina.'],
    ['modelo_contabilidad', 'gratis', 'Con qué piensa el agente de contabilidad.'],
    ['modelo_pagina', 'gratis', 'Con qué piensa el agente de la página web.'],
    ['tope_claude_mes', '5', 'Dólares al mes que se pueden gastar en Claude. Al llegar al tope, los agentes siguen con Gemini.']
  ].filter(function (f) { return ya.indexOf(f[0]) < 0; });
  if (faltan.length) h.getRange(u + 1, 1, faltan.length, 3).setNumberFormat('@').setValues(faltan);
  CacheService.getScriptCache().remove('bod_config'); Logger.log('Ajustes agregados: ' + faltan.length);
}
/* ¿Se lee bien el Control Financiero? Muestra cuántas filas encontró y hasta qué día llegan, nunca las cifras. */
function bodegaProbarContabilidad() {
  var t = Date.now(), r = bodConta_({}), ult = function (v, i) { return v.length ? v[v.length - 1][i] : ''; };
  Logger.log(JSON.stringify({ ventas: r.ventas.length, ventasHasta: ult(r.ventas, 0), gastos: r.gastos.length, gastosHasta: ult(r.gastos, 1), cierres: r.cierres.length, cierresHasta: ult(r.cierres, 0), catalogo: r.catalogo.length, categorias: r.categorias.length, saldos: r.saldos.length, desde: r.saldosDesde, sinInicio: r.sinInicio, kb: Math.round(JSON.stringify(r).length / 1024), ms: Date.now() - t }));
}

/* Empezar de cero: borra todos los registros (Movimientos, Inventario, Gastos, Cierres, Documentos y Eventos). Lugares, Personas, Productos y Ajustes se quedan.
   Se ejecuta a mano desde el editor. Los equipos conectados se vacían solos en menos de un minuto. */
function bodegaVaciar() {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    ['Movimientos', 'Inventario', 'Gastos', 'Cierres', 'Documentos', 'Eventos'].forEach(function (n) { var h = bodHoja_(n); if (!h) return; var u = h.getLastRow(); if (n === 'Inventario') { h.clearContents(); h.getRange(1, 1).setValue('Producto'); } else if (u > 1) h.getRange(2, 1, u - 1, h.getLastColumn()).clearContent(); });
    var p = props(); p.setProperty(BOD.N, '0'); p.deleteProperty(BOD.INV); p.setProperty(BOD.EPOCA, String(Date.now())); CacheService.getScriptCache().remove('bod_estado'); SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  Logger.log('Hoja vacía. Lugares, Personas, Productos y Ajustes siguen igual.');
}
/* Vuelve a poner la lista de productos que trae la página (borra lo editado en «Productos»). */
function bodegaRenovarProductos() { var h = bodHoja_('Productos'), u = h.getLastRow(); if (u > 1) h.getRange(2, 1, u - 1, h.getLastColumn()).clearContent(); CacheService.getScriptCache().remove('bod_config'); Logger.log('Listo: la próxima vez que se abra la página se llenan otra vez.'); }

function bodegaLeeme_(ss) {
  var h = ss.getSheetByName('Léeme') || ss.insertSheet('Léeme', 0);
  h.clear();
  var t = [
    ['Rex · Bodega, Producción y Locales (PRUEBAS)'],
    ['Aquí queda todo lo que Rex registra por voz, por WhatsApp o con fotos. Es un entorno de pruebas: no toca el Control Financiero ni la página de la marca.'],
    [''],
    ['Inventario: lo que hay en cada lugar, al día. Lo escribe Rex; no se llena a mano.'],
    ['Movimientos: todo lo que entró, salió, se preparó, se dañó o se contó, con hora, responsable y cómo llegó.'],
    ['Gastos y Cierres: lo que se anota con Rex. El Control Financiero solo se lee: aquí se prueba antes de pasarlo.'],
    ['Lugares, Personas, Productos y Ajustes: esto sí se edita aquí. Rex lo lee en menos de un minuto.'],
    ['Documentos: las facturas, fotos y chats de WhatsApp que ya se leyeron.'],
    ['Conexión: el enlace para conectar una computadora o un celular. Es privado: quien lo tenga puede registrar.']
  ];
  h.getRange(1, 1, t.length, 1).setValues(t).setWrap(true).setVerticalAlignment('middle');
  h.setColumnWidth(1, 760); h.getRange(1, 1).setFontSize(16).setFontWeight('bold');
  ss.setActiveSheet(h); ss.moveActiveSheet(1);
}

/* Después de publicar: se le pasa la dirección de la implementación y deja el enlace de conexión en la pestaña «Conexión». */
function bodegaConectar_(direccion, nombre, rol) {
  var p = props(), m = JSON.parse(p.getProperty(BOD.EQUIPOS) || '{}'), k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
  m[k] = rol ? { n: nombre || 'Equipo', rol: rol } : nombre || 'Equipo'; p.setProperty(BOD.EQUIPOS, JSON.stringify(m)); CacheService.getScriptCache().remove('bod_equipos');
  var ss = bodLibro_(), h = ss.getSheetByName('Conexión') || ss.insertSheet('Conexión', 1);
  if (!h.getLastRow()) {
    h.getRange(1, 1, 1, 3).setValues([['Equipo', 'Enlace de conexión (privado)', 'Creado']]).setFontWeight('bold').setBackground('#1f7a3d').setFontColor('#ffffff');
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
