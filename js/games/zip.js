(function (global) {
  function lerpColor(a, b, t) {
    var parse = function (hex) {
      return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    };
    var ca = parse(a), cb = parse(b);
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    var g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    var bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function pathColor(t) {
    if (t <= 0.5) return lerpColor('#d62828', '#f77f00', t * 2);
    return lerpColor('#f77f00', '#fcbf49', (t - 0.5) * 2);
  }

  function render(container, ctx) {
    var puzzle = ZipPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'zip', ctx.user.id);
    var isReview = !!existing;

    var userPath = isReview ? puzzle.path.map(function (p) { return p.slice(); }) : [];
    var hints = isReview ? (existing.hints || 0) : 0;
    var timer = null;
    var hintCooldown = null;
    var dragging = false;
    var solved = isReview;
    var solvedData = isReview ? existing : null;
    var gap = 2;
    var pad = 2;
    var boardDims = ZipPuzzle.boardPx(puzzle.rows, puzzle.cols);
    var boardW = boardDims.width;
    var boardH = boardDims.height;
    var cellPx = Math.floor(Math.min(
      (boardW - pad * 2 - gap * (puzzle.cols - 1)) / puzzle.cols,
      (boardH - pad * 2 - gap * (puzzle.rows - 1)) / puzzle.rows
    ));

    function pathSet() {
      var s = {};
      userPath.forEach(function (p, i) { s[p[0] + ',' + p[1]] = i; });
      return s;
    }

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          GameTimer.headerHtml(ZipPuzzle.difficultyLabel(ctx.date)) +
          '<div class="zip-board-wrap">' +
            '<div class="zip-board-inner" id="zip-inner" style="width:' + boardW + 'px;height:' + boardH + 'px">' +
              '<div class="zip-board" id="zip-board" style="grid-template-columns:repeat(' + puzzle.cols + ',' + cellPx + 'px);grid-template-rows:repeat(' + puzzle.rows + ',' + cellPx + 'px)"></div>' +
              '<div class="zip-walls-layer" id="zip-walls"></div>' +
              '<svg class="zip-path-svg" id="zip-svg"></svg>' +
              '<div class="zip-dots-layer" id="zip-dots"></div>' +
            '</div>' +
          '</div>' +
          GameTimer.actionBar(hints) +
          '<div class="how-to-play zip-legend">' +
            '<div class="legend-row">' +
              '<span class="zip-legend-item"><span class="zip-dot-demo">1</span><span class="zip-dot-demo">2</span> Connect the dots in order · finish on the last number</span>' +
              '<span class="zip-legend-item"><span class="zip-fill-demo"></span> Fill every cell</span>' +
              '<span class="zip-legend-item"><span class="zip-wall-demo"></span> Thick borders block your path</span>' +
              '<span class="zip-legend-item">Tap a cell on your path to rewind</span>' +
            '</div>' +
          '</div>' +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'zip');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped');
      }

      container.querySelector('#btn-reset').onclick = resetPath;
      container.querySelector('#btn-undo').onclick = undo;
      if (!isReview) hintCooldown = GameTimer.bindHintCooldown(container, hint);
      bindDrag();
      renderBoard();
      if (isReview) {
        var inner = container.querySelector('#zip-inner');
        if (inner) inner.classList.add('zip-complete');
        App.renderReviewFooter(container, ctx, 'zip', existing);
      }
    }

    function resetPath() {
      if (solved) return;
      userPath = [];
      dragging = false;
      renderBoard();
    }

    function undo() {
      if (solved || !userPath.length) return;
      userPath.pop();
      renderBoard();
    }

    function hint() {
      if (solved) return;
      if (userPath.length < puzzle.path.length) {
        userPath.push(puzzle.path[userPath.length].slice());
        hints++;
        container.querySelector('#hint-n').textContent = hints;
        renderBoard();
        checkWin();
      }
    }

    function cellFromEvent(e) {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el) return null;
      var cell = el.closest('.zip-cell');
      var board = container.querySelector('#zip-board');
      if (!cell || !board || !board.contains(cell)) return null;
      return [+cell.dataset.r, +cell.dataset.c];
    }

    function jumpToPathStep(r, c) {
      var key = r + ',' + c;
      var onPath = pathSet();
      if (!onPath.hasOwnProperty(key)) return false;
      var idx = onPath[key];
      if (idx >= userPath.length - 1) return false;
      userPath = userPath.slice(0, idx + 1);
      return true;
    }

    function extendPath(r, c) {
      var key = r + ',' + c;
      var onPath = pathSet();

      if (!userPath.length) {
        if (puzzle.wpMap[key] !== 1) return false;
        userPath.push([r, c]);
        return true;
      }

      var last = userPath[userPath.length - 1];
      if (last[0] === r && last[1] === c) return false;

      if (userPath.length >= 2) {
        var prev = userPath[userPath.length - 2];
        if (prev[0] === r && prev[1] === c) {
          userPath.pop();
          return true;
        }
      }

      if (onPath.hasOwnProperty(key)) return false;
      if (!ZipPuzzle.canStep(puzzle, last, [r, c])) return false;

      userPath.push([r, c]);
      return true;
    }

    function bindDrag() {
      var inner = container.querySelector('#zip-inner');
      inner.style.touchAction = 'none';

      function onStart(e) {
        if (solved) return;
        dragging = true;
        try { inner.setPointerCapture(e.pointerId); } catch (err) {}
        var cell = cellFromEvent(e);
        if (cell) {
          if (jumpToPathStep(cell[0], cell[1])) {
            renderBoard();
            e.preventDefault();
            return;
          }
          if (extendPath(cell[0], cell[1])) {
            renderBoard();
            checkWin();
          }
        }
        e.preventDefault();
      }

      function onMove(e) {
        if (!dragging || solved) return;
        var cell = cellFromEvent(e);
        if (cell && extendPath(cell[0], cell[1])) {
          renderBoard();
          checkWin();
        }
        e.preventDefault();
      }

      function onEnd(e) {
        dragging = false;
        try { inner.releasePointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      }

      inner.addEventListener('pointerdown', onStart);
      inner.addEventListener('pointermove', onMove);
      inner.addEventListener('pointerup', onEnd);
      inner.addEventListener('pointercancel', onEnd);
    }

    function cellCenter(r, c) {
      return {
        x: pad + c * (cellPx + gap) + cellPx / 2,
        y: pad + r * (cellPx + gap) + cellPx / 2
      };
    }

    function drawPath() {
      var svg = container.querySelector('#zip-svg');
      var w = boardW;
      var h = boardH;
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

      if (userPath.length < 2) {
        svg.innerHTML = '';
        return;
      }

      var strokeW = Math.round(cellPx * 0.5);
      var html = '';
      var total = userPath.length - 1;
      var completeCls = solved ? ' zip-path-line zip-path-line-done' : ' zip-path-line';
      for (var i = 1; i < userPath.length; i++) {
        var a = cellCenter(userPath[i - 1][0], userPath[i - 1][1]);
        var b = cellCenter(userPath[i][0], userPath[i][1]);
        var t = total ? (i - 1) / total : 0;
        var color = pathColor(t);
        var delay = solved ? ' style="animation-delay:' + (i * 0.03) + 's"' : '';
        html += '<line class="' + completeCls + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" ' +
          'stroke="' + color + '" stroke-width="' + strokeW + '" stroke-linecap="round" stroke-linejoin="round"' + delay + '/>';
      }
      svg.innerHTML = html;
    }

    function renderDots() {
      var layer = container.querySelector('#zip-dots');
      var html = '';
      puzzle.waypoints.forEach(function (w, i) {
        var center = cellCenter(w.r, w.c);
        var cls = 'zip-dot' + (solved ? ' zip-dot-done' : '');
        var delay = solved ? ' style="left:' + center.x + 'px;top:' + center.y + 'px;animation-delay:' + (i * 0.08) + 's"' :
          ' style="left:' + center.x + 'px;top:' + center.y + 'px"';
        html += '<span class="' + cls + '"' + delay + '>' + w.num + '</span>';
      });
      layer.innerHTML = html;
    }

    function renderWalls() {
      var layer = container.querySelector('#zip-walls');
      if (!layer || !puzzle.walls.length) {
        if (layer) layer.innerHTML = '';
        return;
      }
      var html = '';
      var thick = Math.max(4, gap + 2);
      puzzle.walls.forEach(function (w) {
        if (w.r1 === w.r2) {
          var c = Math.max(w.c1, w.c2);
          var r = w.r1;
          var x = pad + c * (cellPx + gap) - gap / 2 - (thick - gap) / 2;
          var y = pad + r * (cellPx + gap);
          html += '<span class="zip-wall zip-wall-v" style="left:' + x + 'px;top:' + y + 'px;width:' + thick + 'px;height:' + cellPx + 'px"></span>';
        } else {
          var r2 = Math.max(w.r1, w.r2);
          var c2 = w.c1;
          var x2 = pad + c2 * (cellPx + gap);
          var y2 = pad + r2 * (cellPx + gap) - gap / 2 - (thick - gap) / 2;
          html += '<span class="zip-wall zip-wall-h" style="left:' + x2 + 'px;top:' + y2 + 'px;width:' + cellPx + 'px;height:' + thick + 'px"></span>';
        }
      });
      layer.innerHTML = html;
    }

    function renderBoard() {
      var board = container.querySelector('#zip-board');
      var onPath = pathSet();
      var html = '';
      for (var r = 0; r < puzzle.rows; r++) {
        for (var c = 0; c < puzzle.cols; c++) {
          var key = r + ',' + c;
          var onCls = onPath.hasOwnProperty(key) && !solved ? ' zip-on-path' : '';
          html += '<div class="zip-cell' + onCls + '" style="width:' + cellPx + 'px;height:' + cellPx + 'px" data-r="' + r + '" data-c="' + c + '"></div>';
        }
      }
      board.innerHTML = html;
      renderWalls();
      drawPath();
      renderDots();
    }

    function showSolvedBar() {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.zip-solved-bar')) return;
      panel.classList.add('zip-solved-state');
      var bar = document.createElement('div');
      bar.className = 'zip-solved-bar';
      bar.innerHTML =
        '<p class="zip-solved-msg">Solved in ' + Daily.formatTime(solvedData.timeMs) +
          ' · ' + solvedData.hints + ' hint' + (solvedData.hints === 1 ? '' : 's') + '</p>' +
        '<button type="button" class="btn-zip-ok" id="btn-zip-ok">See results</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-zip-ok').onclick = function () {
        App.showWin(container, ctx, 'zip', solvedData);
      };
    }

    function freezeTimer() {
      if (!timer) return 0;
      var timeMs = timer.stop();
      var panel = container.querySelector('.game-panel');
      if (panel) panel.classList.add('game-timer-stopped');
      return timeMs;
    }

    function checkWin() {
      if (solved) return;
      if (!ZipPuzzle.validate(puzzle, userPath)) return;
      if (hintCooldown) hintCooldown.destroy();
      var timeMs = freezeTimer();
      solved = true;
      dragging = false;
      solvedData = { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) };
      GameStorage.saveResult(ctx.date, 'zip', ctx.user.id, solvedData);
      var inner = container.querySelector('#zip-inner');
      inner.classList.add('zip-complete');
      renderBoard();
      setTimeout(function () {
        showSolvedBar();
      }, 900);
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.zip = {
    id: 'zip',
    name: 'Zip',
    tagline: 'Complete the path',
    icon: '⚡',
    render: render,
    renderReview: function (container, ctx, result) {
      render(container, ctx);
    }
  };
})(window);
