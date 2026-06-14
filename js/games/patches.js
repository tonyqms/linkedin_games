(function (global) {
  var LEGEND_COLORS = { square: '#e07b39', tall: '#3d8c8c', wide: '#6eb5d9', any: '#7b4ea3' };

  function shapeSvg(shape, color) {
    var stroke = color || '#555';
    var hollow = 'fill="none" stroke="' + stroke + '" stroke-width="3" stroke-linejoin="round"';
    if (shape === 'square') {
      return '<svg viewBox="0 0 32 32" class="shape-icon" aria-hidden="true"><rect x="6" y="6" width="20" height="20" rx="2" ' + hollow + '/></svg>';
    }
    if (shape === 'wide') {
      return '<svg viewBox="0 0 40 24" class="shape-icon shape-wide" aria-hidden="true"><rect x="3" y="7" width="34" height="10" rx="2" ' + hollow + '/></svg>';
    }
    if (shape === 'tall') {
      return '<svg viewBox="0 0 24 40" class="shape-icon shape-tall" aria-hidden="true"><rect x="7" y="3" width="10" height="34" rx="2" ' + hollow + '/></svg>';
    }
    return '<svg viewBox="0 0 32 32" class="shape-icon" aria-hidden="true"><rect x="6" y="6" width="20" height="20" rx="2" ' + hollow + ' stroke-dasharray="4 3"/></svg>';
  }

  function clueMark(clue) {
    var num = clue.showNumber !== false
      ? '<span class="patches-num-in">' + clue.area + '</span>'
      : '';
    return '<div class="patches-clue-icon' + (num ? '' : ' patches-clue-shape-only') + '">' +
      shapeSvg(clue.shape, clue.color) + num + '</div>';
  }

  function render(container, ctx) {
    var puzzle = PatchesPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'patches', ctx.user.id);
    var isReview = !!existing;

    var placements = isReview ? puzzle.solution.map(function (patch) {
      var clue = puzzle.clues.find(function (c) { return c.r === patch.r && c.c === patch.c; });
      return {
        clueR: patch.r,
        clueC: patch.c,
        r: patch.r,
        c: patch.c,
        h: patch.h,
        w: patch.w,
        color: clue ? clue.color : '#888'
      };
    }) : [];
    var hints = isReview ? (existing.hints || 0) : 0;
    var dragStart = null;
    var timer = null;
    var hintCooldown = null;
    var solved = isReview;
    var gridPx = GameTimer.contentWidth();

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          GameTimer.headerHtml(Daily.difficulty(ctx.date)) +
          '<div class="patches-board-wrap">' +
            '<div class="patches-board" id="board" style="width:' + gridPx + 'px;height:' + gridPx + 'px;grid-template-columns:repeat(' + puzzle.cols + ',1fr)"></div>' +
          '</div>' +
          GameTimer.actionBar(hints) +
          '<div class="how-to-play patches-legend">' +
            '<strong>Complete each shape to fill the grid</strong>' +
            '<div class="legend-row patches-legend-icons">' +
              '<span class="legend-item"><span class="legend-icon-wrap">' + shapeSvg('square', LEGEND_COLORS.square) + '</span> Square</span>' +
              '<span class="legend-item"><span class="legend-icon-wrap">' + shapeSvg('tall', LEGEND_COLORS.tall) + '</span> Tall rectangle</span>' +
              '<span class="legend-item"><span class="legend-icon-wrap">' + shapeSvg('wide', LEGEND_COLORS.wide) + '</span> Wide rectangle</span>' +
              '<span class="legend-item"><span class="legend-icon-wrap">' + shapeSvg('any', LEGEND_COLORS.any) + '</span> Any shape</span>' +
            '</div>' +
            '<p>Some clues show a number — that is how many cells the patch covers. Others show only the shape; deduce the size from the grid.</p>' +
          '</div>' +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'patches');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped', 'patches-solved-state');
      }

      container.querySelector('#btn-reset').onclick = function () {
        if (solved) return;
        placements = [];
        renderBoard();
      };
      container.querySelector('#btn-undo').onclick = function () {
        if (solved) return;
        placements.pop();
        renderBoard();
      };
      if (!isReview) hintCooldown = GameTimer.bindHintCooldown(container, hint);
      renderBoard();
      if (isReview) App.renderReviewFooter(container, ctx, 'patches', existing);
    }

    function hint() {
      if (solved) return;
      var unsolved = puzzle.solution.filter(function (p) {
        return !placements.some(function (pl) { return pl.clueR === p.r && pl.clueC === p.c; });
      });
      if (!unsolved.length) return;
      var patch = unsolved[0];
      var clue = puzzle.clues.find(function (c) { return c.r === patch.r && c.c === patch.c; });
      placements.push({ clueR: patch.r, clueC: patch.c, r: patch.r, c: patch.c, h: patch.h, w: patch.w, color: clue.color });
      hints++;
      container.querySelector('#hint-n').textContent = hints;
      renderBoard();
      checkWin();
    }

    function cellPlacement(r, c) {
      for (var i = 0; i < placements.length; i++) {
        var p = placements[i];
        if (r >= p.r && r < p.r + p.h && c >= p.c && c < p.c + p.w) return { placement: p, index: i };
      }
      return null;
    }

    function renderBoard() {
      var el = container.querySelector('#board');
      var html = '';
      for (var r = 0; r < puzzle.rows; r++) {
        for (var c = 0; c < puzzle.cols; c++) {
          var clue = puzzle.clues.find(function (cl) { return cl.r === r && cl.c === c; });
          var pl = cellPlacement(r, c);
          var cls = 'patches-cell';
          var style = '';
          if (pl) {
            cls += ' patches-filled';
            style = 'background:' + pl.placement.color + ';';
          }
          var content = clue ? clueMark(clue) : '';
          html += '<div class="' + cls + '" style="' + style + '" data-r="' + r + '" data-c="' + c + '">' + content + '</div>';
        }
      }
      el.innerHTML = html;
      if (!solved) bindDrag(el);
    }

    function bindDrag(el) {
      el.querySelectorAll('.patches-cell').forEach(function (cell) {
        var r = +cell.dataset.r, c = +cell.dataset.c;

        cell.onmousedown = function (e) {
          e.preventDefault();
          if (solved) return;
          var pl = cellPlacement(r, c);
          if (pl) {
            placements.splice(pl.index, 1);
            renderBoard();
            return;
          }
          dragStart = { r: r, c: c };
        };
        cell.onmouseenter = function () {
          if (!dragStart || solved) return;
          var r1 = Math.min(dragStart.r, r), r2 = Math.max(dragStart.r, r);
          var c1 = Math.min(dragStart.c, c), c2 = Math.max(dragStart.c, c);
          el.querySelectorAll('.patches-cell').forEach(function (cel) {
            cel.classList.remove('patches-selecting');
            var cr = +cel.dataset.r, cc = +cel.dataset.c;
            if (cr >= r1 && cr <= r2 && cc >= c1 && cc <= c2) cel.classList.add('patches-selecting');
          });
        };
        cell.onmouseup = function () {
          if (!dragStart || solved) return;
          var r1 = Math.min(dragStart.r, r), r2 = Math.max(dragStart.r, r);
          var c1 = Math.min(dragStart.c, c), c2 = Math.max(dragStart.c, c);
          dragStart = null;
          el.querySelectorAll('.patches-cell').forEach(function (cel) { cel.classList.remove('patches-selecting'); });

          var clue = null;
          for (var rr = r1; rr <= r2 && !clue; rr++)
            for (var cc = c1; cc <= c2 && !clue; cc++)
              clue = puzzle.clues.find(function (cl) { return cl.r === rr && cl.c === cc; }) || clue;
          if (!clue) return;

          var h = r2 - r1 + 1, w = c2 - c1 + 1;
          if (!PatchesPuzzle.shapeValid(w, h, clue.shape)) return;
          if (clue.showNumber !== false && w * h !== clue.area) return;
          if (clue.r < r1 || clue.r > r2 || clue.c < c1 || clue.c > c2) return;
          for (var rr2 = r1; rr2 <= r2; rr2++)
            for (var cc2 = c1; cc2 <= c2; cc2++)
              if (cellPlacement(rr2, cc2)) return;

          placements.push({ clueR: clue.r, clueC: clue.c, r: r1, c: c1, h: h, w: w, color: clue.color });
          renderBoard();
          checkWin();
        };
      });
    }

    document.onmouseup = function () { dragStart = null; };

    function showSolvedBar(timeMs) {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.patches-solved-bar')) return;
      panel.classList.add('patches-solved-state');
      var bar = document.createElement('div');
      bar.className = 'patches-solved-bar';
      bar.innerHTML =
        '<p class="patches-solved-msg">Solved in ' + Daily.formatTime(timeMs) +
          ' · ' + hints + ' hint' + (hints === 1 ? '' : 's') + '</p>' +
        '<button type="button" class="btn-patches-ok" id="btn-patches-ok">OK</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-patches-ok').onclick = function () {
        App.navigate('');
      };
    }

    function checkWin() {
      if (solved) return;
      if (!PatchesPuzzle.validatePlacement(puzzle, placements)) return;
      if (hintCooldown) hintCooldown.destroy();
      var timeMs = timer.stop();
      solved = true;
      GameStorage.saveResult(ctx.date, 'patches', ctx.user.id, { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) });
      renderBoard();
      showSolvedBar(timeMs);
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.patches = {
    id: 'patches',
    name: 'Patches',
    tagline: 'Piece it together',
    icon: '🧩',
    render: render,
    renderReview: function (container, ctx, result) { render(container, ctx); }
  };
})(window);
