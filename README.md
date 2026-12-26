# Tabla Periódica — Atlas Químico

Juego puzzle interactivo basado en la Tabla Periódica (88 elementos de los bloques s, p y d, excluyendo lantánidos y actínidos), construido en **HTML, CSS y JavaScript puro** sin dependencias externas.

## Características
- **Modos de juego**: **Relajado** (libre, sin vidas) y **Reto** (5 vidas, multiplicador por racha y cronómetro).
- **Dificultades**: **Fácil** (`Z` + símbolo + nombre), **Normal** (símbolo + nombre) y **Difícil** (solo símbolo).
- **Alcances**: Tabla completa (88), Periodos 1–4 (36) y Grupos principales s/p (50).
- **Ayudas y controles**: colocación por clic, toque o arrastrar y soltar; pistas progresivas en 3 niveles (`H`), posponer pieza (`P`), reiniciar (`R`) y navegación completa por teclado.
- **Diseño "Atlas Químico Táctil"**: papel de archivo marfil, 8 pigmentos minerales oficiales con contraste WCAG AAA al acertar cada casilla y leyenda interactiva cero-spoilers.
- **Optimizado para escritorio y móvil**: ~32 KB gzip, delegación de eventos, diffing incremental del DOM, animaciones 100% GPU, bandeja *sticky* y columna de periodos fija en móvil.

## Ejecución local
- **Directo en navegador**: abre `index.html` con doble clic (100% compatible con `file://`).
- **Servidor local opcional**:
  ```bash
  node server.js
  ```
- **Pruebas automatizadas**:
  ```bash
  node --test
  ```
