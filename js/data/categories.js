(function (global) {
  global.PINPOINT_PUZZLES = [
    { type: 'category', answer: 'Types of fruit', words: ['Apple', 'Mango', 'Grape', 'Peach', 'Melon'] },
    { type: 'category', answer: 'Planets in our solar system', words: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter'] },
    { type: 'category', answer: 'Musical instruments', words: ['Piano', 'Violin', 'Flute', 'Drums', 'Harp'] },
    { type: 'category', answer: 'Ocean animals', words: ['Whale', 'Shark', 'Octopus', 'Dolphin', 'Seahorse'] },
    { type: 'category', answer: 'Breakfast foods', words: ['Pancake', 'Waffle', 'Cereal', 'Toast', 'Omelet'] },
    { type: 'category', answer: 'Types of trees', words: ['Oak', 'Maple', 'Pine', 'Birch', 'Willow'] },
    { type: 'category', answer: 'Gemstones', words: ['Ruby', 'Emerald', 'Sapphire', 'Diamond', 'Topaz'] },
    { type: 'category', answer: 'Board games', words: ['Chess', 'Monopoly', 'Scrabble', 'Clue', 'Risk'] },
    { type: 'category', answer: 'Types of birds', words: ['Eagle', 'Robin', 'Penguin', 'Parrot', 'Sparrow'] },
    { type: 'category', answer: 'Types of pasta', words: ['Spaghetti', 'Penne', 'Fusilli', 'Ravioli', 'Linguine'] },
    { type: 'category', answer: 'Coffee drinks', words: ['Espresso', 'Latte', 'Mocha', 'Cappuccino', 'Americano'] },
    { type: 'category', answer: 'Dog breeds', words: ['Beagle', 'Poodle', 'Husky', 'Collie', 'Bulldog'] },
    { type: 'category', answer: 'Spices', words: ['Cinnamon', 'Nutmeg', 'Paprika', 'Cumin', 'Turmeric'] },

    { type: 'after', answer: 'light', words: ['Sun', 'Moon', 'Star', 'Day', 'Flash'] },
    { type: 'after', answer: 'fly', words: ['Butter', 'Dragon', 'Fire', 'Horse', 'May'] },
    { type: 'after', answer: 'board', words: ['Skate', 'Snow', 'Card', 'Clip', 'Cup'] },
    { type: 'after', answer: 'fall', words: ['Water', 'Rain', 'Snow', 'Down', 'Night'] },
    { type: 'after', answer: 'house', words: ['Green', 'Dog', 'Light', 'Ware', 'Pent'] },
    { type: 'after', answer: 'time', words: ['Bed', 'Life', 'Air', 'Past', 'Over'] },
    { type: 'after', answer: 'man', words: ['Post', 'Fire', 'Bats', 'Milk', 'Craft'] },
    { type: 'after', answer: 'work', words: ['Net', 'Team', 'Frame', 'Fire', 'Patch'] },
    { type: 'after', answer: 'berry', words: ['Blue', 'Rasp', 'Straw', 'Black', 'Cran'] },
    { type: 'after', answer: 'fish', words: ['Gold', 'Jelly', 'Star', 'Shell', 'Cray'] },

    { type: 'before', answer: 're', words: ['Do', 'Play', 'New', 'Wind', 'Turn'] },
    { type: 'before', answer: 'un', words: ['Lock', 'Pack', 'Tie', 'Zip', 'Fair'] },
    { type: 'before', answer: 'out', words: ['Do', 'Fit', 'Run', 'Smart', 'Look'] },
    { type: 'before', answer: 'over', words: ['Come', 'Flow', 'Look', 'Turn', 'Work'] },
    { type: 'before', answer: 'under', words: ['Stand', 'Take', 'Water', 'Ground', 'Cover'] },
    { type: 'before', answer: 'sun', words: ['Light', 'Set', 'Burn', 'Flower', 'Screen'] },
    { type: 'before', answer: 'book', words: ['Note', 'Text', 'Hand', 'Guide', 'Mark'] },
    { type: 'before', answer: 'grand', words: ['Mother', 'Father', 'Child', 'Stand', 'Piano'] },
    { type: 'before', answer: 'super', words: ['Market', 'Hero', 'Star', 'Power', 'Bowl'] },
    { type: 'before', answer: 'air', words: ['Port', 'Plane', 'Mail', 'Field', 'Lift'] }
  ];

  // Legacy alias
  global.PINPOINT_CATEGORIES = global.PINPOINT_PUZZLES.filter(function (p) {
    return p.type === 'category';
  }).map(function (p) {
    return { category: p.answer, words: p.words };
  });
})(window);
