#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.join(__dirname, '..');
var ctx = { window: {}, console: console, localStorage: createLocalStorage() };
ctx.global = ctx;

function createLocalStorage() {
  var store = {};
  return {
    getItem: function (k) { return store[k] || null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  };
}

function loadScript(file) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx);
}

[
  'js/rng.js',
  'js/daily.js',
  'js/puzzle-dedup.js',
  'js/storage.js',
  'js/data/categories.js',
  'js/data/words.js',
  'js/puzzles/pinpoint.js',
  'js/puzzles/queens.js',
  'js/puzzles/tango.js',
  'js/puzzles/sudoku.js',
  'js/puzzles/crossclimb.js',
  'js/puzzles/zip.js',
  'js/puzzles/patches.js',
  'js/puzzles/wend.js'
].forEach(loadScript);

ctx.Daily = ctx.window.Daily;
ctx.RNG = ctx.window.RNG;
ctx.PuzzleDedup = ctx.window.PuzzleDedup;
ctx.GameStorage = ctx.window.GameStorage;
ctx.PINPOINT_PUZZLES = ctx.window.PINPOINT_PUZZLES;
ctx.ZipPuzzle = ctx.window.ZipPuzzle;
ctx.PinpointPuzzle = ctx.window.PinpointPuzzle;
ctx.QueensPuzzle = ctx.window.QueensPuzzle;
ctx.TangoPuzzle = ctx.window.TangoPuzzle;
ctx.SudokuPuzzle = ctx.window.SudokuPuzzle;
ctx.CrossclimbPuzzle = ctx.window.CrossclimbPuzzle;
ctx.PatchesPuzzle = ctx.window.PatchesPuzzle;
ctx.WendPuzzle = ctx.window.WendPuzzle;

var games = [
  { id: 'pinpoint', gen: function (d) { return ctx.PinpointPuzzle.generate(d); } },
  { id: 'queens', gen: function (d) { return ctx.QueensPuzzle.generate(d); } },
  { id: 'tango', gen: function (d) { return ctx.TangoPuzzle.generate(d); } },
  { id: 'sudoku', gen: function (d) { return ctx.SudokuPuzzle.generate(d); } },
  { id: 'crossclimb', gen: function (d) { return ctx.CrossclimbPuzzle.generate(d); } },
  { id: 'zip', gen: function (d) { return ctx.ZipPuzzle.generate(d); } },
  { id: 'patches', gen: function (d) { return ctx.PatchesPuzzle.generate(d); } },
  { id: 'wend', gen: function (d) { return ctx.WendPuzzle.generate(d); } }
];

var failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    failures++;
  }
}

var today = ctx.Daily.today();
console.log('Today:', today, '(gen v' + ctx.Daily.PUZZLE_GEN_VERSION + ')');

games.forEach(function (g) {
  var puzzle = g.gen(today);
  assert(!!puzzle, g.id + ' generates for today');
  if (g.id === 'zip') {
    assert(ctx.ZipPuzzle.validate(puzzle, puzzle.path), 'zip solution validates');
  }
  if (g.id === 'sudoku') {
    assert(puzzle.puzzle && puzzle.solution, 'sudoku has puzzle + solution');
  }
});

// Dedup: no duplicate fingerprints in trailing 14-day window per game
var windowDays = 14;
games.forEach(function (g) {
  var seen = {};
  var d = today;
  for (var i = 0; i < windowDays; i++) {
    g.gen(d);
    var fp = ctx.PuzzleDedup.fingerprint(g.id, d);
    assert(fp, g.id + ' fingerprint for ' + d);
    assert(!seen[fp], g.id + ' unique within ' + windowDays + 'd at ' + d);
    seen[fp] = true;
    d = ctx.Daily.yesterday(d);
  }
});

// Storage persistence
assert(ctx.GameStorage.PERSIST_ENABLED === true, 'persistence enabled');
ctx.GameStorage.saveResult(today, 'zip', 'dad', { timeMs: 12000, hints: 1, score: 90 });
var saved = ctx.GameStorage.getResult(today, 'zip', 'dad');
assert(saved && saved.completed && saved.timeMs === 12000, 'saveResult/getResult round-trip');
var lb = ctx.GameStorage.getLeaderboard(today, 'zip');
assert(lb.length === 3 && lb[0].completed, 'leaderboard has completed entry');

// Static deploy files
['index.html', 'vercel.json', 'css/main.css'].forEach(function (f) {
  assert(fs.existsSync(path.join(root, f)), f + ' exists for deploy');
});

if (failures) {
  console.error('\n' + failures + ' verification(s) failed');
  process.exit(1);
}

console.log('Deploy verification passed: puzzles, dedup window, storage, static assets.');
