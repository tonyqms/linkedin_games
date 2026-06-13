(function (global) {
  var MAX_LOOKBACK = 120;
  var MAX_ATTEMPTS = 96;
  var sessionLedger = {};

  function ledgerKey(gameId, dateStr) {
    return gameId + '|' + dateStr;
  }

  function readLedger() {
    if (global.GameStorage && GameStorage.PERSIST_ENABLED) {
      var data = GameStorage.load();
      return data.puzzleLedger || {};
    }
    return sessionLedger;
  }

  function writeLedgerEntry(key, fingerprint) {
    if (global.GameStorage && GameStorage.PERSIST_ENABLED) {
      var data = GameStorage.load();
      if (!data.puzzleLedger) data.puzzleLedger = {};
      data.puzzleLedger[key] = fingerprint;
      GameStorage.save(data);
      return;
    }
    sessionLedger[key] = fingerprint;
  }

  function priorFingerprints(gameId, dateStr) {
    var ledger = readLedger();
    var fps = {};
    var prefix = gameId + '|';
    var selfKey = ledgerKey(gameId, dateStr);
    Object.keys(ledger).forEach(function (k) {
      if (k.indexOf(prefix) === 0 && k !== selfKey) fps[ledger[k]] = true;
    });
    return fps;
  }

  function generate(gameId, dateStr, buildAtAttempt, fingerprintFn) {
    var key = ledgerKey(gameId, dateStr);
    var ledger = readLedger();
    if (ledger[key]) {
      for (var a = 0; a < MAX_ATTEMPTS; a++) {
        var candidate = buildAtAttempt(a);
        if (fingerprintFn(candidate) === ledger[key]) return candidate;
      }
    }

    var prior = priorFingerprints(gameId, dateStr);
    var attempt = 0;
    while (attempt < MAX_ATTEMPTS) {
      var puzzle = buildAtAttempt(attempt);
      var fp = fingerprintFn(puzzle);
      if (!prior[fp]) {
        writeLedgerEntry(key, fp);
        return puzzle;
      }
      attempt++;
    }

    var fallback = buildAtAttempt(0);
    writeLedgerEntry(key, fingerprintFn(fallback));
    return fallback;
  }

  function pickFromPool(gameId, dateStr, pool) {
    var len = pool.length;
    var day = Daily.epochDay(dateStr);
    var block = Math.floor(day / len);
    var offset = day % len;
    var rng = RNG.create(Daily.seed(gameId + '-pool', String(block)));
    var order = [];
    for (var i = 0; i < len; i++) order.push(i);
    order = rng.shuffle(order);
    var item = pool[order[offset]];
    var fp = block + ':' + offset + ':' + order[offset] + '|' + (item.type || 'category') + '|' + item.answer;
    writeLedgerEntry(ledgerKey(gameId, dateStr), fp);
    return item;
  }

  function clearCache() {
    sessionLedger = {};
  }

  function fingerprint(gameId, dateStr) {
    var ledger = readLedger();
    return ledger[ledgerKey(gameId, dateStr)] || null;
  }

  global.PuzzleDedup = {
    generate: generate,
    pickFromPool: pickFromPool,
    clearCache: clearCache,
    fingerprint: fingerprint
  };
})(window);
