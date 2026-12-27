/* Rex · las rondas: cada agente revisa lo suyo sin que nadie se lo pida, mientras haya una pantalla abierta.
   Aquí no hay IA: son revisiones exactas con los datos de ese momento. Lo que encuentran queda en la oficina, sin repetirse, hasta que se arregla o alguien dice «ya lo vi».
   nivel 3 = para hoy · 2 = importante · 1 = para saber */
import { num, lista, CAP, conArticulo } from "./lenguaje.js";
import { plata, r2, fechaTxt, masDias, entreDias, DIAS } from "./cuentas.js";

const chico = s => { s = String(s || ""); return /^[A-ZÁÉÍÓÚÑ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1); }, sinPunto = s => String(s || "").replace(/[.\s]+$/, "");
/* «mañana», «el viernes», «el 3 de enero» */
const cuando = (f, h) => { const n = entreDias(h, f); return n === 1 ? "mañana" : n === 2 ? "pasado mañana" : n > 2 && n < 7 ? "el " + DIAS[new Date(f + "T12:00:00Z").getUTCDay()] : fechaTxt(f, h); };
export const CADA = 5 * 60000;
export function crearRondas({ an, C, O, H, cuentas, web, memoria, ctx, act, guardado, dinero = () => true, al = () => {} }) {
  const T = () => ctx.ahora ? ctx.ahora() : Date.now(), R = { t: 0, n: 0, lista: [], por: {}, corriendo: false }, hoy = () => cuentas.hoy();
  /* lo que ya vio alguien, y desde cuándo está cada cosa: queda en este equipo */
  let M = (guardado && guardado.leer()) || {}; M.visto = M.visto || {}; M.desde = M.desde || {}; const cuida = () => { if (guardado) guardado.poner(M); };

  /* ───────────── Qué revisa cada uno ───────────── */
  const REVISA = {
    bodega: () => {
      const r = [], L = ctx.cfg.lugares; L.forEach(l => { const en = CAP(H.habla(l.id).en); (H.falta(l.id) || []).forEach(f => { const x = chico(sinPunto(f.txt)), verbo = /^(?:Confirmar|Mandar|Decidir|Decir|Contar)/.test(f.txt); r.push({ id: `bo:${f.k}:${l.id}:${/^(?:llega|sin|auto|neg)$/.test(f.k) ? f.n : x}`, nivel: f.k === "cero" ? (l.tipo === "bodega" ? 2 : 3) : /^(?:poco|sin|auto)$/.test(f.k) ? 1 : 2, txt: `${en} ${verbo ? "falta " + x : x.replace(/^se está acabando: /, f.n > 1 || /^se está acabando: (?:\S+ )*?\S+s(?: |$)/.test(x) ? "se están acabando " : "se está acabando ")}.`, ir: "lugar:" + l.id }); }); });
      const Z = dinero() && an ? an.se_acaba() : null; if (Z && Z.lista) Z.lista.filter(z => z.al && z.al.n <= 2).slice(0, 3).forEach(z => r.push({ id: `bo:fin:${z.p.id}`, nivel: z.al.n <= 1 ? 3 : 2, txt: `${CAP(conArticulo(H.nombreCorto(z.p)))} se acaba ${cuando(z.al.f, hoy())}.`, pide: `¿cuánta ${H.nombreCorto(z.p)} hay que comprar?` })); return r;
    },
    contabilidad: () => {
      if (!dinero() || !cuentas.hay()) return []; const r = [], h = hoy(), x = cuentas.alDia(), D = cuentas.deudas().filter(g => g.vence && entreDias(h, g.vence) <= 2), rec = C ? C.recados() : []; if (rec.length) r.push({ id: "co:rec:" + rec.length + rec[0].id, nivel: 2, txt: rec.length === 1 ? `La bodega dejó un recado: ${chico(C.txtRecado(rec[0]))}.` : `La bodega dejó ${num(rec.length)} recados por aprobar.`, pide: "¿qué recados hay?" });
      D.forEach(g => r.push({ id: "co:vence:" + g.id, nivel: g.vence <= h ? 3 : 2, txt: `${g.vence < h ? "Se pasó la fecha de pagar" : g.vence === h ? "Hoy toca pagar" : `${CAP(cuando(g.vence, h))} toca pagar`} ${plata(g.queda)} de ${chico(g.det)}${g.prov ? " a " + g.prov : ""}.`, pide: "" }));
      if (x.ventas && x.ventas.dias > 1) r.push({ id: "co:ventas:" + x.ventas.f, nivel: x.ventas.dias > 3 ? 3 : 2, txt: `Las ventas están cargadas solo hasta ${fechaTxt(x.ventas.f, h)}.`, ir: "conta:reportes" }); if (x.sinCerrar.length) { const v = x.sinCerrar.filter(f => f < h && entreDias(f, h) <= 7); if (v.length) r.push({ id: "co:cierre:" + v.join(), nivel: 2, txt: v.length === 1 ? `Falta el cierre de caja ${fechaTxt(v[0], h).replace(/^el /, "del ").replace(/^(hoy|ayer)$/, "de $1")}.` : `Faltan ${num(v.length)} cierres de caja de esta semana.`, pide: "cerremos la caja" }); }
      cuentas.saldos().filas.filter(z => z.v != null && z.v < -0.01).forEach(z => r.push({ id: "co:rojo:" + z.n, nivel: 3, txt: `La cuenta «${z.n}» sale en negativo: ${plata(z.v)}. Falta anotar algo que entró.` })); return r;
    },
    analista: () => {
      if (!an || !dinero() || !cuentas.hay()) return []; const r = [], K = an.consejos().lista || []; K.filter(k => k.id !== "comprar" && k.ag !== "contabilidad" && k.ag !== "paginas").slice(0, 3).forEach(k => r.push({ id: "an:" + k.id, nivel: k.usd >= 200 ? 2 : 1, usd: k.usd, txt: `${sinPunto(k.txt)}: ${chico(sinPunto(k.porque))}.${k.usd > 9 ? ` Son unos ${plata(Math.round(k.usd / 10) * 10)} al mes.` : ""}` }));
      const S = cuentas.ultimosDias ? cuentas.ultimosDias(3).filter(x => x.total > 0 && x.f < hoy()).slice(-1)[0] : null, q = S && an.esperado(S.f); if (q && Math.abs(S.total - q) / q > 0.25) r.push({ id: "an:dia:" + S.f, nivel: 1, txt: `${CAP(fechaTxt(S.f, hoy()))} se vendió ${plata(S.total)}, ${num(Math.abs(S.total - q) / q * 100, 0)} % ${S.total > q ? "más" : "menos"} que un ${DIAS[new Date(S.f + "T12:00:00Z").getUTCDay()]} normal.`, pide: "¿por qué cambiaron las ventas?" }); return r;
    },
    auditor: () => {
      const r = [], ya = new Set(), pon = x => { if (!ya.has(x.id)) { ya.add(x.id); r.push(x); } }; if (O) O.cruces().filter(c => c.nivel > 1 && !/^(?:at|sc|pr):/.test(c.id)).slice(0, 8).forEach(c => pon({ id: "au:" + c.id, nivel: c.nivel, txt: c.txt, cruce: c.id, boton: c.accion && c.accion.t })); if (an && dinero() && cuentas.hay()) (an.raros().lista || []).filter(x => !/^(sube_|cargar_|falta_)/.test(x.id)).slice(0, 4).forEach(x => pon({ id: "au:" + x.id, nivel: x.nivel, txt: x.txt })); return r;
    },
    web: () => {
      const w = web && web.datos(); if (!w) return []; const r = [], g = w.google; if (g && g.opiniones) { const a = M.google; if (a && g.opiniones > a.n) r.push({ id: "we:op:" + g.opiniones, nivel: 1, txt: `Hay ${num(g.opiniones - a.n, 0)} ${g.opiniones - a.n === 1 ? "reseña nueva" : "reseñas nuevas"} en Google. La nota va en ${num(g.nota, 1)}.` }); if (a && g.nota < a.nota - 0.04) r.push({ id: "we:baja:" + g.nota, nivel: 2, txt: `La nota de Google bajó de ${num(a.nota, 1)} a ${num(g.nota, 1)}.` }); if (!a || T() - a.t > 86400000 * 7 && !r.length) { M.google = { n: g.opiniones, nota: g.nota, t: T() }; cuida(); } } return r;
    },
    memoria: () => { if (!memoria) return []; const h = hoy(); return memoria.agenda(h, 1).filter(z => !/^los /.test(z.m.texto) || z.en === 0).slice(0, 5).map(z => ({ id: "me:" + (z.m.id || z.m.texto.slice(0, 40)) + ":" + z.f, nivel: z.atraso ? 3 : z.en ? 1 : 2, txt: z.m.regla.que ? `${z.atraso ? "Quedó pendiente" : z.en ? "Mañana toca" : "Hoy toca"} ${chico(sinPunto(z.m.regla.que))}.` : `${z.en ? "Mañana" : "Hoy"}: ${chico(sinPunto(z.m.texto))}.` })); },
    paginas: () => []
  };
  R.AGENTES = Object.keys(REVISA);
  /* Uno revisa lo suyo ahora mismo → [{ id, ag, nivel, txt, … }] */
  R.revisar = ag => { let v = []; try { v = REVISA[ag] ? REVISA[ag]() : []; } catch (e) { console.error("ronda", ag, e); } return v.map(x => Object.assign({ ag }, x)); };

  /* ───────────── La ronda ───────────── */
  function junta(ag, v) {
    const t = T(); v.forEach(x => { x.desde = M.desde[x.id] = M.desde[x.id] || t; x.visto = !!M.visto[x.id]; }); R.por[ag] = { t, n: v.length }; R.lista = R.lista.filter(x => x.ag !== ag).concat(v).sort((a, b) => b.nivel - a.nivel || b.desde - a.desde);
  }
  R.ronda = async (o = {}) => {
    if (R.corriendo) return R.lista; R.corriendo = true; const antes = new Set(R.lista.map(x => x.id)), quienes = o.solo || R.AGENTES.filter(a => a !== "paginas"), espera = ms => ms ? new Promise(s => setTimeout(s, ms)) : null;
    try { if (web && !o.quieto) await Promise.race([web.leer().catch(() => null), espera(6000)]); for (const ag of quienes) { if (act) act.trabaja(ag, "Haciendo su ronda", { solo: true }); if (o.pausa) await espera(o.pausa); const v = R.revisar(ag); junta(ag, v); if (act) act.listo(ag, v.length ? v[0].txt : "Todo en orden.", { solo: true }); } R.t = T(); R.n++; const vivos = new Set(R.lista.map(x => x.id)); Object.keys(M.desde).forEach(k => { if (!vivos.has(k) && T() - M.desde[k] > 86400000 * 3) { delete M.desde[k]; delete M.visto[k]; } }); cuida(); } finally { R.corriendo = false; } al("ronda", { nuevos: R.lista.filter(x => !antes.has(x.id) && !x.visto) }); return R.lista;
  };
  R.toca = () => !R.corriendo && T() - R.t > CADA; R.pendientes = () => R.lista.filter(x => !x.visto); R.urgentes = () => R.pendientes().filter(x => x.nivel > 2); R.de = ag => R.pendientes().filter(x => x.ag === ag);
  R.vi = id => { M.visto[id] = T(); R.lista.forEach(x => { if (x.id === id) x.visto = true; }); cuida(); }; R.otraVez = id => { delete M.visto[id]; R.lista.forEach(x => { if (x.id === id) x.visto = false; }); cuida(); };
  /* Lo que encontraron desde la última vez que se lo contaron a alguien */
  R.novedades = () => { const v = R.pendientes().filter(x => x.nivel > 1 && !(M.dicho || {})[x.id]); return v; }; R.contado = v => { M.dicho = M.dicho || {}; v.forEach(x => { M.dicho[x.id] = T(); }); Object.keys(M.dicho).forEach(k => { if (T() - M.dicho[k] > 86400000 * 5) delete M.dicho[k]; }); cuida(); };
  R.decir = (max = 3) => { const v = R.pendientes().filter(x => x.nivel > 1), u = v.slice(0, max); return !v.length ? "Todo en orden: cada uno revisó lo suyo y no hay nada pendiente." : `${v.length === 1 ? "Hay una cosa" : `Hay ${num(v.length)} cosas`} por atender. ${u.map(x => x.txt).join(" ")}${v.length > u.length ? ` Y ${num(v.length - u.length)} más en la oficina.` : ""}`; };
  return R;
}
