/* Entrenamiento sin IA: días de trabajo inventados con un agente que entiende todo perfecto. Revisa que el código (guardias, preguntas, nombres,
   medidas, correcciones) deje guardado exactamente lo que se dijo.   node dias.test.mjs [semilla] [frases] [ver] */
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
import { crearHerramientas } from "../app/herramientas.js"; import { crearAgentes } from "../app/agentes.js"; import { PRODUCTOS, LUGARES, PREPARACIONES } from "../app/catalogo.js"; import { fabrica, juzgar, personas, GENTE } from "./dias.mjs"; import { crearHabla } from "../entreno/habla.mjs";
const semilla = +(process.argv[2] || 1), META = +(process.argv[3] || 4000), VER = +(process.argv[4] || 12), dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../agentes"), skills = Object.fromEntries(fs.readdirSync(dir).map(f => [f.replace(".md", ""), fs.readFileSync(path.join(dir, f), "utf8")]));
let frases = 0, tareas = 0, malas = 0, dias = 0; const por = {}, porque = {}, t0 = Date.now(), modos = {};
/* la mitad de las frases llega como llegan de verdad: sin tildes, con cifras, titubeando… El agente entiende lo mismo; el código que revisa lo dicho no debe tropezar */
const hab = crearHabla(semilla, process.env.LIMPIO ? 0 : 0.5);
/* Los cuatro lugares empiezan contados, con bastante de todo */
export function inicio(t) { return LUGARES.map((l, i) => ({ id: "ini" + i, t, creado: t, tipo: "conteo", en: l.id, resp: "Rosa", fuente: "voz", items: PRODUCTOS.map(p => ({ p: p.id, q: p.u === "u" ? 4000 : 400, n: p.u === "u" ? 4000 : 400, e: { kg: "kilo", L: "litro", u: "unidad" }[p.u] })) })); }
while (frases < META) {
  dias++; const F = fabrica({ semilla: semilla * 1000 + dias }), D = F.dia(), S = { t: Date.UTC(2026, 11, 1 + dias % 28, 13), l: D.l, evs: [] }; S.evs.push(...inicio(S.t - 3600000));
  const cfg = { lugares: LUGARES, productos: PRODUCTOS, preps: PREPARACIONES, personas: personas(GENTE), autoHoras: 12 }, ctx = { cfg, eventos: () => S.evs, guardar: v => { v.forEach(e => { e.creado = S.t; }); S.evs.push(...v); }, lugar: () => S.l, ponerLugar: l => { S.l = l; }, ahora: () => S.t, fuente: "voz" }, H = crearHerramientas(ctx), H2 = crearHerramientas(ctx), A = crearAgentes({ skills, ctx, nube: {}, H });
  for (const ses of D.sesiones) {
    A.olvidar(); let hilo = [], demas = "";
    for (const x of ses) {
      /* lo que quedó en camino de antes ya lo recibió otra persona: así «ya llegó todo» habla de una sola cosa */
      if ((x.previo || []).length) { S.l = x.l; if (H2.estado().transito.some(z => z.a === x.l)) { S.t += 60000; H2.recibir({ todo_bien: true, todos: true, responsable: "Rosa" }); H2.nueva(); } }
      for (const p of x.previo || []) { S.l = p.l; S.t += 240000; const r = H2[p.n](JSON.parse(JSON.stringify(p.a))); if (!r.ok) console.log("  previo:", r.pregunta || r.decir); H2.nueva && H2.nueva(); } S.l = x.l; S.t += 420000; const desde = S.evs.length, charla = [], c = {}, como = [], oye = (t, o) => { const y = hab(t, o); if (y.como) como.push(y.como); return y.t; }; let ult = null, sin = [];
      const llamar = (n, a, oyo) => { if (n !== "responsable") ult = [n, a]; const y = A.usarEnVoz(n, JSON.parse(JSON.stringify(a)), oyo, hilo.join(" . ")); if (n !== "responsable") { sin = sin.filter(z => !(z[0] === n && z[1].tipo === a.tipo && (z[1].a === a.a || !a.a || !z[1].a))); if (!y.r.ok && y.r.pregunta) sin.push([n, a]); } return { r: y.r, di: A.paraDecir(y.v, n).di || "" }; };
      const turno = (oyo, hs) => { frases++; S.t += 9000; let di = "", cerro = false; for (const [n, a] of hs) { const y = llamar(n, a, oyo); if (y.r.ok && n !== "consultar") cerro = true; di = [di, y.di].filter(Boolean).join(" "); } hilo = cerro ? [] : hilo.concat(oyo).slice(-4); charla.push("P: " + oyo, "R: " + di); /* aquí el agente siempre anota todo: nunca debe preguntar por algo que «no anotó» */ const olv = A.loOlvidado(oyo); if (olv) demas = olv; return di; };
      const seguir = di => { for (let k = 0; k < 7; k++) { const y = F.contesta(di, x, c); if (!y || (y.fin && !y.herr)) return di; di = turno(oye(y.t, { responde: true }), y.herr ? [y.herr] : y.completo ? [x.completo || ult] : y.nombre || y.envia ? [["responsable", { nombre: y.nombre || "", ...(y.envia ? { envia: y.envia } : {}) }]] : y.si && (sin.length || ult) ? (sin.length ? sin.slice() : [ult]).map(z => [z[0], Object.assign({}, z[1], { confirmado: true })]) : []); } return di; };
      tareas++; let e = ""; try { seguir(turno(oye(x.t), x.herr)); if (x.luego) seguir(turno(oye(x.luego.t), [x.luego.herr])); } catch (err) { e = String(err.stack).split("\n").slice(0, 3).join(" | "); }
      const mal = e ? ["se cayó: " + e] : juzgar(x, S.evs, desde, cfg); if (demas) { mal.push("pregunta de más: " + demas); demas = ""; } por[x.k] = por[x.k] || [0, 0]; por[x.k][0]++; como.forEach(m => { (modos[m] = modos[m] || [0, 0])[0]++; }); if (mal.length) { como.forEach(m => { modos[m][1]++; }); malas++; por[x.k][1]++; mal.forEach(m => { const z = m.split(":")[0]; porque[z] = (porque[z] || 0) + 1; }); if (malas <= VER) console.log(`✗ día ${dias} (${D.tipo}, ${x.l}) ${x.k}${como.length ? ` [${como}]` : ""}: ${mal.join(" · ")}\n    ${charla.join("\n    ")}`); }
    }
  }
}
console.log(`días (semilla ${semilla}): ${frases} frases, ${tareas} tareas en ${dias} días, ${malas} mal, ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(por), malas ? JSON.stringify(porque) : "", JSON.stringify(modos)); if (malas) process.exitCode = 1;
