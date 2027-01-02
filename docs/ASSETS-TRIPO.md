# Modelos para Tripo

Ninguno es necesario para jugar. Cada GLB sustituye una pieza procedural sin tocar código.

## Cómo poner uno

1. Copia el archivo a `public/models/`.
2. Agrégalo a `public/models/manifest.json`. La clave es el `id` de la pieza en el catálogo:

   ```json
   { "spoiler_gt": "spoiler_gt.glb", "cofre_carbono": "cofre_carbono.glb" }
   ```

3. `npm run dev` y revisa en el garaje. Si el archivo falla, el juego usa la pieza procedural.

## Reglas para todos

- Metros, **+Y arriba, frente del coche hacia +Z**. El origen del modelo es el ancla de su slot (tabla).
- Low-poly con facetas visibles, sin suavizado. Texturas de 512 px, máximo 1024.
- El material que deba tomar el color de pintura se llama `Pintura` y va en blanco.
- Sin logos, texto ni nombres de marcas.
- Con GLB, el vinil y los rayones no se dibujan sobre esa pieza, y tampoco se deforma. Las defensas y el alerón sí se desprenden.

Medidas del coche base: 4.5 m de largo, 1.78 m de ancho, 1.29 m de alto. Ejes en Z = 1.31 y Z = -1.23. Radio de rueda 0.338 m.

## Lista, por impacto

| # | Archivo | Slot | Ancla (x, y, z) | Triángulos | Imagen a generar antes |
|---|---|---|---|---|---|
| 1 | `body_kitsune.glb` | carroceria | 0, 0, 0 | 6,000 | Coupé japonés original de los 2000, vista 3/4, sin defensas, cofre, alerón, espejos ni ruedas |
| 2 | `body_torii.glb` | carroceria | 0, 0, 0 | 6,000 | Coupé original más cuadrado, hombros marcados, mismas partes fuera |
| 7 | `def_del_drift.glb` | defensaDelantera | 0, 0.33, 2.0 | 900 | Defensa agresiva con intercooler visible |
| 8 | `def_del_circuito.glb` | defensaDelantera | 0, 0.33, 2.0 | 900 | Defensa con splitter y aletas |
| 9 | `def_del_calle.glb` | defensaDelantera | 0, 0.33, 2.0 | 600 | Defensa discreta |
| 10 | `spoiler_gt.glb` | spoiler | 0, 0.96, -2.0 | 500 | Alerón alto de fibra con soportes calados |
| 11 | `spoiler_medio.glb` | spoiler | 0, 0.96, -2.0 | 300 | Alerón de puente medio |
| 12 | `spoiler_cola.glb` | spoiler | 0, 0.96, -2.0 | 200 | Cola de pato |
| 13 | `cofre_carbono.glb` | cofre | 0, 0.8, 1.4 | 500 | Cofre de fibra con salidas de aire |
| 14 | `cofre_carbono_toma.glb` | cofre | 0, 0.8, 1.4 | 500 | Cofre de fibra con toma |
| 15 | `cofre_toma.glb` | cofre | 0, 0.8, 1.4 | 400 | Cofre pintado con toma |
| 16 | `def_tra_drift.glb` | defensaTrasera | 0, 0.35, -2.0 | 700 | Trasera recortada |
| 17 | `def_tra_circuito.glb` | defensaTrasera | 0, 0.35, -2.0 | 800 | Trasera con difusor |
| 18 | `foco_del_navaja.glb` | focosDelanteros | 0, 0.6, 2.0 | 300 | Par de faros delgados |
| 19 | `foco_tra_barra.glb` | focosTraseros | 0, 0.75, -2.1 | 300 | Calavera corrida |
| 20 | `espejo_aero.glb` | espejos | 0, 0.98, 0.42 | 200 | Par de espejos aero |
| 21 | `faldon_aero.glb` | faldones | 0, 0.16, 0 | 300 | Par de faldones con aletas |
| 22 | `escape_titanio.glb` | escape | 0.5, 0.24, -2.2 | 200 | Punta de escape azulada |

La carrocería debe respetar los pasos de rueda y dejar libres las zonas de defensas, cofre y alerón. Si cambias la carrocería por GLB, revisa que las piezas procedurales todavía embonen.

## Base del prompt

> Low-poly faceted game asset, flat shading, visible triangular facets, clean silhouette, original Japanese-style coupe part, no logos, no text, no brand, neutral grey background, 3/4 view.

Usa las imágenes de `referencias/` como guía de estilo.

## Coches completos

Un coche entero (como los ocho de `public/autos`) sigue otro camino, porque los GLB de Tripo pesan 4 MB o más y traen ruedas pegadas:

1. `cd tools/autos && npm ci`
2. Pon el GLB con el nombre del `id` en una carpeta y agrega ese `id` a la tabla `A` de `convierte.mjs`: largo en metros, color de pintura original, cajas de luces, altura de placa y zonas con emblemas que haya que borrar.
3. `node convierte.mjs /ruta/a/la/carpeta`. Separa las ruedas, simplifica en tres niveles, crea la máscara de pintura, luces y vidrio, y escribe `public/autos`.
4. Agrega la pieza `auto_<id>` a `src/tuning/catalog.json`, con `slot` `carroceria` y `modelo` igual al `id`.

## Escenario

El cargador actual solo cubre piezas de coche. Personas, grúas, palmeras y contenedores siguen siendo procedurales; pasarlos a GLB pide código nuevo.

## Rines y tráfico (0.7.0)

Estos no van en `public/models`. Se exportan de Tripo como GLB (textura de 1024) y se convierten una vez:

```
cd tools/autos && npm install && ln -s ../autos/node_modules ../piezas/node_modules
node tools/piezas/rines.mjs carpeta-con-glb      # public/rines
node tools/piezas/civiles.mjs carpeta-con-glb    # public/trafico
node tools/miniaturas.mjs rines                  # miniaturas del taller, con npm run dev abierto
```

## Defensas (0.8.0 y 0.13.0)

```
node tools/autos/convierte.mjs carpeta-con-coches kaiju_gt,ronin_s,shogun_evo   # corta los coches
node tools/piezas/defensas.mjs carpeta-con-defensas [k_del,k_tra]               # public/autos/piezas
node tools/miniaturas.mjs defensas                                              # miniaturas
```

Para otro coche: medir con `tools/banco/orto2.html`, agregar su línea en `corte.mjs` y su id en `CORTADOS` (`src/car/partes.ts`).

## Ciudad (0.11.0)

Los edificios y el mobiliario ya no vienen de Tripo: se arman con `tools/piezas/barrio.mjs` (geometría recta y texturas en vector). Necesita los TTF de Dela Gothic One (licencia OFL) y `opentype.js`:

    DELA=<carpeta con los .ttf> node tools/piezas/barrio.mjs

Para otro edificio: agregar su entrada en `A` (medidas, colores de muro, hoja de texturas, malla y luces) y su nombre en `Pieza` y `EDIFICIOS` (`src/track/urbano.ts`).

## Garaje y motores (0.13.0)

Imagen en Google Flow, modelo HD en Tripo (v3.5) y conversión:

```
node tools/piezas/garaje.mjs carpeta-con-glb [id,id]     # public/garaje
```

Piezas: `banco`, `estante`, `elevador`, `compresor`, `exhibidor`, `grua`, `motor_l4`, `motor_l6`, `motor_v8`, `motor_rotativo`. Las miniaturas `mini-motor_*.webp` son fotos de cada modelo.
