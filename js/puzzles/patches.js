(function (global) {
  var COLORS = ['#c4a035', '#e07b39', '#3d8c8c', '#6eb5d9', '#d94444', '#4caf50', '#7b4ea3', '#8b6914', '#e88caf', '#9e9e9e', '#2a6e6e'];
  var GRID_SIZE = 8;
  var MIN_AREA = 2;
  var MAX_AREA = 12;

  function areaValid(area) {
    return area > MIN_AREA - 1 && area < MAX_AREA + 1;
  }

  function shapeOf(h, w) {
    if (h === w) return 'square';
    return w > h ? 'wide' : 'tall';
  }

  function shapeValid(w, h, shape) {
    if (w * h < 1) return false;
    if (shape === 'any') return true;
    if (shape === 'square') return w === h;
    if (shape === 'wide') return w > h;
    if (shape === 'tall') return h > w;
    return false;
  }

  function emptyGrid(size) {
    var grid = [];
    for (var r = 0; r < size; r++) {
      grid[r] = [];
      for (var c = 0; c < size; c++) grid[r][c] = -1;
    }
    return grid;
  }

  function firstEmpty(grid, rows, cols) {
    for (var r = 0; r < rows; r++)
      for (var c = 0; c < cols; c++)
        if (grid[r][c] === -1) return [r, c];
    return null;
  }

  function rectsAt(grid, rows, cols, r, c) {
    var options = [];
    for (var h = 1; h <= rows - r; h++) {
      for (var w = 1; w <= cols - c; w++) {
        var ok = true;
        for (var dr = 0; dr < h && ok; dr++)
          for (var dc = 0; dc < w && ok; dc++)
            if (grid[r + dr][c + dc] !== -1) ok = false;
        if (!ok) continue;
        var area = h * w;
        if (!areaValid(area)) continue;
        options.push({ r: r, c: c, h: h, w: w, area: area, shape: shapeOf(h, w) });
      }
    }
    return options;
  }

  function placePatch(grid, patch, id) {
    for (var dr = 0; dr < patch.h; dr++)
      for (var dc = 0; dc < patch.w; dc++)
        grid[patch.r + dr][patch.c + dc] = id;
  }

  var MAX_SOLUTIONS = 3;
  var COUNT_VISIT_LIMIT = 40000;

  function placementsForClue(puzzle, clue) {
    var rows = puzzle.rows;
    var cols = puzzle.cols;
    var out = [];
    for (var h = 1; h <= rows; h++) {
      for (var w = 1; w <= cols; w++) {
        var area = h * w;
        if (clue.showNumber !== false) {
          if (area !== clue.area) continue;
        } else if (!areaValid(area)) {
          continue;
        }
        if (!shapeValid(w, h, clue.shape)) continue;
        var rMin = Math.max(0, clue.r - h + 1);
        var rMax = Math.min(rows - h, clue.r);
        var cMin = Math.max(0, clue.c - w + 1);
        var cMax = Math.min(cols - w, clue.c);
        for (var r = rMin; r <= rMax; r++) {
          for (var c = cMin; c <= cMax; c++) {
            if (clue.r >= r && clue.r < r + h && clue.c >= c && clue.c < c + w) {
              out.push({ clueR: clue.r, clueC: clue.c, r: r, c: c, h: h, w: w });
            }
          }
        }
      }
    }
    return out;
  }

  function countSolutions(puzzle, maxCount, visitLimit) {
    var clues = puzzle.clues.slice().sort(function (a, b) {
      var aNum = a.showNumber !== false ? 0 : 1;
      var bNum = b.showNumber !== false ? 0 : 1;
      if (aNum !== bNum) return aNum - bNum;
      return placementsForClue(puzzle, a).length - placementsForClue(puzzle, b).length;
    });
    var options = clues.map(function (clue) { return placementsForClue(puzzle, clue); });
    if (options.some(function (opts) { return !opts.length; })) return 0;

    var rows = puzzle.rows;
    var cols = puzzle.cols;
    var total = rows * cols;
    var covered = new Uint8Array(total);
    var count = 0;
    var visits = 0;
    var limit = visitLimit || COUNT_VISIT_LIMIT;

    function idx(r, c) { return r * cols + c; }

    function backtrack(i, used) {
      if (count > maxCount) return;
      visits++;
      if (visits > limit) return;
      if (i === clues.length) {
        if (used === total) count++;
        return;
      }
      var opts = options[i];
      for (var j = 0; j < opts.length; j++) {
        var pl = opts[j];
        var clash = false;
        for (var r = pl.r; r < pl.r + pl.h; r++) {
          for (var c = pl.c; c < pl.c + pl.w; c++) {
            if (covered[idx(r, c)]) { clash = true; break; }
          }
          if (clash) break;
        }
        if (clash) continue;
        for (r = pl.r; r < pl.r + pl.h; r++)
          for (c = pl.c; c < pl.c + pl.w; c++)
            covered[idx(r, c)] = 1;
        backtrack(i + 1, used + pl.h * pl.w);
        for (r = pl.r; r < pl.r + pl.h; r++)
          for (c = pl.c; c < pl.c + pl.w; c++)
            covered[idx(r, c)] = 0;
        if (count > maxCount || visits > limit) return;
      }
    }

    backtrack(0, 0);
    if (visits > limit) return maxCount + 1;
    return count;
  }

  function tuneClueVisibility(puzzle, rng) {
    var count = countSolutions(puzzle, MAX_SOLUTIONS + 1);
    if (count >= 1 && count <= MAX_SOLUTIONS) return count;

    var hidden = puzzle.clues.filter(function (c) { return c.showNumber === false; });
    hidden = rng.shuffle(hidden);
    for (var i = 0; i < hidden.length; i++) {
      hidden[i].showNumber = true;
      count = countSolutions(puzzle, MAX_SOLUTIONS + 1);
      if (count >= 1 && count <= MAX_SOLUTIONS) return count;
    }
    return countSolutions(puzzle, MAX_SOLUTIONS + 1);
  }

  function puzzleUniqueEnough(puzzle, rng) {
    var count = tuneClueVisibility(puzzle, rng);
    return count >= 1 && count <= MAX_SOLUTIONS;
  }

  function buildResult(size, patches, rng) {
    if (patches.some(function (p) { return !areaValid(p.area); })) return null;
    var clues = patches.map(function (p, i) {
      var shape = p.shape;
      if (rng.next() < 0.22) shape = 'any';
      return {
        r: p.r,
        c: p.c,
        area: p.area,
        shape: shape,
        showNumber: rng.next() < 0.42,
        patchId: p.id,
        color: COLORS[i % COLORS.length]
      };
    });
    var puzzle = { rows: size, cols: size, patches: patches, clues: clues, solution: patches.slice() };
    return puzzleUniqueEnough(puzzle, rng) ? puzzle : null;
  }

  function greedyPartition(size, rng) {
    var grid = emptyGrid(size);
    var patches = [];

    while (true) {
      var pos = firstEmpty(grid, size, size);
      if (!pos) break;
      var options = rectsAt(grid, size, size, pos[0], pos[1]);
      if (!options.length) return null;
      options.sort(function (a, b) { return b.area - a.area; });
      var pool = options.slice(0, Math.min(8, options.length));
      var opt = pool[Math.floor(rng.next() * pool.length)];
      var id = patches.length;
      placePatch(grid, opt, id);
      patches.push({ id: id, r: opt.r, c: opt.c, h: opt.h, w: opt.w, area: opt.area, shape: opt.shape });
    }

    return buildResult(size, patches, rng);
  }

  var CURATED = [
    [
      { r: 0, c: 0, h: 2, w: 4, area: 8, shape: 'wide' },
      { r: 0, c: 4, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 0, c: 6, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 2, c: 0, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 2, c: 3, h: 4, w: 2, area: 8, shape: 'tall' },
      { r: 2, c: 5, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 4, c: 0, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 4, c: 2, h: 2, w: 1, area: 2, shape: 'tall' },
      { r: 4, c: 5, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 6, c: 0, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 6, c: 3, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 6, c: 5, h: 2, w: 3, area: 6, shape: 'wide' }
    ],
    [
      { r: 0, c: 0, h: 2, w: 5, area: 10, shape: 'wide' },
      { r: 0, c: 5, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 2, c: 0, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 2, c: 2, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 2, c: 5, h: 2, w: 3, area: 6, shape: 'wide' },
      { r: 4, c: 0, h: 4, w: 2, area: 8, shape: 'tall' },
      { r: 4, c: 2, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 6, c: 2, h: 2, w: 2, area: 4, shape: 'square' },
      { r: 4, c: 4, h: 4, w: 2, area: 8, shape: 'tall' },
      { r: 4, c: 6, h: 4, w: 2, area: 8, shape: 'tall' }
    ]
  ];

  function curatedPartition(index, rng) {
    var raw = CURATED[index % CURATED.length];
    var patches = raw.filter(function (p) { return p.area > 0; }).map(function (p, i) {
      return { id: i, r: p.r, c: p.c, h: p.h, w: p.w, area: p.area, shape: p.shape };
    });
    return buildResult(GRID_SIZE, patches, rng);
  }

  global.PatchesPuzzle = {
    COLORS: COLORS,
    GRID_PX: 520,
    generate: function (dateStr) {
      return PuzzleDedup.generate('patches', dateStr, function (attempt) {
        var rng = RNG.create(Daily.seed('patches', dateStr, attempt));
        var result = null;
        for (var i = 0; i < 200; i++) {
          result = greedyPartition(GRID_SIZE, rng);
          if (result && result.patches.length >= 10) break;
          result = null;
        }
        if (!result) {
          var idx = Math.abs(Daily.seed('patches-curated', dateStr, attempt).split('').reduce(function (a, c) { return a + c.charCodeAt(0); }, 0));
          for (var c = 0; c < CURATED.length && !result; c++) {
            result = curatedPartition(idx + c, rng);
          }
        }
        return result;
      }, function (p) {
        return p.clues.map(function (c) {
          return c.r + ',' + c.c + ':' + c.area + (c.showNumber ? 'n' : 's');
        }).sort().join('|');
      });
    },
    shapeValid: shapeValid,
    countSolutions: countSolutions,
    validatePlacement: function (puzzle, placements) {
      if (placements.length !== puzzle.clues.length) return false;

      var usedClues = {};
      var covered = {};
      for (var i = 0; i < placements.length; i++) {
        var pl = placements[i];
        var key = pl.clueR + ',' + pl.clueC;
        if (usedClues[key]) return false;
        usedClues[key] = true;

        var clue = puzzle.clues.find(function (c) { return c.r === pl.clueR && c.c === pl.clueC; });
        if (!clue) return false;
        if (!shapeValid(pl.w, pl.h, clue.shape)) return false;

        var area = pl.w * pl.h;
        if (clue.showNumber !== false) {
          if (area !== clue.area) return false;
        } else if (!areaValid(area)) {
          return false;
        }

        var hasClue = false;
        for (var r = pl.r; r < pl.r + pl.h; r++)
          for (var c = pl.c; c < pl.c + pl.w; c++) {
            if (r === clue.r && c === clue.c) hasClue = true;
            var cell = r + ',' + c;
            if (covered[cell]) return false;
            covered[cell] = true;
          }
        if (!hasClue) return false;
      }

      if (Object.keys(usedClues).length !== puzzle.clues.length) return false;
      for (var r2 = 0; r2 < puzzle.rows; r2++)
        for (var c2 = 0; c2 < puzzle.cols; c2++)
          if (!covered[r2 + ',' + c2]) return false;
      return true;
    }
  };
})(window);
