/* Arma la página en un solo archivo: node construir.mjs [salida.html]
   Con --cerebro arma solo el cerebro, con datos inventados, para mirarlo en cualquier equipo: node construir.mjs --cerebro salida.html */
import { build } from "esbuild"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const arg = process.argv.slice(2), solo = arg.includes("--cerebro"), dada = arg.find(x => !x.startsWith("--")); if (solo && !dada) throw new Error("Falta decir en qué archivo: node construir.mjs --cerebro salida.html");
const aqui = path.dirname(fileURLToPath(import.meta.url)), sal = dada || path.join(aqui, "index.html"), A = path.join(aqui, "../codigo/assets/");
const version = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 16).replace("T", " ");
/* la extensión que maneja páginas va adentro, para bajarla desde la misma página */
const dirE = path.join(aqui, "extension"), extension = Object.fromEntries(fs.readdirSync(dirE).sort().map(n => [n, fs.readFileSync(path.join(dirE, n), n.endsWith(".png") ? "base64" : "utf8")]));
const r = await build({ entryPoints: [path.join(aqui, solo ? "app/ver-cerebro.js" : "app/main.js")], bundle: true, write: false, format: "iife", target: ["chrome110", "safari16", "firefox115"], minify: true, charset: "utf8", legalComments: "none", loader: { ".md": "text", ".webp": "dataurl" }, define: { __VERSION__: JSON.stringify(version), __EXTENSION__: JSON.stringify(extension) }, nodePaths: [process.env.NODE_PATH || ""].filter(Boolean) });
const f64 = f => fs.readFileSync(A + f).toString("base64"), js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const fuentes = `@font-face{font-family:"Outfit";src:url(data:font/woff2;base64,${f64("outfit.woff2")}) format("woff2");font-weight:100 900;font-display:swap}@font-face{font-family:"Zilla Rounded";src:url(data:font/woff2;base64,${f64("zilla-round.woff2")}) format("woff2");font-display:swap}`;
const css = fs.readFileSync(path.join(aqui, "estilo/rex.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n+/g, "\n");
/* Three.js (MIT) va dormida: el navegador no la lee hasta que se abre el mapa 3D */
const tres = fs.readFileSync(A + "vendor/three-0.149.0.min.js", "utf8").replace(/<\/script/gi, "<\\/script");
const icono = "data:image/webp;base64," + f64("reex-cara.webp");
const html = `<!DOCTYPE html>\n<html lang="es-EC"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#044E33"><title>${solo ? "El cerebro de Rex" : "Rex · Fruti Reex (pruebas)"}</title>${solo ? `<meta name="claude:search" content="Un cerebro en 3D que se puede girar, con los agentes de un asistente de voz de heladería, sus conexiones y su red neuronal. Se le escribe una frase en español para ver qué neuronas se encienden y qué agente la atiende, y se mira cómo fue aprendiendo. Fondo verde oscuro con nombres de colores. Los datos son inventados.">` : ""}<link rel="icon" href="${icono}"><style>${fuentes}\n${css}</style><script type="text/plain" id="tres">${tres}</script>${solo && fs.existsSync(path.join(aqui, "red-grande.bin")) ? `<script type="text/plain" id="redg">${fs.readFileSync(path.join(aqui, "red-grande.bin")).toString("base64")}</script>` : ""}</head><body><script>\n${js}\n</script></body></html>\n`;
/* El repositorio es público: nada de claves ni nombres reales. */
if (/AIza[0-9A-Za-z_-]{20,}|sk-ant-|auth_tokens\/[A-Za-z0-9]/.test(html)) throw new Error("¡Hay una clave en la página!");
fs.writeFileSync(sal, html); console.log(sal, (html.length / 1024).toFixed(0) + " KB", version);
