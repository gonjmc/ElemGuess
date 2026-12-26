const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { ELEMENTS, CATEGORIES } = require('../src/data/elements.js');
const {
  createGame,
  coordKey,
  getElementsForScope,
  MODES,
  DIFFICULTIES,
  SCOPES,
  DEFAULT_CHALLENGE_LIVES,
} = require('../src/game/engine.js');

const SAMPLE_ELEMENTS = ELEMENTS.slice(0, 5); // H(1,1), He(1,18), Li(2,1), Be(2,2), B(2,13)

describe('Motor de juego (src/game/engine.js)', () => {
  describe('Creación de partida por modo, dificultad y alcance', () => {
    it('soporta modos relaxed y challenge con vidas correspondientes', () => {
      const relaxed = createGame({ mode: MODES.relaxed });
      const rState = relaxed.getState();
      assert.equal(rState.status, 'playing');
      assert.equal(rState.mode, MODES.relaxed);
      assert.equal(rState.lives, null);
      assert.equal(rState.maxLives, null);

      const challenge = createGame({ mode: MODES.challenge });
      const cState = challenge.getState();
      assert.equal(cState.status, 'playing');
      assert.equal(cState.mode, MODES.challenge);
      assert.equal(cState.lives, DEFAULT_CHALLENGE_LIVES);
      assert.equal(cState.maxLives, DEFAULT_CHALLENGE_LIVES);
    });

    it('soporta dificultades easy, normal y hard', () => {
      for (const difficulty of Object.values(DIFFICULTIES)) {
        const game = createGame({ difficulty });
        assert.equal(game.getState().difficulty, difficulty);
      }
    });

    it('filtra correctamente los alcances all (88), periods1to4 (36) y mainGroups (50)', () => {
      assert.equal(getElementsForScope(SCOPES.all).length, 88);
      assert.equal(getElementsForScope(SCOPES.periods1to4).length, 36);
      assert.equal(getElementsForScope(SCOPES.mainGroups).length, 50);

      const gAll = createGame({ scope: SCOPES.all });
      assert.equal(gAll.getState().totalElements, 88);
      assert.equal(gAll.getState().remainingCount, 88);
      assert.equal(gAll.getState().playableKeys.length, 88);

      const gP14 = createGame({ scope: SCOPES.periods1to4 });
      assert.equal(gP14.getState().totalElements, 36);
      assert.equal(gP14.getState().remainingCount, 36);
      assert.equal(gP14.getState().playableKeys.length, 36);

      const gMain = createGame({ scope: SCOPES.mainGroups });
      assert.equal(gMain.getState().totalElements, 50);
      assert.equal(gMain.getState().remainingCount, 50);
      assert.equal(gMain.getState().playableKeys.length, 50);
    });
  });

  describe('Colocación correcta', () => {
    it('actualiza placed, score, streak, maxStreak, accuracy, avanza cola y reinicia pista', () => {
      const game = createGame({
        mode: MODES.relaxed,
        orderedElements: SAMPLE_ELEMENTS,
      });

      // Usar pista nivel 1 antes de colocar H para verificar que luego se reinicia
      const hintRes = game.useHint();
      assert.equal(hintRes.ok, true);
      assert.equal(game.getState().currentHintLevel, 1);

      const h = SAMPLE_ELEMENTS[0]; // H (1, 1)
      const res1 = game.placeAt(h.period, h.group);

      assert.equal(res1.ok, true);
      assert.equal(res1.correct, true);
      assert.equal(res1.pointsEarned, 75); // 100 - 1*25, streak=1 -> bonus 0
      assert.equal(res1.state.placedCount, 1);
      assert.equal(res1.state.placed[coordKey(1, 1)], h);
      assert.equal(res1.state.score, 75);
      assert.equal(res1.state.streak, 1);
      assert.equal(res1.state.maxStreak, 1);
      assert.equal(res1.state.accuracy, 100);
      assert.equal(res1.state.currentHintLevel, 0);
      assert.equal(res1.state.hintInfo, null);
      assert.equal(res1.state.currentElement, SAMPLE_ELEMENTS[1]);
      assert.equal(res1.state.remainingCount, 4);

      // Segundo acierto seguido (sin pista): 100 base + 10 bonus de racha = 110
      const he = SAMPLE_ELEMENTS[1]; // He (1, 18)
      const res2 = game.placeAt(he.period, he.group);
      assert.equal(res2.ok, true);
      assert.equal(res2.correct, true);
      assert.equal(res2.pointsEarned, 110);
      assert.equal(res2.state.score, 185);
      assert.equal(res2.state.streak, 2);
      assert.equal(res2.state.maxStreak, 2);
      assert.equal(res2.state.accuracy, 100);
      assert.equal(res2.state.currentElement, SAMPLE_ELEMENTS[2]);
    });
  });

  describe('Colocación incorrecta', () => {
    it('en modo relaxed no pierde vidas ni termina partida, incrementa mistakes, reinicia streak y devuelve directionHint', () => {
      const game = createGame({
        mode: MODES.relaxed,
        orderedElements: SAMPLE_ELEMENTS,
      });

      // Primero acertamos H para tener racha 1
      game.placeAt(1, 1);
      assert.equal(game.getState().streak, 1);

      // El actual es He (1, 18). Intentamos en (2, 1) -> mismo grupo no, más arriba y más a la derecha
      const wrong = game.placeAt(2, 1);
      assert.equal(wrong.ok, true);
      assert.equal(wrong.correct, false);
      assert.equal(wrong.status, 'playing');
      assert.equal(wrong.state.lives, null);
      assert.equal(wrong.state.mistakes, 1);
      assert.equal(wrong.state.streak, 0);
      assert.equal(wrong.state.maxStreak, 1);
      assert.equal(wrong.state.accuracy, 50); // 1 colocado de 2 intentos
      assert.equal(wrong.state.currentElement, SAMPLE_ELEMENTS[1]); // No avanza cola

      assert.ok(wrong.directionHint);
      assert.equal(wrong.directionHint.vertical, 'up');
      assert.equal(wrong.directionHint.horizontal, 'right');
      assert.equal(typeof wrong.directionHint.text, 'string');
      assert.ok(wrong.directionHint.text.length > 0);
    });

    it('en modo challenge resta vidas y termina en status "lost" al llegar a 0 vidas', () => {
      const game = createGame({
        mode: MODES.challenge,
        maxLives: 3,
        orderedElements: SAMPLE_ELEMENTS,
      });

      // Actual: H (1,1). Fallamos 3 veces en (1,18)
      const r1 = game.placeAt(1, 18);
      assert.equal(r1.ok, true);
      assert.equal(r1.correct, false);
      assert.equal(r1.state.lives, 2);
      assert.equal(r1.state.status, 'playing');

      const r2 = game.placeAt(1, 18);
      assert.equal(r2.state.lives, 1);
      assert.equal(r2.state.status, 'playing');

      const r3 = game.placeAt(1, 18);
      assert.equal(r3.state.lives, 0);
      assert.equal(r3.state.status, 'lost');
      assert.equal(r3.state.mistakes, 3);

      // Tras perder, no permite más colocaciones
      const afterLost = game.placeAt(1, 1);
      assert.equal(afterLost.ok, false);
      assert.equal(afterLost.reason, 'not-playing');
    });
  });

  describe('Celdas ocupadas, inválidas o fuera de alcance', () => {
    it('no altera estado ni resta vidas en modo challenge', () => {
      const game = createGame({
        mode: MODES.challenge,
        scope: SCOPES.periods1to4,
        maxLives: 5,
        orderedElements: SAMPLE_ELEMENTS,
      });

      // Colocar H en (1,1) para dejar esa celda ocupada
      const placed = game.placeAt(1, 1);
      assert.equal(placed.ok, true);
      assert.equal(placed.correct, true);

      const before = game.getState();

      // 1. Celda ocupada (1,1)
      const occ = game.placeAt(1, 1);
      assert.equal(occ.ok, false);
      assert.equal(occ.reason, 'occupied');

      // 2. Celda vacía inválida (1,2)
      const invVoid = game.placeAt(1, 2);
      assert.equal(invVoid.ok, false);
      assert.equal(invVoid.reason, 'invalid-cell');

      // 3. Celda excluida lantánidos (6,3) y actínidos (7,3)
      const invLan = game.placeAt(6, 3);
      assert.equal(invLan.ok, false);
      assert.equal(invLan.reason, 'invalid-cell');

      const invAct = game.placeAt(7, 3);
      assert.equal(invAct.ok, false);
      assert.equal(invAct.reason, 'invalid-cell');

      // 4. Celda válida en tabla completa pero fuera de alcance (5,1) Rubidio
      const outScope = game.placeAt(5, 1);
      assert.equal(outScope.ok, false);
      assert.equal(outScope.reason, 'invalid-cell');

      const after = game.getState();
      assert.equal(after.lives, before.lives);
      assert.equal(after.mistakes, before.mistakes);
      assert.equal(after.attempts, before.attempts);
      assert.equal(after.score, before.score);
      assert.equal(after.streak, before.streak);
      assert.equal(after.currentElement, before.currentElement);
    });
  });

  describe('Sistema de pistas progresivas', () => {
    it('progresa niveles 1 -> 2 -> 3, tiene tope en 3 y penaliza puntuación', () => {
      const game = createGame({
        mode: MODES.relaxed,
        orderedElements: SAMPLE_ELEMENTS,
      });

      const current = SAMPLE_ELEMENTS[0]; // H (1,1, nonmetal)

      // Nivel 1: Periodo
      const h1 = game.useHint();
      assert.equal(h1.ok, true);
      assert.equal(h1.hintLevel, 1);
      assert.equal(h1.hintInfo.period, current.period);
      assert.equal(h1.hintInfo.group, null);
      assert.equal(h1.hintInfo.key, null);
      assert.equal(h1.state.hintsUsed, 1);

      // Nivel 2: Periodo + Grupo
      const h2 = game.useHint();
      assert.equal(h2.ok, true);
      assert.equal(h2.hintLevel, 2);
      assert.equal(h2.hintInfo.period, current.period);
      assert.equal(h2.hintInfo.group, current.group);
      assert.equal(h2.hintInfo.key, null);
      assert.equal(h2.state.hintsUsed, 2);

      // Nivel 3: Casilla exacta + Familia
      const h3 = game.useHint();
      assert.equal(h3.ok, true);
      assert.equal(h3.hintLevel, 3);
      assert.equal(h3.hintInfo.period, current.period);
      assert.equal(h3.hintInfo.group, current.group);
      assert.equal(h3.hintInfo.key, coordKey(current.period, current.group));
      assert.equal(h3.hintInfo.category, current.category);
      assert.equal(h3.hintInfo.categoryName, CATEGORIES[current.category].name);
      assert.equal(h3.state.hintsUsed, 3);

      // Tope en nivel 3
      const h4 = game.useHint();
      assert.equal(h4.ok, false);
      assert.equal(h4.reason, 'max-hint');
      assert.equal(h4.hintLevel, 3);
      assert.equal(h4.state.hintsUsed, 3);

      // Colocar tras 3 pistas: base = max(25, 100 - 3*25) = 25
      const placed = game.placeAt(current.period, current.group);
      assert.equal(placed.ok, true);
      assert.equal(placed.correct, true);
      assert.equal(placed.pointsEarned, 25);
      assert.equal(placed.state.currentHintLevel, 0);
      assert.equal(placed.state.hintsUsed, 3);
    });
  });

  describe('Posponer elemento (deferCurrent)', () => {
    it('mueve el elemento actual al final, reinicia pista y en challenge reinicia racha', () => {
      const game = createGame({
        mode: MODES.challenge,
        orderedElements: SAMPLE_ELEMENTS.slice(0, 3), // H, He, Li
      });

      // Acertamos H para tener racha 1
      game.placeAt(1, 1);
      assert.equal(game.getState().streak, 1);
      assert.equal(game.getState().currentElement.symbol, 'He');

      // Pedimos pista para He
      game.useHint();
      assert.equal(game.getState().currentHintLevel, 1);

      // Posponemos He
      const def = game.deferCurrent();
      assert.equal(def.ok, true);
      assert.equal(def.deferred.symbol, 'He');
      assert.equal(def.state.currentElement.symbol, 'Li');
      assert.equal(def.state.currentHintLevel, 0);
      assert.equal(def.state.hintInfo, null);
      assert.equal(def.state.streak, 0); // En challenge se reinicia racha
      assert.equal(def.state.upcomingElements[0].symbol, 'He');
    });

    it('en modo relaxed conserva la racha y no falla si solo queda 1 elemento', () => {
      const game = createGame({
        mode: MODES.relaxed,
        orderedElements: SAMPLE_ELEMENTS.slice(0, 2), // H, He
      });

      // Acertamos H -> queda solo 1 elemento (He) y streak = 1
      game.placeAt(1, 1);
      assert.equal(game.getState().remainingCount, 1);
      assert.equal(game.getState().streak, 1);

      const def = game.deferCurrent();
      assert.equal(def.ok, false);
      assert.equal(def.reason, 'last-element');
      assert.equal(def.state.currentElement.symbol, 'He');
      assert.equal(def.state.streak, 1);
    });
  });

  describe('Victoria y reinicio', () => {
    it('marca status "won" al colocar todos los elementos y restart() restablece todo', () => {
      const subset = SAMPLE_ELEMENTS.slice(0, 3);
      const game = createGame({
        mode: MODES.challenge,
        maxLives: 4,
        orderedElements: subset,
      });

      for (const el of subset) {
        const res = game.placeAt(el.period, el.group);
        assert.equal(res.ok, true);
        assert.equal(res.correct, true);
      }

      const wonState = game.getState();
      assert.equal(wonState.status, 'won');
      assert.equal(wonState.placedCount, 3);
      assert.equal(wonState.remainingCount, 0);
      assert.equal(wonState.currentElement, null);
      assert.equal(wonState.maxStreak, 3);
      assert.ok(wonState.score > 0);

      // Reiniciar con nueva configuración
      const restarted = game.restart({
        mode: MODES.relaxed,
        difficulty: DIFFICULTIES.hard,
        scope: SCOPES.periods1to4,
      });

      assert.equal(restarted.status, 'playing');
      assert.equal(restarted.mode, MODES.relaxed);
      assert.equal(restarted.difficulty, DIFFICULTIES.hard);
      assert.equal(restarted.scope, SCOPES.periods1to4);
      assert.equal(restarted.totalElements, 36);
      assert.equal(restarted.placedCount, 0);
      assert.equal(restarted.score, 0);
      assert.equal(restarted.streak, 0);
      assert.equal(restarted.maxStreak, 0);
      assert.equal(restarted.mistakes, 0);
      assert.equal(restarted.hintsUsed, 0);
      assert.equal(restarted.lives, null);
    });
  });
});
