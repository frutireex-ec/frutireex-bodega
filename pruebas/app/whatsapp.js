/* Rex · WhatsApp: abre lo que sale de «Exportar chat» (.zip con archivos o .txt suelto), en Android o iPhone, en español o inglés.
   Todo pasa en este equipo: el chat no se sube a ningún lado; solo se mandan a transcribir las notas de voz nuevas. */

/* ───────────── ZIP (sin librerías) ───────────── */
export async function abrirZip(buf) {
  const v = new DataView(buf), n = buf.byteLength; let f = -1;
  for (let i = n - 22; i >= Math.max(0, n - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { f = i; break; }
  if (f < 0) throw new Error("Este archivo no es un .zip válido.");
  let cuantos = v.getUint16(f + 10, true), pos = v.getUint32(f + 16, true);
  if (cuantos === 0xffff || pos === 0xffffffff) { const loc = f - 20; if (loc >= 0 && v.getUint32(loc, true) === 0x07064b50) { const z = Number(v.getBigUint64(loc + 8, true)); cuantos = Number(v.getBigUint64(z + 32, true)); pos = Number(v.getBigUint64(z + 48, true)); } }
  const td = new TextDecoder("utf-8"), td8 = new TextDecoder("latin1"), ent = [];
  for (let k = 0; k < cuantos && pos + 46 <= n; k++) {
    if (v.getUint32(pos, true) !== 0x02014b50) break;
    const flag = v.getUint16(pos + 8, true), met = v.getUint16(pos + 10, true); let comp = v.getUint32(pos + 20, true), tam = v.getUint32(pos + 24, true);
    const ln = v.getUint16(pos + 28, true), le = v.getUint16(pos + 30, true), lc = v.getUint16(pos + 32, true); let off = v.getUint32(pos + 42, true);
    const nb = new Uint8Array(buf, pos + 46, ln); let nombre = td.decode(nb); if (!(flag & 0x800) && nombre.includes("\ufffd")) nombre = td8.decode(nb);
    if (tam === 0xffffffff || comp === 0xffffffff || off === 0xffffffff) { let p = pos + 46 + ln; const fin = p + le; while (p + 4 <= fin) { const id = v.getUint16(p, true), sz = v.getUint16(p + 2, true); if (id === 1) { let q = p + 4; if (tam === 0xffffffff) { tam = Number(v.getBigUint64(q, true)); q += 8; } if (comp === 0xffffffff) { comp = Number(v.getBigUint64(q, true)); q += 8; } if (off === 0xffffffff) off = Number(v.getBigUint64(q, true)); } p += 4 + sz; } }
    if (!nombre.endsWith("/")) ent.push({ nombre: nombre.split("/").pop(), ruta: nombre, met, comp, tam, off });
    pos += 46 + ln + le + lc;
  }
  const leer = async e => {
    if (v.getUint32(e.off, true) !== 0x04034b50) throw new Error("El .zip está dañado (" + e.nombre + ").");
    const ini = e.off + 30 + v.getUint16(e.off + 26, true) + v.getUint16(e.off + 28, true), dat = new Uint8Array(buf, ini, e.comp);
    if (e.met === 0) return dat.slice();
    if (e.met !== 8) throw new Error("No puedo abrir " + e.nombre + " (compresión rara).");
    return new Uint8Array(await new Response(new Blob([dat]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  };
  return { archivos: ent, leer };
}

/* ───────────── Texto del chat ───────────── */
const FECHA = "(\\d{1,4})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{2,4})", HORA = "(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?\\s*(a\\.?\\s?m\\.?|p\\.?\\s?m\\.?|AM|PM)?";
const RE_IOS = new RegExp("^\\[" + FECHA + ",?\\s+" + HORA + "\\]\\s+(?:~\\s*)?(.*)$", "i"), RE_AND = new RegExp("^" + FECHA + ",?\\s+" + HORA + "\\s+[-–]\\s+(.*)$", "i");
const ADJ = [/^<(?:adjunto|attached|archivo adjunto):\s*([^>]+)>$/i, /^(.+?\.[a-z0-9]{2,5})\s+\((?:archivo adjunto|file attached)\)$/i];
const OMITIDO = /^<?(?:multimedia omitido|media omitted|(?:audio|imagen|image|video|v[ií]deo|sticker|documento|document|gif|foto)(?: omitid[oa]s?| omitted))>?$/i;
const BORRADO = /^(?:se elimin[oó] este mensaje|eliminaste este mensaje|this message was deleted|you deleted this message)\.?$/i;
const TIPO_EXT = { opus: "audio", ogg: "audio", m4a: "audio", mp3: "audio", aac: "audio", wav: "audio", amr: "audio", jpg: "imagen", jpeg: "imagen", png: "imagen", webp: "sticker", heic: "imagen", gif: "video", mp4: "video", "3gp": "video", mov: "video", pdf: "documento", xlsx: "documento", xls: "documento", docx: "documento", csv: "documento", vcf: "contacto" };
export const MIME = { opus: "audio/ogg", ogg: "audio/ogg", m4a: "audio/m4a", mp3: "audio/mp3", aac: "audio/aac", wav: "audio/wav", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf", heic: "image/heic", webp: "image/webp" };
export const ext = f => (String(f).split(".").pop() || "").toLowerCase();

export function huella(s) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); }

/* → { msjs: [{ i, t, de, texto, tipo, adj, h }], personas, orden } */
export function leerChat(crudo) {
  const lineas = String(crudo).replace(/\r/g, "").replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, "").replace(/[\u202f\u00a0]/g, " ").split("\n"), br = [];
  for (const l of lineas) { const m = l.match(RE_IOS) || l.match(RE_AND); if (m) br.push({ m, resto: m[8] }); else if (br.length) br[br.length - 1].resto += "\n" + l; }
  if (!br.length) throw new Error("No reconozco este archivo como un chat exportado de WhatsApp.");
  /* ¿día/mes o mes/día? Lo dicen los números mayores a 12; si no hay, en Ecuador es día/mes. */
  let anioPrimero = br[0].m[1].length === 4, dm = 0, md = 0; br.forEach(b => { if (+b.m[1] > 12) dm++; if (+b.m[2] > 12) md++; }); const mesPrimero = !anioPrimero && md > 0 && dm === 0;
  const msjs = [], rep = {}, personas = {};
  br.forEach(b => {
    const m = b.m; let d, me, a; if (anioPrimero) { a = +m[1]; me = +m[2]; d = +m[3]; } else { d = +(mesPrimero ? m[2] : m[1]); me = +(mesPrimero ? m[1] : m[2]); a = +m[3]; } if (a < 100) a += 2000;
    let h = +m[4]; const ap = (m[7] || "").toLowerCase().replace(/[^apm]/g, ""); if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
    const t = Date.UTC(a, me - 1, d, h + 5, +m[5], +(m[6] || 0)), k = b.resto.indexOf(": ");
    /* mensajes del sistema («X creó el grupo», «cifrados de extremo a extremo»): no traen «Nombre: » */
    if (k < 1 || k > 60 || /cifrados de extremo|end-to-end encrypted/i.test(b.resto)) { if (!/^[^:\n]{1,60}:$/.test(b.resto.trim())) return; }
    const de = b.resto.slice(0, k).replace(/^~\s*/, "").trim(); let texto = b.resto.slice(k + 2).replace(/<(?:se edit[oó] este mensaje|this message was edited)\.?>/gi, "").trim(), adj = null, tipo = "texto";
    const ls = texto.split("\n"); for (let i = 0; i < ls.length && !adj; i++) for (const re of ADJ) { const x = ls[i].trim().match(re); if (x) { adj = x[1].trim(); ls.splice(i, 1); break; } } if (adj) { texto = ls.join("\n").trim(); tipo = TIPO_EXT[ext(adj)] || "documento"; }
    else if (OMITIDO.test(texto)) { tipo = "omitido"; } else if (BORRADO.test(texto)) return;
    const c = [Math.floor(t / 60000), de, texto, adj || ""].join("|"); rep[c] = (rep[c] || 0) + 1; personas[de] = (personas[de] || 0) + 1;
    msjs.push({ i: msjs.length + 1, t, de, texto, tipo, adj, h: huella(c + "|" + rep[c]) });
  });
  return { msjs, personas, orden: anioPrimero ? "aaaa-mm-dd" : mesPrimero ? "mes/día" : "día/mes" };
}

/* Un archivo cualquiera (zip o txt) → chat + acceso a sus audios y fotos */
export async function abrirChat(archivo) {
  const buf = await archivo.arrayBuffer(), b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  if (b[0] === 0x50 && b[1] === 0x4b) {
    const z = await abrirZip(buf), txt = z.archivos.filter(a => /\.txt$/i.test(a.nombre)).sort((a, b2) => /chat/i.test(b2.nombre) - /chat/i.test(a.nombre) || b2.tam - a.tam)[0]; if (!txt) throw new Error("El .zip no trae el texto del chat.");
    const chat = leerChat(new TextDecoder("utf-8").decode(await z.leer(txt))), por = Object.fromEntries(z.archivos.map(a => [a.nombre, a]));
    chat.nombre = (archivo.name || txt.nombre).replace(/\.(zip|txt)$/i, "").replace(/^(chat de whatsapp con|whatsapp chat (?:with|-))\s*/i, "").trim(); chat.media = n => por[n] ? z.leer(por[n]) : Promise.resolve(null); chat.tiene = n => !!por[n]; return chat;
  }
  const chat = leerChat(new TextDecoder("utf-8").decode(buf)); chat.nombre = (archivo.name || "Chat").replace(/\.txt$/i, "").replace(/^(chat de whatsapp con|whatsapp chat (?:with|-))\s*/i, "").trim(); chat.media = () => Promise.resolve(null); chat.tiene = () => false; return chat;
}

/* Mensajes que no vale la pena mandar a ningún agente */
const SOLO_CORTESIA = /^(?:ok(?:ay|ey|i)?|vale|listo|dale|ya|si+|s[ií]|no|gracias|muchas gracias|de nada|buen[oa]s?(?: (?:d[ií]as|tardes|noches))?|hola|jaj[aj]*|jej[ej]*|xd|perfecto|bien|genial|👍+|👌+|🙏+|❤️+|[\p{Emoji}\s.!¡¿?,]+)[\s.!¡]*$/iu;
export const vacio = m => m.tipo === "sticker" || m.tipo === "omitido" || m.tipo === "video" || m.tipo === "contacto" || (m.tipo === "texto" && SOLO_CORTESIA.test(m.texto.trim()));
/* «Sí», «ok» importan si contestan a algo de inventario: se dejan cuando el mensaje anterior es de otra persona y reciente. */
export function relevantes(msjs) { return msjs.filter((m, i) => !vacio(m) || (m.tipo === "texto" && /^(si+|s[ií]|ok|listo|ya|bien|perfecto)\b/i.test(m.texto) && i > 0 && msjs[i - 1].de !== m.de && m.t - msjs[i - 1].t < 20 * 60000 && !vacio(msjs[i - 1]))); }
