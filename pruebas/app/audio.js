/* Rex · micrófono y parlante.
   Micrófono: 16 kHz, mono, en trozos de 40 ms; guarda siempre los últimos segundos en memoria (nada sale del equipo hasta que se abre una conversación),
   así lo que se dice pegado al «oye Rex» no se pierde. Parlante: 24 kHz por WebAudio, que en iPhone no deja sordo al micrófono. */
const PROC = `class Captura extends AudioWorkletProcessor{constructor(o){super();this.r=sampleRate/16000;this.b=new Int16Array(640);this.n=0;this.p=0;this.a=0;this.c=0;this.s=0;}
process(i){const x=i[0]&&i[0][0];if(!x)return true;for(let k=0;k<x.length;k++){this.a+=x[k];this.c++;this.p+=1;if(this.p>=this.r){this.p-=this.r;let v=this.a/this.c;this.a=0;this.c=0;v=Math.max(-1,Math.min(1,v));this.s+=v*v;this.b[this.n++]=v*32767;if(this.n===640){const z=this.b.slice();this.port.postMessage({z,nivel:Math.sqrt(this.s/640)},[z.buffer]);this.n=0;this.s=0;}}}return true;}}
registerProcessor('rex-captura',Captura);`;

export function aBase64(i16) { const u = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }

export function crearMicrofono() {
  let ac = null, nodo = null, fuente = null, flujo = null; const anillo = [], MAX = 150 /* 6 s */; const m = { encendido: false, nivel: 0, alTrozo: null, piso: 0.01 };
  function llega(z, nivel) { m.nivel = nivel; m.piso = nivel < m.piso ? m.piso * 0.9 + nivel * 0.1 : m.piso * 0.999 + nivel * 0.001; anillo.push(z); if (anillo.length > MAX) anillo.shift(); if (m.alTrozo) m.alTrozo(z, nivel); }
  m.encender = async () => {
    if (m.encendido) return; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("Este navegador no deja usar el micrófono aquí.");
    flujo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    try { ac = new AudioContext({ sampleRate: 16000 }); fuente = ac.createMediaStreamSource(flujo); } catch (e) { try { ac && ac.close(); } catch (_) {} ac = new AudioContext(); fuente = ac.createMediaStreamSource(flujo); }
    const url = URL.createObjectURL(new Blob([PROC], { type: "text/javascript" })); await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url);
    nodo = new AudioWorkletNode(ac, "rex-captura", { numberOfOutputs: 1 }); nodo.port.onmessage = e => llega(e.data.z, e.data.nivel); const mudo = ac.createGain(); mudo.gain.value = 0; fuente.connect(nodo); nodo.connect(mudo); mudo.connect(ac.destination);
    if (ac.state === "suspended") await ac.resume().catch(() => {}); m.encendido = true; flujo.getAudioTracks().forEach(t => { t.onended = () => { m.apagar(); if (m.alPerder) m.alPerder(); }; });
  };
  m.apagar = () => { m.encendido = false; try { nodo && nodo.disconnect(); fuente && fuente.disconnect(); } catch (e) {} try { flujo && flujo.getTracks().forEach(t => t.stop()); } catch (e) {} try { ac && ac.close(); } catch (e) {} ac = nodo = fuente = flujo = null; anillo.length = 0; };
  m.ultimos = seg => anillo.slice(-Math.ceil(seg * 25)); m.vaciar = () => { anillo.length = 0; };
  /* Para pruebas: entra audio grabado como si viniera del micrófono */
  m.inyectar = llega; m.despertar = () => ac && ac.state === "suspended" ? ac.resume() : null;
  return m;
}

export function crearParlante() {
  let ac = null, sig = 0, an = null, gan = null; const vivas = new Set(), p = { alCallar: null, volumen: 1 };
  const abrir = () => { if (!ac) { ac = new AudioContext(); an = ac.createAnalyser(); an.fftSize = 256; gan = ac.createGain(); gan.gain.value = p.volumen; gan.connect(an); an.connect(ac.destination); } if (ac.state === "suspended") ac.resume().catch(() => {}); return ac; };
  p.preparar = () => { try { abrir(); } catch (e) {} };
  p.tocar = b64 => {
    const s = atob(b64), n = s.length >> 1; if (n < 4) return; abrir(); const f = new Float32Array(n); for (let i = 0; i < n; i++) { const v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); f[i] = (v > 32767 ? v - 65536 : v) / 32768; }
    const b = ac.createBuffer(1, n, 24000); b.copyToChannel(f, 0); const src = ac.createBufferSource(); src.buffer = b; src.connect(gan); const t = Math.max(ac.currentTime + 0.04, sig); src.start(t); sig = t + b.duration; vivas.add(src); src.onended = () => { vivas.delete(src); if (!vivas.size && p.alCallar) p.alCallar(); };
  };
  p.cortar = () => { vivas.forEach(s => { s.onended = null; try { s.stop(); } catch (e) {} }); const habia = vivas.size; vivas.clear(); sig = 0; if (habia && p.alCallar) p.alCallar(); };
  /* ¿se puede hablar ya? El navegador no deja sonar nada hasta que alguien toque la página */
  p.despierto = () => !!ac && ac.state === "running";
  p.hablando = () => vivas.size > 0; p.falta = () => ac ? Math.max(0, sig - ac.currentTime) : 0;
  p.nivel = () => { if (!an || !vivas.size) return 0; const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += ((v - 128) / 128) ** 2; return Math.sqrt(s / d.length); };
  p.fijarVolumen = v => { p.volumen = v; if (gan) gan.gain.value = v; };
  /* Sonidos cortos: abre («ta»), cierra, guarda, alerta */
  p.sonido = tipo => { try { abrir(); const t = ac.currentTime, notas = { abre: [[660, 0], [990, 0.07]], cierra: [[740, 0], [494, 0.08]], guarda: [[880, 0]], alerta: [[520, 0], [520, 0.16], [520, 0.32]], alarma: [[880, 0, 1.6], [1175, 0.14, 1.6], [880, 0.28, 1.6], [1175, 0.42, 1.6]], piensa: [[392, 0, 0.35], [494, 0.14, 0.35]], llega: [[784, 0, 0.8], [1047, 0.12, 0.8]] }[tipo] || [[600, 0]]; notas.forEach(([f, d, k = 1]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.16 * k * p.volumen, t + d + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.13); o.connect(g); g.connect(ac.destination); o.start(t + d); o.stop(t + d + 0.15); }); } catch (e) {} };
  return p;
}
