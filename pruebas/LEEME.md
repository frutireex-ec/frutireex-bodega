# Rex · bodega, producción y locales (entorno de pruebas)

Versión nueva de Rex. No reemplaza a la página publicada (`index.html`, V8): vive en esta carpeta hasta que el dueño la apruebe.

## Qué hace
- **Voz en vivo** («Oye Rex» o el botón): un solo agente que conversa y registra con herramientas. Contesta en un segundo y medio.
- **WhatsApp exportado**: orquestador → microagentes → auditor. Transcribe las notas de voz, lee las fotos y deja una lista por aprobar.
- **Lo que hay en cada lugar, al momento**: una pestaña por lugar con todos sus productos (también los que nadie ha contado), en sus dos medidas, con el mínimo, lo que viene en camino y lo último que pasó. Lo que registra un equipo se ve en los otros en unos 5 segundos.
- **Mapa 3D** de los lugares, conectado al mismo inventario (viene de V8).
- **Constancia de cada entrega**: en cada envío queda quién lo envía y quién lo recibe, y en cada compra quién la entregó y quién la recibió. Si falta uno de los dos, Rex lo pregunta. La pestaña «Entregas» las junta todas.
- **«?» en la pestaña del lugar** cuando ahí falta algo: confirmar una llegada, mandar un pedido, un producto agotado o bajo su mínimo, un registro sin nombre, una entrega que llegó incompleta. Debajo del nombre del lugar dice qué es.
- **Recordatorios**: «Oye, no olvides: ya no hay leche en polvo». Al llegar a un lugar y luego cada hora, de 8 a 21 (se cambia en la pestaña Ajustes de la hoja: `recordatorio_minutos` y `recordatorio_horas`). «Ya lo sé» lo calla por ese día.
- **Novedades para todos**: si algo llega mal, incompleto o no se acepta, los otros lugares lo oyen y queda escrito.
- **Medidas**: la tabla de cuánto trae cada empaque de cada producto. Con ella «una funda de Oreo», «una caja» y «cinco kilos» van a la misma cuenta. Se aprende hablando («la caja de Oreo trae doce fundas»), en la pestaña «Medidas» de la página o en la de la hoja.
- **Bodega y contabilidad se ponen de acuerdo**: los dos agentes leen las mismas reglas (`agentes/acuerdo.md`) y comparan cada compra. En la Oficina se ve qué dice cada uno y qué falta.
- **Responsable en cada registro**: se pregunta siempre y nunca pasa de un registro al siguiente. Las consultas no lo piden.
- **Cada cambio con su autor**: corregir, completar o borrar un registro pregunta «¿Quién hace el cambio?», por voz y en la pantalla (botón «Corregir»). Queda quién, a qué hora y qué decía antes; lo borrado se ve tachado con quien lo borró. «¿Quién cambió eso?» lo contesta Rex.
- **Pedidos por persona**: «Marcela solicita 2 cajas de leche para el local». Se despachan con el nombre («listo, envíale eso a Marcela»), aunque ella haya pedido varias cosas, y pueden ir con una observación («van con la frutilla pequeña») que se le cuenta a quien los recibe.
- **Lo que viene en camino**: donde lo esperan, hablar de esos productos es preguntar si ya llegaron. Rex dice quién los mandó y a qué hora, y registra la recepción con su responsable.
- **Saludo por lugar**: al tocar un lugar en «Este equipo está en», Rex lo dice («Hola, me encuentro en Bodega») y avisa lo que falta atender. Se apaga en Ajustes.
- **Modo práctica** (`?practica`): un día de ejemplo para aprender; nada de lo que se hace ahí llega a la hoja.
- **Oficina** (solo en los equipos de los dueños): un orquestador reparte la pregunta entre tres agentes que se consultan entre sí. **Contabilidad** lee la hoja «Control Financiero» sin cambiarla, **bodega** lee el inventario y **página web** lee www.frutireex.com. También muestra lo que no cuadra entre los tres: algo pagado que no entró, una compra sin precio, más vasos gastados que vendidos, un precio distinto en la página.
- **Gastos y cierre de caja** por voz o en pantalla: «Pagué cinco dólares de taxi con la caja», «Vamos a cerrar la caja». La diferencia la calcula el código.
- **Fotos y PDF** de facturas, **conteos** por voz o en pantalla, y texto escrito.
- Todo queda en una hoja de Google privada, con fecha, hora y responsable.

## Carpetas
| Carpeta | Qué tiene |
| --- | --- |
| `agentes/` | Las habilidades: un archivo de texto por microagente. Se editan sin programar |
| `app/` | La página. `lenguaje.js` (números, medidas, productos), `motor.js` (inventario por eventos), `herramientas.js` (lo único que un agente puede hacer), `agentes.js` (orquestador, especialistas, auditor y segundo oído), `vivo.js` (Gemini Live), `frases.js` (las frases sueltas: saludos y avisos; las lee una vez y las guarda en el equipo), `lugares.js` (la página de cada lugar y la ficha de un producto), `mapa.js` y `mapa3d.js` (el mapa), `practica.js` (el día de ejemplo). La Oficina: `cuentas.js` (contabilidad), `web.js` (página web), `cruces.js` (lo que no cuadra), `oficina.js` (orquestador, agentes y auditor de cifras) y `oficina-vista.js` (la pantalla) |
| `servidor/` | `Bodega.gs`, el programa de la hoja de Google. Guarda la clave y reparte llaves de un solo uso |
| `tests/` | Pruebas de node, el programa de la hoja con una hoja de mentira, simulación del negocio y prueba de la página completa |

