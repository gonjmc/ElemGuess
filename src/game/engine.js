/**
 * Motor puro de jugabilidad para el juego de la Tabla Periódica.
 * Sin dependencias del DOM; 100% testeable en Node.js.
 */

(function (root, factory) {
  const elementsApi =
    typeof module === 'object' && module.exports
      ? require('../data/elements.js')
      : root.TablaPeriodica.Elements;
  const api = factory(elementsApi);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.TablaPeriodica = root.TablaPeriodica || {};
  root.TablaPeriodica.Engine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function ({ ELEMENTS, CATEGORIES }) {
const MODES = Object.freeze({
  relaxed: 'relaxed',
  challenge: 'challenge',
});

const DIFFICULTIES = Object.freeze({
  easy: 'easy',
  normal: 'normal',
  hard: 'hard',
});

const SCOPES = Object.freeze({
  all: 'all',
  periods1to4: 'periods1to4',
  mainGroups: 'mainGroups',
});

const MODE_LABELS = Object.freeze({
  [MODES.relaxed]: 'Relajado',
  [MODES.challenge]: 'Reto',
});

const DIFFICULTY_LABELS = Object.freeze({
  [DIFFICULTIES.easy]: 'Fácil',
  [DIFFICULTIES.normal]: 'Normal',
  [DIFFICULTIES.hard]: 'Difícil',
});

const SCOPE_LABELS = Object.freeze({
  [SCOPES.all]: 'Tabla completa (88)',
  [SCOPES.periods1to4]: 'Periodos 1–4 (36)',
  [SCOPES.mainGroups]: 'Grupos principales s/p (50)',
});

const DEFAULT_CHALLENGE_LIVES = 5;

/**
 * Construye la clave única de coordenada "period-group".
 * @param {number} period
 * @param {number} group
 */
function coordKey(period, group) {
  return `${period}-${group}`;
}

/**
 * Filtra los elementos según el alcance seleccionado.
 * @param {string} scope
 */
function getElementsForScope(scope) {
  switch (scope) {
    case SCOPES.periods1to4:
      return ELEMENTS.filter((el) => el.period >= 1 && el.period <= 4);
    case SCOPES.mainGroups:
      return ELEMENTS.filter(
        (el) => el.group === 1 || el.group === 2 || (el.group >= 13 && el.group <= 18)
      );
    case SCOPES.all:
    default:
      return [...ELEMENTS];
  }
}

/**
 * Barajado Fisher-Yates sin mutar el array original.
 * @template T
 * @param {readonly T[]} items
 * @param {() => number} rng
 * @returns {T[]}
 */
function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Calcula la indicación direccional desde la celda intentada hacia la celda correcta.
 */
function buildDirectionHint(targetPeriod, targetGroup, attemptPeriod, attemptGroup) {
  const dPeriod = targetPeriod - attemptPeriod;
  const dGroup = targetGroup - attemptGroup;

  const vertical = dPeriod < 0 ? 'up' : dPeriod > 0 ? 'down' : 'same';
  const horizontal = dGroup < 0 ? 'left' : dGroup > 0 ? 'right' : 'same';

  const parts = [];
  if (vertical === 'up') parts.push('más arriba');
  else if (vertical === 'down') parts.push('más abajo');

  if (horizontal === 'left') parts.push('más a la izquierda');
  else if (horizontal === 'right') parts.push('más a la derecha');

  let text;
  if (dPeriod === 0 && dGroup !== 0) {
    text = `Mismo periodo, ${parts[0]}`;
  } else if (dGroup === 0 && dPeriod !== 0) {
    text = `Mismo grupo, ${parts[0]}`;
  } else {
    text = `Busca ${parts.join(' y ')}`;
  }

  return Object.freeze({
    vertical,
    horizontal,
    dPeriod,
    dGroup,
    text,
  });
}

/**
 * Valida y normaliza un valor contra un enum.
 */
function normalizeOption(value, enumObj, fallback) {
  return Object.values(enumObj).includes(value) ? value : fallback;
}

/**
 * Crea una instancia de partida del juego de la Tabla Periódica.
 * @param {Object} [initialOptions]
 * @param {string} [initialOptions.mode='relaxed']
 * @param {string} [initialOptions.difficulty='normal']
 * @param {string} [initialOptions.scope='all']
 * @param {number} [initialOptions.maxLives=5]
 * @param {() => number} [initialOptions.rng=Math.random]
 * @param {Array} [initialOptions.orderedElements] - Lista fija para pruebas deterministas
 */
function createGame(initialOptions = {}) {
  let config = {
    mode: MODES.relaxed,
    difficulty: DIFFICULTIES.normal,
    scope: SCOPES.all,
    maxLives: DEFAULT_CHALLENGE_LIVES,
    rng: Math.random,
  };

  let status = 'playing';
  let queue = [];
  let placed = {};
  let playableKeys = [];
  let playableKeySet = new Set();
  let totalElements = 0;

  let score = 0;
  let streak = 0;
  let maxStreak = 0;
  let mistakes = 0;
  let attempts = 0;
  let lives = null;
  let maxLives = null;
  let hintsUsed = 0;
  let currentHintLevel = 0;
  let hintInfo = null;
  let lastFeedback = null;

  function init(options = {}) {
    config = {
      mode: normalizeOption(options.mode ?? config.mode, MODES, MODES.relaxed),
      difficulty: normalizeOption(
        options.difficulty ?? config.difficulty,
        DIFFICULTIES,
        DIFFICULTIES.normal
      ),
      scope: normalizeOption(options.scope ?? config.scope, SCOPES, SCOPES.all),
      maxLives:
        typeof options.maxLives === 'number' && options.maxLives > 0
          ? Math.floor(options.maxLives)
          : config.maxLives,
      rng: typeof options.rng === 'function' ? options.rng : config.rng,
    };

    const hasCustomOrder = Array.isArray(options.orderedElements);
    const pool = hasCustomOrder
      ? [...options.orderedElements]
      : getElementsForScope(config.scope);

    queue = hasCustomOrder ? [...pool] : shuffle(pool, config.rng);
    placed = {};
    playableKeys = pool.map((el) => coordKey(el.period, el.group));
    playableKeySet = new Set(playableKeys);
    totalElements = pool.length;

    status = totalElements === 0 ? 'won' : 'playing';
    score = 0;
    streak = 0;
    maxStreak = 0;
    mistakes = 0;
    attempts = 0;

    if (config.mode === MODES.challenge) {
      maxLives = config.maxLives;
      lives = config.maxLives;
    } else {
      maxLives = null;
      lives = null;
    }

    hintsUsed = 0;
    currentHintLevel = 0;
    hintInfo = null;
    lastFeedback = null;
  }

  function getCurrentElement() {
    return queue.length > 0 ? queue[0] : null;
  }

  function getState() {
    const placedCount = Object.keys(placed).length;
    const accuracy = attempts === 0 ? 100 : Math.round((placedCount / attempts) * 100);

    return {
      status,
      mode: config.mode,
      difficulty: config.difficulty,
      scope: config.scope,
      currentElement: getCurrentElement(),
      upcomingElements: queue.slice(1, 4),
      placed: { ...placed },
      playableKeys: [...playableKeys],
      placedCount,
      totalElements,
      remainingCount: queue.length,
      score,
      streak,
      maxStreak,
      mistakes,
      attempts,
      accuracy,
      lives,
      maxLives,
      hintsUsed,
      currentHintLevel,
      hintInfo: hintInfo ? { ...hintInfo } : null,
      lastFeedback: lastFeedback ? { ...lastFeedback } : null,
    };
  }

  function placeAt(period, group) {
    if (status !== 'playing') {
      return { ok: false, reason: 'not-playing', state: getState() };
    }

    const current = getCurrentElement();
    if (!current) {
      return { ok: false, reason: 'no-element', state: getState() };
    }

    const key = coordKey(period, group);
    if (!playableKeySet.has(key)) {
      return { ok: false, reason: 'invalid-cell', period, group, state: getState() };
    }

    if (Object.prototype.hasOwnProperty.call(placed, key)) {
      return { ok: false, reason: 'occupied', period, group, state: getState() };
    }

    attempts += 1;

    if (current.period === period && current.group === group) {
      placed[key] = current;
      streak += 1;
      if (streak > maxStreak) {
        maxStreak = streak;
      }

      // Puntuación: 100 base menos penalización por pistas usadas en este elemento (mín. 25)
      const basePoints = Math.max(25, 100 - currentHintLevel * 25);
      let pointsEarned;
      if (config.mode === MODES.challenge) {
        const multiplier = 1 + Math.min(streak - 1, 10) * 0.2;
        pointsEarned = Math.round(basePoints * multiplier);
      } else {
        const streakBonus = Math.min(streak - 1, 5) * 10;
        pointsEarned = basePoints + streakBonus;
      }

      score += pointsEarned;
      queue.shift();
      currentHintLevel = 0;
      hintInfo = null;

      if (queue.length === 0) {
        status = 'won';
      }

      lastFeedback = {
        type: 'correct',
        period,
        group,
        element: current,
        pointsEarned,
        streak,
        message: `¡Correcto! ${current.symbol} (${current.name}) +${pointsEarned} pts`,
      };

      return {
        ok: true,
        correct: true,
        element: current,
        period,
        group,
        pointsEarned,
        status,
        state: getState(),
      };
    }

    // Colocación incorrecta
    mistakes += 1;
    streak = 0;

    const samePeriod = current.period === period;
    const sameGroup = current.group === group;
    const manhattanDistance = Math.abs(current.period - period) + Math.abs(current.group - group);
    const directionHint = buildDirectionHint(current.period, current.group, period, group);

    if (config.mode === MODES.challenge) {
      lives = Math.max(0, lives - 1);
      if (lives <= 0) {
        status = 'lost';
      }
    }

    lastFeedback = {
      type: 'incorrect',
      period,
      group,
      element: current,
      samePeriod,
      sameGroup,
      manhattanDistance,
      directionHint,
      lives,
      message: `No es ahí. ${directionHint.text}.`,
    };

    return {
      ok: true,
      correct: false,
      element: current,
      period,
      group,
      samePeriod,
      sameGroup,
      manhattanDistance,
      directionHint,
      status,
      state: getState(),
    };
  }

  function useHint() {
    if (status !== 'playing') {
      return { ok: false, reason: 'not-playing', state: getState() };
    }

    const current = getCurrentElement();
    if (!current) {
      return { ok: false, reason: 'no-element', state: getState() };
    }

    if (currentHintLevel >= 3) {
      return {
        ok: false,
        reason: 'max-hint',
        hintLevel: currentHintLevel,
        hintInfo: hintInfo ? { ...hintInfo } : null,
        state: getState(),
      };
    }

    currentHintLevel += 1;
    hintsUsed += 1;

    const categoryMeta = CATEGORIES[current.category];
    const categoryName = categoryMeta ? categoryMeta.name : current.category;

    if (currentHintLevel === 1) {
      hintInfo = {
        level: 1,
        period: current.period,
        group: null,
        key: null,
        category: null,
        categoryName: null,
        message: `Pista 1: Está en el Periodo ${current.period} (fila ${current.period}).`,
      };
    } else if (currentHintLevel === 2) {
      hintInfo = {
        level: 2,
        period: current.period,
        group: current.group,
        key: null,
        category: null,
        categoryName: null,
        message: `Pista 2: Periodo ${current.period}, Grupo ${current.group}.`,
      };
    } else {
      hintInfo = {
        level: 3,
        period: current.period,
        group: current.group,
        key: coordKey(current.period, current.group),
        category: current.category,
        categoryName,
        message: `Pista 3: Casilla (P${current.period}, G${current.group}) — Familia: ${categoryName}.`,
      };
    }

    lastFeedback = {
      type: 'hint',
      level: currentHintLevel,
      hintInfo: { ...hintInfo },
      message: hintInfo.message,
    };

    return {
      ok: true,
      hintLevel: currentHintLevel,
      hintInfo: { ...hintInfo },
      state: getState(),
    };
  }

  function deferCurrent() {
    if (status !== 'playing') {
      return { ok: false, reason: 'not-playing', state: getState() };
    }

    if (queue.length <= 1) {
      return { ok: false, reason: 'last-element', state: getState() };
    }

    const deferred = queue.shift();
    queue.push(deferred);
    currentHintLevel = 0;
    hintInfo = null;

    if (config.mode === MODES.challenge) {
      streak = 0;
    }

    lastFeedback = {
      type: 'deferred',
      element: deferred,
      message: `Elemento pospuesto al final de la cola.`,
    };

    return {
      ok: true,
      deferred,
      state: getState(),
    };
  }

  function restart(newOptions = {}) {
    init(newOptions);
    return getState();
  }

  init(initialOptions);

  return {
    getState,
    placeAt,
    useHint,
    deferCurrent,
    restart,
  };
}

return {
  MODES,
  DIFFICULTIES,
  SCOPES,
  MODE_LABELS,
  DIFFICULTY_LABELS,
  SCOPE_LABELS,
  DEFAULT_CHALLENGE_LIVES,
  coordKey,
  getElementsForScope,
  createGame,
};
});
