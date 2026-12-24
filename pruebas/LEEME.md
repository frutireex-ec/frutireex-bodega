# Rex · bodega, producción y locales (entorno de pruebas)

Versión nueva de Rex. No reemplaza a la página publicada (`index.html`, V8): vive en esta carpeta hasta que el dueño la apruebe.

## Qué hace
- **Voz en vivo** («Oye Rex» o el botón): un solo agente que conversa y registra con herramientas. Contesta en un segundo y medio.
- **WhatsApp exportado**: orquestador → microagentes → auditor. Transcribe las notas de voz, lee las fotos y deja una lista por aprobar.
- **Lo que hay en cada lugar, al momento**: una pestaña por lugar con todos sus productos (también los que nadie ha contado), en sus dos medidas, con el mínimo, lo que viene en camino y lo último que pasó. Lo que registra un equipo se ve en los otros en unos 5 segundos.
- **Mapa 3D** de los lugares, conectado al mismo inventario (viene de V8).
- **Responsable en cada registro**: se pregunta siempre y nunca pasa de un registro al siguiente. Las consultas no lo piden.
- **Modo práctica** (`?practica`): un día de ejemplo para aprender; nada de lo que se hace ahí llega a la hoja.
- **Fotos y PDF** de facturas, **conteos** por voz o en pantalla, y texto escrito.
- Todo queda en una hoja de Google privada, con fecha, hora y responsable.

## Carpetas
| Carpeta | Qué tiene |
| --- | --- |
| `agentes/` | Las habilidades: un archivo de texto por microagente. Se editan sin programar |
| `app/` | La página. `lenguaje.js` (números, medidas, productos), `motor.js` (inventario por eventos), `herramientas.js` (lo único que un agente puede hacer), `agentes.js` (orquestador, especialistas, auditor y segundo oído), `vivo.js` (Gemini Live), `lugares.js` (la página de cada lugar y la ficha de un producto), `mapa.js` y `mapa3d.js` (el mapa), `practica.js` (el día de ejemplo) |
| `servidor/` | `Bodega.gs`, el programa de la hoja de Google. Guarda la clave y reparte llaves de un solo uso |
| `tests/` | Pruebas de node, simulación del negocio y prueba de la página completa |

## Reglas
- La IA entiende y conversa; las cuentas las hace el código.
- Ninguna cantidad ni medida se guarda si no se dijo: el auditor compara lo que entendió el agente con lo que se transcribió.
- El nombre del responsable solo vale si se dijo en ese mismo pedido: `agentes.js` borra el que el agente repita por su cuenta y Rex lo pregunta. Un nombre que nadie ha usado se confirma una vez.
- Lavar o picar fruta no crea fruta: sale de la que ya había, de otro lugar o de un proveedor, y si no consta se pregunta.
- Los registros no se borran: se anulan o se corrigen, y el inventario se vuelve a calcular.
- Aquí no van claves, enlaces de conexión ni nombres reales. `construir.mjs` se detiene si encuentra una clave.

## Probar y armar
```
cd pruebas
npm install esbuild qrcode-generator playwright
node tests/nucleo.test.mjs
node tests/negocio.sim.mjs 21 60000
node construir.mjs index.html
node tests/pagina.test.mjs index.html
```

## Empezar de cero o cambiar el enlace
En el editor de Apps Script: `bodegaVaciar` borra los registros (deja lugares, personas, productos y ajustes) y `bodegaCambiarEnlace` anula los enlaces anteriores y crea uno nuevo en la pestaña «Conexión».
