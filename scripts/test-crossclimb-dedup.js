#!/usr/bin/env node
global.window = global;
var fs = require('fs');
var root = require('path').join(__dirname, '..');

['js/rng.js', 'js/daily.js', 'js/puzzle-dedup.js', 'js/data/words.js', 'js/puzzles/crossclimb.js'].forEach(function (f) {
  eval(fs.readFileSync(require('path').join(root, f), 'utf8'));
});

function fp(p) {
  return p.chain.join('|') + '/' + p.top + '/' + p.bottom;
}

PuzzleDedup.clearCache();
var seen = {};
for (var d = 0; d < 90; d++) {
  var date = new Date(2026, 0, 1);
  date.setDate(date.getDate() + d);
  var ds = date.toISOString().slice(0, 10);
  var puzzle = CrossclimbPuzzle.generate(ds);
  var f = fp(puzzle);
  if (seen[f]) {
    console.error('Duplicate crossclimb puzzle on ' + ds + ' (same as ' + seen[f] + ')');
    process.exit(1);
  }
  seen[f] = ds;
}

console.log('Crossclimb dedup ok: ' + Object.keys(seen).length + ' unique puzzles over 90 days.');
