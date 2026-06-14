(function (global) {
  var EXAMPLES = [
    {
      title: 'Each row can only have one 👑.',
      size: 5,
      regions: [
        [0, 0, 1, 1, 1],
        [0, 2, 2, 1, 1],
        [0, 2, 2, 3, 3],
        [4, 4, 2, 3, 3],
        [4, 4, 4, 3, 3]
      ],
      queens: [[0, 0], [1, 2], [2, 4], [3, 1], [4, 3]],
      highlight: 'row'
    },
    {
      title: 'Each column can also only have one 👑.',
      size: 5,
      regions: [
        [0, 0, 1, 1, 1],
        [0, 2, 2, 1, 1],
        [0, 2, 2, 3, 3],
        [4, 4, 2, 3, 3],
        [4, 4, 4, 3, 3]
      ],
      queens: [[0, 0], [1, 2], [2, 4], [3, 1], [4, 3]],
      highlight: 'col',
      focusCol: 0
    },
    {
      title: 'Each color region can also only have one 👑.',
      size: 6,
      regions: [
        [0, 1, 1, 1, 2, 2],
        [0, 1, 3, 3, 2, 2],
        [0, 0, 3, 3, 4, 4],
        [5, 0, 0, 4, 4, 4],
        [5, 5, 0, 0, 4, 4],
        [5, 5, 5, 5, 5, 4]
      ],
      queens: [[1, 2], [2, 2]],
      highlight: 'region',
      focusRegion: 3
    },
    {
      title: 'Two 👑 cannot touch each other, not even diagonally.',
      size: 5,
      regions: [
        [0, 0, 1, 1, 1],
        [0, 2, 2, 1, 1],
        [0, 2, 2, 3, 3],
        [4, 4, 2, 3, 3],
        [4, 4, 4, 3, 3]
      ],
      queens: [[0, 0], [1, 2], [2, 4], [3, 1], [4, 3]],
      highlight: 'touch',
      extraQueen: [0, 1]
    }
  ];

  function render(container, ctx) {
    var puzzle = QueensPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'queens', ctx.user.id);
    var isReview = !!existing;

    var n = puzzle.size;
    var board = [];
    var history = [];
    var hints = isReview ? (existing.hints || 0) : 0;
    var timer = null;
    var hintCooldown = null;
    var solved = isReview;
    var solvedData = isReview ? existing : null;
    var exampleIdx = 0;

    for (var r = 0; r < n; r++) {
      board[r] = [];
      for (var c = 0; c < n; c++) {
        board[r][c] = isReview && puzzle.solution[r][c] ? 2 : 0;
      }
    }

    function cloneBoard() {
      return board.map(function (row) { return row.slice(); });
    }

    function pushHistory() {
      history.push(cloneBoard());
      if (history.length > 80) history.shift();
    }

    function cellPx() {
      return Math.max(28, Math.min(52, Math.floor(GameTimer.contentWidth() / n)));
    }

    function queenCount() {
      var count = 0;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (board[r][c] === 2) count++;
        }
      }
      return count;
    }

    function conflictRegions() {
      var bad = {};
      var counts = {};
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (board[r][c] !== 2) continue;
          var reg = puzzle.regions[r][c];
          counts[reg] = (counts[reg] || 0) + 1;
        }
      }
      Object.keys(counts).forEach(function (k) {
        if (counts[k] > 1) bad[k] = true;
      });
      return bad;
    }

    function conflictRows() {
      var bad = {};
      for (var r = 0; r < n; r++) {
        var count = 0;
        for (var c = 0; c < n; c++) {
          if (board[r][c] === 2) count++;
        }
        if (count > 1) bad[r] = true;
      }
      return bad;
    }

    function conflictCols() {
      var bad = {};
      for (var c = 0; c < n; c++) {
        var count = 0;
        for (var r = 0; r < n; r++) {
          if (board[r][c] === 2) count++;
        }
        if (count > 1) bad[c] = true;
      }
      return bad;
    }

    function borderStyle(r, c) {
      var reg = puzzle.regions[r][c];
      var t = (r === 0 || puzzle.regions[r - 1][c] !== reg) ? '2px solid #222' : '1px solid rgba(0,0,0,0.06)';
      var l = (c === 0 || puzzle.regions[r][c - 1] !== reg) ? '2px solid #222' : '1px solid rgba(0,0,0,0.06)';
      var b = (r === n - 1 || puzzle.regions[r + 1][c] !== reg) ? '2px solid #222' : '1px solid rgba(0,0,0,0.06)';
      var rt = (c === n - 1 || puzzle.regions[r][c + 1] !== reg) ? '2px solid #222' : '1px solid rgba(0,0,0,0.06)';
      return 'border-top:' + t + ';border-left:' + l + ';border-bottom:' + b + ';border-right:' + rt + ';';
    }

    function build() {
      container.innerHTML =
        '<div class="game-panel queens-panel">' +
          GameTimer.headerHtml(Daily.difficulty(ctx.date)) +
          '<div class="queens-board-wrap">' +
            '<div class="queens-board" id="queens-board"></div>' +
          '</div>' +
          '<div class="queens-solved-slot" id="queens-solved-slot"></div>' +
          GameTimer.actionBar(hints) +
          '<details class="queens-howto" open>' +
            '<summary>How to play</summary>' +
            '<ol class="queens-rules">' +
              '<li>Place exactly one 👑 in each row, column, and colored region.</li>' +
              '<li>Tap once to mark ✕, tap twice for 👑, tap again to clear.</li>' +
              '<li>Two 👑 cannot touch, not even diagonally.</li>' +
            '</ol>' +
          '</details>' +
          '<details class="queens-examples">' +
            '<summary>Examples</summary>' +
            '<div class="queens-example-carousel">' +
              '<button type="button" class="queens-carousel-btn" id="ex-prev" aria-label="Previous example">‹</button>' +
              '<div class="queens-example-card" id="example-card"></div>' +
              '<button type="button" class="queens-carousel-btn" id="ex-next" aria-label="Next example">›</button>' +
            '</div>' +
            '<div class="queens-carousel-dots" id="example-dots"></div>' +
          '</details>' +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'queens');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped', 'queens-solved-state');
      }

      container.querySelector('#btn-reset').onclick = resetBoard;
      container.querySelector('#btn-undo').onclick = undo;
      if (!isReview) hintCooldown = GameTimer.bindHintCooldown(container, hint);
      container.querySelector('#ex-prev').onclick = function () { exampleIdx = (exampleIdx + EXAMPLES.length - 1) % EXAMPLES.length; renderExample(); };
      container.querySelector('#ex-next').onclick = function () { exampleIdx = (exampleIdx + 1) % EXAMPLES.length; renderExample(); };

      renderExample();
      renderBoard();
      if (isReview) App.renderReviewFooter(container, ctx, 'queens', existing);
    }

    function renderExample() {
      var ex = EXAMPLES[exampleIdx];
      var card = container.querySelector('#example-card');
      var px = 30;
      var html = '<p class="queens-example-title">' + ex.title + '</p><div class="queens-example-grid" style="grid-template-columns:repeat(' + ex.size + ',' + px + 'px)">';
      var queenSet = {};
      ex.queens.forEach(function (p) { queenSet[p[0] + ',' + p[1]] = true; });
      if (ex.extraQueen) queenSet[ex.extraQueen[0] + ',' + ex.extraQueen[1]] = true;

      for (var r = 0; r < ex.size; r++) {
        for (var c = 0; c < ex.size; c++) {
          var reg = ex.regions[r][c];
          var cls = 'queens-ex-cell';
          var style = 'background:' + QueensPuzzle.REGION_COLORS[reg] + ';';
          var key = r + ',' + c;
          var content = queenSet[key] ? '👑' : '';

          if (ex.highlight === 'row' && r === 0 && !queenSet[key]) {
            cls += ' queens-ex-mark';
            content = '✕';
          }
          if (ex.highlight === 'col' && c === 0 && !queenSet[key]) {
            cls += ' queens-ex-mark';
            content = '✕';
          }
          if (ex.highlight === 'region' && reg === ex.focusRegion) {
            cls += ' queens-ex-conflict';
          }
          if (ex.highlight === 'touch' && ex.extraQueen && (key === '0,0' || key === '0,1')) {
            cls += ' queens-ex-conflict';
          }

          html += '<div class="' + cls + '" style="' + style + '">' + content + '</div>';
        }
      }
      html += '</div>';
      card.innerHTML = html;

      var dots = container.querySelector('#example-dots');
      dots.innerHTML = EXAMPLES.map(function (_, i) {
        return '<span class="queens-dot' + (i === exampleIdx ? ' active' : '') + '"></span>';
      }).join('');
    }

    function renderBoard() {
      var el = container.querySelector('#queens-board');
      if (!el) return;
      var px = cellPx();
      var badRegions = conflictRegions();
      var badRows = conflictRows();
      var badCols = conflictCols();
      var html = '<div class="queens-grid' + (solved ? ' queens-grid-solved' : '') + '" style="grid-template-columns:repeat(' + n + ',' + px + 'px)">';
      var flipOrder = 0;

      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var reg = puzzle.regions[r][c];
          var state = board[r][c];
          var cls = 'queens-cell';
          if (!solved && (badRegions[reg] || badRows[r] || badCols[c])) cls += ' queens-conflict';
          if (state === 2) {
            cls += ' queens-has-queen';
            if (solved) {
              cls += ' queens-flip';
              flipOrder++;
            }
          } else if (state === 1) {
            cls += ' queens-marked';
          }

          var content = state === 2 ? '👑' : (state === 1 ? '✕' : '');
          var bg = puzzle.colors[reg] || QueensPuzzle.REGION_COLORS[reg];
          var extra = solved && state === 2 ? 'animation-delay:' + (flipOrder * 0.07) + 's;' : '';
          html += '<button type="button" class="' + cls + '" data-r="' + r + '" data-c="' + c + '" style="width:' + px + 'px;height:' + px + 'px;background:' + bg + ';' + borderStyle(r, c) + extra + '">' + content + '</button>';
        }
      }
      html += '</div>';
      el.innerHTML = html;

      if (solved) return;

      el.querySelectorAll('.queens-cell').forEach(function (btn) {
        btn.onclick = function () {
          var rr = +btn.dataset.r, cc = +btn.dataset.c;
          pushHistory();
          board[rr][cc] = (board[rr][cc] + 1) % 3;
          renderBoard();
          checkWin();
        };
      });
    }

    function resetBoard() {
      if (solved) return;
      pushHistory();
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) board[r][c] = 0;
      }
      renderBoard();
    }

    function undo() {
      if (solved || !history.length) return;
      board = history.pop();
      renderBoard();
    }

    function hint() {
      if (solved) return;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (puzzle.solution[r][c] && board[r][c] !== 2) {
            pushHistory();
            board[r][c] = 2;
            hints++;
            container.querySelector('#hint-n').textContent = hints;
            renderBoard();
            checkWin();
            return;
          }
        }
      }
    }

    function checkWin() {
      if (solved) return;
      if (queenCount() !== n) return;
      if (!QueensPuzzle.validate(puzzle, board)) return;
      finishWin();
    }

    function finishWin() {
      if (solved) return;
      solved = true;
      if (hintCooldown) hintCooldown.destroy();
      var timeMs = timer.stop();
      solvedData = { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) };
      GameStorage.saveResult(ctx.date, 'queens', ctx.user.id, solvedData);
      var panel = container.querySelector('.queens-panel');
      if (panel) panel.classList.add('queens-solved-state');
      renderBoard();
      setTimeout(showSolvedBar, 500 + n * 70);
    }

    function showSolvedBar() {
      var slot = container.querySelector('#queens-solved-slot');
      if (!slot || slot.querySelector('.queens-solved-bar')) return;
      slot.innerHTML =
        '<div class="queens-solved-bar">' +
          '<p class="queens-solved-msg">Solved in ' + Daily.formatTime(solvedData.timeMs) +
            ' · ' + solvedData.hints + ' hint' + (solvedData.hints === 1 ? '' : 's') + '</p>' +
          '<button type="button" class="btn-queens-ok" id="btn-queens-ok">OK</button>' +
        '</div>';
      slot.querySelector('#btn-queens-ok').onclick = function () {
        App.showWin(container, ctx, 'queens', solvedData);
      };
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.queens = {
    id: 'queens',
    name: 'Queens',
    tagline: 'Crown each region',
    icon: '👑',
    render: render,
    renderReview: function (container, ctx, result) { render(container, ctx); }
  };
})(window);
