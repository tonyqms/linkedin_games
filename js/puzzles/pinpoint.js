(function (global) {
  function normalize(s) {
    return s.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  }

  function answerVariants(puzzle) {
    var variants = [normalize(puzzle.answer)];
    if (puzzle.type === 'category') {
      variants.push(normalize(puzzle.answer.split(' ').pop()));
    }
    if (puzzle.accept) {
      puzzle.accept.forEach(function (a) { variants.push(normalize(a)); });
    }
    return variants.filter(function (v, i, arr) { return v && arr.indexOf(v) === i; });
  }

  function answerLabel(puzzle) {
    if (puzzle.type === 'after') return 'Goes after each word: ' + puzzle.answer;
    if (puzzle.type === 'before') return 'Goes before each word: ' + puzzle.answer;
    return 'Category: ' + puzzle.answer;
  }

  function hintText(puzzle) {
    if (puzzle.type === 'after') return 'What word goes after each clue?';
    if (puzzle.type === 'before') return 'What word goes before each clue?';
    return 'What category do they share?';
  }

  global.PinpointPuzzle = {
    generate: function (dateStr) {
      var raw = PuzzleDedup.pickFromPool('pinpoint', dateStr, global.PINPOINT_PUZZLES);
      var rng = RNG.create(Daily.seed('pinpoint', dateStr));
      return {
        type: raw.type || 'category',
        answer: raw.answer,
        words: rng.shuffle(raw.words.slice()),
        maxGuesses: 4,
        accept: raw.accept || null
      };
    },
    score: function (guesses, maxGuesses) {
      return Math.max(0, (maxGuesses + 1) - guesses);
    },
    isCorrect: function (puzzle, val) {
      var n = normalize(val);
      if (!n) return false;
      var variants = answerVariants(puzzle);
      for (var i = 0; i < variants.length; i++) {
        if (n === variants[i]) return true;
        if (variants[i].length >= 3 && n.indexOf(variants[i]) >= 0) return true;
        if (n.length >= 3 && variants[i].indexOf(n) >= 0) return true;
      }
      if (puzzle.type === 'category' && puzzle.answer.toLowerCase().indexOf(val.toLowerCase().trim()) >= 0) {
        return true;
      }
      return false;
    },
    answerLabel: answerLabel,
    hintText: hintText
  };
})(window);
