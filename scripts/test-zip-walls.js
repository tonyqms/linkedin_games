#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.join(__dirname, '..');

var ctx = { window: {}, console: console };
ctx.global = ctx;

function loadScript(file) {
  var code = fs.readFileSync(path.join(root, file), 'utf8');
  vm.runInNewContext(code, ctx);
}

loadScript('js/rng.js');
loadScript('js/daily.js');
loadScript('js/puzzle-dedup.js');
loadScript('js/puzzles/zip.js');

ctx.Daily = ctx.window.Daily;
ctx.RNG = ctx.window.RNG;
ctx.PuzzleDedup = ctx.window.PuzzleDedup;
ctx.ZipPuzzle = ctx.window.ZipPuzzle;

var ZipPuzzle = ctx.ZipPuzzle;
var Daily = ctx.Daily;

var failures = 0;

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    failures++;
  }
}

function testDate(dateStr) {
  var puzzle = ZipPuzzle.generate(dateStr);
  assert(puzzle.path.length === puzzle.rows * puzzle.cols, dateStr + ': path fills grid');
  assert(ZipPuzzle.validate(puzzle, puzzle.path), dateStr + ': solution validates');
  assert(ZipPuzzle.solutionRespectsWalls(puzzle), dateStr + ': solution avoids walls');

  puzzle.walls.forEach(function (wall) {
    var key = ZipPuzzle.edgeKey(wall.r1, wall.c1, wall.r2, wall.c2);
    assert(puzzle.wallSet[key], dateStr + ': wallSet contains ' + key);
  });

  if (puzzle.walls.length && puzzle.path.length >= 2) {
    var a = puzzle.path[0];
    var blocked = null;
    for (var i = 0; i < puzzle.walls.length; i++) {
      var wall = puzzle.walls[i];
      if (wall.r1 === a[0] && wall.c1 === a[1]) {
        blocked = [wall.r2, wall.c2];
        break;
      }
      if (wall.r2 === a[0] && wall.c2 === a[1]) {
        blocked = [wall.r1, wall.c1];
        break;
      }
    }
    if (blocked) {
      var badPath = [a.slice(), blocked];
      assert(!ZipPuzzle.canStep(puzzle, a, blocked), dateStr + ': blocked step detected');
      assert(!ZipPuzzle.validate(puzzle, badPath), dateStr + ': crossing wall fails validate');
    }
  }
}

var dates = [
  '2026-06-08',
  '2026-06-09',
  '2026-06-10',
  '2026-06-11',
  '2026-06-12',
  '2026-06-13',
  '2026-06-14',
  '2026-01-01',
  '2026-03-15',
  '2026-07-20'
];

dates.forEach(testDate);

var withWalls = 0;
var withoutWalls = 0;
for (var d = 1; d <= 31; d++) {
  var ds = '2026-06-' + (d < 10 ? '0' + d : d);
  var p = ZipPuzzle.generate(ds);
  if (p.walls.length) withWalls++;
  else withoutWalls++;
}

console.log('June 2026 wall stats: ' + withWalls + ' with walls, ' + withoutWalls + ' without');

assert(withWalls > 0, 'at least one puzzle has walls');
assert(withoutWalls > 0, 'some puzzles have no walls (variety)');

if (failures) {
  console.error('\n' + failures + ' test(s) failed');
  process.exit(1);
}

console.log('All zip wall tests passed (' + dates.length + ' spot checks + June sweep).');
