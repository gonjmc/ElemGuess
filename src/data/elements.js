/**
 * Base de datos química de la Tabla Periódica para el juego educativo.
 * Incluye exactamente los 88 elementos de los bloques s, p y d
 * (Z = 1..56, 72..88, 104..118), excluyendo lantánidos (57–71) y actínidos (89–103).
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.TablaPeriodica = root.TablaPeriodica || {};
  root.TablaPeriodica.Elements = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
const PERIODS = 7;
const GROUPS = 18;

const EXCLUDED_SLOTS = Object.freeze([
  Object.freeze({
    period: 6,
    group: 3,
    label: '57–71',
    title: 'Lantánidos (excluidos)',
  }),
  Object.freeze({
    period: 7,
    group: 3,
    label: '89–103',
    title: 'Actínidos (excluidos)',
  }),
]);

const CATEGORIES = Object.freeze({
  'alkali-metal': Object.freeze({
    name: 'Metales alcalinos',
    shortName: 'Alcalinos',
  }),
  'alkaline-earth': Object.freeze({
    name: 'Alcalinotérreos',
    shortName: 'Alcalinotérreos',
  }),
  'transition-metal': Object.freeze({
    name: 'Metales de transición',
    shortName: 'Transición',
  }),
  'post-transition': Object.freeze({
    name: 'Otros metales (post-transición)',
    shortName: 'Post-transición',
  }),
  metalloid: Object.freeze({
    name: 'Metaloides',
    shortName: 'Metaloides',
  }),
  nonmetal: Object.freeze({
    name: 'No metales',
    shortName: 'No metales',
  }),
  halogen: Object.freeze({
    name: 'Halógenos',
    shortName: 'Halógenos',
  }),
  'noble-gas': Object.freeze({
    name: 'Gases nobles',
    shortName: 'Gases nobles',
  }),
});

const ELEMENTS = Object.freeze(
  [
    // Periodo 1
    { number: 1, symbol: 'H', name: 'Hidrógeno', period: 1, group: 1, category: 'nonmetal' },
    { number: 2, symbol: 'He', name: 'Helio', period: 1, group: 18, category: 'noble-gas' },

    // Periodo 2
    { number: 3, symbol: 'Li', name: 'Litio', period: 2, group: 1, category: 'alkali-metal' },
    { number: 4, symbol: 'Be', name: 'Berilio', period: 2, group: 2, category: 'alkaline-earth' },
    { number: 5, symbol: 'B', name: 'Boro', period: 2, group: 13, category: 'metalloid' },
    { number: 6, symbol: 'C', name: 'Carbono', period: 2, group: 14, category: 'nonmetal' },
    { number: 7, symbol: 'N', name: 'Nitrógeno', period: 2, group: 15, category: 'nonmetal' },
    { number: 8, symbol: 'O', name: 'Oxígeno', period: 2, group: 16, category: 'nonmetal' },
    { number: 9, symbol: 'F', name: 'Flúor', period: 2, group: 17, category: 'halogen' },
    { number: 10, symbol: 'Ne', name: 'Neón', period: 2, group: 18, category: 'noble-gas' },

    // Periodo 3
    { number: 11, symbol: 'Na', name: 'Sodio', period: 3, group: 1, category: 'alkali-metal' },
    { number: 12, symbol: 'Mg', name: 'Magnesio', period: 3, group: 2, category: 'alkaline-earth' },
    { number: 13, symbol: 'Al', name: 'Aluminio', period: 3, group: 13, category: 'post-transition' },
    { number: 14, symbol: 'Si', name: 'Silicio', period: 3, group: 14, category: 'metalloid' },
    { number: 15, symbol: 'P', name: 'Fósforo', period: 3, group: 15, category: 'nonmetal' },
    { number: 16, symbol: 'S', name: 'Azufre', period: 3, group: 16, category: 'nonmetal' },
    { number: 17, symbol: 'Cl', name: 'Cloro', period: 3, group: 17, category: 'halogen' },
    { number: 18, symbol: 'Ar', name: 'Argón', period: 3, group: 18, category: 'noble-gas' },

    // Periodo 4
    { number: 19, symbol: 'K', name: 'Potasio', period: 4, group: 1, category: 'alkali-metal' },
    { number: 20, symbol: 'Ca', name: 'Calcio', period: 4, group: 2, category: 'alkaline-earth' },
    { number: 21, symbol: 'Sc', name: 'Escandio', period: 4, group: 3, category: 'transition-metal' },
    { number: 22, symbol: 'Ti', name: 'Titanio', period: 4, group: 4, category: 'transition-metal' },
    { number: 23, symbol: 'V', name: 'Vanadio', period: 4, group: 5, category: 'transition-metal' },
    { number: 24, symbol: 'Cr', name: 'Cromo', period: 4, group: 6, category: 'transition-metal' },
    { number: 25, symbol: 'Mn', name: 'Manganeso', period: 4, group: 7, category: 'transition-metal' },
    { number: 26, symbol: 'Fe', name: 'Hierro', period: 4, group: 8, category: 'transition-metal' },
    { number: 27, symbol: 'Co', name: 'Cobalto', period: 4, group: 9, category: 'transition-metal' },
    { number: 28, symbol: 'Ni', name: 'Níquel', period: 4, group: 10, category: 'transition-metal' },
    { number: 29, symbol: 'Cu', name: 'Cobre', period: 4, group: 11, category: 'transition-metal' },
    { number: 30, symbol: 'Zn', name: 'Zinc', period: 4, group: 12, category: 'transition-metal' },
    { number: 31, symbol: 'Ga', name: 'Galio', period: 4, group: 13, category: 'post-transition' },
    { number: 32, symbol: 'Ge', name: 'Germanio', period: 4, group: 14, category: 'metalloid' },
    { number: 33, symbol: 'As', name: 'Arsénico', period: 4, group: 15, category: 'metalloid' },
    { number: 34, symbol: 'Se', name: 'Selenio', period: 4, group: 16, category: 'nonmetal' },
    { number: 35, symbol: 'Br', name: 'Bromo', period: 4, group: 17, category: 'halogen' },
    { number: 36, symbol: 'Kr', name: 'Kriptón', period: 4, group: 18, category: 'noble-gas' },

    // Periodo 5
    { number: 37, symbol: 'Rb', name: 'Rubidio', period: 5, group: 1, category: 'alkali-metal' },
    { number: 38, symbol: 'Sr', name: 'Estroncio', period: 5, group: 2, category: 'alkaline-earth' },
    { number: 39, symbol: 'Y', name: 'Itrio', period: 5, group: 3, category: 'transition-metal' },
    { number: 40, symbol: 'Zr', name: 'Circonio', period: 5, group: 4, category: 'transition-metal' },
    { number: 41, symbol: 'Nb', name: 'Niobio', period: 5, group: 5, category: 'transition-metal' },
    { number: 42, symbol: 'Mo', name: 'Molibdeno', period: 5, group: 6, category: 'transition-metal' },
    { number: 43, symbol: 'Tc', name: 'Tecnecio', period: 5, group: 7, category: 'transition-metal' },
    { number: 44, symbol: 'Ru', name: 'Rutenio', period: 5, group: 8, category: 'transition-metal' },
    { number: 45, symbol: 'Rh', name: 'Rodio', period: 5, group: 9, category: 'transition-metal' },
    { number: 46, symbol: 'Pd', name: 'Paladio', period: 5, group: 10, category: 'transition-metal' },
    { number: 47, symbol: 'Ag', name: 'Plata', period: 5, group: 11, category: 'transition-metal' },
    { number: 48, symbol: 'Cd', name: 'Cadmio', period: 5, group: 12, category: 'transition-metal' },
    { number: 49, symbol: 'In', name: 'Indio', period: 5, group: 13, category: 'post-transition' },
    { number: 50, symbol: 'Sn', name: 'Estaño', period: 5, group: 14, category: 'post-transition' },
    { number: 51, symbol: 'Sb', name: 'Antimonio', period: 5, group: 15, category: 'metalloid' },
    { number: 52, symbol: 'Te', name: 'Telurio', period: 5, group: 16, category: 'metalloid' },
    { number: 53, symbol: 'I', name: 'Yodo', period: 5, group: 17, category: 'halogen' },
    { number: 54, symbol: 'Xe', name: 'Xenón', period: 5, group: 18, category: 'noble-gas' },

    // Periodo 6 (grupo 3 excluido: lantánidos 57–71)
    { number: 55, symbol: 'Cs', name: 'Cesio', period: 6, group: 1, category: 'alkali-metal' },
    { number: 56, symbol: 'Ba', name: 'Bario', period: 6, group: 2, category: 'alkaline-earth' },
    { number: 72, symbol: 'Hf', name: 'Hafnio', period: 6, group: 4, category: 'transition-metal' },
    { number: 73, symbol: 'Ta', name: 'Tántalo', period: 6, group: 5, category: 'transition-metal' },
    { number: 74, symbol: 'W', name: 'Wolframio', period: 6, group: 6, category: 'transition-metal' },
    { number: 75, symbol: 'Re', name: 'Renio', period: 6, group: 7, category: 'transition-metal' },
    { number: 76, symbol: 'Os', name: 'Osmio', period: 6, group: 8, category: 'transition-metal' },
    { number: 77, symbol: 'Ir', name: 'Iridio', period: 6, group: 9, category: 'transition-metal' },
    { number: 78, symbol: 'Pt', name: 'Platino', period: 6, group: 10, category: 'transition-metal' },
    { number: 79, symbol: 'Au', name: 'Oro', period: 6, group: 11, category: 'transition-metal' },
    { number: 80, symbol: 'Hg', name: 'Mercurio', period: 6, group: 12, category: 'transition-metal' },
    { number: 81, symbol: 'Tl', name: 'Talio', period: 6, group: 13, category: 'post-transition' },
    { number: 82, symbol: 'Pb', name: 'Plomo', period: 6, group: 14, category: 'post-transition' },
    { number: 83, symbol: 'Bi', name: 'Bismuto', period: 6, group: 15, category: 'post-transition' },
    { number: 84, symbol: 'Po', name: 'Polonio', period: 6, group: 16, category: 'post-transition' },
    { number: 85, symbol: 'At', name: 'Astato', period: 6, group: 17, category: 'halogen' },
    { number: 86, symbol: 'Rn', name: 'Radón', period: 6, group: 18, category: 'noble-gas' },

    // Periodo 7 (grupo 3 excluido: actínidos 89–103)
    { number: 87, symbol: 'Fr', name: 'Francio', period: 7, group: 1, category: 'alkali-metal' },
    { number: 88, symbol: 'Ra', name: 'Radio', period: 7, group: 2, category: 'alkaline-earth' },
    { number: 104, symbol: 'Rf', name: 'Rutherfordio', period: 7, group: 4, category: 'transition-metal' },
    { number: 105, symbol: 'Db', name: 'Dubnio', period: 7, group: 5, category: 'transition-metal' },
    { number: 106, symbol: 'Sg', name: 'Seaborgio', period: 7, group: 6, category: 'transition-metal' },
    { number: 107, symbol: 'Bh', name: 'Bohrio', period: 7, group: 7, category: 'transition-metal' },
    { number: 108, symbol: 'Hs', name: 'Hasio', period: 7, group: 8, category: 'transition-metal' },
    { number: 109, symbol: 'Mt', name: 'Meitnerio', period: 7, group: 9, category: 'transition-metal' },
    { number: 110, symbol: 'Ds', name: 'Darmstadtio', period: 7, group: 10, category: 'transition-metal' },
    { number: 111, symbol: 'Rg', name: 'Roentgenio', period: 7, group: 11, category: 'transition-metal' },
    { number: 112, symbol: 'Cn', name: 'Copernicio', period: 7, group: 12, category: 'transition-metal' },
    { number: 113, symbol: 'Nh', name: 'Nihonio', period: 7, group: 13, category: 'post-transition' },
    { number: 114, symbol: 'Fl', name: 'Flerovio', period: 7, group: 14, category: 'post-transition' },
    { number: 115, symbol: 'Mc', name: 'Moscovio', period: 7, group: 15, category: 'post-transition' },
    { number: 116, symbol: 'Lv', name: 'Livermorio', period: 7, group: 16, category: 'post-transition' },
    { number: 117, symbol: 'Ts', name: 'Teneso', period: 7, group: 17, category: 'halogen' },
    { number: 118, symbol: 'Og', name: 'Oganesón', period: 7, group: 18, category: 'noble-gas' },
  ].map((el) => Object.freeze(el))
);

const ELEMENT_BY_COORD = new Map(
  ELEMENTS.map((el) => [`${el.period}:${el.group}`, el])
);

const EXCLUDED_BY_COORD = new Map(
  EXCLUDED_SLOTS.map((slot) => [`${slot.period}:${slot.group}`, slot])
);

/**
 * Devuelve el elemento ubicado en (period, group), o null si no existe.
 * @param {number} period
 * @param {number} group
 */
function getElementAt(period, group) {
  return ELEMENT_BY_COORD.get(`${period}:${group}`) ?? null;
}

/**
 * Devuelve el marcador de casilla excluida (lantánidos/actínidos) en (period, group), o null.
 * @param {number} period
 * @param {number} group
 */
function isExcludedSlot(period, group) {
  return EXCLUDED_BY_COORD.get(`${period}:${group}`) ?? null;
}

/**
 * Indica si (period, group) corresponde a una celda jugable de la tabla periódica (sin bloque f).
 * @param {number} period
 * @param {number} group
 */
function isValidCell(period, group) {
  return ELEMENT_BY_COORD.has(`${period}:${group}`);
}

/**
 * Devuelve un nuevo array con las coordenadas { period, group } de las 88 celdas jugables.
 */
function getPlayableCoordinates() {
  return ELEMENTS.map(({ period, group }) => ({ period, group }));
}

return {
  PERIODS,
  GROUPS,
  EXCLUDED_SLOTS,
  CATEGORIES,
  ELEMENTS,
  getElementAt,
  isExcludedSlot,
  isValidCell,
  getPlayableCoordinates,
};
});
