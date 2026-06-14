(function (global) {
  // Production: persist scores, streaks, and play history in localStorage.
  var PERSIST_ENABLED = true;

  var USERS = [
    { id: 'dad', name: 'Dad', avatarClass: 'dad', initial: 'D' },
    { id: 'george', name: 'George', avatarClass: 'george', initial: 'G' },
    { id: 'grace', name: 'Grace', avatarClass: 'grace', initial: 'G' }
  ];

  var KEY = 'linkedin_games_family';
  var session = { currentUser: 'dad' };
  var sessionTimers = {};

  if (!PERSIST_ENABLED) {
    try { localStorage.removeItem(KEY); } catch (e) {}
  }

  function load() {
    if (!PERSIST_ENABLED) {
      return { currentUser: session.currentUser, results: {}, streaks: {} };
    }
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { currentUser: 'dad', results: {}, streaks: {} };
  }

  function save(data) {
    if (!PERSIST_ENABLED) return;
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  function getCurrentUser() {
    if (!PERSIST_ENABLED) {
      return USERS.find(function (u) { return u.id === session.currentUser; }) || USERS[0];
    }
    var data = load();
    return USERS.find(function (u) { return u.id === data.currentUser; }) || USERS[0];
  }

  function setCurrentUser(id) {
    if (!PERSIST_ENABLED) {
      session.currentUser = id;
      return;
    }
    var data = load();
    data.currentUser = id;
    save(data);
  }

  function resultKey(date, gameId, userId) {
    return date + '|' + gameId + '|' + userId;
  }

  function timerKey(date, gameId, userId) {
    return date + '|' + gameId + '|' + userId;
  }

  function getTimerElapsed(date, gameId, userId) {
    return sessionTimers[timerKey(date, gameId, userId)] || 0;
  }

  function setTimerElapsed(date, gameId, userId, ms) {
    sessionTimers[timerKey(date, gameId, userId)] = ms;
  }

  function clearTimerElapsed(date, gameId, userId) {
    delete sessionTimers[timerKey(date, gameId, userId)];
  }

  function getResult(date, gameId, userId) {
    if (!PERSIST_ENABLED) return null;
    var data = load();
    return data.results[resultKey(date, gameId, userId)] || null;
  }

  function saveResult(date, gameId, userId, result) {
    if (!PERSIST_ENABLED) return;
    var data = load();
    data.results[resultKey(date, gameId, userId)] = {
      completed: true,
      timeMs: result.timeMs,
      hints: result.hints,
      score: result.score,
      completedAt: Date.now(),
      extra: result.extra || {}
    };
    updateStreak(data, userId, date);
    save(data);
  }

  function updateStreak(data, userId, date) {
    if (!data.streaks[userId]) data.streaks[userId] = { current: 0, lastDate: null, best: 0 };
    var s = data.streaks[userId];
    if (s.lastDate === date) return;

    var yesterday = Daily.yesterday(date);
    if (s.lastDate === yesterday) {
      s.current += 1;
    } else if (s.lastDate !== date) {
      s.current = 1;
    }
    s.lastDate = date;
    if (s.current > s.best) s.best = s.current;
  }

  function getStreak(userId) {
    if (!PERSIST_ENABLED) return { current: 0, best: 0 };
    var data = load();
    var s = data.streaks[userId];
    if (!s) return { current: 0, best: 0 };
    if (s.lastDate && s.lastDate !== Daily.today() && s.lastDate !== Daily.yesterday(Daily.today())) {
      return { current: 0, best: s.best };
    }
    return { current: s.current, best: s.best };
  }

  function getPlayedToday(date, gameId) {
    return USERS.filter(function (u) {
      return getResult(date, gameId, u.id);
    });
  }

  function getLeaderboard(date, gameId) {
    return USERS.map(function (u) {
      var r = getResult(date, gameId, u.id);
      return {
        user: u,
        result: r,
        completed: !!r
      };
    }).sort(function (a, b) {
      if (a.completed !== b.completed) return a.completed ? -1 : 1;
      if (!a.completed) return 0;
      if (gameId === 'pinpoint') {
        var ga = (a.result.extra && a.result.extra.guesses) || 99;
        var gb = (b.result.extra && b.result.extra.guesses) || 99;
        if (ga !== gb) return ga - gb;
        return (b.result.score || 0) - (a.result.score || 0);
      }
      if (a.result.timeMs !== b.result.timeMs) return a.result.timeMs - b.result.timeMs;
      return a.result.hints - b.result.hints;
    });
  }

  function getTodayStats(userId, date) {
    var games = global.GAME_LIST || [];
    var completed = 0;
    var totalTime = 0;
    var totalHints = 0;
    games.forEach(function (g) {
      var r = getResult(date, g.id, userId);
      if (r) {
        completed++;
        totalTime += r.timeMs;
        totalHints += r.hints;
      }
    });
    return { completed: completed, total: games.length, totalTime: totalTime, totalHints: totalHints };
  }

  function clearAll() {
    localStorage.removeItem(KEY);
  }

  function getProfileStats(userId, gameId) {
    if (!PERSIST_ENABLED) return { played: 0 };
    var data = load();
    var rows = [];
    Object.keys(data.results || {}).forEach(function (key) {
      var parts = key.split('|');
      if (parts.length === 3 && parts[1] === gameId && parts[2] === userId) {
        rows.push(Object.assign({ date: parts[0] }, data.results[key]));
      }
    });
    if (!rows.length) return { played: 0, gameId: gameId };

    if (gameId === 'pinpoint') {
      var guesses = rows.map(function (r) { return (r.extra && r.extra.guesses) || 0; }).filter(function (g) { return g > 0; });
      var scores = rows.map(function (r) { return r.score || 0; });
      var sumG = guesses.reduce(function (a, b) { return a + b; }, 0);
      var sumS = scores.reduce(function (a, b) { return a + b; }, 0);
      return {
        played: rows.length,
        gameId: gameId,
        bestGuesses: guesses.length ? Math.min.apply(null, guesses) : null,
        avgGuesses: guesses.length ? (sumG / guesses.length).toFixed(1) : null,
        bestScore: scores.length ? Math.max.apply(null, scores) : null,
        avgScore: scores.length ? (sumS / scores.length).toFixed(1) : null
      };
    }

    var times = rows.map(function (r) { return r.timeMs || 0; });
    var hints = rows.map(function (r) { return r.hints || 0; });
    var scores2 = rows.map(function (r) { return r.score || 0; });
    var sumT = times.reduce(function (a, b) { return a + b; }, 0);
    var sumH = hints.reduce(function (a, b) { return a + b; }, 0);
    var sumS2 = scores2.reduce(function (a, b) { return a + b; }, 0);
    return {
      played: rows.length,
      gameId: gameId,
      bestTime: times.length ? Math.min.apply(null, times) : null,
      avgTime: times.length ? Math.round(sumT / times.length) : null,
      avgHints: hints.length ? (sumH / hints.length).toFixed(1) : null,
      bestScore: scores2.length ? Math.max.apply(null, scores2) : null,
      avgScore: scores2.length ? (sumS2 / scores2.length).toFixed(1) : null
    };
  }

  global.GameStorage = {
    PERSIST_ENABLED: PERSIST_ENABLED,
    USERS: USERS,
    load: load,
    save: save,
    getCurrentUser: getCurrentUser,
    setCurrentUser: setCurrentUser,
    getResult: getResult,
    getTimerElapsed: getTimerElapsed,
    setTimerElapsed: setTimerElapsed,
    clearTimerElapsed: clearTimerElapsed,
    saveResult: saveResult,
    getStreak: getStreak,
    getPlayedToday: getPlayedToday,
    getLeaderboard: getLeaderboard,
    getProfileStats: getProfileStats,
    getTodayStats: getTodayStats,
    clearAll: clearAll
  };
})(window);
