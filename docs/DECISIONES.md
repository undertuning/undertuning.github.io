# Decisiones

## Reglas que no se rompen

- **Cero pay-to-win.** `src/car/physics.ts`, `damage.ts`, `bot.ts` y `traffic.ts` no importan nada de `src/tuning`. Una prueba corre la misma carrera con dos tunings distintos y exige el mismo tiempo y la misma posición final. Otra rechaza campos desconocidos en el catálogo.
- **Reparación siempre gratis.** Cada carrera empieza con el coche sano. No existe pieza ni pack de resistencia.
- **La tienda es vitrina.** "Activar demo" marca el pack en ese teléfono. No hay cobro ni pasarela.
- **Los bots dicen BOT** en rankings, resultados y meet.

## Cómo se logró el estilo

| Referencia | Técnica |
|---|---|
| Facetas | `flatShading`, vértices movidos unos milímetros y variación de tono por cara |
| Neón que tiñe muros | La luz se calcula una vez y se guarda en el color de cada vértice. En carrera el escenario no usa luces en tiempo real |
| Charcos con reflejo | Bajo el piso hay una copia espejada de las fachadas; el asfalto es translúcido donde hay agua. No cuesta otra pasada de render |
| Mar | Una malla que sigue a la cámara, con olas en el vértice y color por triángulo |
| Humo y chispas | Icosaedros y barras instanciados |
| Puente | Seis módulos de 96 m repetidos; la tarjeta gráfica los curva sobre el camino. Durante la carrera no se construye nada |
| Neón inferior, faros y sombras | Calcomanías sobre el piso |
| Fibra de carbono, vinilos y rayones | Calculados en el shader del coche. Todo el coche usa un material |

## Lo que se aproximó respecto a las referencias

- **Sombras.** Son calcomanías alargadas, no sombras proyectadas. No siguen el relieve.
- **Resplandor del neón.** Son halos dibujados, sin bloom de pantalla completa.
- **Reflejos.** En la ciudad se reflejan las fachadas y letreros, no los coches ni los botes de basura. En el garaje sí se refleja el coche.
- **Humo.** Bocanadas facetadas sólidas. La neblina suave que las rodea en las referencias 02 y 03 no está.
- **Carrocerías.** Dos coupés por piezas y ocho coches con kit propio. En esos ocho, defensas, cofre, faldones, alerón y espejos vienen integrados: no se cambian ni se desprenden, pero sí se abollan. Pintura, vinilos, rines, llantas, vidrios, tinte de focos, neón y placa funcionan en todos.
- **Interior de bodega.** La rampa al muelle existe, pero las bodegas de la referencia 03 están cerradas con cortina.
- **Gente.** Quieta, sin animación.
- **Asfalto.** Menos grano y brillo fino que en la referencia.

## Juego

