/* Rex · conversación en vivo con Gemini Live.
   La página pide una llave de un solo uso a la hoja (la clave de verdad nunca llega aquí) y habla directo con Gemini por WebSocket.
   Se guarda una llave lista de antemano para que Rex conteste apenas lo llaman. */
import { aBase64 } from "./audio.js";
const WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=";

/* Frases que piden hacer algo (no preguntas) */
const ORDEN = /^\W*(?:(?:oye|hola|ey)?[ ,]*rex[ ,.]*)?(?:por favor )?(manda|m[aá]nd[a-z]*|env[ií][a-z]*|despach[a-z]*|ll[eé]va[a-z]*|saca[a-z]*|anota[a-z]*|an[oó]ta[a-z]*|registra[a-z]*|apunta[a-z]*|anula[a-z]*|borra[a-z]*|corrige[a-z]*|cambia[a-z]*|p[ií]de[a-z]*|av[ií]sa[a-z]*|dile[a-z]*)\b/i;

/* la orden puede venir al final: «Se terminó el Güitig, avísale a la bodega» */
export const pideHacer = t => String(t || "").split(/[.;!?¿¡,]+|\s(?:y|entonces|por eso)\s/i).some(f => ORDEN.test(f.trim()));

export function crearVivo({ nube, agentes, mic, parlante, ajustes, al }) {
  let ws = null, listo = false, cola = [], llave = null, pidiendo = null, tHabla = 0, tVoz = 0, tSil = null, cierre = null, ses = null, abriendo = false; const v = { estado: "apagado", latencias: [] };
  const poner = e => { if (v.estado !== e) { v.estado = e; al("estado", e); } };
  const env = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

  async function pedirLlave() {
    const r = await nube.pedir("token", { abrir: 900, modelo: ajustes().modelo_voz || "" }, 20000); if (!r.ok) throw Object.assign(new Error(r.msj || "No se pudo abrir la voz"), { cod: r.cod, tipo: r.error }); return { token: r.token, modelo: r.modelo, hasta: r.abrirHasta - 15000 };
  }
  v.preparar = () => { if (llave && Date.now() < llave.hasta) return Promise.resolve(llave); if (!pidiendo) pidiendo = pedirLlave().then(l => { llave = l; return l; }).finally(() => { pidiendo = null; }); return pidiendo; };

  /* previo: segundos de audio de antes que también se mandan (el «oye Rex» y lo que siguió) */
  v.abrir = async ({ previo = 0, texto = "" } = {}) => {
    if (ws || abriendo) return; abriendo = true; poner("conectando"); parlante.preparar(); listo = false; cola = previo ? mic.ultimos(previo).slice() : []; ses = { t0: performance.now(), oyo: "", dijo: "", turno: 0, herr: 0, hilo: [], id: Math.random().toString(36).slice(2) }; const esta = ses;
    mic.alTrozo = (z, nivel) => { if (listo) env({ realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: aBase64(z) } } }); else { cola.push(z); if (cola.length > 400) cola.shift(); } if (nivel > Math.max(0.02, mic.piso * 3)) { tVoz = performance.now(); v.hayVoz(); } };
    try {
      const l = await v.preparar(); llave = null; if (ses !== esta) return; ws = new WebSocket(WS + encodeURIComponent(l.token)); abriendo = false; const s = ws;
      s.onopen = () => {
        const a = ajustes(); s.send(JSON.stringify({ setup: { model: "models/" + l.modelo, generationConfig: { responseModalities: ["AUDIO"], temperature: 0.3, speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: a.voz || "Fola" } } } }, systemInstruction: { parts: [{ text: agentes.instruccionVoz() }] }, tools: [{ functionDeclarations: agentes.herramientasVoz() }],
          realtimeInputConfig: { automaticActivityDetection: { silenceDurationMs: +a.pausa_ms || 800, prefixPaddingMs: 240, startOfSpeechSensitivity: a.ambiente_ruidoso === "NO" ? "START_SENSITIVITY_HIGH" : "START_SENSITIVITY_LOW", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH" } }, inputAudioTranscription: {}, outputAudioTranscription: {} } }));
      };
      s.onmessage = async e => { let m; try { m = JSON.parse(typeof e.data === "string" ? e.data : await e.data.text()); } catch (x) { return; } if (ws === s) recibir(m, texto); };
      s.onerror = () => {}; s.onclose = e => { if (ws !== s) return; ws = null; const corto = !listo; fin(corto ? "falla" : "cerrada"); if (corto) al("falla", { cod: e.code, msj: e.reason || "" }); else if (e.code !== 1000 && e.code !== 1005) al("corte", { cod: e.code, msj: e.reason || "" }); };
      setTimeout(() => { if (ws === s && !listo) { try { s.close(); } catch (e) {} } }, 12000);
    } catch (e) { abriendo = false; fin("falla"); al("falla", { msj: e.message, cod: e.cod, tipo: e.tipo }); }
  };

  async function recibir(m, texto) {
    if (m.setupComplete) { listo = true; ses.tListo = performance.now(); v.latencias.push({ que: "abrir", ms: Math.round(ses.tListo - ses.t0) }); if (texto) { env({ realtimeInput: { text: texto } }); ses.oyo = texto; ses.nuevo = false; } const c = cola; cola = []; /* lo guardado se manda rápido y en orden */ c.forEach(z => env({ realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: aBase64(z) } } })); if (!c.length && !texto) parlante.sonido("abre"); poner("escuchando"); silencio(); v.preparar().catch(() => {}); return; }
    if (m.toolCall) { poner("pensando"); clearTimeout(tSil); ses.trasHerr = false; ses.dijoFin = true; const fs = m.toolCall.functionCalls || []; let adios = false; ses.herr += fs.length;
      /* la transcripción casi siempre llega antes; si no, se le espera un momento para comparar lo que se oyó */
      const esta = ses, s0 = ws; for (let i = 0; i < 8 && ses.nuevo !== false; i++) { await new Promise(r => setTimeout(r, 50)); if (ses !== esta || ws !== s0) return; }
      const oyo = ses.nuevo === false ? ses.oyo.trim() : "", rs = []; for (const f of fs) { let x = agentes.usarEnVoz(f.name, f.args || {}, oyo, (ses.hilo || []).join(" . ")); if (x && x.then) { al("espera", f); /* mientras se consulta, un sonido suave avisa que sigue ahí */ const tic = setInterval(() => { if (ses === esta && ws === s0) parlante.sonido("piensa"); }, 1500); try { x = await x; } finally { clearInterval(tic); } if (ses !== esta || ws !== s0) return; } const { r, v: voz } = x, mira = ["consultar", "oficina"].includes(f.name); if (r.ok && !mira && f.name !== "estoy_en") ses.cerro = true; if (!mira) { ses.hizo = true; ses.tHizo = performance.now(); } al("herramienta", { n: f.name, a: f.args, r }); if (f.name === "terminar") adios = true; ses.debe = voz.pregunta || ""; ses.sinGuardar = r.ok === false && !mira && f.name !== "responsable"; rs.push({ id: f.id, name: f.name, response: agentes.paraDecir(voz, f.name) }); if (f.name !== "terminar") ses.porDecir = rs[rs.length - 1].response.di || ""; } env({ toolResponse: { functionResponses: rs } }); if (adios) v.despedir(); return; }
    const c = m.serverContent; if (c) {
      if (c.inputTranscription && c.inputTranscription.text) { if (ses.nuevo !== false) { ses.oyo = ""; ses.nuevo = false; /* frase nueva: todavía no se hizo nada con ella (la transcripción puede llegar un instante después de la herramienta) */ if (performance.now() - (ses.tHizo || -1e9) > 2500) { ses.hizo = false; ses.avise = false; } } ses.oyo += c.inputTranscription.text; al("oyo", ses.oyo.trim()); v.hayVoz(); }
      if ((c.outputTranscription && c.outputTranscription.text) || ((c.modelTurn || {}).parts || []).some(p => p.inlineData && p.inlineData.data)) ses.porDecir = "";
      if (c.outputTranscription && c.outputTranscription.text) { if (ses.dijoFin) { ses.dijo = ""; ses.dijoFin = false; } ses.dijo += c.outputTranscription.text; ses.trasHerr = true; al("dijo", ses.dijo.trim()); }
      ((c.modelTurn || {}).parts || []).forEach(p => { if (p.inlineData && p.inlineData.data) { if (v.estado !== "hablando") { const ms = Math.round(performance.now() - tVoz); if (tVoz && ms < 15000) v.latencias.push({ que: "contestar", ms }); poner("hablando"); } clearTimeout(tSil); if (!cierre) parlante.tocar(p.inlineData.data); } });
      if (c.interrupted) { ses.debe = ""; parlante.cortar(); poner("escuchando"); silencio(); }
      if (c.turnComplete) { ses.turno++; ses.dijoFin = true; if (ses.nuevo === false) { /* lo dicho en turnos anteriores vale mientras el registro siga a medias */ ses.hilo = ses.cerro ? [] : (ses.hilo || []).concat(ses.oyo.trim()).slice(-4); } ses.cerro = false; ses.nuevo = true; al("turno", { oyo: ses.oyo.trim(), dijo: ses.dijo.trim() });
        /* el auditor escucha a Rex: si dijo una cantidad distinta de la guardada, se corrige en voz alta */
        const mal = ses.trasHerr ? agentes.comprobar(ses.dijo) : null; ses.trasHerr = false; const orden = !ses.hizo && !cierre && !ses.avise && pideHacer(ses.oyo) && ses.dijo && !/\?\s*$/.test(ses.dijo.trim()) && performance.now() - (ses.tHizo || -1e9) > 5000;
        /* dio una orden y Rex contestó sin hacer nada: se le recuerda que la haga */
        if (orden && !mal) { ses.avise = true; al("sin_hacer", ses.oyo); env({ realtimeInput: { text: `(Mensaje del sistema, no de la persona. Te dieron una orden («${ses.oyo.trim().slice(0, 160)}») y no llamaste a ninguna herramienta: no quedó nada registrado. Hazlo ahora con la herramienta que corresponde y di lo que quedó, o pregunta el dato que te falte.)` } }); }
        /* usó la herramienta y se quedó callado: la persona no sabría si quedó anotado. Se le da un segundo y, si no habla, se le pide que lo diga. */
        if (ses.porDecir && !cierre) { const mia = ses, q = ses.porDecir; setTimeout(() => { if (ses !== mia || !ws || cierre || mia.porDecir !== q || v.estado === "hablando") return; mia.porDecir = ""; mia.debe = ""; al("callado", q); env({ realtimeInput: { text: `(Mensaje del sistema, no de la persona. Te quedaste callado. Di solo esto: «${q}»)` } }); }, 1100); }
        /* registró pero no preguntó (casi siempre, quién es el responsable): se le pide que haga la pregunta */
        if (ses.debe && ses.dijo) { const q = ses.debe; ses.debe = ""; if (!mal && !cierre && !/\?/.test(ses.dijo)) { al("sin_preguntar", q); env({ realtimeInput: { text: `(Mensaje del sistema, no de la persona. Te faltó la pregunta. Di solo esto: «${ses.sinGuardar ? "Todavía no lo anoté. " : ""}${q}»)` } }); } }
        if (mal && !cierre) { al("desacuerdo", mal); env({ realtimeInput: { text: `(Mensaje del sistema, no de la persona. Dijiste una cantidad equivocada. Lo que quedó registrado es: «${mal.quedo}» Di solo: «Perdón, anoté» y esa cantidad, y pregunta si está bien. Si te dicen que no, usa corregir.)` } }); } if (!parlante.hablando()) { poner("escuchando"); silencio(); } }
    }
    if (m.goAway) al("nota", "Gemini avisa que va a cerrar la conexión");
  }
  parlante.alCallar = () => { if (cierre) return cerrarYa(); if (ws && listo) { poner("escuchando"); silencio(); } };
  /* La persona está hablando: se reinicia la cuenta de silencio */
  v.hayVoz = () => { tHabla = performance.now(); if (v.estado === "escuchando") silencio(); };
  function silencio() { clearTimeout(tSil); if (!ws || cierre) return; const s = Math.max(5, +ajustes().silencio_segundos || 12); tSil = setTimeout(() => { if (v.estado === "escuchando") v.cerrar(); else silencio(); }, s * 1000); }
  v.despedir = () => { cierre = setTimeout(cerrarYa, 350); };
  function cerrarYa() { clearTimeout(cierre); cierre = null; v.cerrar(); }
  v.cerrar = () => { const s = ws; ws = null; if (s) { try { s.close(1000); } catch (e) {} } if (v.estado !== "apagado") parlante.sonido("cierra"); fin("ok"); };
  function fin(porque) { clearTimeout(tSil); clearTimeout(cierre); cierre = null; listo = false; abriendo = false; cola = []; mic.alTrozo = null; parlante.cortar(); const x = ses; ses = null; poner("apagado"); al("fin", { porque, turnos: x ? x.turno : 0, herr: x ? x.herr : 0 }); }
  v.interrumpir = () => { parlante.cortar(); }; v.escribir = t => { if (ws && listo) { env({ realtimeInput: { text: t } }); ses.oyo = t; ses.nuevo = false; al("oyo", t); return true; } return false; };
  v.abierta = () => !!ws || abriendo; v.decirle = texto => { if (ws && listo) env({ realtimeInput: { text: texto } }); };
  return v;
}
