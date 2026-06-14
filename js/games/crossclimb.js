(function (global) {
  function render(container, ctx) {
    var puzzle = CrossclimbPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'crossclimb', ctx.user.id);
    var isReview = !!existing;

    var len = puzzle.length;
    var phase = isReview ? 'solved' : 'guess';
    var slotOrder = puzzle.slotOrder.slice();
    var slotInputs = isReview
      ? slotOrder.map(function (i) { return puzzle.chain[i]; })
      : slotOrder.map(function () { return ''; });
    var slotSolved = slotOrder.map(function () { return isReview; });
    var rowOrder = isReview ? [0, 1, 2, 3, 4] : slotOrder.slice();
    var topInput = isReview ? puzzle.top : '';
    var bottomInput = isReview ? puzzle.bottom : '';
    var topSolved = isReview;
    var bottomSolved = isReview;
    var activeCap = 'top';
    var hints = isReview ? (existing.hints || 0) : 0;
    var timer = null;
    var solved = isReview;
    var solvedData = isReview ? existing : null;
    var dragFrom = null;
    var orderDir = isReview ? 'forward' : null;
    var activeSlot = null;
    var hintCooldownUntil = 0;
    var revealCooldownUntil = 0;
    var cooldownTimer = null;
    var HINT_CD = GameTimer.HINT_CD_MS;
    var REVEAL_CD = 10000;

    function chainWord(idx) { return puzzle.chain[idx]; }

    function allMiddleSolved() {
      return slotSolved.every(Boolean);
    }

    function firstUnsolvedSlot() {
      for (var i = 0; i < slotSolved.length; i++) {
        if (!slotSolved[i]) return i;
      }
      return 0;
    }

    function targetSlot() {
      if (phase === 'guess' && activeSlot !== null && !slotSolved[activeSlot]) return activeSlot;
      return firstUnsolvedSlot();
    }

    function firstUnsolvedCap() {
      if (!topSolved) return 'top';
      if (!bottomSolved) return 'bot';
      return 'top';
    }

    function targetCap() {
      if (phase !== 'compound') return 'top';
      if (activeCap === 'top' && !topSolved) return 'top';
      if (activeCap === 'bot' && !bottomSolved) return 'bot';
      return firstUnsolvedCap();
    }

    function capWord(which) {
      if (orderDir === 'reverse') return which === 'top' ? puzzle.bottom : puzzle.top;
      return which === 'top' ? puzzle.top : puzzle.bottom;
    }

    function capHintText(which) {
      return which === 'top'
        ? 'One letter different from the 1st middle row'
        : 'One letter different from the last middle row';
    }

    function detectLadderDirection() {
      var forward = true;
      var reverse = true;
      for (var j = 0; j < 5; j++) {
        if (rowOrder[j] !== j) forward = false;
        if (rowOrder[j] !== 4 - j) reverse = false;
      }
      if (forward) return 'forward';
      if (reverse) return 'reverse';
      return null;
    }

    function isValidLadderSequence() {
      var words = rowOrder.map(function (i) { return puzzle.chain[i]; });
      for (var i = 0; i < words.length - 1; i++) {
        if (!CrossclimbPuzzle.differByOne(words[i], words[i + 1])) return false;
      }
      return true;
    }

    function capInput(which) {
      return which === 'top' ? topInput : bottomInput;
    }

    function setCapInput(which, val) {
      if (which === 'top') topInput = val;
      else bottomInput = val;
    }

    function setCapSolved(which, val) {
      if (which === 'top') topSolved = val;
      else bottomSolved = val;
    }

    function enterCompoundPhase() {
      phase = 'compound';
      activeCap = firstUnsolvedCap();
      renderBoard();
      updateActionButtons();
    }

    function tryAdvanceFromReorder() {
      var dir = detectLadderDirection();
      if (!dir || !isValidLadderSequence()) return false;
      orderDir = dir;
      enterCompoundPhase();
      return true;
    }

    function letterBoxes(word, kind, revealedMask) {
      var chars = (word || '').toUpperCase().split('');
      while (chars.length < len) chars.push('');
      var html = '<div class="cc-word cc-' + kind + '">';
      for (var i = 0; i < len; i++) {
        var ch = chars[i] || '';
        var hidden = revealedMask && !revealedMask[i] && !ch;
        html += '<span class="cc-cell">' + (hidden ? '' : ch) + '</span>';
      }
      html += '</div>';
      return html;
    }

    function hiddenWord(kind) {
      var html = '<div class="cc-word cc-' + kind + ' cc-hidden">';
      for (var i = 0; i < len; i++) html += '<span class="cc-cell">?</span>';
      return html + '</div>';
    }

    function capGuessRow(value, id) {
      var chars = (value || '').toUpperCase().split('');
      var html = '<div class="cc-word cc-cap cc-cap-edit">';
      for (var i = 0; i < len; i++) {
        html += '<input class="cc-cell cc-cell-input" id="' + id + '-' + i + '" data-cap="' + id + '" data-idx="' + i + '" maxlength="1" value="' + (chars[i] || '') + '">';
      }
      return html + '</div>';
    }

    function readCapInput(id) {
      var out = '';
      for (var i = 0; i < len; i++) {
        var el = container.querySelector('#' + id + '-' + i);
        out += (el && el.value) ? el.value.toUpperCase() : '';
      }
      return out;
    }

    function bindCapInputs(id, setter, which) {
      for (var i = 0; i < len; i++) {
        (function (idx) {
          var el = container.querySelector('#' + id + '-' + idx);
          if (!el) return;
          el.onfocus = function () {
            activeCap = which;
            highlightCapRows();
          };
          el.oninput = function () {
            activeCap = which;
            el.value = el.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
            setter(readCapInput(id));
            if (el.value && idx < len - 1) {
              var next = container.querySelector('#' + id + '-' + (idx + 1));
              if (next) next.focus();
            }
            if (readCapInput(id).length === len && readCapInput(id) === capWord(which)) {
              setCapSolved(which, true);
            }
            checkCompound();
          };
          el.onkeydown = function (e) {
            if (e.key === 'Backspace' && !el.value && idx > 0) {
              var prev = container.querySelector('#' + id + '-' + (idx - 1));
              if (prev) prev.focus();
            }
          };
        })(i);
      }
    }

    function highlightCapRows() {
      var board = container.querySelector('#cc-board');
      if (!board) return;
      board.querySelectorAll('.cc-row-cap').forEach(function (row, idx) {
        var isTop = idx === 0;
        var isActive = (isTop && activeCap === 'top' && !topSolved) ||
          (!isTop && activeCap === 'bot' && !bottomSolved);
        row.classList.toggle('is-active-row', isActive);
      });
    }

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          GameTimer.headerHtml(Daily.difficulty(ctx.date)) +
          '<div class="cc-board" id="cc-board" style="max-width:' + GameTimer.contentWidth() + 'px"></div>' +
          '<div class="cc-actions">' +
            '<button type="button" class="btn-game btn-cooldown" id="btn-reveal-row">' +
              '<span class="btn-cooldown-fill" aria-hidden="true"></span>' +
              '<span class="btn-cooldown-label">Reveal row</span>' +
            '</button>' +
            '<button type="button" class="btn-game btn-cooldown" id="btn-hint">' +
              '<span class="btn-cooldown-fill" aria-hidden="true"></span>' +
              '<span class="btn-cooldown-label">Hint <span class="hint-badge" id="hint-n">0</span></span>' +
            '</button>' +
          '</div>' +
        '</div>';

      timer = isReview ? null : GameTimer.createForGame(container, ctx, 'crossclimb');
      if (isReview) {
        var tel = container.querySelector('.game-timer-val');
        if (tel) {
          tel.textContent = Daily.formatTimer(existing.timeMs);
          tel.classList.add('timer-frozen');
        }
        container.querySelector('.game-panel').classList.add('game-timer-stopped', 'cc-solved-state');
      }

      container.querySelector('#btn-reveal-row').onclick = revealRow;
      container.querySelector('#btn-hint').onclick = revealLetter;
      activeSlot = firstUnsolvedSlot();
      if (!isReview) {
        cooldownTimer = setInterval(tickCooldowns, 50);
        tickCooldowns();
      }
      renderBoard();
      updateActionButtons();
      if (isReview) App.renderReviewFooter(container, ctx, 'crossclimb', existing);
    }

    function updateActionButtons() {
      var revealBtn = container.querySelector('#btn-reveal-row');
      var hintBtn = container.querySelector('#btn-hint');
      var hintPhase = (phase === 'guess' || phase === 'compound') && !solved;
      if (revealBtn) revealBtn.hidden = !hintPhase;
      if (hintBtn) hintBtn.hidden = !hintPhase;
      tickCooldowns();
    }

    function tickCooldowns() {
      updateCooldownBtn('#btn-hint', hintCooldownUntil, HINT_CD);
      updateCooldownBtn('#btn-reveal-row', revealCooldownUntil, REVEAL_CD);
    }

    function updateCooldownBtn(sel, until, duration) {
      var btn = container.querySelector(sel);
      if (!btn || btn.hidden) return;
      var now = Date.now();
      if (now >= until) {
        btn.disabled = false;
        btn.classList.remove('is-cooling');
        btn.style.setProperty('--cooldown-pct', '0');
        return;
      }
      btn.disabled = true;
      btn.classList.add('is-cooling');
      btn.style.setProperty('--cooldown-pct', String(Math.max(0, (until - now) / duration)));
    }

    function startHintCooldown() {
      hintCooldownUntil = Date.now() + HINT_CD;
      tickCooldowns();
    }

    function startRevealCooldown() {
      revealCooldownUntil = Date.now() + REVEAL_CD;
      tickCooldowns();
    }

    function renderBoard() {
      var board = container.querySelector('#cc-board');
      var html = '<div class="cc-stack-wrap"><div class="cc-rail cc-rail-left"></div><div class="cc-stack">';

      if (phase === 'solved') {
        html += '<div class="cc-row cc-row-cap">' + letterBoxes(capWord('top'), 'cap', null) + '</div>';
        html += '<p class="cc-clue cc-clue-cap">' + capHintText('top') + '</p>';
        if (puzzle.compound) {
          html += '<p class="cc-compound-solved">' + puzzle.top + ' + ' + puzzle.bottom + ' = ' + puzzle.compound + '</p>';
        }
        html += '<div class="cc-connector">=</div>';
      } else if (phase === 'compound') {
        var topRowCls = activeCap === 'top' && !topSolved ? ' is-active-row' : '';
        html += '<div class="cc-row cc-row-cap' + topRowCls + '">' +
          (topSolved ? letterBoxes(capWord('top'), 'cap', null) : capGuessRow(topInput, 'top-cap')) +
        '</div>';
        html += '<p class="cc-clue cc-clue-cap">' + capHintText('top') + '</p>';
        html += '<div class="cc-connector">=</div>';
      } else {
        html += '<div class="cc-row cc-row-cap">' + hiddenWord('cap') + '</div>';
        html += '<div class="cc-connector cc-connector-dim">=</div>';
      }

      var order = phase === 'guess' ? slotOrder : rowOrder;
      for (var s = 0; s < 5; s++) {
        var chainIdx = order[s];
        var word = chainWord(chainIdx);
        var clue = puzzle.middleClues[chainIdx].clue;
        var midKind = 'mid';
        var wordHtml;

        if (phase === 'guess') {
          if (slotSolved[s]) {
            wordHtml = letterBoxes(word, 'mid', null);
          } else {
            var activeCls = s === activeSlot ? ' is-active' : '';
            wordHtml = '<div class="cc-guess-row">' +
              '<input class="cc-guess-input' + activeCls + '" data-slot="' + s + '" maxlength="' + len + '" placeholder="' + Array(len + 1).join('_') + '" value="' + slotInputs[s] + '">' +
            '</div>';
          }
        } else {
          wordHtml = letterBoxes(word, 'mid', null);
        }

        var dragAttr = phase === 'reorder' ? ' draggable="true" data-drag="' + s + '"' : '';
        var rowActive = phase === 'guess' && s === activeSlot && !slotSolved[s] ? ' is-active-row' : '';
        html += '<div class="cc-row cc-row-mid' + rowActive + '"' + dragAttr + '>' + wordHtml +
          '<p class="cc-clue">' + clue + '</p></div>';
        if (s < 4) html += '<div class="cc-connector' + (phase === 'reorder' ? ' cc-connector-active' : '') + '">=</div>';
      }

      if (phase === 'solved') {
        html += '<div class="cc-connector">=</div>';
        html += '<div class="cc-row cc-row-cap">' + letterBoxes(capWord('bot'), 'cap', null) + '</div>';
        html += '<p class="cc-clue cc-clue-cap">' + capHintText('bot') + '</p>';
      } else if (phase === 'compound') {
        html += '<div class="cc-connector">=</div>';
        var botRowCls = activeCap === 'bot' && !bottomSolved ? ' is-active-row' : '';
        html += '<div class="cc-row cc-row-cap' + botRowCls + '">' +
          (bottomSolved ? letterBoxes(capWord('bot'), 'cap', null) : capGuessRow(bottomInput, 'bot-cap')) +
        '</div>';
        html += '<p class="cc-clue cc-clue-cap">' + capHintText('bot') + '</p>';
      } else {
        html += '<div class="cc-connector cc-connector-dim">=</div>';
        html += '<div class="cc-row cc-row-cap">' + hiddenWord('cap') + '</div>';
      }

      html += '</div><div class="cc-rail cc-rail-right"></div></div>';

      if (phase === 'reorder') {
        html += '<p class="cc-phase-hint">Drag rows into order — each word must differ by exactly one letter from its neighbor. Either top-to-bottom or bottom-to-top works.</p>';
      }
      if (phase === 'compound' && puzzle.compoundClue) {
        html += '<p class="cc-compound-goal">' + puzzle.compoundClue +
          ' <span class="cc-compound-len">(' + puzzle.compound.length + ' letters)</span></p>';
      }

      board.innerHTML = html;

      if (phase === 'guess') {
        board.querySelectorAll('.cc-guess-input').forEach(function (inp) {
          inp.onfocus = function () {
            activeSlot = +inp.dataset.slot;
            board.querySelectorAll('.cc-row-mid').forEach(function (row) {
              var slotInp = row.querySelector('.cc-guess-input');
              row.classList.toggle('is-active-row', slotInp && +slotInp.dataset.slot === activeSlot);
            });
            board.querySelectorAll('.cc-guess-input').forEach(function (el) {
              el.classList.toggle('is-active', +el.dataset.slot === activeSlot);
            });
          };
          inp.oninput = function () {
            var si = +inp.dataset.slot;
            activeSlot = si;
            slotInputs[si] = inp.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, len);
            inp.value = slotInputs[si];
            if (slotInputs[si].length === len) {
              if (slotInputs[si] === chainWord(slotOrder[si])) {
                slotSolved[si] = true;
                if (allMiddleSolved()) {
                  phase = 'reorder';
                  rowOrder = slotOrder.slice();
                  renderBoard();
                  tryAdvanceFromReorder();
                  updateActionButtons();
                  return;
                }
                activeSlot = firstUnsolvedSlot();
                renderBoard();
              }
            }
          };
        });
        var focusInp = board.querySelector('.cc-guess-input[data-slot="' + activeSlot + '"]') ||
          board.querySelector('.cc-guess-input');
        if (focusInp) focusInp.focus();
      }

      if (phase === 'reorder') {
        bindReorder(board);
      }

      if (phase === 'compound') {
        if (!topSolved) bindCapInputs('top-cap', function (v) { topInput = v; }, 'top');
        if (!bottomSolved) bindCapInputs('bot-cap', function (v) { bottomInput = v; }, 'bot');
        var focusId = activeCap === 'bot' && !bottomSolved ? 'bot-cap-0' : 'top-cap-0';
        if (activeCap === 'top' && topSolved && !bottomSolved) focusId = 'bot-cap-0';
        var focusEl = container.querySelector('#' + focusId);
        if (focusEl) focusEl.focus();
      }
    }

    function bindReorder(board) {
      var rows = board.querySelectorAll('.cc-row-mid');
      rows.forEach(function (row) {
        row.ondragstart = function (e) {
          dragFrom = +row.dataset.drag;
          e.dataTransfer.effectAllowed = 'move';
        };
        row.ondragover = function (e) { e.preventDefault(); };
        row.ondrop = function (e) {
          e.preventDefault();
          var to = +row.dataset.drag;
          if (dragFrom === null || dragFrom === to) return;
          var moved = rowOrder.splice(dragFrom, 1)[0];
          rowOrder.splice(to, 0, moved);
          dragFrom = null;
          renderBoard();
          checkReorder();
        };
      });
    }

    function checkReorder() {
      tryAdvanceFromReorder();
    }

    function checkCompound() {
      if (!topSolved && topInput.length === len && topInput === capWord('top')) topSolved = true;
      if (!bottomSolved && bottomInput.length === len && bottomInput === capWord('bot')) bottomSolved = true;
      if (!topSolved || !bottomSolved) return;
      finishSolve();
    }

    function bumpHints() {
      hints++;
      container.querySelector('#hint-n').textContent = hints;
    }

    function revealCompoundRow() {
      if (Date.now() < revealCooldownUntil) return;
      var which = targetCap();
      if (which === 'top' && topSolved) which = 'bot';
      if (which === 'bot' && bottomSolved) return;
      if (topSolved && bottomSolved) return;

      setCapInput(which, capWord(which));
      setCapSolved(which, true);
      bumpHints();
      startRevealCooldown();
      activeCap = firstUnsolvedCap();
      renderBoard();
      checkCompound();
    }

    function revealCompoundLetter() {
      if (Date.now() < hintCooldownUntil) return;
      var which = targetCap();
      if (which === 'top' && topSolved) which = 'bot';
      if (which === 'bot' && bottomSolved) return;
      if (which === 'top' && topSolved) return;

      var word = capWord(which);
      var cur = capInput(which) || '';
      for (var c = 0; c < len; c++) {
        if (cur.charAt(c) !== word.charAt(c)) {
          setCapInput(which, cur.substring(0, c) + word.charAt(c) + cur.substring(c + 1));
          bumpHints();
          startHintCooldown();
          if (capInput(which).length === len && capInput(which) === word) {
            setCapSolved(which, true);
            activeCap = firstUnsolvedCap();
          }
          renderBoard();
          checkCompound();
          return;
        }
      }
      setCapInput(which, word.charAt(0));
      bumpHints();
      startHintCooldown();
      renderBoard();
      checkCompound();
    }

    function revealRow() {
      if (solved) return;
      if (phase === 'compound') {
        revealCompoundRow();
        return;
      }
      if (phase !== 'guess') return;
      if (Date.now() < revealCooldownUntil) return;
      var i = targetSlot();
      if (slotSolved[i]) return;
      slotInputs[i] = chainWord(slotOrder[i]);
      slotSolved[i] = true;
      bumpHints();
      startRevealCooldown();
      if (allMiddleSolved()) {
        phase = 'reorder';
        rowOrder = slotOrder.slice();
        renderBoard();
        tryAdvanceFromReorder();
        updateActionButtons();
        return;
      }
      activeSlot = firstUnsolvedSlot();
      renderBoard();
    }

    function revealLetter() {
      if (solved) return;
      if (phase === 'compound') {
        revealCompoundLetter();
        return;
      }
      if (phase !== 'guess') return;
      if (Date.now() < hintCooldownUntil) return;
      var i = targetSlot();
      if (slotSolved[i]) return;
      var word = chainWord(slotOrder[i]);
      var cur = slotInputs[i] || '';
      for (var c = 0; c < len; c++) {
        if (cur.charAt(c) !== word.charAt(c)) {
          slotInputs[i] = cur.substring(0, c) + word.charAt(c) + cur.substring(c + 1);
          bumpHints();
          startHintCooldown();
          if (slotInputs[i].length === len && slotInputs[i] === word) {
            slotSolved[i] = true;
            if (allMiddleSolved()) {
              phase = 'reorder';
              rowOrder = slotOrder.slice();
              renderBoard();
              tryAdvanceFromReorder();
              updateActionButtons();
              return;
            }
            activeSlot = firstUnsolvedSlot();
          }
          renderBoard();
          return;
        }
      }
      slotInputs[i] = word.charAt(0);
      bumpHints();
      startHintCooldown();
      renderBoard();
    }

    function finishSolve() {
      if (solved) return;
      var timeMs = timer.stop();
      solved = true;
      phase = 'solved';
      if (cooldownTimer) {
        clearInterval(cooldownTimer);
        cooldownTimer = null;
      }
      solvedData = { timeMs: timeMs, hints: hints, score: Math.max(0, 100 - hints * 10) };
      GameStorage.saveResult(ctx.date, 'crossclimb', ctx.user.id, solvedData);
      renderBoard();
      updateActionButtons();
      showSolvedBar();
    }

    function showSolvedBar() {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.cc-solved-bar')) return;
      panel.classList.add('cc-solved-state');
      var bar = document.createElement('div');
      bar.className = 'cc-solved-bar';
      bar.innerHTML =
        '<p class="cc-solved-msg">Solved in ' + Daily.formatTime(solvedData.timeMs) +
          ' · ' + solvedData.hints + ' hint' + (solvedData.hints === 1 ? '' : 's') + '</p>' +
        '<button type="button" class="btn-cc-ok" id="btn-cc-ok">OK</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-cc-ok').onclick = function () {
        App.showWin(container, ctx, 'crossclimb', solvedData);
      };
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.crossclimb = {
    id: 'crossclimb',
    name: 'Crossclimb',
    tagline: 'Unlock a trivia ladder',
    icon: '🪜',
    render: render,
    renderReview: function (container, ctx, result) { render(container, ctx); }
  };
})(window);
