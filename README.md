# UNDERTUNING

Rally callejero con tuning profundo. Se juega gratis en el navegador del teléfono, sin instalar y sin registro. Vite, TypeScript y Three.js. El escenario es procedural y hay ocho coches modelados. El build completo pesa unos 5 MB y el juego abre sin esperar a los coches: se guardan en segundo plano.

**Jugar: <https://undertuning.github.io/>**

## Correrlo en tu computadora

Necesitas [Node.js](https://nodejs.org) 22.12 o más nuevo. En una terminal, dentro de esta carpeta:

```bash
npm ci
npm run dev
```

Abre `http://localhost:5173`. La terminal también muestra una dirección `Network:`. Ábrela en tu teléfono si está en el mismo wifi (Windows puede pedirte permiso de red la primera vez).

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas del tramo diario, catálogo, racha, física y carreras completas |
| `npm run build` | Genera `dist/`, lo que se publica |
| `npm run preview` | Sirve `dist/` en `http://localhost:4173` |
| `npm run verificar` | Prueba el juego en Chrome. Usa otra terminal con `npm run dev` abierto |
| `npm run tirones` | Mide el trabajo por cuadro con el procesador frenado 6 veces y cuenta picos. También con `npm run dev` abierto |
| `npm run capturas` | Rehace `docs/capturas/`. También necesita `npm run dev` abierto |

## Publicarlo en GitHub Pages

Necesitas [Git](https://git-scm.com/downloads) y una cuenta de GitHub.

1. Entra a <https://github.com/new>. En **Repository name** escribe `undertuning`, elige **Public** y no marques README, .gitignore ni licencia. Presiona **Create repository**.
2. En una terminal, dentro de esta carpeta, cambia `TU_USUARIO` y pega:

   ```bash
   git init -b main
   git add .
   git commit -m "UNDERTUNING: primera versión"
   git remote add origin https://github.com/TU_USUARIO/undertuning.git
   git push -u origin main
   ```

   Git abre el navegador para que inicies sesión la primera vez.
3. En el repositorio entra a **Settings > Pages**. En **Build and deployment**, cambia **Source** a **GitHub Actions**.
4. Ve a la pestaña **Actions**. Si la primera ejecución falló porque Pages aún no estaba activo, ábrela y presiona **Re-run all jobs**.
5. Cuando quede en verde, tu link es `https://TU_USUARIO.github.io/undertuning/`.
6. Ábrelo en el teléfono. Para tenerlo como app: en Android, menú de Chrome > **Agregar a pantalla principal**. En iPhone, Safari > **Compartir** > **Agregar a inicio**.

Para actualizarlo: `git add .`, `git commit -m "cambio"` y `git push`. Se vuelve a publicar solo.

El nombre del repositorio puede ser cualquiera, porque las rutas son relativas.

## Controles

| | Teléfono | Teclado |
|---|---|---|
| Acelerar, frenar | Gas, Freno | Flechas arriba y abajo, o W y S |
| Girar | Flechas, puedes deslizar el dedo entre ellas | Flechas o A y D |
| Freno de mano | Derrape | Espacio |
| Turbo | Turbo | Shift o E |
| Freno y derrape con un dedo | Pulgar entre los dos botones, o el botón doble | |
| Pausa, rescate, mirar atrás | Botón de pausa | Esc, R, C |

Se juega mejor en horizontal. En **Ajustes > Acomodar botones** (o desde la pausa) puedes mover, agrandar, empalmar, ocultar y voltear los botones; se guarda una posición para vertical y otra para horizontal. El esquema *Sencillo* acelera solo.

Agrega `?fps=1` al link para ver en tu teléfono los cuadros por segundo, el objetivo, los tirones y el nivel gráfico.

## Rendimiento

En **Ajustes > Gráficos**, *Automático* elige un nivel (ligero, medio o alto) según el teléfono y lo corrige con lo que mide en carrera. Si aun así no llega a 60, fija 30 parejos. El nivel solo cambia el dibujo: la física y los tiempos son los mismos.

## Agregar piezas

Una pieza nueva es un objeto en `src/tuning/catalog.json`: `id`, `nombre`, `slot`, `categoria`, `precioMXN`, `rareza`, `origen` (`gratis`, `racha` con `dias`, o `pack` con `pack`) y su apariencia (`forma`, `color`, `patron`...). Para usar un modelo propio en lugar de la malla procedural, sigue [docs/ASSETS-TRIPO.md](docs/ASSETS-TRIPO.md). No hay que tocar código.

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/game` | Render, materiales, texturas, luz, efectos, cámara, sonido, controles |
| `src/car` | Carrocería, piezas, física, daño, especificaciones de cada coche, rines 3D, cargador GLB, tráfico |
| `src/tuning` | Catálogo, configuración del coche, escena del garaje |
| `src/track` | Puente, ciudad, tráfico, cielo y mar, tramo diario |
| `tools/autos` | Convierte los GLB grandes de los coches al formato ligero de `public/autos` |
| `src/modes` | Carrera, bots, fantasma, racha, meet |
| `src/services` | Contratos de multijugador, ranking y derechos, con versión local |
| `src/ui` | Menús, HUD, estilos |

Las decisiones y lo que se aproximó respecto a las referencias están en [docs/DECISIONES.md](docs/DECISIONES.md).

Tipografía: Barlow Condensed y, en los letreros japoneses, Dela Gothic One. Ambas con licencia SIL OFL 1.1.
