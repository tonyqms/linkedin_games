(function (global) {
  var HINT_CD_MS = 5000;
  var PANEL_W = 600;
  var CONTENT_W = 560;
  var activeTimer = null;

  function contentWidth() {
    if (typeof window === 'undefined' || !window.innerWidth) return CONTENT_W;
    return Math.min(CONTENT_W, Math.max(280, window.innerWidth - 48));
  }

  function create(getTimerEl, options) {
    options = options || {};

    if (activeTimer) activeTimer._pauseInternal();

    var accumulatedMs = options.initialMs || 0;
    var running = false;
    var stopped = false;
    var finalMs = 0;
    var segmentStart = 0;
    var timeoutId = null;
    var cachedEl = null;
    var shownSec = -1;
    var onPause = options.onPause;
    var onStop = options.onStop;

    function resolveEl() {
      if (cachedEl && cachedEl.isConnected) return cachedEl;
      cachedEl = getTimerEl();
      return cachedEl;
    }

    function elapsedMs() {
      if (stopped) return finalMs;
      var total = accumulatedMs;
      if (running) total += Date.now() - segmentStart;
      return total;
    }

    function paint() {
      var el = resolveEl();
      if (!el) return;
      var sec = Math.floor(elapsedMs() / 1000);
      if (sec === shownSec) return;
      shownSec = sec;
      el.textContent = Daily.formatTimer(sec * 1000);
    }

    function clearSchedule() {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    }

    function schedule() {
      if (!running || stopped) return;
      var elapsed = elapsedMs();
      var delay = 1000 - (elapsed % 1000);
      if (delay < 1) delay = 1000;
      timeoutId = setTimeout(function tick() {
        if (!running || stopped) return;
        paint();
        timeoutId = setTimeout(tick, 1000);
      }, delay);
    }

    function _pauseInternal() {
      if (stopped) return elapsedMs();
      clearSchedule();
      if (running) {
        accumulatedMs += Date.now() - segmentStart;
        running = false;
      }
      shownSec = -1;
      paint();
      if (onPause) onPause(accumulatedMs);
      if (activeTimer === api) activeTimer = null;
      return accumulatedMs;
    }

    function start() {
      if (stopped || running) return;
      running = true;
      segmentStart = Date.now();
      shownSec = -1;
      paint();
      schedule();
    }

    var api = {
      stop: function () {
        if (stopped) return finalMs;
        stopped = true;
        clearSchedule();
        if (running) {
          accumulatedMs += Date.now() - segmentStart;
          running = false;
        }
        finalMs = accumulatedMs;
        shownSec = -1;
        paint();
        var el = resolveEl();
        if (el) el.classList.add('timer-frozen');
        if (activeTimer === api) activeTimer = null;
        if (onStop) onStop(finalMs);
        return finalMs;
      },
      pause: _pauseInternal,
      elapsed: elapsedMs,
      render: paint,
      _pauseInternal: _pauseInternal
    };

    activeTimer = api;
    start();
    return api;
  }

  function createForGame(container, ctx, gameId) {
    return create(function () {
      return container.querySelector('.game-timer-val');
    }, {
      initialMs: GameStorage.getTimerElapsed(ctx.date, gameId, ctx.user.id),
      onPause: function (ms) {
        GameStorage.setTimerElapsed(ctx.date, gameId, ctx.user.id, ms);
      },
      onStop: function () {
        GameStorage.clearTimerElapsed(ctx.date, gameId, ctx.user.id);
      }
    });
  }

  function leaveGame() {
    if (activeTimer) activeTimer._pauseInternal();
  }

  function updateHintCooldownBtn(container, until) {
    var btn = container.querySelector('#btn-hint');
    if (!btn) return;
    var now = Date.now();
    if (now >= until) {
      btn.disabled = false;
      btn.classList.remove('is-cooling');
      btn.style.setProperty('--cooldown-pct', '0');
      return;
    }
    btn.disabled = true;
    btn.classList.add('is-cooling');
    btn.style.setProperty('--cooldown-pct', String(Math.max(0, (until - now) / HINT_CD_MS)));
  }

  function bindHintCooldown(container, hintFn) {
    var until = 0;
    var id = setInterval(function () {
      updateHintCooldownBtn(container, until);
    }, 50);
    updateHintCooldownBtn(container, until);

    var btn = container.querySelector('#btn-hint');
    if (btn) {
      btn.onclick = function () {
        if (Date.now() < until) return;
        hintFn();
        until = Date.now() + HINT_CD_MS;
        updateHintCooldownBtn(container, until);
      };
    }

    return {
      destroy: function () {
        clearInterval(id);
        id = null;
      }
    };
  }

  function headerHtml(difficulty) {
    var diff = (difficulty || 'medium').toUpperCase();
    return '<div class="game-header">' +
      '<span class="difficulty-badge">Difficulty ' + diff + '</span>' +
      '<span class="game-timer"><svg class="timer-icon" viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg> <span class="game-timer-val">0:00</span></span>' +
      '<button type="button" class="btn-reset" id="btn-reset">Reset</button>' +
    '</div>';
  }

  function actionBar(hintCount) {
    return '<div class="game-action-bar">' +
      '<button type="button" class="btn-game" id="btn-undo">Undo</button>' +
      '<button type="button" class="btn-game btn-cooldown" id="btn-hint">' +
        '<span class="btn-cooldown-fill" aria-hidden="true"></span>' +
        '<span class="btn-cooldown-label">Hint <span class="hint-badge" id="hint-n">' + (hintCount || 0) + '</span></span>' +
      '</button>' +
    '</div>';
  }

  global.GameTimer = {
    HINT_CD_MS: HINT_CD_MS,
    PANEL_W: PANEL_W,
    CONTENT_W: CONTENT_W,
    contentWidth: contentWidth,
    create: create,
    createForGame: createForGame,
    leaveGame: leaveGame,
    headerHtml: headerHtml,
    actionBar: actionBar,
    bindHintCooldown: bindHintCooldown,
    updateHintCooldownBtn: updateHintCooldownBtn
  };
})(window);
