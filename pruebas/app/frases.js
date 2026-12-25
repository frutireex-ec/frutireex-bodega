/* Rex · frases con su propia voz sin abrir el micrófono: el saludo al elegir el lugar («Hola, me encuentro en bodega») y los avisos de lo que
   piden o mandan. Abre una conexión corta con Gemini, le da la frase y la toca apenas llega. El saludo queda guardado en el equipo:
   la segunda vez suena al instante, sin internet y sin gastar cupo. */
import { norm, hablado, CAP } from "./lenguaje.js";
import { WS } from "./vivo.js";
/* Corta a propósito: si se le pide un tono o un acento, a veces lo anuncia en voz alta antes de decir la frase */
const INSTRUCCION = "Lees en voz alta. Te dan un texto y tú pronuncias exactamente ese texto, una sola vez. Tu respuesta es solo el texto: ninguna palabra antes ni después, sin explicar cómo lo dices.";

export function crearFrases({ llave, ajustes, parlante, guardado, al = () => {} }) {
  const f = { hablando: false }, clave = t => "frase2_" + (ajustes().voz || "Fola") + "_" + norm(t).replace(/ /g, "_").slice(0, 90); let vez = 0, abierta = null, cola = Promise.resolve();
  /* ¿Dijo lo que se le pidió? Solo así se guarda para siempre. La transcripción a veces llega cortada: entonces vale si lo poco que trae está en la frase y dura lo que tiene que durar */
  const segundos = v => v.reduce((s, b) => s + b.length * 0.75, 0) / 48000;
  const igual = (dijo, texto, seg) => { const P = t => norm(hablado(t)).split(" ").filter(Boolean), a = P(dijo), b = P(texto), n = b.filter(w => a.includes(w)).length, dura = seg > texto.length * 0.035 && seg < texto.length * 0.13 + 1; return dura && (n >= b.length * 0.85 && a.length <= b.length * 1.3 + 1 || a.length < b.length && a.every(w => b.includes(w))); };
  /* El audio de una frase, a pedazos: alTrozo recibe cada uno apenas llega */
  async function pedir(texto, alTrozo) {
    const l = await llave(); return new Promise((ok, no) => {
      const s = new WebSocket(WS + encodeURIComponent(l.token)), trozos = []; let dijo = "", listo = false; abierta = s; const fin = mal => { if (listo) return; listo = true; clearTimeout(tope); if (abierta === s) abierta = null; try { s.close(1000); } catch (e) {} mal ? no(new Error(mal)) : ok({ trozos, bien: igual(dijo, texto, segundos(trozos)), dijo }); }, tope = setTimeout(() => fin(trozos.length ? "" : "tardó demasiado"), 14000);
      s.onopen = () => s.send(JSON.stringify({ setup: { model: "models/" + l.modelo, generationConfig: { responseModalities: ["AUDIO"], temperature: 0.2, speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: ajustes().voz || "Fola" } } } }, systemInstruction: { parts: [{ text: INSTRUCCION }] }, outputAudioTranscription: {} } }));
      s.onmessage = async e => { let m; try { m = JSON.parse(typeof e.data === "string" ? e.data : await e.data.text()); } catch (x) { return; } if (listo) return; if (m.setupComplete) { s.send(JSON.stringify({ realtimeInput: { text: `Lee esto: ${CAP(hablado(texto))}` } })); return; }
        const c = m.serverContent; if (!c) return; if (c.outputTranscription && c.outputTranscription.text) dijo += c.outputTranscription.text; ((c.modelTurn || {}).parts || []).forEach(p => { if (p.inlineData && p.inlineData.data) { trozos.push(p.inlineData.data); if (alTrozo) alTrozo(p.inlineData.data); } }); if (c.generationComplete || c.turnComplete) fin(trozos.length ? "" : "no contestó"); };
      s.onclose = e => fin(trozos.length ? "" : e.reason || "se cerró"); s.onerror = () => {};
    });
  }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  async function una(texto, o, mia) {
    if (mia !== vez) return false; const k = clave(texto), hay = o.guardar ? await guardado().leer(k).catch(() => null) : null; if (mia !== vez) return false;
    const toca = b => { if (mia !== vez) return; if (!f.hablando) { f.hablando = true; al("habla", texto); } parlante.tocar(b); };
    if (hay && hay.length) hay.forEach(toca); else { const r = await pedir(texto, toca); if (o.guardar && r.bien) guardado().escribir(k, r.trozos).catch(() => {}); }
    while (mia === vez && parlante.falta() > 0.02) await espera(60); if (mia === vez) { f.hablando = false; al("calla", texto); } return mia === vez;
  }
  /* Dice una frase después de las que estén sonando. o.guardar: se repite siempre igual, vale la pena tenerla en el equipo */
  f.decir = (texto, o = {}) => { const mia = vez, r = cola.then(() => una(texto, o, mia)); cola = r.catch(() => {}); return r; };
  f.callar = () => { vez++; if (abierta) try { abierta.close(1000); } catch (e) {} abierta = null; cola = Promise.resolve(); if (f.hablando) { f.hablando = false; parlante.cortar(); al("calla", ""); } };
  /* Deja listas las frases que siempre son iguales, con calma y sin que suenen */
  f.preparar = async (textos, libre = () => true) => { for (const t of textos) { if (!libre()) return; const k = clave(t); if (await guardado().leer(k).catch(() => 1)) continue; try { const r = await pedir(t); if (r.bien) await guardado().escribir(k, r.trozos); } catch (e) { return; } await espera(1500); } };
  f.tiene = t => guardado().leer(clave(t)).then(x => !!(x && x.length)).catch(() => false);
  return f;
}
