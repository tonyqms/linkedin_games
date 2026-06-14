(function (global) {
  var COLORS = ['#4a90d9', '#e85d9a', '#4caf50', '#9b59b6', '#f0b429'];

  function render(container, ctx) {
    var puzzle = WendPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'wend', ctx.user.id);
    var isReview = !!existing;

    var foundWords = isReview ? puzzle.words.map(function (w, i) {
      return {
        word: w,
        path: puzzle.solutionPaths[i].map(function (p) { return p.slice(); })
      };
    }) : [];
    var currentPath = [];
    var hintedCells = {};
    var hints = isReview ? (existing.hints || 0) : 0;
    var timer = null;
    var hintCooldown = null;
    var dragging = false;
    var solved = isReview;
    var solvedData = isReview ? existing : null;

    function wordColor(word) {
      var idx = puzzle.words.indexOf(word);
      return puzzle.colors[idx] || COLORS[idx % COLORS.length];
    }

    function cellOwner(r, c) {
      var key = r + ',' + c;
      for (var i = 0; i < foundWords.length; i++) {
        if (foundWords[i].path.some(function (p) { return p[0] === r && p[1] === c; }))
          return { type: 'found', word: foundWords[i].word, color: wordColor(foundWords[i].word) };
      }
      if (currentPath.some(function (p) { return p[0] === r && p[1] === c; })) {
        var hint = hintedCells[key];
        return {
          type: 'current',
          word: hint ? hint.word : null,
          color: hint ? wordColor(hint.word) : '#888'
        };
      }
      if (hintedCells[key])
        return { type: 'hinted', word: hintedCells[key].word, color: wordColor(hintedCells[key].word) };
      return null;
    }

    function isLocked(r, c) {
      var o = cellOwner(r, c);
      return o && o.type === 'found';
    }

    function pathUsesSameCells(userPath, solutionPath) {
      if (userPath.length !== solutionPath.length) return false;
      var seen = {};
      for (var i = 0; i < userPath.length; i++) {
        var key = userPath[i][0] + ',' + userPath[i][1];
        if (seen[key]) return false;
        seen[key] = true;
      }
      for (var j = 0; j < solutionPath.length; j++) {
        var key2 = solutionPath[j][0] + ',' + solutionPath[j][1];
        if (!seen[key2]) return false;
      }
      return true;
    }

    function pathIsConnected(path) {
      for (var i = 1; i < path.length; i++) {
        var a = path[i - 1], b = path[i];
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return false;
      }
      return true;
    }

    function wordFromPath(path) {
      return path.map(function (p) { return puzzle.letters[p[0]][p[1]]; }).join('');
    }

    function tryCompletePath() {
      if (solved || currentPath.length < 3) return;

      var forward = wordFromPath(currentPath);
      var backward = wordFromPath(currentPath.slice().reverse());
      var word = null;
      if (puzzle.words.indexOf(forward) >= 0 && !foundWords.some(function (f) { return f.word === forward; }))
        word = forward;
      else if (puzzle.words.indexOf(backward) >= 0 && !foundWords.some(function (f) { return f.word === backward; }))
        word = backward;

      if (!word || currentPath.length !== word.length) return;

      var wi = puzzle.words.indexOf(word);
      var solutionPath = puzzle.solutionPaths[wi];
      if (!pathUsesSameCells(currentPath, solutionPath)) return;
      if (!pathIsConnected(currentPath)) return;

      var path = currentPath.slice();
      foundWords.push({ word: word, path: path });
      path.forEach(function (p) { delete hintedCells[p[0] + ',' + p[1]]; });
      currentPath = [];
      renderAll();
      checkWin();
    }

    function extendPath(r, c) {
      if (solved || isLocked(r, c)) return;

      if (!currentPath.length) {
        currentPath.push([r, c]);
        renderBoard();
        return;
      }

      var last = currentPath[currentPath.length - 1];
      if (last[0] === r && last[1] === c) return;

      var idx = currentPath.findIndex(function (p) { return p[0] === r && p[1] === c; });
      if (idx >= 0) {
        currentPath = currentPath.slice(0, idx + 1);
        renderBoard();
        return;
      }

      if (Math.abs(last[0] - r) + Math.abs(last[1] - c) !== 1) return;

      var key = r + ',' + c;
      if (foundWords.some(function (f) {
        return f.path.some(function (p) { return p[0] === r && p[1] === c; });
      })) return;

      currentPath.push([r, c]);
      renderBoard();

      if (currentPath.length >= 3) {
        var w = wordFromPath(currentPath);
        var wRev = wordFromPath(currentPath.slice().reverse());
        if ((puzzle.words.indexOf(w) >= 0 || puzzle.words.indexOf(wRev) >= 0) &&
            currentPath.length === (puzzle.words.indexOf(w) >= 0 ? w.length : wRev.length)) {
          tryCompletePath();
        }
      }
    }

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          GameTimer.headerHtml(Daily.difficulty(ctx.date)) +
          '<div class="wend-board-wrap">' +
            '<div class="wend-board" id="wend-board"></div>' +
          '</div>' +
          GameTimer.actionBar(hints) +
          '<div class="wend-word-list" id="word-list"></div>' +
          '<div class="how-to-play"><strong>How to play</strong><p>Drag through letters to find hidden words (' +
            puzzle.wordLengths.join(', ') + ' letters). Use every tile exactly once.</p></div>' +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'wend');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped', 'wend-solved-state');
      }

      container.querySelector('#btn-reset').onclick = reset;
      container.querySelector('#btn-undo').onclick = undo;
      if (!isReview) {
        hintCooldown = GameTimer.bindHintCooldown(container, hint);
        bindDrag();
      }
      renderAll();
      if (isReview) App.renderReviewFooter(container, ctx, 'wend', existing);
    }

    function bindDrag() {
      var board = container.querySelector('#wend-board');

      function cellFromPoint(clientX, clientY) {
        var el = document.elementFromPoint(clientX, clientY);
        if (!el) return null;
        var cell = el.closest('.wend-active');
        if (!cell || !board.contains(cell)) return null;
        return [+cell.dataset.r, +cell.dataset.c];
      }

      function onStart(e) {
        if (solved) return;
        if (e.button !== undefined && e.button !== 0) return;
        var p = cellFromPoint(e.clientX, e.clientY);
        if (!p || isLocked(p[0], p[1])) return;
        dragging = true;
        currentPath = [p];
        if (board.setPointerCapture && e.pointerId !== undefined) {
          try { board.setPointerCapture(e.pointerId); } catch (err) {}
        }
        e.preventDefault();
        renderBoard();
      }

      function onMove(e) {
        if (!dragging) return;
        var p = cellFromPoint(e.clientX, e.clientY);
        if (!p) return;
        extendPath(p[0], p[1]);
        e.preventDefault();
      }

      function onEnd(e) {
        if (!dragging) return;
        dragging = false;
        if (board.releasePointerCapture && e.pointerId !== undefined) {
          try { board.releasePointerCapture(e.pointerId); } catch (err) {}
        }
        tryCompletePath();
        e.preventDefault();
      }

      board.addEventListener('pointerdown', onStart);
      board.addEventListener('pointermove', onMove);
      board.addEventListener('pointerup', onEnd);
      board.addEventListener('pointercancel', onEnd);
    }

    function reset() {
      if (solved) return;
      foundWords = [];
      currentPath = [];
      hintedCells = {};
      dragging = false;
      renderAll();
    }

    function undo() {
      if (solved) return;
      if (currentPath.length) currentPath.pop();
      else if (foundWords.length) foundWords.pop();
      renderAll();
    }

    function hint() {
      if (solved) return;
      for (var wi = 0; wi < puzzle.words.length; wi++) {
        if (foundWords.some(function (f) { return f.word === puzzle.words[wi]; })) continue;
        var path = puzzle.solutionPaths[wi];
        var word = puzzle.words[wi];
        for (var pi = 0; pi < path.length; pi++) {
          var p = path[pi];
          var key = p[0] + ',' + p[1];
          if (hintedCells[key]) continue;
          if (foundWords.some(function (f) {
            return f.path.some(function (q) { return q[0] === p[0] && q[1] === p[1]; });
          })) continue;
          hintedCells[key] = { word: word, letter: puzzle.letters[p[0]][p[1]] };
          hints++;
          container.querySelector('#hint-n').textContent = hints;
          renderAll();
          return;
        }
      }
    }

    function sameWordNeighbor(r, c, dr, dc) {
      var nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= puzzle.rows || nc < 0 || nc >= puzzle.cols) return false;
      if (puzzle.walls[nr][nc]) return false;
      var here = cellOwner(r, c);
      var there = cellOwner(nr, nc);
      if (!here || !there) return false;
      if (here.type === 'current' || there.type === 'current') return false;
      if (!here.word || !there.word) return false;
      return here.word === there.word;
    }

    function renderBoard() {
      var board = container.querySelector('#wend-board');
      var cellSize = Math.min(72, Math.floor(GameTimer.contentWidth() / puzzle.cols));
      board.style.gridTemplateColumns = 'repeat(' + puzzle.cols + ', ' + cellSize + 'px)';
      var html = '';
      for (var r = 0; r < puzzle.rows; r++) {
        for (var c = 0; c < puzzle.cols; c++) {
          if (puzzle.walls[r][c]) {
            html += '<div class="wend-cell wend-wall" style="width:' + cellSize + 'px;height:' + cellSize + 'px"></div>';
            continue;
          }
          var letter = puzzle.letters[r][c];
          var owner = cellOwner(r, c);
          var cls = 'wend-cell wend-active';
          var cellStyle = 'width:' + cellSize + 'px;height:' + cellSize + 'px;';
          var letterCls = 'wend-letter';
          var letterStyle = '';

          if (owner && owner.type !== 'current') {
            cls += owner.type === 'found' ? ' wend-solved' : ' wend-hinted';
            cellStyle += 'background:' + owner.color + ';';
            letterCls += ' colored';
            letterStyle = 'background:rgba(255,255,255,0.95);color:' + owner.color + ';';
          } else if (owner && owner.type === 'current') {
            cls += ' wend-current';
            cellStyle += 'background:' + (owner.color || '#b0aea8') + ';';
            letterCls += ' colored';
            letterStyle = 'background:#fff;color:' + (owner.word ? owner.color : '#555') + ';';
          } else {
            cls += ' wend-unsolved';
            cellStyle += 'background:#e0ded8;';
          }

          if (!sameWordNeighbor(r, c, -1, 0)) cellStyle += 'border-top:2px solid #555;';
          if (!sameWordNeighbor(r, c, 0, -1)) cellStyle += 'border-left:2px solid #555;';
          if (!sameWordNeighbor(r, c, 1, 0)) cellStyle += 'border-bottom:2px solid #555;';
          if (!sameWordNeighbor(r, c, 0, 1)) cellStyle += 'border-right:2px solid #555;';

          var isStart = owner && owner.type === 'found' && foundWords.some(function (f) {
            return f.path[0][0] === r && f.path[0][1] === c;
          });

          html += '<div class="' + cls + '" data-r="' + r + '" data-c="' + c + '" style="' + cellStyle + '">' +
            '<span class="' + letterCls + '" style="' + letterStyle + '">' + letter + '</span>' +
            (isStart ? '<span class="wend-check">✓</span>' : '') +
          '</div>';
        }
      }
      board.innerHTML = html;
    }

    function renderWordList() {
      var el = container.querySelector('#word-list');
      var html = '';

      foundWords.forEach(function (fw) {
        var color = wordColor(fw.word);
        var chips = fw.word.split('').map(function (ch) {
          return '<span class="wend-chip" style="background:' + color + '">' + ch + '</span>';
        }).join('');
        html += '<div class="wend-word-row done">' + chips + '<span class="wend-done-check">✓</span></div>';
      });

      var remaining = puzzle.words.filter(function (w) {
        return !foundWords.some(function (f) { return f.word === w; });
      }).map(function (w) { return w.length; }).sort(function (a, b) { return a - b; });

      remaining.forEach(function (len) {
        html += '<div class="wend-word-row"><span class="wend-len-badge">' + len + ' letters</span></div>';
      });

      el.innerHTML = html;
    }

    function renderAll() {
      renderBoard();
      renderWordList();
    }

    function showSolvedBar() {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.wend-solved-bar')) return;
      panel.classList.add('wend-solved-state');
      var bar = document.createElement('div');
      bar.className = 'wend-solved-bar';
      bar.innerHTML =
        '<p class="wend-solved-msg">Solved in ' + Daily.formatTime(solvedData.timeMs) +
          ' · ' + solvedData.hints + ' hint' + (solvedData.hints === 1 ? '' : 's') + '</p>' +
        '<button type="button" class="btn-wend-ok" id="btn-wend-ok">OK</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-wend-ok').onclick = function () {
        App.showWin(container, ctx, 'wend', solvedData);
      };
    }

    function checkWin() {
      if (solved || foundWords.length !== puzzle.words.length) return;
      if (!WendPuzzle.validate(puzzle)) return;
      var covered = {};
      foundWords.forEach(function (fw) {
        fw.path.forEach(function (p) { covered[p[0] + ',' + p[1]] = true; });
      });
      for (var r = 0; r < puzzle.rows; r++)
        for (var c = 0; c < puzzle.cols; c++)
          if (!puzzle.walls[r][c] && !covered[r + ',' + c]) return;
      if (hintCooldown) hintCooldown.destroy();
      var timeMs = timer.stop();
      solved = true;
      dragging = false;
      solvedData = { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) };
      GameStorage.saveResult(ctx.date, 'wend', ctx.user.id, solvedData);
      renderAll();
      showSolvedBar();
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.wend = {
    id: 'wend',
    name: 'Wend',
    tagline: 'Weave through words',
    icon: '🔤',
    render: render,
    renderReview: function (container, ctx, result) { render(container, ctx); }
  };
})(window);
