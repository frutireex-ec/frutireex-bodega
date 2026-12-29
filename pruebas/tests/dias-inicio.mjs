/* Los cuatro lugares empiezan contados, con bastante de todo */
import { PRODUCTOS, LUGARES } from "../app/catalogo.js";
export function inicio(t) { return LUGARES.map((l, i) => ({ id: "ini" + i, t, creado: t, tipo: "conteo", en: l.id, resp: "Rosa", fuente: "voz", items: PRODUCTOS.map(p => ({ p: p.id, q: p.u === "u" ? 4000 : 400, n: p.u === "u" ? 4000 : 400, e: { kg: "kilo", L: "litro", u: "unidad" }[p.u] })) })); }
