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
- **Rex contabilidad** (solo en los equipos de los dueños): un contador con el que se conversa. Anota gastos, deudas, pagos, ingresos, dinero que pasa de un lugar a otro, y abre y cierra la caja; contesta cualquier pregunta con los datos; hace los informes con los formatos del Control Financiero y los baja en Excel. Lo claro lo resuelve en el acto, sin IA; lo demás lo entiende Gemini. Arriba a la izquierda se elige con cuál Rex se habla.
- **Como con un contador de verdad**: «son 150, di 50 de anticipo» es una sola compra con lo que falta por pagar; «el resto por transferencia» lo calcula la caja; «doña Rosa nos quedó debiendo 20» va a lo que les deben, no a las deudas; «ponle treinta más a lo de la frutilla» suma; «cada vez que te diga la azul…» queda como otro nombre; «recuérdame pagar la luz el lunes» se avisa ese día y se cierra solo al anotarlo. Si a media pregunta le cuentan otra cosa, atiende la nueva y vuelve a la de antes.
- **Recados entre los dos Rex**: lo que el equipo cuenta de dinero («pagué el taxi», «cerramos la caja») queda como recado y no cuenta hasta que un dueño lo aprueba. Al revés, cuando los dueños pagan un producto, la bodega oye «Contabilidad pregunta si ya entraron 5 baldes de frutilla», sin saber cuánto costó, y al anotar la entrada el recado se cierra.
- **Reportes**: se sube el de ventas del sistema, el de facturas, el estado de cuenta o una lista de gastos (Excel o CSV). Rex lo reconoce por sus columnas, dice qué trae, avisa si no cuadra o si ya estaba, y solo entonces lo carga. Con el estado de cuenta compara lo que salió del banco con lo anotado.
- **Memoria para siempre**: «recuerda que el arriendo se paga el 5», «¿qué sabes de Don Manuel?», «olvida eso». Además saca costumbres de lo ya anotado: con qué se paga cada cosa, cuánto cuesta, qué día. No guarda claves ni números de cuenta.
- **Manejo de páginas**: con la extensión de `extension/`, Rex abre las páginas que los dueños permitan, encuentra el camino y baja reportes. Lo aprende la primera vez, o se le enseña haciéndolo una vez, y después lo repite sin IA con la fecha que le pidan.
- **Cerebro**: la red neuronal propia de Rex en 3D, con los agentes, sus conexiones y sus recuerdos. Se le escribe una frase y se ve qué se enciende; si se equivoca, se le enseña ahí mismo y se ve cuántas conexiones cambiaron. Desde el 29 de diciembre también aprende con el uso: cada pedido que se resuelve bien, y que nadie corrige, le queda aprendido. Abajo se ve lo último que aprendió.
- **Oficina** (solo en los equipos de los dueños): se ve en 3D, con un cuarto por agente y el jefe en el centro. Se enciende el que está trabajando, y tocarlo muestra qué hace y qué hizo hoy. **Contabilidad** lee la hoja «Control Financiero» sin cambiarla, **bodega** lee el inventario y **página web** lee www.frutireex.com. También muestra lo que no cuadra entre los tres: algo pagado que no entró, una compra sin precio, más vasos gastados que vendidos, un precio distinto en la página.
- **Analista**: explica, predice, compara y recomienda con los datos. «¿Por qué bajaron las ventas?», «¿cuánto vamos a vender el domingo?», «¿para cuándo se acaba la crema?», «¿qué compro para la semana?», «solo tengo 200, ¿qué compro primero?», «me subieron el arriendo a 420», «¿y si subo el Reex Big a 4?», «¿puedo contratar a alguien?», «¿abro los lunes?», «¿qué harías tú?». Dice de dónde sale cada cifra, corrige la pregunta cuando parte de algo que no pasó, y sigue la conversación («¿y el domingo?», «¿y si le pago 450?»). Los feriados (en el día en que de verdad se descansa, según la ley) y la lluvia solo pesan si las ventas pasadas lo demuestran. Si las últimas semanas tienen muchos menos gastos que lo normal, dice que faltan por anotar y no da por buena esa ganancia.
- **Pensar a fondo**: para lo que no tiene una cuenta exacta («¿qué opinas de abrir otro local en Cayambe?», «¿conviene vender por delivery?», «no sé si pedir un préstamo»). El código junta los hechos del negocio, la IA prueba números con herramientas que solo miran y calculan (`app/pensar.js`) y el código revisa que cada cifra de la respuesta salga de ahí: si inventó una, se la devuelve; si insiste, esa frase no se dice. Contesta en unos quince segundos, con su posición, la cifra que más pesa, el riesgo y un solo paso. Se puede seguir («pero ya tengo el local», «¿y si pago 700?»). Si depende de una ciudad o de un producto, mira Wikipedia y Wikidata, que son gratis y no piden clave. Se le enseña en `agentes/consejero.md`. Hablando, la respuesta espera a que nadie esté conversando; si la cortan apenas empieza, la dice otra vez («Te decía…»), y si la conversación ya se cerró, la dice la página.
- **Las cuentas para decidir** las hace el código al instante: otro local con su arriendo y sus sueldos, un 2x1 o un descuento, la comisión de una aplicación, una compra de una sola vez, un préstamo con su cuota, contratar, cambiar un precio.
- **Encargos**: un pedido de varias partes («revisa cómo vamos, dime qué hay que comprar y recuérdame pagar la luz el lunes») lo reparte el jefe entre los agentes; cada paso dice quién lo hizo. Lo que cambia algo espera un «sí».
- **Rondas**: mientras la página esté abierta, los agentes revisan solos lo que vence, lo que se acaba, lo que no cuadra y lo raro, y lo dejan en la Oficina. No llaman a la IA para eso.
- **Avisos con hora** (`app/reloj.js` y `app/recordar.js`), en los dos Rex: «avísame en veinte minutos que saque la crema», «recuérdame a las cinco llamar al banco», «ponme una alarma a las tres», «¿cuánto falta?», «cinco minutos más». La hora la lee el código, suena en el equipo que la pidió aunque no haya internet, se repite tres veces y se apaga con «Listo». En contabilidad, lo que es para una hora del día queda también en la memoria y suena en los otros equipos de los dueños; «ya llamé al contador» lo tacha. Suena mientras la página esté abierta; si estaba cerrada, lo dice al abrirse.
- **De dónde viene cada cosa**: en la pestaña de cada lugar, lo que hay que aceptar va aparte y con su letrero «Bodega ▸ Producción», con el color de cada lugar; igual lo que hay que enviar y lo que falta que acepten. En «Hoy», cada tarjeta dice «Viene de la bodega» o «Para producción».
- **Entiende lo mal dicho** (`app/limpiar.js`): antes de entender la frase le quita el saludo, el «eh», lo que se repitió y el «¿ya?», y arregla la palabra que solo puede ser una («trasferensia», «paqeutes», «2 valdes»), sin tocar cifras ni nombres. «Pagué ocho, no, seis de focos» es seis. «Luz 45 agua 12 internet 30», sin comas, son tres gastos. «Trece de almuerzo en efectivo y cuarenta de contador por transferencia» va cada uno con lo suyo. Si no se sabe («pagué 10 no 9»), pregunta.
- **Varias cosas en una frase** (`app/dos.js`): «¿cuánto vendimos y cuánto gastamos ayer?», «¿cuánto se fue en fruta, en gas y en taxi?», «ayer y anteayer», «¿cuántas Medium y cuántas Big?»: las contesta todas, con el total cuando se puede sumar. «Anota 5 de taxi con la caja y dime cuánto queda» primero anota y después contesta; si falta un dato lo pregunta, y la otra pregunta espera.
- **Corregir algo de hace rato, por su nombre** (`app/derato.js`): «lo del taxi eran seis», «el flete fue por transferencia», «a Ana le di 22, no 20». Si hay dos parecidos pregunta cuál y los nombra en orden. En la bodega igual: «lo de la frutilla que mandé eran tres».
- **Preguntar por un solo registro** (`app/ultimavez.js`): «¿ya pagamos la luz?», «¿con qué se pagó el arriendo?», «¿a quién le compramos los vasos?», «¿cuándo le pagamos a Don Manuel?», «¿quién hizo el cierre?». «¿Ya pagamos los sueldos?» dice cada cuánto se paga, cuándo toca y si hoy solo se pagó una parte.
- **Seguir la conversación con un «¿por qué?»**: después de «¿cómo nos fue ayer?», «¿diciembre va mejor que noviembre?», «¿cuadró la caja?» o «¿cómo son los martes?», explica eso mismo: ese día, esa comparación, qué días no cuadró y qué se anotó, o si vienen menos personas o gastan menos. Si lo que está abierto es una pregunta de Rex («¿Lo anoto así?»), «¿por qué?» contesta por qué pregunta.
- **Por voz, lo mismo que por escrito** (`comoEscrito` y `loQueFalto` en `app/contador.js`): el modelo de voz oye bien, pero a veces elige mal qué mirar. Si la pregunta se entiende aquí con seguridad, se contesta lo mismo que por escrito; si preguntaron dos cosas y consultó una, la otra se agrega.
- **Metas** al mes, al día, a la semana o para unos días («la meta es 500 al día», «los domingos, 1.000»): cuántas veces se llegó, cuánto falta y qué se espera.
- **Dicho al revés** (`alDerecho` en `app/entender.js`): «el plomero nos cobró 40 por arreglar la llave», «el banco nos cobró 5», «le di 25 al electricista para que cambie el foco».
- **Compras y precios al instante, sin IA**: «¿cuánto gastamos en compras?» no mete sueldos ni arriendo; «¿cuántos baldes de frutilla compramos este mes?» contesta en baldes; «¿hay que pedir leche?» contesta de la leche; «¿cuánto cuesta la Reex Big?» y «¿a cuánto vendemos el agua?» salen del catálogo de ventas.
- **Dictado sin comas**: «anota taxi 5 globos 3 con la caja» son dos gastos. Si queda la duda (¿cinco dólares o cinco globos?), lee cómo quedaría y espera el «sí».
- **No pierde lo que quedó a medias**: si Rex pregunta «¿con qué se pagó?» o «¿quién lo envía?» y la persona sale con otra duda, se la contesta y vuelve a preguntar, hasta dos veces. Igual con lo que esperaba un «sí» y con el cierre de caja: si a mitad del cierre se acuerdan de un gasto, lo anota, lo suma y sigue.
- **Gastos y cierre de caja** por voz o en pantalla: «Pagué cinco dólares de taxi con la caja», «Vamos a cerrar la caja». La diferencia la calcula el código.
- **Fotos y PDF** de facturas, **conteos** por voz o en pantalla, y texto escrito.
- Todo queda en una hoja de Google privada, con fecha, hora y responsable.

