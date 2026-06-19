const fs = require('fs');

function fixFragments() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // Remove the remaining part of runRainbowStarMoveTest
    content = content.replace(/      return \{ passed: true, failedStep: null, resultTile \};\n    \}\n\n/g, '');

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Fixed fragments 2!');
}

fixFragments();
