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

  function emptyWalls(rows, cols) {
    var walls = [];
    for (var r = 0; r < rows; r++) {
      walls[r] = [];
      for (var c = 0; c < cols; c++) walls[r][c] = false;
    }
    return walls;
  }

  function wallsFromCells(rows, cols, cells) {
    var walls = emptyWalls(rows, cols);
    cells.forEach(function (p) {
      if (p[0] >= 0 && p[0] < rows && p[1] >= 0 && p[1] < cols) walls[p[0]][p[1]] = true;
    });
    return walls;
  }

  function activeCells(walls, rows, cols) {
    var cells = [];
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++)
        if (!walls[r][c]) cells.push([r, c]);
    return cells;
  }

  function isConnectedActive(active) {
    if (!active.length) return false;
    var set = {};
    active.forEach(function (p) { set[p[0] + ',' + p[1]] = true; });
    var seen = {};
    var queue = [active[0]];
    seen[active[0][0] + ',' + active[0][1]] = true;
    var head = 0;
    while (head < queue.length) {
      var p = queue[head++];
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
        var nr = p[0] + d[0];
        var nc = p[1] + d[1];
        var key = nr + ',' + nc;
        if (set[key] && !seen[key]) {
          seen[key] = true;
          queue.push([nr, nc]);
        }
      });
    }
    return Object.keys(seen).length === active.length;
  }

  // 8 wall cells on 6×6 → 28 playable cells (3+4+6+7+8 letter lengths).
  var WALL_TEMPLATES = [
    {
      id: 'h',
      cells: [[0, 2], [0, 3], [1, 2], [1, 3], [4, 2], [4, 3], [5, 2], [5, 3]]
    },
    {
      id: 'ring',
      cells: [[2, 2], [2, 3], [3, 2], [3, 3], [0, 2], [0, 3], [5, 2], [5, 3]]
    },
    {
      id: 'c-left',
      cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [0, 1], [1, 1]]
    },
    {
      id: 'c-right',
      cells: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [0, 4], [1, 4]]
    },
    {
      id: 't-top',
      cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3]]
    },
    {
      id: 't-bottom',
      cells: [[5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [4, 2], [4, 3]]
    },
    {
      id: 'corners-tl-br',
      cells: [[0, 0], [0, 1], [1, 0], [1, 1], [4, 4], [4, 5], [5, 4], [5, 5]]
    },
    {
      id: 'corners-tr-bl',
      cells: [[0, 4], [0, 5], [1, 4], [1, 5], [4, 0], [4, 1], [5, 0], [5, 1]]
    },
    {
      id: 'i-upper',
      cells: [[0, 2], [0, 3], [1, 2], [1, 3], [2, 2], [2, 3], [3, 2], [3, 3]]
    },
    {
      id: 'i-lower',
      cells: [[2, 2], [2, 3], [3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [5, 3]]
    },
    {
      id: 'plus',
      cells: [[2, 2], [2, 3], [3, 2], [3, 3], [1, 1], [1, 4], [4, 1], [4, 4]]
    },
    {
      id: 'u-left',
      cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [5, 1], [4, 1]]
    },
    {
      id: 'u-right',
      cells: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [4, 4]]
    },
    {
      id: 'notch-right',
      cells: [[0, 4], [0, 5], [1, 4], [1, 5], [2, 4], [2, 5], [3, 4], [3, 5]]
    },
    {
      id: 'bar-center',
      cells: [[1, 2], [2, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [4, 3]]
    }
  ];

  function validTemplates(rows, cols) {
    var need = rows * cols - LENGTHS.reduce(function (a, b) { return a + b; }, 0);
    return WALL_TEMPLATES.filter(function (tpl) {
      if (tpl.cells.length !== need) return false;
      var walls = wallsFromCells(rows, cols, tpl.cells);
      var active = activeCells(walls, rows, cols);
      return active.length === LENGTHS.reduce(function (a, b) { return a + b; }, 0) && isConnectedActive(active);
    });
  }

  function buildWalls(rows, cols, rng) {
    var options = validTemplates(rows, cols);
    if (!options.length) {
      return wallsFromCells(rows, cols, WALL_TEMPLATES[0].cells);
    }
    var tpl = rng.pick(options);
    return wallsFromCells(rows, cols, tpl.cells);
  }

  function wallFingerprint(walls) {
    var coords = [];
    for (var r = 0; r < walls.length; r++) {
      for (var c = 0; c < walls[r].length; c++) {
        if (walls[r][c]) coords.push(r + ',' + c);
      }
    }
    return coords.sort().join('|');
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
        var walls = buildWalls(rows, cols, rng);
        var active = activeCells(walls, rows, cols);

        for (var i = 0; i < 80; i++) {
          var paths = partition(active, LENGTHS, rng);
          if (!paths) continue;
          var words = pickWordsForPaths(paths, rng);
          if (!words) continue;
          var puzzle = buildFromPaths(rows, cols, walls, paths, words);
          if (validate(puzzle)) return puzzle;
        }

        var fallbackTpl = rng.pick(validTemplates(rows, cols));
        var fallbackWalls = wallsFromCells(rows, cols, fallbackTpl.cells);
        var curated = buildFromPaths(rows, cols, fallbackWalls, CURATED.paths, CURATED.words);
        if (validate(curated)) return curated;

        var curatedH = buildFromPaths(rows, cols, wallsFromCells(rows, cols, WALL_TEMPLATES[0].cells), CURATED.paths, CURATED.words);
        if (!validate(curatedH)) throw new Error('Wend curated puzzle invalid');
        return curatedH;
      }, function (p) {
        return wallFingerprint(p.walls) + '#' + p.words.join('|');
      });
    }
  };
})(window);
