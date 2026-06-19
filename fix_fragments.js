const fs = require('fs');

function fixFragments() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // 1. Fragment of calculateDoubleRainbowBurstScore
    content = content.replace(/      return currentHighest \* highestCount \* burstCount;\n    \}\n\n/g, '');

    // 2. Fragment of validateRainbowMergeResult?
    // Let's check what is around line 1225.
    // We can also just run it to see the next syntax error if needed.

    // 3. Fragment of runRainbowStarMoveTest
    content = content.replace(/      this\.renderFull\(\);\n      const rendered = this\.tileEls\[resultTile\.id\];\n      if \(!rendered \|\| rendered\.dataset\.value !== '64'\) \{\n        return fail\(9, \{ resultTile, renderedValue: rendered \? rendered\.dataset\.value : null \}\);\n      \}\n\n/g, '');

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Fixed fragments!');
}

fixFragments();
