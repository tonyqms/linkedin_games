(function (global) {
  var GAME_ORDER = ['wend', 'patches', 'sudoku', 'zip', 'tango', 'queens', 'pinpoint', 'crossclimb'];
  global.GAME_LIST = GAME_ORDER.map(function (id) { return global.Games[id]; }).filter(Boolean);

  var main = document.getElementById('main');
  var pageTitle = document.getElementById('page-title');
  var btnBack = document.getElementById('btn-back');
  var userChip = document.getElementById('user-chip');
  var userAvatar = document.getElementById('user-avatar');
  var userName = document.getElementById('user-name');
  var userModal = document.getElementById('user-modal');
  var userPicker = document.getElementById('user-picker');
  var toast = document.getElementById('toast');

  var currentRoute = '';
  var today = Daily.today();

  function refreshTodayIfNeeded() {
    var now = Daily.today();
    if (now === today) return;
    today = now;
    if (global.PuzzleDedup) PuzzleDedup.clearCache();
    if (currentRoute === '' || currentRoute === 'leaderboard') {
      navigate(currentRoute || '');
    }
  }

  function updateUserBar() {
    var user = GameStorage.getCurrentUser();
    userAvatar.textContent = user.initial;
    userAvatar.className = 'avatar ' + user.avatarClass;
    userName.textContent = user.name;
  }

  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    setTimeout(function () { toast.hidden = true; }, 2500);
  }

  function formatResultMeta(gameId, result) {
    if (!result) return '';
    if (gameId === 'pinpoint') {
      var g = result.extra && result.extra.guesses;
      return g ? g + ' guess' + (g === 1 ? '' : 'es') : 'Played';
    }
    return Daily.formatTime(result.timeMs);
  }

  function formatLeaderboardStat(gameId, result) {
    if (gameId === 'pinpoint') {
      var guesses = result.extra && result.extra.guesses;
      return '<strong>' + guesses + '</strong> guess' + (guesses === 1 ? '' : 'es');
    }
    return '<strong>' + Daily.formatTime(result.timeMs) + '</strong> · ' + result.hints + ' hints';
  }

  function formatReviewResult(gameId, result) {
    if (gameId === 'pinpoint') {
      var guesses = (result.extra && result.extra.guesses) || 0;
      var won = !result.extra || result.extra.won !== false;
      if (won) return 'Solved in ' + guesses + ' guess' + (guesses === 1 ? '' : 'es') + ' · Score ' + (result.score || 0);
      return 'Out of guesses (' + guesses + ') · Score 0';
    }
    return Daily.formatTime(result.timeMs) + ' · ' + result.hints + ' hint' + (result.hints === 1 ? '' : 's') +
      ' · Score ' + (result.score || 0);
  }

  function renderProfileStats(userId, gameId) {
    var stats = GameStorage.getProfileStats(userId, gameId);
    if (!stats.played) {
      return '<p class="muted">No completed games yet.</p>';
    }
    if (gameId === 'pinpoint') {
      return '<div class="profile-stats">' +
        '<div class="profile-stat-row"><span>Games played</span><strong>' + stats.played + '</strong></div>' +
        '<div class="profile-stat-row"><span>Best (fewest guesses)</span><strong>' + stats.bestGuesses + '</strong></div>' +
        '<div class="profile-stat-row"><span>Average guesses</span><strong>' + stats.avgGuesses + '</strong></div>' +
        '<div class="profile-stat-row"><span>Best score</span><strong>' + stats.bestScore + '</strong></div>' +
        '<div class="profile-stat-row"><span>Average score</span><strong>' + stats.avgScore + '</strong></div>' +
      '</div>';
    }
    return '<div class="profile-stats">' +
      '<div class="profile-stat-row"><span>Games played</span><strong>' + stats.played + '</strong></div>' +
      '<div class="profile-stat-row"><span>Best time</span><strong>' + Daily.formatTime(stats.bestTime) + '</strong></div>' +
      '<div class="profile-stat-row"><span>Average time</span><strong>' + Daily.formatTime(stats.avgTime) + '</strong></div>' +
      '<div class="profile-stat-row"><span>Average hints</span><strong>' + stats.avgHints + '</strong></div>' +
      '<div class="profile-stat-row"><span>Best score</span><strong>' + stats.bestScore + '</strong></div>' +
      '<div class="profile-stat-row"><span>Average score</span><strong>' + stats.avgScore + '</strong></div>' +
    '</div>';
  }

  function renderReviewFooter(container, ctx, gameId, result) {
    var panel = container.querySelector('.game-panel');
    if (!panel || panel.querySelector('.game-review-bar')) return;
    panel.classList.add('game-review-state');
    var g = global.Games[gameId];
    var bar = document.createElement('div');
    bar.className = 'game-review-bar';
    bar.innerHTML =
      '<p class="game-review-result">' + formatReviewResult(gameId, result) + '</p>' +
      '<div class="game-review-stats">' +
        '<p class="game-review-stats-title">Your ' + (g ? g.name : gameId) + ' stats (all days)</p>' +
        renderProfileStats(ctx.user.id, gameId) +
      '</div>' +
      '<button type="button" class="btn btn-secondary" id="btn-review-home">Back to Games</button>';
    panel.appendChild(bar);
    bar.querySelector('#btn-review-home').onclick = function () { navigate(''); };
  }

  function navigate(route) {
    var wasPlaying = currentRoute.indexOf('play/') === 0;
    var willPlay = route.indexOf('play/') === 0;
    if (wasPlaying && (!willPlay || route !== currentRoute)) {
      GameTimer.leaveGame();
    }
    currentRoute = route;
    btnBack.hidden = route === '' || route === 'leaderboard';
    if (route === '') {
      pageTitle.textContent = 'Games';
      renderHub();
    } else if (route === 'leaderboard') {
      pageTitle.textContent = 'Profile Stats';
      renderLeaderboardPage();
    } else if (route.indexOf('play/') === 0) {
      var gameId = route.split('/')[1];
      var game = global.Games[gameId];
      pageTitle.textContent = game ? game.name : 'Game';
      renderGame(gameId);
    }
    window.location.hash = route ? '#/' + route : '#/';
  }

  function renderHub() {
    var user = GameStorage.getCurrentUser();
    var streak = GameStorage.getStreak(user.id);
    var stats = GameStorage.getTodayStats(user.id, today);

    var gamesHtml = GAME_ORDER.map(function (id) {
      var g = global.Games[id];
      if (!g) return '';
      var result = GameStorage.getResult(today, id, user.id);
      var played = GameStorage.getPlayedToday(today, id);
      var playedNames = played.map(function (u) { return u.name; }).join(', ');
      return '<button class="game-card' + (result ? ' done' : '') + '" data-game="' + id + '">' +
        '<div class="game-icon ' + id + '">' + g.icon + '</div>' +
        '<div class="game-info"><h3>' + g.name + '</h3><p>' + g.tagline + '</p></div>' +
        '<div class="game-meta">' +
          (result ? '<div class="time">' + formatResultMeta(id, result) + '</div>' : '<div>Not played</div>') +
          (played.length ? '<div class="played">' + played.length + ' played</div>' : '') +
        '</div></button>';
    }).join('');

    main.innerHTML =
      '<div class="hub-hero">' +
        '<h2>Connect over fun, daily games</h2>' +
        '<p>Prep your mind for the workday and compare results.</p>' +
        '<span class="date-badge">' + Daily.formatDisplay(today) + ' · ' + Daily.difficulty(today) + '</span>' +
      '</div>' +
      '<div class="stats-row">' +
        '<div class="stat-card"><div class="num">' + stats.completed + '/' + stats.total + '</div><div class="lbl">Today</div></div>' +
        '<div class="stat-card"><div class="num">' + streak.current + '</div><div class="lbl">Streak</div></div>' +
        '<div class="stat-card"><div class="num">' + streak.best + '</div><div class="lbl">Best</div></div>' +
      '</div>' +
      '<div class="section-title">Today\'s Games</div>' +
      '<div class="game-grid">' + gamesHtml + '</div>' +
      '<div class="section-title">Family</div>' +
      '<button class="game-card" id="btn-leaderboard">' +
        '<div class="game-icon pinpoint">📊</div>' +
        '<div class="game-info"><h3>Profile Stats</h3><p>Best & average scores across all days</p></div>' +
      '</button>' +
      '<p class="muted" style="margin-top:20px;text-align:center;font-size:.8rem">' +
        (GameStorage.PERSIST_ENABLED
          ? 'All data stored locally · Same puzzles for everyone each day'
          : 'Test mode — refresh resets everything · scores & history not saved') +
      '</p>';

    main.querySelectorAll('[data-game]').forEach(function (btn) {
      btn.onclick = function () { navigate('play/' + btn.dataset.game); };
    });
    main.querySelector('#btn-leaderboard').onclick = function () { navigate('leaderboard'); };
  }

  function renderLeaderboardPage() {
    var user = GameStorage.getCurrentUser();
    var tabs = GAME_ORDER.map(function (id, i) {
      var g = global.Games[id];
      return '<button class="tab' + (i === 0 ? ' active' : '') + '" data-tab="' + id + '">' + g.name + '</button>';
    }).join('');

    main.innerHTML =
      '<p class="muted" style="margin-bottom:12px">Stats for <strong>' + user.name + '</strong> · switch player via profile chip</p>' +
      '<div class="tabs" id="tabs">' + tabs + '</div><div id="lb-content"></div>';

    function showTab(gameId) {
      main.querySelectorAll('.tab').forEach(function (t) {
        t.classList.toggle('active', t.dataset.tab === gameId);
      });
      var g = global.Games[gameId];
      main.querySelector('#lb-content').innerHTML =
        '<p class="muted" style="margin-bottom:12px">' + g.name + '</p>' +
        renderProfileStats(user.id, gameId);
    }

    main.querySelectorAll('.tab').forEach(function (tab) {
      tab.onclick = function () { showTab(tab.dataset.tab); };
    });
    showTab(GAME_ORDER[0]);
  }

  function renderLeaderboard(date, gameId) {
    var lb = GameStorage.getLeaderboard(date, gameId);
    var g = global.Games[gameId];
    return '<p class="muted" style="margin-bottom:12px">' + g.name + ' — ' + Daily.formatDisplay(date) + '</p>' +
      '<div class="leaderboard">' + lb.map(function (row, i) {
        return '<div class="lb-row">' +
          '<span class="lb-rank' + (i === 0 && row.completed ? ' gold' : '') + '">' + (row.completed ? (i + 1) : '—') + '</span>' +
          '<span class="avatar ' + row.user.avatarClass + '" style="width:32px;height:32px;font-size:.75rem">' + row.user.initial + '</span>' +
          '<span class="lb-name">' + row.user.name + '</span>' +
          '<span class="lb-stat">' +
            (row.completed
              ? formatLeaderboardStat(gameId, row.result)
              : 'Not played') +
          '</span></div>';
      }).join('') + '</div>';
  }

  function renderGame(gameId) {
    var game = global.Games[gameId];
    if (!game) { navigate(''); return; }
    main.innerHTML = '';
    var user = GameStorage.getCurrentUser();
    game.render(main, { user: user, date: today });
  }

  function renderAlreadyPlayed(container, ctx, gameId, result) {
    var game = global.Games[gameId];
    if (game && game.renderReview) {
      game.renderReview(container, ctx, result);
      return;
    }
    container.innerHTML =
      '<div class="game-panel win-screen">' +
        '<h2>Already played today!</h2>' +
        '<div class="win-stats">' +
          '<div class="win-stat"><div class="val">' + Daily.formatTime(result.timeMs) + '</div><div class="lbl">Time</div></div>' +
          '<div class="win-stat"><div class="val">' + result.hints + '</div><div class="lbl">Hints</div></div>' +
        '</div>' +
        renderProfileStats(ctx.user.id, gameId) +
        '<div class="share-row"><button class="btn btn-secondary" id="btn-home">Back to Games</button></div>' +
      '</div>';
    container.querySelector('#btn-home').onclick = function () { navigate(''); };
  }

  function showWin(container, ctx, gameId, data) {
    var played = GameStorage.getPlayedToday(ctx.date, gameId);
    var names = played.map(function (u) { return u.name; }).join(', ');
    var g = global.Games[gameId];

    var shareText;
    var statsHtml;
    if (gameId === 'pinpoint' && data.guesses !== undefined) {
      shareText = g.name + ' ' + Daily.formatDisplay(ctx.date) + '\\n' +
        ctx.user.name + ': ' + data.guesses + ' guess' + (data.guesses === 1 ? '' : 'es') +
        (data.score !== undefined ? ', score ' + data.score : '');
      statsHtml =
        '<div class="win-stat"><div class="val">' + data.guesses + '</div><div class="lbl">Guesses</div></div>' +
        (data.score !== undefined ? '<div class="win-stat"><div class="val">' + data.score + '</div><div class="lbl">Score</div></div>' : '');
    } else {
      shareText = g.name + ' ' + Daily.formatDisplay(ctx.date) + '\\n' +
        ctx.user.name + ': ' + Daily.formatTime(data.timeMs) + ', ' + data.hints + ' hints' +
        (data.score !== undefined ? ', score ' + data.score : '');
      statsHtml =
        '<div class="win-stat"><div class="val">' + Daily.formatTime(data.timeMs) + '</div><div class="lbl">Time</div></div>' +
        '<div class="win-stat"><div class="val">' + data.hints + '</div><div class="lbl">Hints</div></div>' +
        (data.score !== undefined ? '<div class="win-stat"><div class="val">' + data.score + '</div><div class="lbl">Score</div></div>' : '');
    }

    container.innerHTML =
      '<div class="game-panel win-screen">' +
        '<h2>🎉 Solved!</h2>' +
        (data.message ? '<p>' + data.message + '</p>' : '') +
        '<div class="win-stats">' + statsHtml + '</div>' +
        '<div class="connections-played"><strong>' + played.length + ' player' + (played.length !== 1 ? 's' : '') + ' played today</strong>' +
          (names ? ': ' + names : '') + '</div>' +
        '<div class="game-review-stats">' +
          '<p class="game-review-stats-title">Your ' + g.name + ' stats (all days)</p>' +
          renderProfileStats(ctx.user.id, gameId) +
        '</div>' +
        '<div class="share-row">' +
          '<button class="btn btn-primary" id="btn-share">Copy result</button>' +
          '<button class="btn btn-secondary" id="btn-home">Back to Games</button>' +
        '</div>' +
      '</div>';

    container.querySelector('#btn-share').onclick = function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(shareText.replace(/\\n/g, '\n')).then(function () { showToast('Copied to clipboard!'); });
      } else {
        showToast(shareText.replace(/\\n/g, '\n'));
      }
    };
    container.querySelector('#btn-home').onclick = function () { navigate(''); };
  }

  function closeUserModal() {
    userModal.hidden = true;
    userModal.classList.remove('is-open');
  }

  function renderUserPicker() {
    var current = GameStorage.getCurrentUser();
    userPicker.innerHTML = GameStorage.USERS.map(function (u) {
      var streak = GameStorage.getStreak(u.id);
      var stats = GameStorage.getTodayStats(u.id, today);
      return '<div class="user-option' + (u.id === current.id ? ' selected' : '') + '" data-id="' + u.id + '">' +
        '<span class="avatar ' + u.avatarClass + '">' + u.initial + '</span>' +
        '<div><div class="name">' + u.name + '</div>' +
        '<div class="sub">' + stats.completed + '/' + stats.total + ' today · ' + streak.current + ' day streak</div></div></div>';
    }).join('');
    userPicker.querySelectorAll('.user-option').forEach(function (opt) {
      opt.onclick = function () {
        GameStorage.setCurrentUser(opt.dataset.id);
        updateUserBar();
        closeUserModal();
        navigate(currentRoute);
      };
    });
  }

  function openUserModal() {
    renderUserPicker();
    userModal.hidden = false;
    userModal.classList.add('is-open');
  }

  btnBack.onclick = function () {
    if (currentRoute.indexOf('play/') === 0) navigate('');
    else navigate('');
  };
  userChip.onclick = openUserModal;
  document.getElementById('close-user-modal').onclick = function (e) {
    e.preventDefault();
    e.stopPropagation();
    closeUserModal();
  };
  userModal.querySelector('.modal').onclick = function (e) { e.stopPropagation(); };
  userModal.onclick = function (e) { if (e.target === userModal) closeUserModal(); };

  function onHashChange() {
    var hash = window.location.hash.replace('#/', '') || '';
    navigate(hash);
  }

  window.addEventListener('hashchange', onHashChange);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refreshTodayIfNeeded();
  });
  window.addEventListener('focus', refreshTodayIfNeeded);
  closeUserModal();
  renderUserPicker();
  updateUserBar();
  onHashChange();

  global.App = {
    navigate: navigate,
    showWin: showWin,
    renderAlreadyPlayed: renderAlreadyPlayed,
    renderLeaderboard: renderLeaderboard,
    renderProfileStats: renderProfileStats,
    renderReviewFooter: renderReviewFooter,
    formatReviewResult: formatReviewResult,
    showToast: showToast
  };
})(window);
