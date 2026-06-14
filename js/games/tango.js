(function (global) {
  function sunSvg(cls) {
    return '<svg class="' + (cls || 'tango-symbol') + '" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="10" fill="#e8881a"/></svg>';
  }

  function moonSvg(cls) {
    return '<svg class="' + (cls || 'tango-symbol') + '" viewBox="0 0 32 32" aria-hidden="true"><path d="M20 6a10 10 0 1 0 8 16A8 8 0 0 1 20 6z" fill="#4a7eb8"/></svg>';
  }

  function sym(v) {
    if (v === 1) return sunSvg();
    if (v === 0) return moonSvg();
    return '';
  }

  function render(container, ctx) {
    var puzzle = TangoPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'tango', ctx.user.id);
    var isReview = !!existing;

    var n = puzzle.size;
    var board = [];
    var history = [];
    for (var r = 0; r < n; r++) {
      board[r] = [];
      for (var c = 0; c < n; c++) {
        if (isReview) {
          board[r][c] = puzzle.solution[r][c];
        } else {
          var given = puzzle.givens.find(function (g) { return g.r === r && g.c === c; });
          board[r][c] = given ? given.value : -1;
        }
      }
    }

    var hints = isReview ? (existing.hints || 0) : 0;
    var timer = null;
    var hintCooldown = null;
    var solved = isReview;
    var solvedData = isReview ? existing : null;
    var hintMessage = '';
    var hintTarget = null;
    var GRID_GAP = 4;
    var BOARD_PAD = 4;

    function cellPx() {
      var w = GameTimer.contentWidth();
      return Math.max(36, Math.min(84, Math.floor((w - (n - 1) * GRID_GAP) / n)));
    }

    function isGiven(r, c) {
      return puzzle.givens.some(function (g) { return g.r === r && g.c === c; });
    }

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          GameTimer.headerHtml(Daily.difficulty(ctx.date)) +
          '<div class="tango-board-wrap">' +
            '<div class="tango-board" id="tango-board"></div>' +
          '</div>' +
          '<div class="tango-hint-slot" id="tango-hint-slot"></div>' +
          '<div class="tango-solved-slot" id="tango-solved-slot"></div>' +
          GameTimer.actionBar(hints) +
          '<details class="tango-howto" open>' +
            '<summary>How to play</summary>' +
            '<ol class="tango-rules">' +
              '<li>Fill the grid so that each cell contains either ' + sunSvg('tango-rule-icon') + ' or ' + moonSvg('tango-rule-icon') + '.</li>' +
              '<li>No more than <strong>2</strong> of the same symbol may be next to each other in a row or column — three in a row is not allowed.' +
                '<div class="tango-rule-demo">' +
                  '<span class="tango-demo-row tango-demo-ok">' + sunSvg('tango-demo-icon') + sunSvg('tango-demo-icon') + '<span class="tango-demo-mark ok">✓</span></span>' +
                  '<span class="tango-demo-row tango-demo-bad">' + sunSvg('tango-demo-icon') + sunSvg('tango-demo-icon') + sunSvg('tango-demo-icon') + '<span class="tango-demo-mark bad">✕</span></span>' +
                '</div>' +
              '</li>' +
              '<li>Each row and each column must end up with exactly three ' + sunSvg('tango-rule-icon') + ' and three ' + moonSvg('tango-rule-icon') + ' — four or more of either symbol in one line is not allowed.</li>' +
              '<li>Cells separated by <strong>=</strong> must be the same type; cells separated by <strong>×</strong> must be different.</li>' +
              '<li>Each puzzle has one right answer and can be solved by logic — you should never have to guess.</li>' +
            '</ol>' +
          '</details>' +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'tango');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped', 'tango-solved-state');
      }

      container.querySelector('#btn-reset').onclick = reset;
      container.querySelector('#btn-undo').onclick = undo;
      if (!isReview) hintCooldown = GameTimer.bindHintCooldown(container, hint);
      renderBoard();
      renderHintSlot();
      if (isReview) App.renderReviewFooter(container, ctx, 'tango', existing);
    }

    function renderHintSlot() {
      var slot = container.querySelector('#tango-hint-slot');
      if (!slot) return;
      if (!hintMessage) {
        slot.innerHTML = '';
        return;
      }
      slot.innerHTML = '<div class="tango-hint-banner" role="status">' + hintMessage + '</div>';
    }

    function reset() {
      if (solved) return;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (!isGiven(r, c)) board[r][c] = -1;
        }
      }
      history = [];
      hintMessage = '';
      hintTarget = null;
      renderBoard();
      renderHintSlot();
    }

    function undo() {
      if (solved || !history.length) return;
      var last = history.pop();
      board[last.r][last.c] = last.prev;
      renderBoard();
      renderHintSlot();
    }

    function hint() {
      if (solved) return;

      var deduction = TangoPuzzle.findDeduction(board, puzzle);
      hints++;
      container.querySelector('#hint-n').textContent = hints;

      if (!deduction) {
        var errors = TangoPuzzle.getErrors(board, puzzle);
        var anyErr = Object.keys(errors.triple).length || Object.keys(errors.overRow).length ||
          Object.keys(errors.overCol).length || Object.keys(errors.constraint).length;
        hintMessage = anyErr
          ? 'Fix the highlighted errors first — then a deduction will open up.'
          : 'No single deduction yet. Keep placing symbols and watch the = and × links.';
        hintTarget = null;
      } else {
        hintMessage = deduction.message;
        hintTarget = { r: deduction.r, c: deduction.c };
      }

      renderBoard();
      renderHintSlot();
    }

    function clearHintIfFilled(r, c) {
      if (hintTarget && hintTarget.r === r && hintTarget.c === c && board[r][c] !== -1) {
        hintTarget = null;
        hintMessage = '';
        renderHintSlot();
      }
    }

    function renderConstraints(px) {
      var marks = '';
      puzzle.constraints.forEach(function (con) {
        var r1 = con.r1, c1 = con.c1, r2 = con.r2, c2 = con.c2;
        var label = con.type === 'eq' ? '=' : '×';
        var cls = con.type === 'eq' ? 'tango-eq' : 'tango-neq';
        var x, y;
        if (r1 === r2) {
          var lc = Math.min(c1, c2);
          x = BOARD_PAD + lc * (px + GRID_GAP) + px + GRID_GAP / 2;
          y = BOARD_PAD + r1 * (px + GRID_GAP) + px / 2;
          marks += '<span class="' + cls + ' tango-eq-h" style="left:' + x + 'px;top:' + y + 'px">' + label + '</span>';
        } else {
          var lr = Math.min(r1, r2);
          x = BOARD_PAD + c1 * (px + GRID_GAP) + px / 2;
          y = BOARD_PAD + lr * (px + GRID_GAP) + px + GRID_GAP / 2;
          marks += '<span class="' + cls + ' tango-eq-v" style="left:' + x + 'px;top:' + y + 'px">' + label + '</span>';
        }
      });
      return marks;
    }

    function renderBoard() {
      var el = container.querySelector('#tango-board');
      if (!el) return;
      var px = cellPx();
      var gridW = n * px + (n - 1) * GRID_GAP + BOARD_PAD * 2;
      var errors = solved ? { triple: {}, overRow: {}, overCol: {}, constraint: {} } : TangoPuzzle.getErrors(board, puzzle);

      var html = '<div class="tango-constraints" style="width:' + gridW + 'px;height:' + gridW + 'px">' +
        renderConstraints(px) + '</div>';
      html += '<div class="tango-grid' + (solved ? ' tango-grid-solved' : '') + '" style="grid-template-columns:repeat(' + n + ',' + px + 'px);width:' + gridW + 'px">';

      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var fixed = isGiven(r, c);
          var cls = 'tango-cell' + (fixed ? ' tango-given' : '');
          if (solved) cls += ' tango-cell-solved';
          if (!solved && TangoPuzzle.cellHasError(errors, r, c)) cls += ' tango-conflict';
          if (!solved && hintTarget && hintTarget.r === r && hintTarget.c === c) cls += ' tango-hint-target';
          html += '<button type="button" class="' + cls + '" style="width:' + px + 'px;height:' + px + 'px" data-r="' + r + '" data-c="' + c + '"' +
            (fixed || solved ? ' disabled' : '') + '>' + sym(board[r][c]) + '</button>';
        }
      }
      html += '</div>';
      el.innerHTML = html;

      if (solved) return;

      el.querySelectorAll('.tango-cell:not(.tango-given)').forEach(function (cell) {
        cell.onclick = function () {
          var rr = +cell.dataset.r, cc = +cell.dataset.c;
          var prev = board[rr][cc];
          history.push({ r: rr, c: cc, prev: prev });
          board[rr][cc] = prev === -1 ? 1 : prev === 1 ? 0 : -1;
          clearHintIfFilled(rr, cc);
          renderBoard();
          checkWin();
        };
      });
    }

    function checkWin() {
      if (solved) return;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (board[r][c] === -1) return;
        }
      }
      if (!TangoPuzzle.validate(puzzle, board)) return;
      finishWin();
    }

    function finishWin() {
      if (solved) return;
      solved = true;
      hintMessage = '';
      hintTarget = null;
      if (hintCooldown) hintCooldown.destroy();
      var timeMs = timer.stop();
      solvedData = { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) };
      GameStorage.saveResult(ctx.date, 'tango', ctx.user.id, solvedData);
      var panel = container.querySelector('.tango-panel');
      if (panel) panel.classList.add('tango-solved-state');
      renderBoard();
      renderHintSlot();
      showSolvedBar();
    }

    function showSolvedBar() {
      var slot = container.querySelector('#tango-solved-slot');
      if (!slot || slot.querySelector('.tango-solved-bar')) return;
      slot.innerHTML =
        '<div class="tango-solved-bar">' +
          '<p class="tango-solved-msg">Solved in ' + Daily.formatTime(solvedData.timeMs) +
            ' · ' + solvedData.hints + ' hint' + (solvedData.hints === 1 ? '' : 's') + '</p>' +
          '<button type="button" class="btn-tango-ok" id="btn-tango-ok">OK</button>' +
        '</div>';
      slot.querySelector('#btn-tango-ok').onclick = function () {
        App.showWin(container, ctx, 'tango', solvedData);
      };
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.tango = {
    id: 'tango',
    name: 'Tango',
    tagline: 'Harmonize the grid',
    icon: '☀️',
    render: render,
    renderReview: function (container, ctx, result) { render(container, ctx); }
  };
})(window);
