(function (global) {
  // Bump when puzzle algorithms change so today's set refreshes on deploy.
  var PUZZLE_GEN_VERSION = 4;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function yesterday(dateStr) {
    var p = dateStr.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function formatDisplay(dateStr) {
    var p = dateStr.split('-');
    var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  }

  function dayOfWeek(dateStr) {
    var p = dateStr.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.getDay();
  }

  function difficulty(dateStr) {
    var dow = dayOfWeek(dateStr);
    if (dow === 0 || dow === 6) return 'easy';
    if (dow === 1 || dow === 2) return 'medium';
    return 'hard';
  }

  function epochDay(dateStr) {
    var p = dateStr.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var origin = new Date(2020, 0, 1);
    return Math.floor((d - origin) / 86400000);
  }

  function seed(gameId, dateStr, attempt) {
    var base = dateStr + '-' + gameId + '-v' + PUZZLE_GEN_VERSION;
    if (attempt) base += ':' + attempt;
    return base;
  }

  function formatTime(ms) {
    var s = Math.floor(ms / 1000);
    var m = Math.floor(s / 60);
    s = s % 60;
    if (m > 0) return m + 'm ' + s + 's';
    return s + 's';
  }

  function formatTimer(ms) {
    var s = Math.floor(ms / 1000);
    var m = Math.floor(s / 60);
    s = s % 60;
    return pad(m) + ':' + pad(s);
  }

  global.Daily = {
    PUZZLE_GEN_VERSION: PUZZLE_GEN_VERSION,
    today: today,
    yesterday: yesterday,
    formatDisplay: formatDisplay,
    dayOfWeek: dayOfWeek,
    difficulty: difficulty,
    epochDay: epochDay,
    seed: seed,
    formatTime: formatTime,
    formatTimer: formatTimer
  };
})(window);
