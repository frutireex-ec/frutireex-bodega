/* Una hoja de Google de mentira, para probar servidor/Bodega.gs sin internet: guarda valores y fórmulas; los colores, anchos y bordes no hacen nada. */
/* todo lo que solo da formato (colores, anchos, bordes) no hace nada y devuelve lo mismo */
export const mudo = o => new Proxy(o, { get: (x, k) => k in x ? x[k] : typeof k === "symbol" ? undefined : () => mudo(x) }), num = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
class Hoja0 {
  constructor(n, filas, hojas) { this.n = n; this.f = (filas || []).map(x => x.slice()); this.max = 1000; this.hojas = hojas; }
  getName() { return this.n; } setName(n) { delete this.hojas[this.n]; this.n = n; this.hojas[n] = this.yo; return this.yo; } getSheetId() { return this.n; }
  getLastRow() { let u = 0; this.f.forEach((x, i) => { if ((x || []).some(v => v !== "" && v != null)) u = i + 1; }); return u; }
  getLastColumn() { return Math.max(0, ...this.f.map(x => { let u = 0; (x || []).forEach((v, j) => { if (v !== "" && v != null) u = j + 1; }); return u; })); }
  getMaxRows() { return this.max; } getMaxColumns() { return 26; } getFilter() { return null; } insertRowsBefore(r, n) { this.f.splice(r - 1, 0, ...Array.from({ length: n }, () => [])); return this.yo; } clear() { this.f = []; return this.yo; }
  appendRow(x) { this.f[this.getLastRow()] = x; return this.yo; }
  getRange(r, c, nr = 1, nc = 1) {
    if (typeof r === "string") { const m = r.match(/^([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/); if (!m) throw new Error("rango raro: " + r); r = +(m[2] || 1); c = num(m[1]); nc = m[3] ? num(m[3]) - c + 1 : 1; nr = m[4] ? +m[4] - r + 1 : m[3] ? this.max - r + 1 : 1; }
    const f = this.f, celda = (i, j) => (f[i] || [])[j] ?? "", pon = (i, j, v) => { (f[i] = f[i] || [])[j] = v; }, todas = g => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => g(r - 1 + i, c - 1 + j))), yo = mudo({ getValue: () => celda(r - 1, c - 1), getValues: () => todas(celda), getDisplayValues: () => todas((i, j) => String(celda(i, j))), getCell: () => this.getRange(r, c),
      setValue: v => { pon(r - 1, c - 1, v); return yo; }, setValues: vs => { if (vs.length !== nr || vs.some(x => x.length !== nc)) throw new Error(`setValues ${this.n}: ${vs.length}x${(vs[0] || []).length} en ${nr}x${nc}`); vs.forEach((x, i) => x.forEach((v, j) => pon(r - 1 + i, c - 1 + j, v))); return yo; }, setFormulas: vs => yo.setValues(vs), clearContent: () => { todas((i, j) => { if (f[i]) f[i][j] = ""; }); return yo; } }); return yo;
  }
}
export function Hoja(n, filas, hojas) { const h = new Hoja0(n, filas, hojas), p = mudo(new Proxy(h, { get: (x, k) => typeof x[k] === "function" ? x[k].bind(x) : x[k], has: (x, k) => k in x })); h.yo = p; return p; }
/* El archivo con sus pestañas: hojas = { nombre: Hoja } */
export const Libro = (id, hojas) => mudo({ getId: () => id, getUrl: () => "u", getSheetByName: n => hojas[n] || null, insertSheet: n => (hojas[n] = Hoja(n, [], hojas)), deleteSheet: h => { delete hojas[h.getName()]; }, getSpreadsheetTimeZone: () => "America/Guayaquil" });
export const REGLAS = { newConditionalFormatRule: () => mudo({}), newDataValidation: () => mudo({}), BorderStyle: {} };
