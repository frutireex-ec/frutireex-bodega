/* Rex · «Oye Rex»: el dictado del navegador (Chrome o Edge en computadora) escucha solo para reconocer que lo llaman.
   Las formas en que el dictado escribe «oye Rex» salen de las pruebas de noviembre con el equipo. */
import { norm } from "./lenguaje.js";
const REX = "(?:rex|reks|recs|rec|reex|rix|rick|ric|res|red|rez|rey|reyes|reis|trex|wrex|resx|rexi|rexito|ex|equis|jarvis)";
const OYE = "(?:oye|oy|oie|hoy(?: es)?|hoye|oiga|oe|hey|ey|ei|hola|ola|ayer|vaya|holle|oyes|ojo|olle|escucha|oye que|buenas|buenos dias)";
const PUENTE = "(?:\\s+(?:tio|pues|ve|a ver|ahi|el|re|mi|don|amigo|que))?";
const DE_VERDAD = new RegExp("(?:^|\\s)" + OYE + PUENTE + "\\s+" + REX + "(?:\\s|$)"), JUNTO = /(?:^|\s)(?:oyerex|heyrex|oyeres|hoyrex|oirex)(?:\s|$)/, SOLO = /^(?:rex|rexito|jarvis)(?:\s|$)/;
export function llaman(t) { const s = norm(t).replace(/[.,]/g, " ").replace(/\s+/g, " ").trim(); return DE_VERDAD.test(s) || JUNTO.test(s) || SOLO.test(s); }

export function crearDespertador({ al, idioma = "es-EC" }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const d = { hay: !!SR && !/iphone|ipad|android/i.test(navigator.userAgent), activo: false, oyendo: false, error: "" }; let r = null, quiere = false, t = 0, fallas = 0, tr = null;
  function arrancar() {
    if (!quiere || r || !SR) return; const x = new SR(); r = x; x.lang = idioma; x.continuous = true; x.interimResults = true; x.maxAlternatives = 3; let hecho = false;
    x.onstart = () => { d.oyendo = true; d.error = ""; al("oyendo", true); };
    x.onresult = e => { fallas = 0; if (hecho) return; for (let i = e.resultIndex; i < e.results.length; i++) for (let k = 0; k < e.results[i].length; k++) if (llaman(e.results[i][k].transcript)) { hecho = true; t = Date.now(); al("llamado", e.results[i][k].transcript); d.pausar(); return; } };
    x.onerror = e => { d.error = e.error; if (e.error === "not-allowed" || e.error === "service-not-allowed") { quiere = false; al("sin_permiso", e.error); } else if (e.error !== "no-speech" && e.error !== "aborted") fallas++; };
    x.onend = () => { if (r === x) r = null; d.oyendo = false; al("oyendo", false); if (quiere) { clearTimeout(tr); tr = setTimeout(arrancar, fallas > 3 ? 4000 : 60); } };
    try { x.start(); } catch (e) { r = null; tr = setTimeout(arrancar, 800); }
  }
  d.encender = () => { if (!d.hay) return false; d.activo = true; quiere = true; arrancar(); return true; };
  d.pausar = () => { quiere = false; clearTimeout(tr); if (r) { const x = r; r = null; try { x.onend = () => { d.oyendo = false; al("oyendo", false); }; x.abort(); } catch (e) {} } };
  d.seguir = () => { if (d.activo) { quiere = true; clearTimeout(tr); tr = setTimeout(arrancar, 250); } };
  d.apagar = () => { d.activo = false; d.pausar(); };
  return d;
}
/* Dictado de una frase (respaldo cuando no hay voz en vivo) */
export function dictar(idioma = "es-EC", alParcial) {
  return new Promise((ok, no) => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return no(new Error("Este navegador no tiene dictado. Usa Chrome o Edge.")); const r = new SR(); r.lang = idioma; r.interimResults = true; r.continuous = false; let f = ""; r.onresult = e => { f = [...e.results].map(x => x[0].transcript).join(" "); if (alParcial) alParcial(f); }; r.onerror = e => { if (e.error === "no-speech" || e.error === "aborted") ok(""); else no(new Error(e.error === "not-allowed" ? "El navegador no deja usar el micrófono." : "No se pudo oír (" + e.error + ").")); }; r.onend = () => ok(f.trim()); r.start(); });
}
