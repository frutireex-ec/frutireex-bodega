/* Rex · dibujos de cada producto. Usa los de la versión 8 (codigo/src/iconos.js) y suma los productos que se agregaron después, en el mismo trazo. */
import "../../codigo/src/iconos.js";
const R = typeof window !== "undefined" ? window : globalThis, V8 = R.FRX_ICONOS, I = V8.ICONOS, L = ' stroke="#3A2A22" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
const botella = (cuerpo, tapa, etiqueta, txt) => `<path d="M20 8h8v6l3.5 5v20a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V19l3.5-5z" fill="${cuerpo}"${L}/><rect x="19.4" y="5.5" width="9.2" height="4.4" rx="1.4" fill="${tapa}"${L}/><rect x="16.6" y="23" width="14.8" height="10" fill="${etiqueta}"${L}/>${txt || ""}<path d="M19.4 20v18" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>`;
const frasco = (dentro, tapa) => `<rect x="14" y="7" width="20" height="6.4" rx="2" fill="${tapa}"${L}/><path d="M13 13.4h22V38a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4z" fill="${dentro}"${L}/><rect x="16.4" y="21" width="15.2" height="11" rx="2" fill="#FFF8EC"${L}/>`;
Object.assign(I, {
  mango: `<path d="M31 9c8 3 11 13 6 22-5 8-16 12-23 8-6-4-5-13 1-19 5-5 9-8 16-11z" fill="#F7A823"${L}/><path d="M37 17c3 7 0 16-8 20" fill="none" stroke="#E4572E" stroke-width="3" stroke-linecap="round" opacity=".6"/><path d="M31 9c1-3 4-5 8-4-1 4-4 6-8 4z" fill="#5DAE5B"${L}/><path d="M17 26c2-4 5-7 9-9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>`,
  dulce_mora: frasco("#6B2A5F", "#3D1537") + `<circle cx="21" cy="27" r="2.1" fill="#6B2A5F"/><circle cx="25" cy="25.4" r="2.1" fill="#6B2A5F"/><circle cx="26.6" cy="28.6" r="2.1" fill="#6B2A5F"/><circle cx="22.6" cy="29.6" r="2.1" fill="#6B2A5F"/>`,
  queso: `<path d="M6 27 32 10c6 2 9 7 10 13v15H6z" fill="#FFD24A"${L}/><path d="M6 27h36" fill="none"${L}/><circle cx="16" cy="33" r="2.8" fill="#E9A91C"/><circle cx="28" cy="32" r="2.1" fill="#E9A91C"/><circle cx="35" cy="35" r="1.8" fill="#E9A91C"/><circle cx="29" cy="20.5" r="2.2" fill="#E9A91C"/>`,
  chamoy_dulce: botella("#C4304A", "#CEE85D", "#FFF3D6", `<path d="M20.5 28c1.4-2.4 5.6-2.4 7 0-1.4 2.4-5.6 2.4-7 0z" fill="#FFA4D6"${L}/>`),
  chamoy_salado: botella("#8E1B26", "#F2A541", "#FFF3D6", `<path d="M21 30.500l3-5 3 5z" fill="#EFEFEF"${L}/>`),
  agua: botella("#D6EEFA", "#2F8FD0", "#2F8FD0", `<path d="M24 24.600c2 2.5 2.7 3.7 2.7 4.700a2.7 2.7 0 0 1-5.4 0c0-1 .7-2.2 2.7-4.700z" fill="#fff"/>`),
  guitig: botella("#BFE7D6", "#0B7A4B", "#0B7A4B", `<circle cx="21" cy="29.4" r="1.3" fill="#fff"/><circle cx="24.4" cy="26.6" r="1.5" fill="#fff"/><circle cx="27" cy="30" r="1.2" fill="#fff"/><circle cx="22" cy="37" r="1.1" fill="#fff"/><circle cx="26.5" cy="36" r="1.3" fill="#fff"/>`),
  tenedor_armado: `<rect x="11" y="6" width="19" height="36" rx="3" fill="#F2F9FC"${L}/><path d="M17 12v7a3.5 3.5 0 0 0 7 0v-7M20.5 12v26" fill="none" stroke="#B98A4E" stroke-width="2.2" stroke-linecap="round"/><path d="M30 13h7v26a3 3 0 0 1-3 3h-7a3 3 0 0 0 3-3z" fill="#FFDCEE"${L}/><path d="M14 9v28" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`
});
export const icono = (id, clase) => V8.icono(id, clase);
export const ICONOS = I;
export default V8;