- **Paso fijo de 90 Hz** e interpolación al dibujar. La calidad gráfica no toca la simulación, así que los tiempos valen igual en cualquier teléfono.
- **Vida del coche.** Va de 100 a 0 y es igual para todos, bots incluidos. Bajo 65 humea; bajo 35 el humo es negro y el motor pierde 12 % de fuerza; bajo 20 se incendia y el fuego lo consume en unos 20 segundos. En 0 se queda parado y pierdes. Los pits apagan el fuego y dejan el motor en 70. Cada carrera empieza sana.
- **Choques.** Impulso de cuerpo rígido: pegar fuera del centro reparte el golpe entre frenar y girar, a más velocidad rebota menos, y un golpe fuerte deja las llantas patinando hasta un segundo.
- **Cada coche tiene carácter.** Punta, aceleración, frenos, agarre y derrape cambian por coche (`src/car/especificaciones.ts`). Todos son gratis y una prueba vigila que, sumando las dos pistas, ninguno se aleje más de 2 % de otro. Las piezas y los packs siguen sin cambiar nada. Los números del garaje se miden con la física de la carrera.
- **Peso al manejar.** Las llantas agarran de forma más gradual que en la versión anterior, frenar carga el eje delantero y ayuda a meter la nariz, y acelerar abre la curva. Los valores salieron de comparar diez variantes en diez carreras completas cada una; con los elegidos los bots llegaron a la meta 40 de 40 veces.
- **Lo que solo se ve.** El balanceo de la carrocería, los baches, la inclinación de la cámara, el polvo que pasa a los lados y el desenfoque no tocan la simulación ni los tiempos.
- **Turbo.** Dura 1.7 segundos, se llena solo en 13 y más rápido al derrapar, volar o ir en rebufo. Es idéntico para todos los coches y bots, y no se vende.
- **El Nudo.** Pista por trazo (`src/track/nudoLayout.ts`): una lista de largo, giro y altura. Pasa por abajo de un puente y luego lo cruza por arriba. Cada coche recuerda por dónde va, así los dos niveles nunca se confunden. Tiene tráfico en ambos sentidos y dos calles ajenas con el suyo. En seis carreras simuladas llegaron los 24 coches.
- **Saltos.** Cada esquina del coche cae por su cuenta y el piso la detiene; en el aire la nariz sigue la trayectoria.
- **Salida.** Todos arrancan en una sola línea. Antes de la cuenta, la cámara presenta coche por coche; se salta tocando la pantalla.
- **Medidas y motor.** Diámetro, offset, altura, camber y tipo de motor cambian apariencia y sonido, nunca los números del coche.
- **Botones.** Un dedo oprime todos los botones que toca, así que Freno y Derrape se pueden usar juntos.
- **Reto por WhatsApp.** Quitado por ahora a petición. `leeReto` sigue en `src/track/daily.ts` para cuando vuelva.
- **Vidrios.** Cada parche quita 55 % a la llanta que lo pisa. Dos en la misma rueda la ponchan. Ponchado pierdes agarre y punta, el coche jala y vibra, y puedes seguir.
- **Pits.** Bahías marcadas en cian. Pasa a menos de 50 km/h y cambia llantas en segundo y medio.
- **Tráfico justo.** Velocidad constante por sentido, nadie cambia de carril y nunca se ocupan más de 2 de 4 carriles en una misma fila. El sentido contrario está tras el camellón; se cruza solo por las aperturas, que dan 250 puntos por rebase en lugar de 100.
- **Atajos.** Cinco. Tres callejones con rampas, vidrios y basura, y dos lotes que cortan esquina. Se marcan en cian en la calle y en el mapa.
- **Bots.** Misma física y mismos controles que el jugador. Si se escapan más de 40 m aflojan un poco; nunca superan la velocidad máxima.
- **Tramo del día.** Sale de la fecha en `America/Mexico_City`: pista, inicio, largo, tráfico y nombre.
- **Racha.** Las piezas se ganan con tu mejor racha y no se pierden.

## Rendimiento

Lo que daba tirones era trabajo hecho a media carrera. Ahora se hace en la pantalla de carga: shaders, texturas y geometría de toda la ciudad suben antes de la cuenta regresiva.

- **Ritmo.** `src/game/ritmo.ts` busca 60 por segundo. Si no alcanza, baja un nivel y comprueba que sirvió; si no, fija un divisor exacto de la pantalla (30 en 60 Hz, 45 en 90 Hz). El tiempo que se simula sale de esa duración ideal y salda la diferencia de a poco, para que el movimiento no vibre.
- **Niveles.** Alto: reflejos lejanos, vista larga, resolución ×1.75. Medio: reflejos cercanos, ×1.35. Ligero: sin reflejo de fachadas, menos humo, sombreado simple, ×1, sin suavizado de bordes en el siguiente arranque.
- **Coches.** Tres niveles de detalle (8,000, 3,000 y 1,100 triángulos). Los rivales usan un sombreado más barato que el del jugador.
- **Golpes.** La abolladura se reparte en pocos cuadros en vez de calcularse de una vez.
- **Desenfoque.** Copia el cuadro ya dibujado y lo repinta hacia las orillas; el coche y el camino al frente quedan nítidos. Ocho muestras en alto, cinco en medio, apagado en ligero. Se quita en Ajustes y respeta la opción de menos movimiento del teléfono.
- **HUD.** Los textos y el mapa se refrescan unas 15 veces por segundo.

## Letras

El logo es un dibujo propio tipo bomba, hecho con `tools/logo/logo.py` a partir de la fuente Modak. Títulos y botones usan Knewave, las firmas Sedgwick Ave Display y los datos Barlow Condensed. Todas tienen licencia SIL Open Font License.