## Carpetas
| Carpeta | Qué tiene |
| --- | --- |
| `agentes/` | Las habilidades: un archivo de texto por microagente. Se editan sin programar |
| `app/` | La página. `lenguaje.js` (números, medidas, productos), `limpiar.js` (la frase en limpio), `cortesia.js` («¿me ayudas anotando…?» es una orden), `palabras.js` (las palabras que conoce; lo escribe `palabras.mjs`), `motor.js` (inventario por eventos), `herramientas.js` (lo único que un agente puede hacer), `agentes.js` (orquestador, especialistas, auditor y segundo oído), `solo.js` (la bodega sin Google: la red propia y el código), `vivo.js` (Gemini Live), `frases.js` (las frases sueltas: saludos y avisos; las lee una vez y las guarda en el equipo), `lugares.js` (la página de cada lugar y la ficha de un producto), `mapa.js` y `mapa3d.js` (el mapa), `practica.js` (el día de ejemplo). La Oficina: `cuentas.js` (contabilidad), `web.js` (página web), `cruces.js` (lo que no cuadra), `oficina.js` (orquestador, agentes y auditor de cifras), `oficina-ui.js` y `oficina-vista.js` (la pantalla), `oficina3d.js` (los cuartos en 3D), `actividad.js` (qué hace cada agente), `rondas.js` (lo que revisan solos) y `encargos.js` (repartir un pedido de varias partes). El analista: `analista.js` y `analista-mas.js` (las cuentas de explicar, predecir, comparar y recomendar) y `clima.js` (el pronóstico, sin clave). Rex contabilidad: `contador.js` (el agente y sus herramientas), `entender.js` (cifras, fechas, cuentas y personas en una frase), `enredos.js` (vuelto, rebajas, más IVA, cuotas, mitad y mitad), `recordar.js` (pedir un recordatorio), `dos.js` (dos preguntas en una), `derato.js` (corregir algo de hace rato), `ultimavez.js` (preguntar por un registro), `memoria.js` (recuerdos y costumbres), `informes.js`, `reportes.js`, `hojacalculo.js` (lee y escribe Excel sin librerías) y `conta-ui.js` (la pantalla). El cerebro: `red.js` (la red), `cerebro-datos.js` (la red pequeña, dentro de la página) y `../red-grande.bin` (la grande, que la página trae aparte apenas abre): las dos las escribe `entrenar.mjs`; `aprendiz.js` (aprender con el uso), `cerebro-ui.js` y `cerebro3d.js`. `paginas.js` habla con la extensión |
| `extension/` | La extensión de Chrome y Edge para manejar páginas. Va dentro de la página: se baja en Contabilidad, «Páginas» |
| `entreno/` | El entrenamiento: `gramatica*.mjs` (cómo habla la gente), `frases-gemini*.mjs` (las que escribió Gemini para practicar), `examen-gemini-c.txt` (355 que nunca se usan para practicar ni se miran: con esas se mide), `nuevas-gemini.txt` (609 que tampoco practica; sirven para probar cuánto aprende de una sola vez), `entrenar.mjs`, `lotes.mjs` y `red.c` (la red; hace falta gcc), `aprender.mjs` (cuánto aprende con una sola frase), `examen.mjs` (frases escritas a mano que nunca se usan para entrenar), `cuentas-dias.mjs` (días de los dueños), `habla.mjs` (cómo llega de verdad una frase: sin tildes, con cifras, titubeando, mal escrita, como en WhatsApp), `palabras.mjs` (la lista de palabras para corregir) y `noventa.mjs` (frases por todo el programa, en tres filas: contabilidad, bodega y analista) |
| `servidor/` | `Bodega.gs`, el programa de la hoja de Google. Guarda la clave y reparte llaves de un solo uso |
| `tests/` | Pruebas de node, el programa de la hoja con una hoja de mentira, simulación del negocio y prueba de la página completa |

