(function (global) {
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderReview(container, ctx, result, puzzle) {
    var guesses = (result.extra && result.extra.guesses) || '—';
    var won = !result.extra || result.extra.won !== false;
    var label = PinpointPuzzle.answerLabel(puzzle);
    container.innerHTML =
      '<div class="game-panel">' +
        '<p class="game-instructions">Five words share a connection — they may be in the same category, or the same word may go <strong>before</strong> or <strong>after</strong> each one.</p>' +
        '<div class="pinpoint-words">' +
          puzzle.words.map(function (w) {
            return '<div class="pinpoint-word revealed">' + escapeHtml(w) + '</div>';
          }).join('') +
        '</div>' +
        (!won
          ? '<div class="pinpoint-result lose">The answer was: <strong>' + escapeHtml(label) + '</strong></div>'
          : '<p class="pinpoint-solved-cat" style="margin-top:16px">' + escapeHtml(label) + '</p>') +
      '</div>';
    App.renderReviewFooter(container, ctx, 'pinpoint', result);
  }

  function render(container, ctx) {
    var puzzle = PinpointPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'pinpoint', ctx.user.id);
    if (existing) { renderReview(container, ctx, existing, puzzle); return; }

    var reveals = 1;
    var wrongGuesses = [];
    var gameOver = false;
    var maxGuesses = puzzle.maxGuesses;
    var answerText = PinpointPuzzle.answerLabel(puzzle);

    function build() {
      container.innerHTML =
        '<div class="game-panel">' +
          '<p class="game-instructions">Five words share a connection — they may be in the same category, or the same word may go <strong>before</strong> or <strong>after</strong> each one. Guess in as few tries as possible!</p>' +
          '<div class="pinpoint-words" id="words"></div>' +
          '<div class="pinpoint-guess">' +
            '<input type="text" id="guess-input" placeholder="Category, or word before/after..." autocomplete="off">' +
            '<button class="btn btn-primary" id="btn-guess">Guess</button>' +
          '</div>' +
          '<p class="muted pinpoint-meta">Reveals: <span id="reveal-n">1</span>/5 · Guesses: <span id="guess-n">0</span>/' + maxGuesses + '</p>' +
          '<div class="pinpoint-guess-history" id="guess-history"></div>' +
          '<div id="feedback"></div>' +
        '</div>';

      renderWords();
      renderGuessHistory();
      container.querySelector('#btn-guess').onclick = submitGuess;
      container.querySelector('#guess-input').onkeydown = function (e) { if (e.key === 'Enter') submitGuess(); };
    }

    function renderWords() {
      var el = container.querySelector('#words');
      el.innerHTML = puzzle.words.map(function (w, i) {
        return '<div class="pinpoint-word' + (i < reveals ? ' revealed' : '') + '">' + (i < reveals ? escapeHtml(w) : '???') + '</div>';
      }).join('');
      container.querySelector('#reveal-n').textContent = reveals;
    }

    function renderGuessHistory() {
      var el = container.querySelector('#guess-history');
      el.innerHTML = wrongGuesses.map(function (g) {
        return '<div class="pinpoint-wrong-guess">' + escapeHtml(g) + '</div>';
      }).join('');
      container.querySelector('#guess-n').textContent = wrongGuesses.length;
    }

    function disableInput() {
      container.querySelector('#guess-input').disabled = true;
      container.querySelector('#btn-guess').disabled = true;
    }

    function saveResult(won, totalGuesses, score) {
      GameStorage.saveResult(ctx.date, 'pinpoint', ctx.user.id, {
        timeMs: 0,
        hints: 0,
        score: score,
        extra: { guesses: totalGuesses, won: won, reveals: 5, type: puzzle.type }
      });
    }

    function submitGuess() {
      if (gameOver) return;
      var val = container.querySelector('#guess-input').value.trim();
      if (!val) return;

      var totalGuesses = wrongGuesses.length + 1;

      if (PinpointPuzzle.isCorrect(puzzle, val)) {
        gameOver = true;
        disableInput();
        reveals = 5;
        renderWords();
        var score = PinpointPuzzle.score(totalGuesses, maxGuesses);
        saveResult(true, totalGuesses, score);
        showEndBar(true, totalGuesses, score);
        return;
      }

      wrongGuesses.push(val);
      container.querySelector('#guess-input').value = '';
      renderGuessHistory();

      if (reveals < 5) {
        reveals++;
        renderWords();
      }

      if (wrongGuesses.length >= maxGuesses) {
        gameOver = true;
        disableInput();
        reveals = 5;
        renderWords();
        saveResult(false, maxGuesses, 0);
        container.querySelector('#feedback').innerHTML =
          '<div class="pinpoint-result lose">Out of guesses! The answer was: <strong>' + escapeHtml(answerText) + '</strong></div>';
        showEndBar(false, maxGuesses, 0);
        return;
      }

      container.querySelector('#feedback').innerHTML = '';
    }

    function showEndBar(won, totalGuesses, score) {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.pinpoint-solved-bar')) return;
      panel.classList.add('pinpoint-solved-state');
      var bar = document.createElement('div');
      bar.className = 'pinpoint-solved-bar';
      bar.innerHTML =
        '<p class="pinpoint-solved-msg">' +
          (won
            ? 'Solved in ' + totalGuesses + ' guess' + (totalGuesses === 1 ? '' : 'es') + ' · Score ' + score
            : 'Out of guesses · Score 0') +
        '</p>' +
        (won ? '<p class="pinpoint-solved-cat">' + escapeHtml(answerText) + '</p>' : '') +
        '<button type="button" class="btn-pinpoint-ok" id="btn-pinpoint-ok">OK</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-pinpoint-ok').onclick = function () {
        App.navigate('');
      };
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.pinpoint = {
    id: 'pinpoint',
    name: 'Pinpoint',
    tagline: 'Guess the connection',
    icon: '🎯',
    render: render,
    renderReview: function (container, ctx, result) {
      renderReview(container, ctx, result, PinpointPuzzle.generate(ctx.date));
    }
  };
})(window);
