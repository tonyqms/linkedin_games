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

  function buildResult(size, patches, rng) {
    if (patches.some(function (p) { return !areaValid(p.area); })) return null;
    var clues = patches.map(function (p, i) {
      var shape = p.shape;
      if (rng.next() < 0.22) shape = 'any';
      return { r: p.r, c: p.c, area: p.area, shape: shape, patchId: p.id, color: COLORS[i % COLORS.length] };
    });
    return { rows: size, cols: size, patches: patches, clues: clues, solution: patches.slice() };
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
        for (var i = 0; i < 120; i++) {
          result = greedyPartition(GRID_SIZE, rng);
          if (result && result.patches.length >= 10) break;
          result = null;
        }
        if (!result) {
          var idx = Math.abs(Daily.seed('patches-curated', dateStr, attempt).split('').reduce(function (a, c) { return a + c.charCodeAt(0); }, 0));
          result = curatedPartition(idx, rng);
        }
        return result;
      }, function (p) {
        return p.clues.map(function (c) { return c.r + ',' + c.c + ':' + c.area; }).sort().join('|');
      });
    },
    shapeValid: shapeValid,
    validatePlacement: function (puzzle, placements) {
      var covered = {};
      for (var i = 0; i < placements.length; i++) {
        var pl = placements[i];
        var clue = puzzle.clues.find(function (c) { return c.r === pl.clueR && c.c === pl.clueC; });
        if (!clue) return false;
        if (!areaValid(clue.area)) return false;
        if (!shapeValid(pl.w, pl.h, clue.shape)) return false;
        if (pl.w * pl.h !== clue.area) return false;
        var hasClue = false;
        for (var r = pl.r; r < pl.r + pl.h; r++)
          for (var c = pl.c; c < pl.c + pl.w; c++) {
            if (r === clue.r && c === clue.c) hasClue = true;
            var key = r + ',' + c;
            if (covered[key]) return false;
            covered[key] = true;
          }
        if (!hasClue) return false;
      }
      for (var r2 = 0; r2 < puzzle.rows; r2++)
        for (var c2 = 0; c2 < puzzle.cols; c2++)
          if (!covered[r2 + ',' + c2]) return false;
      return true;
    }
  };
})(window);