## Reglas
- La IA entiende y conversa; las cuentas las hace el código, también las sueltas («¿cuánto es el 15 % de 380?»): `consultar` con `que=calcular`.
- Lo que el modelo manda se compara con lo que se oyó (`guardia` en `contador.js`): dólares puestos como cantidad, una cuenta de banco que nadie nombró, un proveedor o una fecha que nadie dijo. Pedir una transferencia no es contar que se hizo: ni se hace ni se anota.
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
- Quiénes usan Rex contabilidad se escribe en la pestaña «Ajustes» de la hoja, en `contabilidad_personas`: «Ana, Luis (Lucho)». Los registros de dinero, los recuerdos de contabilidad y los reportes no se mandan a los equipos del personal.
- Desde cuántos dólares pregunta antes de guardar: `confirmar_desde` (100). Lo más pequeño, si está claro, lo anota y lo dice; lo raro, lo repetido y lo que parece una deuda vieja lo pregunta siempre.
- Rex no paga, no transfiere, no borra en ninguna página, no escribe claves y no entra a los bancos. Eso lo impide la extensión (`mano.js` y `fondo.js`), no la IA. Antes de guardar o enviar algo en una página, pregunta.
- «Cinco cincuenta» llega escrito «550» o «5:50». Si es algo que cuesta poco, o si el modelo oyó 5,50, son cinco con cincuenta; «550 dólares» sigue siendo 550, y «a las 8:30» sigue siendo una hora (`sinPunto` en `contador.js`, `trozos` en `entender.js`).
- A veces el modelo hace dos veces la misma llamada por una sola frase: `vivo.js` la hace una vez. Solo cuentan dos si la cifra se dijo dos veces. Y si por una frase con dos preguntas llama en dos mensajes seguidos, espera 60 ms y le contesta las dos juntas: con la primera sola empezaba a hablar y de la otra decía que no había datos.
- El «no» de «no se cobró una malcriada» es parte de la explicación del cierre, no una muletilla.
- Lo que se acaba de decir manda sobre las frases anteriores, y lo que quedó a medias de otra cosa no presta ni su fecha ni su forma de pago (`suHilo`).
- «Vendimos 320: 180 en efectivo y 140 en transferencias» es cómo pagaron los clientes; lo que hay en la caja, con el fondo, se pregunta. Si no cuadra y dicen por qué, la explicación queda en el cierre.
- Preguntar no anota nada. Una frase del analista que además cuenta algo («gasté 20, ¿cómo vamos?») se anota y se contesta por separado.
- Un pronóstico dice siempre entre cuánto y cuánto. Con menos de una semana de ventas no predice, y con menos de dos avisa que son pocos datos.
- Si se agrega una clase a `PIDE` en `red.js`, hay que volver a entrenar en el acto: cambia el orden de las salidas y sin eso la red contesta cualquier cosa.
- La red propia nunca decide sola lo dudoso: por debajo de su seguridad mínima la frase pasa a Gemini. Lo que se le enseña una vez lo recuerda desde esa vez (guarda la frase como ejemplo y mueve muy poco sus conexiones, para no olvidar lo de siempre).
- El aprendiz (`aprendiz.js`) solo aprende de un pedido si el código, con esa clase, haría exactamente lo que se hizo; espera a que nadie lo corrija, y si el registro se anula, no lo aprende. Las frases de dinero se guardan solo para los dueños.
- Cuando una regla escrita a mano y la red no están de acuerdo en una pregunta, gana la red si está muy segura (0,97), salvo en los pares de `MANDALAREGLA` y en `FIRMES` (`contador.js`), donde se midió que acierta la regla. Lo que anota dinero sigue pasando por las reglas.
- Sin internet, o si Google no contesta, la bodega sigue con la red propia (`solo.js`): lo que no entiende completo no lo anota y pide que lo repitan.
- La red de Gemini es de Google: no se puede ver ni entrenar desde aquí.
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
node tests/contador.test.mjs
node tests/reportes.test.mjs
node tests/cuentas.test.mjs 1 6000 6
node tests/analista.test.mjs
node tests/encargos.test.mjs
node tests/preguntas.test.mjs 31 1500 10
node tests/recordatorios.test.mjs 1 1500
node tests/reloj.test.mjs 1 6000
node tests/limpiar.test.mjs 1
node entreno/palabras.mjs español.txt               # solo si cambian las frases o los productos; de dónde sale la lista, en el archivo
node tests/aprendiz.test.mjs
node tests/solo.test.mjs 1 3000 10                  # la bodega sin Google
node entreno/entrenar.mjs 2000000 1                 # las dos redes; un par de minutos
node entreno/examinar.mjs                           # con las 355 frases que nunca practicó
node entreno/aprender.mjs                           # enseñarle una frase una sola vez, y qué pasa con el examen
node entreno/noventa.mjs 1000000 30000              # el millón: cerca de una hora
node construir.mjs index.html
node tests/pagina.test.mjs index.html
node tests/conta-pagina.test.mjs index.html
node tests/oficina-pagina.test.mjs index.html
node tests/extension.test.mjs index.html
node construir.mjs --cerebro /tmp/cerebro.html      # solo el cerebro, con datos inventados, para mostrarlo
node tests/cerebro.test.mjs /tmp/cerebro.html
```
Las pruebas usan la red grande, que es la de la página; con `CHICA=1`, la pequeña. `dias.test` es el entrenamiento: días simulados con órdenes variadas, dichas como habla el equipo (`tests/dias.mjs`), que tienen que quedar guardadas sin un error. Los tres números son la semilla del azar, cuántas frases y cuántas fallas mostrar. La mitad de las frases llega «sucia», como llegan de verdad (`entreno/habla.mjs`; con `LIMPIO=1` van limpias): si una de esas no se entiende, la vería la IA y no es una falla; anotar otra cosa sí. Lo que falla se arregla en el código y se deja como prueba en `nucleo.test`. `preguntas.test` hace lo mismo con los dueños: preguntan todo el día en un negocio de ejemplo, con preguntas que siguen a otras, y ninguna puede dejar un registro.

## Empezar de cero o cambiar el enlace
En el editor de Apps Script: `bodegaVaciar` borra los registros (deja lugares, personas, productos y ajustes) y `bodegaCambiarEnlace` anula los enlaces anteriores y crea uno nuevo en la pestaña «Conexión».

## La hoja
`bodegaOrdenar` (en el mismo editor) le pone a la hoja el formato de «Control Financiero»: título, explicación y encabezados en las cuatro primeras filas, naranja lo que se escribe a mano y gris lo que llena Rex, y una pestaña INICIO con el resumen. Se puede repetir sin perder datos. Pestañas: Movimientos, Entregas, Novedades, Uso diario, Inventario, Gastos, Cierres, Dinero, Ventas, Memoria, Productos, Medidas, Personas, Lugares y Ajustes.

## Enlaces: personal y dueños
En el editor de Apps Script, `bodegaEnlaceDuenos` crea el enlace de los dueños y lo deja en la pestaña «Conexión» de la hoja privada. Ese enlace abre la Oficina con ventas, gastos y caja: no se comparte con el personal.

## Con qué piensa cada agente
Todos trabajan con Gemini, que es gratis hasta su cupo diario. En la pestaña «Ajustes» de la hoja se puede cambiar cada uno con `modelo_orquestador`, `modelo_contabilidad`, `modelo_bodega` y `modelo_pagina`: `gratis`, `haiku`, `sonnet`, `opus` o el nombre exacto del modelo. Los de Claude necesitan la propiedad `ANTHROPIC_KEY` en el proyecto de Apps Script (la pone el dueño) y se detienen al llegar a `tope_claude_mes`, en dólares. Si no hay clave, saldo o respuesta, contesta Gemini.
La voz en vivo siempre es Gemini Live: Claude no tiene voz en tiempo real.
