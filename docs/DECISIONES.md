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
- **Solo las llantas afectan el manejo.** Los golpes de carrocería son visibles, rompen focos, sacan humo y tiran defensas, pero no bajan la velocidad.
- **Vidrios.** Cada parche quita 55 % a la llanta que lo pisa. Dos en la misma rueda la ponchan. Ponchado pierdes agarre y punta, el coche jala y vibra, y puedes seguir.
- **Pits.** Bahías marcadas en cian. Pasa a menos de 50 km/h y cambia llantas en segundo y medio.
- **Tráfico justo.** Velocidad constante por sentido, nadie cambia de carril y nunca se ocupan más de 2 de 4 carriles en una misma fila. El sentido contrario está tras el camellón; se cruza solo por las aperturas, que dan 250 puntos por rebase en lugar de 100.
- **Atajos.** Cinco. Tres callejones con rampas, vidrios y basura, y dos lotes que cortan esquina. Se marcan en cian en la calle y en el mapa.
- **Bots.** Misma física y mismos controles que el jugador. Si se escapan más de 40 m aflojan un poco; nunca superan la velocidad máxima.
- **Tramo del día.** Sale de la fecha en `America/Mexico_City`: pista, inicio, largo, tráfico y nombre.
- **Racha.** Las piezas se ganan con tu mejor racha y no se pierden.
- **El reto por WhatsApp** lleva el tiempo en el link. Sin servidor no se puede comprobar, así que es un reto entre amigos.

## Rendimiento

Lo que daba tirones era trabajo hecho a media carrera. Ahora se hace en la pantalla de carga: shaders, texturas y geometría de toda la ciudad suben antes de la cuenta regresiva.

- **Ritmo.** `src/game/ritmo.ts` busca 60 por segundo. Si no alcanza, baja un nivel y comprueba que sirvió; si no, fija un divisor exacto de la pantalla (30 en 60 Hz, 45 en 90 Hz). El tiempo que se simula sale de esa duración ideal y salda la diferencia de a poco, para que el movimiento no vibre.
- **Niveles.** Alto: reflejos lejanos, vista larga, resolución ×1.75. Medio: reflejos cercanos, ×1.35. Ligero: sin reflejo de fachadas, menos humo, sombreado simple, ×1, sin suavizado de bordes en el siguiente arranque.
- **Coches.** Tres niveles de detalle (8,000, 3,000 y 1,100 triángulos). Los rivales usan un sombreado más barato que el del jugador.
- **Golpes.** La abolladura se reparte en pocos cuadros en vez de calcularse de una vez.
- **HUD.** Los textos y el mapa se refrescan unas 15 veces por segundo.

## Conectar un backend

GitHub Pages solo sirve archivos: no hay salas, presencia ni pagos reales. `src/services/tipos.ts` define los contratos y `src/services/local.ts` los cumple con bots. Para salas reales hace falta implementar `MultiplayerProvider`, enviar `EstadoCoche` unas 10 veces por segundo y sumar a `Carrera` un corredor remoto que lea esos estados. Ese corredor remoto todavía no existe.
