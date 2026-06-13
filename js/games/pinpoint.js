(function (global) {
  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function render(container, ctx) {
    var puzzle = PinpointPuzzle.generate(ctx.date);
    var existing = GameStorage.getResult(ctx.date, 'pinpoint', ctx.user.id);
    if (existing) { renderDone(container, ctx, existing, puzzle); return; }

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
        var solvedData = {
          guesses: totalGuesses,
          score: score,
          message: answerText
        };
        GameStorage.saveResult(ctx.date, 'pinpoint', ctx.user.id, {
          timeMs: 0,
          hints: 0,
          score: score,
          extra: { guesses: totalGuesses, reveals: reveals, type: puzzle.type }
        });
        showSolvedBar(solvedData);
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
        container.querySelector('#feedback').innerHTML =
          '<div class="pinpoint-result lose">Out of guesses! The answer was: <strong>' + escapeHtml(answerText) + '</strong></div>';
        return;
      }

      container.querySelector('#feedback').innerHTML = '';
    }

    function showSolvedBar(data) {
      var panel = container.querySelector('.game-panel');
      if (!panel || panel.querySelector('.pinpoint-solved-bar')) return;
      panel.classList.add('pinpoint-solved-state');
      var bar = document.createElement('div');
      bar.className = 'pinpoint-solved-bar';
      bar.innerHTML =
        '<p class="pinpoint-solved-msg">Solved in ' + data.guesses +
          ' guess' + (data.guesses === 1 ? '' : 'es') + ' · Score ' + data.score + '</p>' +
        '<p class="pinpoint-solved-cat">' + escapeHtml(answerText) + '</p>' +
        '<button type="button" class="btn-pinpoint-ok" id="btn-pinpoint-ok">OK</button>';
      panel.appendChild(bar);
      bar.querySelector('#btn-pinpoint-ok').onclick = function () {
        App.showWin(container, ctx, 'pinpoint', data);
      };
    }

    function renderDone(container, ctx, result, puzzle) {
      var guesses = (result.extra && result.extra.guesses) || result.hints || '—';
      var label = PinpointPuzzle.answerLabel(puzzle);
      container.innerHTML =
        '<div class="game-panel win-screen">' +
          '<h2>Already played today!</h2>' +
          '<p>Answer was: <strong>' + escapeHtml(label) + '</strong></p>' +
          '<div class="win-stats">' +
            '<div class="win-stat"><div class="val">' + guesses + '</div><div class="lbl">Guesses</div></div>' +
            (result.score !== undefined
              ? '<div class="win-stat"><div class="val">' + result.score + '</div><div class="lbl">Score</div></div>'
              : '') +
          '</div>' +
          App.renderLeaderboard(ctx.date, 'pinpoint') +
          '<div class="share-row"><button class="btn btn-secondary" id="btn-home">Back to Games</button></div>' +
        '</div>';
      container.querySelector('#btn-home').onclick = function () { App.navigate(''); };
    }

    build();
  }

  global.Games = global.Games || {};
  global.Games.pinpoint = { id: 'pinpoint', name: 'Pinpoint', tagline: 'Guess the connection', icon: '🎯', render: render };
})(window);
