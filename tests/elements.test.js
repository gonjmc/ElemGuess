const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  PERIODS,
  GROUPS,
  EXCLUDED_SLOTS,
  CATEGORIES,
  ELEMENTS,
  getElementAt,
  isExcludedSlot,
  isValidCell,
  getPlayableCoordinates,
} = require('../src/data/elements.js');

describe('Dataset químico (src/data/elements.js)', () => {
  it('contiene exactamente 88 elementos en ELEMENTS', () => {
    assert.equal(ELEMENTS.length, 88);
  });

  it('no incluye ningún lantánido (57..71) ni actínido (89..103)', () => {
    const lanthanides = ELEMENTS.filter((el) => el.number >= 57 && el.number <= 71);
    const actinides = ELEMENTS.filter((el) => el.number >= 89 && el.number <= 103);

    assert.equal(lanthanides.length, 0);
    assert.equal(actinides.length, 0);

    // Verificar que los rangos esperados están completos: 1..56 (56), 72..88 (17), 104..118 (15)
    const numbers = new Set(ELEMENTS.map((el) => el.number));
    for (let z = 1; z <= 56; z += 1) assert.ok(numbers.has(z), `Falta Z=${z}`);
    for (let z = 72; z <= 88; z += 1) assert.ok(numbers.has(z), `Falta Z=${z}`);
    for (let z = 104; z <= 118; z += 1) assert.ok(numbers.has(z), `Falta Z=${z}`);
  });

  it('no tiene duplicados en number, symbol, name ni coordenadas (period, group)', () => {
    const numbers = new Set();
    const symbols = new Set();
    const names = new Set();
    const coords = new Set();

    for (const el of ELEMENTS) {
      assert.ok(!numbers.has(el.number), `Número atómico duplicado: ${el.number}`);
      numbers.add(el.number);

      assert.ok(!symbols.has(el.symbol), `Símbolo duplicado: ${el.symbol}`);
      symbols.add(el.symbol);

      assert.ok(!names.has(el.name), `Nombre duplicado: ${el.name}`);
      names.add(el.name);

      const coord = `${el.period}:${el.group}`;
      assert.ok(!coords.has(coord), `Colisión de coordenadas: ${coord}`);
      coords.add(coord);
    }

    assert.equal(numbers.size, 88);
    assert.equal(symbols.size, 88);
    assert.equal(names.size, 88);
    assert.equal(coords.size, 88);
  });

  it('marca (6,3) y (7,3) en EXCLUDED_SLOTS y no son celdas jugables', () => {
    assert.equal(EXCLUDED_SLOTS.length, 2);

    const slot63 = isExcludedSlot(6, 3);
    const slot73 = isExcludedSlot(7, 3);

    assert.ok(slot63, 'Debe existir marcador excluido en (6,3)');
    assert.ok(slot73, 'Debe existir marcador excluido en (7,3)');
    assert.equal(slot63.period, 6);
    assert.equal(slot63.group, 3);
    assert.equal(slot73.period, 7);
    assert.equal(slot73.group, 3);

    assert.equal(isValidCell(6, 3), false);
    assert.equal(isValidCell(7, 3), false);
    assert.equal(getElementAt(6, 3), null);
    assert.equal(getElementAt(7, 3), null);
  });

  it('tiene campos completos, categorías válidas y rangos correctos de periodos (1-7) y grupos (1-18)', () => {
    assert.equal(PERIODS, 7);
    assert.equal(GROUPS, 18);

    const validCategories = new Set(Object.keys(CATEGORIES));
    assert.ok(validCategories.size > 0);

    for (const [key, meta] of Object.entries(CATEGORIES)) {
      assert.equal(typeof meta.name, 'string', `Categoría ${key} sin name`);
      assert.ok(meta.name.trim().length > 0);
      assert.equal(typeof meta.shortName, 'string', `Categoría ${key} sin shortName`);
      assert.ok(meta.shortName.trim().length > 0);
    }

    const countByPeriod = new Map();

    for (const el of ELEMENTS) {
      assert.equal(typeof el.number, 'number');
      assert.ok(Number.isInteger(el.number) && el.number >= 1 && el.number <= 118);

      assert.equal(typeof el.symbol, 'string');
      assert.ok(el.symbol.trim().length >= 1 && el.symbol.trim().length <= 2);

      assert.equal(typeof el.name, 'string');
      assert.ok(el.name.trim().length > 0);

      assert.ok(Number.isInteger(el.period) && el.period >= 1 && el.period <= PERIODS);
      assert.ok(Number.isInteger(el.group) && el.group >= 1 && el.group <= GROUPS);

      assert.ok(
        validCategories.has(el.category),
        `Categoría desconocida "${el.category}" en ${el.symbol}`
      );

      assert.equal(isValidCell(el.period, el.group), true);
      assert.equal(getElementAt(el.period, el.group), el);

      countByPeriod.set(el.period, (countByPeriod.get(el.period) ?? 0) + 1);
    }

    // Conteo esperado por periodo en la tabla de bloques s, p, d (sin bloque f)
    assert.equal(countByPeriod.get(1), 2);
    assert.equal(countByPeriod.get(2), 8);
    assert.equal(countByPeriod.get(3), 8);
    assert.equal(countByPeriod.get(4), 18);
    assert.equal(countByPeriod.get(5), 18);
    assert.equal(countByPeriod.get(6), 17);
    assert.equal(countByPeriod.get(7), 17);
  });

  it('getPlayableCoordinates() devuelve exactamente 88 coordenadas válidas y sin huecos', () => {
    const coords = getPlayableCoordinates();
    assert.equal(coords.length, 88);

    const unique = new Set();
    for (const { period, group } of coords) {
      assert.equal(isValidCell(period, group), true);
      assert.equal(isExcludedSlot(period, group), null);
      unique.add(`${period}:${group}`);
    }
    assert.equal(unique.size, 88);

    // Algunas celdas vacías del tablero no deben ser jugables
    assert.equal(isValidCell(1, 2), false);
    assert.equal(isValidCell(1, 17), false);
    assert.equal(isValidCell(2, 3), false);
    assert.equal(isValidCell(3, 12), false);
  });
});
