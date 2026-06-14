(function (global) {
  var N = 6;

  function half(n) { return n / 2; }

  function emptyGrid(n) {
    var g = [];
    for (var r = 0; r < n; r++) {
      g[r] = [];
      for (var c = 0; c < n; c++) g[r][c] = -1;
    }
    return g;
  }

  function cloneBoard(board) {
    return board.map(function (row) { return row.slice(); });
  }

  function symbolName(v) {
    return v === 1 ? 'sun' : 'moon';
  }

  function lineStats(values) {
    var suns = 0, moons = 0, empty = 0;
    for (var i = 0; i < values.length; i++) {
      if (values[i] === 1) suns++;
      else if (values[i] === 0) moons++;
      else empty++;
    }
    return { suns: suns, moons: moons, empty: empty };
  }

  function lineFeasible(stats, h) {
    if (stats.suns > h || stats.moons > h) return false;
    if (stats.suns + stats.empty < h) return false;
    if (stats.moons + stats.empty < h) return false;
    return true;
  }

  /** Three filled-in-a-row with the same symbol (2 consecutive is allowed). */
  function hasFilledTriple(values) {
    for (var i = 0; i <= values.length - 3; i++) {
      var a = values[i], b = values[i + 1], c = values[i + 2];
      if (a !== -1 && b !== -1 && c !== -1 && a === b && b === c) return true;
    }
    return false;
  }

  /** Would placing `v` at `index` in `values` create a filled triple? */
  function placementCreatesTriple(values, index, v) {
    var trial = values.slice();
    trial[index] = v;
    return hasFilledTriple(trial);
  }

  function constraintsAt(puzzle, r, c) {
    return puzzle.constraints.filter(function (con) {
      return (con.r1 === r && con.c1 === c) || (con.r2 === r && con.c2 === c);
    });
  }

  function constraintsSatisfied(board, puzzle, r, c, v) {
    var cons = constraintsAt(puzzle, r, c);
    for (var i = 0; i < cons.length; i++) {
      var con = cons[i];
      var otherR = con.r1 === r && con.c1 === c ? con.r2 : con.r1;
      var otherC = con.r1 === r && con.c1 === c ? con.c2 : con.c1;
      var other = board[otherR][otherC];
      if (other === -1) continue;
      if (con.type === 'eq' && v !== other) return false;
      if (con.type === 'neq' && v === other) return false;
    }
    return true;
  }

  function canPlaceValue(board, puzzle, r, c, v) {
    if (board[r][c] !== -1) return false;
    var n = puzzle.size;
    var h = half(n);

    var row = board[r].slice();
    if (placementCreatesTriple(row, c, v)) return false;

    var col = [];
    for (var r2 = 0; r2 < n; r2++) col.push(board[r2][c]);
    if (placementCreatesTriple(col, r, v)) return false;

    row[c] = v;
    if (!lineFeasible(lineStats(row), h)) return false;

    col[r] = v;
    if (!lineFeasible(lineStats(col), h)) return false;

    return constraintsSatisfied(board, puzzle, r, c, v);
  }

  function validComplete(grid, n) {
    var h = half(n);
    for (var r = 0; r < n; r++) {
      var row = grid[r];
      if (hasFilledTriple(row)) return false;
      var rs = lineStats(row);
      if (rs.suns !== h || rs.moons !== h) return false;
    }
    for (var c = 0; c < n; c++) {
      var col = [];
      for (var r2 = 0; r2 < n; r2++) col.push(grid[r2][c]);
      if (hasFilledTriple(col)) return false;
      var cs = lineStats(col);
      if (cs.suns !== h || cs.moons !== h) return false;
    }
    return true;
  }

  function validWithConstraints(grid, puzzle) {
    if (!validComplete(grid, puzzle.size)) return false;
    for (var i = 0; i < puzzle.constraints.length; i++) {
      var con = puzzle.constraints[i];
      var v1 = grid[con.r1][con.c1], v2 = grid[con.r2][con.c2];
      if (con.type === 'eq' && v1 !== v2) return false;
      if (con.type === 'neq' && v1 === v2) return false;
    }
    return true;
  }

  function partialValid(grid, n, r, c) {
    var h = half(n);
    var row = grid[r];
    if (hasFilledTriple(row)) return false;
    if (!lineFeasible(lineStats(row), h)) return false;

    var col = [];
    for (var r2 = 0; r2 < n; r2++) col.push(grid[r2][c]);
    if (hasFilledTriple(col)) return false;
    if (!lineFeasible(lineStats(col), h)) return false;
    return true;
  }

  function generateSolution(n, rng) {
    var grid = emptyGrid(n);
    var order = [];
    for (var i = 0; i < n * n; i++) order.push(i);
    order = rng.shuffle(order);

    function fill(pos) {
      if (pos === order.length) return validComplete(grid, n);
      var idx = order[pos];
      var r = Math.floor(idx / n), c = idx % n;
      var vals = rng.shuffle([0, 1]);
      for (var vi = 0; vi < vals.length; vi++) {
        var v = vals[vi];
        grid[r][c] = v;
        if (partialValid(grid, n, r, c) && fill(pos + 1)) return true;
        grid[r][c] = -1;
      }
      return false;
    }

    if (!fill(0)) return null;
    return grid;
  }

  function allAdjacentPairs(n) {
    var pairs = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (c + 1 < n) pairs.push({ r1: r, c1: c, r2: r, c2: c + 1 });
        if (r + 1 < n) pairs.push({ r1: r, c1: c, r2: r + 1, c2: c });
      }
    }
    return pairs;
  }

  function pairKey(p) {
    return p.r1 + ',' + p.c1 + '-' + p.r2 + ',' + p.c2;
  }

  /** Pick a random mix of = and × on adjacent edges; fewer signs = harder. */
  function constraintsForPuzzle(solution, n, rng, givenSet, dateStr) {
    var diff = dateStr ? Daily.difficulty(dateStr) : 'medium';
    var targetMin = diff === 'hard' ? 3 : diff === 'medium' ? 4 : 5;
    var targetMax = diff === 'hard' ? 6 : diff === 'medium' ? 8 : 10;
    var bothEmpty = [];
    var mixed = [];
    var bothGiven = [];

    allAdjacentPairs(n).forEach(function (p) {
      var a = !!givenSet[p.r1 + ',' + p.c1];
      var b = !!givenSet[p.r2 + ',' + p.c2];
      if (!a && !b) bothEmpty.push(p);
      else if (a && b) bothGiven.push(p);
      else mixed.push(p);
    });

    bothEmpty = rng.shuffle(bothEmpty);
    mixed = rng.shuffle(mixed);
    bothGiven = rng.shuffle(bothGiven);

    var target = rng.int(targetMin, targetMax);
    var minEmpty = Math.min(bothEmpty.length, rng.int(1, Math.max(1, target - 2)));
    var chosen = bothEmpty.slice(0, minEmpty);
    var used = {};
    chosen.forEach(function (p) { used[pairKey(p)] = true; });

    var rest = rng.shuffle(mixed.concat(bothGiven));
    for (var i = 0; i < rest.length && chosen.length < target; i++) {
      var key = pairKey(rest[i]);
      if (used[key]) continue;
      used[key] = true;
      chosen.push(rest[i]);
    }

    if (chosen.length < 3) {
      var extra = rng.shuffle(bothEmpty.concat(mixed));
      for (var j = 0; j < extra.length && chosen.length < 3; j++) {
        var k = pairKey(extra[j]);
        if (used[k]) continue;
        used[k] = true;
        chosen.push(extra[j]);
      }
    }

    return chosen.map(function (p) {
      return {
        r1: p.r1,
        c1: p.c1,
        r2: p.r2,
        c2: p.c2,
        type: solution[p.r1][p.c1] === solution[p.r2][p.c2] ? 'eq' : 'neq'
      };
    });
  }

  function boardFromGivens(puzzle) {
    var n = puzzle.size;
    var board = emptyGrid(n);
    puzzle.givens.forEach(function (g) {
      board[g.r][g.c] = g.value;
    });
    return board;
  }

  function countSolutions(puzzle, limit) {
    var n = puzzle.size;
    var board = boardFromGivens(puzzle);
    var total = 0;

    function search(idx) {
      if (total >= limit) return;
      if (idx === n * n) {
        if (validWithConstraints(board, puzzle)) total++;
        return;
      }
      var r = Math.floor(idx / n), c = idx % n;
      if (board[r][c] !== -1) {
        search(idx + 1);
        return;
      }
      for (var v = 0; v <= 1; v++) {
        if (!canPlaceValue(board, puzzle, r, c, v)) continue;
        board[r][c] = v;
        search(idx + 1);
        board[r][c] = -1;
        if (total >= limit) return;
      }
    }

    search(0);
    return total;
  }

  function candidatesForCell(board, puzzle, r, c) {
    if (board[r][c] !== -1) return [];
    var out = [];
    if (canPlaceValue(board, puzzle, r, c, 1)) out.push(1);
    if (canPlaceValue(board, puzzle, r, c, 0)) out.push(0);
    return out;
  }

  function applySingles(board, puzzle) {
    var n = puzzle.size;
    var changed = false;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (board[r][c] !== -1) continue;
        var cands = candidatesForCell(board, puzzle, r, c);
        if (cands.length === 0) return { ok: false, changed: changed };
        if (cands.length === 1) {
          board[r][c] = cands[0];
          changed = true;
        }
      }
    }
    return { ok: true, changed: changed };
  }

  function isLogicSolvable(puzzle) {
    var board = boardFromGivens(puzzle);
    var n = puzzle.size;
    var guard = 0;
    while (guard++ < n * n * 4) {
      var empty = 0;
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (board[r][c] === -1) empty++;
        }
      }
      if (empty === 0) return validWithConstraints(board, puzzle);

      var step = applySingles(board, puzzle);
      if (!step.ok) return false;
      if (!step.changed) return false;
    }
    return false;
  }

  function explainDeduction(board, puzzle, r, c, value) {
    var n = puzzle.size;
    var h = half(n);
    var other = 1 - value;
    var otherName = symbolName(other);
    var valueName = symbolName(value);

    var cons = constraintsAt(puzzle, r, c);
    for (var i = 0; i < cons.length; i++) {
      var con = cons[i];
      var otherR = con.r1 === r && con.c1 === c ? con.r2 : con.r1;
      var otherC = con.r1 === r && con.c1 === c ? con.c2 : con.c1;
      var neighbor = board[otherR][otherC];
      if (neighbor === -1) continue;
      if (con.type === 'eq' && neighbor === value) {
        return 'The = sign means this cell must match its linked neighbor (a ' + symbolName(neighbor) + ').';
      }
      if (con.type === 'neq' && neighbor === other) {
        return 'The × sign means this cell must differ from its linked neighbor (a ' + symbolName(neighbor) + ').';
      }
    }

    var row = board[r];
    if (c >= 2 && row[c - 2] === other && row[c - 1] === other) {
      return 'Two ' + otherName + 's sit side by side in row ' + (r + 1) + ' — a third is not allowed, so this cell must be a ' + valueName + '.';
    }
    if (c >= 1 && c < n - 1 && row[c - 1] === other && row[c + 1] === other) {
      return 'Two ' + otherName + 's flank this spot in row ' + (r + 1) + ' — a third is not allowed, so this cell must be a ' + valueName + '.';
    }
    if (c <= n - 3 && row[c + 1] === other && row[c + 2] === other) {
      return 'Two ' + otherName + 's sit side by side in row ' + (r + 1) + ' — a third is not allowed, so this cell must be a ' + valueName + '.';
    }

    var col = [];
    for (var r2 = 0; r2 < n; r2++) col.push(board[r2][c]);
    if (r >= 2 && col[r - 2] === other && col[r - 1] === other) {
      return 'Two ' + otherName + 's stack in column ' + (c + 1) + ' — a third is not allowed, so this cell must be a ' + valueName + '.';
    }
    if (r >= 1 && r < n - 1 && col[r - 1] === other && col[r + 1] === other) {
      return 'Two ' + otherName + 's flank this spot in column ' + (c + 1) + ' — a third is not allowed, so this cell must be a ' + valueName + '.';
    }
    if (r <= n - 3 && col[r + 1] === other && col[r + 2] === other) {
      return 'Two ' + otherName + 's stack in column ' + (c + 1) + ' — a third is not allowed, so this cell must be a ' + valueName + '.';
    }

    var rs = lineStats(row);
    if (value === 0 && rs.suns === h) {
      return 'Row ' + (r + 1) + ' already has three suns — each row needs exactly three suns and three moons.';
    }
    if (value === 1 && rs.moons === h) {
      return 'Row ' + (r + 1) + ' already has three moons — each row needs exactly three suns and three moons.';
    }

    var cs = lineStats(col);
    if (value === 0 && cs.suns === h) {
      return 'Column ' + (c + 1) + ' already has three suns — each column needs exactly three suns and three moons.';
    }
    if (value === 1 && cs.moons === h) {
      return 'Column ' + (c + 1) + ' already has three moons — each column needs exactly three suns and three moons.';
    }

    return 'Only a ' + valueName + ' fits here without breaking the row/column balance or triple rule.';
  }

  function findDeduction(board, puzzle) {
    var n = puzzle.size;
    var options = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (board[r][c] !== -1) continue;
        var cands = candidatesForCell(board, puzzle, r, c);
        if (cands.length !== 1) continue;
        options.push({
          r: r,
          c: c,
          value: cands[0],
          message: explainDeduction(board, puzzle, r, c, cands[0])
        });
      }
    }
    if (!options.length) return null;
    return options[0];
  }

  function getErrors(board, puzzle) {
    var n = puzzle.size;
    var h = half(n);
    var triple = {};
    var overRow = {};
    var overCol = {};
    var constraint = {};

    function mark(set, r, c) {
      set[r + ',' + c] = true;
    }

    for (var r = 0; r < n; r++) {
      var row = board[r];
      for (var c = 0; c <= n - 3; c++) {
        var a = row[c], b = row[c + 1], d = row[c + 2];
        if (a !== -1 && b !== -1 && d !== -1 && a === b && b === d) {
          mark(triple, r, c);
          mark(triple, r, c + 1);
          mark(triple, r, c + 2);
        }
      }
      var rs = lineStats(row);
      if (rs.suns > h || rs.moons > h) overRow[r] = true;
    }

    for (var c2 = 0; c2 < n; c2++) {
      var col = [];
      for (var r2 = 0; r2 < n; r2++) col.push(board[r2][c2]);
      for (var r3 = 0; r3 <= n - 3; r3++) {
        var a2 = col[r3], b2 = col[r3 + 1], d2 = col[r3 + 2];
        if (a2 !== -1 && b2 !== -1 && d2 !== -1 && a2 === b2 && b2 === d2) {
          mark(triple, r3, c2);
          mark(triple, r3 + 1, c2);
          mark(triple, r3 + 2, c2);
        }
      }
      var cs = lineStats(col);
      if (cs.suns > h || cs.moons > h) overCol[c2] = true;
    }

    (puzzle.constraints || []).forEach(function (con) {
      var v1 = board[con.r1][con.c1], v2 = board[con.r2][con.c2];
      if (v1 === -1 || v2 === -1) return;
      if (con.type === 'eq' && v1 !== v2) {
        mark(constraint, con.r1, con.c1);
        mark(constraint, con.r2, con.c2);
      }
      if (con.type === 'neq' && v1 === v2) {
        mark(constraint, con.r1, con.c1);
        mark(constraint, con.r2, con.c2);
      }
    });

    return { triple: triple, overRow: overRow, overCol: overCol, constraint: constraint };
  }

  function cellHasError(errors, r, c) {
    if (errors.triple[r + ',' + c]) return true;
    if (errors.overRow[r]) return true;
    if (errors.overCol[c]) return true;
    if (errors.constraint[r + ',' + c]) return true;
    return false;
  }

  function buildPuzzle(rng, dateStr) {
    var n = N;
    var solution = generateSolution(n, rng);
    if (!solution) return null;

    var cells = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) cells.push([r, c]);
    }
    cells = rng.shuffle(cells);

    for (var count = 6; count <= 10; count++) {
      var givens = cells.slice(0, count).map(function (cell) {
        return { r: cell[0], c: cell[1], value: solution[cell[0]][cell[1]] };
      });
      var givenSet = {};
      givens.forEach(function (g) { givenSet[g.r + ',' + g.c] = true; });

      for (var cTry = 0; cTry < 6; cTry++) {
        var constraints = constraintsForPuzzle(solution, n, rng, givenSet, dateStr);
        var puzzle = { size: n, solution: solution, constraints: constraints, givens: givens };
        if (countSolutions(puzzle, 2) !== 1) continue;
        if (!isLogicSolvable(puzzle)) continue;
        return puzzle;
      }
    }
    return null;
  }

  global.TangoPuzzle = {
    generate: function (dateStr) {
      return PuzzleDedup.generate('tango', dateStr, function (attempt) {
        var rng = RNG.create(Daily.seed('tango', dateStr, attempt));
        for (var i = 0; i < 80; i++) {
          var puzzle = buildPuzzle(rng, dateStr);
          if (puzzle) return puzzle;
        }
        var fallback = generateSolution(N, rng);
        var givenSet = { '0,0': true };
        return {
          size: N,
          solution: fallback,
          constraints: constraintsForPuzzle(fallback, N, rng, givenSet, dateStr),
          givens: [{ r: 0, c: 0, value: fallback[0][0] }]
        };
      }, function (p) {
        return p.solution.map(function (row) { return row.join(''); }).join(';');
      });
    },
    validate: function (puzzle, board) {
      return validWithConstraints(board, puzzle);
    },
    candidatesForCell: candidatesForCell,
    findDeduction: findDeduction,
    getErrors: getErrors,
    cellHasError: cellHasError,
    symbolName: symbolName
  };
})(window);