## Sonido

**Música.** Seis vueltas propias, compuestas con `tools/musica/compon.ts` y grabadas con `tools/musica/graba.mjs` (2 MB en total). El jugador elige cuáles se turnan en el menú y puede agregar canciones suyas: se guardan en su aparato con IndexedDB y no se envían a ningún lado.

**Motores.** `src/game/motor.ts` arma el sonido explosión por explosión, según cuántos cilindros hay y en qué orden encienden: cuatro turbo, seis en línea, V8 y rotativo. En el tope el encendido se corta y regresa. No son grabaciones de coches reales. Los demás efectos se sintetizan en `src/game/audio.ts`.

## Menú

Detrás del menú corre una carrera de bots con tu coche (`src/ui/vitrina.ts`). Se arma después de mostrar el menú, va a la mitad de cuadros en teléfonos y no aparece en el nivel ligero ni si el teléfono pide menos movimiento.

## Ranking mundial

`servidor/ranking.sql` crea las tablas y funciones en Supabase, y `src/services/nube.config.ts` lleva la dirección y la clave pública. Vacío, el juego usa solo el ranking del teléfono. Las tablas están cerradas: se entra solo por funciones que limitan envíos y rechazan tiempos imposibles. Aun así, los tiempos se calculan en el teléfono, así que un tramposo con conocimientos podría mandar uno falso pero creíble.

## Conectar un backend

GitHub Pages solo sirve archivos: no hay salas, presencia ni pagos reales. `src/services/tipos.ts` define los contratos y `src/services/local.ts` los cumple con bots. Para salas reales hace falta implementar `MultiplayerProvider`, enviar `EstadoCoche` unas 10 veces por segundo y sumar a `Carrera` un corredor remoto que lea esos estados. Ese corredor remoto todavía no existe.

## 0.6.0: gas, turbo, teléfono, tráfico y ruedas

- **Soltar y pisar el gas.** La física avisa (`suelta`, `pisa`) pero no cambia nada del manejo: es fuego, sonido y un golpecito de cámara. No truena al salir de un frenado ni en la primera pisada. En el esquema sencillo, que acelera solo, el botón Soltar corta el gas mientras se toca.
- **Turbo líquido** (`src/ui/oleaje.ts`): dos curvas en un canvas de 200×30. Se mece con curvas y frenazos. Con movimiento reducido no se anima.
- **Entrada en teléfono** (`src/ui/entrada.ts`): pide pantalla completa y horizontal. Donde el navegador no deja (iPhone y casi todos los navegadores dentro de otra app), el juego corre en un marco interno ya acostado, así adentro todo mide y se toca en horizontal. Dentro de Instagram y similares ofrece salir al navegador del teléfono.
- **Sin zoom** (`src/ui/sinZoom.ts`): Safari ignora `user-scalable=no`. Se cancelan doble toque, pellizco y gestos; si se cuela un zoom, la página vuelve sola a su tamaño.
- **Calidad que también sube.** `Ritmo` prueba una vez el nivel de arriba cuando el juego va parejo. Antes, un iPhone en ahorro de batería (pantalla limitada a 30) se quedaba en gráficos ligeros.
- **Escapes medidos.** Cada coche importado echa fuego por sus propios tubos (`ESCAPES` en `modelos.ts`), medidos en `tools/banco/traseras.html`.
- **Rines de fábrica editables.** La rueda importada se estira por radio: el metal crece, el hule encoge y el tamaño por fuera no cambia. El color se pinta por luminosidad para conservar el sombreado. Los huecos oscuros se calan para ver el freno.
- **Frenos y llantas.** Disco ventilado, hiperventilado o carbocerámico, diez colores de caliper y franja de color con ancho y posición. Solo apariencia: el frenado es igual con todos.
- **Tráfico.** Cinco tipos con caja de choque propia. Cada vehículo guarda hasta tres golpes y el vértice se hunde en la tarjeta de video, sin copiar geometría. Un chocado sigue chocado mientras cualquier corredor lo pueda ver; cuando todos ya pasaron, vuelve como nuevo. Los de atrás hacen fila en vez de atravesarlo. En la ciudad no hay camiones porque las calles son angostas.

## 0.7.0

