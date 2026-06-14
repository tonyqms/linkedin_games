(function (global) {
  function render(container, ctx) {
    var puzzle = SudokuPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'sudoku', ctx.user.id);
    var isReview = !!existing;

    var n = puzzle.size;
    var board = isReview
      ? puzzle.solution.map(function (row) { return row.slice(); })
      : puzzle.puzzle.map(function (row) { return row.slice(); });
    var history = [];
    var hints = isReview ? (existing.hints || 0) : 0;
    var timer = null;
    var hintCooldown = null;
    var solved = isReview;
    var solvedData = isReview ? existing : null;
    var focusRc = null;
    var gridPx = GameTimer.contentWidth();

    function isFixed(r, c) { return puzzle.puzzle[r][c] !== 0; }

    function snapshot() {
      return board.map(function (row) { return row.slice(); });
    }

    function restore(snap) {
      board = snap.map(function (row) { return row.slice(); });
    }

    function digitCounts() {
      var counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      for (var r = 0; r < n; r++)
        for (var c = 0; c < n; c++)
          if (board[r][c] > 0) counts[board[r][c]]++;
      return counts;
    }

    function ensureFocus() {
      if (focusRc && !isFixed(focusRc.r, focusRc.c)) return focusRc;
      for (var r = 0; r < n; r++)
        for (var c = 0; c < n; c++)
          if (!isFixed(r, c) && board[r][c] === 0) return { r: r, c: c };
      for (var r2 = 0; r2 < n; r2++)
        for (var c2 = 0; c2 < n; c2++)
          if (!isFixed(r2, c2)) return { r: r2, c: c2 };
      return null;
    }

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          GameTimer.headerHtml(Daily.difficulty(ctx.date)) +
          '<p class="game-instructions">Classic Mini Sudoku — fill the 6×6 grid so each row, column, and 2×3 box contains 1–6 exactly once. Type on the keyboard or tap a number below.</p>' +
          '<div class="sudoku-board-wrap">' +
            '<div class="sudoku-board" id="board" style="width:' + gridPx + 'px;height:' + gridPx + 'px"></div>' +
          '</div>' +
          '<div class="sudoku-numpad" id="numpad"></div>' +
          GameTimer.actionBar(hints) +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'sudoku');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped', 'sudoku-solved-state');
      }

      container.querySelector('#btn-reset').onclick = resetBoard;
      container.querySelector('#btn-undo').onclick = undo;
      if (!isReview) hintCooldown = GameTimer.bindHintCooldown(container, hint);
      renderBoard();
      if (isReview) App.renderReviewFooter(container, ctx, 'sudoku', existing);
    }

    function resetBoard() {
      if (solved) return;
      history = [];
      restore(puzzle.puzzle.map(function (row) { return row.slice(); }));
      focusRc = null;
      renderBoard();
    }

    function undo() {
      if (solved || !history.length) return;
      restore(history.pop());
      renderBoard();
    }

    function hint() {
      if (solved) return;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (board[r][c] === 0) {
            history.push(snapshot());
            board[r][c] = puzzle.solution[r][c];
            hints++;
            container.querySelector('#hint-n').textContent = hints;
            focusRc = { r: r, c: c };
            renderBoard();
            checkWin();
            return;
          }
        }
      }
    }

    function setCell(r, c, val) {
      if (solved || isFixed(r, c)) return;
      if (board[r][c] === val) return;
      history.push(snapshot());
      board[r][c] = val;
      renderBoard();
      checkWin();
    }

    function applyDigit(digit) {
      if (solved) return;
      var counts = digitCounts();
      if (counts[digit] >= 6) return;
      var target = ensureFocus();
      if (!target) return;
      focusRc = target;
      setCell(target.r, target.c, digit);
    }

    function moveFocus(dr, dc) {
      if (!focusRc) return;
      var r = focusRc.r + dr;
      var c = focusRc.c + dc;
      while (r >= 0 && r < n && c >= 0 && c < n) {
        if (!isFixed(r, c)) {
          focusRc = { r: r, c: c };
          renderBoard();
          return;
        }
        r += dr;
        c += dc;
      }
    }

    function boxClass(r, c) {
      var cls = '';
      if ((c + 1) % puzzle.boxCols === 0 && c < n - 1) cls += ' sudoku-box-right';
      if ((r + 1) % puzzle.boxRows === 0 && r < n - 1) cls += ' sudoku-box-bottom';
      return cls;
    }

    function renderNumpad() {
      var el = container.querySelector('#numpad');
      if (!el) return;
      var counts = digitCounts();
      el.innerHTML = [1, 2, 3, 4, 5, 6].map(function (d) {
        var complete = counts[d] >= 6;
        return '<button type="button" class="sudoku-numpad-btn' + (complete ? ' complete' : '') + '" data-digit="' + d + '"' +
          (complete || solved ? ' disabled' : '') + '>' + d + '</button>';
      }).join('');

      el.querySelectorAll('.sudoku-numpad-btn:not(.complete):not(:disabled)').forEach(function (btn) {
        btn.onclick = function () {
          applyDigit(+btn.dataset.digit);
        };
      });
    }

    function renderBoard() {
      var el = container.querySelector('#board');
      if (solved) el.classList.add('sudoku-board-solved');
      else el.classList.remove('sudoku-board-solved');

      var conflicts = solved ? {} : SudokuPuzzle.getConflicts(board);
      var html = '';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var fixed = isFixed(r, c);
          var val = board[r][c];
          var selected = focusRc && focusRc.r === r && focusRc.c === c;
          var err = conflicts[r + ',' + c];
          var cls = 'sudoku-cell' + boxClass(r, c) + (fixed ? ' fixed' : '') + (selected ? ' selected' : '') + (err ? ' error' : '');
          if (fixed) {
            html += '<div class="' + cls + '" data-r="' + r + '" data-c="' + c + '"><span class="sudoku-val">' + val + '</span></div>';
          } else {
            html += '<div class="' + cls + '" data-r="' + r + '" data-c="' + c + '">' +
              '<input type="text" inputmode="numeric" class="sudoku-input" data-r="' + r + '" data-c="' + c + '" ' +
              'value="' + (val || '') + '" maxlength="1" aria-label="Row ' + (r + 1) + ' column ' + (c + 1) + '"' +
              (solved ? ' disabled' : '') + '></div>';
          }
        }
      }
      el.innerHTML = html;

      el.querySelectorAll('.sudoku-input').forEach(function (input) {
        var r = +input.dataset.r;
        var c = +input.dataset.c;

        input.onfocus = function () {
          focusRc = { r: r, c: c };
          el.querySelectorAll('.sudoku-cell').forEach(function (cell) { cell.classList.remove('selected'); });
          input.closest('.sudoku-cell').classList.add('selected');
        };

        input.oninput = function () {
          var raw = input.value.replace(/[^1-6]/g, '');
          if (input.value && !raw) {
            input.value = board[r][c] || '';
            return;
          }
          input.value = raw.slice(-1);
          setCell(r, c, input.value ? +input.value : 0);
        };

        input.onkeydown = function (e) {
          if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
            e.preventDefault();
            setCell(r, c, 0);
            return;
          }
          if (e.key === 'ArrowUp') { e.preventDefault(); moveFocus(-1, 0); return; }
          if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(1, 0); return; }
          if (e.key === 'ArrowLeft') { e.preventDefault(); moveFocus(0, -1); return; }
          if (e.key === 'ArrowRight') { e.preventDefault(); moveFocus(0, 1); return; }
          if (/^[1-6]$/.test(e.key)) {
            e.preventDefault();
            var d = +e.key;
            if (digitCounts()[d] < 6 || board[r][c] === d) setCell(r, c, d);
          }
        };
      });

      if (focusRc) {
        var inp = el.querySelector('.sudoku-input[data-r="' + focusRc.r + '"][data-c="' + focusRc.c + '"]');
        if (inp && document.activeElement !== inp) inp.focus();
      }

      renderNumpad();
    }

    function showSolvedBar() {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.sudoku-solved-bar')) return;
      panel.classList.add('sudoku-solved-state');
      var bar = document.createElement('div');
      bar.className = 'sudoku-solved-bar';
      bar.innerHTML =
        '<p class="sudoku-solved-msg">Solved in ' + Daily.formatTime(solvedData.timeMs) +
          ' · ' + solvedData.hints + ' hint' + (solvedData.hints === 1 ? '' : 's') + '</p>' +
        '<button type="button" class="btn-sudoku-ok" id="btn-sudoku-ok">OK</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-sudoku-ok').onclick = function () {
        App.showWin(container, ctx, 'sudoku', solvedData);
      };
    }

    function checkWin() {
      if (solved) return;
      if (!SudokuPuzzle.isSolved(board)) return;
      if (hintCooldown) hintCooldown.destroy();
      var timeMs = timer.stop();
      solved = true;
      solvedData = { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) };
      GameStorage.saveResult(ctx.date, 'sudoku', ctx.user.id, solvedData);
      renderBoard();
      showSolvedBar();
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.sudoku = {
    id: 'sudoku',
    name: 'Mini Sudoku',
    tagline: 'The classic game, made mini',
    icon: '🔢',
    render: render,
    renderReview: function (container, ctx, result) { render(container, ctx); }
  };
})(window);
