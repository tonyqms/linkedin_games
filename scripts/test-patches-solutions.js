#!/usr/bin/env node
/* eslint-disable no-eval */
global.window = global;
var fs = require('fs');
var root = require('path').join(__dirname, '..');

['js/rng.js', 'js/daily.js', 'js/puzzle-dedup.js', 'js/puzzles/patches.js'].forEach(function (f) {
  eval(fs.readFileSync(require('path').join(root, f), 'utf8'));
});

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

var dates = ['2026-06-12', '2026-06-13', '2026-06-14'];
dates.forEach(function (dateStr) {
  var t0 = Date.now();
  var puzzle = PatchesPuzzle.generate(dateStr);
  assert(puzzle, 'generated puzzle for ' + dateStr);
  var count = PatchesPuzzle.countSolutions(puzzle, 4, 200000);
  assert(count >= 1 && count <= 3, dateStr + ' has ' + count + ' solutions (want 1-3)');
  assert(PatchesPuzzle.validatePlacement(puzzle, puzzle.solution.map(function (patch) {
    return { clueR: patch.r, clueC: patch.c, r: patch.r, c: patch.c, h: patch.h, w: patch.w };
  })), 'canonical solution validates for ' + dateStr);
  console.log(dateStr + ': ' + count + ' solution(s), ' + puzzle.clues.length + ' clues, ' + (Date.now() - t0) + 'ms');
});

console.log('All patches solution tests passed.');
