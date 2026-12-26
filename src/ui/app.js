/**
 * Capa de interfaz del prototipo jugable de la Tabla Periódica.
 * Optimizada para 60fps estables: delegación de eventos, diffing incremental
 * del DOM, cronómetro sin deriva con visibilitychange y cero forced reflows.
 */

(function () {
  'use strict';

  const {
    PERIODS,
    GROUPS,
    CATEGORIES,
    isValidCell,
    isExcludedSlot,
  } = window.TablaPeriodica.Elements;
  const {
    createGame,
    coordKey,
    getElementsForScope,
    MODES,
    DIFFICULTIES,
    SCOPES,
  } = window.TablaPeriodica.Engine;

  const FAMILY_ORDER = [
    'alkali-metal',
    'alkaline-earth',
    'transition-metal',
    'post-transition',
    'metalloid',
    'nonmetal',
    'halogen',
    'noble-gas',
  ];

  const MODE_LABELS = {
    [MODES.relaxed]: 'Relajado',
    [MODES.challenge]: 'Reto',
  };

  const DIFFICULTY_LABELS = {
    [DIFFICULTIES.easy]: 'Fácil',
    [DIFFICULTIES.normal]: 'Normal',
    [DIFFICULTIES.hard]: 'Difícil',
  };

  const SCOPE_LABELS = {
    [SCOPES.all]: '88',
    [SCOPES.periods1to4]: '36',
    [SCOPES.mainGroups]: '50',
  };

  const isTouchPrimary =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none), (pointer: coarse)').matches;

  const DEFAULT_FEEDBACK_TEXT = isTouchPrimary
    ? 'Toca la casilla correcta en la tabla periódica.'
    : 'Coloca el elemento en su casilla correcta haciendo clic o arrastrando la ficha.';

  const dom = {
    settingsWrap: document.querySelector('.settings-wrap'),
    btnSettings: document.getElementById('btn-settings'),
    settingsSummary: document.getElementById('settings-summary'),
    settingsPopover: document.getElementById('settings-popover'),
    btnRestart: document.getElementById('btn-restart'),

    hudProgress: document.getElementById('hud-progress'),
    hudProgressFill: document.getElementById('hud-progress-fill'),
    progressTrack: document.querySelector('.progress-track'),
    hudScore: document.getElementById('hud-score'),
    hudStreak: document.getElementById('hud-streak'),
    hudAccuracy: document.getElementById('hud-accuracy'),
    hudLivesWrap: document.getElementById('hud-lives-wrap'),
    hudLives: document.getElementById('hud-lives'),
    hudTimer: document.getElementById('hud-timer'),

    activeCard: document.getElementById('active-card'),
    activeNumber: document.getElementById('active-number'),
    activeSymbol: document.getElementById('active-symbol'),
    activeName: document.getElementById('active-name'),
    dragHint: document.querySelector('.drag-hint'),
    queuePreview: document.getElementById('queue-preview'),

    btnHint: document.getElementById('btn-hint'),
    hintPips: document.getElementById('hint-pips'),
    btnDefer: document.getElementById('btn-defer'),
    feedbackBanner: document.getElementById('feedback-banner'),
    feedbackText: document.getElementById('feedback-text'),

    board: document.getElementById('periodic-board'),
    familyLegend: document.getElementById('family-legend'),

    endModal: document.getElementById('end-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalSubtitle: document.getElementById('modal-subtitle'),
    statPlaced: document.getElementById('stat-placed'),
    statScore: document.getElementById('stat-score'),
    statAccuracy: document.getElementById('stat-accuracy'),
    statMaxStreak: document.getElementById('stat-max-streak'),
    statMistakes: document.getElementById('stat-mistakes'),
    statHints: document.getElementById('stat-hints'),
    statTime: document.getElementById('stat-time'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnCloseModal: document.getElementById('btn-close-modal'),
  };

  // Nodos estáticos cacheados una sola vez
  const settingsButtons = dom.settingsPopover
    ? Array.from(dom.settingsPopover.querySelectorAll('.seg-btn'))
    : [];
  const hintPipNodes = dom.hintPips
    ? Array.from(dom.hintPips.querySelectorAll('.hint-pip'))
    : [];

  // Mapas del tablero y leyenda
  const cellMap = new Map();
  const cellStateCache = new Map();
  const groupHeaderMap = new Map();
  const periodHeaderMap = new Map();
  const familyChipMap = new Map();

  // Pool reutilizable de tarjetas de cola (máx. 3) + mensaje vacío
  const queueCardPool = [];
  let queueEmptyEl = null;

  let selectedMode = MODES.relaxed;
  let selectedDifficulty = DIFFICULTIES.normal;
  let selectedScope = SCOPES.all;

  let game = createGame({
    mode: selectedMode,
    difficulty: selectedDifficulty,
    scope: selectedScope,
  });

  // Estado UI ligero para evitar llamadas innecesarias a game.getState()
  let currentGameStatus = 'playing';
  let activeDragCell = null;
  let activeHighlightCategory = null;
  let modalShownForCurrentRun = false;
  let runGeneration = 0;

  // Caches de diffing incremental
  const prevHud = {
    progressText: null,
    progressTransform: null,
    progressPct: null,
    scoreText: null,
    streakText: null,
    accuracyText: null,
    isChallenge: null,
    livesText: null,
    livesAria: null,
    hintLevel: null,
    btnHintDisabled: null,
    btnDeferDisabled: null,
  };

  const prevActivePiece = {
    isPlaying: null,
    numberText: null,
    symbolText: null,
    nameText: null,
  };

  let prevQueueSignature = null;
  let prevFeedbackType = null;
  let prevFeedbackMessage = null;

  let cachedPlayableScope = null;
  let cachedPlayableSet = null;
  let prevHintPeriod = null;
  let prevHintGroup = null;

  let cachedLegendScope = null;
  let cachedFamilyTotals = null;
  let prevLegendKey = null;

  // Animaciones de casillas (timers y rAFs cancelables, cero forced reflow)
  const cellAnimationTimers = new Map();
  const cellAnimationFrames = new Map();

  // Cronómetro basado en Date.now() + visibilitychange (sin deriva ni consumo en segundo plano)
  let timerRunning = false;
  let timerElapsedMs = 0;
  let timerStartedAt = 0;
  let timerTimeoutId = null;
  let lastRenderedTimeText = '';

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function getElapsedMs() {
    if (timerRunning && !document.hidden && timerStartedAt > 0) {
      return timerElapsedMs + Math.max(0, Date.now() - timerStartedAt);
    }
    return timerElapsedMs;
  }

  function getElapsedSeconds() {
    return Math.floor(getElapsedMs() / 1000);
  }

  function updateTimerDisplay() {
    const formatted = formatTime(getElapsedSeconds());
    if (formatted !== lastRenderedTimeText) {
      lastRenderedTimeText = formatted;
      dom.hudTimer.textContent = formatted;
    }
  }

  function clearScheduledTick() {
    if (timerTimeoutId !== null) {
      window.clearTimeout(timerTimeoutId);
      timerTimeoutId = null;
    }
  }

  function scheduleNextTick() {
    clearScheduledTick();
    if (!timerRunning || document.hidden) return;
    const msIntoSecond = getElapsedMs() % 1000;
    const delay = Math.max(40, 1000 - msIntoSecond + 8);
    timerTimeoutId = window.setTimeout(() => {
      timerTimeoutId = null;
      if (!timerRunning || document.hidden) return;
      updateTimerDisplay();
      scheduleNextTick();
    }, delay);
  }

  function startTimer() {
    clearScheduledTick();
    timerElapsedMs = 0;
    timerRunning = true;
    timerStartedAt = document.hidden ? 0 : Date.now();
    updateTimerDisplay();
    scheduleNextTick();
  }

  function stopTimer() {
    if (timerRunning && !document.hidden && timerStartedAt > 0) {
      timerElapsedMs += Math.max(0, Date.now() - timerStartedAt);
    }
    timerRunning = false;
    timerStartedAt = 0;
    clearScheduledTick();
    updateTimerDisplay();
  }

  function handleVisibilityChange() {
    if (!timerRunning) return;
    if (document.hidden) {
      if (timerStartedAt > 0) {
        timerElapsedMs += Math.max(0, Date.now() - timerStartedAt);
        timerStartedAt = 0;
      }
      clearScheduledTick();
    } else {
      timerStartedAt = Date.now();
      updateTimerDisplay();
      scheduleNextTick();
    }
  }

  /**
   * Construye la cuadrícula estática de 18x7 con encabezados una sola vez
   * dentro de un DocumentFragment para un único reflow inicial.
   */
  function buildBoard() {
    dom.board.textContent = '';
    cellMap.clear();
    cellStateCache.clear();
    groupHeaderMap.clear();
    periodHeaderMap.clear();
    prevHintPeriod = null;
    prevHintGroup = null;

    const fragment = document.createDocumentFragment();

    // Esquina superior izquierda
    const corner = document.createElement('div');
    corner.className = 'header-cell header-corner';
    corner.setAttribute('aria-hidden', 'true');
    fragment.appendChild(corner);

    // Encabezados de grupo (1..18)
    for (let g = 1; g <= GROUPS; g += 1) {
      const gh = document.createElement('div');
      gh.className = 'header-cell header-group';
      gh.textContent = String(g);
      gh.title = `Grupo ${g}`;
      groupHeaderMap.set(g, gh);
      fragment.appendChild(gh);
    }

    // Filas de periodo (1..7)
    for (let p = 1; p <= PERIODS; p += 1) {
      const ph = document.createElement('div');
      ph.className = 'header-cell header-period';
      ph.textContent = String(p);
      ph.title = `Periodo ${p}`;
      periodHeaderMap.set(p, ph);
      fragment.appendChild(ph);

      for (let g = 1; g <= GROUPS; g += 1) {
        const cell = document.createElement('div');
        cell.dataset.period = String(p);
        cell.dataset.group = String(g);

        const excluded = isExcludedSlot(p, g);
        if (excluded) {
          cell.className = 'cell cell--excluded';
          cell.textContent = excluded.label;
          cell.title = excluded.title;
          cell.setAttribute('aria-disabled', 'true');
        } else if (!isValidCell(p, g)) {
          cell.className = 'cell cell--void';
          cell.setAttribute('aria-hidden', 'true');
        } else {
          const key = coordKey(p, g);
          cell.className = 'cell cell--playable';
          cell.setAttribute('role', 'button');
          cell.tabIndex = 0;
          cell.title = `Periodo ${p}, Grupo ${g}`;
          cell.setAttribute('aria-label', `Periodo ${p}, Grupo ${g} — casilla vacía`);
          cellMap.set(key, cell);
          cellStateCache.set(key, {
            period: p,
            group: g,
            kind: 'playable',
            placedNumber: null,
            hintClass: '',
            tabIndex: 0,
            numSpan: null,
            symSpan: null,
          });
        }

        fragment.appendChild(cell);
      }
    }

    dom.board.appendChild(fragment);
  }

  /**
   * Construye los 8 chips de la leyenda una sola vez para reutilizarlos
   * mediante diffing incremental sin recrear nodos DOM.
   */
  function buildFamilyLegend() {
    if (!dom.familyLegend) return;
    dom.familyLegend.textContent = '';
    familyChipMap.clear();

    const fragment = document.createDocumentFragment();
    for (const key of FAMILY_ORDER) {
      const info = CATEGORIES[key];

      const item = document.createElement('div');
      item.className = 'family-chip';
      item.dataset.category = key;
      item.tabIndex = 0;

      const dot = document.createElement('span');
      dot.className = 'family-chip__dot';
      dot.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.className = 'family-chip__name';
      label.textContent = info ? info.shortName : key;

      const count = document.createElement('span');
      count.className = 'family-chip__count';
      count.textContent = '0/0';

      item.appendChild(dot);
      item.appendChild(label);
      item.appendChild(count);
      fragment.appendChild(item);

      familyChipMap.set(key, {
        item,
        countEl: count,
        name: info ? info.name : key,
        prevPlaced: -1,
        prevTotal: -1,
        prevEmpty: false,
        prevComplete: false,
      });
    }

    dom.familyLegend.appendChild(fragment);
  }

  function renderActivePiece(state) {
    const el = state.currentElement;
    const isPlaying = state.status === 'playing' && Boolean(el);

    let numberText;
    let symbolText;
    let nameText;

    if (!el) {
      numberText = '';
      symbolText = state.status === 'won' ? '✓' : '✕';
      nameText = state.status === 'won' ? '¡Completado!' : 'Fin de partida';
    } else {
      numberText = state.difficulty === DIFFICULTIES.easy ? String(el.number) : '';
      symbolText = el.symbol;
      nameText = state.difficulty === DIFFICULTIES.hard ? '' : el.name;
    }

    if (prevActivePiece.isPlaying !== isPlaying) {
      prevActivePiece.isPlaying = isPlaying;
      dom.activeCard.draggable = isPlaying && !isTouchPrimary;
      dom.activeCard.classList.toggle('is-inactive', !isPlaying);
    }
    if (prevActivePiece.numberText !== numberText) {
      prevActivePiece.numberText = numberText;
      dom.activeNumber.textContent = numberText;
    }
    if (prevActivePiece.symbolText !== symbolText) {
      prevActivePiece.symbolText = symbolText;
      dom.activeSymbol.textContent = symbolText;
    }
    if (prevActivePiece.nameText !== nameText) {
      prevActivePiece.nameText = nameText;
      dom.activeName.textContent = nameText;
    }
  }

  function getPooledQueueCard(index) {
    let entry = queueCardPool[index];
    if (!entry) {
      const card = document.createElement('div');
      card.className = 'queue-card';

      const num = document.createElement('span');
      num.className = 'queue-card__number';

      const sym = document.createElement('span');
      sym.className = 'queue-card__symbol';

      const name = document.createElement('span');
      name.className = 'queue-card__name';

      card.appendChild(num);
      card.appendChild(sym);
      card.appendChild(name);

      entry = {
        card,
        num,
        sym,
        name,
        numVisible: true,
        nameVisible: true,
        prevNum: '',
        prevSym: '',
        prevName: '',
      };
      queueCardPool[index] = entry;
    }
    return entry;
  }

  function renderQueue(state) {
    const upcoming = state.upcomingElements;
    const isEmpty = upcoming.length === 0;
    const signature = isEmpty
      ? `empty:${state.status === 'playing' ? 'last' : 'done'}`
      : `${state.difficulty}|${upcoming.map((el) => el.number).join(',')}`;

    if (signature === prevQueueSignature) return;
    prevQueueSignature = signature;

    if (isEmpty) {
      if (!queueEmptyEl) {
        queueEmptyEl = document.createElement('span');
        queueEmptyEl.className = 'queue-empty';
      }
      queueEmptyEl.textContent =
        state.status === 'playing' ? 'Último elemento' : 'Cola vacía';
      if (dom.queuePreview.childNodes.length !== 1 || dom.queuePreview.firstChild !== queueEmptyEl) {
        dom.queuePreview.replaceChildren(queueEmptyEl);
      }
      return;
    }

    const showNumber = state.difficulty === DIFFICULTIES.easy;
    const showName = state.difficulty !== DIFFICULTIES.hard;
    const activeNodes = [];

    for (let i = 0; i < upcoming.length; i += 1) {
      const el = upcoming[i];
      const entry = getPooledQueueCard(i);

      if (entry.numVisible !== showNumber) {
        entry.numVisible = showNumber;
        entry.num.classList.toggle('hidden', !showNumber);
      }
      if (showNumber) {
        const numText = String(el.number);
        if (entry.prevNum !== numText) {
          entry.prevNum = numText;
          entry.num.textContent = numText;
        }
      }

      if (entry.prevSym !== el.symbol) {
        entry.prevSym = el.symbol;
        entry.sym.textContent = el.symbol;
      }

      if (entry.nameVisible !== showName) {
        entry.nameVisible = showName;
        entry.name.classList.toggle('hidden', !showName);
      }
      if (showName && entry.prevName !== el.name) {
        entry.prevName = el.name;
        entry.name.textContent = el.name;
      }

      activeNodes.push(entry.card);
    }

    // Reemplaza hijos solo si cambió la cantidad o el primer nodo (ej. al salir de estado vacío)
    let needsReplace = dom.queuePreview.childNodes.length !== activeNodes.length;
    if (!needsReplace) {
      for (let i = 0; i < activeNodes.length; i += 1) {
        if (dom.queuePreview.childNodes[i] !== activeNodes[i]) {
          needsReplace = true;
          break;
        }
      }
    }
    if (needsReplace) {
      dom.queuePreview.replaceChildren(...activeNodes);
    }
  }

  function renderHud(state) {
    const progressText = `${state.placedCount}/${state.totalElements}`;
    if (prevHud.progressText !== progressText) {
      prevHud.progressText = progressText;
      dom.hudProgress.textContent = progressText;
    }

    const progressRatio =
      state.totalElements > 0 ? state.placedCount / state.totalElements : 0;
    const progressTransform = `scaleX(${progressRatio.toFixed(4)})`;
    if (dom.hudProgressFill && prevHud.progressTransform !== progressTransform) {
      prevHud.progressTransform = progressTransform;
      dom.hudProgressFill.style.transform = progressTransform;
    }

    const progressPct = String(Math.round(progressRatio * 100));
    if (dom.progressTrack && prevHud.progressPct !== progressPct) {
      prevHud.progressPct = progressPct;
      dom.progressTrack.setAttribute('aria-valuenow', progressPct);
    }

    const scoreText = String(state.score);
    if (prevHud.scoreText !== scoreText) {
      prevHud.scoreText = scoreText;
      dom.hudScore.textContent = scoreText;
    }

    const streakText = String(state.streak);
    if (prevHud.streakText !== streakText) {
      prevHud.streakText = streakText;
      dom.hudStreak.textContent = streakText;
    }

    const accuracyText = `${state.accuracy}%`;
    if (prevHud.accuracyText !== accuracyText) {
      prevHud.accuracyText = accuracyText;
      dom.hudAccuracy.textContent = accuracyText;
    }

    const isChallenge = state.mode === MODES.challenge;
    if (prevHud.isChallenge !== isChallenge) {
      prevHud.isChallenge = isChallenge;
      dom.hudLivesWrap.classList.toggle('hidden', !isChallenge);
    }

    if (isChallenge) {
      const filled = '♥'.repeat(state.lives ?? 0);
      const empty = '♡'.repeat(Math.max(0, (state.maxLives ?? 0) - (state.lives ?? 0)));
      const livesText = filled + empty;
      if (prevHud.livesText !== livesText) {
        prevHud.livesText = livesText;
        dom.hudLives.textContent = livesText;
      }
      const livesAria = `${state.lives} de ${state.maxLives} vidas restantes`;
      if (prevHud.livesAria !== livesAria) {
        prevHud.livesAria = livesAria;
        dom.hudLives.setAttribute('aria-label', livesAria);
      }
    }

    if (prevHud.hintLevel !== state.currentHintLevel) {
      prevHud.hintLevel = state.currentHintLevel;
      for (let i = 0; i < hintPipNodes.length; i += 1) {
        hintPipNodes[i].classList.toggle('is-lit', i < state.currentHintLevel);
      }
      if (dom.hintPips) {
        dom.hintPips.setAttribute(
          'aria-label',
          `Nivel de pista ${state.currentHintLevel} de 3`
        );
      }
    }

    const btnHintDisabled =
      state.status !== 'playing' || state.currentHintLevel >= 3;
    if (prevHud.btnHintDisabled !== btnHintDisabled) {
      prevHud.btnHintDisabled = btnHintDisabled;
      dom.btnHint.disabled = btnHintDisabled;
    }

    const btnDeferDisabled =
      state.status !== 'playing' || state.remainingCount <= 1;
    if (prevHud.btnDeferDisabled !== btnDeferDisabled) {
      prevHud.btnDeferDisabled = btnDeferDisabled;
      dom.btnDefer.disabled = btnDeferDisabled;
    }
  }

  function renderFeedback(state) {
    const fb = state.lastFeedback;
    const nextType = fb ? fb.type : 'neutral';
    const nextMessage = fb ? fb.message : DEFAULT_FEEDBACK_TEXT;

    if (prevFeedbackType !== nextType) {
      if (prevFeedbackType) {
        dom.feedbackBanner.classList.remove(`feedback--${prevFeedbackType}`);
      } else {
        dom.feedbackBanner.className = 'status-note';
      }
      dom.feedbackBanner.classList.add(`feedback--${nextType}`);
      prevFeedbackType = nextType;
    }

    if (dom.feedbackText && prevFeedbackMessage !== nextMessage) {
      prevFeedbackMessage = nextMessage;
      dom.feedbackText.textContent = nextMessage;
    }
  }

  function renderBoard(state) {
    if (cachedPlayableScope !== state.scope) {
      cachedPlayableScope = state.scope;
      cachedPlayableSet = new Set(state.playableKeys);
    }

    const hint = state.status === 'playing' ? state.hintInfo : null;
    const nextHintPeriod = hint ? hint.period : null;
    const nextHintGroup = hint ? hint.group : null;

    // Actualizar encabezados con pistas en O(1)
    if (prevHintPeriod !== nextHintPeriod) {
      if (prevHintPeriod !== null) {
        const oldPh = periodHeaderMap.get(prevHintPeriod);
        if (oldPh) oldPh.classList.remove('header-cell--hint');
      }
      if (nextHintPeriod !== null) {
        const newPh = periodHeaderMap.get(nextHintPeriod);
        if (newPh) newPh.classList.add('header-cell--hint');
      }
      prevHintPeriod = nextHintPeriod;
    }

    if (prevHintGroup !== nextHintGroup) {
      if (prevHintGroup !== null) {
        const oldGh = groupHeaderMap.get(prevHintGroup);
        if (oldGh) oldGh.classList.remove('header-cell--hint');
      }
      if (nextHintGroup !== null) {
        const newGh = groupHeaderMap.get(nextHintGroup);
        if (newGh) newGh.classList.add('header-cell--hint');
      }
      prevHintGroup = nextHintGroup;
    }

    const isPlaying = state.status === 'playing';
    const nextPlayableTabIndex = isPlaying ? 0 : -1;

    for (const [key, cell] of cellMap.entries()) {
      const cached = cellStateCache.get(key);
      const p = cached.period;
      const g = cached.group;
      const isPlayableScope = cachedPlayableSet.has(key);

      if (!isPlayableScope) {
        if (cached.kind === 'out-of-scope') continue;

        if (cached.hintClass) {
          cell.classList.remove(cached.hintClass);
          cached.hintClass = '';
        }
        cell.classList.remove('cell--playable', 'cell--placed', 'cell--drag-over');
        cell.classList.add('cell--out-of-scope');
        delete cell.dataset.category;
        if (cell.firstChild) cell.textContent = '';
        cell.title = 'Fuera del alcance seleccionado';
        cell.removeAttribute('role');
        cell.tabIndex = -1;
        cell.setAttribute('aria-disabled', 'true');
        cell.removeAttribute('aria-label');

        cached.kind = 'out-of-scope';
        cached.placedNumber = null;
        cached.tabIndex = -1;
        continue;
      }

      const placedEl = state.placed[key];
      if (placedEl) {
        if (cached.kind === 'placed' && cached.placedNumber === placedEl.number) {
          continue;
        }

        if (cached.hintClass) {
          cell.classList.remove(cached.hintClass);
          cached.hintClass = '';
        }
        cell.classList.remove('cell--playable', 'cell--out-of-scope', 'cell--drag-over');
        cell.classList.add('cell--placed');

        const catName = CATEGORIES[placedEl.category]?.name ?? placedEl.category;
        cell.dataset.category = placedEl.category;

        if (!cached.numSpan) {
          cached.numSpan = document.createElement('span');
          cached.numSpan.className = 'cell__number';
          cached.symSpan = document.createElement('span');
          cached.symSpan.className = 'cell__symbol';
        }
        cached.numSpan.textContent = String(placedEl.number);
        cached.symSpan.textContent = placedEl.symbol;
        if (cached.numSpan.parentNode !== cell) {
          cell.replaceChildren(cached.numSpan, cached.symSpan);
        }

        cell.title = `${placedEl.number} · ${placedEl.name} (${catName})`;
        cell.removeAttribute('role');
        cell.tabIndex = -1;
        cell.setAttribute(
          'aria-label',
          `${placedEl.name} (${placedEl.symbol}), número atómico ${placedEl.number}, ${catName}`
        );
        cell.removeAttribute('aria-disabled');

        cached.kind = 'placed';
        cached.placedNumber = placedEl.number;
        cached.tabIndex = -1;
        continue;
      }

      // Casilla vacía jugable
      let nextHintClass = '';
      if (hint) {
        if (hint.level === 3 && hint.key === key) {
          nextHintClass = 'cell--hint-target';
        } else if (hint.level >= 2 && hint.period === p && hint.group === g) {
          nextHintClass = 'cell--hint-intersection';
        } else if (hint.period === p) {
          nextHintClass = 'cell--hint-period';
        } else if (hint.group === g) {
          nextHintClass = 'cell--hint-group';
        }
      }

      if (cached.kind === 'playable') {
        if (cached.hintClass !== nextHintClass) {
          if (cached.hintClass) cell.classList.remove(cached.hintClass);
          if (nextHintClass) cell.classList.add(nextHintClass);
          cached.hintClass = nextHintClass;
        }
        if (cached.tabIndex !== nextPlayableTabIndex) {
          cell.tabIndex = nextPlayableTabIndex;
          cached.tabIndex = nextPlayableTabIndex;
        }
        continue;
      }

      // Transición desde placed o out-of-scope hacia playable
      cell.classList.remove('cell--placed', 'cell--out-of-scope');
      cell.classList.add('cell--playable');
      if (nextHintClass) {
        cell.classList.add(nextHintClass);
      }
      delete cell.dataset.category;
      if (cell.firstChild) cell.textContent = '';
      cell.title = `Periodo ${p}, Grupo ${g}`;
      cell.setAttribute('role', 'button');
      cell.tabIndex = nextPlayableTabIndex;
      cell.setAttribute('aria-label', `Periodo ${p}, Grupo ${g} — casilla vacía`);
      cell.removeAttribute('aria-disabled');

      cached.kind = 'playable';
      cached.placedNumber = null;
      cached.hintClass = nextHintClass;
      cached.tabIndex = nextPlayableTabIndex;
    }
  }

  /**
   * Reinicia o dispara animaciones de casilla usando requestAnimationFrame
   * sin leer offsetWidth (cero forced reflows).
   */
  function triggerCellAnimation(period, group, className, durationMs) {
    const key = coordKey(period, group);
    const cell = cellMap.get(key);
    if (!cell) return;

    const timerKey = `${key}:${className}`;
    const prevTimer = cellAnimationTimers.get(timerKey);
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
      cellAnimationTimers.delete(timerKey);
    }

    const prevRaf = cellAnimationFrames.get(timerKey);
    if (prevRaf !== undefined) {
      window.cancelAnimationFrame(prevRaf);
      cellAnimationFrames.delete(timerKey);
    }

    const scheduleRemoval = () => {
      const timeoutId = window.setTimeout(() => {
        cell.classList.remove(className);
        cellAnimationTimers.delete(timerKey);
      }, durationMs);
      cellAnimationTimers.set(timerKey, timeoutId);
    };

    if (!cell.classList.contains(className)) {
      cell.classList.add(className);
      scheduleRemoval();
      return;
    }

    // Si ya estaba activa, retiramos y re-aplicamos tras un ciclo de pintado (sin offsetWidth)
    cell.classList.remove(className);
    const raf1 = window.requestAnimationFrame(() => {
      const raf2 = window.requestAnimationFrame(() => {
        cellAnimationFrames.delete(timerKey);
        cell.classList.add(className);
        scheduleRemoval();
      });
      cellAnimationFrames.set(timerKey, raf2);
    });
    cellAnimationFrames.set(timerKey, raf1);
  }

  function clearCellAnimations() {
    for (const timeoutId of cellAnimationTimers.values()) {
      window.clearTimeout(timeoutId);
    }
    cellAnimationTimers.clear();

    for (const rafId of cellAnimationFrames.values()) {
      window.cancelAnimationFrame(rafId);
    }
    cellAnimationFrames.clear();

    if (activeDragCell) {
      activeDragCell.classList.remove('cell--drag-over');
      activeDragCell = null;
    }

    for (const cell of cellMap.values()) {
      cell.classList.remove('cell--just-placed', 'cell--wrong', 'cell--drag-over');
    }
  }

  function openEndModal(state) {
    const isWon = state.status === 'won';
    dom.modalTitle.textContent = isWon ? '¡Tabla completada!' : 'Sin vidas restantes';
    dom.modalSubtitle.textContent = isWon
      ? 'Has ubicado correctamente todos los elementos del alcance seleccionado.'
      : 'Te has quedado sin vidas en modo Reto. ¡Inténtalo de nuevo!';

    dom.statPlaced.textContent = `${state.placedCount}/${state.totalElements}`;
    dom.statScore.textContent = String(state.score);
    dom.statAccuracy.textContent = `${state.accuracy}%`;
    dom.statMaxStreak.textContent = String(state.maxStreak);
    dom.statMistakes.textContent = String(state.mistakes);
    dom.statHints.textContent = String(state.hintsUsed);
    dom.statTime.textContent = formatTime(getElapsedSeconds());

    dom.endModal.classList.remove('hidden');
    dom.btnPlayAgain.focus();
  }

  function closeEndModal(restoreFocus = false) {
    const wasOpen = !dom.endModal.classList.contains('hidden');
    dom.endModal.classList.add('hidden');
    if (restoreFocus && wasOpen && dom.btnRestart) {
      dom.btnRestart.focus();
    }
  }

  function renderFamilyLegend(state) {
    if (!dom.familyLegend) return;

    const legendKey = `${runGeneration}|${state.scope}|${state.placedCount}`;
    if (legendKey === prevLegendKey) return;
    prevLegendKey = legendKey;

    if (cachedLegendScope !== state.scope) {
      cachedLegendScope = state.scope;
      cachedFamilyTotals = {};
      for (const key of FAMILY_ORDER) {
        cachedFamilyTotals[key] = 0;
      }
      const scopeElements = getElementsForScope(state.scope);
      for (const el of scopeElements) {
        if (cachedFamilyTotals[el.category] !== undefined) {
          cachedFamilyTotals[el.category] += 1;
        }
      }
    }

    const placedCounts = {};
    for (const key of FAMILY_ORDER) {
      placedCounts[key] = 0;
    }
    for (const placedEl of Object.values(state.placed)) {
      if (placedCounts[placedEl.category] !== undefined) {
        placedCounts[placedEl.category] += 1;
      }
    }

    for (const key of FAMILY_ORDER) {
      const entry = familyChipMap.get(key);
      if (!entry) continue;

      const total = cachedFamilyTotals[key] || 0;
      const placed = placedCounts[key] || 0;
      if (entry.prevPlaced === placed && entry.prevTotal === total) continue;

      entry.prevPlaced = placed;
      entry.prevTotal = total;

      const isEmptyScope = total === 0;
      const isComplete = total > 0 && placed === total;

      if (entry.prevEmpty !== isEmptyScope) {
        entry.prevEmpty = isEmptyScope;
        entry.item.classList.toggle('family-chip--empty', isEmptyScope);
        entry.item.tabIndex = isEmptyScope ? -1 : 0;
        if (isEmptyScope) {
          entry.item.setAttribute('aria-disabled', 'true');
        } else {
          entry.item.removeAttribute('aria-disabled');
        }
      }

      if (entry.prevComplete !== isComplete) {
        entry.prevComplete = isComplete;
        entry.item.classList.toggle('family-chip--complete', isComplete);
      }

      const labelText = `${entry.name}: ${placed} de ${total} colocados`;
      entry.item.title = labelText;
      entry.item.setAttribute('aria-label', labelText);
      entry.countEl.textContent = `${placed}/${total}`;
    }
  }

  function render(providedState) {
    const state = providedState || game.getState();
    currentGameStatus = state.status;

    renderHud(state);
    renderActivePiece(state);
    renderQueue(state);
    renderFeedback(state);
    renderBoard(state);
    renderFamilyLegend(state);

    if (state.status !== 'playing') {
      stopTimer();
      if (!modalShownForCurrentRun) {
        modalShownForCurrentRun = true;
        openEndModal(state);
      }
    }
  }

  function handlePlace(period, group) {
    const result = game.placeAt(period, group);
    if (!result.ok) return;

    render(result.state);

    if (result.correct) {
      triggerCellAnimation(period, group, 'cell--just-placed', 500);
    } else {
      triggerCellAnimation(period, group, 'cell--wrong', 400);
    }
  }

  function setHighlightCategory(category) {
    const nextCategory = category || null;
    if (activeHighlightCategory === nextCategory) return;
    activeHighlightCategory = nextCategory;

    if (nextCategory) {
      dom.board.dataset.highlightCategory = nextCategory;
    } else {
      delete dom.board.dataset.highlightCategory;
    }
  }

  function syncSettingsUI() {
    for (let i = 0; i < settingsButtons.length; i += 1) {
      const btn = settingsButtons[i];
      const setting = btn.dataset.setting;
      const value = btn.dataset.value;
      const isSelected =
        (setting === 'mode' && value === selectedMode) ||
        (setting === 'difficulty' && value === selectedDifficulty) ||
        (setting === 'scope' && value === selectedScope);
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      btn.classList.toggle('is-active', isSelected);
    }

    if (dom.settingsSummary) {
      const modeLabel = MODE_LABELS[selectedMode] || selectedMode;
      const diffLabel = DIFFICULTY_LABELS[selectedDifficulty] || selectedDifficulty;
      const scopeLabel = SCOPE_LABELS[selectedScope] || selectedScope;
      dom.settingsSummary.textContent = `${modeLabel} · ${diffLabel} · ${scopeLabel}`;
    }
  }

  function isSettingsOpen() {
    return Boolean(dom.settingsPopover && !dom.settingsPopover.classList.contains('hidden'));
  }

  const mobilePopoverMedia =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 640px)')
      : null;
  let popoverPositionRaf = null;

  function syncSettingsPopoverPosition() {
    if (!dom.settingsPopover || !dom.btnSettings) return;
    if (!mobilePopoverMedia || !mobilePopoverMedia.matches) {
      dom.settingsPopover.style.removeProperty('--popover-top');
      return;
    }
    const rect = dom.btnSettings.getBoundingClientRect();
    const minTop = 12;
    const maxTop = Math.max(minTop, window.innerHeight - 180);
    const computedTop = Math.round(Math.min(maxTop, Math.max(minTop, rect.bottom + 8)));
    dom.settingsPopover.style.setProperty('--popover-top', `${computedTop}px`);
  }

  function schedulePopoverPositionSync() {
    if (popoverPositionRaf !== null) return;
    popoverPositionRaf = window.requestAnimationFrame(() => {
      popoverPositionRaf = null;
      if (isSettingsOpen()) {
        syncSettingsPopoverPosition();
      }
    });
  }

  function openSettingsPopover() {
    if (!dom.settingsPopover || !dom.btnSettings) return;
    syncSettingsPopoverPosition();
    dom.settingsPopover.classList.remove('hidden');
    dom.btnSettings.setAttribute('aria-expanded', 'true');
    window.addEventListener('resize', schedulePopoverPositionSync, { passive: true });
    window.addEventListener('scroll', schedulePopoverPositionSync, { passive: true });
  }

  function closeSettingsPopover(restoreFocus = false) {
    if (!dom.settingsPopover || !dom.btnSettings) return;
    const wasOpen = isSettingsOpen();
    dom.settingsPopover.classList.add('hidden');
    dom.btnSettings.setAttribute('aria-expanded', 'false');
    window.removeEventListener('resize', schedulePopoverPositionSync);
    window.removeEventListener('scroll', schedulePopoverPositionSync);
    if (popoverPositionRaf !== null) {
      window.cancelAnimationFrame(popoverPositionRaf);
      popoverPositionRaf = null;
    }
    if (restoreFocus && wasOpen) {
      dom.btnSettings.focus();
    }
  }

  function toggleSettingsPopover() {
    if (isSettingsOpen()) {
      closeSettingsPopover(false);
    } else {
      openSettingsPopover();
    }
  }

  function applySettingChange(setting, value) {
    let changed = false;
    if (setting === 'mode' && value && value !== selectedMode) {
      selectedMode = value;
      changed = true;
    } else if (setting === 'difficulty' && value && value !== selectedDifficulty) {
      selectedDifficulty = value;
      changed = true;
    } else if (setting === 'scope' && value && value !== selectedScope) {
      selectedScope = value;
      changed = true;
    }

    if (!changed) return;
    syncSettingsUI();
    handleRestart();
  }

  function handleRestart() {
    runGeneration += 1;
    modalShownForCurrentRun = false;
    setHighlightCategory(null);
    clearCellAnimations();
    closeEndModal();
    const nextState = game.restart({
      mode: selectedMode,
      difficulty: selectedDifficulty,
      scope: selectedScope,
    });
    startTimer();
    render(nextState);
  }

  function bindEvents() {
    // Pausar/reanudar cronómetro al ocultar/mostrar pestaña
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Configuración (popover + delegación en #settings-popover)
    if (dom.btnSettings) {
      dom.btnSettings.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleSettingsPopover();
      });
    }

    if (dom.settingsPopover) {
      dom.settingsPopover.addEventListener('click', (event) => {
        const btn = event.target.closest('.seg-btn');
        if (!btn) return;
        applySettingChange(btn.dataset.setting, btn.dataset.value);
      });

      dom.settingsPopover.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const btn = event.target.closest('.seg-btn');
        if (!btn) return;
        const group = btn.closest('[role="radiogroup"]');
        if (!group) return;
        const radios = Array.from(group.querySelectorAll('.seg-btn'));
        const idx = radios.indexOf(btn);
        if (idx === -1 || radios.length < 2) return;
        event.preventDefault();
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        const nextBtn = radios[(idx + delta + radios.length) % radios.length];
        nextBtn.focus();
        applySettingChange(nextBtn.dataset.setting, nextBtn.dataset.value);
      });
    }

    document.addEventListener('click', (event) => {
      if (!isSettingsOpen()) return;
      if (dom.settingsWrap && dom.settingsWrap.contains(event.target)) return;
      closeSettingsPopover(false);
    });

    dom.btnRestart.addEventListener('click', () => {
      closeSettingsPopover(false);
      handleRestart();
    });

    // Acciones de turno
    dom.btnHint.addEventListener('click', () => {
      const res = game.useHint();
      if (res.ok) render(res.state);
    });

    dom.btnDefer.addEventListener('click', () => {
      const res = game.deferCurrent();
      if (res.ok) render(res.state);
    });

    // Modal
    dom.btnPlayAgain.addEventListener('click', handleRestart);
    dom.btnCloseModal.addEventListener('click', () => closeEndModal(true));

    // Delegación sobre #periodic-board: clic directo y teclado (Enter/Espacio)
    dom.board.addEventListener('click', (event) => {
      const cell = event.target.closest('.cell--playable');
      if (!cell) return;
      handlePlace(Number(cell.dataset.period), Number(cell.dataset.group));
    });

    dom.board.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
      const cell = event.target.closest('.cell--playable');
      if (!cell) return;
      event.preventDefault();
      handlePlace(Number(cell.dataset.period), Number(cell.dataset.group));
    });

    // Delegación sobre #family-legend (resaltado cero-spoilers de fichas colocadas)
    if (dom.familyLegend) {
      dom.familyLegend.addEventListener('mouseover', (event) => {
        const chip = event.target.closest('.family-chip:not(.family-chip--empty)');
        setHighlightCategory(chip ? chip.dataset.category : null);
      });

      dom.familyLegend.addEventListener('mouseout', (event) => {
        const chip = event.target.closest('.family-chip');
        if (!chip) return;
        const related = event.relatedTarget;
        if (related && chip.contains(related)) return;
        const nextChip =
          related && related.closest
            ? related.closest('.family-chip:not(.family-chip--empty)')
            : null;
        setHighlightCategory(nextChip ? nextChip.dataset.category : null);
      });

      dom.familyLegend.addEventListener('mouseleave', () => {
        setHighlightCategory(null);
      });

      dom.familyLegend.addEventListener('focusin', (event) => {
        const chip = event.target.closest('.family-chip:not(.family-chip--empty)');
        setHighlightCategory(chip ? chip.dataset.category : null);
      });

      dom.familyLegend.addEventListener('focusout', (event) => {
        const related = event.relatedTarget;
        const nextChip =
          related && related.closest
            ? related.closest('.family-chip:not(.family-chip--empty)')
            : null;
        setHighlightCategory(nextChip ? nextChip.dataset.category : null);
      });

      if (isTouchPrimary) {
        dom.familyLegend.addEventListener('click', (event) => {
          const chip = event.target.closest('.family-chip:not(.family-chip--empty)');
          if (!chip) {
            setHighlightCategory(null);
            return;
          }
          const cat = chip.dataset.category;
          setHighlightCategory(activeHighlightCategory === cat ? null : cat);
        });
      }
    }

    // Drag & Drop HTML5 con delegación sobre #periodic-board y seguimiento O(1) de celda activa
    dom.activeCard.addEventListener('dragstart', (event) => {
      const state = game.getState();
      if (state.status !== 'playing' || !state.currentElement) {
        event.preventDefault();
        return;
      }
      dom.activeCard.classList.add('is-dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', state.currentElement.symbol);
    });

    dom.activeCard.addEventListener('dragend', () => {
      dom.activeCard.classList.remove('is-dragging');
      if (activeDragCell) {
        activeDragCell.classList.remove('cell--drag-over');
        activeDragCell = null;
      }
    });

    dom.board.addEventListener('dragover', (event) => {
      if (currentGameStatus !== 'playing') return;
      const cell = event.target.closest('.cell--playable');
      if (!cell) {
        if (activeDragCell) {
          activeDragCell.classList.remove('cell--drag-over');
          activeDragCell = null;
        }
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (activeDragCell !== cell) {
        if (activeDragCell) activeDragCell.classList.remove('cell--drag-over');
        cell.classList.add('cell--drag-over');
        activeDragCell = cell;
      }
    });

    dom.board.addEventListener('dragleave', (event) => {
      const cell = event.target.closest('.cell--playable');
      if (!cell) return;
      const related = event.relatedTarget;
      if (related && cell.contains(related)) return;
      cell.classList.remove('cell--drag-over');
      if (activeDragCell === cell) {
        activeDragCell = null;
      }
    });

    dom.board.addEventListener('drop', (event) => {
      if (currentGameStatus !== 'playing') return;
      const cell = event.target.closest('.cell--playable');
      if (!cell) return;
      event.preventDefault();
      cell.classList.remove('cell--drag-over');
      if (activeDragCell === cell) {
        activeDragCell = null;
      }
      handlePlace(Number(cell.dataset.period), Number(cell.dataset.group));
    });

    // Atajos de teclado globales: H (pista), P (posponer), R (reiniciar), Escape (cerrar modal o popover)
    window.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'Tab' && !dom.endModal.classList.contains('hidden')) {
        const focusables = [dom.btnPlayAgain, dom.btnCloseModal].filter(Boolean);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (event.key === 'Escape') {
        if (!dom.endModal.classList.contains('hidden')) {
          closeEndModal(true);
          return;
        }
        if (isSettingsOpen()) {
          event.preventDefault();
          closeSettingsPopover(true);
          return;
        }
      }

      const key = event.key.toLowerCase();
      if (key === 'h') {
        event.preventDefault();
        const res = game.useHint();
        if (res.ok) render(res.state);
      } else if (key === 'p') {
        event.preventDefault();
        const res = game.deferCurrent();
        if (res.ok) render(res.state);
      } else if (key === 'r') {
        event.preventDefault();
        closeSettingsPopover(false);
        handleRestart();
      }
    });
  }

  // Inicialización
  if (isTouchPrimary && dom.dragHint) {
    dom.dragHint.textContent = 'Toca una casilla';
  }
  syncSettingsUI();
  buildBoard();
  buildFamilyLegend();
  bindEvents();
  startTimer();
  render();
})();