- **Rines.** Los ocho rines hechos por código se borraron. Ahora son diez, generados en Tripo a partir de imágenes de Google Flow: entre 7,500 y 9,700 triángulos de cerca, 2,400 a media distancia y 620 de lejos. `tools/piezas/rines.mjs` los convierte y cada coche baja solo el suyo (unos 190 KB). Un guardado con «Plato Hondo», que ya no existe, abre con «Seis Atornillado».
- **Llantas.** La llanta se tornea en el momento según perfil y diámetro, con costado curvo y canales. El freno se acomoda detrás de los rayos de cada rin.
- **Tráfico.** Cinco vehículos de Tripo con entre 8,500 y 9,500 triángulos; a distancia bajan a 2,600 y 640. De lejos usan retratos del coche (lado, techo, frente y atrás) en vez del atlas, para que no se rompa la textura. Los estacionados de la ciudad usan los mismos modelos con las luces apagadas. Las cajas de choque no cambiaron.
- **Dirección.** Más agarre lateral (17 a 24) y respuesta más rápida; al alejarte de un muro ya no te jala de regreso. En una vuelta simulada a El Nudo los toques de pared bajan de 24 a 9. La velocidad máxima y la aceleración son las mismas; los bots usan la misma física.
- **Luces.** Faros y calaveras se dibujan dentro de la mica medida en cada coche. Se quitó el resplandor blanco flotante.
- **Fondo del menú.** El escenario se carga alrededor del coche que sigue la cámara, y la toma se elige revisando antes que no la tape un vehículo ni un puente. Corre a todos los cuadros; si el equipo no alcanza, baja la resolución del fondo.

## 0.8.0

- **Defensas separadas.** `tools/autos/corte.mjs` marca por dónde se cortan: debajo de faros o calaveras y hasta el paso de rueda. `convierte.mjs` guarda el coche sin defensas y cada una aparte, con la misma orilla; detrás queda un fondo oscuro. Por ahora en Kaiju GT, Ronin S y Shogun Evo. Con la de serie puesta el coche se ve igual que antes.
- **Defensas nuevas.** Seis, de imagen de Flow a Tripo. `tools/piezas/defensas.mjs` las escala al hueco, amolda su orilla a la de serie y las recorta con la misma superficie que la carrocería, con 4 mm de holgura. Toman el color del coche; rejillas, faros y puntas conservan el suyo. Cada trasera dice de dónde sale el fuego. No cambian velocidad, agarre ni resistencia.
- **Se pueden caer.** En esos tres coches la defensa se desprende con golpes fuertes, como ya pasaba en los coches por piezas.
- **Fuego y humo.** Un solo sistema de planos suaves que miran a la cámara (`src/game/particulas.ts`) reemplaza los octaedros y las bolas facetadas.
- **Escape.** Ráfagas disparejas al soltar el gas y en el tope, flama sostenida al volver a pisar, y sacudida de la carrocería. La referencia fue un video del usuario; formas y colores son propios.
- **Lumbre.** Hay una sola luz de fuego en escena (escape, motor en llamas o explosión; gana la más fuerte). Ilumina coche, tráfico, piso, muros y humo.
- **Humo de derrape.** Existía, pero se encogía cerca de la cámara y en tu coche no se veía. Ahora se desvanece solo si está casi encima del lente.

## 0.9.0

- **Dificultad.** Fácil, medio y difícil, en la tarjeta de modo del menú. Cambia cómo manejan los bots (`PERFIL` en `src/modes/bot.ts`): ritmo, qué tan seguido buscan el golpe, cuántos a la vez, respiro tras pegarte y si te cierran el paso. No cambia la física: corren con el mismo coche y las mismas reglas que tú, sin velocidad extra.
- **Bots que no se estampan solos.** El volante sigue una línea y compensa el retraso del coche; antes de cambiar de carril simulan 3.5 s contra el tráfico. En pruebas, solos, no chocan en El Nudo ni en el Puente; en la Ciudad todavía se dan uno o dos golpes por carrera.
- **Ataques.** Se emparejan, buscan tu llanta trasera o tu puerta y tiran el volante. También empujan desde atrás y cierran el paso. Si hay tráfico en medio, esquivan y vuelven a intentarlo.
- **Golpes de lado** (`CarSim.toca`). Atrás y de costado: la cola se suelta y hay que contravolantear. A media puerta: te avienta uno o dos metros. Por atrás y descentrado: menea el coche. Vale igual para el jugador y los bots; quien pega sale menos movido. Ninguna pieza ni coche lo cambia.
- **Estilo.** Cruzar a un rival da 300 puntos de estilo, que no afectan la carrera.
- **Rescate.** Ya no deja al coche encima del tráfico.

