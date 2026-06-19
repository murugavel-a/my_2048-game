const fs = require('fs');

function processGameJs() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // 1. Remove case 'rainbowMerge' block
    content = content.replace(/        case 'rainbowMerge': \{[\s\S]*?break;\n        \}\n/g, '');

    // 2. Remove Rainbow Test from debugBoardState
    content = content.replace(/      console\.log\('\[Rainbow Test\] PASSED\. First failing step: none\.'\);\n      console\.log\('\[Rainbow Test\] Result tile:', resultTile\);\n/g, '');

    // 3. Remove rainbowTiles logic from debugBoardState
    content = content.replace(/      const rainbowTiles = \[\];\n      for \(let r = 0; r < SIZE; r\+\+\) \{\n        for \(let c = 0; c < SIZE; c\+\+\) \{\n          const tile = this\.grid\[r\]\[c\];\n          if \(tile \&\& tile\.type === 'rainbow'\) rainbowTiles\.push\(\{ r, c, tile \}\);\n        \}\n      \}\n/g, '');
    content = content.replace(/      console\.log\('\[Move Debug\] Rainbow tiles in board state:', rainbowTiles\);\n/g, '');

    // 4. Remove showRainbowMerge and spawnRainbowExplosion
    content = content.replace(/    \/\/ ===================== RAINBOW MERGE EFFECTS =====================\n    showRainbowMerge\(\) \{[\s\S]*?\}\n\n    spawnRainbowExplosion\(x, y\) \{[\s\S]*?\}\n\n/g, '');

    // 5. Remove rainbow appearance in createTileEl
    content = content.replace(/          if \(tile\.type === 'rainbow'\) \{\n            el\.style\.boxShadow = '0 0 40px 20px rgba\\(255,215,0,0\.6\\)';\n            setTimeout\(\(\) => \{\n              el\.style\.boxShadow = '';\n            \}, 1200\);\n          \}\n/g, '');

    // 6. Remove tile-rainbow assignment in setTileAppearance
    content = content.replace(/      if \(tile\.type === 'rainbow'\) \{\n        el\.classList\.add\('tile-rainbow'\);\n        el\.dataset\.value = 'rainbow';\n        el\.dataset\.digits = '1';\n        contentHtml = '.*?';\n      \} else if \(tile\.type === 'bomb'\)/g, '      if (tile.type === \'bomb\')');

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Processed game.js Phase 2');
}

processGameJs();