## Reglas
- La IA entiende y conversa; las cuentas las hace el código.
- Ninguna cantidad ni medida se guarda si no se dijo: el auditor compara lo que entendió el agente con lo que se transcribió.
- El nombre del responsable solo vale si se dijo en ese mismo pedido: `agentes.js` borra el que el agente repita por su cuenta y Rex lo pregunta. Un nombre que nadie ha usado se confirma una vez, y si se parece a alguien del equipo pregunta «¿Dijiste Marcela?».
- Los apodos van en la pestaña «Personas» de la hoja, separados con comas: «Rosita, Rosi». Ahí también se agrega o se quita gente.
- Un cambio sin autor no se guarda. Si el registro todavía no tenía responsable, una sola pregunta vale por los dos.
- «No, eran de durazno» solo corrige el registro donde estaba el producto equivocado; si no se llegó a guardar, se anota con el producto correcto.
- Lavar o picar fruta no crea fruta: sale de la que ya había, de otro lugar o de un proveedor, y si no consta se pregunta.
- En la Oficina, un número que no salió de una herramienta no se muestra: el auditor de cifras hace repetir la respuesta y, si insiste, contesta el código.
- A quien le pagan no es el responsable: «le pagué veinte a Luis» pregunta «¿Quién pagó?».
- La contabilidad solo se lee. El servidor la entrega únicamente a los equipos con enlace de dueño; un equipo del personal no recibe gastos ni cierres.
- Los registros no se borran: se anulan o se corrigen, y el inventario se vuelve a calcular. Por voz solo se anula lo de este lugar o lo de esta conversación, y únicamente si alguien lo pidió («borra», «quita», «me equivoqué»). Un «sí» sin pregunta antes no borra nada.
- La línea es bodega → producción → local. Lo que un local «despacha» a la bodega casi siempre es un pedido mal oído: si no dicen que lo devuelven o que lo mandan, se pregunta.
- Con qué se pagó y de quién vino solo se guardan si se dijeron. Un precio cuatro veces mayor o menor que el de la última compra se confirma.
- En una entrega, el mismo nombre en los dos lados se confirma una vez: casi siempre es que se oyó otra vez el que acaba de decir Rex.
- Después de cada turno, `vivo.js` revisa lo que hizo el modelo: si dijo «registrado» sin llamar a la herramienta, si leyó la llamada en voz alta, si dio una cantidad sin mirar el inventario o si no anotó un nombre claro, se le recuerda o lo hace el código.
- Si dijeron cuatro productos y se anotaron tres, Rex lo pregunta al terminar: «También oí granulado, y no lo anoté. ¿Cuánto era?».
- Si Google corta la conversación cuando falta un nombre o alguien está hablando, Rex vuelve a abrir solo y sigue donde iba. Si se corta otra vez en menos de 45 segundos, solo lo avisa en la pantalla.
- Aquí no van claves, enlaces de conexión ni nombres reales. `construir.mjs` se detiene si encuentra una clave.

## Probar y armar
```
cd pruebas
npm install esbuild qrcode-generator playwright
node tests/nucleo.test.mjs
node tests/oficina.test.mjs
node tests/hoja.test.mjs
node tests/negocio.sim.mjs 21 60000
node tests/dias.test.mjs 11 6000 6
node construir.mjs index.html
node tests/pagina.test.mjs index.html
```
`dias.test` es el entrenamiento: días simulados con órdenes variadas, dichas como habla el equipo (`tests/dias.mjs`), que tienen que quedar guardadas sin un error. Los tres números son la semilla del azar, cuántas frases y cuántas fallas mostrar. Lo que falla se arregla en el código y se deja como prueba en `nucleo.test`.

## Empezar de cero o cambiar el enlace
En el editor de Apps Script: `bodegaVaciar` borra los registros (deja lugares, personas, productos y ajustes) y `bodegaCambiarEnlace` anula los enlaces anteriores y crea uno nuevo en la pestaña «Conexión».

## La hoja
`bodegaOrdenar` (en el mismo editor) le pone a la hoja el formato de «Control Financiero»: título, explicación y encabezados en las cuatro primeras filas, naranja lo que se escribe a mano y gris lo que llena Rex, y una pestaña INICIO con el resumen. Se puede repetir sin perder datos. Pestañas: Movimientos, Entregas, Novedades, Uso diario, Inventario, Gastos, Cierres, Productos, Medidas, Personas, Lugares y Ajustes.

## Enlaces: personal y dueños
En el editor de Apps Script, `bodegaEnlaceDuenos` crea el enlace de los dueños y lo deja en la pestaña «Conexión» de la hoja privada. Ese enlace abre la Oficina con ventas, gastos y caja: no se comparte con el personal.

## Con qué piensa cada agente
Todos trabajan con Gemini, que es gratis hasta su cupo diario. En la pestaña «Ajustes» de la hoja se puede cambiar cada uno con `modelo_orquestador`, `modelo_contabilidad`, `modelo_bodega` y `modelo_pagina`: `gratis`, `haiku`, `sonnet`, `opus` o el nombre exacto del modelo. Los de Claude necesitan la propiedad `ANTHROPIC_KEY` en el proyecto de Apps Script (la pone el dueño) y se detienen al llegar a `tope_claude_mes`, en dólares. Si no hay clave, saldo o respuesta, contesta Gemini.
La voz en vivo siempre es Gemini Live: Claude no tiene voz en tiempo real.