## 0.10.0

- **Calles estilo Japón.** Siete edificios (ramen, tienda, karaoke, taller, izakaya, departamentos y estacionamiento) y cinco piezas de calle (máquinas de bebidas, botes, puesto de comida, poste de luz y farol), de imagen de Flow a Tripo. Conviven con las fachadas dibujadas por código, que siguen aportando variedad. Ningún vecino repite edificio.
- **Dónde van.** En El Nudo y Ciudad Callejera. Las paredes y los sólidos siguen siendo los mismos: cambia el dibujo, no la pista. El Puente no tiene edificios junto a la calle.
- **Cómo se dibujan** (`src/track/urbano.ts`). Instanciados, con tres niveles: completo, ligero y una caja con el retrato del edificio. La luz se mide en cuatro puntos de cada uno y el sombreador la reparte. Cada edificio prende ventanas distintas.
- **Texturas.** Al quitar triángulos, el atlas de Tripo se embarraba. `tools/piezas/ciudad.mjs` retrata el modelo completo por sus lados y viste con eso a la versión ligera.
- **Letreros.** Palabras genéricas en japonés (ramen, karaoke, llantas…), nunca marcas. Trazos de Dela Gothic One, con licencia SIL OFL. La tienda salió con franjas parecidas a las de una cadena real y se le cambiaron los colores.
- **Código.** Cerezos en lugar de palmeras, dos torii sobre la calle en El Nudo y cables de poste a poste.
- **Sin conexión.** Si no se puede bajar la carpeta `public/ciudad` (2.7 MB), la pista se arma con las fachadas de antes.

## 0.11.0

- **Edificios rehechos.** Los de Tripo, ya simplificados, quedaban abollados, borrosos y con manchas en las ventanas. Ahora `tools/piezas/barrio.mjs` los arma con geometría recta y texturas dibujadas en vector: letreros, ventanas, cortinas y climas se leen de cerca. Son nueve (se suman oficinas y salón de juegos) y cinco piezas de calle, con los diseños de las imágenes originales.
- **Interiores.** Tienda, lavandería, taller, karaoke, lobby y salón de juegos tienen cuarto con fondo, costados, piso y techo, así que al pasar se ve profundidad.
- **Máscaras.** Cada forma se dibuja dos veces, color y máscara: qué brilla, qué es vidrio y qué muro se puede teñir. Cada edificio toma uno de cuatro colores y prende otras ventanas. Los vidrios apagados reflejan el cielo.
- **Reflejos.** El piso mojado refleja el modelo ligero, no el retrato de lejos.
- **Noche.** Cuatro ambientes (`src/track/clima.ts`): luna, anochecer, lluvia y neblina. Cambia en cada carrera o se fija en Ajustes. Solo es dibujo: el agarre y los tiempos son los mismos, y la prueba automática lo revisa.
- **Luna, nubes y ciudad en el horizonte.** La luna ilumina azoteas y deja su estela en lo mojado. El terreno lejano ya no deja torres flotando.
- **Farolas.** Más luz en el piso, cono más ancho y resplandor más grande.
- **Tráfico.** La textura venía partida en cientos de pedazos y se le marcaban las costuras como venas. De cerca ahora usa los mismos retratos limpios que de lejos, a más resolución. Hay más colores.
- **Mar.** Las olas no se movían porque nadie avanzaba su reloj. Ya se mueven.

## 0.12.0

