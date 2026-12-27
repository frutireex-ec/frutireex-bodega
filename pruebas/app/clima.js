/* Rex · el clima y cuánto pesa en las ventas. Dos fuentes públicas, gratis y sin clave:
   - lo que viene (nueve días): Instituto Meteorológico de Noruega, api.met.no (CC BY 4.0);
   - la lluvia que ya cayó: NASA POWER, para comparar con lo que se vendió cada día.
   Si no hay internet o los datos no alcanzan para estar seguros, el analista sigue igual que antes: nada depende de esto. */
import { num, lista } from "./lenguaje.js"; import { masDias, entreDias, DIAS, plata } from "./cuentas.js";
const LOCAL = 5 * 3600000, dia = t => new Date(t - LOCAL).toISOString().slice(0, 10), hora = t => new Date(t - LOCAL).getUTCHours(), med = v => { const s = v.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
/* → { "2026-12-27": { mm, tarde, max, min } }: tarde = lo que llueve de 12 a 20, cuando más se vende */
export function leerMet(j) {
  const r = {}; ((j && j.properties && j.properties.timeseries) || []).forEach(z => { const t = Date.parse(z.time), d = z.data || {}, T = ((d.instant || {}).details || {}).air_temperature, a = d.next_1_hours, b = d.next_6_hours, f = dia(t), x = r[f] = r[f] || { mm: 0, tarde: 0, max: -99, min: 99, h: 0 }; if (T != null) { x.max = Math.max(x.max, T); x.min = Math.min(x.min, T); } const n = a ? 1 : b ? 6 : 0; if (!n) return; const mm = +(((a || b).details || {}).precipitation_amount || 0); for (let i = 0; i < n; i++) { const q = t + i * 3600000, g = dia(q), y = r[g] = r[g] || { mm: 0, tarde: 0, max: -99, min: 99, h: 0 }; y.mm += mm / n; y.h++; const hh = hora(q); if (hh >= 12 && hh < 20) y.tarde += mm / n; } });
  Object.keys(r).forEach(f => { if (r[f].h < 8) delete r[f]; else { r[f].mm = Math.round(r[f].mm * 10) / 10; r[f].tarde = Math.round(r[f].tarde * 10) / 10; } }); return r;
}
/* → { "2026-12-01": 14.85, … } */
export function leerNasa(j) { const p = (((j || {}).properties || {}).parameter || {}).PRECTOTCORR || {}, r = {}; Object.entries(p).forEach(([k, v]) => { if (v >= 0) r[`${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6)}`] = v; }); return r; }
/* ¿Se vende menos cuando llueve? Compara cada día con lo que ese día debía vender. S: [{ f, y, q }] (q = lo esperado); mm: { f → lluvia }
   → { e: -0.12, n, m, p } o null si no hay datos o la diferencia puede ser casualidad */
export function efectoLluvia(S, mm, sem = 7) {
  const v = S.filter(x => x.q > 0 && x.y > 0 && mm[x.f] != null).map(x => ({ r: Math.log(x.y / x.q), a: mm[x.f] })); if (v.length < 24) return null; const o = v.map(x => x.a).sort((a, b) => a - b), alto = Math.max(3, o[Math.floor(o.length * 0.66)]), bajo = Math.min(alto * 0.6, Math.max(1, o[Math.floor(o.length * 0.4)])), H = v.filter(x => x.a >= alto).map(x => x.r), L = v.filter(x => x.a <= bajo).map(x => x.r); if (H.length < 8 || L.length < 8) return { sin: true, n: H.length, m: L.length };
  const dif = med(H) - med(L), T = H.concat(L); let s = sem >>> 0, peor = 0; const az = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, V = 600; for (let i = 0; i < V; i++) { for (let k = T.length - 1; k > 0; k--) { const j = Math.floor(az() * (k + 1)); [T[k], T[j]] = [T[j], T[k]]; } if (Math.abs(med(T.slice(0, H.length)) - med(T.slice(H.length))) >= Math.abs(dif)) peor++; } const p = peor / V, e = Math.exp(dif) - 1; return { e, n: H.length, m: L.length, p, alto, cierto: p < 0.08 && Math.abs(e) >= 0.04 };
}

export function crearClima({ traer, guardado, donde = () => null, hoy }) {
  const W = {}; let D = (guardado && guardado.leer()) || {}, pidiendo = null; const lugar = () => donde() || [-0.06, -78.34], T = () => Date.now();
  W.leer = async forzar => {
    if (pidiendo) return pidiendo; const [la, lo] = lugar(), k = la + "," + lo; if (D.k !== k) D = { k }; const vencio = forzar || !D.tP || T() - D.tP > 3 * 3600000, viejo = forzar || !D.tH || T() - D.tH > 12 * 3600000; if (!vencio && !viejo) return D;
    pidiendo = (async () => { if (vencio) try { const r = leerMet(await traer(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`, "json")); if (Object.keys(r).length) { D.prox = r; D.tP = T(); } } catch (e) { D.mal = e.message; }
      if (viejo) try { const h = hoy(), z = f => f.replace(/-/g, ""), r = leerNasa(await traer(`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR&community=AG&longitude=${lo}&latitude=${la}&start=${z(masDias(h, -190))}&end=${z(masDias(h, -1))}&format=JSON`, "json")); if (Object.keys(r).length > 10) { D.antes = r; D.tH = T(); } } catch (e) { D.mal = e.message; } if (guardado) guardado.poner(D); pidiendo = null; return D; })(); return pidiendo;
  };
  W.poner = d => { D = Object.assign({}, D, d); }; W.hay = () => !!(D.prox && Object.keys(D.prox).length); W.antes = () => D.antes || {}; W.de = f => (D.prox || {})[f] || null;
  /* «lluvia fuerte en la tarde», «lluvia ligera», «sin lluvia» */
  W.como = f => { const x = W.de(f); if (!x) return ""; const m = x.h >= 8 && hora(T()) < 20 && f === hoy() ? x.tarde : Math.max(x.tarde, x.mm * 0.45); return m >= 6 ? "lluvia fuerte" : m >= 2 ? "lluvia" : m >= 0.6 ? "algo de lluvia" : "sin lluvia"; }; W.llueve = f => /^lluvia/.test(W.como(f));
  W.decir = (d, h) => {
    if (!W.hay()) return { ok: true, vacio: true, decir: "Ahora no pude ver el clima." }; const v = []; for (let f = d; f <= h; f = masDias(f, 1)) if (W.de(f)) v.push(f); if (!v.length) return { ok: true, vacio: true, decir: "El clima solo se sabe para los próximos nueve días." }; const n = f => { const q = entreDias(hoy(), f); return q === 0 ? "hoy" : q === 1 ? "mañana" : "el " + DIAS[new Date(f + "T12:00:00Z").getUTCDay()]; };
    if (v.length === 1) { const x = W.de(v[0]), c = W.como(v[0]); return { ok: true, valor: x.mm, decir: `${n(v[0]).replace(/^./, z => z.toUpperCase())} ${/^sin/.test(c) ? "no se espera lluvia" : `se espera ${c}${x.tarde > x.mm * 0.6 ? " en la tarde" : ""}`}, con ${num(Math.round(x.max), 0)} grados de máxima.` }; }
    const l = v.filter(W.llueve); return { ok: true, valor: l.length, decir: l.length ? l.length === v.length ? `Se espera lluvia todos esos días.` : `Se espera lluvia ${lista(l.map(n))}. Los demás días, poca o nada.` : "No se espera lluvia fuerte en esos días." };
  };
  W.credito = "Clima: MET Norway y NASA POWER"; void plata; return W;
}
