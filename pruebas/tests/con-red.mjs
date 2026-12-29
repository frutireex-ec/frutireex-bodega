/* Las pruebas usan la red grande, que es la que usa la página apenas la baja. Con CHICA=1, la pequeña que viene dentro de la página (los primeros segundos, o sin internet la primera vez) */
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const G = path.join(path.dirname(fileURLToPath(import.meta.url)), "../red-grande.bin"), datos = process.env.CHICA !== "1" && fs.existsSync(G) ? new Uint8Array(fs.readFileSync(G)) : null;
export const conRed = I => { if (datos) I.ponerGrande(datos); return I; };