- **Costa Neón.** Pista nueva de 3 km (`src/track/trazoLayout.ts`): azotea de un estacionamiento, tres pisos de espiral para derrapar, tres de rampas rectas, bulevar con hoteles, vuelta a la derecha y meta en la playa, con el mar a un lado.
- **Sierra Colmillo.** Pista de montaña de 5.6 km para conocer el coche: más de 30 curvas, 66 m de desnivel, lavaderos, guardarriel y recta larga antes de la meta. El trazo es propio, no copia ningún circuito real.
- **Arena.** Agarra menos (0.8), deja surcos y levanta polvo. El pasto de la sierra también agarra menos. Aplica igual a los bots.
- **Hora del día.** Las dos pistas nuevas corren de día, en la tarde o de noche. Cambia en cada carrera o se fija en Ajustes. Es solo dibujo y la prueba automática lo revisa. El sol, los reflejos y la luz de cada hora se hornean al cargar.
- **Oleaje.** Una malla sigue la orilla con espuma animada. No es una simulación de agua.
- **Objetos que ceden.** Postes, farolas, bolardos, cajas, máquinas y contenedores se tumban o ruedan y tiran basura. Quitan velocidad según su peso. Vuelven a su lugar en la siguiente carrera.
- **Estacionamiento.** Las losas se abren solas donde pasa la rampa. Los coches estacionados de otros pisos no se dibujan.
- **Ciudad Callejera con curvas.** Siete uniones curvas (`CURVAS` en `src/track/cityLayout.ts`) reemplazan casi todas las esquinas a escuadra: eses, una curva larga y vueltas abiertas. Quedan tres esquinas de 90 grados y los cuatro callejones. La ruta cruza por dentro de un estacionamiento techado que antes era el atajo Lote Norte. Los tiempos guardados de esta pista se borran porque el trazo ya es otro.
- **Equilibrio de coches.** La prueba ahora promedia las cinco pistas: entre el mejor y el peor hay menos de 2 %.

## 0.13.1

**Ruedas de cerca.** En la presentación la cámara pasa pegada a los coches, pero los rivales llevaban la rueda de lejos (260 triángulos) y en teléfonos en nivel ligero también la del jugador. Ahora, mientras dura la presentación, todos van con la rueda completa. El contorno de la llanta y el labio del rin de fábrica se tornean (56 caras de cerca, 36 a media distancia) porque los modelos originales traen polígonos de unas 14 caras.

**Dibujo de la llanta.** Se traza en el material sobre la posición: dos canales al centro, ranuras en V y muescas en el hombro. No usa textura, así que no pesa más al descargar. De lejos se desvanece para que no parpadee.

## 0.13.0

- **Defensas para los ocho coches.** Diez nuevas (Búfalo 69, Kuro GT, Sakura R, Kitsune H y Cometa 67). Todas llevan una tira pintada que las une a la carrocería, un forro oscuro por dentro y tapa en los escapes, para que no se vea el cielo por ninguna junta. `tools/autos` corta la defensa de serie y `tools/piezas/defensas.mjs` ajusta la nueva.
- **Luces.** El contorno exacto de cada faro y calavera está en `src/car/focos.json`. El sombreador los dibuja hundidos y el izquierdo es espejo del derecho. Ya no dependen de la textura, que los dejaba borrosos y disparejos.
- **Pintura del Búfalo 69.** La máscara reconocía el naranja por distancia y se le escapaban los tonos con luz o sombra horneada. Ahora lo reconoce por matiz, y el relleno entre piezas del atlas toma el color de la pieza vecina.
- **Franjas de serie.** Búfalo 69 y Cometa 67 las llevan trazadas sobre la posición (`src/car/franjas.json`), así que quedan derechas con cualquier pintura.
- **Botones de fábrica.** Quien entra por primera vez ve seis: flechas, pedal de gas, pedal de freno, derrape y nitro. El resto existe apagado en Ajustes. El acomodo cambió para todos una sola vez (`mandos.v = 2`) porque las medidas ya no eran las mismas. La prueba automática revisa cinco tamaños de pantalla sin encimes.
- **Nitro.** Lo que antes se llamaba turbo. El botón es un tanque que se llena y toma el color de la llama de escape. El nombre del catálogo de motores no cambió.
- **Tablero.** Tres relojes (`src/ui/tablero.ts`): revoluciones, velocidad y presión. La presión es una lectura calculada de gas y vueltas; no cambia la fuerza del coche.
- **Garaje.** Seis secciones y una tira por sección: las categorías son atajos que la recorren. Los colores van en bolitas. Los dibujos de sección se hicieron con Google Flow.
- **Tuneos.** Dos espacios por coche (`src/tuning/tuneos.ts`), guardados en el teléfono. Al cambiar de coche con cambios sin guardar sale un aviso. Con "No volver a preguntar" se guarda solo, así que nunca se pierde.
- **Garaje con modelos.** Banco, elevador, estante de rines, exhibidor, compresor y grúa son de Tripo (`tools/piezas/garaje.mjs`, `src/tuning/piezasTaller.ts`). Reciben las mismas lámparas que las paredes, acercadas a luz blanca. Se bajan al entrar; sin conexión el garaje queda sin muebles y todo lo demás funciona.
- **Cofre y motores.** Cuatro motores de ~24,000 triángulos que se bajan al abrir la sección Motor. Los coches vienen de una sola pieza, así que `src/car/cofre.ts` recorta la tapa al momento, con un contorno por coche, y arma la bahía alrededor. Solo pasa en el garaje: en carrera el coche sigue siendo una malla.

