(function (global) {
  var BOX_ROWS = 2, BOX_COLS = 3, N = 6;

  function validCell(grid, r, c, v) {
    for (var i = 0; i < N; i++) {
      if (grid[r][i] === v || grid[i][c] === v) return false;
    }
    var br = Math.floor(r / BOX_ROWS) * BOX_ROWS;
    var bc = Math.floor(c / BOX_COLS) * BOX_COLS;
    for (var r2 = br; r2 < br + BOX_ROWS; r2++)
      for (var c2 = bc; c2 < bc + BOX_COLS; c2++)
        if (grid[r2][c2] === v) return false;
    return true;
  }

  function flagDuplicateGroup(grid, cells, conflicts) {
    var byVal = {};
    for (var i = 0; i < cells.length; i++) {
      var r = cells[i][0], c = cells[i][1];
      var v = grid[r][c];
      if (!v) continue;
      if (!byVal[v]) byVal[v] = [];
      byVal[v].push(cells[i]);
    }
    Object.keys(byVal).forEach(function (v) {
      if (byVal[v].length > 1) {
        byVal[v].forEach(function (rc) {
          conflicts[rc[0] + ',' + rc[1]] = true;
        });
      }
    });
  }

  function getConflicts(grid) {
    var conflicts = {};
    for (var r = 0; r < N; r++) {
      var row = [];
      for (var c = 0; c < N; c++) row.push([r, c]);
      flagDuplicateGroup(grid, row, conflicts);
    }
    for (var c2 = 0; c2 < N; c2++) {
      var col = [];
      for (var r2 = 0; r2 < N; r2++) col.push([r2, c2]);
      flagDuplicateGroup(grid, col, conflicts);
    }
    for (var br = 0; br < N; br += BOX_ROWS) {
      for (var bc = 0; bc < N; bc += BOX_COLS) {
        var box = [];
        for (var r3 = br; r3 < br + BOX_ROWS; r3++)
          for (var c3 = bc; c3 < bc + BOX_COLS; c3++)
            box.push([r3, c3]);
        flagDuplicateGroup(grid, box, conflicts);
      }
    }
    return conflicts;
  }

  function isSolved(grid) {
    for (var r = 0; r < N; r++)
      for (var c = 0; c < N; c++)
        if (grid[r][c] === 0) return false;
    return Object.keys(getConflicts(grid)).length === 0;
  }

  function solve(grid, rng) {
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        if (grid[r][c] === 0) {
          var nums = rng.shuffle([1, 2, 3, 4, 5, 6]);
          for (var k = 0; k < nums.length; k++) {
            if (validCell(grid, r, c, nums[k])) {
              grid[r][c] = nums[k];
              if (solve(grid, rng)) return true;
              grid[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  function countSolutions(grid, limit) {
    limit = limit || 2;
    var count = 0;
    var g = grid.map(function (row) { return row.slice(); });

    function dfs() {
      if (count >= limit) return;
      var pos = null;
      for (var r = 0; r < N && !pos; r++)
        for (var c = 0; c < N && !pos; c++)
          if (g[r][c] === 0) pos = [r, c];
      if (!pos) { count++; return; }
      var r2 = pos[0], c2 = pos[1];
      for (var v = 1; v <= N; v++) {
        if (validCell(g, r2, c2, v)) {
          g[r2][c2] = v;
          dfs();
          g[r2][c2] = 0;
          if (count >= limit) return;
        }
      }
    }

    dfs();
    return count;
  }

  function makePuzzle(solution, rng, targetHoles) {
    var puzzle = solution.map(function (row) { return row.slice(); });
    var cells = [];
    for (var r = 0; r < N; r++)
      for (var c = 0; c < N; c++)
        cells.push([r, c]);
    cells = rng.shuffle(cells);

    var holes = 0;
    for (var i = 0; i < cells.length; i++) {
      if (holes >= targetHoles) break;
      var r2 = cells[i][0], c2 = cells[i][1];
      if (puzzle[r2][c2] === 0) continue;
      var backup = puzzle[r2][c2];
      puzzle[r2][c2] = 0;
      if (countSolutions(puzzle) === 1) {
        holes++;
      } else {
        puzzle[r2][c2] = backup;
      }
    }

    return countSolutions(puzzle) === 1 ? puzzle : null;
  }

  function buildOnce(dateStr, attempt) {
    var targetHoles = Daily.difficulty(dateStr) === 'hard' ? 22
      : Daily.difficulty(dateStr) === 'medium' ? 18 : 14;

    for (var inner = 0; inner < 24; inner++) {
      var seed = Daily.seed('sudoku', dateStr, attempt) + (inner ? ':i' + inner : '');
      var rng = RNG.create(seed);
      var grid = [];
      for (var r = 0; r < N; r++) {
        grid[r] = [];
        for (var c = 0; c < N; c++) grid[r][c] = 0;
      }

      if (!solve(grid, rng)) continue;
      var solution = grid.map(function (row) { return row.slice(); });
      var puzzle = makePuzzle(solution, rng, targetHoles);
      if (puzzle) {
        return { size: N, boxRows: BOX_ROWS, boxCols: BOX_COLS, puzzle: puzzle, solution: solution };
      }
    }

    var fallback = RNG.create(Daily.seed('sudoku-fallback', dateStr, attempt));
    var g2 = [];
    for (var r3 = 0; r3 < N; r3++) {
      g2[r3] = [];
      for (var c3 = 0; c3 < N; c3++) g2[r3][c3] = 0;
    }
    solve(g2, fallback);
    var sol = g2.map(function (row) { return row.slice(); });
    var puz = makePuzzle(sol, fallback, 14) || sol.map(function (row, ri) {
      return row.map(function (v, ci) {
        return (ri + ci) % 3 === 0 ? 0 : v;
      });
    });
    return { size: N, boxRows: BOX_ROWS, boxCols: BOX_COLS, puzzle: puz, solution: sol };
  }

  global.SudokuPuzzle = {
    GRID_PX: 520,
    generate: function (dateStr) {
      return PuzzleDedup.generate('sudoku', dateStr, function (attempt) {
        return buildOnce(dateStr, attempt);
      }, function (p) {
        return p.solution.map(function (row) { return row.join(''); }).join(';');
      });
    },
    validate: function (puzzle, board) {
      return isSolved(board);
    },
    isSolved: isSolved,
    getConflicts: getConflicts,
    countSolutions: countSolutions
  };
})(window);
