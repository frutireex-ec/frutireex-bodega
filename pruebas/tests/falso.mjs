/* Hoja de Google y Gemini de mentira para probar la página completa sin internet. */
import { chromium } from "playwright"; import fs from "fs"; import http from "http";
export const CONEXION = "#c=" + Buffer.from(JSON.stringify({ u: "https://script.google.com/macros/s/PRUEBA/exec", k: "clave-de-mentira-123456" })).toString("base64url");
export async function abrir({ html, ancho = 1366, alto = 768, movil = false, guion = {}, conectado = true, servidor = {}, headless = true } = {}) {
  const pag = fs.readFileSync(html), srv = http.createServer((q, r) => { r.setHeader("Content-Type", "text/html; charset=utf-8"); r.end(pag); }); await new Promise(o => srv.listen(0, "127.0.0.1", o)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const nav = await chromium.launch({ headless, executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--no-sandbox", "--use-gl=swiftshader", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
  const cx = await nav.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, isMobile: movil, hasTouch: movil, permissions: ["microphone", "clipboard-write", "clipboard-read"], timezoneId: "America/Guayaquil", locale: "es-EC" });
  const S = Object.assign({ n: 0, eventos: [], cfg: { lugares: [], personas: [{ n: "Ana", ap: "Anita", lugar: "Bodega" }, { n: "Luis", ap: "", lugar: "Producción" }, { n: "Marcela", ap: "Marce", lugar: "Local" }, { n: "Saúl", ap: "", lugar: "" }], productos: [], ajustes: {} }, pedidos: [], inventario: null, documentos: [], caido: false }, servidor), errores = [], vivo = { mensajes: [], ws: null };
  await cx.route("https://script.google.com/**", async ru => {
    if (S.caido) return ru.abort(); const q = JSON.parse(ru.request().postData()); S.pedidos.push(q); let r = { ok: true };
    if (q.op === "hola") r = Object.assign({ ok: true, n: S.n, hoja: "HOJA", epoca: S.epoca || "1", dueno: !!S.dueno }, S.cfg);
    else if (q.op === "conta") r = !S.dueno ? { ok: false, error: "permiso", msj: "Eso solo lo ven los dueños." } : q.sello === S.conta.sello ? { ok: true, igual: true, sello: q.sello } : S.conta;
    else if (q.op === "sembrar") { const g = (f, k) => f.map(x => Object.fromEntries(k.map((n, i) => [n, x[i]]))); S.cfg.lugares = g(q.Lugares, ["id", "n", "tipo", "de", "sin"]); S.cfg.productos = g(q.Productos, ["id", "n", "cat", "u", "e", "sin", "min", "c", "prov", "per"]).map(p => ({ ...p, act: true })); q.Ajustes.forEach(a => { S.cfg.ajustes[a[0]] = a[1]; }); }
    else if (q.op === "guardar") { r.asignados = {}; r.repetidos = []; q.eventos.forEach(e => { const y = S.eventos.find(x => x.id === e.id); if (y) { r.asignados[e.id] = y.n; r.repetidos.push(e.id); return; } const f = e.filas; delete e.filas; e.n = ++S.n; S.eventos.push(e); (S.filas = S.filas || []).push(...(f || [])); r.asignados[e.id] = e.n; }); r.n = S.n; r.nuevos = S.eventos.filter(e => e.n > q.desde && !(e.id in r.asignados)); }
    else if (q.op === "traer") r = { ok: true, n: S.n, epoca: S.epoca || "1", nuevos: S.eventos.filter(e => e.n > q.desde) };
    else if (q.op === "token") r = S.sinCupo ? { ok: false, error: "gemini", cod: 429, msj: "Quota exceeded" } : { ok: true, token: "auth_tokens/mentira", modelo: "gemini-4-live", abrirHasta: Date.now() + 600000 };
    else if (q.op === "escuchar") r = S.escuchar ? await S.escuchar(q) : { ok: true, texto: "saqué dos baldes de frutilla para producción" };
    else if (q.op === "ia") r = S.ia ? await S.ia(q) : { ok: true, texto: "{}", partes: [{ text: "{}" }] };
    else if (q.op === "inventario") S.inventario = q; else if (q.op === "documento") { S.documentos.push(q); r.url = "https://drive.google.com/file/d/X/view"; }
    await ru.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }, body: JSON.stringify(r) });
  });
  if (S.web) await cx.route("https://www.frutireex.com/**", ru => ru.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*", "Content-Type": /sitio\.json/.test(ru.request().url()) ? "application/json" : "text/html; charset=utf-8" }, body: /sitio\.json/.test(ru.request().url()) ? JSON.stringify(S.sitio || {}) : S.web })); else await cx.route("https://www.frutireex.com/**", ru => ru.abort());
  /* Gemini Live de mentira: el guion dice qué herramienta llamar cuando llega audio o texto */
  await cx.routeWebSocket(/generativelanguage/, ws => { vivo.ws = ws; vivo.abiertas = (vivo.abiertas || 0) + 1; let turno = 0, audio = 0, frase = false; const man = o => ws.send(JSON.stringify(o));
    ws.onMessage(async m => { const j = JSON.parse(m);
      /* las frases sueltas (el saludo del lugar y los avisos) van por su propia conexión: dicen lo que se les pide y se cierran */
      if (j.setup && /^Lees en voz alta/.test(j.setup.systemInstruction.parts[0].text)) { frase = true; vivo.abiertas--; if (vivo.sinFrases) return ws.close({ code: 1008, reason: "sin cupo" }); setTimeout(() => man({ setupComplete: {} }), 20); return; }
      if (frase) { const x = j.realtimeInput.text.replace(/^Lee esto: /, ""); (vivo.frases = vivo.frases || []).push(x); man({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: tono(x.length * 0.07) } }] }, outputTranscription: { text: vivo.diceMal || x } } }); man({ serverContent: { turnComplete: true } }); return; }
      if (j.setup) { vivo.man = man; vivo.setup = j.setup; setTimeout(() => man({ setupComplete: {} }), 40); return; } if (j.realtimeInput && j.realtimeInput.audio) { audio++; vivo.audio = audio; } else vivo.mensajes.push(j); if (guion.alMensaje) await guion.alMensaje(j, { man, turno, audio }); if (j.toolResponse) vivo.respuesta = j.toolResponse.functionResponses; }); });
  const p = await cx.newPage(); p.on("pageerror", e => errores.push("pageerror: " + e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|ERR_FAILED/.test(m.text())) errores.push("console: " + m.text()); });
  await p.goto(url + (conectado ? CONEXION : "")); await p.waitForSelector("#app"); if (conectado) await p.waitForFunction(() => window.rexApp && window.rexApp.nube && window.rexApp.nube.estado.ok === true && window.rexApp.cfg.personas.length > 0, null, { timeout: 8000 });
  function tono(seg = 0.4) { const n = Math.round(24000 * seg), b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 12)), i * 2); return b.toString("base64"); }
  return { p, cx, nav, S, errores, vivo, url, tono, cerrar: async () => { await nav.close(); srv.close(); } };
}
let bien = 0, mal = 0; export function ok(c, t) { if (c) bien++; else { mal++; console.log("  ✗ " + t); } } export const resumen = n => { console.log(`${n}: ${bien} bien, ${mal} mal`); if (mal) process.exitCode = 1; };