**Tráfico que maneja.** Cada coche civil tiene un carácter (tranquilo, cortés, distraído o bravo), fijado por la semilla de la carrera. Se orilla si lo alcanzas, hace fila, cambia de carril con direccional y los bravos se te cierran, siempre con aviso y solo si queda tiempo para esquivarlos. Reacciona igual al jugador y a los bots. La altura y la inclinación salen del mismo piso que pisan los corredores, incluido el peralte; antes usaban la línea central y por eso se veían flotando. Un coche golpeado ya choca contra muros y barandales. Modelos a 10,000, 4,200 y 1,300 triángulos según la distancia: el de lejos tenía 640 y se veía aplastado.

**Bots atorados.** Si un bot queda pegado a un coche parado, mete reversa una vez y lo rodea; si no sale, se le rescata con la misma regla que al jugador.

## 0.14.0

- **Cierre de carrera.** Al cruzar la meta corre `RaceView.remata`: cuatro tomas si ganas (poste fijo en cámara lenta, cofre hacia atrás, costado a ras de llanta y vuelta con derrape) y dos si no. Un toque lo salta; con "reducir movimiento" no sale. `Carrera.cierra()` congela la tabla en ese instante, quita el tráfico y apaga los choques contigo, así el festejo no cambia tiempos ni daña el coche. Los rivales que no habían llegado salen con ≈ porque su tiempo es estimado.
- **Resultados.** Hoja nueva: lugar, tiempo, tabla con el coche de cada quien y cuatro datos. Los botones quedan siempre a la vista. La miniatura trae el color de serie del coche, no tu pintura.
- **Letreros de curva.** `track/flechas.ts`: una malla instanciada por pieza y una textura con tres cuadros para que corra la luz. Se tumban al tocarlos a más de 25 km/h. Es solo dibujo: están pegados al muro y no cambian choque ni tiempos.
- **Minimapa.** Redondo, gira con el coche, pinta los próximos 330 m de ruta y el aro marca el avance. Rosa: va adelante; morado: va atrás.
- **Fibra de carbono.** Se pidió con piezas de Flow y Tripo. Quedó como tejido trazado en el shader sobre la posición de la lámina (`car/fibra.ts`): sirve en los nueve coches, no gasta créditos ni descarga, y se ve nítido de cerca. Lo que no da es formas nuevas de cofre.
- **Coches por código.** Salieron Kitsune S y Torii R. Un guardado con ellos pasa a Ronin S. También salieron piezas que solo ellos usaban (cofres, alerones, focos, escapes): varias estaban en paquetes y en el día 6 de la racha y en los demás coches no se veían. Los paquetes ahora traen cosas que sí se ven.
- **Mallas.** `tools/autos/tapa.mjs` cierra hoyos chicos, `repasa.mjs` pinta lo que conservaba el color original fuera de la máscara y `tools/piezas/acorta.mjs` mete la defensa trasera del Ronin S. Orden: convierte, defensas, faldones, repasa, tapa, acorta.
- **Calaveras y tintes.** Un dibujo por coche; la del Sakura R une los dos lados con una tira. Tinte negro ahumado adelante y atrás.
- **Ponchadura.** La goma se desprende y el coche rueda en el rin. La física ya era esa; cambió el dibujo.
- **Estreno.** `ESTRENO = false` esconde la racha de 15 días, el Raijin X y los faldones hasta anunciarlos.

