(function (global) {
  var LENGTHS = [3, 4, 6, 7, 8];
  var WORD_COLORS = ['#4a90d9', '#e85d9a', '#4caf50', '#9b59b6', '#f0b429'];

  var CURATED = {
    words: ['SAT', 'TEND', 'FREELY', 'SUCCEED', 'ALPHABET'],
    paths: [
      [[0, 0], [0, 1], [1, 1]],
      [[0, 4], [0, 5], [1, 5], [1, 4]],
      [[1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4]],
      [[3, 2], [3, 1], [3, 0], [4, 0], [4, 1], [5, 1], [5, 0]],
      [[2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [4, 4], [3, 4], [3, 3]]
    ]
  };

  function buildWalls(rows, cols) {
    var walls = [];
    for (var r = 0; r < rows; r++) {
      walls[r] = [];
      for (var c = 0; c < cols; c++) walls[r][c] = false;
    }
    if (rows >= 6 && cols >= 6) {
      walls[0][2] = walls[0][3] = walls[1][2] = walls[1][3] = true;
      walls[4][2] = walls[4][3] = walls[5][2] = walls[5][3] = true;
    }
    return walls;
  }

  function activeCells(walls, rows, cols) {
    var cells = [];
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++)
        if (!walls[r][c]) cells.push([r, c]);
    return cells;
  }

  function adjacent(a, b) {
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  }

  function wordPool(len) {
    var pool = (global.WEND_WORDS[len] || []).filter(function (w) { return w.length === len; });
    if (!pool.length) {
      pool = global.WORD_LIST.filter(function (w) { return w.length === len; });
    }
    return pool;
  }

  function snakePath(len, start, active, used, rng) {
    var path = [start];
    used[start[0] + ',' + start[1]] = true;

    function neighbors(p) {
      return active.filter(function (q) {
        return !used[q[0] + ',' + q[1]] && adjacent(p, q);
      });
    }

    function walk() {
      if (path.length === len) return path.slice();
      var opts = rng.shuffle(neighbors(path[path.length - 1]));
      for (var i = 0; i < opts.length; i++) {
        var n = opts[i];
        used[n[0] + ',' + n[1]] = true;
        path.push(n);
        var res = walk();
        if (res) return res;
        path.pop();
        delete used[n[0] + ',' + n[1]];
      }
      return null;
    }

    var result = walk();
    if (!result) delete used[start[0] + ',' + start[1]];
    return result;
  }

  function partition(active, lengths, rng) {
    var paths = [];

    function solve(idx, used) {
      if (idx === lengths.length) {
        return Object.keys(used).length === active.length ? paths.slice() : null;
      }
      var starts = rng.shuffle(active.slice());
      for (var i = 0; i < starts.length; i++) {
        var start = starts[i];
        if (used[start[0] + ',' + start[1]]) continue;
        var usedCopy = {};
        for (var k in used) usedCopy[k] = true;
        var path = snakePath(lengths[idx], start, active, usedCopy, rng);
        if (!path) continue;
        paths[idx] = path;
        var res = solve(idx + 1, usedCopy);
        if (res) return res;
        paths.length = idx;
      }
      return null;
    }

    return solve(0, {});
  }

  function buildFromPaths(rows, cols, walls, paths, words) {
    var letters = [];
    for (var r = 0; r < rows; r++) {
      letters[r] = [];
      for (var c = 0; c < cols; c++) letters[r][c] = walls[r][c] ? '' : '?';
    }
    paths.forEach(function (path, wi) {
      path.forEach(function (p, i) {
        letters[p[0]][p[1]] = words[wi][i];
      });
    });
    return {
      rows: rows, cols: cols, walls: walls,
      letters: letters, words: words.slice(),
      wordLengths: words.map(function (w) { return w.length; }),
      solutionPaths: paths.map(function (p) { return p.map(function (x) { return x.slice(); }); }),
      colors: WORD_COLORS.slice()
    };
  }

  function validate(puzzle) {
    if (!puzzle || !puzzle.solutionPaths || puzzle.words.length !== puzzle.solutionPaths.length) return false;
    var covered = {};
    for (var wi = 0; wi < puzzle.words.length; wi++) {
      var word = puzzle.words[wi];
      var path = puzzle.solutionPaths[wi];
      if (!word || !path || word.length !== path.length) return false;
      for (var i = 0; i < path.length; i++) {
        var p = path[i];
        if (puzzle.walls[p[0]][p[1]]) return false;
        var key = p[0] + ',' + p[1];
        if (covered[key]) return false;
        covered[key] = true;
        if (puzzle.letters[p[0]][p[1]] !== word[i]) return false;
        if (i > 0 && !adjacent(path[i - 1], path[i])) return false;
      }
    }
    for (var r = 0; r < puzzle.rows; r++)
      for (var c = 0; c < puzzle.cols; c++)
        if (!puzzle.walls[r][c] && !covered[r + ',' + c]) return false;
    return true;
  }

  function pickWordsForPaths(paths, rng) {
    var words = [];
    for (var i = 0; i < paths.length; i++) {
      var len = paths[i].length;
      var pool = wordPool(len);
      if (!pool.length) return null;
      words.push(rng.pick(pool));
    }
    return words;
  }

  global.WendPuzzle = {
    COLORS: WORD_COLORS,
    LENGTHS: LENGTHS,
    validate: validate,
    generate: function (dateStr) {
      return PuzzleDedup.generate('wend', dateStr, function (attempt) {
        var rng = RNG.create(Daily.seed('wend', dateStr, attempt));
        var rows = 6, cols = 6;
        var walls = buildWalls(rows, cols);
        var active = activeCells(walls, rows, cols);

        for (var i = 0; i < 80; i++) {
          var paths = partition(active, LENGTHS, rng);
          if (!paths) continue;
          var words = pickWordsForPaths(paths, rng);
          if (!words) continue;
          var puzzle = buildFromPaths(rows, cols, walls, paths, words);
          if (validate(puzzle)) return puzzle;
        }

        var curated = buildFromPaths(rows, cols, walls, CURATED.paths, CURATED.words);
        if (!validate(curated)) throw new Error('Wend curated puzzle invalid');
        return curated;
      }, function (p) {
        return p.words.join('|');
      });
    }
  };
})(window);
