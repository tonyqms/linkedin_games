#!/usr/bin/env node
global.window = global;
var fs = require('fs');
var root = require('path').join(__dirname, '..');
eval(fs.readFileSync(require('path').join(root, 'js/data/words.js'), 'utf8'));
eval(fs.readFileSync(require('path').join(root, 'js/puzzles/crossclimb.js'), 'utf8'));

function differByOne(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  return diff === 1;
}

var CLUES = CrossclimbPuzzle._CLUES || null;

// Re-load clues from puzzle file by running a tiny extract
var src = fs.readFileSync(require('path').join(root, 'js/puzzles/crossclimb.js'), 'utf8');
var cluesBlock = src.match(/var CLUES = \{[\s\S]*?\n  \};/)[0];
eval(cluesBlock);
var CLUED_WORDS = Object.keys(CLUES);

var COMPOUND_PAIRS = [
  { top: 'BALL', bottom: 'PARK', compound: 'ballpark' },
  { top: 'FIRE', bottom: 'WORK', compound: 'firework' },
  { top: 'PASS', bottom: 'WORD', compound: 'password' },
  { top: 'CAMP', bottom: 'FIRE', compound: 'campfire' },
  { top: 'LAND', bottom: 'MARK', compound: 'landmark' },
  { top: 'BOOK', bottom: 'MARK', compound: 'bookmark' },
  { top: 'LIFE', bottom: 'BOAT', compound: 'lifeboat' },
  { top: 'LIFE', bottom: 'TIME', compound: 'lifetime' }
];

function findChains(pair, limit) {
  var out = [];
  var starts = CLUED_WORDS.filter(function (w) { return differByOne(w, pair.top); });
  starts.forEach(function (start) {
    function dfs(chain, used) {
      if (out.length >= limit) return;
      if (chain.length === 5) {
        if (differByOne(chain[4], pair.bottom)) out.push(chain.slice());
        return;
      }
      var last = chain[chain.length - 1];
      for (var i = 0; i < CLUED_WORDS.length; i++) {
        var w = CLUED_WORDS[i];
        if (used[w] || !differByOne(last, w)) continue;
        used[w] = true;
        chain.push(w);
        dfs(chain, used);
        chain.pop();
        delete used[w];
      }
    }
    var used = {};
    used[start] = true;
    used[pair.top] = true;
    used[pair.bottom] = true;
    dfs([start], used);
  });
  return out;
}

var uniq = {};
COMPOUND_PAIRS.forEach(function (pair) {
  var chains = findChains(pair, 500);
  console.log(pair.compound + ': ' + chains.length + ' chains');
  chains.forEach(function (ch) {
    uniq[ch.join('|') + '/' + pair.top + '/' + pair.bottom] = { chain: ch, pair: pair };
  });
});
console.log('Total unique puzzles: ' + Object.keys(uniq).length);
