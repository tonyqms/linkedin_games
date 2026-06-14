(function (global) {
  function edgeKey(r1, c1, r2, c2) {
    if (r1 < r2 || (r1 === r2 && c1 < c2)) return r1 + ',' + c1 + '|' + r2 + ',' + c2;
    return r2 + ',' + c2 + '|' + r1 + ',' + c1;
  }

  function wallSet(walls) {
    var s = {};
    walls.forEach(function (w) {
      s[edgeKey(w.r1, w.c1, w.r2, w.c2)] = true;
    });
    return s;
  }

  function neighbors(r, c, rows, cols) {
    var n = [];
    if (r > 0) n.push([r - 1, c]);
    if (r < rows - 1) n.push([r + 1, c]);
    if (c > 0) n.push([r, c - 1]);
    if (c < cols - 1) n.push([r, c + 1]);
    return n;
  }

  function pathTurns(path) {
    var turns = 0;
    for (var i = 2; i < path.length; i++) {
      var dr1 = path[i - 1][0] - path[i - 2][0];
      var dc1 = path[i - 1][1] - path[i - 2][1];
      var dr2 = path[i][0] - path[i - 1][0];
      var dc2 = path[i][1] - path[i - 1][1];
      if (dr1 !== dr2 || dc1 !== dc2) turns++;
    }
    return turns;
  }

  function maxStraightRun(path) {
    var run = 1;
    var max = 1;
    for (var i = 2; i < path.length; i++) {
      var dr1 = path[i - 1][0] - path[i - 2][0];
      var dc1 = path[i - 1][1] - path[i - 2][1];
      var dr2 = path[i][0] - path[i - 1][0];
      var dc2 = path[i][1] - path[i - 1][1];
      if (dr1 === dr2 && dc1 === dc2) {
        run++;
        if (run > max) max = run;
      } else {
        run = 1;
      }
    }
    return max;
  }

  function onwardDegree(visited, r, c, rows, cols) {
    return neighbors(r, c, rows, cols).filter(function (p) {
      return !visited[p[0] + ',' + p[1]];
    }).length;
  }

  function warnsdorffPath(rows, cols, rng) {
    var visited = {};
    var path = [];
    var r = rng.int(0, rows - 1);
    var c = rng.int(0, cols - 1);
    path.push([r, c]);
    visited[r + ',' + c] = true;

    while (path.length < rows * cols) {
      var nbrs = neighbors(r, c, rows, cols).filter(function (p) {
        return !visited[p[0] + ',' + p[1]];
      });
      if (!nbrs.length) return null;

      nbrs.sort(function (a, b) {
        var da = onwardDegree(visited, a[0], a[1], rows, cols);
        var db = onwardDegree(visited, b[0], b[1], rows, cols);
        if (da !== db) return da - db;
        return rng.next() - 0.5;
      });

      var next = nbrs[0];
      r = next[0];
      c = next[1];
      path.push([r, c]);
      visited[r + ',' + c] = true;
    }

    return path;
  }

  function pathComplexity(path, rows, cols) {
    return {
      turns: pathTurns(path),
      straight: maxStraightRun(path),
      score: pathTurns(path) * 2 - maxStraightRun(path)
    };
  }

  function isSnakeLike(path, rows, cols) {
    var c = pathComplexity(path, rows, cols);
    var minTurns = Math.floor((rows + cols) * 1.35);
    var maxStraight = Math.max(5, Math.floor(Math.min(rows, cols) * 0.72));
    return c.turns < minTurns || c.straight >= maxStraight;
  }

  function generateWindingPath(rows, cols, rng) {
    var best = null;
    var bestScore = -1;

    for (var i = 0; i < 120; i++) {
      var candidate = warnsdorffPath(rows, cols, rng);
      if (!candidate || isSnakeLike(candidate, rows, cols)) continue;
      var score = pathComplexity(candidate, rows, cols).score;
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    if (best) return best;

    for (var j = 0; j < 80; j++) {
      var fallback = warnsdorffPath(rows, cols, rng);
      if (!fallback) continue;
      var score2 = pathComplexity(fallback, rows, cols).score;
      if (score2 > bestScore) {
        bestScore = score2;
        best = fallback;
      }
    }

    return best;
  }

  function pathEdgeSet(path) {
    var used = {};
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1];
      var b = path[i];
      used[edgeKey(a[0], a[1], b[0], b[1])] = true;
    }
    return used;
  }

  function buildWalls(path, rows, cols, rng, diff) {
    var used = pathEdgeSet(path);
    var candidates = [];

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (c + 1 < cols) {
          var hk = edgeKey(r, c, r, c + 1);
          if (!used[hk]) candidates.push({ r1: r, c1: c, r2: r, c2: c + 1 });
        }
        if (r + 1 < rows) {
          var vk = edgeKey(r, c, r + 1, c);
          if (!used[vk]) candidates.push({ r1: r, c1: c, r2: r + 1, c2: c });
        }
      }
    }

    candidates = rng.shuffle(candidates);
    if (rng.next() < 0.12) return [];

    var min = diff === 'hard' ? 6 : diff === 'medium' ? 4 : 2;
    var max = diff === 'hard' ? 11 : diff === 'medium' ? 8 : 5;
    var count = rng.int(min, max);
    return candidates.slice(0, Math.min(count, candidates.length));
  }

  function buildWaypoints(path, rng) {
    var count = Math.min(9, path.length);
    var len = path.length;
    var minGap = Math.max(3, Math.floor((len - 1) / (count - 1)));
    var indices = [0];

    for (var i = 1; i < count - 1; i++) {
      var low = indices[indices.length - 1] + minGap;
      var high = len - 1 - (count - 1 - i) * minGap;
      if (low > high) {
        low = indices[indices.length - 1] + 1;
        high = len - 2;
      }
      var jitter = rng.int(-1, 1);
      var idx = Math.max(low, Math.min(high, Math.floor(low + (high - low) * rng.next()) + jitter));
      if (idx <= indices[indices.length - 1]) idx = indices[indices.length - 1] + 1;
      if (idx >= len - 1) idx = len - 2;
      indices.push(idx);
    }

    indices.push(len - 1);
    indices = indices.filter(function (v, i, arr) { return i === 0 || v > arr[i - 1]; });

    return indices.map(function (idx, i) {
      var p = path[idx];
      return { r: p[0], c: p[1], num: i + 1, idx: idx };
    });
  }

  function canStep(puzzle, from, to) {
    if (!from || !to) return false;
    if (Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) !== 1) return false;
    return !puzzle.wallSet[edgeKey(from[0], from[1], to[0], to[1])];
  }

  function solutionRespectsWalls(puzzle) {
    for (var i = 1; i < puzzle.path.length; i++) {
      if (!canStep(puzzle, puzzle.path[i - 1], puzzle.path[i])) return false;
    }
    return true;
  }

  global.ZipPuzzle = {
    edgeKey: edgeKey,
    canStep: canStep,
    boardPx: function (rows, cols) {
      var maxW = (global.GameTimer && global.GameTimer.contentWidth)
        ? global.GameTimer.contentWidth()
        : 560;
      var cell = Math.min(54, Math.max(36, Math.floor((maxW - 4) / cols)));
      return {
        width: cols * cell + 4,
        height: rows * cell + 4
      };
    },
    gridDims: function (dateStr) {
      var diff = Daily.difficulty(dateStr);
      if (diff === 'hard') return { rows: 7, cols: 7 };
      if (diff === 'medium') return { rows: 6, cols: 7 };
      return { rows: 6, cols: 6 };
    },
    difficultyLabel: function (dateStr) {
      var diff = Daily.difficulty(dateStr);
      if (diff === 'easy') return 'medium';
      return 'hard';
    },
    generate: function (dateStr) {
      return PuzzleDedup.generate('zip', dateStr, function (attempt) {
        var dims = ZipPuzzle.gridDims(dateStr);
        var rows = dims.rows;
        var cols = dims.cols;
        var diff = Daily.difficulty(dateStr);
        var rng = RNG.create(Daily.seed('zip', dateStr, attempt));
        var path = generateWindingPath(rows, cols, rng);

        if (!path) {
          path = warnsdorffPath(rows, cols, rng) || [];
        }

        if (rng.next() < 0.5) {
          path = path.slice().reverse();
        }

        var waypoints = buildWaypoints(path, rng);
        var walls = buildWalls(path, rows, cols, rng, diff);
        var wpMap = {};
        waypoints.forEach(function (w) { wpMap[w.r + ',' + w.c] = w.num; });

        return {
          rows: rows,
          cols: cols,
          path: path,
          walls: walls,
          wallSet: wallSet(walls),
          waypoints: waypoints,
          wpMap: wpMap,
          total: path.length
        };
      }, function (p) {
        var pathKey = p.path.map(function (pt) { return pt[0] + ',' + pt[1]; }).join('>');
        var wallKey = p.walls.map(function (w) {
          return w.r1 + ',' + w.c1 + '-' + w.r2 + ',' + w.c2;
        }).sort().join('|');
        return pathKey + '#' + wallKey;
      });
    },
    validate: function (puzzle, userPath) {
      if (userPath.length !== puzzle.total) return false;
      var seen = {};
      var nextWp = 1;
      for (var i = 0; i < userPath.length; i++) {
        var p = userPath[i];
        var key = p[0] + ',' + p[1];
        if (seen[key]) return false;
        seen[key] = true;
        if (i > 0) {
          if (!canStep(puzzle, userPath[i - 1], p)) return false;
        }
        var num = puzzle.wpMap[key];
        if (num !== undefined) {
          if (num !== nextWp) return false;
          nextWp++;
        }
      }
      return nextWp === puzzle.waypoints.length + 1 &&
        ZipPuzzle.pathMustEndAtLastWaypoint(puzzle, userPath);
    },
    pathMustEndAtLastWaypoint: function (puzzle, userPath) {
      if (!userPath.length || !puzzle.waypoints.length) return false;
      var lastWp = puzzle.waypoints[puzzle.waypoints.length - 1];
      var last = userPath[userPath.length - 1];
      return last[0] === lastWp.r && last[1] === lastWp.c;
    },
    solutionRespectsWalls: solutionRespectsWalls
  };
})(window);
