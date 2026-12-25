/* Rex · conversación en vivo con Gemini Live.
   La página pide una llave de un solo uso a la hoja (la clave de verdad nunca llega aquí) y habla directo con Gemini por WebSocket.
   Se guarda una llave lista de antemano para que Rex conteste apenas lo llaman. */
import { aBase64 } from "./audio.js";
export const WS = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=";

const RARO = /\*\*|\b(note the|the user|constraint|brevity|system instruction|function call|tool response|i will|i should|let me|okay, )\b/i;
/* la llamada a la herramienta, dicha en voz alta en vez de hecha: «registrar(items=[…], tipo: envio)» */
const LLAMADA = /<ctrl|`|\b(?:registrar|contar|recibir|despachar|corregir|resolver|responsable|consultar|avisar|gasto|cierre_caja|producto_nuevo|estoy_en|terminar|medida|oficina)\s*\(\s*[\w"'{\[]*\s*[=:{\["']|\b(?:emitted|tool call|calling)\b/i;
/* «Registrado el envío…», «corregido el conteo…»: dice que algo quedó hecho. Las frases que preguntan o que dicen que no quedó, no cuentan */
const HECHO = /\b(?:registr(?:ad[oa]s?|[eé])|anot(?:ad[oa]s?|[eé])|guard(?:ad[oa]s?|[eé])|corr(?:egid[oa]s?|eg[ií])|borr(?:ad[oa]s?|[eé])|anul(?:ad[oa]s?|[eé])|agreg(?:ad[oa]s?|u[eé])|complet(?:ad[oa]s?|[eé])|corrijo|l[oa]s? (?:anoto|registro|agrego|borro|guardo))(?![a-záéíóúñ])|\bpedido hecho\b/i, NO_HECHO = /\bno\s+(?:\S+\s+){0,2}(?:registr|anot|guard|correg|borr|anul|agreg|qued)/i;
export const diceHecho = t => (String(t || "").match(/[^.!?¿¡]+[.!?]*/g) || []).some(f => HECHO.test(f) && !/\?\s*$/.test(f) && !NO_HECHO.test(f));
/* Despedidas, también como las escribe el dictado cuando hay ruido */
const ADIOS = /\b(gra[cs]i?as?|ch?ao|chau|adi[oó]s|bye|hasta (luego|ma[nñ]ana|pronto|la vista)|nos vemos|(eso|es|ser[ií]a|era) todo|nada m[aá]s|ya no|listo|lista|ya est[aá]|ya (qued[oó]|termin[a-z]+|acab[a-z]+)|cierra[a-z]*|termina[a-z]*|descansa|du[eé]rme[a-z]*|perfecto|okey|ok|bueno|dale|de una|vale)\b/i;
/* Frases que piden hacer algo (no preguntas) */
const ORDEN = /^\W*(?:(?:oye|hola|ey)?[ ,]*rex[ ,.]*)?(?:por favor )?(manda|m[aá]nd[a-z]*|env[ií][a-z]*|despach[a-z]*|ll[eé]va[a-z]*|saca[a-z]*|anota[a-z]*|an[oó]ta[a-z]*|registra[a-z]*|apunta[a-z]*|anula[a-z]*|borra[a-z]*|corrige[a-z]*|cambia[a-z]*|p[ií]de[a-z]*|av[ií]sa[a-z]*|dile[a-z]*)\b/i;

/* la orden puede venir al final: «Se terminó el Güitig, avísale a la bodega» */
export const pideHacer = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[.;!?¿¡,]+|\s(?:y|entonces|por eso)\s/i).some(f => ORDEN.test(f.trim()));

export function crearVivo({ nube, agentes, mic, parlante, ajustes, al }) {
  let ws = null, listo = false, cola = [], llave = null, pidiendo = null, tHabla = 0, tVoz = 0, tSil = null, cierre = null, ses = null, abriendo = false; const v = { estado: "apagado", latencias: [] };
  const poner = e => { if (v.estado !== e) { v.estado = e; al("estado", e); } };
  const env = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  /* un recado para el modelo: después de él viene un turno suyo */
  /* ¿dijo lo mismo que ya le había devuelto la herramienta? */
  const palabrasDe = t => new Set(String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2)), iguala = (a, b) => { const x = palabrasDe(a), y = palabrasDe(b); if (!y.size || !x.size) return false; let k = 0; y.forEach(w => { if (x.has(w)) k++; }); return k / Math.min(x.size, y.size) >= 0.7; };
  const nota = t => { if (ses) ses.enCurso = true; env({ realtimeInput: { text: t } }); };
  /* hay texto de lo que acaban de decir: «sigue» = lo escribieron mientras Rex todavía contestaba lo anterior */
  const hayTexto = () => ses.nuevo === false || ses.nuevo === "sigue";

  async function pedirLlave() {
    const r = await nube.pedir("token", { abrir: 900, modelo: ajustes().modelo_voz || "" }, 20000); if (!r.ok) throw Object.assign(new Error(r.msj || "No se pudo abrir la voz"), { cod: r.cod, tipo: r.error }); return { token: r.token, modelo: r.modelo, hasta: r.abrirHasta - 15000 };
  }
  v.preparar = () => { if (llave && Date.now() < llave.hasta) return Promise.resolve(llave); if (!pidiendo) pidiendo = pedirLlave().then(l => { llave = l; return l; }).finally(() => { pidiendo = null; }); return pidiendo; };

  /* una llave para decir una frase suelta; enseguida se pide otra, para que hablar con Rex siga siendo rápido */
  v.tomarLlave = async () => { const l = await v.preparar(); llave = null; setTimeout(() => v.preparar().catch(() => {}), 300); return l; };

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
    if (m.toolCall) { ses.enCurso = true; poner("pensando"); clearTimeout(tSil); ses.trasHerr = false; ses.dijoFin = true; const fs = m.toolCall.functionCalls || [], solo = !!ses.mudo; let adios = false; ses.herr += fs.length; ses.mudo = false;
      /* la transcripción casi siempre llega antes; si no, se le espera un momento para comparar lo que se oyó */
      const esta = ses, s0 = ws; for (let i = 0; i < 8 && !hayTexto(); i++) { await new Promise(r => setTimeout(r, 50)); if (ses !== esta || ws !== s0) return; }
      const oyo = hayTexto() ? ses.oyo.trim() : "", rs = []; for (const f of fs) { const callo = Math.max(ses.tTurno || 0, ses.tCalla || 0); if (f.name === "terminar" && !(oyo ? ADIOS.test(oyo) || !ses.hizo : /* sin transcripción: que alguien haya hablado después de Rex, y que haya dado tiempo de decir «gracias» */ !parlante.hablando() && performance.now() - callo > 900 && tVoz > callo + 150)) { /* «Anotado, Saúl», y quiso cerrar sin que nadie se despidiera */ al("sigue", oyo); rs.push({ id: f.id, name: f.name, response: { nota: "Nadie se ha despedido. No digas nada y sigue escuchando." } }); continue; } let x = agentes.usarEnVoz(f.name, f.args || {}, oyo, (ses.hilo || []).join(" . "), solo && !oyo, solo); if (x && x.then) { al("espera", f); /* mientras se consulta, un sonido suave avisa que sigue ahí */ const tic = setInterval(() => { if (ses === esta && ws === s0) parlante.sonido("piensa"); }, 1500); try { x = await x; } finally { clearInterval(tic); } if (ses !== esta || ws !== s0) return; } const { r, v: voz } = x, mira = ["consultar", "oficina"].includes(f.name); if (r.ok && !mira && f.name !== "estoy_en") ses.cerro = true; if (!mira) { ses.hizo = true; ses.tHizo = performance.now(); } else { ses.miro = true; ses.tMiro = performance.now(); } al("herramienta", { n: f.name, a: f.args, r }); if (f.name === "terminar") adios = true; ses.repite = !oyo && !mira; /* llamó otra vez sin que nadie hablara: casi siempre después se queda callado */ ses.debe = voz.pregunta || ""; ses.sinGuardar = r.ok === false && !mira && f.name !== "responsable"; rs.push({ id: f.id, name: f.name, response: agentes.paraDecir(voz, f.name) }); if (f.name !== "terminar") ses.ultDi = ses.porDecir = rs[rs.length - 1].response.di || ""; } ses.mudo = true; /* desde aquí, si vuelve a llamar sin haber hablado ni oído nada, se está contestando solo */ env({ toolResponse: { functionResponses: rs } }); if (adios) v.despedir(); return; }
    const c = m.serverContent; if (c) {
      if (c.inputTranscription && c.inputTranscription.text) { ses.mudo = false; if (ses.nuevo !== false) { ses.oyo = ""; ses.nuevo = false; /* frase nueva: todavía no se hizo nada con ella (la transcripción puede llegar un instante después de la herramienta) */ if (performance.now() - (ses.tHizo || -1e9) > 2500) { ses.hizo = false; ses.avise = false; ses.viene = false; } if (performance.now() - (ses.tMiro || -1e9) > 2500) ses.miro = false; } ses.oyo += c.inputTranscription.text; al("oyo", ses.oyo.trim()); v.hayVoz(); }
      /* a veces el modelo lee en voz alta sus propias instrucciones, en inglés o con asteriscos: se corta ahí mismo y se le pide solo lo que tenía que decir */
      const van = c.outputTranscription ? (ses.dijoFin ? "" : ses.dijo) + c.outputTranscription.text : ""; if (van && !ses.raro && (RARO.test(van) || LLAMADA.test(van))) { ses.raro = LLAMADA.test(van) && !ses.hizo ? "llamada" : "leyó"; if (ses.dijoFin) ses.dijo = ""; al("raro", ses.dijo + c.outputTranscription.text); parlante.cortar(); }
      if (ses.raro && !c.turnComplete) return;
      if ((c.outputTranscription && c.outputTranscription.text) || ((c.modelTurn || {}).parts || []).some(p => p.inlineData && p.inlineData.data)) { ses.porDecir = ""; ses.mudo = false; ses.enCurso = true; }
      if (c.outputTranscription && c.outputTranscription.text) { if (ses.dijoFin) { ses.dijo = ""; ses.dijoFin = false; } ses.dijo += c.outputTranscription.text; ses.trasHerr = true; al("dijo", ses.dijo.trim()); }
      ((c.modelTurn || {}).parts || []).forEach(p => { if (p.inlineData && p.inlineData.data) { if (v.estado !== "hablando") { const ms = Math.round(performance.now() - tVoz); if (tVoz && ms < 15000) v.latencias.push({ que: "contestar", ms }); poner("hablando"); } clearTimeout(tSil); if (!cierre) parlante.tocar(p.inlineData.data); } });
      if (c.interrupted) { ses.debe = ""; parlante.cortar(); poner("escuchando"); silencio(); }
      if (c.turnComplete && ses.raro) { const fuga = ses.raro === "llamada" && !ses.hizo; ses.raro = false; ses.turno++; ses.dijoFin = true; ses.debe = ""; ses.porDecir = ""; if (cierre) { /* ya se despidió */ } else if (fuga) { ses.avise = true; if (hayTexto()) ses.hilo = (ses.hilo || []).concat(ses.oyo.trim()).slice(-4); ses.nuevo = true; al("llamada_dicha", ses.oyo); nota("(Mensaje del sistema, no de la persona. Dijiste en voz alta una llamada a una herramienta: no se guardó nada. Haz ahora esa llamada, sin leerla, y di solo lo que te devuelva.)"); } else if (ses.ultDi && !iguala(ses.dijo, ses.ultDi)) nota(`(Mensaje del sistema, no de la persona. Di solo esto, sin nada más: «${ses.ultDi}»)`); if (!parlante.hablando()) { poner("escuchando"); silencio(); } return; }
      if (c.turnComplete) { ses.turno++; ses.tTurno = performance.now(); ses.dijoFin = true; ses.enCurso = false;
        /* escribieron algo mientras contestaba: este final es de lo anterior, y lo escrito es para el turno que viene */
        if (ses.escrito) { ses.escrito = false; ses.nuevo = "sigue"; ses.cerro = false; ses.trasHerr = false; ses.debe = ses.porDecir = ""; al("turno", { oyo: "", dijo: ses.dijo.trim() }); if (!parlante.hablando()) { poner("escuchando"); silencio(); } return; }
        if (hayTexto()) { /* lo dicho en turnos anteriores vale mientras el registro siga a medias */ ses.hilo = ses.cerro ? [] : (ses.hilo || []).concat(ses.oyo.trim()).slice(-4); } ses.cerro = false; ses.nuevo = true; al("turno", { oyo: ses.oyo.trim(), dijo: ses.dijo.trim() }); if (ses.dijo.trim()) agentes.dijoRex(ses.dijo.trim());
        /* el auditor escucha a Rex: si dijo una cantidad distinta de la guardada, se corrige en voz alta */
        const mal = ses.trasHerr ? agentes.comprobar(ses.dijo) : null; ses.trasHerr = false;
        /* «¿Quién lo recibe?» … «sí, Ana», y Rex dijo «Confirmado, Ana» sin anotarlo: el nombre está claro, lo anota el código */
        const nd = !mal && !ses.hizo && !cierre && !ses.avise && ses.dijo && agentes.faltaNombre() ? agentes.nombreDicho(ses.oyo) : ""; const hecho = (n, a) => { const { r } = agentes.usarEnVoz(n, a, ses.oyo.trim(), (ses.hilo || []).join(" . ")); ses.hizo = ses.avise = true; ses.tHizo = performance.now(); al("herramienta", { n, a, r }); nota(`(Mensaje del sistema, no de la persona. Eso ya ${r.ok ? "quedó anotado" : "se intentó"}. Di solo esto: «${[r.decir, r.pregunta].filter(Boolean).join(" ")}»)`); }; if (nd) hecho("responsable", { nombre: nd });
        /* «envíale eso a Marcela», y Rex preguntó qué productos: es lo que ella pidió */
        const pd = !mal && !ses.hizo && !ses.miro && !cierre && !ses.avise && ses.dijo ? agentes.pideDespacho(ses.oyo) : null; if (pd) hecho("despachar", pd);
        /* «ah, y una lata está golpeada», y Rex preguntó cuántas o solo comentó: es una novedad de lo que se acaba de recibir o de mandar */
        const nov = !mal && !ses.hizo && !ses.miro && !cierre && !ses.avise && ses.dijo ? agentes.novedadDicha(ses.oyo) : ""; if (nov) hecho("corregir", { que: "completar", observacion: nov }); const orden = !ses.hizo && !cierre && !ses.avise && (pideHacer(ses.oyo) || agentes.cuentaHecho(ses.oyo)) && ses.dijo && !/\?\s*$/.test(ses.dijo.trim()) && performance.now() - (ses.tHizo || -1e9) > 5000;
        /* dio una orden y Rex contestó sin hacer nada: se le recuerda que la haga */
        if (orden && !mal) { ses.avise = true; al("sin_hacer", ses.oyo); nota(`(Mensaje del sistema, no de la persona. Te dijeron «${ses.oyo.trim().slice(0, 160)}» y no llamaste a ninguna herramienta: no quedó nada registrado. Hazlo ahora con la herramienta que corresponde y di lo que quedó, o pregunta el dato que te falte.)`); }
        /* nombraron algo que viene hacia aquí («¿los dos baldes de frutilla?») y Rex contestó sin preguntar si ya llegó */
        const va = !mal && !orden && !ses.hizo && !cierre && !ses.avise && !ses.viene && ses.dijo && !/\?/.test(ses.dijo) && agentes.vieneAqui(ses.oyo); if (va) { ses.viene = true; al("viene", va); nota(`(Mensaje del sistema, no de la persona. Hablan de algo que viene en camino a este lugar. Di solo esto: «${va}» Si dicen que sí, usa recibir.)`); }
        /* «¿Por qué no se acepta?» … «porque está dañado», y Rex solo comentó: el motivo se anota de una vez y se le dice qué decir */
        if (!mal && !ses.hizo && !cierre && agentes.esperaMotivo(ses.oyo)) { const arg = { que: "completar", observacion: ses.oyo.trim() }, { r } = agentes.usarEnVoz("corregir", arg, ses.oyo.trim()); ses.hizo = ses.avise = true; ses.tHizo = performance.now(); al("herramienta", { n: "corregir", a: arg, r }); nota(`(Mensaje del sistema, no de la persona. Eso ya quedó anotado. Di solo esto: «${[r.decir, r.pregunta].filter(Boolean).join(" ")}»)`); }
        /* la orden estaba completa y Rex preguntó quién fue o por qué, sin anotarla: primero se anota, y la herramienta dice qué preguntar */
        const nopuede = /\bno (?:l[oa]s? )?pued[oe] (?:registr|anot|proces|guard|despach|envi|hac|mand)/i.test(ses.dijo), pa = !mal && !orden && !va && !ses.hizo && !cierre && !ses.avise && (nopuede || /\?/.test(ses.dijo)) && (nopuede || /\b(qui[eé]n|por qu[eé]|registr[a-záéíóú]*|anot[a-záéíóú]*|confirm[a-záéíóú]*|segur[oa])\b/i.test(ses.dijo)) && agentes.completa(ses.oyo); if (pa) { ses.avise = true; al("sin_anotar", ses.oyo); nota(`(Mensaje del sistema, no de la persona. Te dijeron «${ses.oyo.trim().slice(0, 160)}» y está completo, pero no lo anotaste. No preguntes antes: llama ahora a la herramienta con eso y di lo que te devuelva.)`); }
        /* «Registrado el envío…», pero no llamó a ninguna herramienta: no quedó nada. Repetir lo último que sí se guardó no cuenta */
        const hh = !mal && !orden && !va && !pa && !ses.hizo && !cierre && !ses.avise && performance.now() - (ses.tHizo || -1e9) > 5000 && diceHecho(ses.dijo) && !/[¿?]|\b(anotaste|registraste|guardaste|qued[oó]|c[oó]mo|cu[aá]nt[oa]s?|qu[eé] hay|qui[eé]n)\b/i.test(ses.oyo) && !iguala(ses.dijo, ses.ultDi); if (hh) { ses.avise = true; al("sin_hecho", ses.dijo.trim()); nota(`(Mensaje del sistema, no de la persona. Dijiste que quedó hecho, pero no llamaste a ninguna herramienta: no se guardó nada. Te dijeron: «${(ses.hilo || []).slice(-4).join(" … ").slice(-300)}». Llama ahora a la herramienta con eso y di solo lo que te devuelva; si falta un dato, pregúntalo.)`); }
        /* dijo cuánto hay sin mirar el inventario, y no es eso: se dice lo que hay de verdad */
        const dv = !mal && !orden && !va && !pa && !hh && !ses.hizo && !ses.miro && !cierre && !ses.avise && ses.dijo ? agentes.datoDeVerdad(ses.oyo, ses.dijo) : null; if (dv) { ses.avise = ses.miro = true; ses.tMiro = performance.now(); al("herramienta", { n: "consultar", a: dv.a, r: dv.r }); nota(`(Mensaje del sistema, no de la persona. Contestaste sin mirar el inventario. Di solo esto: «${dv.di}»)`); }
        /* preguntaron por un dato y Rex contestó sin mirar en ninguna herramienta */
        const nm = !mal && !orden && !va && !pa && !hh && !ses.hizo && !ses.miro && !cierre && !ses.avise && ses.dijo && !/\?\s*$/.test(ses.dijo.trim()) && agentes.sinMirar(ses.oyo, ses.dijo); if (nm) { ses.avise = true; al("sin_mirar", ses.oyo); nota(`(Mensaje del sistema, no de la persona. Te preguntaron «${ses.oyo.trim().slice(0, 160)}» y contestaste sin llamar a ninguna herramienta: ese dato no vale. Llama ahora a consultar, o a medida si es una equivalencia, y di solo lo que te devuelva.)`); }
        /* contestaron «¿quién…?» con algo que no se entendió («Dale» por «Rosi») y Rex siguió como si ya tuviera el nombre: se pregunta otra vez, y la segunda se ofrece escribirlo */
        const q0 = !mal && !orden && !va && !nm && !pa && !hh && !pideHacer(ses.oyo) && !ses.hizo && !cierre && ses.dijo && !/\?/.test(ses.dijo) && ses.oyo.trim().split(/\s+/).length <= 4 ? agentes.faltaNombre() : ""; if (q0 && (ses.falto !== q0 || ses.faltoN < 2)) { ses.faltoN = ses.falto === q0 ? 2 : 1; ses.falto = q0; al("sin_nombre", q0); nota(`(Mensaje del sistema, no de la persona. No quedó ningún nombre: no llamaste a responsable. Di solo esto: «${ses.faltoN === 2 ? "Sigo sin entender el nombre. Dilo completo, o escríbelo abajo." : "No te entendí el nombre. " + ((x => x ? `¿Es ${x}?` : q0)(agentes.proponer()))}»)`); }
        /* usó la herramienta y se quedó callado: la persona no sabría si quedó anotado. Se le da un segundo y, si no habla, se le pide que lo diga. */
        if (ses.porDecir && !cierre) { const mia = ses, q = ses.porDecir; setTimeout(() => { if (ses !== mia || !ws || cierre || mia.porDecir !== q || v.estado === "hablando") return; mia.porDecir = ""; mia.debe = ""; al("callado", q); nota(`(Mensaje del sistema, no de la persona. Te quedaste callado. Di solo esto: «${q}»)`); }, ses.repite ? 350 : 1100); }
        /* registró pero no preguntó (casi siempre, quién es el responsable): se le pide que haga la pregunta */
        if (ses.debe && ses.dijo) { const q = ses.debe; ses.debe = ""; if (!mal && !cierre && !/\?/.test(ses.dijo)) { al("sin_preguntar", q); nota(`(Mensaje del sistema, no de la persona. Te faltó la pregunta. Di solo esto: «${ses.sinGuardar ? "Todavía no lo anoté. " : ""}${q}»)`); } }
        if (mal && !cierre) { al("desacuerdo", mal); nota(`(Mensaje del sistema, no de la persona. Dijiste una cantidad equivocada. Lo que quedó registrado es: «${mal.quedo}» Di solo: «Perdón, anoté» y esa cantidad, y pregunta si está bien. Si te dicen que no, usa corregir.)`); } if (!parlante.hablando()) { poner("escuchando"); silencio(); } }
    }
    if (m.goAway) al("nota", "Gemini avisa que va a cerrar la conexión");
  }
  parlante.alCallar = () => { if (ses) ses.tCalla = performance.now(); if (cierre) return cerrarYa(); if (ws && listo) { poner("escuchando"); silencio(); } };
  /* La persona está hablando: se reinicia la cuenta de silencio */
  v.hayVoz = () => { tHabla = performance.now(); if (v.estado === "escuchando") silencio(); };
  function silencio() { clearTimeout(tSil); if (!ws || cierre) return; const s = Math.max(5, +ajustes().silencio_segundos || 12); tSil = setTimeout(() => { if (v.estado === "escuchando") v.cerrar(); else silencio(); }, s * 1000); }
  v.despedir = () => { cierre = setTimeout(cerrarYa, 350); };
  function cerrarYa() { clearTimeout(cierre); cierre = null; v.cerrar(); }
  v.cerrar = () => { const s = ws; ws = null; if (s) { try { s.close(1000); } catch (e) {} } if (v.estado !== "apagado") parlante.sonido("cierra"); fin("ok"); };
  function fin(porque) { clearTimeout(tSil); clearTimeout(cierre); cierre = null; listo = false; abriendo = false; cola = []; mic.alTrozo = null; parlante.cortar(); const x = ses; ses = null; poner("apagado"); al("fin", { porque, turnos: x ? x.turno : 0, herr: x ? x.herr : 0 }); }
  v.interrumpir = () => { parlante.cortar(); }; v.escribir = t => { if (ws && listo) { if (hayTexto() && ses.oyo.trim() && !ses.cerro) ses.hilo = (ses.hilo || []).concat(ses.oyo.trim()).slice(-4); ses.escrito = !!ses.enCurso; ses.enCurso = true; env({ realtimeInput: { text: t } }); ses.oyo = t; ses.nuevo = false; ses.mudo = ses.hizo = ses.miro = ses.avise = ses.viene = false; al("oyo", t); return true; } return false; };
  v.abierta = () => !!ws || abriendo; v.decirle = texto => { if (ws && listo) env({ realtimeInput: { text: texto } }); };
  return v;
}
