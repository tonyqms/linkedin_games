(function (global) {
  var SIZES = { easy: 7, medium: 8, hard: 9 };

  var REGION_COLORS = [
    '#e8d4f8', '#ffd4b8', '#ffc8a0', '#f8c0c0', '#e4e4e4',
    '#c8ecc8', '#e8dcc8', '#d4f0a8', '#c0dcf8', '#f8e8c0',
    '#d8c8f8', '#c8f0e8'
  ];

  function emptyBoard(n) {
    var b = [];
    for (var r = 0; r < n; r++) {
      b[r] = [];
      for (var c = 0; c < n; c++) b[r][c] = 0;
    }
    return b;
  }

  function regionIds(regions, n) {
    var ids = {};
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) ids[regions[r][c]] = true;
    }
    return Object.keys(ids).map(Number);
  }

  function canPlaceInPuzzle(board, regions, n, r, c) {
    for (var rr = 0; rr < r; rr++) {
      if (board[rr][c]) return false;
    }
    for (var rr2 = 0; rr2 < r; rr2++) {
      for (var cc = 0; cc < n; cc++) {
        if (!board[rr2][cc]) continue;
        if (Math.abs(rr2 - r) <= 1 && Math.abs(cc - c) <= 1) return false;
      }
    }
    var reg = regions[r][c];
    for (var rr3 = 0; rr3 < r; rr3++) {
      for (var cc2 = 0; cc2 < n; cc2++) {
        if (board[rr3][cc2] && regions[rr3][cc2] === reg) return false;
      }
    }
    return true;
  }

  function fullRegionsUsed(board, regions, n) {
    var used = {};
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!board[r][c]) continue;
        var reg = regions[r][c];
        if (used[reg]) return false;
        used[reg] = true;
      }
    }
    return Object.keys(used).length === n;
  }

  function solvePuzzle(regions, n) {
    var board = emptyBoard(n);
    var found = null;

    function solve(row) {
      if (found) return false;
      if (row === n) {
        if (!fullRegionsUsed(board, regions, n)) return true;
        found = board.map(function (row) { return row.slice(); });
        return false;
      }
      for (var c = 0; c < n; c++) {
        if (!canPlaceInPuzzle(board, regions, n, row, c)) continue;
        board[row][c] = 1;
        if (!solve(row + 1)) return false;
        board[row][c] = 0;
      }
      return !found;
    }

    solve(0);
    return found;
  }

  function countSolutions(regions, n, limit) {
    var board = emptyBoard(n);
    var total = 0;

    function solve(row) {
      if (total >= limit) return false;
      if (row === n) {
        if (fullRegionsUsed(board, regions, n)) total++;
        return total < limit;
      }
      for (var c = 0; c < n; c++) {
        if (!canPlaceInPuzzle(board, regions, n, row, c)) continue;
        board[row][c] = 1;
        if (!solve(row + 1)) return false;
        board[row][c] = 0;
      }
      return total < limit;
    }

    solve(0);
    return total;
  }

  function placementFitsRegions(solution, regions, n) {
    var used = {};
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (!solution[r][c]) continue;
        var reg = regions[r][c];
        if (used[reg]) return false;
        used[reg] = true;
      }
    }
    return Object.keys(used).length === n;
  }

  function rcIdx(r, c, n) { return r * n + c; }

  function partitionRegions(n, rng) {
    var parent = [];
    var i;
    for (i = 0; i < n * n; i++) parent[i] = i;

    function find(x) {
      while (parent[x] !== x) x = parent[x];
      return x;
    }

    function unite(a, b) {
      var ra = find(a), rb = find(b);
      if (ra === rb) return false;
      parent[rb] = ra;
      return true;
    }

    var edges = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (c + 1 < n) edges.push([rcIdx(r, c, n), rcIdx(r, c + 1, n)]);
        if (r + 1 < n) edges.push([rcIdx(r, c, n), rcIdx(r + 1, c, n)]);
      }
    }
    edges = rng.shuffle(edges);

    var components = n * n;
    for (i = 0; i < edges.length && components > n; i++) {
      if (unite(edges[i][0], edges[i][1])) components--;
    }
    if (components !== n) return null;

    var rootMap = {};
    var nextId = 0;
    var regions = [];
    for (r = 0; r < n; r++) {
      regions[r] = [];
      for (c = 0; c < n; c++) {
        var root = find(rcIdx(r, c, n));
        if (rootMap[root] === undefined) rootMap[root] = nextId++;
        regions[r][c] = rootMap[root];
      }
    }
    if (nextId !== n) return null;
    return regions;
  }

  function regionSizes(regions, n) {
    var sizes = {};
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var reg = regions[r][c];
        sizes[reg] = (sizes[reg] || 0) + 1;
      }
    }
    return sizes;
  }

  function singletonRegionCount(regions, n) {
    var sizes = regionSizes(regions, n);
    var count = 0;
    Object.keys(sizes).forEach(function (k) {
      if (sizes[k] === 1) count++;
    });
    return count;
  }

  function regionsDifficultyOk(regions, n) {
    return singletonRegionCount(regions, n) <= 2;
  }

  function buildPuzzle(n, rng) {
    var tries = n >= 9 ? 1200 : n >= 8 ? 800 : 500;
    for (var attempt = 0; attempt < tries; attempt++) {
      var regions = partitionRegions(n, rng);
      if (!regions) continue;
      if (regionIds(regions, n).length !== n) continue;
      if (!regionsDifficultyOk(regions, n)) continue;
      if (countSolutions(regions, n, 2) !== 1) continue;
      var solution = solvePuzzle(regions, n);
      if (!solution || !placementFitsRegions(solution, regions, n)) continue;
      return { size: n, regions: regions, solution: solution, colors: REGION_COLORS.slice(0, n) };
    }
    return null;
  }

  var CURATED = {};

  global.QueensPuzzle = {
    SIZES: SIZES,
    REGION_COLORS: REGION_COLORS,

    generate: function (dateStr) {
      return PuzzleDedup.generate('queens', dateStr, function (attempt) {
        var diff = Daily.difficulty(dateStr);
        var n = SIZES[diff] || 8;
        var rng = RNG.create(Daily.seed('queens', dateStr, attempt));
        for (var pass = 0; pass < 8; pass++) {
          var puzzle = buildPuzzle(n, rng);
          if (puzzle) return puzzle;
        }
        for (var fallback = n; fallback >= 7; fallback--) {
          if (fallback === n) continue;
          for (var fb = 0; fb < 12; fb++) {
            var alt = buildPuzzle(fallback, rng);
            if (alt) return alt;
          }
        }
        for (var last = 0; last < 200; last++) {
          var finalPuzzle = buildPuzzle(7, rng);
          if (finalPuzzle) return finalPuzzle;
        }
        throw new Error('Queens puzzle generation failed');
      }, function (p) {
        var regKey = p.regions.map(function (row) { return row.join(''); }).join(';');
        var solKey = p.solution.map(function (row) { return row.join(''); }).join(';');
        return p.size + '#' + regKey + '#' + solKey;
      });
    },

    validate: function (puzzle, board) {
      var n = puzzle.size;
      var queens = 0;

      for (var r = 0; r < n; r++) {
        var rowCount = 0;
        var colCount = 0;
        for (var c = 0; c < n; c++) {
          if (board[r][c] === 2) rowCount++;
          if (board[c][r] === 2) colCount++;
        }
        if (rowCount !== 1 || colCount !== 1) return false;
      }

      var regCounts = {};
      for (var r2 = 0; r2 < n; r2++) {
        for (var c2 = 0; c2 < n; c2++) {
          if (board[r2][c2] !== 2) continue;
          queens++;
          var reg = puzzle.regions[r2][c2];
          regCounts[reg] = (regCounts[reg] || 0) + 1;
          if (regCounts[reg] > 1) return false;
          if (touchesQueenAt(board, n, r2, c2)) return false;
        }
      }

      if (queens !== n) return false;
      var ids = regionIds(puzzle.regions, n);
      for (var i = 0; i < ids.length; i++) {
        if (regCounts[ids[i]] !== 1) return false;
      }
      return true;
    }
  };

  function touchesQueenAt(board, n, r, c) {
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n && board[nr][nc] === 2) return true;
      }
    }
    return false;
  }
})(window);
