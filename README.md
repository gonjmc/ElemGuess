# ElemGuess

Juego puzzle de la Tabla Periódica en español: la tabla empieza vacía y tienes que colocar cada elemento en su casilla correspondiente.

**Jugar online:** https://gonjmc.github.io/ElemGuess/

## Cómo funciona

- **88 elementos**: cubre los bloques `s`, `p` y `d` (periodos 1 al 7, grupos 1 al 18). Los lantánidos y actínidos quedan excluidos y aparecen marcados como casillas no jugables.
- **Sin pistas visuales antes de acertar**: las casillas vacías son neutras para no delatar la familia química; al colocar bien un elemento, la ficha se colorea según su familia y se puede resaltar desde la leyenda inferior.
- **Modos de juego**:
  - **Relajado**: sin límite de errores, ideal para practicar.
  - **Reto**: 5 vidas, puntuación con multiplicador por racha y cronómetro.
- **Dificultades**:
  - **Fácil**: muestra número atómico (`Z`), símbolo y nombre.
  - **Normal**: muestra símbolo y nombre.
  - **Difícil**: muestra solo el símbolo.
- **Alcances**: tabla completa (88), periodos 1–4 (36) o grupos principales `s`/`p` (50).
- **Ayudas**: pistas progresivas en 3 niveles (familia, periodo/grupo y casilla aproximada) y opción de posponer el elemento actual al final de la cola.

## Controles y atajos

Se puede jugar haciendo clic/toque en la casilla, arrastrando la ficha hasta el tablero o desde el teclado:

| Atajo | Acción |
| --- | --- |
| `H` | Mostrar siguiente nivel de pista (hasta 3) |
| `P` | Posponer el elemento actual |
| `R` | Reiniciar la partida |
| `Tab` + `Enter` / `Space` | Navegar por el tablero y colocar la ficha |
| `Escape` | Cerrar el panel de configuración o el resumen final |

En pantallas pequeñas la bandeja con la ficha activa queda fija en la parte superior y la columna de periodos se mantiene visible al desplazar la tabla horizontalmente.

## Ejecutar en local

No hace falta instalar dependencias ni compilar nada:

- **Directo en el navegador**: abre `index.html` (funciona también vía `file://`).
- **Con el servidor estático incluido** (Node.js):
  ```bash
  node server.js
  ```
  Queda disponible en `http://localhost:3000` (puedes cambiar el puerto con la variable `PORT`).

### Tests

El catálogo de elementos y el motor del juego tienen tests con el runner nativo de Node:

```bash
node --test
```

## Estructura del proyecto

```text
.
├── index.html
├── server.js
├── package.json
├── src/
│   ├── data/elements.js      # Catálogo de los 88 elementos y familias
│   ├── game/engine.js        # Estado de partida, puntuación, pistas y alcances
│   ├── styles/
│   │   ├── tokens.css        # Variables de color, tipografía y espaciado
│   │   └── prototype.css     # Layout del tablero, fichas y responsive
│   └── ui/app.js             # Renderizado del DOM, drag & drop y teclado
└── tests/
    ├── elements.test.js
    └── engine.test.js
```

## Tecnologías

HTML, CSS y JavaScript puro, sin frameworks ni dependencias externas.
